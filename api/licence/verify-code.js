// Manual fallback: if automatic activation didn't complete, the user can paste in
// the licence code that was emailed to them.
import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { code } = req.body || {};
  if (!code) return res.status(400).json({ error: "code is required." });

  const { rows } = await db.query(
    `SELECT id, status FROM licences WHERE company_id = $1 AND code = $2`,
    [companyId, code.trim().toUpperCase()]
  );
  if (!rows.length) return res.status(404).json({ error: "That licence code doesn't match this account." });

  await db.query(
    `UPDATE licences SET status = 'active', activated_at = COALESCE(activated_at, now()) WHERE id = $1`,
    [rows[0].id]
  );
  await db.query(`UPDATE companies SET status = 'active', updated_at = now() WHERE id = $1`, [companyId]);

  await logAudit(companyId, appUser.id, "licence.manually_verified", "licence", rows[0].id, {});
  res.json({ ok: true });
}