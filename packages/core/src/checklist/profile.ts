import { z } from "zod";
import { SECURITY_CHECKLIST_ITEM_IDS } from "./template";

export const SECURITY_PROFILE_SECTORS = [
  "technology",
  "professional_services",
  "retail_ecommerce",
  "healthcare",
  "manufacturing",
  "construction",
  "hospitality",
  "education",
  "financial",
  "transport_logistics",
  "other",
  "unsure",
] as const;

export const SECURITY_PROFILE_EMPLOYEE_BANDS = [
  "1-9",
  "10-49",
  "50-249",
  "250+",
  "unsure",
] as const;

export const SECURITY_PROFILE_TOOLS = [
  "microsoft_365",
  "google_workspace",
  "aws",
  "developer_ci",
  "ai_coding_agents",
  "website_or_shop",
  "remote_work_byod",
] as const;

export const SECURITY_PROFILE_IT_SUPPORT = [
  "in_house",
  "it_supplier",
  "none",
  "unsure",
] as const;

export const SECURITY_PROFILE_CONCERNS = [
  "phishing",
  "stolen_credentials",
  "ransomware_backups",
  "website_takeover",
  "lost_devices",
] as const;

export const SECURITY_PROFILE_CBW_STATUS = ["in_scope", "not_in_scope", "unsure"] as const;

export const organizationSecurityProfilePatchSchema = z
  .object({
    sector: z.enum(SECURITY_PROFILE_SECTORS).nullable().optional(),
    employeeBand: z.enum(SECURITY_PROFILE_EMPLOYEE_BANDS).nullable().optional(),
    tools: z.array(z.enum(SECURITY_PROFILE_TOOLS)).max(SECURITY_PROFILE_TOOLS.length).optional(),
    itSupport: z.enum(SECURITY_PROFILE_IT_SUPPORT).nullable().optional(),
    concerns: z
      .array(z.enum(SECURITY_PROFILE_CONCERNS))
      .max(SECURITY_PROFILE_CONCERNS.length)
      .optional(),
    cbwStatus: z.enum(SECURITY_PROFILE_CBW_STATUS).nullable().optional(),
    crownJewels: z.string().trim().max(1000).nullable().optional(),
  })
  .strict()
  .refine((patch) => Object.keys(patch).length > 0, "At least one field is required");

export type UpdateOrganizationSecurityProfileInput = z.infer<
  typeof organizationSecurityProfilePatchSchema
>;

export interface OrganizationSecurityProfileView {
  sector: string | null;
  employee_band: string | null;
  tools: string[];
  it_support: string | null;
  concerns: string[];
  cbw_status: string | null;
  crown_jewels: string | null;
  updated_at: Date | null;
}

export interface SuggestedChecklistFocus {
  item_id: string;
  reason_codes: string[];
}

function addReason(
  reasonsByItem: Map<string, string[]>,
  completedItemIds: ReadonlySet<string>,
  itemId: string,
  reasonCode: string,
): void {
  if (completedItemIds.has(itemId)) return;
  const reasons = reasonsByItem.get(itemId) ?? [];
  if (!reasons.includes(reasonCode)) reasons.push(reasonCode);
  reasonsByItem.set(itemId, reasons);
}

export function suggestChecklistFocus(
  profile: OrganizationSecurityProfileView | null,
  completedItemIds: ReadonlySet<string>,
  limit?: number,
): SuggestedChecklistFocus[] {
  if (!profile) return [];
  const reasonsByItem = new Map<string, string[]>();
  const add = (itemId: string, reason: string) =>
    addReason(reasonsByItem, completedItemIds, itemId, reason);
  const toolOrder = new Map<string, number>(
    SECURITY_PROFILE_TOOLS.map((tool, index) => [tool, index]),
  );
  const orderedTools = [...profile.tools].sort(
    (left, right) => (toolOrder.get(left) ?? 999) - (toolOrder.get(right) ?? 999),
  );

  for (const tool of orderedTools) {
    if (tool === "microsoft_365") {
      for (const itemId of [
        "accounts-mfa",
        "accounts-admin",
        "cloud-admin",
        "cloud-spend-limits",
        "backups-cloud",
      ]) {
        add(itemId, "uses_microsoft_365");
      }
    }
    if (tool === "google_workspace") {
      for (const itemId of [
        "accounts-mfa",
        "accounts-admin",
        "cloud-admin",
        "cloud-spend-limits",
        "backups-cloud",
      ]) {
        add(itemId, "uses_google_workspace");
      }
    }
    if (tool === "aws") {
      for (const itemId of [
        "cloud-admin",
        "cloud-keys",
        "cloud-secrets",
        "cloud-spend-limits",
        "cloud-decoy",
        "devices-laptop-decoys",
        "devices-github-decoys",
      ]) {
        add(itemId, "uses_aws");
      }
    }
    if (tool === "developer_ci") {
      for (const itemId of [
        "devices-auto-run-scripts",
        "devices-ci-hardening",
        "devices-release-age",
        "devices-checksums",
      ]) {
        add(itemId, "uses_developer_ci");
      }
    }
    if (tool === "ai_coding_agents") {
      for (const itemId of [
        "devices-auto-run-scripts",
        "access-least-privilege",
        "cloud-spend-limits",
      ]) {
        add(itemId, "uses_ai_coding_agents");
      }
    }
    if (tool === "website_or_shop") {
      for (const itemId of [
        "websites-registrar",
        "websites-https",
        "websites-patching",
        "websites-admin",
      ]) {
        add(itemId, "has_website_or_shop");
      }
    }
    if (tool === "remote_work_byod") {
      for (const itemId of [
        "devices-encryption",
        "devices-admin",
        "devices-endpoint-protection",
        "network-firewall",
      ]) {
        add(itemId, "remote_work_byod");
      }
    }
  }

  if (profile.it_support === "none") {
    for (const itemId of [
      "incident-plan",
      "incident-contacts",
      "backups-automatic",
      "backups-restore",
    ]) {
      add(itemId, "no_it_support");
    }
  }
  if (profile.it_support === "it_supplier") {
    for (const itemId of ["access-vendors", "incident-contacts", "assets-risk-review"]) {
      add(itemId, "uses_it_supplier");
    }
  }

  const concernOrder = new Map<string, number>(
    SECURITY_PROFILE_CONCERNS.map((concern, index) => [concern, index]),
  );
  const orderedConcerns = [...profile.concerns].sort(
    (left, right) => (concernOrder.get(left) ?? 999) - (concernOrder.get(right) ?? 999),
  );
  for (const concern of orderedConcerns) {
    if (concern === "phishing") {
      for (const itemId of ["email-phishing", "email-spf-dkim-dmarc", "people-awareness"]) {
        add(itemId, "concern_phishing");
      }
    }
    if (concern === "stolen_credentials") {
      for (const itemId of [
        "accounts-mfa",
        "accounts-admin",
        "cloud-decoy",
        "cloud-keys",
        "devices-laptop-decoys",
        "devices-github-decoys",
      ]) {
        add(itemId, "concern_stolen_credentials");
      }
    }
    if (concern === "ransomware_backups") {
      for (const itemId of ["backups-automatic", "backups-restore", "backups-offline"]) {
        add(itemId, "concern_ransomware_backups");
      }
    }
    if (concern === "website_takeover") {
      for (const itemId of ["websites-registrar", "websites-https", "websites-patching"]) {
        add(itemId, "concern_website_takeover");
      }
    }
    if (concern === "lost_devices") {
      for (const itemId of [
        "devices-encryption",
        "devices-admin",
        "devices-endpoint-protection",
      ]) {
        add(itemId, "concern_lost_devices");
      }
    }
  }

  if (profile.cbw_status === "in_scope" || profile.cbw_status === "unsure") {
    for (const itemId of ["assets-risk-review", "incident-plan", "access-inventory"]) {
      add(itemId, "cbw_may_apply");
    }
  }

  const order = new Map(SECURITY_CHECKLIST_ITEM_IDS.map((itemId, index) => [itemId, index]));
  const sorted = [...reasonsByItem.entries()]
    .map(([item_id, reason_codes]) => ({ item_id, reason_codes }))
    .sort(
      (left, right) =>
        right.reason_codes.length - left.reason_codes.length ||
        (order.get(left.item_id) ?? 0) - (order.get(right.item_id) ?? 0),
    );
  if (limit === undefined) return sorted;
  const safeLimit = Number.isFinite(limit) ? Math.max(0, Math.floor(limit)) : 0;
  return sorted.slice(0, safeLimit);
}
