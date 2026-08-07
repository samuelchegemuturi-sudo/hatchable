import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET", "POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.query.company_id || req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  if (req.method === "GET") {
    const { rows } = await db.query(
      `SELECT b.*, u.unit_number, p.name AS property_name
       FROM airbnb_bookings b
       JOIN units u ON u.id = b.unit_id
       JOIN properties p ON p.id = u.property_id
       WHERE b.company_id = $1
       ORDER BY b.check_in DESC`,
      [companyId]
    );
    return res.json({ bookings: rows });
  }

  const { unitId, guestName, guestPhone, guestEmail, checkIn, checkOut, nightlyRateKes } = req.body || {};
  if (!unitId || !guestName || !checkIn || !checkOut || nightlyRateKes == null) {
    return res.status(400).json({ error: "unitId, guestName, checkIn, checkOut and nightlyRateKes are required." });
  }
  if (new Date(checkOut) <= new Date(checkIn)) {
    return res.status(400).json({ error: "checkOut must be after checkIn." });
  }

  const { rows: unitRows } = await db.query(
    `SELECT id FROM units WHERE id = $1 AND company_id = $2`,
    [unitId, companyId]
  );
  if (!unitRows.length) return res.status(404).json({ error: "Unit not found." });

  const nights = Math.round((new Date(checkOut) - new Date(checkIn)) / 86400000);
  const total = nights * Number(nightlyRateKes);

  const { rows } = await db.query(
    `INSERT INTO airbnb_bookings (company_id, unit_id, guest_name, guest_phone, guest_email, check_in, check_out, nightly_rate_kes, total_amount_kes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
    [companyId, unitId, guestName, guestPhone || null, guestEmail || null, checkIn, checkOut, nightlyRateKes, total]
  );

  // Auto-schedule a turnover clean the day of checkout.
  await db.query(
    `INSERT INTO housekeeping_tasks (company_id, unit_id, booking_id, task, scheduled_for)
     VALUES ($1, $2, $3, 'Turnover clean', $4)`,
    [companyId, unitId, rows[0].id, checkOut]
  );

  await logAudit(companyId, appUser.id, "airbnb_booking.created", "airbnb_booking", rows[0].id, { guestName });
  res.status(201).json({ booking: rows[0] });
}