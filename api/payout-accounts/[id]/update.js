import { db } from "hatchable";
import { getAppUser, resolveCompanyId, hasCompanyRole, isSuperAdmin, logAudit } from "../../../lib/auth-helpers.js";
import { OWNER_ROLE_NAMES } from "../../../lib/company-roles.js";

export const access = "user";
export const methods = ["PUT", "DELETE"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });
  if (!isSuperAdmin(appUser) && !hasCompanyRole(appUser, OWNER_ROLE_NAMES)) {
    return res.status(403).json({ error: "Only the owner/administrator can manage payout accounts." });
  }

  const { rows: existing } = await db.query(`SELECT id FROM payout_accounts WHERE id = $1 AND company_id = $2`, [
    req.params.id,
    companyId,
  ]);
  if (!existing.length) return res.status(404).json({ error: "Payout account not found." });

  if (req.method === "DELETE") {
    await db.query(`DELETE FROM payout_accounts WHERE id = $1`, [req.params.id]);
    return res.json({ ok: true });
  }

  const { label, accountDetails, currency, isPrimary } = req.body || {};
  if (isPrimary) {
    await db.query(`UPDATE payout_accounts SET is_primary = false WHERE company_id = $1`, [companyId]);
  }

  const { rows } = await db.query(
    `UPDATE payout_accounts SET
       label = COALESCE($2, label),
       account_details = COALESCE($3::jsonb, account_details),
       currency = COALESCE($4, currency),
       is_primary = COALESCE($5, is_primary)
     WHERE id = $1 RETURNING *`,
    [req.params.id, label || null, accountDetails ? JSON.stringify(accountDetails) : null, currency || null, isPrimary ?? null]
  );

  await logAudit(companyId, appUser.id, "payout_account.updated", "payout_account", req.params.id, req.body || {});
  res.json({ payoutAccount: rows[0] });
}