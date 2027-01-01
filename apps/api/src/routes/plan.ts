import type { FastifyInstance } from "fastify";
import { requireTenantActor } from "../request-context";

export function registerPlanRoutes(app: FastifyInstance): void {
  // Current organization plan, limits and usage for the active organization (member+).
  app.get("/api/plan", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const plan = await app.organizationPlanService.getForTenant(actor);
    reply.header("cache-control", "no-store");
    return reply.send({
      ...plan,
      billingAvailable: app.stripeBillingService.isConfigured(),
    });
  });
}
