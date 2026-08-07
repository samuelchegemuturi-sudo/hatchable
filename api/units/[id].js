import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["PUT", "DELETE"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId || req.query.company_id);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { rows: existing } = await db.query(`SELECT id FROM units WHERE id = $1 AND company_id = $2`, [
    req.params.id,
    companyId,
  ]);
  if (!existing.length) return res.status(404).json({ error: "Unit not found." });

  if (req.method === "DELETE") {
    await db.query(`DELETE FROM units WHERE id = $1`, [req.params.id]);
    await logAudit(companyId, appUser.id, "unit.deleted", "unit", req.params.id, {});
    return res.json({ ok: true });
  }

  const { status, monthlyRent, unitNumber, depositKes } = req.body || {};
  if (status && !["vacant", "occupied", "maintenance"].includes(status)) {
    return res.status(400).json({ error: "Invalid status." });
  }

  const { rows } = await db.query(
    `UPDATE units SET
       status = COALESCE($2, status),
       monthly_rent = COALESCE($3, monthly_rent),
       unit_number = COALESCE($4, unit_number),
       deposit_kes = COALESCE($5, deposit_kes)
     WHERE id = $1 RETURNING *`,
    [req.params.id, status || null, monthlyRent ?? null, unitNumber || null, depositKes ?? null]
  );

  await logAudit(companyId, appUser.id, "unit.updated", "unit", req.params.id, req.body || {});
  res.json({ unit: rows[0] });
}