import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["PUT"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { status, assignedTo } = req.body || {};
  if (status && !["open", "assigned", "in_progress", "resolved"].includes(status)) {
    return res.status(400).json({ error: "Invalid status." });
  }
  if (assignedTo) {
    const { rows: assigneeRows } = await db.query(`SELECT id FROM app_users WHERE id = $1 AND company_id = $2`, [
      assignedTo,
      companyId,
    ]);
    if (!assigneeRows.length) return res.status(400).json({ error: "assignedTo does not belong to this company." });
  }

  const { rows } = await db.query(
    `UPDATE maintenance_requests SET
       status = COALESCE($3, status),
       assigned_to = COALESCE($4, assigned_to),
       resolved_at = CASE WHEN $3 = 'resolved' THEN now() ELSE resolved_at END
     WHERE id = $1 AND company_id = $2 RETURNING *`,
    [req.params.id, companyId, status || null, assignedTo || null]
  );
  if (!rows.length) return res.status(404).json({ error: "Maintenance request not found." });

  if (rows[0].status === "resolved") {
    const { rows: leaseRows } = await db.query(
      `SELECT 1 FROM leases WHERE unit_id = $1 AND status = 'active' LIMIT 1`,
      [rows[0].unit_id]
    );
    await db.query(`UPDATE units SET status = $2 WHERE id = $1`, [
      rows[0].unit_id,
      leaseRows.length ? "occupied" : "vacant",
    ]);
  }

  await logAudit(companyId, appUser.id, "maintenance.updated", "maintenance_request", req.params.id, req.body || {});
  res.json({ maintenanceRequest: rows[0] });
}