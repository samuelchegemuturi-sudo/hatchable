import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET", "POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id || req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  if (req.method === "GET") {
    const params = [companyId];
    let where = "rp.company_id = $1";
    if (req.query.period_month) {
      params.push(req.query.period_month);
      where += ` AND date_trunc('month', rp.period_month) = date_trunc('month', $${params.length}::date)`;
    }
    const { rows } = await db.query(
      `SELECT rp.*, u.unit_number, t.full_name AS tenant_name
       FROM rent_payments rp
       JOIN units u ON u.id = rp.unit_id
       JOIN leases l ON l.id = rp.lease_id
       JOIN tenants t ON t.id = l.tenant_id
       WHERE ${where}
       ORDER BY rp.period_month DESC, rp.created_at DESC`,
      params
    );
    return res.json({ rentPayments: rows });
  }

  const { leaseId, amountKes, periodMonth, status } = req.body || {};
  if (!leaseId || amountKes == null || !periodMonth) {
    return res.status(400).json({ error: "leaseId, amountKes and periodMonth are required." });
  }

  const { rows: leaseRows } = await db.query(`SELECT unit_id FROM leases WHERE id = $1 AND company_id = $2`, [
    leaseId,
    companyId,
  ]);
  if (!leaseRows.length) return res.status(404).json({ error: "Lease not found." });

  const paymentStatus = status || "paid";
  const { rows } = await db.query(
    `INSERT INTO rent_payments (company_id, lease_id, unit_id, amount_kes, period_month, status, paid_at, recorded_by)
     VALUES ($1, $2, $3, $4, $5, $6, CASE WHEN $6 = 'paid' THEN now() ELSE NULL END, $7)
     RETURNING *`,
    [companyId, leaseId, leaseRows[0].unit_id, amountKes, periodMonth, paymentStatus, appUser.id]
  );

  await logAudit(companyId, appUser.id, "rent_payment.recorded", "rent_payment", rows[0].id, {
    amountKes,
    periodMonth,
  });
  res.status(201).json({ rentPayment: rows[0] });
}