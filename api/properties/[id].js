import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["PUT", "DELETE"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId || req.query.company_id);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { rows: existing } = await db.query(
    `SELECT id FROM properties WHERE id = $1 AND company_id = $2`,
    [req.params.id, companyId]
  );
  if (!existing.length) return res.status(404).json({ error: "Property not found." });

  if (req.method === "DELETE") {
    await db.query(`DELETE FROM properties WHERE id = $1`, [req.params.id]);
    await logAudit(companyId, appUser.id, "property.deleted", "property", req.params.id, {});
    return res.json({ ok: true });
  }

  const { name, address, city, propertyCategory, ownerId, airbnbEnabled } = req.body || {};
  if (ownerId) {
    const { rows: ownerRows } = await db.query(`SELECT id FROM property_owners WHERE id = $1 AND company_id = $2`, [
      ownerId,
      companyId,
    ]);
    if (!ownerRows.length) return res.status(400).json({ error: "ownerId does not belong to this company." });
  }
  const { rows } = await db.query(
    `UPDATE properties SET
       name = COALESCE($2, name), address = COALESCE($3, address),
       city = COALESCE($4, city), property_category = COALESCE($5, property_category),
       owner_id = COALESCE($6, owner_id), airbnb_enabled = COALESCE($7, airbnb_enabled)
     WHERE id = $1 RETURNING *`,
    [req.params.id, name || null, address || null, city || null, propertyCategory || null, ownerId || null, airbnbEnabled ?? null]
  );

  await logAudit(companyId, appUser.id, "property.updated", "property", req.params.id, req.body || {});
  res.json({ property: rows[0] });
}