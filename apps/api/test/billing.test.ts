import { createHmac } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { PlatformEvent } from "@honingbee/core";
import {
  acceptInvitationViaHttp,
  createOrganizationViaHttp,
  createTestContext,
  inviteMemberViaHttp,
  resetTestData,
  signUpViaHttp,
  type TestContext,
} from "./helpers";

const WEBHOOK_SECRET = "whsec_test_secret";
const SECRET_KEY = "rk_test_example";
const PRICES = {
  data: [
    {
      id: "price_monthly",
      active: true,
      currency: "eur",
      lookup_key: "honingbee_essential_monthly",
      metadata: { honingbee_plan_code: "essential" },
      recurring: { interval: "month", interval_count: 1 },
      product: {
        id: "prod_essential",
        active: true,
        metadata: { honingbee_plan_code: "essential" },
      },
    },
    {
      id: "price_yearly",
      active: true,
      currency: "eur",
      lookup_key: "honingbee_essential_yearly",
      metadata: { honingbee_plan_code: "essential" },
      recurring: { interval: "year", interval_count: 1 },
      product: {
        id: "prod_essential",
        active: true,
        metadata: { honingbee_plan_code: "essential" },
      },
    },
  ],
};

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}

function signPayload(payload: string, secret: string, timestamp = Math.floor(Date.now() / 1000)) {
  const signature = createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`, "utf8")
    .digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

function stripeConfig(fetchImpl: typeof fetch) {
  return {
    secretKey: SECRET_KEY,
    webhookSecret: WEBHOOK_SECRET,
    successUrl: "https://app.example/?billing=success",
    cancelUrl: "https://app.example/?billing=cancelled",
    portalReturnUrl: "https://app.example/?billing=portal",
    fetchImpl,
  };
}

let sequence = 0;

describe("Stripe billing", () => {
  let ctx: TestContext;
  const fetchMock = vi.fn();
  const platformEvents: PlatformEvent[] = [];

  beforeAll(async () => {
    ctx = await createTestContext({
      stripeBilling: stripeConfig(fetchMock as unknown as typeof fetch),
      platformEventSink: {
        emit(event) {
          platformEvents.push(event);
        },
      },
    });
  });

  beforeEach(async () => {
    await resetTestData(ctx.db);
    platformEvents.length = 0;
    fetchMock.mockReset();
    fetchMock.mockImplementation(async (url: string) => {
      if (url.startsWith("https://api.stripe.com/v1/prices")) {
        return jsonResponse(PRICES);
      }
      if (url.endsWith("/v1/checkout/sessions")) {
        return jsonResponse({
          id: "cs_test_1",
          url: "https://checkout.stripe.com/c/pay/cs_test_1",
        });
      }
      if (url.endsWith("/v1/billing_portal/sessions")) {
        return jsonResponse({
          id: "bps_test_1",
          url: "https://billing.stripe.com/session/bps_test_1",
        });
      }
      throw new Error(`unexpected Stripe request: ${url}`);
    });
  });

  afterAll(async () => {
    await ctx.close();
  });

  async function createWorkspace(label: string) {
    const owner = await signUpViaHttp(ctx.app, {
      name: `${label} Owner`,
      email: `billing-${label}-${++sequence}@example.com`,
    });
    const organization = await createOrganizationViaHttp(ctx.app, owner.cookie, `${label} Org`);
    const headers = { cookie: owner.cookie, "x-organization-id": organization.id };
    return { owner, organization, headers };
  }

  it("creates checkout sessions from lookup-key prices and enforces billing roles", async () => {
    const workspace = await createWorkspace("checkout");
    const beforePortal = await ctx.app.inject({
      method: "POST",
      url: "/api/billing/portal",
      headers: workspace.headers,
    });
    expect(beforePortal.statusCode).toBe(409);
    expect(beforePortal.json().error.code).toBe("billing_customer_missing");

    const monthly = await ctx.app.inject({
      method: "POST",
      url: "/api/billing/checkout",
      headers: workspace.headers,
      payload: { interval: "monthly" },
    });
    expect(monthly.statusCode).toBe(200);
    expect(monthly.headers["cache-control"]).toBe("no-store");
    expect(monthly.json()).toEqual({
      url: "https://checkout.stripe.com/c/pay/cs_test_1",
    });

    const priceCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).startsWith("https://api.stripe.com/v1/prices"),
    );
    expect(priceCalls).toHaveLength(1);
    const priceUrl = new URL(String(priceCalls[0]?.[0]));
    expect(priceUrl.searchParams.getAll("lookup_keys[]")).toEqual([
      "honingbee_essential_monthly",
      "honingbee_essential_yearly",
    ]);
    expect(priceUrl.searchParams.get("expand[]")).toBe("data.product");

    const checkoutCalls = fetchMock.mock.calls.filter(([url]) =>
      String(url).endsWith("/v1/checkout/sessions"),
    );
    expect(checkoutCalls).toHaveLength(1);
    const checkoutInit = checkoutCalls[0]?.[1] as RequestInit;
    expect(checkoutInit.method).toBe("POST");
    expect((checkoutInit.headers as Record<string, string>).Authorization).toBe(
      `Bearer ${SECRET_KEY}`,
    );
    const body = new URLSearchParams(String(checkoutInit.body));
    expect(body.get("mode")).toBe("subscription");
    expect(body.get("line_items[0][price]")).toBe("price_monthly");
    expect(body.get("client_reference_id")).toBe(workspace.organization.id);
    expect(body.get("metadata[organization_id]")).toBe(workspace.organization.id);
    expect(body.get("metadata[plan_code]")).toBe("essential");
    expect(body.get("subscription_data[metadata][organization_id]")).toBe(
      workspace.organization.id,
    );
    expect(body.get("success_url")).toBe("https://app.example/?billing=success");
    expect(body.get("cancel_url")).toBe("https://app.example/?billing=cancelled");

    const yearlyWorkspace = await createWorkspace("checkout-yearly");
    const yearly = await ctx.app.inject({
      method: "POST",
      url: "/api/billing/checkout",
      headers: yearlyWorkspace.headers,
      payload: { interval: "yearly" },
    });
    expect(yearly.statusCode).toBe(200);
    const priceCallsAfter = fetchMock.mock.calls.filter(([url]) =>
      String(url).startsWith("https://api.stripe.com/v1/prices"),
    );
    expect(priceCallsAfter).toHaveLength(1);
    const latestCheckout = fetchMock.mock.calls
      .filter(([url]) => String(url).endsWith("/v1/checkout/sessions"))
      .at(-1)?.[1] as RequestInit;
    expect(new URLSearchParams(String(latestCheckout.body)).get("line_items[0][price]")).toBe(
      "price_yearly",
    );

    const member = await signUpViaHttp(ctx.app, {
      name: "Billing Member",
      email: `billing-member-${++sequence}@example.com`,
    });
    const invitation = await inviteMemberViaHttp(
      ctx.app,
      workspace.owner.cookie,
      workspace.organization.id,
      member.user.email,
      "member",
    );
    await acceptInvitationViaHttp(ctx.app, member.cookie, invitation.id);
    const memberCheckout = await ctx.app.inject({
      method: "POST",
      url: "/api/billing/checkout",
      headers: {
        cookie: member.cookie,
        "x-organization-id": workspace.organization.id,
      },
      payload: { interval: "monthly" },
    });
    expect(memberCheckout.statusCode).toBe(403);
  });

  it("processes signed subscription webhooks idempotently and updates plan state", async () => {
    const workspace = await createWorkspace("webhook");
    const baseCreated = Math.floor(Date.now() / 1000);
    const event = {
      id: "evt_sub_created_1",
      type: "customer.subscription.created",
      created: baseCreated,
      livemode: false,
      data: {
        object: {
          id: "sub_test_1",
          customer: "cus_test_1",
          status: "active",
          current_period_end: Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60,
          metadata: { organization_id: workspace.organization.id },
          items: {
            data: [
              {
                price: {
                  id: "price_monthly",
                  lookup_key: "honingbee_essential_monthly",
                  metadata: { honingbee_plan_code: "essential" },
                  recurring: { interval: "month" },
                },
              },
            ],
          },
        },
      },
    };
    const payload = JSON.stringify(event);
    const signature = signPayload(payload, WEBHOOK_SECRET);
    const webhook = await ctx.app.inject({
      method: "POST",
      url: "/api/billing/webhook",
      headers: {
        "content-type": "application/json",
        "stripe-signature": signature,
      },
      payload,
    });
    expect(webhook.statusCode).toBe(200);
    expect(webhook.json()).toEqual({ received: true, duplicate: false });

    const plan = await ctx.app.inject({
      method: "GET",
      url: "/api/plan",
      headers: workspace.headers,
    });
    expect(plan.json()).toMatchObject({
      planCode: "essential",
      status: "active",
      source: "billing",
      billingAvailable: true,
      limits: { decoys: 10, notificationChannels: 3, activityRetentionDays: 90 },
      features: {
        activityExport: true,
        emailAlerts: true,
        investigations: true,
      },
    });
    const stored = await ctx.db
      .selectFrom("organization_plans")
      .selectAll()
      .where("organization_id", "=", workspace.organization.id)
      .executeTakeFirstOrThrow();
    expect(stored).toMatchObject({
      plan_code: "essential",
      status: "active",
      source: "billing",
      provider: "stripe",
      provider_customer_id: "cus_test_1",
      provider_subscription_id: "sub_test_1",
      assigned_by_user_id: null,
    });
    expect(stored.current_period_end).toBeInstanceOf(Date);

    const audit = await ctx.db
      .selectFrom("audit_logs")
      .selectAll()
      .where("organization_id", "=", workspace.organization.id)
      .where("action", "=", "organization_plan.updated")
      .execute();
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({
      actor_type: "system",
      actor_user_id: null,
      metadata: {
        planCode: "essential",
        status: "active",
        source: "billing",
        provider: "stripe",
        eventType: "customer.subscription.created",
      },
    });

    const duplicate = await ctx.app.inject({
      method: "POST",
      url: "/api/billing/webhook",
      headers: {
        "content-type": "application/json",
        "stripe-signature": signature,
      },
      payload,
    });
    expect(duplicate.statusCode).toBe(200);
    expect(duplicate.json()).toEqual({ received: true, duplicate: true });
    expect(
      await ctx.db
        .selectFrom("audit_logs")
        .selectAll()
        .where("action", "=", "organization_plan.updated")
        .execute(),
    ).toHaveLength(1);

    const portal = await ctx.app.inject({
      method: "POST",
      url: "/api/billing/portal",
      headers: workspace.headers,
    });
    expect(portal.statusCode).toBe(200);
    expect(portal.json()).toEqual({ url: "https://billing.stripe.com/session/bps_test_1" });
    const portalCall = fetchMock.mock.calls.find(([url]) =>
      String(url).endsWith("/v1/billing_portal/sessions"),
    );
    const portalBody = new URLSearchParams(String((portalCall?.[1] as RequestInit).body));
    expect(portalBody.get("customer")).toBe("cus_test_1");
    expect(portalBody.get("return_url")).toBe("https://app.example/?billing=portal");

    const canceledEvent = {
      ...event,
      id: "evt_sub_updated_1",
      type: "customer.subscription.updated",
      created: baseCreated + 10,
      data: { object: { ...event.data.object, status: "canceled" } },
    };
    const canceledPayload = JSON.stringify(canceledEvent);
    const canceled = await ctx.app.inject({
      method: "POST",
      url: "/api/billing/webhook",
      headers: {
        "content-type": "application/json",
        "stripe-signature": signPayload(canceledPayload, WEBHOOK_SECRET),
      },
      payload: canceledPayload,
    });
    expect(canceled.statusCode).toBe(200);
    const afterCancel = await ctx.app.inject({
      method: "GET",
      url: "/api/plan",
      headers: workspace.headers,
    });
    expect(afterCancel.json()).toMatchObject({ planCode: "free", status: "canceled" });

    // An older delayed event must not reactivate a canceled subscription.
    const staleActiveEvent = {
      ...event,
      id: "evt_sub_stale_active",
      created: baseCreated + 5,
    };
    const stalePayload = JSON.stringify(staleActiveEvent);
    const stale = await ctx.app.inject({
      method: "POST",
      url: "/api/billing/webhook",
      headers: {
        "content-type": "application/json",
        "stripe-signature": signPayload(stalePayload, WEBHOOK_SECRET),
      },
      payload: stalePayload,
    });
    expect(stale.statusCode).toBe(200);
    const afterStale = await ctx.app.inject({
      method: "GET",
      url: "/api/plan",
      headers: workspace.headers,
    });
    expect(afterStale.json()).toMatchObject({ planCode: "free", status: "canceled" });

    const reactivatedEvent = {
      ...event,
      id: "evt_sub_reactivated",
      type: "customer.subscription.updated",
      created: baseCreated + 20,
    };
    const reactivatedPayload = JSON.stringify(reactivatedEvent);
    const reactivated = await ctx.app.inject({
      method: "POST",
      url: "/api/billing/webhook",
      headers: {
        "content-type": "application/json",
        "stripe-signature": signPayload(reactivatedPayload, WEBHOOK_SECRET),
      },
      payload: reactivatedPayload,
    });
    expect(reactivated.statusCode).toBe(200);
    const afterReactivate = await ctx.app.inject({
      method: "GET",
      url: "/api/plan",
      headers: workspace.headers,
    });
    expect(afterReactivate.json()).toMatchObject({ planCode: "essential", status: "active" });

    const invalidSignature = await ctx.app.inject({
      method: "POST",
      url: "/api/billing/webhook",
      headers: {
        "content-type": "application/json",
        "stripe-signature": signPayload(payload, "wrong_secret"),
      },
      payload,
    });
    expect(invalidSignature.statusCode).toBe(400);
    expect(invalidSignature.json().error.code).toBe("invalid_signature");
  });

  it("does not grant Essential for non-entitled subscription statuses", async () => {
    const statuses = ["past_due", "incomplete", "unpaid", "paused", "unknown_status"];
    for (const status of statuses) {
      const workspace = await createWorkspace(`status-${status}`);
      const now = Math.floor(Date.now() / 1000);
      const event = {
        id: `evt_status_${status}`,
        type: "customer.subscription.updated",
        created: now,
        livemode: false,
        data: {
          object: {
            id: `sub_status_${status}`,
            customer: `cus_status_${status}`,
            status,
            metadata: { organization_id: workspace.organization.id },
            items: {
              data: [
                {
                  price: {
                    id: "price_monthly",
                    lookup_key: "honingbee_essential_monthly",
                    metadata: { honingbee_plan_code: "essential" },
                    recurring: { interval: "month" },
                  },
                },
              ],
            },
          },
        },
      };
      const payload = JSON.stringify(event);
      const response = await ctx.app.inject({
        method: "POST",
        url: "/api/billing/webhook",
        headers: {
          "content-type": "application/json",
          "stripe-signature": signPayload(payload, WEBHOOK_SECRET),
        },
        payload,
      });
      expect(response.statusCode).toBe(200);
      const plan = await ctx.app.inject({
        method: "GET",
        url: "/api/plan",
        headers: workspace.headers,
      });
      expect(plan.json().planCode).toBe("free");
      expect(plan.json().status).toBe(status === "past_due" ? "past_due" : "canceled");
    }
  });

  it("blocks concurrent checkout sessions and clears the reservation on provider failure", async () => {
    const workspace = await createWorkspace("concurrent-checkout");
    const responses = await Promise.all([
      ctx.app.inject({
        method: "POST",
        url: "/api/billing/checkout",
        headers: workspace.headers,
        payload: { interval: "monthly" },
      }),
      ctx.app.inject({
        method: "POST",
        url: "/api/billing/checkout",
        headers: workspace.headers,
        payload: { interval: "yearly" },
      }),
    ]);
    expect(responses.map((response) => response.statusCode).sort()).toEqual([200, 409]);
    const blocked = responses.find((response) => response.statusCode === 409);
    expect(blocked?.json().error.code).toBe("checkout_in_progress");
    expect(
      fetchMock.mock.calls.filter(([url]) => String(url).endsWith("/v1/checkout/sessions")),
    ).toHaveLength(1);

    const other = await createWorkspace("failed-checkout");
    fetchMock.mockRejectedValueOnce(new Error("stripe down"));
    const failed = await ctx.app.inject({
      method: "POST",
      url: "/api/billing/checkout",
      headers: other.headers,
      payload: { interval: "monthly" },
    });
    expect(failed.statusCode).toBe(502);
    const stored = await ctx.db
      .selectFrom("organization_plans")
      .select(["pending_checkout_id", "pending_checkout_expires_at"])
      .where("organization_id", "=", other.organization.id)
      .executeTakeFirstOrThrow();
    expect(stored).toEqual({ pending_checkout_id: null, pending_checkout_expires_at: null });
  });

  it("rejects unresolved webhook events with a retryable error and no partial state", async () => {
    const workspace = await createWorkspace("unresolved");
    const now = Math.floor(Date.now() / 1000);
    const event = {
      id: "evt_unknown_price",
      type: "customer.subscription.created",
      created: now,
      livemode: false,
      data: {
        object: {
          id: "sub_unknown_price",
          customer: "cus_unknown_price",
          status: "active",
          metadata: { organization_id: workspace.organization.id },
          items: {
            data: [
              {
                price: {
                  id: "price_unknown",
                  lookup_key: "unknown_key",
                  metadata: { honingbee_plan_code: "unknown" },
                  recurring: { interval: "month" },
                },
              },
            ],
          },
        },
      },
    };
    const payload = JSON.stringify(event);
    const response = await ctx.app.inject({
      method: "POST",
      url: "/api/billing/webhook",
      headers: {
        "content-type": "application/json",
        "stripe-signature": signPayload(payload, WEBHOOK_SECRET),
      },
      payload,
    });
    expect(response.statusCode).toBe(502);
    expect(response.json().error.code).toBe("billing_webhook_unresolved");
    const retried = await ctx.app.inject({
      method: "POST",
      url: "/api/billing/webhook",
      headers: {
        "content-type": "application/json",
        "stripe-signature": signPayload(payload, WEBHOOK_SECRET),
      },
      payload,
    });
    expect(retried.statusCode).toBe(502);
    expect(platformEvents.filter((entry) => entry.type === "billing.webhook_failed")).toEqual([
      expect.objectContaining({
        type: "billing.webhook_failed",
        reason: "unknown_price",
        eventType: "customer.subscription.created",
        eventId: "evt_unknown_price",
      }),
    ]);
    expect(
      await ctx.db
        .selectFrom("billing_webhook_events")
        .selectAll()
        .where("provider_event_id", "=", "evt_unknown_price")
        .execute(),
    ).toHaveLength(0);
    const plan = await ctx.app.inject({
      method: "GET",
      url: "/api/plan",
      headers: workspace.headers,
    });
    expect(plan.json().planCode).toBe("free");
  });

  it("rejects checkout when Stripe price metadata does not match the plan", async () => {
    const badFetch = vi.fn(async () =>
      jsonResponse({
        data: [
          {
            ...PRICES.data[0]!,
            product: {
              ...PRICES.data[0]!.product,
              metadata: { honingbee_plan_code: "other" },
            },
          },
          PRICES.data[1]!,
        ],
      }),
    );
    const other = await createTestContext({
      stripeBilling: stripeConfig(badFetch as unknown as typeof fetch),
    });
    try {
      const owner = await signUpViaHttp(other.app, {
        name: "Bad Price Owner",
        email: `billing-bad-${++sequence}@example.com`,
      });
      const organization = await createOrganizationViaHttp(other.app, owner.cookie, "Bad Price Org");
      const checkout = await other.app.inject({
        method: "POST",
        url: "/api/billing/checkout",
        headers: { cookie: owner.cookie, "x-organization-id": organization.id },
        payload: { interval: "monthly" },
      });
      expect(checkout.statusCode).toBe(502);
      expect(checkout.json().error.code).toBe("billing_configuration_error");
    } finally {
      await other.close();
    }
  });
});
