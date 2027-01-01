import Fastify, { type FastifyInstance } from "fastify";
import secureJsonParse from "secure-json-parse";
import cors from "@fastify/cors";
import type { Kysely } from "kysely";
import type { Auth } from "@honingbee/auth";
import {
  BetterAuthOrganizationAuthorizer,
  createPlatformAdminAuthorizer,
} from "@honingbee/auth";
import {
  AppError,
  CredentialService,
  EventIngestionService,
  NotificationChannelService,
  NotificationProviderRegistry,
  OrganizationPlanService,
  ProviderAccountService,
  HoneytokenService,
  InvestigationService,
  ProviderRegistry,
  SecurityChecklistService,
  SecurityEventService,
  StripeBillingService,
  createDefaultNotificationProviderRegistry,
  type CredentialKeyring,
  type PlatformAdminAuthorizer,
  type PlatformEventSink,
  type StripeBillingConfig,
} from "@honingbee/core";
import type { Database } from "@honingbee/database";
import { ZodError } from "zod";
import { registerAuthRoutes } from "./routes/auth";
import { registerCredentialRoutes } from "./routes/credentials";
import { registerProviderAccountRoutes } from "./routes/provider-accounts";
import { registerHoneytokenRoutes } from "./routes/honeytokens";
import { registerEventRoutes } from "./routes/events";
import { registerChecklistRoutes } from "./routes/checklist";
import { registerInvestigationRoutes } from "./routes/investigations";
import { registerIngestRoutes } from "./routes/ingest";
import { registerNotificationRoutes } from "./routes/notifications";
import { registerPlanRoutes } from "./routes/plan";
import { registerAdminOrganizationRoutes } from "./routes/admin-organizations";
import { registerBillingRoutes } from "./routes/billing";
import { requireSession } from "./request-context";

export interface AppDependencies {
  db: Kysely<Database>;
  auth: Auth;
  platformAdminUserIds: string[];
  credentialKeyring: CredentialKeyring;
  providerRegistry?: ProviderRegistry;
  notificationProviderRegistry?: NotificationProviderRegistry;
  platformEventSink?: PlatformEventSink;
  detectionIngestApiKey?: string;
  stripeBilling?: StripeBillingConfig;
  webOrigins?: string[];
  logger?: boolean;
}

declare module "fastify" {
  interface FastifyRequest {
    rawBody?: string;
  }

  interface FastifyInstance {
    db: Kysely<Database>;
    auth: Auth;
    honeytokenService: HoneytokenService;
    providerAccountService: ProviderAccountService;
    credentialService: CredentialService;
    securityEventService: SecurityEventService;
    eventIngestionService: EventIngestionService;
    notificationChannelService: NotificationChannelService;
    securityChecklistService: SecurityChecklistService;
    investigationService: InvestigationService;
    organizationPlanService: OrganizationPlanService;
    stripeBillingService: StripeBillingService;
    platformAdminAuthorizer: PlatformAdminAuthorizer;
    providerRegistry: ProviderRegistry;
  }
}

export function buildApp(deps: AppDependencies): FastifyInstance {
  const app = Fastify({ logger: deps.logger ?? false });

  app.removeContentTypeParser("application/json");
  app.addContentTypeParser(
    "application/json",
    { parseAs: "buffer" },
    (request, body, done) => {
      const rawBody = Buffer.isBuffer(body) ? body.toString("utf8") : String(body);
      if (request.url.split("?")[0] === "/api/billing/webhook") {
        request.rawBody = rawBody;
      }
      if (!rawBody.trim()) {
        const emptyError = new Error("Empty JSON body") as Error & { statusCode?: number };
        emptyError.statusCode = 400;
        done(emptyError, undefined);
        return;
      }
      try {
        done(null, secureJsonParse(rawBody));
      } catch (error) {
        const parseError =
          error instanceof Error ? error : new Error("Invalid JSON body");
        (parseError as Error & { statusCode?: number }).statusCode = 400;
        done(parseError, undefined);
      }
    },
  );

  if (deps.webOrigins && deps.webOrigins.length > 0) {
    app.register(cors, {
      origin: deps.webOrigins,
      credentials: true,
      methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Organization-Id"],
      maxAge: 86400,
    });
  }

  const organizationAuthorizer = new BetterAuthOrganizationAuthorizer(deps.db);
  const platformAdminAuthorizer = createPlatformAdminAuthorizer(deps.platformAdminUserIds);
  const providerRegistry = deps.providerRegistry ?? new ProviderRegistry();
  const notificationProviderRegistry =
    deps.notificationProviderRegistry ?? createDefaultNotificationProviderRegistry();

  app.decorateRequest("platformActor", null);
  app.decorate("db", deps.db);
  app.decorate("auth", deps.auth);
  app.decorate("platformAdminAuthorizer", platformAdminAuthorizer);
  app.decorate("providerRegistry", providerRegistry);
  app.decorate(
    "honeytokenService",
    new HoneytokenService(deps.db, organizationAuthorizer, deps.platformEventSink),
  );
  app.decorate("providerAccountService", new ProviderAccountService(deps.db, platformAdminAuthorizer));
  app.decorate(
    "credentialService",
    new CredentialService(
      deps.db,
      organizationAuthorizer,
      providerRegistry,
      deps.credentialKeyring,
      deps.platformEventSink,
    ),
  );
  app.decorate(
    "securityEventService",
    new SecurityEventService(deps.db, organizationAuthorizer),
  );
  app.decorate(
    "securityChecklistService",
    new SecurityChecklistService(deps.db, organizationAuthorizer),
  );
  app.decorate(
    "investigationService",
    new InvestigationService(deps.db, organizationAuthorizer),
  );
  app.decorate(
    "organizationPlanService",
    new OrganizationPlanService(
      deps.db,
      organizationAuthorizer,
      platformAdminAuthorizer,
    ),
  );
  app.decorate(
    "stripeBillingService",
    new StripeBillingService(
      deps.db,
      organizationAuthorizer,
      deps.stripeBilling,
      deps.platformEventSink,
    ),
  );
  app.decorate(
    "eventIngestionService",
    new EventIngestionService(deps.db, providerRegistry, deps.platformEventSink),
  );
  app.decorate(
    "notificationChannelService",
    new NotificationChannelService(
      deps.db,
      organizationAuthorizer,
      notificationProviderRegistry,
      deps.credentialKeyring,
    ),
  );

  app.addContentTypeParser(
    "application/x-www-form-urlencoded",
    { parseAs: "string" },
    (_request, body, done) => done(null, body),
  );

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply
        .status(error.statusCode)
        .send({ error: { code: error.code, message: error.message } });
    }
    if (error instanceof ZodError) {
      const message = error.issues
        .map((issue) => `${issue.path.join(".") || "body"}: ${issue.message}`)
        .join("; ");
      return reply
        .status(400)
        .send({ error: { code: "validation_error", message } });
    }
    const statusCode = (error as { statusCode?: unknown }).statusCode;
    if (typeof statusCode === "number" && statusCode >= 400 && statusCode < 500) {
      return reply.status(statusCode).send({
        error: {
          code: "bad_request",
          message: "Invalid request",
        },
      });
    }
    request.log.error({ err: error }, "Unhandled request error");
    return reply
      .status(500)
      .send({ error: { code: "internal_error", message: "Internal server error" } });
  });

  app.get("/health", async () => {
    await app.db.selectFrom("providers").select("id").limit(1).execute();
    return { status: "ok" };
  });

  app.get("/api/me", async (request) => {
    const session = await requireSession(app, request);
    const identity = {
      userId: session.userId,
      email: session.email,
      emailVerified: session.emailVerified,
    };
    return {
      isPlatformAdmin: app.platformAdminAuthorizer.isPlatformAdmin(identity),
    };
  });

  registerAuthRoutes(app);
  registerHoneytokenRoutes(app);
  registerCredentialRoutes(app);
  registerEventRoutes(app);
  registerInvestigationRoutes(app);
  registerChecklistRoutes(app);
  registerIngestRoutes(app, { apiKey: deps.detectionIngestApiKey });
  registerNotificationRoutes(app);
  registerPlanRoutes(app);
  registerBillingRoutes(app);
  registerProviderAccountRoutes(app);
  registerAdminOrganizationRoutes(app);

  return app;
}
