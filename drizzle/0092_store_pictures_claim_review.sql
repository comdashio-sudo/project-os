-- Owner, 2026-12-27 21:33 Riyadh, in the services thread: «اكمل وطور موافق», under its report listing two prices: product pictures at 79 SAR for one
-- product (3 pictures) and 249 for four (12), VAT included, one speed; and the contractor payment claim review at 599 before the 15% VAT (688.85 with it)
-- in place of 839. His word on the live store's database: «نعم، ضعها في المتجر» (2026-12-27 21:40 Riyadh), to the question that named it.
-- 249 is exactly 21,652 halalas before the VAT. 79 cannot be reached in whole halalas when the VAT is rounded from the net, so its row takes 6,870 (flatBefore
-- of 79) and the order takes its total from FLAT_PRICES: 68.70 + 10.30 = 79 (server/storeServiceOrders.ts). Both ids are in FLAT_PRICES in the same change.
-- The claim review moves only where it still stands at 83,900, so a price the owner set in the store's admin stays as he set it. An order keeps its own
-- net, VAT and total (store_service_orders), so no past order or invoice changes.
-- Impact: 2 rows added to store_prices, 1 row's amount changed. No table, column or constraint changes.
-- Rollback (only while no service order names the pictures): DELETE FROM store_prices WHERE sku IN ('PRODUCT_PICTURE_ONE', 'PRODUCT_PICTURES_FOUR');
--   UPDATE store_prices SET amount_halalas = 83900, updated_at = now() WHERE sku = 'CLAIM_REVIEW' AND amount_halalas = 59900.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order") VALUES
  ('PRODUCT_PICTURE_ONE', 'صور منتج واحد للمتجر والإعلان', 'Pictures of one product for your store and ads', 'service', 6870, ARRAY[]::text[], 310),
  ('PRODUCT_PICTURES_FOUR', 'صور أربعة منتجات للمتجر والإعلان', 'Pictures of four products for your store and ads', 'service', 21652, ARRAY[]::text[], 320)
ON CONFLICT ("sku") DO NOTHING;
--> statement-breakpoint
UPDATE "store_prices" SET "amount_halalas" = 59900, "updated_at" = now() WHERE "sku" = 'CLAIM_REVIEW' AND "amount_halalas" = 83900;
