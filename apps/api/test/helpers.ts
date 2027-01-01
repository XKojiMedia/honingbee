import { expect } from "vitest";
import { sql, type Kysely } from "kysely";
import { Client, Pool } from "pg";
import type { FastifyInstance } from "fastify";
import { createAuth, migrateAuthTables, type Auth, type InvitationEmailData } from "@honingbee/auth";
import {
  DatabaseAccountAllocator,
  ProviderRegistry,
  createCredentialKeyring,
  emitPlatformEvent,
  type StripeBillingConfig,
  type CredentialKeyring,
  type CredentialProvider,
  type NotificationProviderRegistry,
  type PlatformEventSink,
} from "@honingbee/core";
import { createDatabase, migrateToLatest, type Database } from "@honingbee/database";
import { AWS_PROVIDER_CODE, AwsDetectionProvider } from "@honingbee/providers-aws";
import { buildApp } from "../src/app";

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://honingbee:honingbee@localhost:5432/honingbee_test";
export const TEST_SECRET = "0123456789abcdef0123456789abcdef";
export const TEST_BASE_URL = "http://localhost:3000";

let ensured: Promise<void> | null = null;

export function ensureTestDatabase(): Promise<void> {
  ensured ??= initializeTestDatabase();
  return ensured;
}

async function initializeTestDatabase(): Promise<void> {
  const url = new URL(TEST_DATABASE_URL);
  const databaseName = url.pathname.replace(/^\//, "");
  if (!databaseName) throw new Error("TEST_DATABASE_URL must include a database name");

  const maintenanceUrl = new URL(url);
  maintenanceUrl.pathname = "/postgres";
  const adminClient = new Client({ connectionString: maintenanceUrl.toString() });
  await adminClient.connect();
  try {
    const existing = await adminClient.query("SELECT 1 FROM pg_database WHERE datname = $1", [
      databaseName,
    ]);
    if (existing.rowCount === 0) {
      const quoted = `"${databaseName.replaceAll('"', '""')}"`;
      await adminClient.query(`CREATE DATABASE ${quoted}`);
    }
  } finally {
    await adminClient.end();
  }

  const authPool = new Pool({ connectionString: TEST_DATABASE_URL });
  try {
    await migrateAuthTables({
      database: authPool,
      secret: TEST_SECRET,
      baseURL: TEST_BASE_URL,
    });
  } finally {
    await authPool.end();
  }

  const { db } = createDatabase(TEST_DATABASE_URL);
  try {
    await migrateToLatest(db);
  } finally {
    await db.destroy();
  }
}

export async function resetTestData(db: Kysely<Database>): Promise<void> {
  await sql
    .raw(
      `TRUNCATE TABLE
        audit_logs,
        billing_webhook_events,
        organization_plans,
        organization_security_profiles,
        security_checklist_items,
        notifications,
        notification_channel_components,
        notification_channels,
        investigation_events,
        investigations,
        events,
        detection_identifiers,
        credential_components,
        credentials,
        honeytokens,
        provider_accounts,
        member,
        invitation,
        session,
        account,
        verification,
        "user",
        organization
      CASCADE`,
    )
    .execute(db);
}

export interface TestContext {
  app: FastifyInstance;
  db: Kysely<Database>;
  pool: Pool;
  auth: Auth;
  close: () => Promise<void>;
}

export interface CreateTestContextOptions {
  platformAdminUserIds?: string[];
  credentialProvider?: CredentialProvider;
  credentialKeyring?: CredentialKeyring;
  notificationProviderRegistry?: NotificationProviderRegistry;
  platformEventSink?: PlatformEventSink;
  detectionIngestApiKey?: string;
  stripeBilling?: StripeBillingConfig;
  accountAllocationMaxUtilization?: number;
  webOrigins?: string[];
  sendInvitationEmail?: (data: InvitationEmailData) => Promise<void>;
}

export function testCredentialKeyring(): CredentialKeyring {
  return createCredentialKeyring({
    currentVersion: 1,
    keys: { 1: Buffer.alloc(32, 7).toString("base64") },
  });
}

export async function createTestContext(options: CreateTestContextOptions = {}): Promise<TestContext> {
  await ensureTestDatabase();
  const { db, pool } = createDatabase(TEST_DATABASE_URL);
  const webOrigins = options.webOrigins ?? ["http://localhost:5173"];
  const auth = createAuth({
    database: pool,
    secret: TEST_SECRET,
    baseURL: TEST_BASE_URL,
    trustedOrigins: webOrigins,
    emailPasswordEnabled: true,
    sendInvitationEmail: options.sendInvitationEmail,
    onUserCreated: (user) => {
      emitPlatformEvent(options.platformEventSink, {
        type: "user.signed_up",
        occurredAt: new Date().toISOString(),
        userId: user.id,
        email: user.email,
        name: user.name,
      });
    },
  });

  const providerRegistry = new ProviderRegistry();
  providerRegistry.registerDetectionProvider(new AwsDetectionProvider());
  if (options.credentialProvider) {
    providerRegistry.registerCredentialProvider(options.credentialProvider);
  }
  providerRegistry.registerAccountAllocator(
    new DatabaseAccountAllocator(db, AWS_PROVIDER_CODE, {
      maxUtilization: options.accountAllocationMaxUtilization ?? 0.9,
    }),
  );

  const app = buildApp({
    db,
    auth,
    platformAdminUserIds: options.platformAdminUserIds ?? [],
    providerRegistry,
    notificationProviderRegistry: options.notificationProviderRegistry,
    platformEventSink: options.platformEventSink,
    detectionIngestApiKey: options.detectionIngestApiKey,
    stripeBilling: options.stripeBilling,
    credentialKeyring: options.credentialKeyring ?? testCredentialKeyring(),
    webOrigins,
    logger: process.env.TEST_LOG === "1",
  });
  return {
    app,
    db,
    pool,
    auth,
    async close() {
      await app.close();
      await pool.end();
    },
  };
}

export async function setTestOrganizationPlan(
  db: Kysely<Database>,
  organizationId: string,
  planCode: "free" | "essential",
  status: "active" | "trialing" | "past_due" | "canceled" = "active",
): Promise<void> {
  const now = new Date();
  await db
    .insertInto("organization_plans")
    .values({
      organization_id: organizationId,
      plan_code: planCode,
      status,
      source: "admin",
      provider: null,
      provider_customer_id: null,
      provider_subscription_id: null,
      current_period_end: null,
      last_provider_event_created_at: null,
      pending_checkout_id: null,
      pending_checkout_expires_at: null,
      assigned_by_user_id: null,
      updated_at: now,
    })
    .onConflict((oc) =>
      oc.columns(["organization_id"]).doUpdateSet({
        plan_code: planCode,
        status,
        source: "admin",
        provider: null,
        provider_customer_id: null,
        provider_subscription_id: null,
        current_period_end: null,
        updated_at: now,
      }),
    )
    .execute();
}

export function cookieFrom(response: { headers: Record<string, unknown> }): string {
  const raw = response.headers["set-cookie"];
  const cookies = Array.isArray(raw) ? raw : raw ? [String(raw)] : [];
  return cookies.map((cookie) => cookie.split(";")[0]).join("; ");
}

export async function signUpViaHttp(
  app: FastifyInstance,
  input: { name: string; email: string; password?: string },
): Promise<{ user: { id: string; email: string }; cookie: string }> {
  const password = input.password ?? "password1234";
  const response = await app.inject({
    method: "POST",
    url: "/api/auth/sign-up/email",
    headers: { origin: TEST_BASE_URL },
    payload: { name: input.name, email: input.email, password },
  });
  expect(response.statusCode).toBe(200);
  const body = response.json();
  return { user: body.user, cookie: cookieFrom(response) };
}

export async function signInViaHttp(
  app: FastifyInstance,
  input: { email: string; password?: string },
): Promise<{ user: { id: string; email: string }; cookie: string }> {
  const password = input.password ?? "password1234";
  const response = await app.inject({
    method: "POST",
    url: "/api/auth/sign-in/email",
    headers: { origin: TEST_BASE_URL },
    payload: { email: input.email, password },
  });
  expect(response.statusCode).toBe(200);
  const body = response.json();
  return { user: body.user, cookie: cookieFrom(response) };
}

export async function createOrganizationViaHttp(
  app: FastifyInstance,
  cookie: string,
  name = "Acme",
): Promise<{ id: string; slug: string; name: string }> {
  const slug = `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  const response = await app.inject({
    method: "POST",
    url: "/api/auth/organization/create",
    headers: { cookie, origin: TEST_BASE_URL },
    payload: { name, slug },
  });
  expect(response.statusCode).toBe(200);
  return response.json();
}

export async function inviteMemberViaHttp(
  app: FastifyInstance,
  ownerCookie: string,
  organizationId: string,
  email: string,
  role: "admin" | "member" = "member",
): Promise<{ id: string }> {
  const response = await app.inject({
    method: "POST",
    url: "/api/auth/organization/invite-member",
    headers: { cookie: ownerCookie, origin: TEST_BASE_URL },
    payload: { organizationId, email, role },
  });
  expect(response.statusCode).toBe(200);
  return response.json();
}

export async function acceptInvitationViaHttp(
  app: FastifyInstance,
  memberCookie: string,
  invitationId: string,
): Promise<void> {
  const response = await app.inject({
    method: "POST",
    url: "/api/auth/organization/accept-invitation",
    headers: { cookie: memberCookie, origin: TEST_BASE_URL },
    payload: { invitationId },
  });
  expect(response.statusCode).toBe(200);
}
