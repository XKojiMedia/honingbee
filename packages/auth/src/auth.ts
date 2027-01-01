import type { Pool } from "pg";
import { betterAuth } from "better-auth";
import { organization } from "better-auth/plugins";
import { createAccessControl } from "better-auth/plugins/access";
import {
  adminAc,
  defaultStatements,
  memberAc,
  ownerAc,
} from "better-auth/plugins/organization/access";

export const appStatements = {
  ...defaultStatements,
  honeytoken: ["create", "read", "update"],
  credential: ["create", "read", "reveal", "revoke", "rotate"],
  notification: ["read", "manage"],
  checklist: ["read", "manage"],
  investigation: ["read", "manage"],
  billing: ["read", "manage"],
} as const;

export const ac = createAccessControl(appStatements);

export const appRoles = {
  owner: ac.newRole({
    ...ownerAc.statements,
    honeytoken: ["create", "read", "update"],
    credential: ["create", "read", "reveal", "revoke", "rotate"],
    notification: ["read", "manage"],
    checklist: ["read", "manage"],
    investigation: ["read", "manage"],
    billing: ["read", "manage"],
  }),
  admin: ac.newRole({
    ...adminAc.statements,
    honeytoken: ["create", "read", "update"],
    credential: ["create", "read", "reveal", "revoke", "rotate"],
    notification: ["read", "manage"],
    checklist: ["read", "manage"],
    investigation: ["read", "manage"],
    billing: ["read", "manage"],
  }),
  member: ac.newRole({
    ...memberAc.statements,
    honeytoken: ["read"],
    credential: ["read"],
    notification: ["read"],
    checklist: ["read"],
    investigation: ["read"],
    billing: ["read"],
  }),
};

export type InvitationEmailData = {
  id: string;
  role: string;
  email: string;
  organization: { name: string };
  invitation: { id: string; expiresAt: Date };
  inviter: { user: { name: string; email: string } };
};

export interface CreatedUserInfo {
  id: string;
  email: string;
  name: string | null;
}

export interface CreateAuthOptions {
  database: Pool;
  secret: string;
  baseURL: string;
  trustedOrigins?: string[];
  googleClientId?: string;
  googleClientSecret?: string;
  /** Email/password is disabled by default; intended for local tests/legacy only. */
  emailPasswordEnabled?: boolean;
  sendInvitationEmail?: (data: InvitationEmailData) => Promise<void>;
  /** Fire-and-forget hook; must not block or fail user creation. */
  onUserCreated?: (user: CreatedUserInfo) => void;
}

export function createAuth(options: CreateAuthOptions) {
  return betterAuth({
    database: options.database,
    secret: options.secret,
    baseURL: options.baseURL,
    trustedOrigins: options.trustedOrigins,
    emailAndPassword: {
      enabled: options.emailPasswordEnabled ?? false,
    },
    // Keep Better Auth's default account-linking gate (requires verified local email).
    socialProviders:
      options.googleClientId && options.googleClientSecret
        ? {
            google: {
              clientId: options.googleClientId,
              clientSecret: options.googleClientSecret,
            },
          }
        : undefined,
    databaseHooks: options.onUserCreated
      ? {
          user: {
            create: {
              after: async (user) => {
                try {
                  const result: unknown = options.onUserCreated?.({
                    id: user.id,
                    email: user.email,
                    name: user.name ?? null,
                  });
                  if (result && typeof (result as { then?: unknown }).then === "function") {
                    void Promise.resolve(result).catch(() => {});
                  }
                } catch {
                  // Best effort: never fail user creation because of a sink callback.
                }
              },
            },
          },
        }
      : undefined,
    plugins: [
      organization({
        ac,
        roles: appRoles,
        // Callers (for example the API server) can supply a Resend-backed sender.
        sendInvitationEmail: options.sendInvitationEmail ?? (async () => {}),
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
