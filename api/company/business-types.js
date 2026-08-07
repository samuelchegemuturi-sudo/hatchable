// Hybrid business types: a company always has >=1 (the primary one from
// registration) and can add more over time without ever being "locked" to one.
import { db } from "hatchable";
import { getAppUser, resolveCompanyId, hasCompanyRole, isSuperAdmin, logAudit } from "../../lib/auth-helpers.js";
import { COMPANY_TYPES, roleNameForCompanyType, OWNER_ROLE_NAMES } from "../../lib/company-roles.js";
import { seedDefaultModules } from "../../lib/company-modules.js";

export const access = "user";
export const methods = ["GET", "POST"];

const OWNER_ROLES = OWNER_ROLE_NAMES;

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id || req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  if (req.method === "GET") {
    const { rows } = await db.query(
      `SELECT business_type, created_at FROM company_business_types WHERE company_id = $1 ORDER BY created_at`,
      [companyId]
    );
    return res.json({ businessTypes: rows.map((r) => r.business_type) });
  }

  if (!isSuperAdmin(appUser) && !hasCompanyRole(appUser, OWNER_ROLES)) {
    return res.status(403).json({ error: "Only the owner/administrator can change business types." });
  }

  const { businessType } = req.body || {};
  if (!COMPANY_TYPES.includes(businessType)) {
    return res.status(400).json({ error: `businessType must be one of: ${COMPANY_TYPES.join(", ")}` });
  }

  const { rows } = await db.query(
    `INSERT INTO company_business_types (company_id, business_type) VALUES ($1, $2)
     ON CONFLICT (company_id, business_type) DO NOTHING RETURNING *`,
    [companyId, businessType]
  );
  if (!rows.length) return res.status(409).json({ error: "This business type is already enabled." });

  // Union in that type's default modules without disturbing anything already toggled.
  await seedDefaultModules(companyId, [businessType]);

  await logAudit(companyId, appUser.id, "business_type.added", "company", companyId, { businessType });
  res.status(201).json({ businessType, roleNameForNewOwnersOfThisType: roleNameForCompanyType(businessType) });
}