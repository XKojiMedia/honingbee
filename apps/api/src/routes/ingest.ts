import { createHash, timingSafeEqual } from "node:crypto";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { ValidationError } from "@honingbee/core";

const INGEST_HEADER = "x-honeybee-ingest-key";
const INGEST_BODY_LIMIT = 64 * 1024;
const MAX_EVENT_AGE_MS = 2 * 60 * 60 * 1000;
const MAX_FUTURE_SKEW_MS = 5 * 60 * 1000;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 120;

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function headerValue(request: FastifyRequest): string | null {
  const raw = request.headers[INGEST_HEADER];
  if (Array.isArray(raw)) return null;
  return typeof raw === "string" && raw.length > 0 ? raw : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function allowRequest(ip: string): boolean {
  const now = Date.now();
  const existing = rateBuckets.get(ip);
  if (!existing || now >= existing.resetAt) {
    if (rateBuckets.size > 5000) {
      for (const [key, bucket] of rateBuckets) {
        if (now >= bucket.resetAt) rateBuckets.delete(key);
      }
    }
    rateBuckets.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  if (existing.count >= RATE_MAX_REQUESTS) return false;
  existing.count += 1;
  return true;
}

export function registerIngestRoutes(
  app: FastifyInstance,
  options: { apiKey?: string },
): void {
  const configuredKey = options.apiKey?.trim();
  const configuredDigest = configuredKey ? digest(configuredKey) : null;

  app.post(
    "/api/ingest/aws/cloudtrail",
    {
      bodyLimit: INGEST_BODY_LIMIT,
      onRequest: async (request: FastifyRequest, reply: FastifyReply) => {
        if (!configuredDigest) {
          return reply
            .status(404)
            .send({ error: { code: "not_found", message: "Resource not found" } });
        }
        if (!allowRequest(request.ip)) {
          return reply
            .status(429)
            .send({ error: { code: "rate_limited", message: "Too many requests" } });
        }
        const provided = headerValue(request);
        if (!provided || !timingSafeEqual(digest(provided), configuredDigest)) {
          return reply
            .status(401)
            .send({ error: { code: "unauthorized", message: "Unauthorized" } });
        }
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const body = request.body;
      if (
        !isRecord(body) ||
        body["detail-type"] !== "AWS API Call via CloudTrail" ||
        !isRecord(body.detail)
      ) {
        return reply
          .status(400)
          .send({ error: { code: "validation_error", message: "Invalid CloudTrail event" } });
      }
      const detail = body.detail;
      const recipientAccountId =
        typeof detail.recipientAccountId === "string" ? detail.recipientAccountId : null;
      const envelopeAccountId = typeof body.account === "string" ? body.account : null;
      if (
        !recipientAccountId ||
        !/^[0-9]{12}$/.test(recipientAccountId) ||
        (envelopeAccountId !== null && envelopeAccountId !== recipientAccountId)
      ) {
        return reply
          .status(400)
          .send({ error: { code: "validation_error", message: "Invalid CloudTrail event" } });
      }
      const eventTimeRaw = typeof detail.eventTime === "string" ? detail.eventTime : null;
      const eventTime = eventTimeRaw ? Date.parse(eventTimeRaw) : Number.NaN;
      if (
        Number.isNaN(eventTime) ||
        eventTime < Date.now() - MAX_EVENT_AGE_MS ||
        eventTime > Date.now() + MAX_FUTURE_SKEW_MS
      ) {
        return reply
          .status(400)
          .send({ error: { code: "validation_error", message: "Invalid CloudTrail event" } });
      }
      try {
        // Strip responseElements (which can contain STS credentials or PII)
        // before the event reaches the ingest/normalization path.
        const sanitizedDetail = { ...detail };
        delete sanitizedDetail.responseElements;
        await app.eventIngestionService.ingestRaw("aws", { ...body, detail: sanitizedDetail });
        return reply.status(200).send({ ok: true });
      } catch (error) {
        if (error instanceof ValidationError) {
          return reply
            .status(400)
            .send({ error: { code: "validation_error", message: "Invalid CloudTrail event" } });
        }
        throw error;
      }
    },
  );
}
