import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET", "POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id || req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  if (req.method === "GET") {
    const params = [companyId];
    let where = "m.company_id = $1";
    if (req.query.status) {
      params.push(req.query.status);
      where += ` AND m.status = $${params.length}`;
    }
    const { rows } = await db.query(
      `SELECT m.*, u.unit_number, p.name AS property_name, au.full_name AS assigned_to_name
       FROM maintenance_requests m
       JOIN units u ON u.id = m.unit_id
       JOIN properties p ON p.id = u.property_id
       LEFT JOIN app_users au ON au.id = m.assigned_to
       WHERE ${where}
       ORDER BY m.created_at DESC`,
      params
    );
    return res.json({ maintenanceRequests: rows });
  }

  const { unitId, tenantId, title, description, priority } = req.body || {};
  if (!unitId || !title) return res.status(400).json({ error: "unitId and title are required." });
  if (priority && !["low", "normal", "high", "urgent"].includes(priority)) {
    return res.status(400).json({ error: "Invalid priority." });
  }

  const { rows: unitRows } = await db.query(`SELECT id FROM units WHERE id = $1 AND company_id = $2`, [
    unitId,
    companyId,
  ]);
  if (!unitRows.length) return res.status(404).json({ error: "Unit not found." });
  if (tenantId) {
    const { rows: tenantRows } = await db.query(`SELECT id FROM tenants WHERE id = $1 AND company_id = $2`, [
      tenantId,
      companyId,
    ]);
    if (!tenantRows.length) return res.status(404).json({ error: "Tenant not found." });
  }

  const { rows } = await db.query(
    `INSERT INTO maintenance_requests (company_id, unit_id, tenant_id, title, description, priority, created_by)
     VALUES ($1, $2, $3, $4, $5, COALESCE($6, 'normal'), $7) RETURNING *`,
    [companyId, unitId, tenantId || null, title, description || null, priority || null, appUser.id]
  );

  await db.query(`UPDATE units SET status = 'maintenance' WHERE id = $1 AND status <> 'occupied'`, [unitId]);
  await logAudit(companyId, appUser.id, "maintenance.created", "maintenance_request", rows[0].id, { title });
  res.status(201).json({ maintenanceRequest: rows[0] });
}