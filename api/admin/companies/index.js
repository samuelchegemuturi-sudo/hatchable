import { db } from "hatchable";
import { getAppUser, isSuperAdmin } from "../../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  if (!isSuperAdmin(appUser)) return res.status(403).json({ error: "Super admin only." });

  const params = [];
  let where = "1=1";
  if (req.query.status) {
    params.push(req.query.status);
    where += ` AND c.status = $${params.length}`;
  }

  const { rows } = await db.query(
    `SELECT c.*, cs.billing_model, cs.status AS subscription_status,
            (SELECT count(*) FROM properties p WHERE p.company_id = c.id) AS property_count,
            (SELECT count(*) FROM units u WHERE u.company_id = c.id) AS unit_count
     FROM companies c
     LEFT JOIN company_subscriptions cs ON cs.company_id = c.id
     WHERE ${where}
     ORDER BY c.created_at DESC`,
    params
  );
  res.json({ companies: rows });
}