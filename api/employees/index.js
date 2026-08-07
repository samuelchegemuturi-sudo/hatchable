import { db } from "hatchable";
import { getAppUser, resolveCompanyId, hasCompanyRole, isSuperAdmin, logAudit } from "../../lib/auth-helpers.js";
import { OWNER_ROLE_NAMES } from "../../lib/company-roles.js";

export const access = "user";
export const methods = ["GET", "POST"];

const OWNER_ROLES = OWNER_ROLE_NAMES;

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id || req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  if (req.method === "GET") {
    const { rows } = await db.query(
      `SELECT au.id, au.email, au.full_name, au.phone, au.status, au.created_at, r.name AS role_name
       FROM app_users au LEFT JOIN roles r ON r.id = au.role_id
       WHERE au.company_id = $1 ORDER BY au.created_at DESC`,
      [companyId]
    );
    return res.json({ employees: rows });
  }

  if (!isSuperAdmin(appUser) && !hasCompanyRole(appUser, OWNER_ROLES)) {
    return res.status(403).json({ error: "Only the owner/administrator can add employees." });
  }

  const { email, fullName, roleId } = req.body || {};
  if (!email || !roleId) return res.status(400).json({ error: "email and roleId are required." });

  const { rows: roleRows } = await db.query(
    `SELECT id FROM roles WHERE id = $1 AND (company_id IS NULL OR company_id = $2)`,
    [roleId, companyId]
  );
  if (!roleRows.length) return res.status(400).json({ error: "Invalid roleId for this company." });

  // Pre-create the profile by email; it gets linked automatically (see lib/auth-helpers.js
  // getAppUser) the first time this person actually signs in through the platform login.
  const { rows } = await db.query(
    `INSERT INTO app_users (email, full_name, company_id, role_id, status)
     VALUES ($1, $2, $3, $4, 'invited')
     ON CONFLICT DO NOTHING
     RETURNING *`,
    [email, fullName || null, companyId, roleId]
  );
  if (!rows.length) return res.status(409).json({ error: "A user with this email already exists." });

  await logAudit(companyId, appUser.id, "employee.invited", "app_user", rows[0].id, { email });
  res.status(201).json({ employee: rows[0] });
}