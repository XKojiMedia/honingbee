import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requirePlatformActor } from "../request-context";

const deploymentStatusSchema = z.enum(["active", "disabled", "maintenance", "unavailable"]);

const registerDeploymentSchema = z
  .object({
    providerCode: z.string().trim().min(1).max(50),
    externalId: z.string().trim().min(1).max(200),
    name: z.string().trim().min(1).max(200).nullish(),
    capacityLimit: z.number().int().positive(),
    status: deploymentStatusSchema.optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();

const updateDeploymentSchema = z
  .object({
    name: z.string().trim().min(1).max(200).nullable().optional(),
    capacityLimit: z.number().int().positive().optional(),
    status: deploymentStatusSchema.optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  })
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, "At least one field is required");

const paramsSchema = z.object({ id: z.uuid() });

export function registerDeploymentRoutes(app: FastifyInstance): void {
  app.get("/api/admin/deployments", async (request) => {
    const actor = await requirePlatformActor(app, request);
    return app.deploymentService.list(actor);
  });

  app.post("/api/admin/deployments", async (request, reply) => {
    const actor = await requirePlatformActor(app, request);
    const input = registerDeploymentSchema.parse(request.body);
    const deployment = await app.deploymentService.register(actor, input);
    return reply.status(201).send(deployment);
  });

  app.patch("/api/admin/deployments/:id", async (request) => {
    const actor = await requirePlatformActor(app, request);
    const { id } = paramsSchema.parse(request.params);
    const patch = updateDeploymentSchema.parse(request.body);
    return app.deploymentService.update(actor, id, patch);
  });
}
