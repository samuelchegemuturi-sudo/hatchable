-- SACCO module: members, contributions, loans, housing waiting list.

CREATE TABLE sacco_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  full_name TEXT NOT NULL,
  phone TEXT,
  email TEXT,
  member_number TEXT,
  shares NUMERIC(12, 2) NOT NULL DEFAULT 0,
  waiting_list_position INTEGER,
  housing_allocated BOOLEAN NOT NULL DEFAULT false,
  unit_id UUID REFERENCES units(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_sacco_members_company ON sacco_members(company_id);

CREATE TABLE sacco_contributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  member_id UUID NOT NULL REFERENCES sacco_members(id),
  amount_kes NUMERIC(12, 2) NOT NULL,
  contribution_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_sacco_contributions_member ON sacco_contributions(member_id, contribution_date);

CREATE TABLE sacco_loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  member_id UUID NOT NULL REFERENCES sacco_members(id),
  amount_kes NUMERIC(12, 2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'disbursed', 'repaid', 'rejected')),
  disbursed_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_sacco_loans_member ON sacco_loans(member_id);