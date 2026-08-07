// What this company owes for the current cycle right now -- powers the billing
// dashboard card and is reused by the pay/init endpoint and the nightly cron.
import { db } from "hatchable";
import { getAppUser, resolveCompanyId } from "../../lib/auth-helpers.js";
import { calculateSubscriptionAmount } from "../../lib/pricing.js";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { rows } = await db.query(`SELECT * FROM company_subscriptions WHERE company_id = $1`, [companyId]);
  const sub = rows[0];
  const calc = await calculateSubscriptionAmount(companyId);

  res.json({
    subscription: sub || null,
    amountDueKes: calc.amount,
    billingModel: calc.billingModel,
    billingCycle: calc.billingCycle,
    breakdown: calc.breakdown,
  });
}