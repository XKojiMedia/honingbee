import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireTenantActor } from "../request-context";

const paramsSchema = z.object({ id: z.uuid() });

const listQuerySchema = z.object({
  status: z.enum(["open", "investigating", "resolved", "dismissed"]).optional(),
});

const updateInvestigationSchema = z
  .object({
    status: z.enum(["open", "investigating", "resolved", "dismissed"]).optional(),
    classification: z
      .enum(["credential_exposure", "test", "false_positive", "other"])
      .nullable()
      .optional(),
    description: z.string().max(2000).nullable().optional(),
  })
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, "At least one field is required");

export function registerInvestigationRoutes(app: FastifyInstance): void {
  // List active/recent investigations for the active organization (member+).
  app.get("/api/investigations", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const query = listQuerySchema.parse(request.query);
    const investigations = await app.investigationService.list(actor, query);
    reply.header("cache-control", "no-store");
    return reply.send(investigations);
  });

  // Investigation detail with linked event timeline (member+; canManage flag for roles).
  app.get("/api/investigations/:id", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const { id } = paramsSchema.parse(request.params);
    const investigation = await app.investigationService.get(actor, id);
    reply.header("cache-control", "no-store");
    return reply.send(investigation);
  });

  // Update status, classification or notes (owner/admin).
  app.patch("/api/investigations/:id", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const { id } = paramsSchema.parse(request.params);
    const patch = updateInvestigationSchema.parse(request.body);
    const investigation = await app.investigationService.update(actor, id, patch);
    reply.header("cache-control", "no-store");
    return reply.send(investigation);
  });
}
