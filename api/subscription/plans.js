// Public-ish pricing summary: per-property price is the only billing model now.
import { db } from "hatchable";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const { rows: settings } = await db.query(
    `SELECT key, value FROM platform_settings WHERE key IN ('per_property_price_kes', 'activation_fee_kes', 'subscription_trial_days')`
  );

  res.json({
    billingModel: "per_property",
    settings: Object.fromEntries(settings.map((s) => [s.key, s.value])),
  });
}