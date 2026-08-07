import { db } from "hatchable";
import { getAppUser, resolveCompanyId, hasCompanyRole, isSuperAdmin, logAudit } from "../../lib/auth-helpers.js";
import { OWNER_ROLE_NAMES } from "../../lib/company-roles.js";

export const access = "user";
export const methods = ["GET", "POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id || req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  if (req.method === "GET") {
    const { rows } = await db.query(
      `SELECT * FROM roles WHERE company_id IS NULL OR company_id = $1 ORDER BY is_system DESC, name`,
      [companyId]
    );
    return res.json({ roles: rows });
  }

  if (!isSuperAdmin(appUser) && !hasCompanyRole(appUser, OWNER_ROLE_NAMES)) {
    return res.status(403).json({ error: "Only the owner/administrator can create custom roles." });
  }

  const { name, permissions } = req.body || {};
  if (!name) return res.status(400).json({ error: "name is required." });

  // Prevent name-collision privilege escalation: every access check in this app is a
  // string match on role name (e.g. hasCompanyRole(user, ["Landlord", ...])), so a
  // custom role literally named "Landlord" would silently inherit owner-level access.
  const { rows: clash } = await db.query(
    `SELECT 1 FROM roles WHERE (company_id IS NULL OR company_id = $1) AND lower(name) = lower($2)`,
    [companyId, name]
  );
  if (clash.length) {
    return res.status(409).json({ error: "A role with this name already exists. Choose a different name." });
  }

  const { rows } = await db.query(
    `INSERT INTO roles (company_id, name, is_system, permissions)
     VALUES ($1, $2, false, $3::jsonb) RETURNING *`,
    [companyId, name, JSON.stringify(permissions || {})]
  );

  await logAudit(companyId, appUser.id, "role.created", "role", rows[0].id, { name });
  res.status(201).json({ role: rows[0] });
}