// Shared helpers for resolving the signed-in platform [auth] end user (req.user)
// to our own app_users profile row, and for checking roles / logging audit events.
import { db } from "hatchable";

const PROFILE_QUERY = `
  SELECT au.*, r.name AS role_name, r.permissions AS role_permissions,
         c.name AS company_name, c.status AS company_status, c.company_type,
         c.billing_model, c.billing_cycle, c.auto_disbursement
  FROM app_users au
  LEFT JOIN roles r ON r.id = au.role_id
  LEFT JOIN companies c ON c.id = au.company_id
  WHERE au.hatchable_user_id = $1
`;

// Resolves req.user -> app_users row, creating or claiming one on first sign-in.
// Claims a pre-existing row by email (the seeded super admin, or an employee that
// was invited before they ever logged in) before falling back to creating a fresh one.
export async function getAppUser(req) {
  const userId = req.user.id;
  const email = req.user.email;

  let { rows } = await db.query(PROFILE_QUERY, [userId]);
  if (rows.length) return rows[0];

  await db.query(
    `UPDATE app_users SET hatchable_user_id = $1, updated_at = now()
     WHERE lower(email) = lower($2) AND hatchable_user_id IS NULL`,
    [userId, email]
  );

  await db.query(
    `INSERT INTO app_users (hatchable_user_id, email, full_name, status)
     VALUES ($1, $2, $3, 'active')
     ON CONFLICT DO NOTHING`,
    [userId, email, req.user.name || null]
  );

  ({ rows } = await db.query(PROFILE_QUERY, [userId]));
  return rows[0];
}

export function isSuperAdmin(appUser) {
  return appUser?.platform_role === "super_admin";
}

export function isPlatformStaff(appUser) {
  return !!appUser?.platform_role;
}

export function hasCompanyRole(appUser, allowedRoleNames) {
  return !!appUser?.role_name && allowedRoleNames.includes(appUser.role_name);
}

// Company-scoped routes: super admin may pass an explicit company_id to act on
// behalf of any company; everyone else is pinned to their own.
export function resolveCompanyId(appUser, requestedCompanyId) {
  if (isSuperAdmin(appUser) && requestedCompanyId) return requestedCompanyId;
  return appUser?.company_id || null;
}

export async function logAudit(companyId, actorAppUserId, action, entityType, entityId, metadata = {}) {
  await db.query(
    `INSERT INTO audit_logs (company_id, actor_app_user_id, action, entity_type, entity_id, metadata)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
    [companyId, actorAppUserId, action, entityType, entityId || null, JSON.stringify(metadata)]
  );
}