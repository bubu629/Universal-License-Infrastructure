export type PlanKey = "founding" | "free" | "pro" | "enterprise";

export interface PlanLimits {
  keys_products: number;       // -1 表示不限
  keys_entitlements: number;   // -1 表示不限
  agents_credentials: number;  // -1 表示不限
  machub_clusters: number;     // -1 表示不限
  machub_nodes: number;        // -1 表示不限
}

export const FOUNDING_CAP = 100;
export const STRIPE_FOUNDING_URL = "https://buy.stripe.com/5kQ28r8U10vSdyy2qFdwc0G";
export const STRIPE_PRO_URL = "https://buy.stripe.com/9B69ATeela6s522ghvdwc0H";
export const STRIPE_ENTERPRISE_URL = "https://buy.stripe.com/eVq00j0nv0vS3XYfdrdwc0I";

export const PLAN_META: Record<PlanKey, { label: string; unlimited: boolean; limits: PlanLimits }> = {
  founding: {
    label: "Founding 100 (Unlimited Free Trial)",
    unlimited: true,
    limits: {
      keys_products: -1,
      keys_entitlements: -1,
      agents_credentials: -1,
      machub_clusters: -1,
      machub_nodes: -1,
    },
  },
  free: {
    label: "Free Limited Trial",
    unlimited: false,
    limits: {
      keys_products: 2,
      keys_entitlements: 25,
      agents_credentials: 5,
      machub_clusters: 2,
      machub_nodes: 10,
    },
  },
  pro: {
    label: "Pro (Paid Tier 1)",
    unlimited: false,
    limits: {
      keys_products: 10,
      keys_entitlements: 2000,
      agents_credentials: 50,
      machub_clusters: 5,
      machub_nodes: 30,
    },
  },
  enterprise: {
    label: "Enterprise (Paid Tier 2)",
    unlimited: true,
    limits: {
      keys_products: -1,
      keys_entitlements: -1,
      agents_credentials: -1,
      machub_clusters: -1,
      machub_nodes: -1,
    },
  },
};

export function normalizePlan(plan?: string | null): PlanKey {
  const v = (plan || "").trim().toLowerCase();
  if (v === "founding" || v === "pro" || v === "enterprise") return v;
  return "free";
}

export function getPlanLimits(plan?: string | null): PlanLimits {
  return PLAN_META[normalizePlan(plan)].limits;
}

export function isPlanUnlimited(plan?: string | null): boolean {
  return PLAN_META[normalizePlan(plan)].unlimited;
}

export function isLimitExceeded(currentCount: number, limit: number): boolean {
  return limit >= 0 && currentCount >= limit;
}

export function isPlaygroundTenant(tenantId?: string | null): boolean {
  return Boolean(tenantId && tenantId.includes("playground"));
}

export async function getFoundingStatus(db: D1Database) {
  const row = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM tenants WHERE plan = 'founding'`)
    .first<{ cnt: number }>();
  const claimed = Number(row?.cnt || 0);
  const remaining = Math.max(0, FOUNDING_CAP - claimed);
  return {
    cap: FOUNDING_CAP,
    claimed,
    remaining,
    open: remaining > 0,
  };
}
