-- Developer module: construction projects, sellable project units (distinct from
-- rental `units` -- these track sale price/status, not rent/occupancy), buyer payments.

CREATE TABLE developer_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  name TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'planning' CHECK (status IN ('planning', 'under_construction', 'completed', 'on_hold')),
  budget_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
  spent_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
  progress_pct NUMERIC(5, 2) NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  start_date DATE,
  expected_completion DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_developer_projects_company ON developer_projects(company_id);

CREATE TABLE project_units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  project_id UUID NOT NULL REFERENCES developer_projects(id),
  unit_number TEXT NOT NULL,
  price_kes NUMERIC(14, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'reserved', 'sold')),
  buyer_name TEXT,
  buyer_phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_project_units_project ON project_units(project_id);

CREATE TABLE buyer_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  project_unit_id UUID NOT NULL REFERENCES project_units(id),
  amount_kes NUMERIC(14, 2) NOT NULL,
  payment_date DATE NOT NULL,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_buyer_payments_unit ON buyer_payments(project_unit_id);