// Nightly: any licence past its expires_at (optional field; most won't have one) gets
// suspended, which in turn should prompt the company to renew via Settings → Licence Management.
import { db } from "hatchable";

export const access = "scheduler";
export const methods = ["POST"];

export default async function (req, res) {
  const { rows } = await db.query(
    `UPDATE licences SET status = 'suspended'
     WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at <= now()
     RETURNING id, company_id`
  );

  for (const licence of rows) {
    await db.query(`UPDATE companies SET status = 'suspended', updated_at = now() WHERE id = $1`, [
      licence.company_id,
    ]);
  }

  res.json({ suspended: rows.length });
}