import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET", "POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id || req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  if (req.method === "GET") {
    const { rows } = await db.query(
      `SELECT po.*, (SELECT count(*) FROM properties p WHERE p.owner_id = po.id) AS property_count
       FROM property_owners po WHERE po.company_id = $1 ORDER BY po.created_at DESC`,
      [companyId]
    );
    return res.json({ owners: rows });
  }

  const { name, email, phone, commissionPct } = req.body || {};
  if (!name) return res.status(400).json({ error: "name is required." });

  const { rows } = await db.query(
    `INSERT INTO property_owners (company_id, name, email, phone, commission_pct)
     VALUES ($1, $2, $3, $4, COALESCE($5, 0)) RETURNING *`,
    [companyId, name, email || null, phone || null, commissionPct ?? null]
  );
  await logAudit(companyId, appUser.id, "owner.created", "property_owner", rows[0].id, { name });
  res.status(201).json({ owner: rows[0] });
}