import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { AWS_CREDENTIAL_TYPE, AWS_PROVIDER_CODE } from "@honingbee/providers-aws";
import { requireTenantActor } from "../request-context";

const paramsSchema = z.object({ id: z.uuid() });

const provisionCredentialSchema = z
  .object({
    providerCode: z.string().trim().min(1).default(AWS_PROVIDER_CODE),
    credentialType: z.string().trim().min(1).default(AWS_CREDENTIAL_TYPE),
  })
  .strict();

export function registerCredentialRoutes(app: FastifyInstance): void {
  // List credential metadata (never secret material) for one honeytoken (member+).
  app.get("/api/honeytokens/:id/credentials", async (request) => {
    const actor = await requireTenantActor(app, request);
    const { id } = paramsSchema.parse(request.params);
    return app.credentialService.list(actor, id);
  });

  // Provision a new credential for an active honeytoken, allocating provider account capacity (owner/admin).
  // Returns the secret and detection identifiers once; secrets are stored encrypted.
  app.post("/api/honeytokens/:id/credentials", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const { id } = paramsSchema.parse(request.params);
    const input = provisionCredentialSchema.parse(request.body ?? {});
    const result = await app.credentialService.create(actor, id, input);
    reply.header("cache-control", "no-store");
    return reply.status(201).send(result);
  });

  // Explicitly reveal stored secret material for a credential; audited and marked no-store (owner/admin).
  app.post("/api/credentials/:id/reveal", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const { id } = paramsSchema.parse(request.params);
    const result = await app.credentialService.reveal(actor, id);
    reply.header("cache-control", "no-store");
    return result;
  });

  // Revoke the provider-side key for a credential; idempotent and does not release IAM user capacity (owner/admin).
  app.post("/api/credentials/:id/revoke", async (request) => {
    const actor = await requireTenantActor(app, request);
    const { id } = paramsSchema.parse(request.params);
    return app.credentialService.revoke(actor, id);
  });

  // Rotate a credential: create a new key/generation, revoke the old one, retain old identifiers for history (owner/admin).
  app.post("/api/credentials/:id/rotate", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const { id } = paramsSchema.parse(request.params);
    const result = await app.credentialService.rotate(actor, id);
    reply.header("cache-control", "no-store");
    return result;
  });
}
