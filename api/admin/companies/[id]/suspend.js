import { db } from "hatchable";
import { getAppUser, isSuperAdmin, logAudit } from "../../../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  if (!isSuperAdmin(appUser)) return res.status(403).json({ error: "Super admin only." });

  const suspend = req.body?.suspend !== false;
  const newStatus = suspend ? "suspended" : "active";

  const { rows } = await db.query(
    `UPDATE companies SET status = $2, updated_at = now() WHERE id = $1 RETURNING *`,
    [req.params.id, newStatus]
  );
  if (!rows.length) return res.status(404).json({ error: "Company not found." });

  await logAudit(req.params.id, appUser.id, suspend ? "company.suspended" : "company.reactivated", "company", req.params.id, {});
  res.json({ company: rows[0] });
}