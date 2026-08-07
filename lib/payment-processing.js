// Shared "a Paystack payment succeeded" completion logic, called from both the
// webhook (primary path) and the manual verify endpoint (fallback / redirect path).
import { db } from "hatchable";
import { verifyTransaction } from "./paystack.js";
import { generateLicenceCode } from "./licence.js";
import { escapeHtml } from "./html-escape.js";
import { sendEmail } from "./brevo.js";
import { submitPlatformSale } from "./digitax.js";
import { buildReceiptSection } from "./receipt.js";

// Returns { ok, alreadyProcessed, payment } or throws.
export async function finalizePaymentByReference(reference) {
  const { rows: paymentRows } = await db.query(`SELECT * FROM payments WHERE provider_reference = $1`, [
    reference,
  ]);
  const payment = paymentRows[0];
  if (!payment) return { ok: false, error: "unknown_reference" };
  if (payment.status === "success") return { ok: true, alreadyProcessed: true, payment };

  const verification = await verifyTransaction(reference);
  const paystackSuccess =
    verification.status === 200 &&
    verification.body?.status === true &&
    verification.body?.data?.status === "success";

  if (!paystackSuccess) {
    await db.query(`UPDATE payments SET status = 'failed' WHERE id = $1 AND status = 'pending'`, [payment.id]);
    return { ok: false, error: "payment_not_successful", payment };
  }

  // Defense in depth: Paystack won't normally confirm a different amount than what we
  // told it to charge, but don't trust that blindly -- refuse to activate/credit
  // anything if the confirmed amount doesn't match what this payment record expects.
  const expectedKobo = Math.round(Number(payment.amount_kes) * 100);
  const confirmedKobo = Number(verification.body.data.amount);
  if (confirmedKobo !== expectedKobo) {
    await db.query(`UPDATE payments SET status = 'failed' WHERE id = $1 AND status = 'pending'`, [payment.id]);
    return { ok: false, error: "amount_mismatch", payment };
  }

  await db.query(`UPDATE payments SET status = 'success', confirmed_at = now() WHERE id = $1`, [payment.id]);
  const { rows: refreshed } = await db.query(`SELECT * FROM payments WHERE id = $1`, [payment.id]);
  const confirmedPayment = refreshed[0];

  // eTIMS compliance for the platform's own revenue (this fee, paid TO Neon Forge).
  // Individual landlords/agencies issuing their own eTIMS invoices for rent they
  // collect is a separate, larger feature -- each would need their own DigiTax
  // account/TPIN, since an eTIMS invoice must be issued under the seller's own PIN.
  // Run this BEFORE composing the receipt email so the fiscal receipt fields (KRA
  // invoice/receipt number, signature, verification link) can be included in it.
  const taxResult = await submitPlatformSale(confirmedPayment).catch(() => ({ ok: false }));

  if (payment.payment_type === "activation") {
    await activateCompany(payment.company_id, confirmedPayment, taxResult.sale);
  } else if (payment.payment_type === "subscription") {
    await markSubscriptionPaid(confirmedPayment, taxResult.sale);
  }

  return { ok: true, alreadyProcessed: false, payment: confirmedPayment };
}

async function activateCompany(companyId, payment, sale) {
  const { rows: existingLicence } = await db.query(
    `SELECT id FROM licences WHERE company_id = $1 AND status = 'active'`,
    [companyId]
  );
  if (existingLicence.length) return; // idempotent

  const code = generateLicenceCode();
  await db.query(
    `INSERT INTO licences (company_id, code, status, activated_at, issued_by)
     VALUES ($1, $2, 'active', now(), 'system')`,
    [companyId, code]
  );

  const { rows: settingRows } = await db.query(
    `SELECT value FROM platform_settings WHERE key = 'subscription_trial_days'`
  );
  const trialDays = Number(settingRows[0]?.value ?? 30);

  await db.query(
    `UPDATE companies SET status = 'active', updated_at = now() WHERE id = $1`,
    [companyId]
  );

  await db.query(
    `UPDATE company_subscriptions SET
       status = 'trial',
       trial_ends_at = now() + ($2 || ' days')::interval,
       current_period_start = now(),
       current_period_end = now() + ($2 || ' days')::interval,
       updated_at = now()
     WHERE company_id = $1`,
    [companyId, String(trialDays)]
  );

  const { rows: companyRows } = await db.query(`SELECT name, email FROM companies WHERE id = $1`, [companyId]);
  const company = companyRows[0];
  if (company?.email) {
    const receiptHtml = buildReceiptSection({ payment, sale, itemLabel: "Platform activation fee" });
    await sendEmail({
      to: company.email,
      toName: company.name,
      subject: "Neon Forge — Your licence is active",
      html: `<p>Hi ${escapeHtml(company.name)},</p>
             <p>Your Neon Forge Properties account is now activated. Your licence code is:</p>
             <p style="font-size:20px;font-weight:bold;letter-spacing:1px">${code}</p>
             <p>Keep this code safe — you can use it to manually verify activation from
             Settings → Licence Management if it's ever needed.</p>
             <p>You have a ${trialDays}-day trial before subscription billing begins.</p>
             ${receiptHtml}`,
    }).catch(() => {}); // don't fail activation if email delivery hiccups
  }
}

async function markSubscriptionPaid(payment, sale) {
  const invoiceId = payment.metadata?.invoiceId;
  if (invoiceId) {
    await db.query(
      `UPDATE subscription_invoices SET status = 'paid', paid_at = now() WHERE id = $1`,
      [invoiceId]
    );
  }
  await db.query(
    `UPDATE company_subscriptions SET status = 'active', updated_at = now() WHERE company_id = $1`,
    [payment.company_id]
  );

  const { rows: companyRows } = await db.query(`SELECT name, email FROM companies WHERE id = $1`, [
    payment.company_id,
  ]);
  const company = companyRows[0];
  if (company?.email) {
    const receiptHtml = buildReceiptSection({
      payment,
      sale,
      itemLabel: "Property management subscription fee",
    });
    await sendEmail({
      to: company.email,
      toName: company.name,
      subject: "Neon Forge — Payment receipt",
      html: `<p>Hi ${escapeHtml(company.name)},</p>
             <p>Thanks — your subscription payment went through. Here's your receipt:</p>
             ${receiptHtml}`,
    }).catch(() => {});
  }
}