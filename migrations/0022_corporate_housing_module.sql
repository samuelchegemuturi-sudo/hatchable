-- Corporate Housing module: rather than a parallel leasing system, tag existing
-- leases as sponsored by a corporate client and reuse leases/rent_payments/units for
-- the underlying occupancy -- "Employees Housed" and "Monthly Corporate Invoice" are
-- just corporate-tagged leases, computed live, not a separate ledger to keep in sync.

CREATE TABLE corporate_clients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  client_name TEXT NOT NULL,
  contact_name TEXT,
  contact_email TEXT,
  contact_phone TEXT,
  billing_arrangement TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_corporate_clients_company ON corporate_clients(company_id);

ALTER TABLE leases ADD COLUMN corporate_client_id UUID REFERENCES corporate_clients(id);
CREATE INDEX idx_leases_corporate_client ON leases(corporate_client_id) WHERE corporate_client_id IS NOT NULL;