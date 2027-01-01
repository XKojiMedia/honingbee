import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireTenantActor } from "../request-context";

const paramsSchema = z.object({
  itemId: z.string().trim().min(1).max(100),
});

const updateItemSchema = z
  .object({
    status: z.enum(["todo", "in_progress", "done", "not_applicable"]).optional(),
    note: z.string().max(2000).nullable().optional(),
  })
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, "At least one field is required");

export function registerChecklistRoutes(app: FastifyInstance): void {
  // Organization security checklist with current statuses and notes (member+).
  app.get("/api/checklist", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const checklist = await app.securityChecklistService.get(actor);
    reply.header("cache-control", "no-store");
    return reply.send(checklist);
  });

  // Update the optional organization profile used for deterministic checklist focus (owner/admin).
  app.patch("/api/checklist/profile", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const checklist = await app.securityChecklistService.updateProfile(actor, request.body);
    reply.header("cache-control", "no-store");
    return reply.send(checklist);
  });

  // Update one checklist item's status or note (owner/admin).
  app.patch("/api/checklist/:itemId", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const { itemId } = paramsSchema.parse(request.params);
    const patch = updateItemSchema.parse(request.body);
    const updated = await app.securityChecklistService.update(actor, itemId, patch);
    reply.header("cache-control", "no-store");
    return reply.send(updated);
  });
}
