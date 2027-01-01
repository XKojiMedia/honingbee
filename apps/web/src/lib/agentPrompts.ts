import type { SecurityChecklist, SecurityEvent } from "../api";
import { translate, type Locale, type MessageKey } from "../i18n";

const MAX_ACTIVITY_EVENTS = 50;

function text(locale: Locale, key: string): string {
  return translate(locale, key as MessageKey);
}

function safeField(value: string | null | undefined, maxLength = 200): string {
  if (!value) return "-";
  const cleaned = value.replace(/[\r\n|]+/g, " ").trim();
  if (!cleaned) return "-";
  return cleaned.slice(0, maxLength);
}

function checklistItemTitle(locale: Locale, itemId: string): string {
  return text(locale, `checklist.item.${itemId}.title`);
}

export function buildChecklistPrompt(
  locale: Locale,
  checklist: SecurityChecklist,
  noteDrafts: Record<string, string> = {},
): string {
  const items = checklist.sections.flatMap((section) => section.items);
  const handled = items.filter(
    (item) => item.status === "done" || item.status === "not_applicable",
  ).length;
  const notApplicable = items.filter((item) => item.status === "not_applicable").length;

  const lines = [
    text(locale, "agentPrompt.checklist.intro"),
    "",
    text(locale, "agentPrompt.checklist.context"),
    "",
    translate(locale, "agentPrompt.checklist.progress", {
      done: handled,
      total: items.length,
      notApplicable,
    }),
  ];

  if (checklist.suggested_focus.length > 0) {
    lines.push("", text(locale, "agentPrompt.checklist.focus"));
    for (const focus of checklist.suggested_focus) {
      const reasons = focus.reason_codes
        .map((code) => text(locale, `checklist.reason.${code}`))
        .join(" · ");
      lines.push(
        `- ${checklistItemTitle(locale, focus.item_id)} (\`${focus.item_id}\`): ${reasons}`,
      );
    }
  }

  lines.push("", text(locale, "agentPrompt.checklist.items"));
  for (const section of checklist.sections) {
    lines.push("", `## ${text(locale, `checklist.section.${section.id}.title`)}`);
    for (const item of section.items) {
      const title = checklistItemTitle(locale, item.item_id);
      const status = text(locale, `status.${item.status}`);
      lines.push(`- [${status}] ${title} (\`${item.item_id}\`)`);
      const note = (noteDrafts[item.item_id] ?? item.note ?? "").replace(/\s+/g, " ").trim();
      if (note) lines.push(`  - ${text(locale, "agentPrompt.note")}: ${note}`);
      if (item.references.length > 0) {
        lines.push(
          `  - ${text(locale, "agentPrompt.references")}: ${item.references.join(" · ")}`,
        );
      }
    }
  }

  lines.push("", text(locale, "agentPrompt.checklist.reference"));
  return lines.join("\n");
}

export function buildActivityPrompt(locale: Locale, events: SecurityEvent[]): string {
  const shown = events.slice(0, MAX_ACTIVITY_EVENTS);
  const lines = [
    text(locale, "agentPrompt.activity.intro"),
    "",
    text(locale, "agentPrompt.activity.context"),
    "",
    translate(locale, "agentPrompt.activity.list", { count: shown.length }),
    text(locale, "agentPrompt.activity.columns"),
  ];

  for (const event of shown) {
    lines.push(
      [
        event.occurred_at,
        safeField(event.service),
        safeField(event.operation),
        safeField(event.region),
        safeField(event.outcome),
        safeField(event.error_code),
        safeField(event.honeytoken_name),
      ].join(" | "),
    );
  }

  if (events.length > shown.length) {
    lines.push(
      "",
      translate(locale, "agentPrompt.activity.truncated", {
        shown: shown.length,
        total: events.length,
      }),
    );
  }

  lines.push(
    "",
    text(locale, "agentPrompt.activity.instructions"),
    "",
    text(locale, "agentPrompt.activity.reference"),
  );
  return lines.join("\n");
}
