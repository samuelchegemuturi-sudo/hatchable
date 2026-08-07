// Subscription cost calculation. Per-property is the only billing model now
// (fixed and per_unit were retired -- see migrations/0015).
import { db } from "hatchable";

export async function calculateSubscriptionAmount(companyId) {
  const { rows: subRows } = await db.query(
    `SELECT billing_model FROM company_subscriptions WHERE company_id = $1`,
    [companyId]
  );
  const sub = subRows[0];
  if (!sub || !sub.billing_model) {
    return { amount: 0, billingModel: null, billingCycle: null, breakdown: [] };
  }

  const { rows: priceRows } = await db.query(
    `SELECT value FROM platform_settings WHERE key = 'per_property_price_kes'`
  );
  const pricePerProperty = Number(priceRows[0]?.value ?? 500);

  const { rows: propRows } = await db.query(
    `SELECT id, name FROM properties WHERE company_id = $1 ORDER BY created_at`,
    [companyId]
  );

  const breakdown = propRows.map((p) => ({ propertyId: p.id, propertyName: p.name, price: pricePerProperty }));

  return {
    amount: pricePerProperty * propRows.length,
    billingModel: "per_property",
    billingCycle: null,
    breakdown,
  };
}