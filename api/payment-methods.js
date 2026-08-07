// Which payment providers are enabled for a given country, e.g. GET ?country=KE
// returns just the providers the Super Admin has switched on for Kenya. Real checkout
// still only executes through Paystack today (see lib/paystack.js); this endpoint is
// the read side of "Super Admin enables/disables providers per country" for when a
// second gateway is actually wired up.
import { db } from "hatchable";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const country = (req.query.country || "").toUpperCase();
  const params = ["payment_gateway"];
  let where = "category = $1 AND enabled = true";
  if (country) {
    params.push(country);
    where += ` AND (country_code = $${params.length} OR country_code IS NULL)`;
  }

  const { rows } = await db.query(
    `SELECT provider_key, display_name, region, country_code, is_default, mode
     FROM integrations WHERE ${where} ORDER BY is_default DESC, display_name`,
    params
  );
  res.json({ country: country || null, methods: rows });
}