-- Owner, 2027-01-02 04:25 Riyadh: «موافق», answering the coordinator's prices: مغناطيس for Instagram and TikTok together, 499 a month for 3 posts a week on each
-- (in place of 598) and 999 a month for one post a day on each (in place of 1,198), each app with its own posts. Two rows added; no existing price changes.
-- The page sells both in its calculator (shared/postsPlan.ts TOGETHER) and the order goes by its form and a confirmation by mail, as for every service:
-- these rows let the owner confirm such an order at the approved total. They add no pay button and no choice of their own (shared/storeServices.ts calculator).
-- 499 = 433.91 + 65.09, exact with the server's VAT rounding; 999 = 868.70 + 130.30 by the approved total (as 449 in 0099: the order takes the page's total).
-- Impact: expand-only, 2 rows added to store_prices. No column, constraint or existing row changes.
-- Rollback (only while no service order names them): DELETE FROM store_prices WHERE sku IN ('MARKETING_BOTH_W3', 'MARKETING_BOTH_D1') (dashio/payments/0102-undo.sql).
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order", "launch_total_halalas", "launch_seats", "launch_only") VALUES
  ('MARKETING_BOTH_W3', 'مغناطيس لإنستغرام وتيك توك معاً: 3 منشورات أسبوعياً لكل منهما', 'Magnet for Instagram and TikTok together: 3 posts a week on each', 'service', 43391, ARRAY[]::text[], 602, NULL, NULL, false),
  ('MARKETING_BOTH_D1', 'مغناطيس لإنستغرام وتيك توك معاً: منشور يومياً لكل منهما', 'Magnet for Instagram and TikTok together: one post a day on each', 'service', 86870, ARRAY[]::text[], 604, NULL, NULL, false)
ON CONFLICT ("sku") DO NOTHING;
