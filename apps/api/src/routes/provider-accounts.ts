import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePlatformActor } from "../request-context";

const providerAccountStatusSchema = z.enum(["active", "disabled", "maintenance", "unavailable"]);

const registerProviderAccountSchema = z
  .object({
    providerCode: z.string().trim().min(1).max(50),
    externalId: z.string().trim().min(1).max(200),
    name: z.string().trim().min(1).max(200).nullish(),
    capacityLimit: z.number().int().positive(),
    status: providerAccountStatusSchema.optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const updateProviderAccountSchema = z
  .object({
    name: z.string().trim().min(1).max(200).nullable().optional(),
    capacityLimit: z.number().int().positive().optional(),
    status: providerAccountStatusSchema.optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, "At least one field is required");

const paramsSchema = z.object({ id: z.uuid() });

export function registerProviderAccountRoutes(app: FastifyInstance): void {
  app.get("/api/admin/provider-accounts", async (request) => {
    const actor = await requirePlatformActor(app, request);
    return app.providerAccountService.list(actor);
  });

  app.post("/api/admin/provider-accounts", async (request, reply) => {
    const actor = await requirePlatformActor(app, request);
    const input = registerProviderAccountSchema.parse(request.body);
    const providerAccount = await app.providerAccountService.register(actor, input);
    return reply.status(201).send(providerAccount);
  });

  app.patch("/api/admin/provider-accounts/:id", async (request) => {
    const actor = await requirePlatformActor(app, request);
    const { id } = paramsSchema.parse(request.params);
    const patch = updateProviderAccountSchema.parse(request.body);
    return app.providerAccountService.update(actor, id, patch);
  });
}
