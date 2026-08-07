import { db } from "hatchable";
import { getAppUser, resolveCompanyId } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { rows } = await db.query(
    `SELECT p.*, po.name AS owner_name,
            (SELECT count(*) FROM units u WHERE u.property_id = p.id) AS unit_count,
            (SELECT count(*) FROM units u WHERE u.property_id = p.id AND u.status = 'occupied') AS occupied_count
     FROM properties p
     LEFT JOIN property_owners po ON po.id = p.owner_id
     WHERE p.company_id = $1
     ORDER BY p.created_at DESC`,
    [companyId]
  );
  res.json({ properties: rows });
}