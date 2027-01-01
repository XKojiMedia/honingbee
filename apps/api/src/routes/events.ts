import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireTenantActor } from "../request-context";

const eventParamsSchema = z.object({ id: z.uuid() });
const listEventsQuerySchema = z
  .object({
    limit: z.coerce.number().int().min(1).max(100).optional(),
    before: z.iso.datetime({ offset: true }).optional(),
    beforeId: z.uuid().optional(),
  })
  .strict()
  .refine((query) => Boolean(query.before) === Boolean(query.beforeId), {
    message: "before and beforeId must be provided together",
  });

export function registerEventRoutes(app: FastifyInstance): void {
  // List recent detection events for the resolved organization (member+).
  app.get("/api/events", async (request, reply) => {
    reply.header("cache-control", "no-store");
    const actor = await requireTenantActor(app, request);
    const query = listEventsQuerySchema.parse(request.query);
    return app.securityEventService.listRecent(actor, {
      limit: query.limit,
      ...(query.before && query.beforeId
        ? { before: { occurredAt: new Date(query.before), id: query.beforeId } }
        : {}),
    });
  });

  // Safe event detail for the active organization (member+, within plan retention).
  app.get("/api/events/:id", async (request, reply) => {
    reply.header("cache-control", "no-store");
    const actor = await requireTenantActor(app, request);
    const { id } = eventParamsSchema.parse(request.params);
    const event = await app.securityEventService.getEvent(actor, id);
    return reply.send(event);
  });

  // Export recent detection events as CSV (Essential plan feature, owner/admin/member read).
  app.get("/api/events/export", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const csv = await app.securityEventService.exportCsv(actor);
    reply.header("content-type", "text/csv; charset=utf-8");
    reply.header(
      "content-disposition",
      `attachment; filename="honingbee-activity-${new Date().toISOString().slice(0, 10)}.csv"`,
    );
    reply.header("cache-control", "no-store");
    return reply.send(csv);
  });
}
