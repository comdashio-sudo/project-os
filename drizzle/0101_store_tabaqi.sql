-- Owner, 2027-01-02 03:48 Riyadh: «موافق», answering the coordinator's post that asked to open طبقي's sale at 49 SAR and add its price to the store.
-- طبقي (TABAQI) is a bought page like the instant CV (CV_NOW, 0098): the one trial and purchase layer (0080) and the store's prices (0081) learn its code.
--   * the four CHECKs that list the codes gain TABAQI (product_trials, product_tool_purchases, store_prices.tools, store_campaigns.audience_tools);
--   * one price row, unit 'once', 49 SAR with VAT, paid once, no renewal: 49 = 42.61 + 6.39, exact with the server's VAT rounding. ON CONFLICT DO NOTHING.
-- Each CHECK is dropped and added back wider in the same transaction, so no moment exists without it; every existing row already satisfies the wider list.
-- Impact: expand-only. No table, column or existing row changes; one row is added.
-- Rollback (only while no purchase, intent or campaign names TABAQI): dashio/payments/0101-undo.sql.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "product_trials" DROP CONSTRAINT IF EXISTS "product_trials_product_check";
--> statement-breakpoint
ALTER TABLE "product_trials" ADD CONSTRAINT "product_trials_product_check" CHECK ("product_code" IN ('ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS', 'PROFIT_LENS', 'MENU_PROFIT', 'SHOP_STOCK', 'INSTANT_DASHBOARD', 'REPORT_FACTORY', 'QUOTE_BUILDER', 'SMART_COMPARE', 'CASHFLOW_SIMULATOR', 'CV_NOW', 'TABAQI'));
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" DROP CONSTRAINT IF EXISTS "product_tool_purchases_product_check";
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" ADD CONSTRAINT "product_tool_purchases_product_check" CHECK ("product_code" IN ('ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS', 'PROFIT_LENS', 'MENU_PROFIT', 'SHOP_STOCK', 'INSTANT_DASHBOARD', 'REPORT_FACTORY', 'QUOTE_BUILDER', 'SMART_COMPARE', 'CASHFLOW_SIMULATOR', 'CV_NOW', 'TABAQI'));
--> statement-breakpoint
ALTER TABLE "store_prices" DROP CONSTRAINT IF EXISTS "store_prices_tools_check";
--> statement-breakpoint
ALTER TABLE "store_prices" ADD CONSTRAINT "store_prices_tools_check" CHECK ("tools" <@ ARRAY['ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS', 'PROFIT_LENS', 'MENU_PROFIT', 'SHOP_STOCK', 'INSTANT_DASHBOARD', 'REPORT_FACTORY', 'QUOTE_BUILDER', 'SMART_COMPARE', 'CASHFLOW_SIMULATOR', 'CV_NOW', 'TABAQI']::text[]);
--> statement-breakpoint
ALTER TABLE "store_campaigns" DROP CONSTRAINT IF EXISTS "store_campaigns_audience_check";
--> statement-breakpoint
ALTER TABLE "store_campaigns" ADD CONSTRAINT "store_campaigns_audience_check" CHECK (cardinality("audience_tools") >= 1 AND "audience_tools" <@ ARRAY['ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS', 'PROFIT_LENS', 'MENU_PROFIT', 'SHOP_STOCK', 'INSTANT_DASHBOARD', 'REPORT_FACTORY', 'QUOTE_BUILDER', 'SMART_COMPARE', 'CASHFLOW_SIMULATOR', 'CV_NOW', 'TABAQI']::text[]);
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order") VALUES
  ('TABAQI', 'طبقي: حساب السعرات لأكلنا', 'Tabaqi: calories for Saudi food', 'once', 4261, ARRAY['TABAQI'], 49)
ON CONFLICT ("sku") DO NOTHING;
