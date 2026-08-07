import { db } from "hatchable";
import { getAppUser } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const audience = appUser.company_type || null;

  const { rows } = await db.query(
    `SELECT id, title, body, audience, created_at FROM announcements
     WHERE audience = 'all' OR audience = $1
     ORDER BY created_at DESC LIMIT 20`,
    [audience]
  );
  res.json({ announcements: rows });
}