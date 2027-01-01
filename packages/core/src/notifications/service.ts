import { randomUUID } from "node:crypto";
import { sql, type Kysely } from "kysely";
import type {
  Database,
  NotificationChannelRecord,
  NotificationStatus,
} from "@honingbee/database";
import { recordAudit } from "../audit";
import type { NotificationAction, OrganizationAuthorizer, TenantActor } from "../authorization";
import { resolveOrganizationPlan } from "../billing/service";
import {
  decryptCredentialComponent,
  encryptCredentialComponent,
  type CredentialKeyring,
} from "../credentials/encryption";
import {
  ConflictError,
  ForbiddenError,
  isPostgresError,
  NotFoundError,
  ProviderOperationError,
  RateLimitError,
  ValidationError,
} from "../errors";
import type { NotificationProviderConfig, NotificationProviderRegistry } from "./providers";

const WEBHOOK_COMPONENT_TYPE = "webhook_url";
const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_BASE_BACKOFF_MS = 30_000;
const DEFAULT_MAX_BACKOFF_MS = 15 * 60 * 1000;
const STALE_SENDING_MS = 5 * 60 * 1000;
const TEST_SEND_WINDOW_MS = 60_000;
const TEST_SEND_MAX_PER_WINDOW = 5;
const EMAIL_TEST_MAX_PER_ORG_PER_MINUTE = 5;
const EMAIL_TEST_MAX_PLATFORM_PER_MINUTE = 20;
const EMAIL_EVENT_MAX_PER_ORG_PER_HOUR = 60;
const EMAIL_EVENT_MAX_PLATFORM_PER_HOUR = 500;

async function countRecentEmailNotifications(
  db: Kysely<Database>,
  scope: { organizationId?: string; test: boolean; since: Date },
): Promise<number> {
  let query = db
    .selectFrom("notifications")
    .select(({ fn }) => fn.countAll<string>().as("count"))
    .where("channel", "=", "email")
    .where("created_at", ">=", scope.since);
  query = scope.test
    ? query.where("event_id", "is", null)
    : query.where("event_id", "is not", null);
  if (scope.organizationId) {
    query = query.where("organization_id", "=", scope.organizationId);
  }
  const row = await query.executeTakeFirstOrThrow();
  return Number(row.count);
}

export interface NotificationChannelView {
  id: string;
  organization_id: string;
  name: string;
  provider_code: string;
  destination: string;
  enabled: boolean;
  created_at: Date;
  updated_at: Date;
}

export interface NotificationDeliveryView {
  id: string;
  event_id: string | null;
  notification_channel_id: string | null;
  channel_name: string | null;
  channel: string;
  destination: string;
  status: NotificationStatus;
  attempts: number;
  last_error: string | null;
  next_attempt_at: Date;
  last_attempt_at: Date | null;
  sent_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreateNotificationChannelInput {
  name: string;
  providerCode: string;
  webhookUrl?: string;
  email?: string;
}

export interface UpdateNotificationChannelInput {
  name?: string;
  enabled?: boolean;
  webhookUrl?: string;
  email?: string;
}

interface DecryptedChannel {
  channel: NotificationChannelRecord;
  config: NotificationProviderConfig;
}

function notificationSecretAad(input: {
  organizationId: string;
  channelId: string;
  providerCode: string;
  componentType: string;
}): Buffer {
  return Buffer.from(
    JSON.stringify([
      "notification_channel",
      input.organizationId,
      input.channelId,
      input.providerCode,
      input.componentType,
    ]),
    "utf8",
  );
}

function channelView(row: {
  id: string;
  organization_id: string;
  name: string;
  provider_code: string;
  destination: string;
  enabled: boolean;
  created_at: Date;
  updated_at: Date;
}): NotificationChannelView {
  return {
    id: row.id,
    organization_id: row.organization_id,
    name: row.name,
    provider_code: row.provider_code,
    destination: row.destination,
    enabled: row.enabled,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function sanitizeError(error: unknown): string {
  if (error && typeof error === "object") {
    const name =
      "name" in error && typeof error.name === "string" && error.name ? error.name : "Error";
    const code =
      "code" in error &&
      typeof error.code === "string" &&
      /^[A-Za-z0-9_.:-]+$/.test(error.code)
        ? error.code
        : null;
    return code ? `${name} (${code})` : name;
  }
  return "UnknownError";
}

function deliveryError(code: string): Error {
  return Object.assign(new Error("Notification delivery failed"), {
    name: "NotificationDeliveryError",
    code,
  });
}

async function loadDecryptedChannel(
  db: Kysely<Database>,
  keyring: CredentialKeyring,
  providers: NotificationProviderRegistry,
  organizationId: string,
  channelId: string,
): Promise<DecryptedChannel> {
  const channel = await db
    .selectFrom("notification_channels")
    .selectAll()
    .where("id", "=", channelId)
    .where("organization_id", "=", organizationId)
    .executeTakeFirst();
  if (!channel) {
    throw new NotFoundError("Notification channel not found");
  }
  const provider = providers.get(channel.provider_code);
  let secret: string | null = null;
  if (provider.secretComponentType) {
    const component = await db
      .selectFrom("notification_channel_components")
      .selectAll()
      .where("channel_id", "=", channelId)
      .where("component_type", "=", provider.secretComponentType)
      .executeTakeFirst();
    if (!component) {
      throw deliveryError("channel_secret_missing");
    }
    secret = decryptCredentialComponent({
      ciphertext: component.ciphertext,
      nonce: component.nonce,
      keyVersion: component.key_version,
      encryptionAlgorithm: component.encryption_algorithm,
      aad: notificationSecretAad({
        organizationId,
        channelId,
        providerCode: channel.provider_code,
        componentType: provider.secretComponentType,
      }),
      keyring,
    });
  }
  // Re-validate at send time so every outbound request enforces the provider
  // allowlist even if stored data was modified outside the API.
  return {
    channel,
    config: provider.restoreConfig(channel.destination, secret),
  };
}

function selectChannelViews(db: Kysely<Database>, organizationId: string) {
  return db
    .selectFrom("notification_channels")
    .select([
      "id",
      "organization_id",
      "name",
      "provider_code",
      "destination",
      "enabled",
      "created_at",
      "updated_at",
    ])
    .where("organization_id", "=", organizationId);
}

export class NotificationChannelService {
  private readonly testSendBuckets = new Map<string, { count: number; resetAt: number }>();
  private readonly testSendsInFlight = new Set<string>();

  constructor(
    private readonly db: Kysely<Database>,
    private readonly authorizer: OrganizationAuthorizer,
    private readonly providers: NotificationProviderRegistry,
    private readonly keyring: CredentialKeyring,
  ) {}

  async access(actor: TenantActor): Promise<{ canManage: boolean }> {
    await this.assertPermission(actor, "read");
    try {
      await this.assertPermission(actor, "manage");
      return { canManage: true };
    } catch (error) {
      if (error instanceof ForbiddenError) return { canManage: false };
      throw error;
    }
  }

  async listProviders(actor: TenantActor): Promise<
    Array<{ providerCode: string; displayName: string; helpText: string }>
  > {
    await this.assertPermission(actor, "read");
    return this.providers.list();
  }

  async list(actor: TenantActor): Promise<NotificationChannelView[]> {
    await this.assertPermission(actor, "read");
    return (await selectChannelViews(this.db, actor.organizationId)
      .orderBy("created_at", "asc")
      .execute()).map(channelView);
  }

  async create(
    actor: TenantActor,
    input: CreateNotificationChannelInput,
  ): Promise<NotificationChannelView> {
    await this.assertPermission(actor, "manage");
    const provider = this.providers.get(input.providerCode);
    const config = provider.validateConfig({
      webhookUrl: input.webhookUrl,
      email: input.email,
    });
    const destination = provider.describeDestination(config);
    const channelId = randomUUID();
    const now = new Date();
    const name = input.name.trim();
    if (!name) {
      throw new ValidationError("Channel name is required");
    }
    const secret = provider.extractSecret(config);
    const encrypted =
      secret !== null
        ? encryptCredentialComponent({
            plaintext: secret,
            aad: notificationSecretAad({
              organizationId: actor.organizationId,
              channelId,
              providerCode: provider.providerCode,
              componentType: provider.secretComponentType ?? WEBHOOK_COMPONENT_TYPE,
            }),
            keyring: this.keyring,
          })
        : null;

    try {
      await this.db.transaction().execute(async (trx) => {
        await sql`SET TRANSACTION ISOLATION LEVEL READ COMMITTED`.execute(trx);
        const organization = await trx
          .selectFrom("organization")
          .select("id")
          .where("id", "=", actor.organizationId)
          .forUpdate()
          .executeTakeFirst();
        if (!organization) {
          throw new NotFoundError("Organization not found");
        }
        const { definition: plan } = await resolveOrganizationPlan(trx, actor.organizationId);
        if (provider.providerCode === "email" && !plan.features.emailAlerts) {
          throw new ForbiddenError(
            "Email alerts are available on the Essential plan",
            "plan_upgrade_required",
          );
        }
        const countRow = await trx
          .selectFrom("notification_channels")
          .select(({ fn }) => fn.countAll<string>().as("count"))
          .where("organization_id", "=", actor.organizationId)
          .executeTakeFirstOrThrow();
        if (Number(countRow.count) >= plan.limits.notificationChannels) {
          throw new ConflictError(
            `Your ${plan.name} plan allows at most ${plan.limits.notificationChannels} notification channels`,
            "notification_channel_limit_reached",
          );
        }
        await trx
          .insertInto("notification_channels")
          .values({
            id: channelId,
            organization_id: actor.organizationId,
            name,
            provider_code: provider.providerCode as "slack" | "discord" | "email",
            destination,
            enabled: true,
            created_by_user_id: actor.userId,
            created_at: now,
            updated_at: now,
          })
          .execute();
        if (encrypted && provider.secretComponentType) {
          await trx
            .insertInto("notification_channel_components")
            .values({
              channel_id: channelId,
              component_type: provider.secretComponentType,
              ciphertext: encrypted.ciphertext,
              nonce: encrypted.nonce,
              encryption_algorithm: encrypted.encryptionAlgorithm,
              key_version: encrypted.keyVersion,
              created_at: now,
              updated_at: now,
            })
            .execute();
        }
        await recordAudit(trx, {
          organizationId: actor.organizationId,
          actorUserId: actor.userId,
          action: "notification_channel.created",
          resourceType: "notification_channel",
          resourceId: channelId,
          sourceIp: actor.sourceIp,
          userAgent: actor.userAgent,
          metadata: { providerCode: provider.providerCode, name },
        });
      });
    } catch (error) {
      if (isPostgresError(error, "23505")) {
        throw new ConflictError(
          "A notification channel with that name already exists",
          "notification_channel_exists",
        );
      }
      throw error;
    }
    return this.get(actor.organizationId, channelId);
  }

  async update(
    actor: TenantActor,
    channelId: string,
    patch: UpdateNotificationChannelInput,
  ): Promise<NotificationChannelView> {
    await this.assertPermission(actor, "manage");
    const existing = await this.db
      .selectFrom("notification_channels")
      .selectAll()
      .where("id", "=", channelId)
      .where("organization_id", "=", actor.organizationId)
      .executeTakeFirst();
    if (!existing) {
      throw new NotFoundError("Notification channel not found");
    }

    const now = new Date();
    let destination: string | null = null;
    let encrypted: ReturnType<typeof encryptCredentialComponent> | null = null;
    let secretComponentType: string | null = null;
    if (patch.webhookUrl !== undefined || patch.email !== undefined) {
      const provider = this.providers.get(existing.provider_code);
      const config = provider.validateConfig({
        webhookUrl: patch.webhookUrl,
        email: patch.email,
      });
      destination = provider.describeDestination(config);
      const secret = provider.extractSecret(config);
      if (secret !== null && provider.secretComponentType) {
        secretComponentType = provider.secretComponentType;
        encrypted = encryptCredentialComponent({
          plaintext: secret,
          aad: notificationSecretAad({
            organizationId: actor.organizationId,
            channelId,
            providerCode: provider.providerCode,
            componentType: provider.secretComponentType,
          }),
          keyring: this.keyring,
        });
      }
    }

    try {
      await this.db.transaction().execute(async (trx) => {
        if (
          existing.provider_code === "email" &&
          (patch.enabled === true || patch.email !== undefined)
        ) {
          const { definition: plan } = await resolveOrganizationPlan(
            trx,
            actor.organizationId,
          );
          if (!plan.features.emailAlerts) {
            throw new ForbiddenError(
              "Email alerts are available on the Essential plan",
              "plan_upgrade_required",
            );
          }
        }
        await trx
          .updateTable("notification_channels")
          .set({
            ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
            ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
            ...(destination !== null ? { destination } : {}),
            updated_at: now,
          })
          .where("id", "=", channelId)
          .where("organization_id", "=", actor.organizationId)
          .execute();
        if (encrypted && secretComponentType) {
          const existingComponent = await trx
            .selectFrom("notification_channel_components")
            .select("id")
            .where("channel_id", "=", channelId)
            .where("component_type", "=", secretComponentType)
            .executeTakeFirst();
          if (existingComponent) {
            await trx
              .updateTable("notification_channel_components")
              .set({
                ciphertext: encrypted.ciphertext,
                nonce: encrypted.nonce,
                encryption_algorithm: encrypted.encryptionAlgorithm,
                key_version: encrypted.keyVersion,
                updated_at: now,
              })
              .where("id", "=", existingComponent.id)
              .execute();
          } else {
            await trx
              .insertInto("notification_channel_components")
              .values({
                channel_id: channelId,
                component_type: secretComponentType,
                ciphertext: encrypted.ciphertext,
                nonce: encrypted.nonce,
                encryption_algorithm: encrypted.encryptionAlgorithm,
                key_version: encrypted.keyVersion,
                created_at: now,
                updated_at: now,
              })
              .execute();
          }
        }
        await recordAudit(trx, {
          organizationId: actor.organizationId,
          actorUserId: actor.userId,
          action: "notification_channel.updated",
          resourceType: "notification_channel",
          resourceId: channelId,
          sourceIp: actor.sourceIp,
          userAgent: actor.userAgent,
          metadata: {
            changedFields: Object.entries(patch)
              .filter(([, value]) => value !== undefined)
              .map(([key]) => key),
          },
        });
      });
    } catch (error) {
      if (isPostgresError(error, "23505")) {
        throw new ConflictError(
          "A notification channel with that name already exists",
          "notification_channel_exists",
        );
      }
      throw error;
    }
    return this.get(actor.organizationId, channelId);
  }

  async delete(actor: TenantActor, channelId: string): Promise<void> {
    await this.assertPermission(actor, "manage");
    const existing = await this.get(actor.organizationId, channelId);
    await this.db.transaction().execute(async (trx) => {
      await trx
        .deleteFrom("notifications")
        .where("organization_id", "=", actor.organizationId)
        .where("notification_channel_id", "=", channelId)
        .where("status", "in", ["pending", "sending"])
        .execute();
      await trx
        .deleteFrom("notification_channels")
        .where("id", "=", channelId)
        .where("organization_id", "=", actor.organizationId)
        .execute();
      await recordAudit(trx, {
        organizationId: actor.organizationId,
        actorUserId: actor.userId,
        action: "notification_channel.deleted",
        resourceType: "notification_channel",
        resourceId: channelId,
        sourceIp: actor.sourceIp,
        userAgent: actor.userAgent,
        metadata: { providerCode: existing.provider_code, name: existing.name },
      });
    });
  }

  async test(actor: TenantActor, channelId: string): Promise<{ ok: true }> {
    await this.assertPermission(actor, "manage");
    const checkBucket = () => {
      const nowMs = Date.now();
      let bucket = this.testSendBuckets.get(actor.organizationId);
      if (!bucket || nowMs >= bucket.resetAt) {
        if (this.testSendBuckets.size > 5000) {
          for (const [key, existing] of this.testSendBuckets) {
            if (nowMs >= existing.resetAt) this.testSendBuckets.delete(key);
          }
        }
        bucket = { count: 0, resetAt: nowMs + TEST_SEND_WINDOW_MS };
        this.testSendBuckets.set(actor.organizationId, bucket);
      }
      if (bucket.count >= TEST_SEND_MAX_PER_WINDOW) {
        throw new RateLimitError("Too many test notifications; try again shortly");
      }
      return bucket;
    };
    // Reject over-limit requests before decrypting/loading channel data.
    checkBucket();
    const { channel, config } = await loadDecryptedChannel(
      this.db,
      this.keyring,
      this.providers,
      actor.organizationId,
      channelId,
    );
    if (channel.provider_code === "email") {
      const { definition: plan } = await resolveOrganizationPlan(this.db, actor.organizationId);
      if (!plan.features.emailAlerts) {
        throw new ForbiddenError(
          "Email alerts are available on the Essential plan",
          "plan_upgrade_required",
        );
      }
    }
    if (this.testSendsInFlight.has(channel.id)) {
      throw new RateLimitError("A test notification is already being sent for this channel");
    }
    const bucket = checkBucket();
    if (channel.provider_code === "email") {
      const since = new Date(Date.now() - TEST_SEND_WINDOW_MS);
      const [orgCount, platformCount] = await Promise.all([
        countRecentEmailNotifications(this.db, {
          organizationId: actor.organizationId,
          test: true,
          since,
        }),
        countRecentEmailNotifications(this.db, { test: true, since }),
      ]);
      if (
        orgCount >= EMAIL_TEST_MAX_PER_ORG_PER_MINUTE ||
        platformCount >= EMAIL_TEST_MAX_PLATFORM_PER_MINUTE
      ) {
        throw new RateLimitError("Too many test notifications; try again shortly");
      }
    }
    bucket.count += 1;
    this.testSendsInFlight.add(channel.id);
    const provider = this.providers.get(channel.provider_code);
    const notificationId = randomUUID();
    const now = new Date();
    try {
      await this.db
        .insertInto("notifications")
        .values({
          id: notificationId,
          organization_id: actor.organizationId,
          event_id: null,
          investigation_id: null,
          notification_channel_id: channel.id,
          channel: channel.provider_code,
          destination: channel.destination,
          status: "sending",
          attempts: 1,
          next_attempt_at: now,
          last_attempt_at: now,
        })
        .execute();
      try {
        await provider.send(config, {
          title: "Test notification",
          text: "This is a test alert from Honingbee. Your notification channel is working.",
          fields: [{ name: "Channel", value: channel.name }],
        });
        await this.db
          .updateTable("notifications")
          .set({ status: "sent", sent_at: new Date(), last_error: null, updated_at: new Date() })
          .where("id", "=", notificationId)
          .execute();
        await recordAudit(this.db, {
          organizationId: actor.organizationId,
          actorUserId: actor.userId,
          action: "notification_channel.tested",
          resourceType: "notification_channel",
          resourceId: channelId,
          sourceIp: actor.sourceIp,
          userAgent: actor.userAgent,
          metadata: { providerCode: channel.provider_code, status: "sent" },
        });
        return { ok: true };
      } catch (error) {
        const reason = sanitizeError(error);
        await this.db
          .updateTable("notifications")
          .set({ status: "failed", last_error: reason, updated_at: new Date() })
          .where("id", "=", notificationId)
          .execute();
        await recordAudit(this.db, {
          organizationId: actor.organizationId,
          actorUserId: actor.userId,
          action: "notification_channel.tested",
          resourceType: "notification_channel",
          resourceId: channelId,
          sourceIp: actor.sourceIp,
          userAgent: actor.userAgent,
          metadata: { providerCode: channel.provider_code, status: "failed", reason },
        });
        throw new ProviderOperationError("Notification provider failed during test send", error);
      }
    } finally {
      this.testSendsInFlight.delete(channel.id);
    }
  }

  async listDeliveries(actor: TenantActor, limit = 50): Promise<NotificationDeliveryView[]> {
    await this.assertPermission(actor, "read");
    const bounded = Math.min(Math.max(limit, 1), 200);
    const rows = await this.db
      .selectFrom("notifications")
      .leftJoin(
        "notification_channels",
        "notification_channels.id",
        "notifications.notification_channel_id",
      )
      .select([
        "notifications.id",
        "notifications.event_id",
        "notifications.notification_channel_id",
        "notification_channels.name as channel_name",
        "notifications.channel",
        "notifications.destination",
        "notifications.status",
        "notifications.attempts",
        "notifications.last_error",
        "notifications.next_attempt_at",
        "notifications.last_attempt_at",
        "notifications.sent_at",
        "notifications.created_at",
        "notifications.updated_at",
      ])
      .where("notifications.organization_id", "=", actor.organizationId)
      .orderBy("notifications.created_at", "desc")
      .limit(bounded)
      .execute();
    return rows as NotificationDeliveryView[];
  }

  private async get(organizationId: string, channelId: string): Promise<NotificationChannelView> {
    const row = await selectChannelViews(this.db, organizationId)
      .where("id", "=", channelId)
      .executeTakeFirst();
    if (!row) {
      throw new NotFoundError("Notification channel not found");
    }
    return channelView(row);
  }

  private assertPermission(actor: TenantActor, action: NotificationAction): Promise<void> {
    return this.authorizer.assertNotificationPermission({
      userId: actor.userId,
      organizationId: actor.organizationId,
      action,
    });
  }
}

export interface NotificationEventSummary {
  honeytokenName: string | null;
  operation: string | null;
  service: string | null;
  outcome: string | null;
  sourceIp: string | null;
  region: string | null;
  occurredAt: Date;
  errorCode: string | null;
}

export function buildEventNotificationMessage(event: NotificationEventSummary) {
  const fields = [
    { name: "Decoy", value: event.honeytokenName ?? "Unknown decoy" },
    {
      name: "Action",
      value: event.operation
        ? `${event.operation}${event.service ? ` on ${event.service}` : ""}`
        : "Unknown action",
    },
    { name: "Result", value: event.outcome ?? "unknown" },
    { name: "Source IP", value: event.sourceIp ?? "—" },
    { name: "Region", value: event.region ?? "—" },
    { name: "Time", value: event.occurredAt.toISOString() },
    ...(event.errorCode ? [{ name: "Error", value: event.errorCode }] : []),
  ];
  return {
    title: "Decoy key used",
    text: `${event.honeytokenName ?? "A decoy"} was used to make an AWS API call.`,
    fields,
  };
}

export interface NotificationDeliveryOptions {
  maxAttempts?: number;
  baseBackoffMs?: number;
  maxBackoffMs?: number;
}

export class NotificationDeliveryService {
  private readonly maxAttempts: number;
  private readonly baseBackoffMs: number;
  private readonly maxBackoffMs: number;

  constructor(
    private readonly db: Kysely<Database>,
    private readonly providers: NotificationProviderRegistry,
    private readonly keyring: CredentialKeyring,
    options: NotificationDeliveryOptions = {},
  ) {
    this.maxAttempts = options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS;
    this.baseBackoffMs = options.baseBackoffMs ?? DEFAULT_BASE_BACKOFF_MS;
    this.maxBackoffMs = options.maxBackoffMs ?? DEFAULT_MAX_BACKOFF_MS;
  }

  async deliverPending(limit = 20): Promise<{
    delivered: number;
    failed: number;
    retried: number;
  }> {
    const now = new Date();
    const staleCutoff = new Date(now.getTime() - STALE_SENDING_MS);
    const claimed = await this.db.transaction().execute(async (trx) => {
      const rows = await trx
        .selectFrom("notifications")
        .selectAll()
        .where(
          sql<boolean>`(notifications.status = 'pending' and notifications.next_attempt_at <= ${now}) or (notifications.status = 'sending' and notifications.updated_at < ${staleCutoff})`,
        )
        .orderBy("notifications.created_at", "asc")
        .limit(limit)
        .forUpdate()
        .skipLocked()
        .execute();
      if (rows.length === 0) return [];
      await trx
        .updateTable("notifications")
        .set({
          status: "sending",
          attempts: sql<number>`attempts + 1`,
          last_attempt_at: now,
          updated_at: now,
        })
        .where(
          "id",
          "in",
          rows.map((row) => row.id),
        )
        .execute();
      return rows.map((row) => ({ ...row, attempts: row.attempts + 1 }));
    });

    let delivered = 0;
    let failed = 0;
    let retried = 0;
    for (const notification of claimed) {
      try {
        await this.deliverOne(notification);
        await this.db
          .updateTable("notifications")
          .set({
            status: "sent",
            sent_at: new Date(),
            last_error: null,
            updated_at: new Date(),
          })
          .where("id", "=", notification.id)
          .execute();
        delivered += 1;
      } catch (error) {
        const reason = sanitizeError(error);
        const attempts = notification.attempts;
        const updatedAt = new Date();
        if (attempts >= this.maxAttempts) {
          await this.db
            .updateTable("notifications")
            .set({ status: "failed", last_error: reason, updated_at: updatedAt })
            .where("id", "=", notification.id)
            .execute();
          failed += 1;
        } else {
          const delay = Math.min(
            this.baseBackoffMs * 2 ** Math.max(0, attempts - 1),
            this.maxBackoffMs,
          );
          await this.db
            .updateTable("notifications")
            .set({
              status: "pending",
              last_error: reason,
              next_attempt_at: new Date(updatedAt.getTime() + delay),
              updated_at: updatedAt,
            })
            .where("id", "=", notification.id)
            .execute();
          retried += 1;
        }
      }
    }
    return { delivered, failed, retried };
  }

  private async deliverOne(notification: {
    id: string;
    organization_id: string;
    event_id: string | null;
    notification_channel_id: string | null;
  }): Promise<void> {
    if (!notification.notification_channel_id) {
      throw deliveryError("channel_missing");
    }
    if (!notification.event_id) {
      throw deliveryError("event_missing");
    }
    const { channel, config } = await loadDecryptedChannel(
      this.db,
      this.keyring,
      this.providers,
      notification.organization_id,
      notification.notification_channel_id,
    );
    if (!channel.enabled) {
      throw deliveryError("channel_disabled");
    }
    if (channel.provider_code === "email") {
      const { definition: plan } = await resolveOrganizationPlan(
        this.db,
        notification.organization_id,
      );
      if (!plan.features.emailAlerts) {
        throw deliveryError("plan_upgrade_required");
      }
      const since = new Date(Date.now() - 60 * 60 * 1000);
      const [orgCount, platformCount] = await Promise.all([
        countRecentEmailNotifications(this.db, {
          organizationId: notification.organization_id,
          test: false,
          since,
        }),
        countRecentEmailNotifications(this.db, { test: false, since }),
      ]);
      if (
        orgCount > EMAIL_EVENT_MAX_PER_ORG_PER_HOUR ||
        platformCount > EMAIL_EVENT_MAX_PLATFORM_PER_HOUR
      ) {
        throw deliveryError("email_rate_limited");
      }
    }
    const event = await this.db
      .selectFrom("events")
      .leftJoin("credentials", "credentials.id", "events.credential_id")
      .leftJoin("honeytokens", "honeytokens.id", "credentials.honeytoken_id")
      .select([
        "events.operation",
        "events.service",
        "events.outcome",
        "events.source_ip",
        "events.region",
        "events.occurred_at",
        "events.event_data",
        "honeytokens.name as honeytoken_name",
      ])
      .where("events.id", "=", notification.event_id)
      .where("events.organization_id", "=", notification.organization_id)
      .executeTakeFirst();
    if (!event) {
      throw deliveryError("event_missing");
    }
    const data =
      event.event_data && typeof event.event_data === "object"
        ? (event.event_data as Record<string, unknown>)
        : {};
    const provider = this.providers.get(channel.provider_code);
    await provider.send(
      config,
      buildEventNotificationMessage({
        honeytokenName: event.honeytoken_name,
        operation: event.operation,
        service: event.service,
        outcome: event.outcome,
        sourceIp: event.source_ip,
        region: event.region,
        occurredAt: event.occurred_at,
        errorCode: typeof data.errorCode === "string" ? data.errorCode : null,
      }),
    );
  }
}
