// eTIMS sale submission for the platform's OWN revenue (activation + subscription
// fees paid TO Neon Forge), via DigiTax Kenya's API.
//
// Confirmed live against DigiTax sandbox on 2026-08-07:
//   - Items must be pre-registered once (POST /items) before a sale can reference
//     them -- you can't pass an arbitrary items[].id. The two items this platform
//     needs (activation fee, subscription fee) are already registered; their ids live
//     in platform_settings (digitax_item_id_activation / _subscription), editable in
//     Super Admin -> Pricing if they ever need to change.
//   - item_type_code must be the STRING "3" (Service) -- "2" is a stock-tracked
//     "Finished Product" and sale submission fails with "not enough stock for item".
//   - item_class_code 81160000 ("Information Technology Service Delivery") is
//     DigiTax's confirmed classification table entry for a SaaS-style service.
//   - A sale needs a top-level sale_date and items[].total_amount in addition to the
//     fields in DigiTax's published docs.
//   - The sale completes fast (~1-2s) but starts life as status "PENDING" with empty
//     receipt_number/receipt_signature/etims_url -- we poll sale_detail_url briefly
//     to pick up the final fiscal receipt fields before composing the customer
//     receipt. If it's still pending after the poll window, the receipt still sends,
//     just without the eTIMS block (never block a payment/receipt on tax filing).
import { db, config } from "hatchable";

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function submitPlatformSale(payment) {
  const [apiKey, baseUrl, tpin] = await Promise.all([
    config.get("DIGITAX_API_KEY").catch(() => null),
    config.get("DIGITAX_BASE_URL").catch(() => null),
    config.get("DIGITAX_BUSINESS_TPIN").catch(() => null),
  ]);

  const traderInvoiceNumber = `NF-${payment.provider_reference}`;

  if (!apiKey || !baseUrl || !tpin) {
    await db.query(
      `INSERT INTO platform_tax_filings (payment_id, trader_invoice_number, status)
       VALUES ($1, $2, 'skipped_not_configured')`,
      [payment.id, traderInvoiceNumber]
    );
    return { ok: false, error: "digitax_not_configured" };
  }

  const { rows: settingRows } = await db.query(
    `SELECT key, value FROM platform_settings
     WHERE key IN ('digitax_item_class_code', 'digitax_tax_type_code', 'digitax_item_id_activation', 'digitax_item_id_subscription')`
  );
  const settings = Object.fromEntries(settingRows.map((s) => [s.key, s.value]));
  const itemClassCode = settings.digitax_item_class_code || "81160000";
  const taxTypeCode = settings.digitax_tax_type_code || "B";
  const itemId =
    payment.payment_type === "activation" ? settings.digitax_item_id_activation : settings.digitax_item_id_subscription;

  if (!itemId) {
    await db.query(
      `INSERT INTO platform_tax_filings (payment_id, trader_invoice_number, status)
       VALUES ($1, $2, 'skipped_not_configured')`,
      [payment.id, traderInvoiceNumber]
    );
    return { ok: false, error: "digitax_item_not_registered" };
  }

  const itemName = payment.payment_type === "activation" ? "Platform activation fee" : "Property management subscription fee";
  const amount = Number(payment.amount_kes);

  const base = baseUrl.replace(/\/$/, "");
  const headers = { "X-API-Key": apiKey, "Content-Type": "application/json" };

  const salePayload = {
    trader_invoice_number: traderInvoiceNumber,
    invoice_number: Date.now() % 1000000000, // DigiTax assigns its own authoritative invoice_number regardless
    sale_date: new Date().toISOString(),
    receipt_type_code: "S",
    payment_type_code: "07", // "Other" -- collected via Paystack; refine if/when the
    // specific settlement channel (card vs M-Pesa vs bank) is threaded through here.
    invoice_status_code: "02", // Approved
    business_tpin: tpin,
    items: [
      {
        id: itemId,
        item_class_code: itemClassCode,
        item_name: itemName,
        quantity: 1,
        unit_price: amount,
        total_amount: amount,
        tax_type_code: taxTypeCode,
      },
    ],
  };

  let saleBody;
  try {
    const res = await fetch(`${base}/sales`, { method: "POST", headers, body: JSON.stringify(salePayload) });
    saleBody = await res.json().catch(() => ({}));

    if (!res.ok) {
      await db.query(
        `INSERT INTO platform_tax_filings (payment_id, trader_invoice_number, status, response)
         VALUES ($1, $2, 'failed', $3::jsonb)`,
        [payment.id, traderInvoiceNumber, JSON.stringify(saleBody)]
      );
      return { ok: false, error: saleBody?.message || `DigiTax returned ${res.status}` };
    }
  } catch (e) {
    await db.query(
      `INSERT INTO platform_tax_filings (payment_id, trader_invoice_number, status, response)
       VALUES ($1, $2, 'failed', $3::jsonb)`,
      [payment.id, traderInvoiceNumber, JSON.stringify({ error: String(e.message || e) })]
    );
    return { ok: false, error: String(e.message || e) };
  }

  // Poll briefly for the fiscal receipt fields (usually ready within ~2s).
  let finalBody = saleBody;
  if (saleBody.status !== "COMPLETED" && saleBody.id) {
    for (const delayMs of [1500, 2000, 2500]) {
      await wait(delayMs);
      try {
        const pollRes = await fetch(`${base}/sales/${saleBody.id}`, { headers });
        const pollBody = await pollRes.json().catch(() => null);
        if (pollBody?.status === "COMPLETED") {
          finalBody = pollBody;
          break;
        }
        if (pollBody) finalBody = pollBody;
      } catch (e) {
        break; // keep whatever we have from the initial POST
      }
    }
  }

  await db.query(
    `INSERT INTO platform_tax_filings (payment_id, trader_invoice_number, invoice_number, status, digitax_sale_id, etims_url, response)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
    [
      payment.id,
      traderInvoiceNumber,
      finalBody.invoice_number || null,
      finalBody.status === "COMPLETED" ? "submitted" : "failed",
      finalBody.id || null,
      finalBody.etims_url || null,
      JSON.stringify(finalBody),
    ]
  );

  return { ok: finalBody.status === "COMPLETED", sale: finalBody };
}