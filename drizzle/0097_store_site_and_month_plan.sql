-- Owner, 2026-12-31 10:41 Riyadh: «أضف السعرين», answering the services thread's question naming the store's live database and two new rows, VAT
-- included: the month plan 49 (12 TikTok posts written for one shop), and a one-page website for a shop 399 for the first 10 paid orders, then 599.
-- No existing price changes. Their pages open through the store's own lists, not here.
-- 599 = 520.87 + 78.13, 49 = 42.61 + 6.39: exact with the server's VAT rounding.
-- Impact: expand-only, 2 rows added to store_prices. No column, constraint or existing row changes.
-- Rollback (only while no service order names them): DELETE FROM store_prices WHERE sku IN ('SHOP_SITE_ONE', 'MONTH_PLAN_ONE')
--   (dashio/payments/0097-undo.sql).
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order", "launch_total_halalas", "launch_seats", "launch_only") VALUES
  ('SHOP_SITE_ONE', 'موقع من صفحة واحدة لمحلك، بالعربية والإنجليزية', 'One-page website for your business, in Arabic and English', 'service', 52087, ARRAY[]::text[], 560, 39900, 10, false),
  ('MONTH_PLAN_ONE', 'خطة شهر لتيك توك محلك، 12 منشوراً', 'A month''s TikTok plan for your shop, 12 posts', 'service', 4261, ARRAY[]::text[], 570, NULL, NULL, false)
ON CONFLICT ("sku") DO NOTHING;
