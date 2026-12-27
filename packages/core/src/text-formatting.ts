// Shared text escaping/truncation helpers for outbound notifications and
// platform-event webhooks. Provider-specific syntax stays in the wrappers.

export function truncateText(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

/**
 * Replaces C0/DEL/C1 controls with spaces and removes Unicode format
 * characters (zero-width, bidi overrides, BOM) to prevent visual spoofing.
 */
export function stripControlCharacters(value: string): string {
  return value.replace(/[\u0000-\u001f\u007f-\u009f]+/g, " ").replace(/\p{Cf}/gu, "");
}

/** Escapes Slack mrkdwn control characters (`<`, `>`, `&`) after stripping controls. */
export function escapeSlackMrkdwn(value: string): string {
  return stripControlCharacters(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/**
 * Discord renders Markdown in embeds; escape formatting/link/mention syntax
 * after stripping controls so tenant-controlled text cannot spoof alerts.
 */
export function escapeDiscordMarkdown(value: string): string {
  return stripControlCharacters(value).replace(/([\\*_~`|><\[\]()#])/g, "\\$1");
}

/** Discord embed field value wrapped in inline code (existing platform-event style). */
export function formatDiscordInlineCode(value: string, max = 980): string {
  const singleLine = stripControlCharacters(value).replace(/`/g, "'").trim();
  return `\`${truncateText(singleLine || "—", max)}\``;
}
