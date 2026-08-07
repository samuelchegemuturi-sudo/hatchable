import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../lib/auth-helpers.js";
import { generateUnitCode } from "../../lib/unit-code.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { propertyId, unitTypeId, unitNumber, monthlyRent, depositKes } = req.body || {};
  if (!propertyId || !unitTypeId || !unitNumber) {
    return res.status(400).json({ error: "propertyId, unitTypeId and unitNumber are required." });
  }

  const { rows: propRows } = await db.query(`SELECT id FROM properties WHERE id = $1 AND company_id = $2`, [
    propertyId,
    companyId,
  ]);
  if (!propRows.length) return res.status(404).json({ error: "Property not found." });
  const { rows: typeRows } = await db.query(`SELECT id FROM unit_types WHERE id = $1 AND company_id = $2`, [
    unitTypeId,
    companyId,
  ]);
  if (!typeRows.length) return res.status(404).json({ error: "Unit type not found." });

  let rows;
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      ({ rows } = await db.query(
        `INSERT INTO units (property_id, company_id, unit_type_id, unit_number, monthly_rent, deposit_kes, unit_code)
         VALUES ($1, $2, $3, $4, COALESCE($5, 0), COALESCE($6, 0), $7) RETURNING *`,
        [propertyId, companyId, unitTypeId, unitNumber, monthlyRent ?? null, depositKes ?? null, generateUnitCode()]
      ));
      break;
    } catch (e) {
      if (String(e.message).includes("idx_units_unit_code") && attempt < 4) continue; // extremely rare collision, retry
      throw e;
    }
  }

  await logAudit(companyId, appUser.id, "unit.created", "unit", rows[0].id, { unitNumber });
  res.status(201).json({ unit: rows[0] });
}