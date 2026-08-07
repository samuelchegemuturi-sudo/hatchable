import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET", "POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id || req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  if (req.method === "GET") {
    const { rows } = await db.query(
      `SELECT l.*, u.unit_number, p.name AS property_name, t.full_name AS tenant_name
       FROM leases l
       JOIN units u ON u.id = l.unit_id
       JOIN properties p ON p.id = u.property_id
       JOIN tenants t ON t.id = l.tenant_id
       WHERE l.company_id = $1 ORDER BY l.created_at DESC`,
      [companyId]
    );
    return res.json({ leases: rows });
  }

  const { unitId, tenantId, startDate, monthlyRent, rentDueDay } = req.body || {};
  if (!unitId || !tenantId || !startDate || monthlyRent == null) {
    return res.status(400).json({ error: "unitId, tenantId, startDate and monthlyRent are required." });
  }
  if (rentDueDay != null && (rentDueDay < 1 || rentDueDay > 28)) {
    return res.status(400).json({ error: "rentDueDay must be between 1 and 28." });
  }

  const { rows: unitRows } = await db.query(`SELECT status FROM units WHERE id = $1 AND company_id = $2`, [
    unitId,
    companyId,
  ]);
  if (!unitRows.length) return res.status(404).json({ error: "Unit not found." });
  if (unitRows[0].status === "occupied") return res.status(409).json({ error: "Unit is already occupied." });

  const { rows: tenantRows } = await db.query(`SELECT id FROM tenants WHERE id = $1 AND company_id = $2`, [
    tenantId,
    companyId,
  ]);
  if (!tenantRows.length) return res.status(404).json({ error: "Tenant not found." });

  const { rows } = await db.query(
    `INSERT INTO leases (company_id, unit_id, tenant_id, start_date, monthly_rent, rent_due_day, status)
     VALUES ($1, $2, $3, $4, $5, COALESCE($6, 1), 'active') RETURNING *`,
    [companyId, unitId, tenantId, startDate, monthlyRent, rentDueDay || null]
  );
  await db.query(`UPDATE units SET status = 'occupied' WHERE id = $1`, [unitId]);
  await logAudit(companyId, appUser.id, "lease.created", "lease", rows[0].id, { unitId, tenantId });

  res.status(201).json({ lease: rows[0] });
}