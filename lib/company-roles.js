export const COMPANY_TYPES = [
  "individual_landlord",
  "agency",
  "airbnb_host",
  "sacco",
  "real_estate_agency",
  "developer",
  "corporate_housing",
];

const ROLE_BY_TYPE = {
  agency: "Agency Administrator",
  airbnb_host: "Airbnb Host",
  sacco: "SACCO Administrator",
  real_estate_agency: "Real Estate Administrator",
  developer: "Property Developer",
  corporate_housing: "Corporate Housing Administrator",
};

export function roleNameForCompanyType(companyType) {
  return ROLE_BY_TYPE[companyType] || "Landlord";
}

// Every "I own/administer this company" role name -- used to gate owner-only actions
// (activation, billing, employees, business types, modules, company settings) so a new
// business type's role isn't accidentally locked out of managing its own account.
export const OWNER_ROLE_NAMES = ["Landlord", ...Object.values(ROLE_BY_TYPE)];