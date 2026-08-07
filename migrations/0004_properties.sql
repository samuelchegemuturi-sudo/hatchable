-- Properties, unit types, units

CREATE TABLE property_owners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  name TEXT NOT NULL,
  email TEXT,
  phone TEXT,
  commission_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_property_owners_company ON property_owners(company_id);

CREATE TABLE properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  owner_id UUID REFERENCES property_owners(id),
  name TEXT NOT NULL,
  address TEXT,
  city TEXT,
  property_category TEXT NOT NULL DEFAULT 'residential' CHECK (property_category IN ('residential', 'commercial', 'mixed_use')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_properties_company ON properties(company_id);

-- unit_types: company-defined unit type catalogue, tagged to a pricing category so
-- subscription billing knows which unit_pricing row applies.
CREATE TABLE unit_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  name TEXT NOT NULL,
  pricing_category TEXT NOT NULL DEFAULT 'single_room',
  bedrooms INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_unit_types_company ON unit_types(company_id);

CREATE TABLE units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES properties(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  unit_type_id UUID NOT NULL REFERENCES unit_types(id),
  unit_number TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'vacant' CHECK (status IN ('vacant', 'occupied', 'maintenance')),
  monthly_rent NUMERIC(12, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_units_property ON units(property_id);
CREATE INDEX idx_units_company ON units(company_id);