// Nightly: roll forward any subscription whose current period has ended, billing it
// based on the company's registered property count (per_property is the only billing
// model now). When a company has Automatic Disbursement on, the fee is booked as
// already deducted from collected rent (an 'auto_deducted' ledger entry); otherwise
// the invoice is left 'pending' for the company to pay from the dashboard, and the
// subscription flips to 'past_due' until then.
import { db } from "hatchable";
import { calculateSubscriptionAmount } from "../../lib/pricing.js";

export const access = "scheduler";
export const methods = ["POST"];

export default async function (req, res) {
  const { rows: dueSubs } = await db.query(
    `SELECT cs.*, c.auto_disbursement, c.status AS company_status
     FROM company_subscriptions cs
     JOIN companies c ON c.id = cs.company_id
     WHERE cs.status IN ('trial', 'active')
       AND cs.current_period_end IS NOT NULL AND cs.current_period_end <= now()
       AND c.status = 'active'`
  );

  let processed = 0;
  for (const sub of dueSubs) {
    const calc = await calculateSubscriptionAmount(sub.company_id);
    const periodStart = sub.current_period_end;
    const periodEnd = new Date(periodStart);
    periodEnd.setMonth(periodEnd.getMonth() + 1);

    if (calc.amount > 0) {
      const invoiceStatus = sub.auto_disbursement ? "auto_deducted" : "pending";
      await db.query(
        `INSERT INTO subscription_invoices (company_id, period_start, period_end, amount_kes, billing_model, status, paid_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          sub.company_id,
          periodStart,
          periodEnd,
          calc.amount,
          calc.billingModel,
          invoiceStatus,
          sub.auto_disbursement ? new Date() : null,
        ]
      );
    }

    const newStatus = sub.auto_disbursement || calc.amount === 0 ? "active" : "past_due";
    await db.query(
      `UPDATE company_subscriptions SET status = $2, current_period_start = $3, current_period_end = $4, updated_at = now() WHERE id = $1`,
      [sub.id, newStatus, periodStart, periodEnd]
    );
    processed++;
  }

  res.json({ processed });
}