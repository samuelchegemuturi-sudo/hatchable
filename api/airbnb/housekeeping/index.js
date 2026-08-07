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
      `SELECT h.*, u.unit_number, au.full_name AS assigned_to_name
       FROM housekeeping_tasks h
       JOIN units u ON u.id = h.unit_id
       LEFT JOIN app_users au ON au.id = h.assigned_to
       WHERE h.company_id = $1 ORDER BY h.scheduled_for`,
      [companyId]
    );
    return res.json({ tasks: rows });
  }

  const { unitId, task, scheduledFor, assignedTo } = req.body || {};
  if (!unitId || !scheduledFor) return res.status(400).json({ error: "unitId and scheduledFor are required." });

  const { rows: unitRows } = await db.query(`SELECT id FROM units WHERE id = $1 AND company_id = $2`, [
    unitId,
    companyId,
  ]);
  if (!unitRows.length) return res.status(404).json({ error: "Unit not found." });
  if (assignedTo) {
    const { rows: assigneeRows } = await db.query(`SELECT id FROM app_users WHERE id = $1 AND company_id = $2`, [
      assignedTo,
      companyId,
    ]);
    if (!assigneeRows.length) return res.status(400).json({ error: "assignedTo does not belong to this company." });
  }

  const { rows } = await db.query(
    `INSERT INTO housekeeping_tasks (company_id, unit_id, task, scheduled_for, assigned_to)
     VALUES ($1, $2, COALESCE($3, 'Turnover clean'), $4, $5) RETURNING *`,
    [companyId, unitId, task || null, scheduledFor, assignedTo || null]
  );
  await logAudit(companyId, appUser.id, "housekeeping.created", "housekeeping_task", rows[0].id, {});
  res.status(201).json({ task: rows[0] });
}