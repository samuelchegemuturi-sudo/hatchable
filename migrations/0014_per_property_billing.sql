-- New billing model: flat KES 500 (configurable) per property registered, billed
-- monthly after the trial ends -- same activation/trial mechanics as the existing
-- fixed and per_unit models, just a simpler calculation.

DO $$
DECLARE con text;
BEGIN
  SELECT conname INTO con FROM pg_constraint
  WHERE conrelid = 'companies'::regclass AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%billing_model%';
  IF con IS NOT NULL THEN EXECUTE format('ALTER TABLE companies DROP CONSTRAINT %I', con); END IF;
END $$;
ALTER TABLE companies ADD CONSTRAINT companies_billing_model_check
  CHECK (billing_model IN ('fixed', 'per_unit', 'per_property'));

DO $$
DECLARE con text;
BEGIN
  SELECT conname INTO con FROM pg_constraint
  WHERE conrelid = 'company_subscriptions'::regclass AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%billing_model%';
  IF con IS NOT NULL THEN EXECUTE format('ALTER TABLE company_subscriptions DROP CONSTRAINT %I', con); END IF;
END $$;
ALTER TABLE company_subscriptions ADD CONSTRAINT company_subscriptions_billing_model_check
  CHECK (billing_model IN ('fixed', 'per_unit', 'per_property'));

DO $$
DECLARE con text;
BEGIN
  SELECT conname INTO con FROM pg_constraint
  WHERE conrelid = 'subscription_invoices'::regclass AND contype = 'c'
    AND pg_get_constraintdef(oid) ILIKE '%billing_model%';
  IF con IS NOT NULL THEN EXECUTE format('ALTER TABLE subscription_invoices DROP CONSTRAINT %I', con); END IF;
END $$;
-- subscription_invoices.billing_model was declared as TEXT NOT NULL with no CHECK
-- originally, so this may be a no-op; add one now for consistency going forward.
ALTER TABLE subscription_invoices ADD CONSTRAINT subscription_invoices_billing_model_check
  CHECK (billing_model IN ('fixed', 'per_unit', 'per_property'));

INSERT INTO platform_settings (key, value)
SELECT 'per_property_price_kes', '500'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM platform_settings WHERE key = 'per_property_price_kes');