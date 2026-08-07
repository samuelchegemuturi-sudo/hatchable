import { db } from "hatchable";
import { getAppUser, resolveCompanyId, isSuperAdmin, isPlatformStaff, logAudit } from "../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET", "POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);

  if (req.method === "GET") {
    if (isPlatformStaff(appUser)) {
      const params = [];
      let where = "1=1";
      if (req.query.status) {
        params.push(req.query.status);
        where += ` AND st.status = $${params.length}`;
      }
      const { rows } = await db.query(
        `SELECT st.*, c.name AS company_name
         FROM support_tickets st LEFT JOIN companies c ON c.id = st.company_id
         WHERE ${where} ORDER BY st.created_at DESC`,
        params
      );
      return res.json({ tickets: rows });
    }

    const companyId = resolveCompanyId(appUser, req.query.company_id);
    if (!companyId) return res.status(404).json({ error: "No company on this account." });
    const { rows } = await db.query(
      `SELECT * FROM support_tickets WHERE company_id = $1 ORDER BY created_at DESC`,
      [companyId]
    );
    return res.json({ tickets: rows });
  }

  const companyId = resolveCompanyId(appUser, req.body?.companyId);
  const { subject, message, priority } = req.body || {};
  if (!subject || !message) return res.status(400).json({ error: "subject and message are required." });

  const { rows } = await db.query(
    `INSERT INTO support_tickets (company_id, raised_by, subject, message, priority)
     VALUES ($1, $2, $3, $4, COALESCE($5, 'normal')) RETURNING *`,
    [companyId, appUser.id, subject, message, priority || null]
  );

  await logAudit(companyId, appUser.id, "support_ticket.created", "support_ticket", rows[0].id, { subject });
  res.status(201).json({ ticket: rows[0] });
}