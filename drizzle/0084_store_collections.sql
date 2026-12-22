-- Owner's approval 2026-12-22 (relayed by the Collections Agent's thread): the Collections Agent (server/collectionsAgent.ts, D127-COLLECT) is sold in the store at
-- 99 SAR a company a month before the 15% VAT, up to 300 debtors. This connects it to the one trial and purchase layer (drizzle/0080) and the store's prices (0081):
--   · the four CHECKs that list the standalone tools gain 'COLLECTIONS' (product_trials, product_tool_purchases, store_prices.tools, store_campaigns.audience_tools);
--   · one store price row, sku COLLECTIONS, 9900 halalas a month, opening the COLLECTIONS tool. ON CONFLICT DO NOTHING: a price the owner already edited stays his.
-- Each CHECK is dropped and added back wider in the same transaction, so no moment exists without it; every existing row already satisfies the wider list.
-- Impact: expand-only. No table, column or row changes; one row is added.
-- Rollback (only while no row names COLLECTIONS): DELETE the COLLECTIONS price row, then put back the four CHECKs exactly as drizzle/0080 and drizzle/0081 wrote them.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "product_trials" DROP CONSTRAINT IF EXISTS "product_trials_product_check";
--> statement-breakpoint
ALTER TABLE "product_trials" ADD CONSTRAINT "product_trials_product_check" CHECK ("product_code" IN ('ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS'));
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" DROP CONSTRAINT IF EXISTS "product_tool_purchases_product_check";
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" ADD CONSTRAINT "product_tool_purchases_product_check" CHECK ("product_code" IN ('ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS'));
--> statement-breakpoint
ALTER TABLE "store_prices" DROP CONSTRAINT IF EXISTS "store_prices_tools_check";
--> statement-breakpoint
ALTER TABLE "store_prices" ADD CONSTRAINT "store_prices_tools_check" CHECK ("tools" <@ ARRAY['ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS']::text[]);
--> statement-breakpoint
ALTER TABLE "store_campaigns" DROP CONSTRAINT IF EXISTS "store_campaigns_audience_check";
--> statement-breakpoint
ALTER TABLE "store_campaigns" ADD CONSTRAINT "store_campaigns_audience_check" CHECK (cardinality("audience_tools") >= 1 AND "audience_tools" <@ ARRAY['ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS']::text[]);
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order") VALUES
  ('COLLECTIONS', 'وكيل التحصيل (حتى 300 مدين)', 'The collections agent (up to 300 debtors)', 'month', 9900, ARRAY['COLLECTIONS'], 35)
ON CONFLICT ("sku") DO NOTHING;
