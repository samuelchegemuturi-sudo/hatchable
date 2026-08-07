-- Airbnb Management Module: widen company_type, per-property Airbnb toggle,
-- bookings, dynamic pricing rules, housekeeping, guest messaging, revenue-share ledger.

DO $$
DECLARE con text;
BEGIN
  SELECT conname INTO con FROM pg_constraint
  WHERE conrelid = 'companies'::regclass AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%company_type%';
  IF con IS NOT NULL THEN
    EXECUTE format('ALTER TABLE companies DROP CONSTRAINT %I', con);
  END IF;
END $$;
ALTER TABLE companies ADD CONSTRAINT companies_company_type_check
  CHECK (company_type IN ('individual_landlord', 'agency', 'airbnb_host'));

-- Landlords/agencies enable Airbnb per property without a separate account.
ALTER TABLE properties ADD COLUMN airbnb_enabled BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE airbnb_bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  unit_id UUID NOT NULL REFERENCES units(id),
  guest_name TEXT NOT NULL,
  guest_phone TEXT,
  guest_email TEXT,
  check_in DATE NOT NULL,
  check_out DATE NOT NULL,
  nightly_rate_kes NUMERIC(12, 2) NOT NULL,
  total_amount_kes NUMERIC(12, 2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'checked_in', 'checked_out', 'cancelled')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (check_out > check_in)
);
CREATE INDEX idx_airbnb_bookings_unit ON airbnb_bookings(unit_id, check_in);
CREATE INDEX idx_airbnb_bookings_company ON airbnb_bookings(company_id, check_in);

-- Dynamic pricing: date-range rate overrides per unit (seasonal/weekend pricing etc).
CREATE TABLE airbnb_rate_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  unit_id UUID NOT NULL REFERENCES units(id),
  label TEXT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  nightly_rate_kes NUMERIC(12, 2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);
CREATE INDEX idx_airbnb_rate_rules_unit ON airbnb_rate_rules(unit_id, start_date);

CREATE TABLE housekeeping_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  unit_id UUID NOT NULL REFERENCES units(id),
  booking_id UUID REFERENCES airbnb_bookings(id),
  task TEXT NOT NULL DEFAULT 'Turnover clean',
  scheduled_for DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'done')),
  assigned_to UUID REFERENCES app_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_housekeeping_company ON housekeeping_tasks(company_id, scheduled_for);

CREATE TABLE guest_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES airbnb_bookings(id),
  sender TEXT NOT NULL CHECK (sender IN ('host', 'guest')),
  author_app_user_id UUID REFERENCES app_users(id),
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_guest_messages_booking ON guest_messages(booking_id, created_at);

-- Revenue-share ledger: 10% (configurable) platform fee on Airbnb revenue, computed
-- monthly. Like the existing subscription auto-disbursement, this books the deduction
-- as a ledger entry; wiring an actual payout is a separate provider integration.
CREATE TABLE airbnb_disbursements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  period_month DATE NOT NULL,
  gross_revenue_kes NUMERIC(12, 2) NOT NULL DEFAULT 0,
  platform_fee_pct NUMERIC(5, 2) NOT NULL,
  platform_fee_kes NUMERIC(12, 2) NOT NULL DEFAULT 0,
  net_disbursed_kes NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'computed' CHECK (status IN ('computed', 'disbursed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_airbnb_disbursements_period ON airbnb_disbursements(company_id, period_month);

INSERT INTO platform_settings (key, value)
SELECT 'airbnb_platform_fee_pct', '10'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM platform_settings WHERE key = 'airbnb_platform_fee_pct');

INSERT INTO roles (company_id, name, is_system, permissions)
SELECT NULL, 'Airbnb Host', true, '{"all": true}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'Airbnb Host' AND is_system = true);