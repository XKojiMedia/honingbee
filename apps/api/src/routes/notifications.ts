import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireTenantActor } from "../request-context";

const paramsSchema = z.object({ id: z.uuid() });

const createChannelSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    providerCode: z.string().trim().min(1).max(50),
    webhookUrl: z.string().trim().min(1).max(2048).optional(),
    email: z.string().trim().min(1).max(320).optional(),
  })
  .strict();

const updateChannelSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
    enabled: z.boolean().optional(),
    webhookUrl: z.string().trim().min(1).max(2048).optional(),
    email: z.string().trim().min(1).max(320).optional(),
  })
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, "At least one field is required");

export function registerNotificationRoutes(app: FastifyInstance): void {
  // Notification providers supported by the server.
  app.get("/api/notifications/providers", async (request) => {
    const actor = await requireTenantActor(app, request);
    return app.notificationChannelService.listProviders(actor);
  });

  // Whether the current user can manage notification channels (vs read-only member access).
  app.get("/api/notifications/access", async (request) => {
    const actor = await requireTenantActor(app, request);
    return app.notificationChannelService.access(actor);
  });

  // List configured notification channels for the active organization (member+; webhook secrets are never returned).
  app.get("/api/notifications/channels", async (request) => {
    const actor = await requireTenantActor(app, request);
    return app.notificationChannelService.list(actor);
  });

  // Create an organization notification channel with an encrypted webhook secret (owner/admin).
  app.post("/api/notifications/channels", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const input = createChannelSchema.parse(request.body);
    const channel = await app.notificationChannelService.create(actor, input);
    reply.header("cache-control", "no-store");
    return reply.status(201).send(channel);
  });

  // Update a channel name, enabled state, webhook URL, or email destination (owner/admin).
  app.patch("/api/notifications/channels/:id", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const { id } = paramsSchema.parse(request.params);
    const patch = updateChannelSchema.parse(request.body);
    const channel = await app.notificationChannelService.update(actor, id, patch);
    reply.header("cache-control", "no-store");
    return reply.send(channel);
  });

  // Remove a channel and any pending deliveries for it (owner/admin).
  app.delete("/api/notifications/channels/:id", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const { id } = paramsSchema.parse(request.params);
    await app.notificationChannelService.delete(actor, id);
    return reply.status(204).send();
  });

  // Send a test notification synchronously using the channel's destination (owner/admin).
  app.post("/api/notifications/channels/:id/test", async (request) => {
    const actor = await requireTenantActor(app, request);
    const { id } = paramsSchema.parse(request.params);
    return app.notificationChannelService.test(actor, id);
  });

  // Recent notification delivery attempts for the active organization (member+; never includes secrets).
  app.get("/api/notifications/deliveries", async (request) => {
    const actor = await requireTenantActor(app, request);
    return app.notificationChannelService.listDeliveries(actor);
  });
}
