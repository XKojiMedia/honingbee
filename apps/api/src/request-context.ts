import type { FastifyInstance, FastifyRequest } from "fastify";
import { fromNodeHeaders } from "better-auth/node";
import {
  NotFoundError,
  UnauthorizedError,
  ValidationError,
  type PlatformActor,
  type TenantActor,
} from "@honingbee/core";

export interface RequestSession {
  userId: string;
  email: string | null;
  emailVerified: boolean;
  activeOrganizationId: string | null;
}

declare module "fastify" {
  interface FastifyRequest {
    platformActor: PlatformActor | null;
  }
}

/**
 * Resolves the authenticated Better Auth session for a Fastify request.
 * Throws an UnauthorizedError when the request has no valid session cookie.
 */
export async function requireSession(
  app: FastifyInstance,
  request: FastifyRequest,
): Promise<RequestSession> {
  const session = await app.auth.api.getSession({
    headers: fromNodeHeaders(request.headers),
  });
  if (!session) {
    throw new UnauthorizedError();
  }
  return {
    userId: session.user.id,
    email: session.user.email ?? null,
    emailVerified: session.user.emailVerified ?? false,
    activeOrganizationId: session.session.activeOrganizationId ?? null,
  };
}

/**
 * Builds the tenant actor context for a customer-facing request.
 * Uses the x-organization-id header when present, otherwise the session's
 * active organization. The organization ID is only resolved here, not trusted:
 * the service-layer authorizer still verifies membership and permissions.
 */
export async function requireTenantActor(
  app: FastifyInstance,
  request: FastifyRequest,
): Promise<TenantActor> {
  const session = await requireSession(app, request);
  const header = request.headers["x-organization-id"];
  const headerOrgId = (Array.isArray(header) ? header[0] : header)?.trim();
  const organizationId = headerOrgId || session.activeOrganizationId;
  if (!organizationId) {
    throw new ValidationError(
      "No organization selected; call /api/auth/organization/set-active or send x-organization-id",
      "organization_required",
    );
  }
  return requestActor(session.userId, organizationId, request);
}

/**
 * Validates a platform actor for the /api/admin prefix.
 * Unauthenticated or non-platform-admin callers receive a generic 404 so the
 * admin surface is not disclosed. The service layer repeats the authorization
 * check as defense in depth for non-HTTP callers.
 */
export async function requirePlatformActor(
  app: FastifyInstance,
  request: FastifyRequest,
): Promise<PlatformActor> {
  let session: RequestSession;
  try {
    session = await requireSession(app, request);
  } catch {
    throw new NotFoundError("Resource not found", "not_found");
  }
  const identity = {
    userId: session.userId,
    email: session.email,
    emailVerified: session.emailVerified,
  };
  if (!app.platformAdminAuthorizer.isPlatformAdmin(identity)) {
    throw new NotFoundError("Resource not found", "not_found");
  }
  return {
    ...identity,
    sourceIp: request.ip,
    userAgent: headerValue(request.headers["user-agent"]),
  };
}

/**
 * Combines an authenticated user and organization with request metadata
 * (source IP and user agent) for service authorization and audit logging.
 */
export function requestActor(
  userId: string,
  organizationId: string,
  request: FastifyRequest,
): TenantActor {
  return {
    userId,
    organizationId,
    sourceIp: request.ip,
    userAgent: headerValue(request.headers["user-agent"]),
  };
}

/**
 * Normalizes a Fastify header value to a single string or null.
 */
export function headerValue(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}
