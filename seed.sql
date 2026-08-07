-- Runs once on first deploy: default super admin, system roles, starter pricing.

-- Default Super Admin. Passwordless auth means there's no password to set here —
-- the account activates the first time this email signs in through /login (email code).
-- hatchable_user_id is linked automatically by api/me.js on that first sign-in.
INSERT INTO app_users (email, full_name, platform_role, status)
SELECT 'admin@neonforgecreation.co.ke', 'Platform Super Admin', 'super_admin', 'active'
WHERE NOT EXISTS (SELECT 1 FROM app_users WHERE lower(email) = 'admin@neonforgecreation.co.ke');

-- System company roles (global templates, company_id NULL, usable by every company)
INSERT INTO roles (company_id, name, is_system, permissions)
SELECT NULL, 'Landlord', true, '{"all": true}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'Landlord' AND is_system = true);

INSERT INTO roles (company_id, name, is_system, permissions)
SELECT NULL, 'Agency Administrator', true, '{"all": true}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'Agency Administrator' AND is_system = true);

INSERT INTO roles (company_id, name, is_system, permissions)
SELECT NULL, 'Property Manager', true, '{"properties": true, "units": true, "tenants": true, "maintenance": true}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'Property Manager' AND is_system = true);

INSERT INTO roles (company_id, name, is_system, permissions)
SELECT NULL, 'Accountant', true, '{"financials": true, "subscription": true, "rent_payments": true}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'Accountant' AND is_system = true);

INSERT INTO roles (company_id, name, is_system, permissions)
SELECT NULL, 'Receptionist', true, '{"tenants": true, "leases": "read", "maintenance": "read"}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'Receptionist' AND is_system = true);

INSERT INTO roles (company_id, name, is_system, permissions)
SELECT NULL, 'Caretaker', true, '{"maintenance": true, "units": "read"}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'Caretaker' AND is_system = true);

INSERT INTO roles (company_id, name, is_system, permissions)
SELECT NULL, 'Maintenance Technician', true, '{"maintenance": true}'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'Maintenance Technician' AND is_system = true);

-- Fixed subscription plan pricing (matches spec example figures)
INSERT INTO fixed_plan_pricing (cycle, price_kes, discount_pct)
SELECT 'monthly', 2500, 0
WHERE NOT EXISTS (SELECT 1 FROM fixed_plan_pricing WHERE cycle = 'monthly');

INSERT INTO fixed_plan_pricing (cycle, price_kes, discount_pct)
SELECT 'quarterly', 6750, 10
WHERE NOT EXISTS (SELECT 1 FROM fixed_plan_pricing WHERE cycle = 'quarterly');

INSERT INTO fixed_plan_pricing (cycle, price_kes, discount_pct)
SELECT 'semi_annual', 11250, 25
WHERE NOT EXISTS (SELECT 1 FROM fixed_plan_pricing WHERE cycle = 'semi_annual');

INSERT INTO fixed_plan_pricing (cycle, price_kes, discount_pct)
SELECT 'annual', 15000, 50
WHERE NOT EXISTS (SELECT 1 FROM fixed_plan_pricing WHERE cycle = 'annual');

-- Per-unit subscription pricing
INSERT INTO unit_pricing (unit_category, price_kes, is_custom)
SELECT 'single_room', 50, false
WHERE NOT EXISTS (SELECT 1 FROM unit_pricing WHERE unit_category = 'single_room');

INSERT INTO unit_pricing (unit_category, price_kes, is_custom)
SELECT 'bedsitter_studio', 50, false
WHERE NOT EXISTS (SELECT 1 FROM unit_pricing WHERE unit_category = 'bedsitter_studio');

INSERT INTO unit_pricing (unit_category, price_kes, is_custom)
SELECT 'one_bedroom', 100, false
WHERE NOT EXISTS (SELECT 1 FROM unit_pricing WHERE unit_category = 'one_bedroom');

INSERT INTO unit_pricing (unit_category, price_kes, is_custom)
SELECT 'two_bedroom', 150, false
WHERE NOT EXISTS (SELECT 1 FROM unit_pricing WHERE unit_category = 'two_bedroom');

INSERT INTO unit_pricing (unit_category, price_kes, is_custom)
SELECT 'three_bedroom', 200, false
WHERE NOT EXISTS (SELECT 1 FROM unit_pricing WHERE unit_category = 'three_bedroom');

INSERT INTO unit_pricing (unit_category, price_kes, is_custom)
SELECT 'four_bedroom', 250, false
WHERE NOT EXISTS (SELECT 1 FROM unit_pricing WHERE unit_category = 'four_bedroom');

INSERT INTO unit_pricing (unit_category, price_kes, is_custom)
SELECT 'commercial', 300, true
WHERE NOT EXISTS (SELECT 1 FROM unit_pricing WHERE unit_category = 'commercial');

INSERT INTO unit_pricing (unit_category, price_kes, is_custom)
SELECT 'custom', 100, true
WHERE NOT EXISTS (SELECT 1 FROM unit_pricing WHERE unit_category = 'custom');

-- Platform-wide settings
INSERT INTO platform_settings (key, value)
SELECT 'activation_fee_kes', '20'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM platform_settings WHERE key = 'activation_fee_kes');

INSERT INTO platform_settings (key, value)
SELECT 'extra_bedroom_increment_kes', '50'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM platform_settings WHERE key = 'extra_bedroom_increment_kes');

INSERT INTO platform_settings (key, value)
SELECT 'subscription_trial_days', '30'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM platform_settings WHERE key = 'subscription_trial_days');