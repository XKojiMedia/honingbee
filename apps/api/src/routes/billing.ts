import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireTenantActor } from "../request-context";

const checkoutSchema = z
  .object({
    interval: z.enum(["monthly", "yearly"]),
  })
  .strict();

export function registerBillingRoutes(app: FastifyInstance): void {
  // Create a Stripe Checkout Session to upgrade the organization to Essential (owner/admin).
  app.post("/api/billing/checkout", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const input = checkoutSchema.parse(request.body);
    const result = await app.stripeBillingService.createCheckoutSession(actor, input);
    reply.header("cache-control", "no-store");
    return reply.send(result);
  });

  // Create a Stripe Billing Portal Session for an existing billing customer (owner/admin).
  app.post("/api/billing/portal", async (request, reply) => {
    const actor = await requireTenantActor(app, request);
    const result = await app.stripeBillingService.createPortalSession(actor);
    reply.header("cache-control", "no-store");
    return reply.send(result);
  });

  // Stripe webhook endpoint. Signature is verified against the raw request body.
  app.post("/api/billing/webhook", async (request) => {
    const signature = request.headers["stripe-signature"];
    const signatureHeader = Array.isArray(signature) ? signature[0] : signature;
    return app.stripeBillingService.handleWebhook(request.rawBody ?? "", signatureHeader);
  });
}
