// Bulk unit creation: given a unit type, a property, and a quantity, create that many
// units in one go (auto-numbered, auto-coded), each with the same rent/deposit. This is
// what "Add unit type" now drives -- define the type once, get the physical units for free.
import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../lib/auth-helpers.js";
import { generateUnitCode } from "../../lib/unit-code.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { propertyId, unitTypeId, quantity, unitNumberPrefix, startingNumber, monthlyRent, depositKes } = req.body || {};
  const qty = Number(quantity);
  const start = Number(startingNumber) || 1;
  if (!propertyId || !unitTypeId || !qty || qty < 1 || qty > 500) {
    return res.status(400).json({ error: "propertyId, unitTypeId and a quantity between 1 and 500 are required." });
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

  const created = [];
  for (let i = 0; i < qty; i++) {
    const unitNumber = `${unitNumberPrefix || ""}${start + i}`;
    let inserted = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const { rows } = await db.query(
          `INSERT INTO units (property_id, company_id, unit_type_id, unit_number, monthly_rent, deposit_kes, unit_code)
           VALUES ($1, $2, $3, $4, COALESCE($5, 0), COALESCE($6, 0), $7) RETURNING *`,
          [propertyId, companyId, unitTypeId, unitNumber, monthlyRent ?? null, depositKes ?? null, generateUnitCode()]
        );
        inserted = rows[0];
        break;
      } catch (e) {
        if (String(e.message).includes("idx_units_unit_code") && attempt < 4) continue; // rare code collision, retry
        throw e;
      }
    }
    created.push(inserted);
  }

  await logAudit(companyId, appUser.id, "units.bulk_created", "unit_type", unitTypeId, { quantity: qty, propertyId });
  res.status(201).json({ units: created, count: created.length });
}