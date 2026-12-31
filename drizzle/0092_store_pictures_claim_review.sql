-- Owner, 2026-12-27 21:33 Riyadh, in the services thread: «اكمل وطور موافق», under its report listing two prices: product pictures at 79 SAR for one
-- product (3 pictures) and 249 for four (12), VAT included, one speed; and the contractor payment claim review at 599 before the 15% VAT (688.85 with it)
-- in place of 839. His word on the live store's database: «نعم، ضعها في المتجر» (2026-12-27 21:40 Riyadh), to the question that named it.
-- 249 is exactly 21,652 halalas before the VAT. 79 cannot be reached in whole halalas when the VAT is rounded from the net, so its row takes 6,870 (flatBefore
-- of 79) and the order takes its total from FLAT_PRICES: 68.70 + 10.30 = 79 (server/storeServiceOrders.ts). Both ids are in FLAT_PRICES in the same change.
-- The claim review moves only where it still stands at 83,900, so a price the owner set in the store's admin stays as he set it. An order keeps its own
-- net, VAT and total (store_service_orders), so no past order or invoice changes.
-- With them, the other two prices of the same answer (AI services thread, its ids): an assistant that answers a shop's customers, 1,119 before VAT
-- (1,286.85 with it) and 1,339 urgent (1,539.85) as a row of its own, and a booking app or small site of up to 3 screens, 2,229 (2,563.35), one speed.
-- Each net figure is exact in halalas; their pages stay closed until that thread opens them.
-- Impact: 5 rows added to store_prices, 1 row's amount changed. No table, column or constraint changes.
-- Rollback (only while no service order names a new row): DELETE FROM store_prices WHERE sku IN ('PRODUCT_PICTURE_ONE', 'PRODUCT_PICTURES_FOUR', 'SHOP_ASSISTANT', 'SHOP_ASSISTANT_URGENT', 'BOOKING_APP');
--   UPDATE store_prices SET amount_halalas = 83900, updated_at = now() WHERE sku = 'CLAIM_REVIEW' AND amount_halalas = 59900.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order") VALUES
  ('PRODUCT_PICTURE_ONE', 'صور منتج واحد للمتجر والإعلان', 'Pictures of one product for your store and ads', 'service', 6870, ARRAY[]::text[], 310),
  ('PRODUCT_PICTURES_FOUR', 'صور أربعة منتجات للمتجر والإعلان', 'Pictures of four products for your store and ads', 'service', 21652, ARRAY[]::text[], 320),
  ('SHOP_ASSISTANT', 'مساعد يجيب عملاء متجرك', 'Assistant that answers your shop''s customers', 'service', 111900, ARRAY[]::text[], 330),
  ('SHOP_ASSISTANT_URGENT', 'مساعد يجيب عملاء متجرك، مستعجل', 'Assistant that answers your shop''s customers, urgent', 'service', 133900, ARRAY[]::text[], 340),
  ('BOOKING_APP', 'تطبيق حجز أو موقع صغير، حتى 3 شاشات', 'Booking app or small website, up to 3 screens', 'service', 222900, ARRAY[]::text[], 350)
ON CONFLICT ("sku") DO NOTHING;
--> statement-breakpoint
UPDATE "store_prices" SET "amount_halalas" = 59900, "updated_at" = now() WHERE "sku" = 'CLAIM_REVIEW' AND "amount_halalas" = 83900;
