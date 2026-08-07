import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { name, address, city, propertyCategory, ownerId } = req.body || {};
  if (!name) return res.status(400).json({ error: "name is required." });

  if (ownerId) {
    const { rows: ownerRows } = await db.query(`SELECT id FROM property_owners WHERE id = $1 AND company_id = $2`, [
      ownerId,
      companyId,
    ]);
    if (!ownerRows.length) return res.status(400).json({ error: "ownerId does not belong to this company." });
  }

  const { rows } = await db.query(
    `INSERT INTO properties (company_id, owner_id, name, address, city, property_category)
     VALUES ($1, $2, $3, $4, $5, COALESCE($6, 'residential'))
     RETURNING *`,
    [companyId, ownerId || null, name, address || null, city || null, propertyCategory || null]
  );

  await logAudit(companyId, appUser.id, "property.created", "property", rows[0].id, { name });
  res.status(201).json({ property: rows[0] });
}