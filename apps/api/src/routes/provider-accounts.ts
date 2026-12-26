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
  app.register(
    async (adminApp) => {
      // Single guard for every platform-admin route; hides the surface with a generic 404.
      adminApp.addHook("preHandler", async (request) => {
        request.platformActor = await requirePlatformActor(app, request);
      });

      // List platform-owned provider accounts and their current allocation counts (platform admin).
      adminApp.get("/provider-accounts", async (request) => {
        return app.providerAccountService.list(request.platformActor!);
      });

      // Register a provider account (e.g. AWS account ID) with capacity and metadata such as roleArn/region (platform admin).
      adminApp.post("/provider-accounts", async (request, reply) => {
        const input = registerProviderAccountSchema.parse(request.body);
        const providerAccount = await app.providerAccountService.register(
          request.platformActor!,
          input,
        );
        return reply.status(201).send(providerAccount);
      });

      // Update provider account name, capacity, status (active/disabled/maintenance/unavailable) or metadata (platform admin).
      adminApp.patch("/provider-accounts/:id", async (request) => {
        const { id } = paramsSchema.parse(request.params);
        const patch = updateProviderAccountSchema.parse(request.body);
        return app.providerAccountService.update(request.platformActor!, id, patch);
      });
    },
    { prefix: "/api/admin" },
  );
}
