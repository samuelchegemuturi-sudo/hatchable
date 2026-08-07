import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { rows } = await db.query(
    `UPDATE leases SET status = 'ended', end_date = COALESCE($3, CURRENT_DATE)
     WHERE id = $1 AND company_id = $2 RETURNING unit_id`,
    [req.params.id, companyId, req.body?.endDate || null]
  );
  if (!rows.length) return res.status(404).json({ error: "Lease not found." });

  await db.query(`UPDATE units SET status = 'vacant' WHERE id = $1`, [rows[0].unit_id]);
  await logAudit(companyId, appUser.id, "lease.ended", "lease", req.params.id, {});
  res.json({ ok: true });
}