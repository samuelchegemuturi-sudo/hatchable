-- Agency-only extras: commission tracking on top of property_owners (added in 0004)

CREATE TABLE commission_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  owner_id UUID NOT NULL REFERENCES property_owners(id),
  period_month DATE NOT NULL,
  gross_rent_kes NUMERIC(12, 2) NOT NULL DEFAULT 0,
  commission_kes NUMERIC(12, 2) NOT NULL DEFAULT 0,
  net_to_owner_kes NUMERIC(12, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_commission_owner_period ON commission_records(owner_id, period_month);