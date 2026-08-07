// Step 1 of the registration workflow: create the company and make the caller its
// owner (Landlord or Agency Administrator depending on company_type).
import { db } from "hatchable";
import { getAppUser, logAudit } from "../../lib/auth-helpers.js";
import { COMPANY_TYPES, roleNameForCompanyType } from "../../lib/company-roles.js";
import { seedDefaultModules } from "../../lib/company-modules.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  if (appUser.company_id || appUser.platform_role) {
    return res.status(409).json({ error: "Account is already linked to a company or is a platform-staff account." });
  }

  const { name, companyType, email, phone, address } = req.body || {};
  if (!name || !companyType) {
    return res.status(400).json({ error: "name and companyType are required." });
  }
  if (!COMPANY_TYPES.includes(companyType)) {
    return res.status(400).json({ error: `companyType must be one of: ${COMPANY_TYPES.join(", ")}` });
  }

  const { rows } = await db.query(
    `INSERT INTO companies (name, company_type, email, phone, address, status)
     VALUES ($1, $2, $3, $4, $5, 'pending_activation')
     RETURNING id, name, company_type, status`,
    [name, companyType, email || appUser.email, phone || null, address || null]
  );
  const company = rows[0];

  const roleName = roleNameForCompanyType(companyType);
  const { rows: roleRows } = await db.query(
    `SELECT id FROM roles WHERE name = $1 AND is_system = true`,
    [roleName]
  );

  await db.query(
    `UPDATE app_users SET company_id = $1, role_id = $2, updated_at = now() WHERE id = $3`,
    [company.id, roleRows[0]?.id || null, appUser.id]
  );

  await db.query(
    `INSERT INTO company_subscriptions (company_id, status) VALUES ($1, 'not_started')
     ON CONFLICT (company_id) DO NOTHING`,
    [company.id]
  );

  await db.query(
    `INSERT INTO company_business_types (company_id, business_type) VALUES ($1, $2)
     ON CONFLICT (company_id, business_type) DO NOTHING`,
    [company.id, companyType]
  );
  await seedDefaultModules(company.id, [companyType]);

  await logAudit(company.id, appUser.id, "company.registered", "company", company.id, { companyType });

  res.status(201).json({ company });
}