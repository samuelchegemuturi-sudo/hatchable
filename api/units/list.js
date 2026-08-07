import { db } from "hatchable";
import { getAppUser, resolveCompanyId } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const params = [companyId];
  let where = "u.company_id = $1";
  if (req.query.property_id) {
    params.push(req.query.property_id);
    where += ` AND u.property_id = $${params.length}`;
  }

  const { rows } = await db.query(
    `SELECT u.*, p.name AS property_name, p.airbnb_enabled, ut.name AS unit_type_name, ut.pricing_category,
            (SELECT t.full_name FROM leases l JOIN tenants t ON t.id = l.tenant_id
             WHERE l.unit_id = u.id AND l.status = 'active' LIMIT 1) AS current_tenant
     FROM units u
     JOIN properties p ON p.id = u.property_id
     JOIN unit_types ut ON ut.id = u.unit_type_id
     WHERE ${where}
     ORDER BY u.created_at DESC`,
    params
  );
  res.json({ units: rows });
}