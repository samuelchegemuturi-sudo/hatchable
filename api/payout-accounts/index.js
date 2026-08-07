import { db } from "hatchable";
import { getAppUser, resolveCompanyId, hasCompanyRole, isSuperAdmin, logAudit } from "../../lib/auth-helpers.js";
import { OWNER_ROLE_NAMES } from "../../lib/company-roles.js";

export const access = "user";
export const methods = ["GET", "POST"];
const OWNER_ROLES = OWNER_ROLE_NAMES;

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id || req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  if (req.method === "GET") {
    const { rows } = await db.query(`SELECT * FROM payout_accounts WHERE company_id = $1 ORDER BY is_primary DESC, created_at`, [
      companyId,
    ]);
    return res.json({ payoutAccounts: rows });
  }

  if (!isSuperAdmin(appUser) && !hasCompanyRole(appUser, OWNER_ROLES)) {
    return res.status(403).json({ error: "Only the owner/administrator can add payout accounts." });
  }

  const { method, label, accountDetails, currency, isPrimary } = req.body || {};
  if (!["bank_account", "mobile_money", "digital_wallet"].includes(method)) {
    return res.status(400).json({ error: "method must be bank_account, mobile_money or digital_wallet." });
  }

  if (isPrimary) {
    await db.query(`UPDATE payout_accounts SET is_primary = false WHERE company_id = $1`, [companyId]);
  }

  const { rows } = await db.query(
    `INSERT INTO payout_accounts (company_id, method, label, account_details, currency, is_primary)
     VALUES ($1, $2, $3, $4::jsonb, COALESCE($5, 'KES'), $6) RETURNING *`,
    [companyId, method, label || null, JSON.stringify(accountDetails || {}), currency || null, !!isPrimary]
  );

  await logAudit(companyId, appUser.id, "payout_account.created", "payout_account", rows[0].id, { method });
  res.status(201).json({ payoutAccount: rows[0] });
}