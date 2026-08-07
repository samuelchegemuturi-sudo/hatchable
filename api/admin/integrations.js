// The Integration Marketplace: one endpoint backing every category (Payment Gateways,
// Smart Meters, SMS, Email, Maps, Tax, Storage, AI, Analytics, Identity Verification).
// NOTE: credentials here are stored in the application database, editable at runtime by
// the Super Admin (per the spec's "no redeploy" requirement) -- that's a different,
// more exposed trust model than Hatchable's own [[secret]] vault (used for
// PAYSTACK_SECRET_KEY). Treat rows here as placeholder/test values unless you know
// what you're doing with real production credentials.
//
// Secret fields (api_key, secret_key, client_secret, password) are write-only: GET
// never returns their raw values, only whether each is currently set, so a secret
// pasted in once doesn't keep round-tripping back to the browser on every page load.
import { db } from "hatchable";
import { getAppUser, isSuperAdmin, logAudit } from "../../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET", "PUT"];
const SECRET_FIELDS = ["api_key", "secret_key", "client_secret", "password"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  if (!isSuperAdmin(appUser)) return res.status(403).json({ error: "Super admin only." });

  if (req.method === "GET") {
    const params = [];
    let where = "1=1";
    if (req.query.category) {
      params.push(req.query.category);
      where += ` AND category = $${params.length}`;
    }
    const { rows } = await db.query(
      `SELECT id, category, provider_key, display_name, region, country_code, enabled, is_default, mode,
              base_url, client_id, username, webhook_url, callback_url, auth_method, timeout_ms, retry_attempts,
              logging_enabled, transaction_limit_kes, processing_fee_pct, extra, updated_at,
              (api_key IS NOT NULL AND api_key != '') AS has_api_key,
              (secret_key IS NOT NULL AND secret_key != '') AS has_secret_key,
              (client_secret IS NOT NULL AND client_secret != '') AS has_client_secret,
              (password IS NOT NULL AND password != '') AS has_password
       FROM integrations WHERE ${where} ORDER BY category, region NULLS FIRST, display_name`,
      params
    );
    return res.json({ integrations: rows });
  }

  const { id, ...fields } = req.body || {};
  if (!id) return res.status(400).json({ error: "id is required." });

  const allowed = [
    "enabled", "is_default", "mode", "base_url", "api_key", "secret_key", "client_id", "client_secret",
    "username", "password", "webhook_url", "callback_url", "auth_method", "timeout_ms", "retry_attempts",
    "logging_enabled", "transaction_limit_kes", "processing_fee_pct", "country_code",
  ];
  const setClauses = [];
  const values = [id];
  for (const key of Object.keys(fields)) {
    if (!allowed.includes(key)) continue;
    // Secret fields are write-only and blank in the client until re-typed -- don't let
    // an empty submission (e.g. toggling "enabled" without touching the secret box)
    // silently wipe an already-stored credential.
    if (SECRET_FIELDS.includes(key) && (fields[key] === "" || fields[key] == null)) continue;
    values.push(fields[key]);
    setClauses.push(`${key} = $${values.length}`);
  }
  if (!setClauses.length) return res.status(400).json({ error: "No updatable fields provided." });

  if (fields.is_default) {
    const { rows: current } = await db.query(`SELECT category FROM integrations WHERE id = $1`, [id]);
    if (current[0]) {
      await db.query(`UPDATE integrations SET is_default = false WHERE category = $1 AND id != $2`, [
        current[0].category,
        id,
      ]);
    }
  }

  const { rows } = await db.query(
    `UPDATE integrations SET ${setClauses.join(", ")}, updated_at = now() WHERE id = $1 RETURNING id, category, provider_key, display_name, enabled, mode`,
    values
  );
  if (!rows.length) return res.status(404).json({ error: "Integration not found." });

  await logAudit(null, appUser.id, "integration.updated", "integration", id, {
    fields: Object.keys(fields).filter((k) => !SECRET_FIELDS.includes(k) || fields[k]),
  });
  res.json({ integration: rows[0] });
}