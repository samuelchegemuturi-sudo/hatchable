// Company self-service module toggles -- e.g. a landlord later enabling Airbnb, or a
// SACCO turning on rental unit management. Companies can toggle any module in the
// catalog for themselves, not just their business type's defaults.
import { db } from "hatchable";
import { getAppUser, resolveCompanyId, hasCompanyRole, isSuperAdmin, logAudit } from "../../lib/auth-helpers.js";
import { OWNER_ROLE_NAMES } from "../../lib/company-roles.js";
import { getModuleState } from "../../lib/company-modules.js";
import { MODULES } from "../../lib/modules.js";

export const access = "user";
export const methods = ["GET", "POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id || req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  if (req.method === "GET") {
    const state = await getModuleState(companyId);
    return res.json({ modules: state, catalog: MODULES });
  }

  if (!isSuperAdmin(appUser) && !hasCompanyRole(appUser, OWNER_ROLE_NAMES)) {
    return res.status(403).json({ error: "Only the owner/administrator can change modules." });
  }

  const { moduleKey, enabled } = req.body || {};
  if (!MODULES[moduleKey]) return res.status(400).json({ error: "Unknown module." });

  await db.query(
    `INSERT INTO company_modules (company_id, module_key, enabled, enabled_by)
     VALUES ($1, $2, $3, 'company')
     ON CONFLICT (company_id, module_key) DO UPDATE SET enabled = $3, enabled_by = 'company', updated_at = now()`,
    [companyId, moduleKey, !!enabled]
  );

  await logAudit(companyId, appUser.id, "module.toggled", "company_modules", moduleKey, { enabled: !!enabled });
  res.json({ moduleKey, enabled: !!enabled });
}