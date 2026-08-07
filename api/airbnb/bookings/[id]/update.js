// Guest check-in / check-out / cancellation.
import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["PUT"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { status } = req.body || {};
  if (!["confirmed", "checked_in", "checked_out", "cancelled"].includes(status)) {
    return res.status(400).json({ error: "Invalid status." });
  }

  const { rows } = await db.query(
    `UPDATE airbnb_bookings SET status = $3 WHERE id = $1 AND company_id = $2 RETURNING *`,
    [req.params.id, companyId, status]
  );
  if (!rows.length) return res.status(404).json({ error: "Booking not found." });

  await logAudit(companyId, appUser.id, "airbnb_booking.updated", "airbnb_booking", req.params.id, { status });
  res.json({ booking: rows[0] });
}