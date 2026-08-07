-- Companies, app users (linked to platform [auth] end users), roles, audit log, platform settings

CREATE TABLE companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  company_type TEXT NOT NULL CHECK (company_type IN ('individual_landlord', 'agency')),
  status TEXT NOT NULL DEFAULT 'pending_activation' CHECK (status IN ('pending_activation', 'active', 'suspended')),
  email TEXT,
  phone TEXT,
  address TEXT,
  billing_model TEXT CHECK (billing_model IN ('fixed', 'per_unit')),
  billing_cycle TEXT CHECK (billing_cycle IN ('monthly', 'quarterly', 'semi_annual', 'annual')),
  auto_disbursement BOOLEAN NOT NULL DEFAULT false,
  verified_by TEXT,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_companies_status ON companies(status);

-- app_users: profile row for every person who can sign in, platform staff (company_id NULL)
-- or company staff (company_id set). hatchable_user_id links to the platform [auth] end user
-- (req.user.id, TEXT) once they actually sign in; NULL until then (e.g. pre-invited employees,
-- the seeded default super admin before first login).
CREATE TABLE app_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hatchable_user_id TEXT UNIQUE,
  email TEXT NOT NULL,
  full_name TEXT,
  phone TEXT,
  platform_role TEXT CHECK (platform_role IN ('super_admin', 'verification_officer', 'support_officer')),
  company_id UUID REFERENCES companies(id),
  role_id UUID,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'suspended')),
  two_factor_enabled BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_platform_or_company CHECK (
    (platform_role IS NOT NULL AND company_id IS NULL) OR
    (platform_role IS NULL)
  )
);

CREATE UNIQUE INDEX idx_app_users_email_lower ON app_users (lower(email));
CREATE INDEX idx_app_users_company ON app_users(company_id);

-- roles: company (or system) role catalogue. is_system rows are the fixed company roles
-- from the spec (Landlord, Agency Administrator, Property Manager, Accountant, Receptionist,
-- Caretaker, Maintenance Technician); companies can add unlimited custom roles on top.
CREATE TABLE roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id),
  name TEXT NOT NULL,
  is_system BOOLEAN NOT NULL DEFAULT false,
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_roles_company ON roles(company_id);

ALTER TABLE app_users ADD CONSTRAINT fk_app_users_role
  FOREIGN KEY (role_id) REFERENCES roles(id) NOT VALID;

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id),
  actor_app_user_id UUID REFERENCES app_users(id),
  action TEXT NOT NULL,
  entity_type TEXT,
  entity_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_audit_logs_company ON audit_logs(company_id, created_at DESC);

-- platform_settings: singleton key/value config the super admin can edit
-- (activation fee, extra-bedroom increment, commercial/custom unit pricing default, etc.)
CREATE TABLE platform_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);