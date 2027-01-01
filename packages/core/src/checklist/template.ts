export const SECURITY_CHECKLIST_STATUSES = [
  "todo",
  "in_progress",
  "done",
  "not_applicable",
] as const;

export type SecurityChecklistStatus = (typeof SECURITY_CHECKLIST_STATUSES)[number];

export interface SecurityChecklistSectionTemplate {
  id: string;
  itemIds: readonly string[];
}

// Static baseline template; customer responses live in security_checklist_items.
export const SECURITY_CHECKLIST_SECTIONS = [
  {
    id: "accounts",
    itemIds: [
      "accounts-mfa",
      "accounts-admin",
      "accounts-password-manager",
      "accounts-offboarding",
    ],
  },
  {
    id: "devices",
    itemIds: [
      "devices-updates",
      "devices-encryption",
      "devices-endpoint-protection",
      "devices-admin",
    ],
  },
  {
    id: "backups",
    itemIds: [
      "backups-automatic",
      "backups-restore",
      "backups-offline",
      "backups-cloud",
    ],
  },
  {
    id: "email",
    itemIds: [
      "email-spf-dkim-dmarc",
      "email-phishing",
      "email-payment",
    ],
  },
  {
    id: "access",
    itemIds: [
      "access-inventory",
      "access-least-privilege",
      "access-vendors",
      "access-unused",
    ],
  },
  {
    id: "cloud",
    itemIds: [
      "cloud-secrets",
      "cloud-admin",
      "cloud-keys",
      "cloud-decoy",
    ],
  },
  {
    id: "incident",
    itemIds: [
      "incident-contacts",
      "incident-alerts",
      "incident-isolate",
      "incident-log",
    ],
  },
  {
    id: "websites",
    itemIds: [
      "websites-registrar",
      "websites-https",
      "websites-patching",
      "websites-admin",
    ],
  },
] as const satisfies readonly SecurityChecklistSectionTemplate[];

export const SECURITY_CHECKLIST_ITEM_IDS: readonly string[] =
  SECURITY_CHECKLIST_SECTIONS.flatMap((section) => section.itemIds);

export function isSecurityChecklistItemId(value: string): boolean {
  return SECURITY_CHECKLIST_ITEM_IDS.includes(value);
}

export function isSecurityChecklistStatus(value: string): value is SecurityChecklistStatus {
  return (SECURITY_CHECKLIST_STATUSES as readonly string[]).includes(value);
}
