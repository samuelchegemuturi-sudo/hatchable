import { db } from "hatchable";
import { getAppUser, resolveCompanyId } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { rows } = await db.query(
    `SELECT ut.*, up.price_kes AS category_base_price
     FROM unit_types ut
     LEFT JOIN unit_pricing up ON up.unit_category = ut.pricing_category
     WHERE ut.company_id = $1 ORDER BY ut.created_at`,
    [companyId]
  );
  res.json({ unitTypes: rows });
}