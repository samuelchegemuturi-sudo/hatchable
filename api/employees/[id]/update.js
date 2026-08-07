import { db } from "hatchable";
import { getAppUser, resolveCompanyId, hasCompanyRole, isSuperAdmin, logAudit } from "../../../lib/auth-helpers.js";
import { OWNER_ROLE_NAMES } from "../../../lib/company-roles.js";

export const access = "user";
export const methods = ["PUT"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  if (!isSuperAdmin(appUser) && !hasCompanyRole(appUser, OWNER_ROLE_NAMES)) {
    return res.status(403).json({ error: "Only the owner/administrator can update employees." });
  }

  const { roleId, status } = req.body || {};
  if (status && !["invited", "active", "suspended"].includes(status)) {
    return res.status(400).json({ error: "Invalid status." });
  }

  const { rows } = await db.query(
    `UPDATE app_users SET role_id = COALESCE($3, role_id), status = COALESCE($4, status), updated_at = now()
     WHERE id = $1 AND company_id = $2 RETURNING id, email, full_name, status, role_id`,
    [req.params.id, companyId, roleId || null, status || null]
  );
  if (!rows.length) return res.status(404).json({ error: "Employee not found." });

  await logAudit(companyId, appUser.id, "employee.updated", "app_user", req.params.id, req.body || {});
  res.json({ employee: rows[0] });
}