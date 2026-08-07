import { db } from "hatchable";
import { getAppUser, isSuperAdmin } from "../../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  if (!isSuperAdmin(appUser)) return res.status(403).json({ error: "Super admin only." });

  const params = [];
  let where = "1=1";
  if (req.query.company_id) {
    params.push(req.query.company_id);
    where += ` AND a.company_id = $${params.length}`;
  }

  const { rows } = await db.query(
    `SELECT a.*, au.email AS actor_email, c.name AS company_name
     FROM audit_logs a
     LEFT JOIN app_users au ON au.id = a.actor_app_user_id
     LEFT JOIN companies c ON c.id = a.company_id
     WHERE ${where}
     ORDER BY a.created_at DESC LIMIT 200`,
    params
  );
  res.json({ auditLogs: rows });
}