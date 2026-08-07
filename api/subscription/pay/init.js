import { db } from "hatchable";
import { randomUUID } from "node:crypto";
import { getAppUser, resolveCompanyId } from "../../../lib/auth-helpers.js";
import { calculateSubscriptionAmount } from "../../../lib/pricing.js";
import { initializeTransaction } from "../../../lib/paystack.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { rows: companyRows } = await db.query(`SELECT email, name FROM companies WHERE id = $1`, [companyId]);
  const company = companyRows[0];

  const calc = await calculateSubscriptionAmount(companyId);
  if (!calc.amount || calc.amount <= 0) {
    return res.status(400).json({ error: "Nothing due right now." });
  }

  const { rows: subRows } = await db.query(`SELECT current_period_start, current_period_end FROM company_subscriptions WHERE company_id = $1`, [companyId]);
  const periodStart = subRows[0]?.current_period_start || new Date();
  const periodEnd = subRows[0]?.current_period_end || new Date();

  const { rows: invoiceRows } = await db.query(
    `INSERT INTO subscription_invoices (company_id, period_start, period_end, amount_kes, billing_model, status)
     VALUES ($1, $2, $3, $4, $5, 'pending') RETURNING id`,
    [companyId, periodStart, periodEnd, calc.amount, calc.billingModel]
  );
  const invoiceId = invoiceRows[0].id;

  const reference = `EFP-SUB-${randomUUID().replace(/-/g, "").slice(0, 16)}`;
  await db.query(
    `INSERT INTO payments (company_id, payment_type, amount_kes, provider, provider_reference, status, metadata)
     VALUES ($1, 'subscription', $2, 'paystack', $3, 'pending', $4::jsonb)`,
    [companyId, calc.amount, reference, JSON.stringify({ invoiceId })]
  );

  const origin = req.headers.origin || `https://${req.headers.host}`;
  const paystack = await initializeTransaction({
    email: company.email || appUser.email,
    amountKes: calc.amount,
    reference,
    metadata: { companyId, paymentType: "subscription", invoiceId },
    callbackUrl: `${origin}/app.html?tab=billing&reference=${reference}`,
  });

  if (paystack.status !== 200 || !paystack.body?.status) {
    return res.status(502).json({ error: "Could not start Paystack payment.", details: paystack.body });
  }

  res.json({ authorizationUrl: paystack.body.data.authorization_url, reference, amountKes: calc.amount });
}