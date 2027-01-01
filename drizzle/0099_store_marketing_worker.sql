-- Owner, 2027-01-01 23:35 Riyadh: «موافق», answering the coordinator's question naming the store's live database and the «موظف تسويق» prices 299, 449
-- and 899 SAR with VAT. Three rows added; no existing price changes. The page (/services on the services thread's branch) ships in the same release.
-- 299 = 260.00 + 39.00, 899 = 781.74 + 117.26: exact with the server's VAT rounding. 449 = 390.43 + 58.57 is 448.99 by that rounding; the page's code
-- (shared/storeServices.ts FLAT_PRICES) keeps the order at exactly 449, which is why the rows go live with that code, never before it.
-- Impact: expand-only, 3 rows added to store_prices. No column, constraint or existing row changes.
-- Rollback (only while no service order names them): DELETE FROM store_prices WHERE sku IN ('MARKETING_BASIC', 'MARKETING_GROWTH', 'MARKETING_FULL')
--   (dashio/payments/0099-undo.sql).
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order", "launch_total_halalas", "launch_seats", "launch_only") VALUES
  ('MARKETING_BASIC', 'موظف تسويق لمتجرك، أساسي: 12 منشوراً وخطة النشر', 'AI marketing worker, Basic: 12 posts and the posting plan', 'service', 26000, ARRAY[]::text[], 580, NULL, NULL, false),
  ('MARKETING_GROWTH', 'موظف تسويق لمتجرك، نمو: ومعه المنافسون ورسالة عرض', 'AI marketing worker, Growth: competitors and an offer message too', 'service', 39043, ARRAY[]::text[], 590, NULL, NULL, false),
  ('MARKETING_FULL', 'موظف تسويق لمتجرك، كامل: ومعه موقع من صفحة واحدة', 'AI marketing worker, Full: a one-page website too', 'service', 78174, ARRAY[]::text[], 600, NULL, NULL, false)
ON CONFLICT ("sku") DO NOTHING;
