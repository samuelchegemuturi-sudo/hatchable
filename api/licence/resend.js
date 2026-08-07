import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../lib/auth-helpers.js";
import { escapeHtml } from "../../lib/html-escape.js";
import { sendEmail } from "../../lib/brevo.js";

export const access = "user";
export const methods = ["POST"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { rows } = await db.query(
    `SELECT l.code, c.name, c.email FROM licences l JOIN companies c ON c.id = l.company_id
     WHERE l.company_id = $1 ORDER BY l.created_at DESC LIMIT 1`,
    [companyId]
  );
  if (!rows.length) return res.status(404).json({ error: "No licence has been issued for this company yet." });

  const target = rows[0].email || appUser.email;
  await sendEmail({
    to: target,
    toName: rows[0].name,
    subject: "Neon Forge — Your licence code",
    html: `<p>Hi ${escapeHtml(rows[0].name)},</p>
           <p>Here's your Neon Forge licence code again:</p>
           <p style="font-size:20px;font-weight:bold;letter-spacing:1px">${rows[0].code}</p>`,
  });

  await logAudit(companyId, appUser.id, "licence.resent", "licence", null, { to: target });
  res.json({ ok: true, sentTo: target });
}