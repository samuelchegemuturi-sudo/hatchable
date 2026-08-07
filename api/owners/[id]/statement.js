// Owner statement: rent collected across this owner's properties for a month, minus
// the agency's commission. Computed live from rent_payments rather than requiring the
// commission_records job to have run yet, so it's always accurate on demand.
import { db } from "hatchable";
import { getAppUser, resolveCompanyId } from "../../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { rows: ownerRows } = await db.query(
    `SELECT * FROM property_owners WHERE id = $1 AND company_id = $2`,
    [req.params.id, companyId]
  );
  if (!ownerRows.length) return res.status(404).json({ error: "Owner not found." });
  const owner = ownerRows[0];

  const month = req.query.month || new Date().toISOString().slice(0, 7) + "-01";

  const { rows } = await db.query(
    `SELECT rp.amount_kes, u.unit_number, p.name AS property_name
     FROM rent_payments rp
     JOIN units u ON u.id = rp.unit_id
     JOIN properties p ON p.id = u.property_id
     WHERE p.owner_id = $1 AND rp.status = 'paid'
       AND date_trunc('month', rp.period_month) = date_trunc('month', $2::date)`,
    [owner.id, month]
  );

  const grossRent = rows.reduce((sum, r) => sum + Number(r.amount_kes), 0);
  const commission = Math.round(grossRent * (Number(owner.commission_pct) / 100) * 100) / 100;
  const netToOwner = grossRent - commission;

  res.json({
    owner: { id: owner.id, name: owner.name, commissionPct: owner.commission_pct },
    month,
    grossRentKes: grossRent,
    commissionKes: commission,
    netToOwnerKes: netToOwner,
    lineItems: rows,
  });
}