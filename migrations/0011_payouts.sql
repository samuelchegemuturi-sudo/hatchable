-- Disbursement accounts: since the platform collects all tenant payments, landlords/
-- agencies/Airbnb hosts get paid out to accounts they configure here.

CREATE TABLE payout_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  method TEXT NOT NULL CHECK (method IN ('bank_account', 'mobile_money', 'digital_wallet')),
  label TEXT,
  account_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  currency TEXT NOT NULL DEFAULT 'KES',
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_payout_accounts_company ON payout_accounts(company_id);
-- At most one primary account per company.
CREATE UNIQUE INDEX idx_payout_accounts_one_primary ON payout_accounts(company_id) WHERE is_primary;