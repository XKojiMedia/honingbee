import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { sql, type Kysely, type Transaction } from "kysely";
import type { Database } from "@honingbee/database";
import { recordAudit } from "../audit";
import type { OrganizationAuthorizer, TenantActor } from "../authorization";
import { AppError, ConflictError, NotFoundError, ValidationError } from "../errors";
import {
  emitPlatformEvent,
  noopPlatformEventSink,
  type PlatformEventSink,
} from "../platform-events";
import { PLAN_CATALOG, isPlanCode, type PlanCode, type PlanStatus } from "./plans";

const PAID_PLAN_CODE: PlanCode = "essential";
const WEBHOOK_SIGNATURE_TOLERANCE_SECONDS = 300;
const PRICE_CACHE_TTL_MS = 5 * 60 * 1000;
const CHECKOUT_PENDING_TTL_MS = 15 * 60 * 1000;
const WEBHOOK_FAILURE_ALERT_DEDUPE_TTL_MS = 10 * 60 * 1000;
const WEBHOOK_FAILURE_ALERT_DEDUPE_MAX = 500;

export const STRIPE_PRICE_LOOKUP_KEYS = {
  monthly: "honingbee_essential_monthly",
  yearly: "honingbee_essential_yearly",
} as const;

export type BillingInterval = keyof typeof STRIPE_PRICE_LOOKUP_KEYS;

export interface StripeBillingConfig {
  secretKey: string;
  webhookSecret: string;
  successUrl: string;
  cancelUrl: string;
  portalReturnUrl: string;
  apiBaseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

interface StripePrice {
  id: string;
  lookupKey: string;
  interval: BillingInterval;
}

interface ParsedStripeEvent {
  id: string;
  type: string;
  createdAt: Date;
  data: { object: Record<string, unknown> };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getString(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function billingNotConfigured(): AppError {
  return new AppError(503, "billing_not_configured", "Billing is not configured");
}

function billingProviderError(): AppError {
  return new AppError(502, "billing_provider_error", "Billing provider request failed");
}

function billingConfigurationError(): AppError {
  return new AppError(
    502,
    "billing_configuration_error",
    "Billing plan is not configured correctly",
  );
}

export function verifyStripeWebhookSignature(
  rawBody: string,
  signatureHeader: string | undefined,
  webhookSecret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = WEBHOOK_SIGNATURE_TOLERANCE_SECONDS,
): boolean {
  if (!signatureHeader) return false;
  let timestamp: number | null = null;
  const signatures: string[] = [];
  for (const part of signatureHeader.split(",")) {
    const separator = part.indexOf("=");
    if (separator <= 0) continue;
    const key = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (!value) continue;
    if (key === "t") {
      const parsed = Number(value);
      if (Number.isFinite(parsed)) timestamp = parsed;
    } else if (key === "v1") {
      signatures.push(value);
    }
  }
  if (
    timestamp === null ||
    signatures.length === 0 ||
    Math.abs(nowSeconds - timestamp) > toleranceSeconds
  ) {
    return false;
  }
  const expected = createHmac("sha256", webhookSecret)
    .update(`${timestamp}.${rawBody}`, "utf8")
    .digest("hex");
  const expectedBuffer = Buffer.from(expected, "utf8");
  return signatures.some((signature) => {
    const candidate = Buffer.from(signature, "utf8");
    return (
      candidate.length === expectedBuffer.length &&
      timingSafeEqual(candidate, expectedBuffer)
    );
  });
}

function parseStripeEvent(input: unknown, expectedLiveMode: boolean): ParsedStripeEvent {
  if (!isObject(input)) {
    throw new ValidationError("Invalid webhook event", "invalid_webhook_event");
  }
  const id = getString(input.id);
  const type = getString(input.type);
  const created = typeof input.created === "number" && Number.isFinite(input.created)
    ? new Date(input.created * 1000)
    : null;
  const data = isObject(input.data) ? input.data : null;
  const object = data && isObject(data.object) ? data.object : null;
  if (
    !id ||
    !type ||
    !created ||
    !object ||
    typeof input.livemode !== "boolean" ||
    input.livemode !== expectedLiveMode
  ) {
    throw new ValidationError("Invalid webhook event", "invalid_webhook_event");
  }
  return { id, type, createdAt: created, data: { object } };
}

function mapSubscriptionStatus(value: string | null): PlanStatus {
  if (value === "active") return "active";
  if (value === "trialing") return "trialing";
  if (value === "past_due") return "past_due";
  return "canceled";
}

function extractPeriodEnd(object: Record<string, unknown>): Date | null {
  const items = isObject(object.items) && Array.isArray(object.items.data)
    ? object.items.data.filter(isObject)
    : [];
  const seconds =
    typeof object.current_period_end === "number"
      ? object.current_period_end
      : typeof items[0]?.current_period_end === "number"
        ? items[0].current_period_end
        : null;
  return seconds !== null && Number.isFinite(seconds) ? new Date(seconds * 1000) : null;
}

function directPlanCodeFromPrice(price: Record<string, unknown>): PlanCode | null {
  const lookupKey = getString(price.lookup_key);
  const metadata = isObject(price.metadata) ? price.metadata : {};
  const metadataPlan = getString(metadata.honingbee_plan_code);
  const interval = isObject(price.recurring)
    ? getString(price.recurring.interval)
    : null;
  const expectedCurrency = PLAN_CATALOG[PAID_PLAN_CODE].currency;
  const currency = getString(price.currency);
  const active = price.active === undefined ? true : price.active === true;
  const directMatch =
    active &&
    (currency === null || currency.toLowerCase() === expectedCurrency) &&
    metadataPlan === PAID_PLAN_CODE &&
    ((lookupKey === STRIPE_PRICE_LOOKUP_KEYS.monthly && interval === "month") ||
      (lookupKey === STRIPE_PRICE_LOOKUP_KEYS.yearly && interval === "year"));
  return directMatch ? PAID_PLAN_CODE : null;
}

function extractSubscriptionPrices(
  object: Record<string, unknown>,
): Array<Record<string, unknown>> {
  const items =
    isObject(object.items) && Array.isArray(object.items.data)
      ? object.items.data.filter(isObject)
      : [];
  return items
    .map((item) => (isObject(item.price) ? item.price : null))
    .filter((price): price is Record<string, unknown> => price !== null);
}

export class StripeBillingService {
  private priceCache: {
    prices: Record<BillingInterval, StripePrice>;
    expiresAt: number;
  } | null = null;
  private readonly webhookFailureAlertCache = new Map<string, number>();

  constructor(
    private readonly db: Kysely<Database>,
    private readonly authorizer: OrganizationAuthorizer,
    private readonly config?: StripeBillingConfig,
    private readonly platformEvents: PlatformEventSink = noopPlatformEventSink,
  ) {}

  private emitWebhookFailureAlert(reason: string, event: ParsedStripeEvent): void {
    const now = Date.now();
    for (const [key, expiresAt] of this.webhookFailureAlertCache) {
      if (expiresAt <= now) this.webhookFailureAlertCache.delete(key);
    }
    const cacheKey = `${event.id}:${reason}`;
    if (this.webhookFailureAlertCache.has(cacheKey)) return;
    if (this.webhookFailureAlertCache.size >= WEBHOOK_FAILURE_ALERT_DEDUPE_MAX) {
      const oldest = this.webhookFailureAlertCache.keys().next().value;
      if (oldest !== undefined) this.webhookFailureAlertCache.delete(oldest);
    }
    this.webhookFailureAlertCache.set(
      cacheKey,
      now + WEBHOOK_FAILURE_ALERT_DEDUPE_TTL_MS,
    );
    emitPlatformEvent(this.platformEvents, {
      type: "billing.webhook_failed",
      occurredAt: new Date().toISOString(),
      reason,
      eventType: event.type,
      eventId: event.id,
    });
  }

  private unresolvedWebhookError(reason: string, event: ParsedStripeEvent): AppError {
    console.error(
      JSON.stringify({
        level: "error",
        message: "billing webhook could not be applied",
        reason,
        eventId: event.id,
        eventType: event.type,
      }),
    );
    this.emitWebhookFailureAlert(reason, event);
    return new AppError(
      502,
      "billing_webhook_unresolved",
      "Billing webhook event could not be processed",
    );
  }

  isConfigured(): boolean {
    return this.config !== undefined;
  }

  async createCheckoutSession(
    actor: TenantActor,
    input: { interval: BillingInterval },
  ): Promise<{ url: string }> {
    await this.authorizer.assertBillingPermission({
      userId: actor.userId,
      organizationId: actor.organizationId,
      action: "manage",
    });
    const config = this.requireConfig();
    const now = new Date();
    const pendingToken = randomUUID();
    let existingCustomerId: string | null = null;

    await this.db.transaction().execute(async (trx) => {
      await sql`SET TRANSACTION ISOLATION LEVEL READ COMMITTED`.execute(trx);
      const organization = await trx
        .selectFrom("organization")
        .select("id")
        .where("id", "=", actor.organizationId)
        .forUpdate()
        .executeTakeFirst();
      if (!organization) throw new NotFoundError("Organization not found");
      const existing = await trx
        .selectFrom("organization_plans")
        .selectAll()
        .where("organization_id", "=", actor.organizationId)
        .executeTakeFirst();
      if (
        existing &&
        existing.status !== "canceled" &&
        isPlanCode(existing.plan_code) &&
        existing.plan_code === PAID_PLAN_CODE
      ) {
        throw new ConflictError(
          "Organization already has an active paid plan",
          "plan_already_active",
        );
      }
      if (
        existing?.pending_checkout_expires_at &&
        existing.pending_checkout_expires_at.getTime() > now.getTime()
      ) {
        throw new ConflictError(
          "A checkout is already in progress",
          "checkout_in_progress",
        );
      }
      existingCustomerId = existing?.provider_customer_id ?? null;
      const expiresAt = new Date(now.getTime() + CHECKOUT_PENDING_TTL_MS);
      if (existing) {
        await trx
          .updateTable("organization_plans")
          .set({
            pending_checkout_id: pendingToken,
            pending_checkout_expires_at: expiresAt,
            updated_at: now,
          })
          .where("organization_id", "=", actor.organizationId)
          .execute();
      } else {
        await trx
          .insertInto("organization_plans")
          .values({
            organization_id: actor.organizationId,
            plan_code: "free",
            status: "active",
            source: "default",
            provider: null,
            provider_customer_id: null,
            provider_subscription_id: null,
            current_period_end: null,
            last_provider_event_created_at: null,
            pending_checkout_id: pendingToken,
            pending_checkout_expires_at: expiresAt,
            assigned_by_user_id: null,
            updated_at: now,
          })
          .execute();
      }
    });

    try {
      const prices = await this.resolvePrices();
      const price = prices[input.interval];
      const body = new URLSearchParams();
      body.set("mode", "subscription");
      body.set("line_items[0][price]", price.id);
      body.set("line_items[0][quantity]", "1");
      body.set("success_url", config.successUrl);
      body.set("cancel_url", config.cancelUrl);
      body.set("client_reference_id", actor.organizationId);
      body.set("metadata[organization_id]", actor.organizationId);
      body.set("metadata[plan_code]", PAID_PLAN_CODE);
      body.set("subscription_data[metadata][organization_id]", actor.organizationId);
      body.set("subscription_data[metadata][plan_code]", PAID_PLAN_CODE);
      body.set("allow_promotion_codes", "true");
      if (existingCustomerId) body.set("customer", existingCustomerId);

      const session = await this.stripeRequest("POST", "/v1/checkout/sessions", {
        body,
        idempotencyKey: pendingToken,
      });
      const url = getString(session.url);
      if (!url) throw billingProviderError();

      await recordAudit(this.db, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        action: "billing.checkout_session_created",
        resourceType: "organization",
        resourceId: actor.organizationId,
        sourceIp: actor.sourceIp,
        userAgent: actor.userAgent,
        metadata: { planCode: PAID_PLAN_CODE, interval: input.interval },
      });
      return { url };
    } catch (error) {
      await this.db
        .updateTable("organization_plans")
        .set({ pending_checkout_id: null, pending_checkout_expires_at: null, updated_at: new Date() })
        .where("organization_id", "=", actor.organizationId)
        .where("pending_checkout_id", "=", pendingToken)
        .execute()
        .catch(() => {});
      throw error;
    }
  }

  async createPortalSession(actor: TenantActor): Promise<{ url: string }> {
    await this.authorizer.assertBillingPermission({
      userId: actor.userId,
      organizationId: actor.organizationId,
      action: "manage",
    });
    const config = this.requireConfig();
    const existing = await this.db
      .selectFrom("organization_plans")
      .select(["provider_customer_id"])
      .where("organization_id", "=", actor.organizationId)
      .executeTakeFirst();
    if (!existing?.provider_customer_id) {
      throw new ConflictError(
        "No billing customer is linked to this organization",
        "billing_customer_missing",
      );
    }
    const body = new URLSearchParams();
    body.set("customer", existing.provider_customer_id);
    body.set("return_url", config.portalReturnUrl);
    const session = await this.stripeRequest("POST", "/v1/billing_portal/sessions", { body });
    const url = getString(session.url);
    if (!url) throw billingProviderError();
    await recordAudit(this.db, {
      organizationId: actor.organizationId,
      actorUserId: actor.userId,
      action: "billing.portal_session_created",
      resourceType: "organization",
      resourceId: actor.organizationId,
      sourceIp: actor.sourceIp,
      userAgent: actor.userAgent,
      metadata: {},
    });
    return { url };
  }

  async handleWebhook(
    rawBody: string,
    signatureHeader: string | undefined,
  ): Promise<{ received: true; duplicate: boolean }> {
    const config = this.requireConfig();
    if (!verifyStripeWebhookSignature(rawBody, signatureHeader, config.webhookSecret)) {
      throw new ValidationError("Invalid webhook signature", "invalid_signature");
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawBody);
    } catch {
      throw new ValidationError("Invalid webhook event", "invalid_webhook_event");
    }
    const event = parseStripeEvent(parsed, this.isLiveMode());
    const subscriptionEvent = event.type.startsWith("customer.subscription.");
    let preResolvedPrices: Record<BillingInterval, StripePrice> | null = null;
    if (subscriptionEvent) {
      const prices = extractSubscriptionPrices(event.data.object);
      const needsFallback = prices.some((price) => directPlanCodeFromPrice(price) === null);
      if (needsFallback) {
        preResolvedPrices = await this.resolvePrices();
      }
    }

    const result = await this.db.transaction().execute(async (trx) => {
      const now = new Date();
      const inserted = await trx
        .insertInto("billing_webhook_events")
        .values({
          provider: "stripe",
          provider_event_id: event.id,
          event_type: event.type,
          event_created_at: event.createdAt,
          received_at: now,
          processed_at: now,
        })
        .onConflict((oc) =>
          oc.columns(["provider", "provider_event_id"]).doNothing(),
        )
        .returning("id")
        .executeTakeFirst();
      if (!inserted) {
        return { duplicate: true };
      }
      if (subscriptionEvent) {
        await this.applySubscriptionEvent(trx, event, preResolvedPrices);
      }
      return { duplicate: false };
    });
    return { received: true, duplicate: result.duplicate };
  }

  private isLiveMode(): boolean {
    const config = this.requireConfig();
    return /^(sk|rk)_live_/.test(config.secretKey);
  }

  private async applySubscriptionEvent(
    trx: Transaction<Database>,
    event: ParsedStripeEvent,
    resolvedPrices: Record<BillingInterval, StripePrice> | null,
  ): Promise<void> {
    const object = event.data.object;
    const subscriptionId = getString(object.id);
    const customer =
      getString(object.customer) ??
      (isObject(object.customer) ? getString(object.customer.id) : null);
    if (!subscriptionId || !customer) {
      throw this.unresolvedWebhookError("missing_subscription", event);
    }

    const metadata = isObject(object.metadata) ? object.metadata : {};
    const metadataOrganizationId = getString(metadata.organization_id);
    const existingBySubscription = await trx
      .selectFrom("organization_plans")
      .select("organization_id")
      .where("provider_subscription_id", "=", subscriptionId)
      .executeTakeFirst();
    if (
      existingBySubscription &&
      metadataOrganizationId &&
      existingBySubscription.organization_id !== metadataOrganizationId
    ) {
      throw this.unresolvedWebhookError("organization_mismatch", event);
    }
    const organizationId =
      metadataOrganizationId ?? existingBySubscription?.organization_id ?? null;
    if (!organizationId) {
      throw this.unresolvedWebhookError("unknown_organization", event);
    }

    // Serialize subscription events per organization so ordering checks and upserts are atomic.
    const organization = await trx
      .selectFrom("organization")
      .select("id")
      .where("id", "=", organizationId)
      .forUpdate()
      .executeTakeFirst();
    if (!organization) {
      throw this.unresolvedWebhookError("unknown_organization", event);
    }
    const existing = await trx
      .selectFrom("organization_plans")
      .selectAll()
      .where("organization_id", "=", organizationId)
      .executeTakeFirst();
    if (
      existing?.last_provider_event_created_at &&
      event.createdAt.getTime() < existing.last_provider_event_created_at.getTime()
    ) {
      return;
    }

    const prices = extractSubscriptionPrices(object);
    let planCode: PlanCode | null = null;
    for (const price of prices) {
      const direct = directPlanCodeFromPrice(price);
      if (direct) {
        planCode = direct;
        break;
      }
      const priceId = getString(price.id);
      if (
        priceId &&
        resolvedPrices &&
        (resolvedPrices.monthly.id === priceId || resolvedPrices.yearly.id === priceId)
      ) {
        planCode = PAID_PLAN_CODE;
        break;
      }
    }
    if (!planCode) {
      throw this.unresolvedWebhookError("unknown_price", event);
    }

    const status = mapSubscriptionStatus(getString(object.status));
    const currentPeriodEnd = extractPeriodEnd(object);
    const now = new Date();
    await trx
      .insertInto("organization_plans")
      .values({
        organization_id: organizationId,
        plan_code: planCode,
        status,
        source: "billing",
        provider: "stripe",
        provider_customer_id: customer,
        provider_subscription_id: subscriptionId,
        current_period_end: currentPeriodEnd,
        last_provider_event_created_at: event.createdAt,
        pending_checkout_id: null,
        pending_checkout_expires_at: null,
        assigned_by_user_id: null,
        updated_at: now,
      })
      .onConflict((oc) =>
        oc.columns(["organization_id"]).doUpdateSet({
          plan_code: planCode,
          status,
          source: "billing",
          provider: "stripe",
          provider_customer_id: customer,
          provider_subscription_id: subscriptionId,
          current_period_end: currentPeriodEnd,
          last_provider_event_created_at: event.createdAt,
          pending_checkout_id: null,
          pending_checkout_expires_at: null,
          assigned_by_user_id: null,
          updated_at: now,
        }),
      )
      .execute();
    await recordAudit(trx, {
      organizationId,
      actorType: "system",
      action: "organization_plan.updated",
      resourceType: "organization_plan",
      resourceId: organizationId,
      metadata: {
        planCode,
        status,
        source: "billing",
        provider: "stripe",
        eventType: event.type,
      },
    });
  }

  private async resolvePrices(): Promise<Record<BillingInterval, StripePrice>> {
    if (this.priceCache && this.priceCache.expiresAt > Date.now()) {
      return this.priceCache.prices;
    }
    const query = new URLSearchParams();
    query.append("lookup_keys[]", STRIPE_PRICE_LOOKUP_KEYS.monthly);
    query.append("lookup_keys[]", STRIPE_PRICE_LOOKUP_KEYS.yearly);
    query.append("active", "true");
    query.append("expand[]", "data.product");
    const response = await this.stripeRequest("GET", "/v1/prices", { query });
    const data = Array.isArray(response.data) ? response.data.filter(isObject) : [];
    const expectedLookupKeys = new Set<string>(Object.values(STRIPE_PRICE_LOOKUP_KEYS));
    const byLookupKey = new Map<string, Record<string, unknown>>();
    for (const price of data) {
      const lookupKey = getString(price.lookup_key);
      if (!lookupKey || !expectedLookupKeys.has(lookupKey)) continue;
      if (byLookupKey.has(lookupKey)) throw billingConfigurationError();
      byLookupKey.set(lookupKey, price);
    }
    const plan = PLAN_CATALOG[PAID_PLAN_CODE];
    const parsed = {} as Record<BillingInterval, StripePrice>;
    for (const interval of Object.keys(STRIPE_PRICE_LOOKUP_KEYS) as BillingInterval[]) {
      const expectedLookupKey = STRIPE_PRICE_LOOKUP_KEYS[interval];
      const price = byLookupKey.get(expectedLookupKey);
      if (!price) throw billingConfigurationError();
      const id = getString(price.id);
      const metadata = isObject(price.metadata) ? price.metadata : {};
      const product = isObject(price.product) ? price.product : null;
      const productMetadata =
        product && isObject(product.metadata) ? product.metadata : {};
      const recurring = isObject(price.recurring) ? price.recurring : null;
      const expectedInterval = interval === "monthly" ? "month" : "year";
      const valid =
        id !== null &&
        price.active === true &&
        getString(price.currency)?.toLowerCase() === plan.currency &&
        getString(price.lookup_key) === expectedLookupKey &&
        getString(metadata.honingbee_plan_code) === PAID_PLAN_CODE &&
        product !== null &&
        product.active === true &&
        getString(productMetadata.honingbee_plan_code) === PAID_PLAN_CODE &&
        recurring !== null &&
        getString(recurring.interval) === expectedInterval &&
        recurring.interval_count === 1;
      if (!valid || id === null) throw billingConfigurationError();
      parsed[interval] = { id, lookupKey: expectedLookupKey, interval };
    }
    this.priceCache = { prices: parsed, expiresAt: Date.now() + PRICE_CACHE_TTL_MS };
    return parsed;
  }

  private async stripeRequest(
    method: "GET" | "POST",
    path: string,
    options: {
      query?: URLSearchParams;
      body?: URLSearchParams;
      idempotencyKey?: string;
    } = {},
  ): Promise<Record<string, unknown>> {
    const config = this.requireConfig();
    const baseUrl = (config.apiBaseUrl ?? "https://api.stripe.com").replace(/\/+$/, "");
    const url = `${baseUrl}${path}${options.query ? `?${options.query.toString()}` : ""}`;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${config.secretKey}`,
    };
    if (options.body) headers["Content-Type"] = "application/x-www-form-urlencoded";
    if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;
    let response: Response;
    try {
      const fetchImpl = config.fetchImpl ?? fetch;
      response = await fetchImpl(url, {
        method,
        headers,
        body: options.body?.toString(),
        redirect: "error",
        signal: AbortSignal.timeout(config.timeoutMs ?? 10_000),
      });
    } catch {
      throw billingProviderError();
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      throw billingProviderError();
    }
    let json: unknown;
    try {
      json = await response.json();
    } catch {
      throw billingProviderError();
    }
    if (!isObject(json)) throw billingProviderError();
    return json;
  }

  private requireConfig(): StripeBillingConfig {
    if (!this.config) throw billingNotConfigured();
    return this.config;
  }
}
