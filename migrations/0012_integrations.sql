-- Integration Marketplace: a single configurable-integration table backing Payment
-- Gateways, Smart Meters, SMS, Email, Maps, Tax, Storage, AI, Analytics and Identity
-- Verification, so the Super Admin can enable/configure any provider from Settings
-- without a code change or redeploy. Ships with placeholder/test-mode rows for every
-- named provider in the spec; only Paystack is actually wired to real checkout code
-- today (via the PAYSTACK_SECRET_KEY project secret) -- the rest are config-only
-- scaffolding for when a real account/credentials exist.

CREATE TABLE integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category TEXT NOT NULL CHECK (category IN
    ('payment_gateway', 'smart_meter', 'sms', 'email', 'maps', 'tax', 'storage', 'ai', 'analytics', 'identity_verification', 'other')),
  provider_key TEXT NOT NULL,
  display_name TEXT NOT NULL,
  region TEXT,
  country_code TEXT,
  enabled BOOLEAN NOT NULL DEFAULT false,
  is_default BOOLEAN NOT NULL DEFAULT false,
  mode TEXT NOT NULL DEFAULT 'test' CHECK (mode IN ('test', 'live')),
  base_url TEXT,
  api_key TEXT,
  secret_key TEXT,
  client_id TEXT,
  client_secret TEXT,
  username TEXT,
  password TEXT,
  webhook_url TEXT,
  callback_url TEXT,
  auth_method TEXT,
  timeout_ms INTEGER NOT NULL DEFAULT 30000,
  retry_attempts INTEGER NOT NULL DEFAULT 3,
  logging_enabled BOOLEAN NOT NULL DEFAULT true,
  transaction_limit_kes NUMERIC(12, 2),
  processing_fee_pct NUMERIC(5, 2),
  extra JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX idx_integrations_category_provider ON integrations(category, provider_key);
CREATE INDEX idx_integrations_category ON integrations(category);

INSERT INTO integrations (category, provider_key, display_name, region, country_code, enabled, is_default, mode)
VALUES
  -- Africa
  ('payment_gateway', 'paystack', 'Paystack', 'africa', 'KE', true, true, 'live'),
  ('payment_gateway', 'mpesa', 'M-Pesa', 'africa', 'KE', false, false, 'test'),
  ('payment_gateway', 'airtel_money', 'Airtel Money', 'africa', 'KE', false, false, 'test'),
  ('payment_gateway', 'flutterwave', 'Flutterwave', 'africa', NULL, false, false, 'test'),
  ('payment_gateway', 'mtn_mobile_money', 'MTN Mobile Money', 'africa', NULL, false, false, 'test'),
  ('payment_gateway', 'orange_money', 'Orange Money', 'africa', NULL, false, false, 'test'),
  ('payment_gateway', 'moov_money', 'Moov Money', 'africa', NULL, false, false, 'test'),
  ('payment_gateway', 'tigo_pesa', 'Tigo Pesa', 'africa', 'TZ', false, false, 'test'),
  ('payment_gateway', 'vodacom_mpesa', 'Vodacom M-Pesa (Tanzania)', 'africa', 'TZ', false, false, 'test'),
  ('payment_gateway', 'ecocash', 'EcoCash', 'africa', 'ZW', false, false, 'test'),
  ('payment_gateway', 'paga', 'Paga', 'africa', 'NG', false, false, 'test'),
  ('payment_gateway', 'opay', 'OPay', 'africa', 'NG', false, false, 'test'),
  ('payment_gateway', 'chipper_cash', 'Chipper Cash', 'africa', NULL, false, false, 'test'),
  ('payment_gateway', 'cellulant', 'Cellulant', 'africa', NULL, false, false, 'test'),
  ('payment_gateway', 'interswitch', 'Interswitch', 'africa', 'NG', false, false, 'test'),
  ('payment_gateway', 'pesapal', 'Pesapal', 'africa', NULL, false, false, 'test'),
  ('payment_gateway', 'dpo_pay', 'DPO Pay', 'africa', NULL, false, false, 'test'),
  ('payment_gateway', 'yoco', 'Yoco', 'africa', 'ZA', false, false, 'test'),
  ('payment_gateway', 'ozow', 'Ozow', 'africa', 'ZA', false, false, 'test'),
  ('payment_gateway', 'snapscan', 'SnapScan', 'africa', 'ZA', false, false, 'test'),
  -- United Kingdom
  ('payment_gateway', 'stripe_uk', 'Stripe', 'uk', 'GB', false, false, 'test'),
  ('payment_gateway', 'paypal_uk', 'PayPal', 'uk', 'GB', false, false, 'test'),
  ('payment_gateway', 'gocardless', 'GoCardless', 'uk', 'GB', false, false, 'test'),
  ('payment_gateway', 'worldpay', 'Worldpay', 'uk', 'GB', false, false, 'test'),
  ('payment_gateway', 'revolut_business', 'Revolut Business', 'uk', 'GB', false, false, 'test'),
  -- United States
  ('payment_gateway', 'stripe_us', 'Stripe', 'us', 'US', false, false, 'test'),
  ('payment_gateway', 'paypal_us', 'PayPal', 'us', 'US', false, false, 'test'),
  ('payment_gateway', 'square', 'Square', 'us', 'US', false, false, 'test'),
  ('payment_gateway', 'authorize_net', 'Authorize.Net', 'us', 'US', false, false, 'test'),
  ('payment_gateway', 'ach_bank_transfer', 'ACH Bank Transfer', 'us', 'US', false, false, 'test'),
  ('payment_gateway', 'apple_pay', 'Apple Pay', 'us', 'US', false, false, 'test'),
  ('payment_gateway', 'google_pay', 'Google Pay', 'us', 'US', false, false, 'test'),
  -- International card networks
  ('payment_gateway', 'visa', 'Visa', 'international', NULL, false, false, 'test'),
  ('payment_gateway', 'mastercard', 'Mastercard', 'international', NULL, false, false, 'test'),
  ('payment_gateway', 'amex', 'American Express', 'international', NULL, false, false, 'test'),
  ('payment_gateway', 'discover', 'Discover', 'international', NULL, false, false, 'test'),
  ('payment_gateway', 'unionpay', 'UnionPay', 'international', NULL, false, false, 'test'),
  -- Smart meters
  ('smart_meter', 'smart_water_meter', 'Smart Water Meter', NULL, NULL, false, false, 'test'),
  ('smart_meter', 'smart_electricity_meter', 'Smart Electricity Meter', NULL, NULL, false, false, 'test'),
  ('smart_meter', 'smart_gas_meter', 'Smart Gas Meter', NULL, NULL, false, false, 'test'),
  ('smart_meter', 'smart_sewer_meter', 'Smart Sewer Meter', NULL, NULL, false, false, 'test'),
  ('smart_meter', 'smart_waste_collection', 'Smart Waste Collection System', NULL, NULL, false, false, 'test'),
  ('smart_meter', 'smart_internet_usage', 'Smart Internet Usage (Optional)', NULL, NULL, false, false, 'test'),
  -- One scaffold placeholder per remaining marketplace category
  ('sms', 'generic_sms_gateway', 'SMS Gateway', NULL, NULL, false, false, 'test'),
  ('email', 'generic_bulk_email', 'Bulk/Marketing Email Provider', NULL, NULL, false, false, 'test'),
  ('maps', 'google_maps', 'Google Maps', NULL, NULL, false, false, 'test'),
  ('tax', 'generic_tax_service', 'Tax Calculation Service', NULL, NULL, false, false, 'test'),
  ('storage', 'generic_cloud_storage', 'Cloud Storage', NULL, NULL, false, false, 'test'),
  ('ai', 'generic_ai_service', 'AI Service', NULL, NULL, false, false, 'test'),
  ('analytics', 'generic_analytics', 'Analytics', NULL, NULL, false, false, 'test'),
  ('identity_verification', 'generic_kyc_provider', 'Identity Verification (KYC)', NULL, NULL, false, false, 'test')
ON CONFLICT (category, provider_key) DO NOTHING;

-- Future M-Pesa PayBill support: each unit gets a stable code that becomes the PayBill
-- Account Number once enabled. All payments still route through Paystack until then.
ALTER TABLE units ADD COLUMN unit_code TEXT;
CREATE UNIQUE INDEX idx_units_unit_code ON units(unit_code) WHERE unit_code IS NOT NULL;

INSERT INTO platform_settings (key, value)
SELECT 'mpesa_paybill_enabled', 'false'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM platform_settings WHERE key = 'mpesa_paybill_enabled');

INSERT INTO platform_settings (key, value)
SELECT 'mpesa_paybill_number', '"123456"'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM platform_settings WHERE key = 'mpesa_paybill_number');