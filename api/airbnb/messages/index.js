import { db } from "hatchable";
import { getAppUser, resolveCompanyId } from "../../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET", "POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id || req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  if (req.method === "GET") {
    if (!req.query.booking_id) return res.status(400).json({ error: "booking_id query param is required." });
    const { rows } = await db.query(
      `SELECT gm.* FROM guest_messages gm
       JOIN airbnb_bookings b ON b.id = gm.booking_id
       WHERE gm.booking_id = $1 AND b.company_id = $2 ORDER BY gm.created_at`,
      [req.query.booking_id, companyId]
    );
    return res.json({ messages: rows });
  }

  const { bookingId, message } = req.body || {};
  if (!bookingId || !message) return res.status(400).json({ error: "bookingId and message are required." });

  const { rows: bookingRows } = await db.query(
    `SELECT id FROM airbnb_bookings WHERE id = $1 AND company_id = $2`,
    [bookingId, companyId]
  );
  if (!bookingRows.length) return res.status(404).json({ error: "Booking not found." });

  const { rows } = await db.query(
    `INSERT INTO guest_messages (booking_id, sender, author_app_user_id, message)
     VALUES ($1, 'host', $2, $3) RETURNING *`,
    [bookingId, appUser.id, message]
  );
  res.status(201).json({ message: rows[0] });
}