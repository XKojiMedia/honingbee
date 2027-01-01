import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { PLAN_CODES } from "@honingbee/core";
import { requirePlatformActor } from "../request-context";

const paramsSchema = z.object({
  id: z.string().trim().min(1).max(200),
});

const assignPlanSchema = z
  .object({
    planCode: z.enum(PLAN_CODES),
  })
  .strict();

export function registerAdminOrganizationRoutes(app: FastifyInstance): void {
  app.register(
    async (adminApp) => {
      // Single guard for every platform-admin route; hides the surface with a generic 404.
      adminApp.addHook("preHandler", async (request) => {
        request.platformActor = await requirePlatformActor(app, request);
      });

      // List customer organizations with effective plan, limits and usage (platform admin).
      adminApp.get("/organizations", async (request, reply) => {
        const organizations = await app.organizationPlanService.listOrganizations(
          request.platformActor!,
        );
        reply.header("cache-control", "no-store");
        return reply.send(organizations);
      });

      // Assign a self-service plan to an organization (platform admin).
      adminApp.patch("/organizations/:id/plan", async (request, reply) => {
        const { id } = paramsSchema.parse(request.params);
        const { planCode } = assignPlanSchema.parse(request.body);
        const updated = await app.organizationPlanService.assignPlan(
          request.platformActor!,
          id,
          { planCode },
        );
        reply.header("cache-control", "no-store");
        return reply.send(updated);
      });
    },
    { prefix: "/api/admin" },
  );
}
