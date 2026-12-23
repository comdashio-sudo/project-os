-- Owner's approval 2026-12-23 («هل تقصد سعر الخدمة اذا سعر بيع الخدمة اوافق», answering the coordinator's question on 79 SAR, relayed with the post it answers):
-- the Deck Builder (client/public/tools/deck-builder) is sold once at 79 SAR before the 15% VAT, like the eight ready solutions of drizzle/0086.
-- It runs in the visitor's browser; the trial is the tool on its own sample, and a purchase recorded by the server unlocks the full version.
--   · the four CHECKs that list the standalone tools gain DECK_BUILDER (product_trials, product_tool_purchases, store_prices.tools, store_campaigns.audience_tools);
--   · one store price row, unit 'once', 7900 halalas. ON CONFLICT DO NOTHING: a price the owner already edited stays his.
-- Numbered 0088, not 0087: 0087_store_moyasar.sql waits on other branches and touches other CHECKs (provider, status), so either may land first.
-- Each CHECK is dropped and added back wider in the same transaction, so no moment exists without it; every existing row already satisfies the wider list.
-- Impact: expand-only. No table, column or existing row changes; one row is added.
-- Rollback (only while no row names DECK_BUILDER): DELETE the DECK_BUILDER price row, then put back the four CHECKs exactly as drizzle/0086 wrote them.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "product_trials" DROP CONSTRAINT IF EXISTS "product_trials_product_check";
--> statement-breakpoint
ALTER TABLE "product_trials" ADD CONSTRAINT "product_trials_product_check" CHECK ("product_code" IN ('ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS', 'PROFIT_LENS', 'MENU_PROFIT', 'SHOP_STOCK', 'INSTANT_DASHBOARD', 'REPORT_FACTORY', 'QUOTE_BUILDER', 'SMART_COMPARE', 'CASHFLOW_SIMULATOR', 'DECK_BUILDER'));
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" DROP CONSTRAINT IF EXISTS "product_tool_purchases_product_check";
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" ADD CONSTRAINT "product_tool_purchases_product_check" CHECK ("product_code" IN ('ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS', 'PROFIT_LENS', 'MENU_PROFIT', 'SHOP_STOCK', 'INSTANT_DASHBOARD', 'REPORT_FACTORY', 'QUOTE_BUILDER', 'SMART_COMPARE', 'CASHFLOW_SIMULATOR', 'DECK_BUILDER'));
--> statement-breakpoint
ALTER TABLE "store_prices" DROP CONSTRAINT IF EXISTS "store_prices_tools_check";
--> statement-breakpoint
ALTER TABLE "store_prices" ADD CONSTRAINT "store_prices_tools_check" CHECK ("tools" <@ ARRAY['ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS', 'PROFIT_LENS', 'MENU_PROFIT', 'SHOP_STOCK', 'INSTANT_DASHBOARD', 'REPORT_FACTORY', 'QUOTE_BUILDER', 'SMART_COMPARE', 'CASHFLOW_SIMULATOR', 'DECK_BUILDER']::text[]);
--> statement-breakpoint
ALTER TABLE "store_campaigns" DROP CONSTRAINT IF EXISTS "store_campaigns_audience_check";
--> statement-breakpoint
ALTER TABLE "store_campaigns" ADD CONSTRAINT "store_campaigns_audience_check" CHECK (cardinality("audience_tools") >= 1 AND "audience_tools" <@ ARRAY['ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS', 'PROFIT_LENS', 'MENU_PROFIT', 'SHOP_STOCK', 'INSTANT_DASHBOARD', 'REPORT_FACTORY', 'QUOTE_BUILDER', 'SMART_COMPARE', 'CASHFLOW_SIMULATOR', 'DECK_BUILDER']::text[]);
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order") VALUES
  ('DECK_BUILDER', 'منشئ العروض التقديمية', 'Deck Builder', 'once', 7900, ARRAY['DECK_BUILDER'], 48)
ON CONFLICT ("sku") DO NOTHING;
