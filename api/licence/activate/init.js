import { db } from "hatchable";
import { randomUUID } from "node:crypto";
import { getAppUser, resolveCompanyId, hasCompanyRole, isSuperAdmin } from "../../../lib/auth-helpers.js";
import { initializeTransaction } from "../../../lib/paystack.js";
import { OWNER_ROLE_NAMES } from "../../../lib/company-roles.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });
  if (!isSuperAdmin(appUser) && !hasCompanyRole(appUser, OWNER_ROLE_NAMES)) {
    return res.status(403).json({ error: "Only the company owner/administrator can activate." });
  }

  const { rows: companyRows } = await db.query(`SELECT status, email FROM companies WHERE id = $1`, [companyId]);
  const company = companyRows[0];
  if (!company) return res.status(404).json({ error: "Company not found." });
  if (company.status === "active") return res.status(409).json({ error: "Company is already activated." });

  const { rows: settingRows } = await db.query(
    `SELECT value FROM platform_settings WHERE key = 'activation_fee_kes'`
  );
  const feeKes = Number(settingRows[0]?.value ?? 20);

  const reference = `EFP-ACT-${randomUUID().replace(/-/g, "").slice(0, 16)}`;
  await db.query(
    `INSERT INTO payments (company_id, payment_type, amount_kes, provider, provider_reference, status, metadata)
     VALUES ($1, 'activation', $2, 'paystack', $3, 'pending', '{}'::jsonb)`,
    [companyId, feeKes, reference]
  );

  const origin = req.headers.origin || `https://${req.headers.host}`;
  const paystack = await initializeTransaction({
    email: company.email || appUser.email,
    amountKes: feeKes,
    reference,
    metadata: { companyId, paymentType: "activation" },
    callbackUrl: `${origin}/app.html?view=activate&reference=${reference}`,
  });

  if (paystack.status !== 200 || !paystack.body?.status) {
    return res.status(502).json({ error: "Could not start Paystack payment.", details: paystack.body });
  }

  res.json({
    authorizationUrl: paystack.body.data.authorization_url,
    reference,
    amountKes: feeKes,
  });
}