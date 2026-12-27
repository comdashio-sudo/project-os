-- Optional add-on to drizzle/0090, only with the owner's yes to product pictures (asked 2026-12-27, with the 18 rows of 0090): 79 SAR for one product's
-- pictures and 249 for four products, VAT included, no urgent speed. 249 is exactly 21,652 halalas before the 15% VAT. 79 cannot be reached exactly in whole
-- halalas when the VAT is rounded from the net, so the row takes 6,870 (flatBefore of 79) and the order takes its total from FLAT_PRICES: 68.70 + 10.30 = 79 (server/storeServiceOrders.ts). The two ids must be in FLAT_PRICES before this ships.
-- ON CONFLICT DO NOTHING: a row that already exists stays as it is. No table, column, constraint or existing row changes.
-- Impact: expand-only, 2 rows added to store_prices.
-- Rollback (only while no service order names them): DELETE FROM store_prices WHERE sku IN ('PRODUCT_PICTURE_ONE', 'PRODUCT_PICTURES_FOUR').
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order") VALUES
  ('PRODUCT_PICTURE_ONE', 'صور منتج واحد للمتجر والإعلان', 'Pictures of one product for your store and ads', 'service', 6870, ARRAY[]::text[], 310),
  ('PRODUCT_PICTURES_FOUR', 'صور أربعة منتجات للمتجر والإعلان', 'Pictures of four products for your store and ads', 'service', 21652, ARRAY[]::text[], 320)
ON CONFLICT ("sku") DO NOTHING;
