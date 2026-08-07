// Builds the HTML "receipt block" combining our own payment details with the DigiTax
// eTIMS fiscal receipt fields (when available), for embedding in outbound emails.
import { escapeHtml } from "./html-escape.js";

export function buildReceiptSection({ payment, sale, itemLabel }) {
  const amount = Number(payment.amount_kes).toLocaleString();
  const date = new Date(payment.confirmed_at || Date.now()).toLocaleDateString("en-KE", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  let html = `
    <div style="border:1px solid #e5ded2;border-radius:12px;padding:18px 22px;margin:18px 0;font-family:sans-serif;">
      <h3 style="margin:0 0 12px;font-size:16px;">Payment Receipt</h3>
      <table style="width:100%;font-size:14px;border-collapse:collapse;color:#3f2a1a;">
        <tr><td style="padding:4px 0;color:#6b5340;">Description</td><td style="padding:4px 0;text-align:right;">${escapeHtml(itemLabel)}</td></tr>
        <tr><td style="padding:4px 0;color:#6b5340;">Amount</td><td style="padding:4px 0;text-align:right;font-weight:bold;">KES ${amount}</td></tr>
        <tr><td style="padding:4px 0;color:#6b5340;">Date</td><td style="padding:4px 0;text-align:right;">${date}</td></tr>
        <tr><td style="padding:4px 0;color:#6b5340;">Reference</td><td style="padding:4px 0;text-align:right;font-family:monospace;font-size:12px;">${escapeHtml(payment.provider_reference)}</td></tr>
      </table>`;

  if (sale && sale.status === "COMPLETED") {
    const item = sale.item_list?.[0];
    const letter = (item?.tax_type_code || "B").toLowerCase();
    const taxAmount = sale.sales_tax_summary?.[`tax_amount_${letter}`];
    const verifyUrl = sale.etims_url || sale.offline_url;

    html += `
      <hr style="border:none;border-top:1px solid #e5ded2;margin:16px 0;">
      <h4 style="margin:0 0 10px;font-size:14px;">KRA eTIMS Tax Invoice</h4>
      <table style="width:100%;font-size:13px;border-collapse:collapse;color:#6b5340;">
        <tr><td style="padding:3px 0;">Invoice No.</td><td style="padding:3px 0;text-align:right;">${escapeHtml(sale.invoice_number)}</td></tr>
        <tr><td style="padding:3px 0;">Receipt No.</td><td style="padding:3px 0;text-align:right;">${escapeHtml(sale.receipt_number)}</td></tr>
        <tr><td style="padding:3px 0;">CU Serial No.</td><td style="padding:3px 0;text-align:right;">${escapeHtml(sale.serial_number)}</td></tr>
        <tr><td style="padding:3px 0;">Receipt Signature</td><td style="padding:3px 0;text-align:right;font-family:monospace;">${escapeHtml(sale.receipt_signature)}</td></tr>
        ${taxAmount != null ? `<tr><td style="padding:3px 0;">VAT included</td><td style="padding:3px 0;text-align:right;">KES ${taxAmount}</td></tr>` : ""}
      </table>
      ${verifyUrl ? `<p style="margin:14px 0 0;"><a href="${verifyUrl}" style="color:#ea580c;text-decoration:none;font-weight:600;">Verify this receipt on KRA eTIMS →</a></p>` : ""}
    `;
  }

  html += `</div>`;
  return html;
}