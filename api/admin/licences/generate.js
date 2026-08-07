// Super admin: generate/replace a licence for a company (manual activation path).
import { db } from "hatchable";
import { getAppUser, isSuperAdmin, logAudit } from "../../../lib/auth-helpers.js";
import { generateLicenceCode } from "../../../lib/licence.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  if (!isSuperAdmin(appUser)) return res.status(403).json({ error: "Super admin only." });

  const { companyId } = req.body || {};
  if (!companyId) return res.status(400).json({ error: "companyId is required." });

  await db.query(`UPDATE licences SET status = 'revoked' WHERE company_id = $1 AND status = 'active'`, [
    companyId,
  ]);

  const code = generateLicenceCode();
  const { rows } = await db.query(
    `INSERT INTO licences (company_id, code, status, activated_at, issued_by)
     VALUES ($1, $2, 'active', now(), 'super_admin') RETURNING *`,
    [companyId, code]
  );
  await db.query(`UPDATE companies SET status = 'active', updated_at = now() WHERE id = $1`, [companyId]);

  await logAudit(companyId, appUser.id, "licence.generated_by_admin", "licence", rows[0].id, {});
  res.status(201).json({ licence: rows[0] });
}