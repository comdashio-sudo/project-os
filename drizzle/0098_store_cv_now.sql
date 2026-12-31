-- Owner, 2026-12-31: the instant designed CV, paid by card and downloaded at once (client/public/cv-now, server/cvNow.ts). Price in his own word «٢٩», VAT included,
-- one payment: 29 = 25.22 + 3.78, exact with the server's VAT rounding. The free CV page and the written-for-you CV keep their rows and prices.
-- Connects it to the one trial and purchase layer (drizzle/0080) and the store's prices (0081), as 0086 did for the ready solutions:
--   * the four CHECKs that list the codes gain CV_NOW (product_trials, product_tool_purchases, store_prices.tools, store_campaigns.audience_tools);
--   * one price row, unit 'once'. ON CONFLICT DO NOTHING: a price the owner already edited stays his.
-- Each CHECK is dropped and added back wider in the same transaction, so no moment exists without it; every existing row already satisfies the wider list.
-- Impact: expand-only. No table, column or existing row changes; one row is added. The sale stays held in the code (SALE_HELD) until the owner opens it.
-- Rollback (only while no purchase, intent or campaign names CV_NOW): dashio/payments/0098-undo.sql.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "product_trials" DROP CONSTRAINT IF EXISTS "product_trials_product_check";
--> statement-breakpoint
ALTER TABLE "product_trials" ADD CONSTRAINT "product_trials_product_check" CHECK ("product_code" IN ('ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS', 'PROFIT_LENS', 'MENU_PROFIT', 'SHOP_STOCK', 'INSTANT_DASHBOARD', 'REPORT_FACTORY', 'QUOTE_BUILDER', 'SMART_COMPARE', 'CASHFLOW_SIMULATOR', 'CV_NOW'));
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" DROP CONSTRAINT IF EXISTS "product_tool_purchases_product_check";
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" ADD CONSTRAINT "product_tool_purchases_product_check" CHECK ("product_code" IN ('ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS', 'PROFIT_LENS', 'MENU_PROFIT', 'SHOP_STOCK', 'INSTANT_DASHBOARD', 'REPORT_FACTORY', 'QUOTE_BUILDER', 'SMART_COMPARE', 'CASHFLOW_SIMULATOR', 'CV_NOW'));
--> statement-breakpoint
ALTER TABLE "store_prices" DROP CONSTRAINT IF EXISTS "store_prices_tools_check";
--> statement-breakpoint
ALTER TABLE "store_prices" ADD CONSTRAINT "store_prices_tools_check" CHECK ("tools" <@ ARRAY['ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS', 'PROFIT_LENS', 'MENU_PROFIT', 'SHOP_STOCK', 'INSTANT_DASHBOARD', 'REPORT_FACTORY', 'QUOTE_BUILDER', 'SMART_COMPARE', 'CASHFLOW_SIMULATOR', 'CV_NOW']::text[]);
--> statement-breakpoint
ALTER TABLE "store_campaigns" DROP CONSTRAINT IF EXISTS "store_campaigns_audience_check";
--> statement-breakpoint
ALTER TABLE "store_campaigns" ADD CONSTRAINT "store_campaigns_audience_check" CHECK (cardinality("audience_tools") >= 1 AND "audience_tools" <@ ARRAY['ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST', 'COLLECTIONS', 'PROFIT_LENS', 'MENU_PROFIT', 'SHOP_STOCK', 'INSTANT_DASHBOARD', 'REPORT_FACTORY', 'QUOTE_BUILDER', 'SMART_COMPARE', 'CASHFLOW_SIMULATOR', 'CV_NOW']::text[]);
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order") VALUES
  ('CV_NOW', 'سيرة ذاتية مصممة تنزّلها فوراً، بالعربية والإنجليزية', 'A designed CV you download at once, in Arabic and English', 'once', 2522, ARRAY['CV_NOW'], 48)
ON CONFLICT ("sku") DO NOTHING;
