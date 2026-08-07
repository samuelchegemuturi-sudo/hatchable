import { db } from "hatchable";
import { getAppUser, resolveCompanyId } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { rows: companyRows } = await db.query(`SELECT status FROM companies WHERE id = $1`, [companyId]);
  const { rows: licenceRows } = await db.query(
    `SELECT id, code, status, activated_at, expires_at, created_at
     FROM licences WHERE company_id = $1 ORDER BY created_at DESC LIMIT 1`,
    [companyId]
  );
  const { rows: settingRows } = await db.query(
    `SELECT value FROM platform_settings WHERE key = 'activation_fee_kes'`
  );

  res.json({
    companyStatus: companyRows[0]?.status || null,
    licence: licenceRows[0] || null,
    activationFeeKes: Number(settingRows[0]?.value ?? 20),
  });
}