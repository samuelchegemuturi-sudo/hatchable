// Manual utility billing. On save: adds the charge (reflected immediately in the
// lease balance via /api/leases/:id/balance), and fires the email + SMS/WhatsApp
// notifications the spec calls for (email actually sends; SMS/WhatsApp are logged as
// not-yet-configured until a provider is enabled under Integrations).
import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../lib/auth-helpers.js";
import { escapeHtml } from "../../lib/html-escape.js";
import { sendEmail } from "../../lib/brevo.js";

export const access = "user";
export const methods = ["GET", "POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id || req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  if (req.method === "GET") {
    const params = [companyId];
    let where = "uc.company_id = $1";
    if (req.query.lease_id) {
      params.push(req.query.lease_id);
      where += ` AND uc.lease_id = $${params.length}`;
    }
    const { rows } = await db.query(
      `SELECT uc.*, u.unit_number, t.full_name AS tenant_name
       FROM utility_charges uc
       JOIN leases l ON l.id = uc.lease_id
       JOIN units u ON u.id = l.unit_id
       JOIN tenants t ON t.id = l.tenant_id
       WHERE ${where} ORDER BY uc.period_month DESC, uc.created_at DESC`,
      params
    );
    return res.json({ utilityCharges: rows });
  }

  const { leaseId, utilityType, amountKes, periodMonth } = req.body || {};
  if (!leaseId || !utilityType || amountKes == null || !periodMonth) {
    return res.status(400).json({ error: "leaseId, utilityType, amountKes and periodMonth are required." });
  }

  const { rows: leaseRows } = await db.query(
    `SELECT l.*, t.full_name AS tenant_name, t.email AS tenant_email, u.unit_number
     FROM leases l JOIN tenants t ON t.id = l.tenant_id JOIN units u ON u.id = l.unit_id
     WHERE l.id = $1 AND l.company_id = $2`,
    [leaseId, companyId]
  );
  if (!leaseRows.length) return res.status(404).json({ error: "Lease not found." });
  const lease = leaseRows[0];

  const { rows } = await db.query(
    `INSERT INTO utility_charges (company_id, lease_id, utility_type, amount_kes, period_month, source, added_by)
     VALUES ($1, $2, $3, $4, $5, 'manual', $6) RETURNING *`,
    [companyId, leaseId, utilityType, amountKes, periodMonth, appUser.id]
  );

  const totalDue = Number(lease.monthly_rent) + Number(amountKes);

  if (lease.tenant_email) {
    try {
      const result = await sendEmail({
        to: lease.tenant_email,
        toName: lease.tenant_name,
        subject: `Updated balance for ${escapeHtml(lease.unit_number)}`,
        html: `<p>Hi ${escapeHtml(lease.tenant_name)},</p>
               <p>A ${escapeHtml(utilityType)} charge of KES ${amountKes} was added to your account for ${escapeHtml(periodMonth)}.</p>
               <p>Monthly rent: KES ${lease.monthly_rent}<br>This utility charge: KES ${amountKes}<br>
               <strong>Total amount due: KES ${totalDue}</strong></p>`,
      });
      await db.query(
        `INSERT INTO notification_log (company_id, lease_id, channel, purpose, status) VALUES ($1, $2, 'email', 'utility_charge_added', $3)`,
        [companyId, leaseId, result.ok ? "sent" : "failed"]
      );
    } catch (e) {
      await db.query(
        `INSERT INTO notification_log (company_id, lease_id, channel, purpose, status) VALUES ($1, $2, 'email', 'utility_charge_added', 'failed')`,
        [companyId, leaseId]
      );
    }
  }

  await db.query(
    `INSERT INTO notification_log (company_id, lease_id, channel, purpose, status, detail)
     VALUES ($1, $2, 'sms', 'utility_charge_added', 'skipped_not_configured', 'No SMS/WhatsApp provider enabled under Integrations.')`,
    [companyId, leaseId]
  );

  await logAudit(companyId, appUser.id, "utility_charge.created", "utility_charge", rows[0].id, { utilityType, amountKes });
  res.status(201).json({ utilityCharge: rows[0], totalAmountDueKes: totalDue });
}