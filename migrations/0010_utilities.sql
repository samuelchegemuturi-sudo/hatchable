-- Utility billing: manual charges now, smart-meter-sourced charges later (same table,
-- source column distinguishes them). Reminder cadence and rent due day drive the
-- 5-day-before-due-date reminder job.

ALTER TABLE leases ADD COLUMN rent_due_day SMALLINT NOT NULL DEFAULT 1 CHECK (rent_due_day BETWEEN 1 AND 28);

CREATE TABLE utility_charges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES companies(id),
  lease_id UUID NOT NULL REFERENCES leases(id),
  utility_type TEXT NOT NULL CHECK (utility_type IN ('water', 'electricity', 'gas', 'sewer', 'waste', 'internet', 'other')),
  amount_kes NUMERIC(12, 2) NOT NULL,
  period_month DATE NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'smart_meter')),
  added_by UUID REFERENCES app_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_utility_charges_lease ON utility_charges(lease_id, period_month);
CREATE INDEX idx_utility_charges_company ON utility_charges(company_id, period_month);

-- Generic outbound-notification record. Email actually sends (via the platform email
-- SDK already used for licence mail); sms/whatsapp rows are logged as
-- 'skipped_not_configured' until an SMS/WhatsApp provider is wired in Integrations.
CREATE TABLE notification_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID REFERENCES companies(id),
  lease_id UUID REFERENCES leases(id),
  channel TEXT NOT NULL CHECK (channel IN ('email', 'sms', 'whatsapp', 'in_app')),
  purpose TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'failed', 'skipped_not_configured')),
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_notification_log_lease ON notification_log(lease_id, created_at DESC);

INSERT INTO platform_settings (key, value)
SELECT 'utility_reminder_days_before_due', '5'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM platform_settings WHERE key = 'utility_reminder_days_before_due');