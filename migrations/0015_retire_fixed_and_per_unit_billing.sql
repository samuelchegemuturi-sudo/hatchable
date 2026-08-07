-- Per-property is now the only billing model going forward. Normalize any existing
-- companies/subscriptions off fixed/per_unit, then tighten the constraint so it can't
-- be selected again. subscription_invoices (the historical billing ledger) is left
-- alone -- past invoices keep whatever model was actually charged at the time.

UPDATE companies SET billing_model = 'per_property', billing_cycle = NULL
WHERE billing_model IN ('fixed', 'per_unit');

UPDATE company_subscriptions SET billing_model = 'per_property', billing_cycle = NULL
WHERE billing_model IN ('fixed', 'per_unit');

DO $$
DECLARE con text;
BEGIN
  SELECT conname INTO con FROM pg_constraint
  WHERE conrelid = 'companies'::regclass AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%billing_model%';
  IF con IS NOT NULL THEN EXECUTE format('ALTER TABLE companies DROP CONSTRAINT %I', con); END IF;
END $$;
ALTER TABLE companies ADD CONSTRAINT companies_billing_model_check
  CHECK (billing_model IS NULL OR billing_model = 'per_property');

DO $$
DECLARE con text;
BEGIN
  SELECT conname INTO con FROM pg_constraint
  WHERE conrelid = 'company_subscriptions'::regclass AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%billing_model%';
  IF con IS NOT NULL THEN EXECUTE format('ALTER TABLE company_subscriptions DROP CONSTRAINT %I', con); END IF;
END $$;
ALTER TABLE company_subscriptions ADD CONSTRAINT company_subscriptions_billing_model_check
  CHECK (billing_model IS NULL OR billing_model = 'per_property');