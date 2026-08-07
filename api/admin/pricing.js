// Super admin pricing console: platform settings only now (per_property_price_kes,
// activation_fee_kes, subscription_trial_days, airbnb_platform_fee_pct, etc).
// fixed_plan_pricing / unit_pricing tables are retired data left in place for
// historical reference but no longer editable here -- see migrations/0015.
import { db } from "hatchable";
import { getAppUser, isSuperAdmin, logAudit } from "../../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET", "PUT"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  if (!isSuperAdmin(appUser)) return res.status(403).json({ error: "Super admin only." });

  if (req.method === "GET") {
    const { rows: settings } = await db.query(`SELECT * FROM platform_settings ORDER BY key`);
    return res.json({ settings });
  }

  const { settingKey, value } = req.body || {};
  if (!settingKey) return res.status(400).json({ error: "settingKey is required." });

  await db.query(
    `INSERT INTO platform_settings (key, value, updated_at) VALUES ($1, $2::jsonb, now())
     ON CONFLICT (key) DO UPDATE SET value = $2::jsonb, updated_at = now()`,
    [settingKey, JSON.stringify(value)]
  );

  await logAudit(null, appUser.id, "pricing.updated", "platform_settings", null, req.body || {});
  res.json({ ok: true });
}