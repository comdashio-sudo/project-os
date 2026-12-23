-- Owner's approval 2026-12-23 («موافق لا مانع لدي بالسعر», relayed by the coordinator with the post it answers): eight ready solutions are sold in the store,
-- each a one-time purchase before the 15% VAT. They run entirely in the visitor's browser (client/public/tools/<slug>/): the trial is the tool itself on
-- made-up data, and a purchase recorded by the server (bank transfer confirmed on /store-admin) unlocks export, save and unlimited own data.
-- This connects them to the one trial and purchase layer (drizzle/0080) and the store's prices (0081), as 0084 did for COLLECTIONS:
--   · the four CHECKs that list the standalone tools gain the eight codes (product_trials, product_tool_purchases, store_prices.tools, store_campaigns.audience_tools);
--   · eight store price rows, unit 'once'. ON CONFLICT DO NOTHING: a price the owner already edited stays his.
-- Each CHECK is dropped and added back wider in the same transaction, so no moment exists without it; every existing row already satisfies the wider list.
-- Impact: expand-only. No table, column or existing row changes; eight rows are added.
-- Rollback (only while no row names the eight codes): DELETE the eight price rows, then put back the four CHECKs exactly as drizzle/0084 wrote them.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "product_trials" DROP CONSTRAINT IF EXISTS "product_trials_product_check";
--> statement-breakpoint
ALTER TABLE "product_trials" ADD CONSTRAINT "product_trials_product_check" CHECK ("product_code" IN ('ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS', 'PROFIT_LENS', 'MENU_PROFIT', 'SHOP_STOCK', 'INSTANT_DASHBOARD', 'REPORT_FACTORY', 'QUOTE_BUILDER', 'SMART_COMPARE', 'CASHFLOW_SIMULATOR'));
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" DROP CONSTRAINT IF EXISTS "product_tool_purchases_product_check";
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" ADD CONSTRAINT "product_tool_purchases_product_check" CHECK ("product_code" IN ('ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS', 'PROFIT_LENS', 'MENU_PROFIT', 'SHOP_STOCK', 'INSTANT_DASHBOARD', 'REPORT_FACTORY', 'QUOTE_BUILDER', 'SMART_COMPARE', 'CASHFLOW_SIMULATOR'));
--> statement-breakpoint
ALTER TABLE "store_prices" DROP CONSTRAINT IF EXISTS "store_prices_tools_check";
--> statement-breakpoint
ALTER TABLE "store_prices" ADD CONSTRAINT "store_prices_tools_check" CHECK ("tools" <@ ARRAY['ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS', 'PROFIT_LENS', 'MENU_PROFIT', 'SHOP_STOCK', 'INSTANT_DASHBOARD', 'REPORT_FACTORY', 'QUOTE_BUILDER', 'SMART_COMPARE', 'CASHFLOW_SIMULATOR']::text[]);
--> statement-breakpoint
ALTER TABLE "store_campaigns" DROP CONSTRAINT IF EXISTS "store_campaigns_audience_check";
--> statement-breakpoint
ALTER TABLE "store_campaigns" ADD CONSTRAINT "store_campaigns_audience_check" CHECK (cardinality("audience_tools") >= 1 AND "audience_tools" <@ ARRAY['ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS', 'PROFIT_LENS', 'MENU_PROFIT', 'SHOP_STOCK', 'INSTANT_DASHBOARD', 'REPORT_FACTORY', 'QUOTE_BUILDER', 'SMART_COMPARE', 'CASHFLOW_SIMULATOR']::text[]);
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order") VALUES
  ('PROFIT_LENS', 'Profit Lens: الربح الحقيقي للمتجر', 'Profit Lens: a store''s true profit', 'once', 3900, ARRAY['PROFIT_LENS'], 40),
  ('MENU_PROFIT', 'ربح المنيو: تكلفة الوجبة وتسعيرها', 'Menu Profit: dish cost and menu pricing', 'once', 5900, ARRAY['MENU_PROFIT'], 41),
  ('SHOP_STOCK', 'مخزون وأرباح المحل', 'Shop Stock & Profit', 'once', 7900, ARRAY['SHOP_STOCK'], 42),
  ('INSTANT_DASHBOARD', 'الداشبورد الفوري لملف المبيعات', 'Instant Dashboard for a sales file', 'once', 7900, ARRAY['INSTANT_DASHBOARD'], 43),
  ('REPORT_FACTORY', 'مصنع التقارير', 'Report Factory', 'once', 5900, ARRAY['REPORT_FACTORY'], 44),
  ('QUOTE_BUILDER', 'منشئ عروض الأسعار', 'Quote Builder', 'once', 4900, ARRAY['QUOTE_BUILDER'], 45),
  ('SMART_COMPARE', 'مقارنة عروض الموردين', 'Smart Compare: supplier quotes', 'once', 6900, ARRAY['SMART_COMPARE'], 46),
  ('CASHFLOW_SIMULATOR', 'محاكي التدفق النقدي', 'Cashflow Simulator', 'once', 7900, ARRAY['CASHFLOW_SIMULATOR'], 47)
ON CONFLICT ("sku") DO NOTHING;
