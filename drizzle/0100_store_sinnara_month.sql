-- Owner, 2027-01-02 02:19 Riyadh: «موافق», answering the coordinator's question «أفتح صنّارة للبيع في متجرنا بـ99 ريالاً في الشهر وأضيف سعرها؟».
-- One row added; no existing price changes. The page (/services/sinnara, opened in shared/flatOpen.ts) ships in the same release. Like every flat
-- service, the order goes through the page's form and a confirmation by mail; the row adds no pay button.
-- 99 = 86.09 + 12.91: exact with the server's VAT rounding.
-- Impact: expand-only, 1 row added to store_prices. No column, constraint or existing row changes.
-- Rollback (only while no service order names it): DELETE FROM store_prices WHERE sku = 'SINNARA_MONTH' (dashio/payments/0100-undo.sql).
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order", "launch_total_halalas", "launch_seats", "launch_only") VALUES
  ('SINNARA_MONTH', 'صنّارة، شهر واحد', 'Sinnara, one month', 'service', 8609, ARRAY[]::text[], 610, NULL, NULL, false)
ON CONFLICT ("sku") DO NOTHING;
