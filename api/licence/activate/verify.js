// Fallback path: the browser lands back on /activate.html?reference=... after Paystack
// checkout. We actively verify instead of waiting on the webhook, so activation feels
// instant even if the webhook is delayed.
import { db } from "hatchable";
import { getAppUser, resolveCompanyId } from "../../../lib/auth-helpers.js";
import { finalizePaymentByReference } from "../../../lib/payment-processing.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { reference } = req.body || {};
  if (!reference) return res.status(400).json({ error: "reference is required." });

  // Ownership check: don't let one company finalize (or even probe the existence of)
  // a payment reference belonging to a different company.
  const { rows: ownerRows } = await db.query(`SELECT company_id FROM payments WHERE provider_reference = $1`, [
    reference,
  ]);
  if (!ownerRows.length || ownerRows[0].company_id !== companyId) {
    return res.status(404).json({ error: "unknown_reference" });
  }

  const result = await finalizePaymentByReference(reference);
  if (!result.ok) return res.status(402).json({ error: result.error || "Payment could not be verified." });

  res.json({ ok: true, alreadyProcessed: !!result.alreadyProcessed });
}