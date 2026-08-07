// Outstanding balance for a lease's current period: rent + this month's utility
// charges, minus what's already been paid. This is what "Displays the updated balance"
// in a tenant-facing app would read from.
import { db } from "hatchable";
import { getAppUser, resolveCompanyId } from "../../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { rows: leaseRows } = await db.query(
    `SELECT id, monthly_rent, rent_due_day FROM leases WHERE id = $1 AND company_id = $2`,
    [req.params.id, companyId]
  );
  if (!leaseRows.length) return res.status(404).json({ error: "Lease not found." });
  const lease = leaseRows[0];

  const { rows: utilRows } = await db.query(
    `SELECT COALESCE(sum(amount_kes), 0) AS total FROM utility_charges
     WHERE lease_id = $1 AND date_trunc('month', period_month) = date_trunc('month', now())`,
    [req.params.id]
  );
  const { rows: paidRows } = await db.query(
    `SELECT COALESCE(sum(amount_kes), 0) AS total FROM rent_payments
     WHERE lease_id = $1 AND status = 'paid' AND date_trunc('month', period_month) = date_trunc('month', now())`,
    [req.params.id]
  );

  const rent = Number(lease.monthly_rent);
  const utilities = Number(utilRows[0].total);
  const paid = Number(paidRows[0].total);
  const totalDue = rent + utilities;

  res.json({
    leaseId: lease.id,
    rentDueDay: lease.rent_due_day,
    monthlyRentKes: rent,
    utilityChargesKes: utilities,
    totalAmountDueKes: totalDue,
    paidKes: paid,
    outstandingBalanceKes: Math.max(0, totalDue - paid),
  });
}