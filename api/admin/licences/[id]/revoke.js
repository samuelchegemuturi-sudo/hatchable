import { db } from "hatchable";
import { getAppUser, isSuperAdmin, logAudit } from "../../../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  if (!isSuperAdmin(appUser)) return res.status(403).json({ error: "Super admin only." });

  const action = req.body?.action === "suspend" ? "suspended" : "revoked";

  const { rows } = await db.query(`UPDATE licences SET status = $2 WHERE id = $1 RETURNING *`, [
    req.params.id,
    action,
  ]);
  if (!rows.length) return res.status(404).json({ error: "Licence not found." });

  if (action === "revoked") {
    await db.query(`UPDATE companies SET status = 'suspended', updated_at = now() WHERE id = $1`, [
      rows[0].company_id,
    ]);
  }

  await logAudit(rows[0].company_id, appUser.id, `licence.${action}`, "licence", req.params.id, {});
  res.json({ licence: rows[0] });
}