// Thin Paystack client. We read the raw secret key (rather than going through the
// platform's [[api]] proxy) because Paystack webhook verification needs the same raw
// key locally for the HMAC-SHA512 check -- see api/paystack/webhook.js.
import { config } from "hatchable";

const BASE = "https://api.paystack.co";

async function paystackFetch(path, options = {}) {
  const key = await config.get("PAYSTACK_SECRET_KEY");
  const res = await fetch(BASE + path, {
    ...options,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, body };
}

// amountKes is in whole KES; Paystack wants the lowest currency unit (cents).
export async function initializeTransaction({ email, amountKes, reference, metadata, callbackUrl }) {
  return paystackFetch("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email,
      amount: Math.round(amountKes * 100),
      currency: "KES",
      reference,
      metadata: metadata || {},
      callback_url: callbackUrl,
    }),
  });
}

export async function verifyTransaction(reference) {
  return paystackFetch(`/transaction/verify/${encodeURIComponent(reference)}`, { method: "GET" });
}

export async function getPaystackSecret() {
  return config.get("PAYSTACK_SECRET_KEY");
}