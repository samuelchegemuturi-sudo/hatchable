// Paystack sends events here on payment completion. Signature = HMAC-SHA512 of the
// raw body, keyed with the Paystack secret key (Paystack's own scheme -- it reuses
// the API secret rather than a separate webhook signing secret).
import { webhooks } from "hatchable";
import { getPaystackSecret } from "../../lib/paystack.js";
import { finalizePaymentByReference } from "../../lib/payment-processing.js";

export const access = "public";
export const methods = ["POST"];

export default async function (req, res) {
  const signature = req.headers["x-paystack-signature"];
  const secret = await getPaystackSecret();

  const ok = await webhooks.verifyHmac({
    raw: req.rawBody,
    signature,
    secret,
    algorithm: "sha512",
    encoding: "hex",
  });
  if (!ok) return res.status(400).json({ error: "Invalid signature." });

  const event = req.body;
  if (event?.event === "charge.success" && event?.data?.reference) {
    await finalizePaymentByReference(event.data.reference);
  }

  res.status(200).json({ received: true });
}