// Daily: for each active lease whose rent_due_day is N days out (N = the configurable
// utility_reminder_days_before_due setting), remind the company to enter this month's
// utility charges before the invoice goes out. Email actually sends; SMS/WhatsApp are
// logged as 'skipped_not_configured' until a provider is enabled under Integrations.
import { db } from "hatchable";
import { escapeHtml } from "../../lib/html-escape.js";
import { sendEmail } from "../../lib/brevo.js";

export const access = "scheduler";
export const methods = ["POST"];

export default async function (req, res) {
  const { rows: settingRows } = await db.query(
    `SELECT value FROM platform_settings WHERE key = 'utility_reminder_days_before_due'`
  );
  const reminderDays = Number(settingRows[0]?.value ?? 5);

  const today = new Date();
  const targetDay = ((today.getDate() - 1 + reminderDays) % 28) + 1; // leases cap rent_due_day at 1-28

  const { rows: leases } = await db.query(
    `SELECT l.id AS lease_id, l.rent_due_day, l.monthly_rent, u.unit_number, t.full_name AS tenant_name,
            c.id AS company_id, c.name AS company_name, c.email AS company_email
     FROM leases l
     JOIN units u ON u.id = l.unit_id
     JOIN tenants t ON t.id = l.tenant_id
     JOIN companies c ON c.id = l.company_id
     WHERE l.status = 'active' AND l.rent_due_day = $1 AND c.status = 'active'`,
    [targetDay]
  );

  let reminded = 0;
  for (const lease of leases) {
    // Skip if a utility charge was already logged for the current period.
    const { rows: existing } = await db.query(
      `SELECT 1 FROM utility_charges WHERE lease_id = $1 AND date_trunc('month', period_month) = date_trunc('month', now())`,
      [lease.lease_id]
    );
    if (existing.length) continue;

    if (lease.company_email) {
      try {
        const result = await sendEmail({
          to: lease.company_email,
          toName: lease.company_name,
          subject: `Enter utility charges — ${escapeHtml(lease.unit_number)} (${escapeHtml(lease.tenant_name)})`,
          html: `<p>Rent for <strong>${escapeHtml(lease.unit_number)}</strong> (${escapeHtml(lease.tenant_name)}) is due on day ${lease.rent_due_day} of the month.</p>
                 <p>Please enter this month's utility charges (water, electricity, etc.) so they're included on the invoice.</p>`,
        });
        await db.query(
          `INSERT INTO notification_log (company_id, lease_id, channel, purpose, status) VALUES ($1, $2, 'email', 'utility_reminder', $3)`,
          [lease.company_id, lease.lease_id, result.ok ? "sent" : "failed"]
        );
      } catch (e) {
        await db.query(
          `INSERT INTO notification_log (company_id, lease_id, channel, purpose, status) VALUES ($1, $2, 'email', 'utility_reminder', 'failed')`,
          [lease.company_id, lease.lease_id]
        );
      }
    }

    await db.query(
      `INSERT INTO notification_log (company_id, lease_id, channel, purpose, status, detail)
       VALUES ($1, $2, 'sms', 'utility_reminder', 'skipped_not_configured', 'No SMS provider enabled under Integrations.')`,
      [lease.company_id, lease.lease_id]
    );

    reminded++;
  }

  res.json({ reminded, targetDay });
}