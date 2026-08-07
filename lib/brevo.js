// Brevo transactional email, sent via their HTTPS API (POST /v3/smtp/email) rather
// than raw SMTP sockets -- this isolate runtime can make HTTPS requests but can't open
// a raw TCP connection to smtp-relay.brevo.com on port 587, so the API is the only
// viable path here. This is genuinely "Brevo" (same domain reputation, same DKIM/SPF
// setup on neonforgecreation.co.ke) -- just reached over HTTPS instead of SMTP.
//
// IMPORTANT: use the Brevo API key (Settings > SMTP & API > API Keys), not the SMTP
// key/password -- they're different credentials and the SMTP key will not work here.
import { config } from "hatchable";

const BREVO_ENDPOINT = "https://api.brevo.com/v3/smtp/email";

// { to, toName?, subject, html, text? } -> { ok, messageId? , error? }
export async function sendEmail({ to, toName, subject, html, text }) {
  const apiKey = await config.get("BREVO_API_KEY");
  if (!apiKey) return { ok: false, error: "BREVO_API_KEY not configured" };

  const senderEmail = await config.get("BREVO_SENDER_EMAIL");
  if (!senderEmail) return { ok: false, error: "BREVO_SENDER_EMAIL not configured" };
  let senderName = "Neon Forge Properties";
  try {
    const configuredName = await config.get("BREVO_SENDER_NAME");
    if (configuredName) senderName = configuredName;
  } catch (e) {
    /* optional secret, fine if unset */
  }

  const res = await fetch(BREVO_ENDPOINT, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/json",
      "api-key": apiKey,
    },
    body: JSON.stringify({
      sender: { email: senderEmail, name: senderName },
      to: [{ email: to, name: toName || to }],
      subject,
      htmlContent: html,
      ...(text ? { textContent: text } : {}),
    }),
  });

  const body = await res.json().catch(() => ({}));
  if (res.status !== 201) {
    return { ok: false, error: body?.message || `Brevo returned ${res.status}`, details: body };
  }
  return { ok: true, messageId: body.messageId };
}