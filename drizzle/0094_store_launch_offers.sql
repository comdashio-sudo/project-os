-- Owner, 2026-12-30 16:29 Riyadh: «نعم اضف العروض», answering «اكتب «نعم، أضف العروض»، فتُضاف أسعار العروض الخمسة الجاهزة إلى قاعدة بيانات المتجر بعد نجاح
-- اختباراتها». Five launch offers of his Dec 28 nine (dashio/strategy/launch-offers-2026-12-28.md), each a price with the VAT for the first paid orders, then
-- the service's own price again, by itself. His conditions (Dec 28): the earlier price is kept and can be restored; the counter counts orders really paid, and
-- a refunded one frees its place; an order already fixed keeps its own amounts; price, order and invoice agree.
--   · store_prices.launch_total_halalas / launch_seats: the launch total WITH the VAT (the figure he approved) and how many paid orders it is for. The row's own
--     amount_halalas is not touched, so the price after the launch is the one already there, and ending a launch is setting the two columns back to NULL.
--   · store_service_orders.launch: true on an order the owner fixed at a launch price. Seats left = launch_seats − orders of that service with launch and
--     status 'paid' (a refunded one no longer counts; a cancelled one was never paid). server/storeServiceOrders.ts prices a new order from this.
--   · three new service rows at their price after the launch, with their launch figures: invoices to Excel up to 30 lines (49 ×50, then 99), what a sales
--     file says (199 ×10, then 419 + VAT = 481.85), a contractor's invoice up to 30 items (149 ×10, then 299); and launch figures on two existing rows: one
--     video ad (79 ×10, then 99 as now) and three pictures of one product (39 ×50, then 79 as now).
--   Not here, held until tried and his further word: the ad on a ready design, the two ready Excel files, the one-task automation.
--   · and the company profile's row (owner, 2026-12-28 22:26 Riyadh: «اوافق على بيع الملف التعريفي بالسعر المقترح حدث الجدول», answering a question that
--     named the live price list): PowerPoint, up to 15 slides, 344 with the VAT = flatBefore(344) 299.13 + 44.87 (FLAT_PRICES COMPANY_PROFILE). No launch price.
--     Its page opens through FLAT_OPEN, not here.
--   · and the CV in one language (owner, 2026-12-30 17:02 «موافق» to adding the CV's price to the live store, 17:03 «خليها ٤٩ ليش لاول ١٠ بل اجعلها بهذا سعر
--     فقط»; it passed the blind round and the résumé-parser test): one fixed price, 49 with the VAT = 42.61 + 6.39 exactly. No launch price. The CV in two
--     languages and LinkedIn get no row.
--   · and the three monthly shop packages (owner, 2026-12-30 17:18 «نعم، أضف الباقات», to a question naming the live store and 319, 799, 1,179; their
--     designs passed quality): a month of content, VAT included, paid once a month by a new order, no automatic renewal (scope:
--     services-ai/ad-service/month-package/PACKAGES.md). 277.39 + 41.61 = 319, 694.78 + 104.22 = 799, 1,025.22 + 153.78 = 1,179, exactly. No launch price.
-- Impact: expand-only. Two nullable columns and one CHECK on store_prices, one column with a default and one partial index on store_service_orders, 8 rows
-- added, 2 rows given a launch price. No amount changes, no row is deleted.
-- Rollback (only while no service order names a new row): dashio/payments/0094-undo.sql in the project folder: UPDATE store_prices SET launch_total_halalas = NULL,
--   launch_seats = NULL; DELETE FROM store_prices WHERE sku IN ('INVOICES_TO_EXCEL_30', 'SALES_FILE_ANALYSIS', 'CLAIM_REVIEW_SMALL',
--   'COMPANY_PROFILE', 'CV_ONE_LANGUAGE', 'MONTHLY_VIDEOS_START', 'MONTHLY_VIDEOS_GROWTH', 'MONTHLY_VIDEOS_PRO'); drop the index, the CHECK
--   and the three columns.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "store_prices" ADD COLUMN IF NOT EXISTS "launch_total_halalas" integer;
--> statement-breakpoint
ALTER TABLE "store_prices" ADD COLUMN IF NOT EXISTS "launch_seats" integer;
--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_prices_launch_check') THEN
  ALTER TABLE "store_prices" ADD CONSTRAINT "store_prices_launch_check" CHECK (("launch_total_halalas" IS NULL) = ("launch_seats" IS NULL)
    AND ("launch_total_halalas" IS NULL OR ("launch_total_halalas" >= 115 AND "launch_total_halalas" <= 100000000 AND "launch_seats" BETWEEN 1 AND 100000)));
END IF; END $$;
--> statement-breakpoint
ALTER TABLE "store_service_orders" ADD COLUMN IF NOT EXISTS "launch" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "store_service_orders_launch_paid_idx" ON "store_service_orders" ("sku") WHERE "launch" AND "status" = 'paid';
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order", "launch_total_halalas", "launch_seats") VALUES
  ('INVOICES_TO_EXCEL_30', 'فواتيرك في جدول واحد مرتب، حتى 30 سطراً', 'Your invoices in one tidy table, up to 30 lines', 'service', 8609, ARRAY[]::text[], 380, 4900, 50),
  ('SALES_FILE_ANALYSIS', 'ماذا تقول مبيعاتك؟ الجواب في صفحة', 'What your sales say, in one page', 'service', 41900, ARRAY[]::text[], 410, 19900, 10),
  ('CLAIM_REVIEW_SMALL', 'تدقيق فاتورة المقاول قبل الدفع: حتى 30 بنداً', 'A contractor''s invoice checked before you pay, up to 30 items', 'service', 26000, ARRAY[]::text[], 420, 14900, 10)
ON CONFLICT ("sku") DO NOTHING;
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order") VALUES
  ('COMPANY_PROFILE', 'ملف تعريفي لشركة، حتى 15 شريحة', 'Company profile, up to 15 slides', 'service', 29913, ARRAY[]::text[], 360),
  ('CV_ONE_LANGUAGE', 'سيرة ذاتية بلغة واحدة', 'CV in one language', 'service', 4261, ARRAY[]::text[], 430),
  ('MONTHLY_VIDEOS_START', 'محتوى شهر لمحلك: 4 فيديوهات', 'A month of content for your shop: 4 videos', 'service', 27739, ARRAY[]::text[], 440),
  ('MONTHLY_VIDEOS_GROWTH', 'محتوى شهر لمحلك: 8 فيديوهات و8 تصاميم', 'A month of content for your shop: 8 videos and 8 designs', 'service', 69478, ARRAY[]::text[], 450),
  ('MONTHLY_VIDEOS_PRO', 'محتوى شهر لمحلك: 12 فيديو و12 تصميماً وخطة الشهر', 'A month of content for your shop: 12 videos, 12 designs and the month''s plan', 'service', 102522, ARRAY[]::text[], 460)
ON CONFLICT ("sku") DO NOTHING;
--> statement-breakpoint
UPDATE "store_prices" SET "launch_total_halalas" = 7900, "launch_seats" = 10, "updated_at" = now() WHERE "sku" = 'VIDEO_AD_ONE' AND "launch_total_halalas" IS NULL;
--> statement-breakpoint
UPDATE "store_prices" SET "launch_total_halalas" = 3900, "launch_seats" = 50, "updated_at" = now() WHERE "sku" = 'PRODUCT_PICTURE_ONE' AND "launch_total_halalas" IS NULL;
