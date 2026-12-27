import type { FastifyInstance } from "fastify";
import { requireTenantActor } from "../request-context";

export function registerEventRoutes(app: FastifyInstance): void {
  // List recent detection events for the resolved organization (member+).
  app.get("/api/events", async (request) => {
    const actor = await requireTenantActor(app, request);
    return app.securityEventService.listRecent(actor);
  });
}
