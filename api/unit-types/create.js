import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["POST"];

const VALID_CATEGORIES = [
  "single_room", "bedsitter_studio", "one_bedroom", "two_bedroom",
  "three_bedroom", "four_bedroom", "commercial", "custom",
];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { name, pricingCategory, bedrooms } = req.body || {};
  if (!name || !pricingCategory) return res.status(400).json({ error: "name and pricingCategory are required." });
  if (!VALID_CATEGORIES.includes(pricingCategory)) {
    return res.status(400).json({ error: `pricingCategory must be one of: ${VALID_CATEGORIES.join(", ")}` });
  }

  const { rows } = await db.query(
    `INSERT INTO unit_types (company_id, name, pricing_category, bedrooms)
     VALUES ($1, $2, $3, COALESCE($4, 0)) RETURNING *`,
    [companyId, name, pricingCategory, bedrooms ?? null]
  );

  await logAudit(companyId, appUser.id, "unit_type.created", "unit_type", rows[0].id, { name });
  res.status(201).json({ unitType: rows[0] });
}