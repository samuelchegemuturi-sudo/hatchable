import { db } from "hatchable";
import { getAppUser, isSuperAdmin, logAudit } from "../../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  if (!isSuperAdmin(appUser)) return res.status(403).json({ error: "Super admin only." });

  const { title, body, audience } = req.body || {};
  if (!title || !body) return res.status(400).json({ error: "title and body are required." });
  if (audience && !["all", "individual_landlord", "agency"].includes(audience)) {
    return res.status(400).json({ error: "Invalid audience." });
  }

  const { rows } = await db.query(
    `INSERT INTO announcements (title, body, audience, created_by) VALUES ($1, $2, COALESCE($3, 'all'), $4) RETURNING *`,
    [title, body, audience || null, appUser.id]
  );

  await logAudit(null, appUser.id, "announcement.created", "announcement", rows[0].id, { title });
  res.status(201).json({ announcement: rows[0] });
}