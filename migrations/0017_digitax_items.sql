-- Real DigiTax item IDs, registered directly against their API (item_type_code "3" =
-- Service, which correctly comes back as non-stock -- item_type_code "2" is a
-- physical/stock-tracked "Finished Product" and fails sale submission with
-- "not enough stock for item"). item_class_code 81160000 = "Information Technology
-- Service Delivery", the closest confirmed classification for a SaaS platform fee.

INSERT INTO platform_settings (key, value)
SELECT 'digitax_item_id_activation', '"item_01KZD1QRQSBD52BKB261P132PW"'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM platform_settings WHERE key = 'digitax_item_id_activation');

INSERT INTO platform_settings (key, value)
SELECT 'digitax_item_id_subscription', '"item_01KZD1VDP3W0TY5PWME63FS448"'::jsonb
WHERE NOT EXISTS (SELECT 1 FROM platform_settings WHERE key = 'digitax_item_id_subscription');

-- Correct the earlier placeholder classification code now that it's confirmed.
UPDATE platform_settings SET value = '"81160000"'::jsonb, updated_at = now()
WHERE key = 'digitax_item_class_code';