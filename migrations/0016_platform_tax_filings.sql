-- Tracks eTIMS sale submissions for the platform's own revenue (activation +
-- subscription fees). One row per attempt so failures/retries are visible.

CREATE TABLE platform_tax_filings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL REFERENCES payments(id),
  provider TEXT NOT NULL DEFAULT 'digitax',
  trader_invoice_number TEXT NOT NULL,
  invoice_number BIGINT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'submitted', 'failed', 'skipped_not_configured')),
  digitax_sale_id TEXT,
  etims_url TEXT,
  response JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_platform_tax_filings_payment ON platform_tax_filings(payment_id);

-- Atomic counter for invoice_number (DigiTax requires a numeric, presumably
-- sequential, invoice_number per sale).
CREATE SEQUENCE digitax_invoice_seq START 1;

INSERT INTO platform_settings (key, value)
SELECT 'digitax_item_class_code', '"81112201"'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM platform_settings WHERE key = 'digitax_item_class_code');

INSERT INTO platform_settings (key, value)
SELECT 'digitax_tax_type_code', '"B"'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM platform_settings WHERE key = 'digitax_tax_type_code');