-- Owner, 2026-12-30 19:44 Riyadh: «نعم، أضف الستة», answering the coordinator's question naming the store's live database and six new services, VAT included:
-- a video up to a minute 99 for the first 10 paid orders then 199; a presentation of 5 to 7 slides 49 for the first 10 then 79; a two-sided menu 99; a three-fold
-- brochure 149; three matching posts 79; a short luxury video of any object 9 for the first 20 paid orders, then closed.
--   · store_prices.launch_only: a service sold ONLY at its launch price. Once its seats are paid for, server/storeServiceOrders.ts refuses a new order
--     (PROJECT_OS_SERVICE_LAUNCH_ENDED) and the storefront says launch: null with launchOnly: true, so its page shows it closed. Its amount_halalas is the
--     launch figure's part before the VAT and is never charged after the seats.
--   · six rows at their price after any launch (or their one price), with the launch figures of drizzle/0094 where they have one.
-- Impact: expand-only. One column with a default on store_prices, 6 rows added. No existing row or amount changes.
-- Rollback (only while no service order names a new row): DELETE FROM store_prices WHERE sku IN ('VIDEO_MINUTE', 'DECK_SMALL', 'MENU_TWO_SIDES',
--   'BROCHURE_THREE_FOLD', 'POSTS_THREE', 'VIDEO_LUXURY'); ALTER TABLE store_prices DROP COLUMN launch_only (dashio/payments/0095-undo.sql).
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "store_prices" ADD COLUMN IF NOT EXISTS "launch_only" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_prices_launch_only_check') THEN
  ALTER TABLE "store_prices" ADD CONSTRAINT "store_prices_launch_only_check" CHECK (NOT "launch_only" OR "launch_total_halalas" IS NOT NULL);
END IF; END $$;
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order", "launch_total_halalas", "launch_seats", "launch_only") VALUES
  ('VIDEO_MINUTE', 'فيديو حسب طلبك حتى دقيقة', 'A video to your request, up to a minute', 'service', 17304, ARRAY[]::text[], 470, 9900, 10, false),
  ('DECK_SMALL', 'عرض تقديمي من 5 إلى 7 شرائح', 'A presentation of 5 to 7 slides', 'service', 6870, ARRAY[]::text[], 480, 4900, 10, false),
  ('MENU_TWO_SIDES', 'تصميم منيو من وجهين، حتى 30 صنفاً', 'A two-sided menu design, up to 30 dishes', 'service', 8609, ARRAY[]::text[], 490, NULL, NULL, false),
  ('BROCHURE_THREE_FOLD', 'تصميم بروشور ثلاث طيات', 'A three-fold brochure design', 'service', 12957, ARRAY[]::text[], 500, NULL, NULL, false),
  ('POSTS_THREE', 'ثلاثة منشورات بشكل واحد', 'Three posts in one look', 'service', 6870, ARRAY[]::text[], 510, NULL, NULL, false),
  ('VIDEO_LUXURY', 'فيديو قصير فخم لغرض من بيتك', 'A short, grand video of one thing at home', 'service', 783, ARRAY[]::text[], 520, 900, 20, true)
ON CONFLICT ("sku") DO NOTHING;
