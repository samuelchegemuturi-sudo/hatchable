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
      `SELECT t.*,
              (SELECT u.unit_number FROM leases l JOIN units u ON u.id = l.unit_id
               WHERE l.tenant_id = t.id AND l.status = 'active' LIMIT 1) AS current_unit
       FROM tenants t WHERE t.company_id = $1 ORDER BY t.created_at DESC`,
      [companyId]
    );
    return res.json({ tenants: rows });
  }

  const { fullName, email, phone, nationalId } = req.body || {};
  if (!fullName) return res.status(400).json({ error: "fullName is required." });

  const { rows } = await db.query(
    `INSERT INTO tenants (company_id, full_name, email, phone, national_id)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [companyId, fullName, email || null, phone || null, nationalId || null]
  );
  await logAudit(companyId, appUser.id, "tenant.created", "tenant", rows[0].id, { fullName });
  res.status(201).json({ tenant: rows[0] });
}