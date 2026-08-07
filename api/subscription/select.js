// Choose/change the billing model before the first billing cycle begins.
import { db } from "hatchable";
import { getAppUser, resolveCompanyId, hasCompanyRole, isSuperAdmin, logAudit } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET", "POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id || req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  if (req.method === "GET") {
    const { rows } = await db.query(`SELECT * FROM company_subscriptions WHERE company_id = $1`, [companyId]);
    return res.json({ subscription: rows[0] || null });
  }

  if (!isSuperAdmin(appUser) && !hasCompanyRole(appUser, ["Landlord", "Agency Administrator", "Airbnb Host"])) {
    return res.status(403).json({ error: "Only the owner/administrator can change the billing plan." });
  }

  const { billingModel } = req.body || {};
  if (billingModel !== "per_property") {
    return res.status(400).json({ error: "billingModel must be 'per_property' -- fixed and per_unit billing were retired." });
  }

  const { rows: subRows } = await db.query(`SELECT status FROM company_subscriptions WHERE company_id = $1`, [
    companyId,
  ]);
  if (subRows[0]?.status === "active" || subRows[0]?.status === "past_due") {
    return res.status(409).json({ error: "Billing has already started; the plan can no longer be switched here. Contact support." });
  }

  const { rows } = await db.query(
    `UPDATE company_subscriptions SET
       billing_model = $2, billing_cycle = NULL, updated_at = now()
     WHERE company_id = $1 RETURNING *`,
    [companyId, billingModel]
  );

  await db.query(`UPDATE companies SET billing_model = $2, billing_cycle = NULL WHERE id = $1`, [
    companyId,
    billingModel,
  ]);

  await logAudit(companyId, appUser.id, "subscription.plan_selected", "company_subscriptions", rows[0].id, {
    billingModel,
  });
  res.json({ subscription: rows[0] });
}