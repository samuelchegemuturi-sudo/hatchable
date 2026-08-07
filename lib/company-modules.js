// Shared helpers for seeding/reading a company's module state.
import { db } from "hatchable";
import { defaultModulesForTypes, MODULES } from "./modules.js";

// Seed default-enabled modules for a set of business types. Safe to call multiple
// times (e.g. when a company adds a new business type later) -- only inserts modules
// that aren't already tracked, never overwrites an existing on/off choice.
export async function seedDefaultModules(companyId, businessTypes) {
  const defaults = defaultModulesForTypes(businessTypes);
  for (const moduleKey of defaults) {
    await db.query(
      `INSERT INTO company_modules (company_id, module_key, enabled, enabled_by)
       VALUES ($1, $2, true, 'default')
       ON CONFLICT (company_id, module_key) DO NOTHING`,
      [companyId, moduleKey]
    );
  }
}

// Returns { moduleKey: true|false } for every module in the catalog (defaulting to
// false if the company has no row for it yet, e.g. it was never in their defaults).
export async function getModuleState(companyId) {
  const { rows } = await db.query(`SELECT module_key, enabled FROM company_modules WHERE company_id = $1`, [
    companyId,
  ]);
  const state = Object.fromEntries(Object.keys(MODULES).map((k) => [k, false]));
  for (const row of rows) state[row.module_key] = row.enabled;
  return state;
}

export async function isModuleEnabled(companyId, moduleKey) {
  const { rows } = await db.query(
    `SELECT enabled FROM company_modules WHERE company_id = $1 AND module_key = $2`,
    [companyId, moduleKey]
  );
  return !!rows[0]?.enabled;
}