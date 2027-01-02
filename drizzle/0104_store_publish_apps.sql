-- Owner, 2027-01-02, 12:03 Riyadh («لازم اللي يطلع له انستغرام يكون مشترك بالانستغرام ودافع ... وضيف الفيسبوك كمان», «فيك تضيف حساب اليوتيوب») and 12:09 («Ok» to the prices): each app opens only for
-- who paid for it, and Facebook and YouTube join Instagram and TikTok. The owner said yes to this list for the live database («أضفها وانشر», 2027-01-02 11:15Z):
--   1. store_service_orders.apps: which apps an order pays for. Empty on every order made before this file, and an order without it opens no app.
--   2. the three publishing tables of 0103 accept facebook and youtube beside instagram and tiktok (a wider list in three checks).
--   3. store_publish_posts: five empty columns for a YouTube video: where our own storage keeps it, its fingerprint, its title, and the two answers YouTube asks for (made for
--      children, made with AI). A post is either a picture post for the three picture apps or one video for YouTube, never both.
--   4. one price row, MARKETING_ONE_D1: one app with a post every day at 599, the price approved on 2027-01-02, 02:29 and shown by the calculator, which no order could be fixed at until now.
-- Impact: expand-only. Six nullable columns, checks replaced by wider ones, one row added to store_prices. No existing row or price changes, nothing is deleted.
-- Rollback (while no row names facebook or youtube, and no order names MARKETING_ONE_D1): put the 0103 checks back, drop the six columns, delete the one price row.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "store_service_orders" ADD COLUMN IF NOT EXISTS "apps" text[];
--> statement-breakpoint
ALTER TABLE "store_service_orders" DROP CONSTRAINT IF EXISTS "store_service_orders_apps_check";
--> statement-breakpoint
ALTER TABLE "store_service_orders" ADD CONSTRAINT "store_service_orders_apps_check" CHECK ("apps" IS NULL OR (cardinality("apps") BETWEEN 1 AND 4 AND "apps" <@ ARRAY['instagram', 'tiktok', 'facebook', 'youtube']));
--> statement-breakpoint
ALTER TABLE "store_publish_links" DROP CONSTRAINT IF EXISTS "store_publish_links_platform_check";
--> statement-breakpoint
ALTER TABLE "store_publish_links" ADD CONSTRAINT "store_publish_links_platform_check" CHECK ("platform" IN ('instagram', 'tiktok', 'facebook', 'youtube'));
--> statement-breakpoint
ALTER TABLE "store_publish_targets" DROP CONSTRAINT IF EXISTS "store_publish_targets_platform_check";
--> statement-breakpoint
ALTER TABLE "store_publish_targets" ADD CONSTRAINT "store_publish_targets_platform_check" CHECK ("platform" IN ('instagram', 'tiktok', 'facebook', 'youtube'));
--> statement-breakpoint
ALTER TABLE "store_publish_posts"
	ADD COLUMN IF NOT EXISTS "video_key" varchar(300),
	ADD COLUMN IF NOT EXISTS "video_sha" char(64),
	ADD COLUMN IF NOT EXISTS "video_title" varchar(100),
	ADD COLUMN IF NOT EXISTS "video_for_kids" boolean,
	ADD COLUMN IF NOT EXISTS "video_ai" boolean;
--> statement-breakpoint
ALTER TABLE "store_publish_posts" DROP CONSTRAINT IF EXISTS "store_publish_posts_platforms_check";
--> statement-breakpoint
ALTER TABLE "store_publish_posts" ADD CONSTRAINT "store_publish_posts_platforms_check" CHECK (
	(cardinality("platforms") BETWEEN 1 AND 3 AND "platforms" <@ ARRAY['instagram', 'tiktok', 'facebook'] AND "video_sha" IS NULL)
	OR ("platforms" = ARRAY['youtube'] AND "video_sha" IS NOT NULL AND length(btrim("video_title")) >= 1 AND "video_ai" IS NOT NULL));
--> statement-breakpoint
ALTER TABLE "store_publish_posts" DROP CONSTRAINT IF EXISTS "store_publish_posts_kids_check";
--> statement-breakpoint
-- YouTube's own question: nobody answers it for the channel's owner, so an approved video carries their answer
ALTER TABLE "store_publish_posts" ADD CONSTRAINT "store_publish_posts_kids_check" CHECK ("video_sha" IS NULL OR "status" <> 'approved' OR "video_for_kids" IS NOT NULL);
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order", "launch_total_halalas", "launch_seats", "launch_only") VALUES
  ('MARKETING_ONE_D1', 'مغناطيس لتطبيق واحد: منشور كل يوم', 'Magnet for one app: one post a day', 'service', 52087, ARRAY[]::text[], 601, NULL, NULL, false)
ON CONFLICT ("sku") DO NOTHING;
