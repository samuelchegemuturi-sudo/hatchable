// Super Admin manual registration path -- e.g. onboarding a landlord/agency over the
// phone. Creates the company and pre-creates the owner's profile by email; that person
// gets full access the first time they sign in through the normal passwordless login.
import { db } from "hatchable";
import { getAppUser, isSuperAdmin, logAudit } from "../../../lib/auth-helpers.js";
import { generateLicenceCode } from "../../../lib/licence.js";
import { COMPANY_TYPES, roleNameForCompanyType } from "../../../lib/company-roles.js";
import { seedDefaultModules } from "../../../lib/company-modules.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  if (!isSuperAdmin(appUser)) return res.status(403).json({ error: "Super admin only." });

  const { name, companyType, ownerEmail, ownerName, phone, address, activateImmediately } = req.body || {};
  if (!name || !companyType || !ownerEmail) {
    return res.status(400).json({ error: "name, companyType and ownerEmail are required." });
  }
  if (!COMPANY_TYPES.includes(companyType)) {
    return res.status(400).json({ error: `companyType must be one of: ${COMPANY_TYPES.join(", ")}` });
  }

  const status = activateImmediately ? "active" : "pending_activation";
  const { rows: companyRows } = await db.query(
    `INSERT INTO companies (name, company_type, email, phone, address, status, verified_by, verified_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, now()) RETURNING *`,
    [name, companyType, ownerEmail, phone || null, address || null, status, appUser.email]
  );
  const company = companyRows[0];

  const roleName = roleNameForCompanyType(companyType);
  const { rows: roleRows } = await db.query(`SELECT id FROM roles WHERE name = $1 AND is_system = true`, [
    roleName,
  ]);

  await db.query(
    `INSERT INTO app_users (email, full_name, company_id, role_id, status)
     VALUES ($1, $2, $3, $4, 'invited') ON CONFLICT DO NOTHING`,
    [ownerEmail, ownerName || null, company.id, roleRows[0]?.id || null]
  );

  await db.query(`INSERT INTO company_subscriptions (company_id, status) VALUES ($1, 'not_started') ON CONFLICT (company_id) DO NOTHING`, [
    company.id,
  ]);

  await db.query(
    `INSERT INTO company_business_types (company_id, business_type) VALUES ($1, $2)
     ON CONFLICT (company_id, business_type) DO NOTHING`,
    [company.id, companyType]
  );
  await seedDefaultModules(company.id, [companyType]);

  if (activateImmediately) {
    await db.query(
      `INSERT INTO licences (company_id, code, status, activated_at, issued_by) VALUES ($1, $2, 'active', now(), 'super_admin')`,
      [company.id, generateLicenceCode()]
    );
  }

  await logAudit(company.id, appUser.id, "company.manually_registered", "company", company.id, { companyType });
  res.status(201).json({ company });
}