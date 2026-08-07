// Revenue dashboard + occupancy analytics for the current calendar month.
import { db } from "hatchable";
import { getAppUser, resolveCompanyId } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { rows: revenueRows } = await db.query(
    `SELECT COALESCE(sum(total_amount_kes), 0) AS total, count(*) AS bookings
     FROM airbnb_bookings
     WHERE company_id = $1 AND status != 'cancelled'
       AND date_trunc('month', check_in) = date_trunc('month', now())`,
    [companyId]
  );

  const { rows: unitRows } = await db.query(
    `SELECT count(*) AS n FROM units u JOIN properties p ON p.id = u.property_id
     WHERE u.company_id = $1 AND p.airbnb_enabled = true`,
    [companyId]
  );
  const airbnbUnitCount = Number(unitRows[0]?.n || 0);

  const { rows: nightsRows } = await db.query(
    `SELECT COALESCE(sum(check_out - check_in), 0) AS booked_nights
     FROM airbnb_bookings
     WHERE company_id = $1 AND status != 'cancelled'
       AND date_trunc('month', check_in) = date_trunc('month', now())`,
    [companyId]
  );
  const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
  const availableNights = airbnbUnitCount * daysInMonth;
  const occupancyPct = availableNights > 0 ? Math.round((Number(nightsRows[0].booked_nights) / availableNights) * 1000) / 10 : 0;

  const { rows: feeRows } = await db.query(`SELECT value FROM platform_settings WHERE key = 'airbnb_platform_fee_pct'`);
  const feePct = Number(feeRows[0]?.value ?? 10);
  const gross = Number(revenueRows[0].total);
  const fee = Math.round(gross * (feePct / 100) * 100) / 100;

  res.json({
    grossRevenueKes: gross,
    bookingsThisMonth: Number(revenueRows[0].bookings),
    platformFeePct: feePct,
    platformFeeKes: fee,
    estimatedNetKes: gross - fee,
    airbnbUnitCount,
    occupancyPct,
  });
}