// When enabled, the nightly billing cron deducts the subscription fee from collected
// rent and books an 'auto_deducted' invoice instead of requiring a separate Paystack
// charge. NOTE: this computes the deduction as a ledger entry; wiring an actual payout
// to the landlord's bank/mobile-money account is a separate, provider-specific
// integration not included here.
import { db } from "hatchable";
import { getAppUser, resolveCompanyId, hasCompanyRole, isSuperAdmin, logAudit } from "../../lib/auth-helpers.js";
import { OWNER_ROLE_NAMES } from "../../lib/company-roles.js";

export const access = "user";
export const methods = ["GET", "POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id || req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  if (req.method === "GET") {
    const { rows } = await db.query(`SELECT auto_disbursement FROM companies WHERE id = $1`, [companyId]);
    return res.json({ autoDisbursement: !!rows[0]?.auto_disbursement });
  }

  if (!isSuperAdmin(appUser) && !hasCompanyRole(appUser, OWNER_ROLE_NAMES)) {
    return res.status(403).json({ error: "Only the owner/administrator can change this." });
  }

  const { enabled } = req.body || {};
  await db.query(`UPDATE companies SET auto_disbursement = $2, updated_at = now() WHERE id = $1`, [
    companyId,
    !!enabled,
  ]);
  await logAudit(companyId, appUser.id, "subscription.auto_disbursement_toggled", "company", companyId, { enabled });
  res.json({ ok: true, autoDisbursement: !!enabled });
}