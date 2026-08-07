// Bootstrap: resolves the signed-in end user to their EstateFlow profile, creating
// it on first login. The frontend calls this right after auth to decide which UI to show.
import { getAppUser } from "../lib/auth-helpers.js";

export const access = "user";
export const methods = ["GET"];

export default async function (req, res) {
  const appUser = await getAppUser(req);

  res.json({
    id: appUser.id,
    email: appUser.email,
    fullName: appUser.full_name,
    phone: appUser.phone,
    platformRole: appUser.platform_role,
    companyId: appUser.company_id,
    companyName: appUser.company_name,
    companyStatus: appUser.company_status,
    companyType: appUser.company_type,
    billingModel: appUser.billing_model,
    billingCycle: appUser.billing_cycle,
    roleName: appUser.role_name,
    rolePermissions: appUser.role_permissions,
    status: appUser.status,
    needsCompanyRegistration: !appUser.platform_role && !appUser.company_id,
  });
}