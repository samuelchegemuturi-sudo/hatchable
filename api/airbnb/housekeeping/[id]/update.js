import { db } from "hatchable";
import { getAppUser, resolveCompanyId, logAudit } from "../../../../lib/auth-helpers.js";

export const access = "user";
export const methods = ["PUT"];

export default async function (req, res) {
  const appUser = await getAppUser(req);
  const companyId = resolveCompanyId(appUser, req.body?.companyId);
  if (!companyId) return res.status(404).json({ error: "No company on this account." });

  const { status, assignedTo } = req.body || {};
  if (status && !["pending", "in_progress", "done"].includes(status)) {
    return res.status(400).json({ error: "Invalid status." });
  }

  const { rows } = await db.query(
    `UPDATE housekeeping_tasks SET status = COALESCE($3, status), assigned_to = COALESCE($4, assigned_to)
     WHERE id = $1 AND company_id = $2 RETURNING *`,
    [req.params.id, companyId, status || null, assignedTo || null]
  );
  if (!rows.length) return res.status(404).json({ error: "Task not found." });

  await logAudit(companyId, appUser.id, "housekeeping.updated", "housekeeping_task", req.params.id, req.body || {});
  res.json({ task: rows[0] });
}