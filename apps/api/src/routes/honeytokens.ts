import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireTenantActor } from "../request-context";

const createHoneytokenSchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    description: z.string().max(4000).nullish(),
    placementType: z.string().max(100).nullish(),
    placementDescription: z.string().max(4000).nullish(),
    tags: z.array(z.string().trim().min(1).max(64)).max(50).optional(),
  })
  .strict();

const updateHoneytokenSchema = z
  .object({
    name: z.string().trim().min(1).max(200).optional(),
    description: z.string().max(4000).nullable().optional(),
    placementType: z.string().max(100).nullable().optional(),
    placementDescription: z.string().max(4000).nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(64)).max(50).optional(),
    status: z.enum(["active", "disabled", "archived"]).optional(),
  })
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, "At least one field is required");

const paramsSchema = z.object({ id: z.uuid() });

export function registerHoneytokenRoutes(app: FastifyInstance): void {
  // List all honeytokens in the resolved organization (member+).
  app.get("/api/honeytokens", async (request) => {
    const actor = await requireTenantActor(app, request);
    return app.honeytokenService.list(actor);
  });

  // Create honeytoken metadata (name, placement info, tags) in the organization (owner/admin).
  app.post("/api/honeytokens", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const input = createHoneytokenSchema.parse(request.body);
    const honeytoken = await app.honeytokenService.create(actor, input);
    return reply.status(201).send(honeytoken);
  });

  // Fetch one honeytoken by ID, scoped to the resolved organization (member+).
  app.get("/api/honeytokens/:id", async (request) => {
    const actor = await requireTenantActor(app, request);
    const { id } = paramsSchema.parse(request.params);
    return app.honeytokenService.get(actor, id);
  });

  // Update metadata or status (active/disabled/archived) of an organization's honeytoken (owner/admin).
  app.patch("/api/honeytokens/:id", async (request) => {
    const actor = await requireTenantActor(app, request);
    const { id } = paramsSchema.parse(request.params);
    const patch = updateHoneytokenSchema.parse(request.body);
    return app.honeytokenService.update(actor, id, patch);
  });
}
