import type { FastifyInstance } from "fastify";
import { requireTenantActor } from "../request-context";

export function registerEventRoutes(app: FastifyInstance): void {
  // List recent detection events for the resolved organization (member+).
  app.get("/api/events", async (request) => {
    const actor = await requireTenantActor(app, request);
    return app.securityEventService.listRecent(actor);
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
