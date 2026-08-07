-- Dynamic Module Engine: widen business types, support hybrid orgs (multiple types
-- per company), and a per-company module toggle system (default-by-type, overridable
-- by the company itself or by the Super Admin).

DO $$
DECLARE con text;
BEGIN
  SELECT conname INTO con FROM pg_constraint
  WHERE conrelid = 'companies'::regclass AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%company_type%';
  IF con IS NOT NULL THEN EXECUTE format('ALTER TABLE companies DROP CONSTRAINT %I', con); END IF;
END $$;
ALTER TABLE companies ADD CONSTRAINT companies_company_type_check
  CHECK (company_type IN ('individual_landlord', 'agency', 'airbnb_host', 'sacco', 'real_estate_agency', 'developer', 'corporate_housing'));

-- Hybrid support: every business type a company has, not just the primary one it
-- registered with. Always has >=1 row (the primary type), can grow over time.
CREATE TABLE company_business_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  business_type TEXT NOT NULL CHECK (business_type IN ('individual_landlord', 'agency', 'airbnb_host', 'sacco', 'real_estate_agency', 'developer', 'corporate_housing')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_company_business_types_unique ON company_business_types(company_id, business_type);

-- Module catalog itself is code-defined (lib/modules.js) since it's a fixed, versioned
-- list shipped with the app. This table only tracks per-company on/off state.
CREATE TABLE company_modules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  module_key TEXT NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT true,
  enabled_by TEXT NOT NULL DEFAULT 'default' CHECK (enabled_by IN ('default', 'company', 'super_admin')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_company_modules_unique ON company_modules(company_id, module_key);

INSERT INTO roles (company_id, name, is_system, permissions)
SELECT NULL, 'SACCO Administrator', true, '{"all": true}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'SACCO Administrator' AND is_system = true);

INSERT INTO roles (company_id, name, is_system, permissions)
SELECT NULL, 'Real Estate Administrator', true, '{"all": true}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'Real Estate Administrator' AND is_system = true);

INSERT INTO roles (company_id, name, is_system, permissions)
SELECT NULL, 'Property Developer', true, '{"all": true}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'Property Developer' AND is_system = true);

INSERT INTO roles (company_id, name, is_system, permissions)
SELECT NULL, 'Corporate Housing Administrator', true, '{"all": true}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'Corporate Housing Administrator' AND is_system = true);