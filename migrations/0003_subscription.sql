-- Subscription pricing (super-admin configurable) and per-company billing state

CREATE TABLE fixed_plan_pricing (
  cycle TEXT PRIMARY KEY CHECK (cycle IN ('monthly', 'quarterly', 'semi_annual', 'annual')),
  price_kes NUMERIC(12, 2) NOT NULL,
  discount_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE unit_pricing (
  unit_category TEXT PRIMARY KEY,
  price_kes NUMERIC(12, 2) NOT NULL,
  is_custom BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE company_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL UNIQUE REFERENCES companies(id),
  billing_model TEXT CHECK (billing_model IN ('fixed', 'per_unit')),
  billing_cycle TEXT CHECK (billing_cycle IN ('monthly', 'quarterly', 'semi_annual', 'annual')),
  status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'trial', 'active', 'past_due', 'cancelled')),
  trial_ends_at TIMESTAMPTZ,
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE subscription_invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,
  amount_kes NUMERIC(12, 2) NOT NULL,
  billing_model TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'auto_deducted')),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_subscription_invoices_company ON subscription_invoices(company_id, created_at DESC);