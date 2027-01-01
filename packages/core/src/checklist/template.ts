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
// Items are mapped to public Dutch/EU SME guidance and CIS Controls v8.1.
// See docs/checklist-validation.md for the full rationale and limitations.
export const SECURITY_CHECKLIST_SECTIONS = [
  {
    id: "assets",
    itemIds: [
      "assets-inventory",
      "assets-crown-jewels",
      "assets-risk-review",
      "assets-data-retention",
    ],
  },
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
      "devices-default-settings",
      "devices-supported-software",
      "network-firewall",
      "devices-release-age",
      "devices-auto-upgrades",
      "devices-auto-run-scripts",
      "devices-ci-hardening",
      "devices-checksums",
      "devices-laptop-decoys",
      "devices-github-decoys",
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
    id: "people",
    itemIds: ["people-awareness", "people-data-handling"],
  },
  {
    id: "access",
    itemIds: [
      "access-inventory",
      "access-least-privilege",
      "access-vendors",
      "access-unused",
      "cloud-admin",
    ],
  },
  {
    id: "credentials",
    itemIds: [
      "cloud-secrets",
      "cloud-keys",
      "cloud-spend-limits",
      "cloud-decoy",
    ],
  },
  {
    id: "incident",
    itemIds: [
      "incident-plan",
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

// Short public-framework references shown per item. "IG2"/"IG3" marks
// safeguards outside CIS IG1; the rest are IG1 safeguards.
export const SECURITY_CHECKLIST_REFERENCES: Record<string, readonly string[]> = {
  "assets-inventory": ["NCSC basisprincipe 1", "Cbw maatregel 7", "CIS 1.1, 2.1"],
  "assets-crown-jewels": ["NCSC basisprincipe 1", "Cbw maatregel 1", "CIS 3.1, 3.2"],
  "assets-risk-review": ["NCSC basisprincipe 1", "Cbw maatregel 1, 4", "CIS 7.1, 15.1"],
  "assets-data-retention": ["NCSC basisprincipe 1", "CIS 3.4, 3.5"],
  "accounts-mfa": ["NCSC basisprincipe 4", "Cbw maatregel 8", "CIS 6.3, 6.4, 6.5"],
  "accounts-admin": ["NCSC basisprincipe 4", "Cbw maatregel 7", "CIS 5.4, 6.5"],
  "accounts-password-manager": [
    "NCSC basisprincipe 2, 4",
    "Cbw maatregel 8",
    "CIS 5.1, 5.2",
  ],
  "accounts-offboarding": ["NCSC basisprincipe 4", "Cbw maatregel 7", "CIS 5.3, 6.2"],
  "devices-updates": ["NCSC basisprincipe 3", "Cbw maatregel 6", "CIS 7.3, 7.4"],
  "devices-encryption": ["NCSC basisprincipe 3", "Cbw maatregel 9", "CIS 3.6, 4.3"],
  "devices-endpoint-protection": [
    "NCSC basisprincipe 3",
    "Cbw maatregel 6",
    "CIS 10.1, 10.2",
  ],
  "devices-admin": ["NCSC basisprincipe 4", "Cbw maatregel 7", "CIS 5.4"],
  "devices-default-settings": [
    "NCSC basisprincipe 3",
    "Cbw maatregel 6",
    "CIS 4.1, 4.6, 4.7",
  ],
  "devices-supported-software": [
    "NCSC basisprincipe 3",
    "Cbw maatregel 6",
    "CIS 2.1, 2.2, 2.3, 9.1",
  ],
  "network-firewall": [
    "NCSC basisprincipe 3",
    "Cbw maatregel 6",
    "CIS 4.4, 4.5, 6.4, 12.1",
  ],
  "devices-release-age": [
    "NCSC basisprincipe 3",
    "Cbw maatregel 6",
    "CIS 4.1, 7.4",
  ],
  "devices-auto-upgrades": [
    "NCSC basisprincipe 3",
    "Cbw maatregel 6",
    "CIS 4.1, 4.6, 7.3",
  ],
  "devices-auto-run-scripts": [
    "NCSC basisprincipe 3",
    "Cbw maatregel 6",
    "CIS 4.1, 7.3",
  ],
  "devices-ci-hardening": [
    "NCSC basisprincipe 1, 3",
    "Cbw maatregel 4, 6",
    "CIS 2.1, 4.1, 7.3, 16.1 (IG2)",
  ],
  "devices-checksums": [
    "NCSC basisprincipe 3",
    "Cbw maatregel 6",
    "CIS 2.1, 2.2, 4.1",
  ],
  "devices-laptop-decoys": [
    "Honingbee extension",
    "NCSC basisprincipe 5",
    "Cbw maatregel 2",
    "CIS 8.2",
  ],
  "devices-github-decoys": [
    "Honingbee extension",
    "NCSC basisprincipe 5",
    "Cbw maatregel 2",
    "CIS 8.2, 13.1 (IG2)",
  ],
  "backups-automatic": ["NCSC basisprincipe 5", "Cbw maatregel 3", "CIS 11.1, 11.2"],
  "backups-restore": ["NCSC basisprincipe 5", "Cbw maatregel 3", "CIS 11.5 (IG2)"],
  "backups-offline": ["NCSC basisprincipe 5", "Cbw maatregel 3", "CIS 11.3, 11.4"],
  "backups-cloud": ["NCSC basisprincipe 5", "Cbw maatregel 3", "CIS 11.1, 11.2, 11.3"],
  "email-spf-dkim-dmarc": ["NCSC basisprincipe 2", "CIS 9.5 (IG2)"],
  "email-phishing": ["NCSC basisprincipe 2", "Cbw maatregel 5", "CIS 14.2, 14.6"],
  "email-payment": ["NCSC basisprincipe 2", "Cbw maatregel 5", "CIS 14.2"],
  "people-awareness": [
    "NCSC basisprincipe 2",
    "Cbw maatregel 5",
    "CIS 14.1, 14.2, 14.3, 14.6",
  ],
  "people-data-handling": ["NCSC basisprincipe 2", "Cbw maatregel 5", "CIS 14.4, 14.5"],
  "access-inventory": [
    "NCSC basisprincipe 1, 4",
    "Cbw maatregel 7",
    "CIS 3.3, 5.1, 6.1, 15.1",
  ],
  "access-least-privilege": [
    "NCSC basisprincipe 4",
    "Cbw maatregel 7",
    "CIS 3.3, 6.1, 6.8 (IG3)",
  ],
  "access-vendors": ["NCSC basisprincipe 1", "Cbw maatregel 4", "CIS 15.1"],
  "access-unused": ["NCSC basisprincipe 4", "Cbw maatregel 7", "CIS 5.3, 6.2"],
  "cloud-secrets": ["NCSC basisprincipe 4", "Cbw maatregel 7", "CIS 5.1, 5.5 (IG2)"],
  "cloud-admin": ["NCSC basisprincipe 4", "Cbw maatregel 7", "CIS 5.4, 6.5"],
  "cloud-keys": ["NCSC basisprincipe 4", "Cbw maatregel 7", "CIS 5.3, 5.5 (IG2)"],
  "cloud-spend-limits": [
    "NCSC basisprincipe 1, 4",
    "Cbw maatregel 7",
    "CIS 5.4, 6.1",
  ],
  "cloud-decoy": [
    "Honingbee extension",
    "NCSC basisprincipe 5",
    "Cbw maatregel 2",
    "CIS 8.2, 13.1 (IG2)",
  ],
  "incident-plan": ["NCSC basisprincipe 5", "Cbw maatregel 2", "CIS 17.1, 17.3"],
  "incident-contacts": ["NCSC basisprincipe 5", "Cbw maatregel 2", "CIS 17.2"],
  "incident-alerts": [
    "NCSC basisprincipe 5",
    "Cbw maatregel 2",
    "CIS 13.1 (IG2), 17.3",
  ],
  "incident-isolate": ["NCSC basisprincipe 5", "Cbw maatregel 2", "CIS 17.4 (IG2)"],
  "incident-log": ["NCSC basisprincipe 5", "Cbw maatregel 2, 10", "CIS 17.8 (IG2)"],
  "websites-registrar": ["NCSC basisprincipe 1, 3", "CIS 1.1, 15.1"],
  "websites-https": ["NCSC basisprincipe 3", "Cbw maatregel 9", "CIS 3.10 (IG2)"],
  "websites-patching": ["NCSC basisprincipe 3", "Cbw maatregel 6", "CIS 2.2, 7.4"],
  "websites-admin": ["NCSC basisprincipe 4", "Cbw maatregel 7", "CIS 6.3, 6.5"],
};

export function isSecurityChecklistItemId(value: string): boolean {
  return SECURITY_CHECKLIST_ITEM_IDS.includes(value);
}

export function isSecurityChecklistStatus(value: string): value is SecurityChecklistStatus {
  return (SECURITY_CHECKLIST_STATUSES as readonly string[]).includes(value);
}
