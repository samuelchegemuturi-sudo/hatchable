// Single role-aware summary endpoint -- the dashboard shell calls this once and
// renders different cards depending on whether the caller is platform staff or company staff.
import { db } from "hatchable";
import { getAppUser, isSuperAdmin, resolveCompanyId } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const appUser = await getAppUser(req);

  if (isSuperAdmin(appUser) && !req.query.company_id) {
    const [{ rows: companies }, { rows: revenue }, { rows: tickets }, { rows: pending }] = await Promise.all([
      db.query(
        `SELECT status, count(*) AS n FROM companies GROUP BY status`
      ),
      db.query(
        `SELECT COALESCE(sum(amount_kes), 0) AS total FROM payments
         WHERE status = 'success' AND created_at >= date_trunc('month', now())`
      ),
      db.query(`SELECT count(*) AS n FROM support_tickets WHERE status = 'open'`),
      db.query(`SELECT count(*) AS n FROM companies WHERE status = 'pending_activation'`),
    ]);

    return res.json({
      scope: "platform",
      companiesByStatus: Object.fromEntries(companies.map((c) => [c.status, Number(c.n)])),
      revenueThisMonthKes: Number(revenue[0]?.total || 0),
      openSupportTickets: Number(tickets[0]?.n || 0),
      pendingActivations: Number(pending[0]?.n || 0),
    });
  }

  const companyId = resolveCompanyId(appUser, req.query.company_id);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const [{ rows: units }, { rows: rent }, { rows: maintenance }, { rows: licence }] = await Promise.all([
    db.query(
      `SELECT status, count(*) AS n FROM units WHERE company_id = $1 GROUP BY status`,
      [companyId]
    ),
    db.query(
      `SELECT COALESCE(sum(amount_kes), 0) AS total FROM rent_payments
       WHERE company_id = $1 AND status = 'paid' AND date_trunc('month', period_month) = date_trunc('month', now())`,
      [companyId]
    ),
    db.query(`SELECT count(*) AS n FROM maintenance_requests WHERE company_id = $1 AND status != 'resolved'`, [
      companyId,
    ]),
    db.query(`SELECT status, expires_at FROM licences WHERE company_id = $1 ORDER BY created_at DESC LIMIT 1`, [
      companyId,
    ]),
  ]);

  res.json({
    scope: "company",
    unitsByStatus: Object.fromEntries(units.map((u) => [u.status, Number(u.n)])),
    rentCollectedThisMonthKes: Number(rent[0]?.total || 0),
    openMaintenanceRequests: Number(maintenance[0]?.n || 0),
    licence: licence[0] || null,
  });
}