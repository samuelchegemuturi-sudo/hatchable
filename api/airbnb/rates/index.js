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
      `SELECT r.*, u.unit_number FROM airbnb_rate_rules r JOIN units u ON u.id = r.unit_id
       WHERE r.company_id = $1 ORDER BY r.start_date`,
      [companyId]
    );
    return res.json({ rateRules: rows });
  }

  const { unitId, label, startDate, endDate, nightlyRateKes } = req.body || {};
  if (!unitId || !startDate || !endDate || nightlyRateKes == null) {
    return res.status(400).json({ error: "unitId, startDate, endDate and nightlyRateKes are required." });
  }
  if (new Date(endDate) < new Date(startDate)) return res.status(400).json({ error: "endDate must be on/after startDate." });

  const { rows } = await db.query(
    `INSERT INTO airbnb_rate_rules (company_id, unit_id, label, start_date, end_date, nightly_rate_kes)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [companyId, unitId, label || null, startDate, endDate, nightlyRateKes]
  );
  await logAudit(companyId, appUser.id, "airbnb_rate_rule.created", "airbnb_rate_rule", rows[0].id, {});
  res.status(201).json({ rateRule: rows[0] });
}