-- Licences and payment/transaction ledger

CREATE TABLE licences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'suspended', 'revoked')),
  activated_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  issued_by TEXT NOT NULL DEFAULT 'system' CHECK (issued_by IN ('system', 'super_admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_licences_company ON licences(company_id);

CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  payment_type TEXT NOT NULL CHECK (payment_type IN ('activation', 'subscription')),
  amount_kes NUMERIC(12, 2) NOT NULL,
  provider TEXT NOT NULL DEFAULT 'paystack',
  provider_reference TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'success', 'failed')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX idx_payments_reference ON payments(provider_reference);
CREATE INDEX idx_payments_company ON payments(company_id, created_at DESC);