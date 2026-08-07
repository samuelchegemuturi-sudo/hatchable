// Dynamic Module Engine: the module catalog is fixed/code-defined (shipped with the
// app), while lib/company-modules.js (company_modules table) tracks per-company on/off
// state, defaulted from here at registration and overridable by the company or the
// Super Admin afterward.

export const BUSINESS_TYPES = [
  "individual_landlord",
  "agency",
  "airbnb_host",
  "sacco",
  "real_estate_agency",
  "developer",
  "corporate_housing",
];

export const BUSINESS_TYPE_LABELS = {
  individual_landlord: "Individual Landlord",
  agency: "Property Management Agency",
  airbnb_host: "Airbnb Host",
  sacco: "Cooperative Housing / SACCO",
  real_estate_agency: "Real Estate Agency",
  developer: "Property Developer",
  corporate_housing: "Corporate Housing",
};

// Core account infrastructure isn't in this catalog -- employees/roles, billing,
// support, announcements, and settings are always available regardless of business
// type or module toggles.
export const MODULES = {
  properties_units: { label: "Properties & Units" },
  tenants_leases: { label: "Tenants & Leases" },
  rent_payments: { label: "Rent Payments" },
  maintenance: { label: "Maintenance" },
  airbnb: { label: "Airbnb" },
  owners_commission: { label: "Owners & Commission" },
  sacco: { label: "SACCO Members" },
  developer_projects: { label: "Developer Projects" },
  real_estate_listings: { label: "Listings & CRM" },
  corporate_housing: { label: "Corporate Housing" },
};

export const DEFAULT_MODULES_BY_TYPE = {
  individual_landlord: ["properties_units", "tenants_leases", "rent_payments", "maintenance"],
  agency: ["properties_units", "tenants_leases", "rent_payments", "maintenance", "owners_commission"],
  airbnb_host: ["properties_units", "airbnb"],
  // A SACCO can also manage rental apartments per the spec's hybrid examples.
  sacco: ["sacco", "properties_units", "tenants_leases", "rent_payments"],
  // A real estate agency can also manage rental properties per the spec.
  real_estate_agency: ["real_estate_listings", "properties_units", "tenants_leases", "rent_payments"],
  developer: ["developer_projects", "properties_units"],
  corporate_housing: ["corporate_housing", "properties_units", "tenants_leases", "rent_payments", "maintenance"],
};

export function defaultModulesForTypes(businessTypes) {
  const set = new Set();
  for (const t of businessTypes) (DEFAULT_MODULES_BY_TYPE[t] || []).forEach((m) => set.add(m));
  return [...set];
}