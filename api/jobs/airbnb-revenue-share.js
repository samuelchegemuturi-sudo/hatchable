// Monthly: compute the platform's revenue-share fee on each company's Airbnb bookings
// and book it as a ledger entry (same honest caveat as elsewhere -- this computes the
// deduction, it doesn't execute a real payout to a bank/mobile-money account).
import { db } from "hatchable";

export const access = "scheduler";
export const methods = ["POST"];

export default async function (req, res) {
  const { rows: feeRows } = await db.query(`SELECT value FROM platform_settings WHERE key = 'airbnb_platform_fee_pct'`);
  const feePct = Number(feeRows[0]?.value ?? 10);

  const periodMonth = new Date();
  periodMonth.setDate(1);

  const { rows: companies } = await db.query(
    `SELECT DISTINCT b.company_id
     FROM airbnb_bookings b
     WHERE b.status != 'cancelled' AND date_trunc('month', b.check_in) = date_trunc('month', now())`
  );

  let processed = 0;
  for (const c of companies) {
    const { rows: revenueRows } = await db.query(
      `SELECT COALESCE(sum(total_amount_kes), 0) AS total FROM airbnb_bookings
       WHERE company_id = $1 AND status != 'cancelled' AND date_trunc('month', check_in) = date_trunc('month', now())`,
      [c.company_id]
    );
    const gross = Number(revenueRows[0].total);
    if (gross <= 0) continue;
    const fee = Math.round(gross * (feePct / 100) * 100) / 100;

    await db.query(
      `INSERT INTO airbnb_disbursements (company_id, period_month, gross_revenue_kes, platform_fee_pct, platform_fee_kes, net_disbursed_kes, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'computed')
       ON CONFLICT (company_id, period_month) DO UPDATE SET
         gross_revenue_kes = EXCLUDED.gross_revenue_kes,
         platform_fee_pct = EXCLUDED.platform_fee_pct,
         platform_fee_kes = EXCLUDED.platform_fee_kes,
         net_disbursed_kes = EXCLUDED.net_disbursed_kes`,
      [c.company_id, periodMonth, gross, feePct, fee, gross - fee]
    );
    processed++;
  }

  res.json({ processed });
}