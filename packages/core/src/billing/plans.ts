export const PLAN_CODES = ["free", "essential"] as const;
export type PlanCode = (typeof PLAN_CODES)[number];

export const PLAN_STATUSES = ["active", "trialing", "past_due", "canceled"] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

export const ENTITLED_PLAN_STATUSES = ["active", "trialing"] as const;

export const PLAN_SOURCES = ["default", "admin", "billing"] as const;
export type PlanSource = (typeof PLAN_SOURCES)[number];

export interface PlanLimits {
  decoys: number;
  notificationChannels: number;
  activityRetentionDays: number;
}

export interface PlanFeatures {
  activityExport: boolean;
  emailAlerts: boolean;
  investigations: boolean;
}

export interface PlanDefinition {
  code: PlanCode;
  name: string;
  // Provisional list prices until live billing is wired; amounts are in EUR cents.
  monthlyPriceCents: number;
  yearlyPriceCents: number;
  currency: string;
  limits: PlanLimits;
  features: PlanFeatures;
}

export const PLAN_CATALOG: Record<PlanCode, PlanDefinition> = {
  free: {
    code: "free",
    name: "Free",
    monthlyPriceCents: 0,
    yearlyPriceCents: 0,
    currency: "eur",
    limits: {
      decoys: 3,
      notificationChannels: 1,
      activityRetentionDays: 7,
    },
    features: {
      activityExport: false,
      emailAlerts: false,
      investigations: false,
    },
  },
  essential: {
    code: "essential",
    name: "Essential",
    monthlyPriceCents: 3900,
    yearlyPriceCents: 39000,
    currency: "eur",
    limits: {
      decoys: 10,
      notificationChannels: 3,
      activityRetentionDays: 90,
    },
    features: {
      activityExport: true,
      emailAlerts: true,
      investigations: true,
    },
  },
};

export const DEFAULT_PLAN_CODE: PlanCode = "free";

export function isPlanCode(value: string): value is PlanCode {
  return (PLAN_CODES as readonly string[]).includes(value);
}

export function isPlanStatus(value: string): value is PlanStatus {
  return (PLAN_STATUSES as readonly string[]).includes(value);
}

export function isEntitledPlanStatus(value: string): value is PlanStatus {
  return (ENTITLED_PLAN_STATUSES as readonly string[]).includes(value);
}

export function getPlanDefinition(code: PlanCode): PlanDefinition {
  return PLAN_CATALOG[code];
}
