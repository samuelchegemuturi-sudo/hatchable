// Super Admin override: enable/disable any module for any company, regardless of
// business type -- "complete customization without modifying application code."
import { db } from "hatchable";
import { getAppUser, isSuperAdmin, logAudit } from "../../../lib/auth-helpers.js";
import { getModuleState } from "../../../lib/company-modules.js";
import { MODULES } from "../../../lib/modules.js";

export const access = "user";
export const methods = ["GET", "PUT"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  if (!isSuperAdmin(appUser)) return res.status(403).json({ error: "Super admin only." });

  const companyId = req.query.company_id || req.body?.companyId;
  if (!companyId) return res.status(400).json({ error: "company_id is required." });

  if (req.method === "GET") {
    const state = await getModuleState(companyId);
    return res.json({ modules: state, catalog: MODULES });
  }

  const { moduleKey, enabled } = req.body || {};
  if (!MODULES[moduleKey]) return res.status(400).json({ error: "Unknown module." });

  await db.query(
    `INSERT INTO company_modules (company_id, module_key, enabled, enabled_by)
     VALUES ($1, $2, $3, 'super_admin')
     ON CONFLICT (company_id, module_key) DO UPDATE SET enabled = $3, enabled_by = 'super_admin', updated_at = now()`,
    [companyId, moduleKey, !!enabled]
  );

  await logAudit(companyId, appUser.id, "module.admin_toggled", "company_modules", moduleKey, { enabled: !!enabled });
  res.json({ moduleKey, enabled: !!enabled });
}