import { db } from "hatchable";
import { getAppUser, isPlatformStaff, logAudit } from "../../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const { message, resolve } = req.body || {};
  if (!message) return res.status(400).json({ error: "message is required." });

  const { rows: ticketRows } = await db.query(`SELECT * FROM support_tickets WHERE id = $1`, [req.params.id]);
  if (!ticketRows.length) return res.status(404).json({ error: "Ticket not found." });
  const ticket = ticketRows[0];

  if (!isPlatformStaff(appUser) && ticket.company_id !== appUser.company_id) {
    return res.status(403).json({ error: "Not your ticket." });
  }

  await db.query(
    `INSERT INTO ticket_replies (ticket_id, author_app_user_id, message) VALUES ($1, $2, $3)`,
    [req.params.id, appUser.id, message]
  );

  if (resolve && isPlatformStaff(appUser)) {
    await db.query(`UPDATE support_tickets SET status = 'resolved', resolved_at = now() WHERE id = $1`, [
      req.params.id,
    ]);
  } else if (isPlatformStaff(appUser)) {
    await db.query(`UPDATE support_tickets SET status = 'in_progress' WHERE id = $1 AND status = 'open'`, [
      req.params.id,
    ]);
  }

  await logAudit(ticket.company_id, appUser.id, "support_ticket.replied", "support_ticket", req.params.id, {});
  res.status(201).json({ ok: true });
}