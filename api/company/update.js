import { db } from "hatchable";
import { getAppUser, hasCompanyRole, isSuperAdmin, resolveCompanyId, logAudit } from "../../lib/auth-helpers.js";
import { OWNER_ROLE_NAMES } from "../../lib/company-roles.js";

export const access = "user";
export const methods = ["GET", "PUT"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id || req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  if (req.method === "GET") {
    const { rows } = await db.query(`SELECT * FROM companies WHERE id = $1`, [companyId]);
    if (!rows.length) return res.status(404).json({ error: "Company not found." });
    return res.json({ company: rows[0] });
  }

  if (!isSuperAdmin(appUser) && !hasCompanyRole(appUser, OWNER_ROLE_NAMES)) {
    return res.status(403).json({ error: "Only the owner/administrator can update company details." });
  }

  const { name, email, phone, address } = req.body || {};
  const { rows } = await db.query(
    `UPDATE companies SET
       name = COALESCE($2, name),
       email = COALESCE($3, email),
       phone = COALESCE($4, phone),
       address = COALESCE($5, address),
       updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [companyId, name || null, email || null, phone || null, address || null]
  );

  await logAudit(companyId, appUser.id, "company.updated", "company", companyId, req.body || {});
  res.json({ company: rows[0] });
}