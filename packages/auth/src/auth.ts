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
} as const;

export const ac = createAccessControl(appStatements);

export const appRoles = {
  owner: ac.newRole({
    ...ownerAc.statements,
    honeytoken: ["create", "read", "update"],
    credential: ["create", "read", "reveal", "revoke", "rotate"],
  }),
  admin: ac.newRole({
    ...adminAc.statements,
    honeytoken: ["create", "read", "update"],
    credential: ["create", "read", "reveal", "revoke", "rotate"],
  }),
  member: ac.newRole({
    ...memberAc.statements,
    honeytoken: ["read"],
    credential: ["read"],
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

export interface CreateAuthOptions {
  database: Pool;
  secret: string;
  baseURL: string;
  trustedOrigins?: string[];
  sendInvitationEmail?: (data: InvitationEmailData) => Promise<void>;
}

export function createAuth(options: CreateAuthOptions) {
  return betterAuth({
    database: options.database,
    secret: options.secret,
    baseURL: options.baseURL,
    trustedOrigins: options.trustedOrigins,
    emailAndPassword: {
      enabled: true,
    },
    plugins: [
      organization({
        ac,
        roles: appRoles,
        // Email delivery is not part of Phase 1; callers can supply a hook later.
        sendInvitationEmail: options.sendInvitationEmail ?? (async () => {}),
      }),
    ],
  });
}

export type Auth = ReturnType<typeof createAuth>;
