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
    where += ` AND pay.status = $${params.length}`;
  }

  const { rows } = await db.query(
    `SELECT pay.*, c.name AS company_name
     FROM payments pay JOIN companies c ON c.id = pay.company_id
     WHERE ${where} ORDER BY pay.created_at DESC LIMIT 200`,
    params
  );
  res.json({ transactions: rows });
}