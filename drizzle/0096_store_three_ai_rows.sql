-- Owner, 2026-12-30 23:35 Riyadh: «نعم، أضف الثلاثة», answering the coordinator's question naming the store's live database and three AI services, VAT
-- included: the reply agent for a shop's customers 199 for the first 10 paid orders, then 349; a deck from the buyer's own files 344; a website fix so AI
-- quotes the shop correctly 199 for the first 10 paid orders, then 349. Their pages open through the store's own lists, not here.
-- 349 = 303.48 + 45.52, 344 = 299.13 + 44.87, 199 = 173.04 + 25.96: exact with the server's VAT rounding.
-- Impact: expand-only, 3 rows added to store_prices. No column, constraint or existing row changes.
-- Rollback (only while no service order names them): DELETE FROM store_prices WHERE sku IN ('SHOP_REPLY_AGENT', 'DECK_FROM_FILES', 'AI_READABLE_SITE')
--   (dashio/payments/0096-undo.sql).
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order", "launch_total_halalas", "launch_seats", "launch_only") VALUES
  ('SHOP_REPLY_AGENT', 'وكيل ذكاء يكتب ردود محلك بأسعارك', 'AI agent that writes your shop''s replies with your prices', 'service', 30348, ARRAY[]::text[], 530, 19900, 10, false),
  ('DECK_FROM_FILES', 'عرض PowerPoint من ملفاتك، حتى 15 شريحة', 'A PowerPoint deck from your files, up to 15 slides', 'service', 29913, ARRAY[]::text[], 540, NULL, NULL, false),
  ('AI_READABLE_SITE', 'إصلاح موقعك ليقرأه الذكاء صحيحاً، حتى 10 صفحات', 'Your website fixed so AI reads it correctly, up to 10 pages', 'service', 30348, ARRAY[]::text[], 550, 19900, 10, false)
ON CONFLICT ("sku") DO NOTHING;
