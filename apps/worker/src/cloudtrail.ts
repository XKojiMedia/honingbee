import { gunzipSync } from "node:zlib";

export const MAX_COMPRESSED_LOG_BYTES = 25 * 1024 * 1024;
export const MAX_DECOMPRESSED_LOG_BYTES = 100 * 1024 * 1024;

/**
 * CloudTrail S3 log files are gzip-compressed JSON documents containing a
 * `Records` array of raw CloudTrail events. Decompression is bounded to avoid
 * gzip-bomb memory exhaustion.
 */
export function parseCloudTrailLog(
  compressed: Uint8Array,
  maxDecompressedBytes: number = MAX_DECOMPRESSED_LOG_BYTES,
): unknown[] {
  if (compressed.byteLength > MAX_COMPRESSED_LOG_BYTES) {
    throw new Error("CloudTrail log object exceeds max compressed size");
  }
  const decompressed = gunzipSync(Buffer.from(compressed), {
    maxOutputLength: maxDecompressedBytes,
  });
  if (decompressed.byteLength > maxDecompressedBytes) {
    throw new Error("CloudTrail log object exceeds max decompressed size");
  }
  const parsed = JSON.parse(decompressed.toString("utf8")) as { Records?: unknown };
  return Array.isArray(parsed.Records) ? parsed.Records : [];
}
