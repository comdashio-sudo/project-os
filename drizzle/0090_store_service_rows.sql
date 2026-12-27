-- Owner's order 2026-12-27 («وخلي الموضوع تحويل الان», relayed by the coordinator): the done-for-you services are paid by bank transfer now, Moyasar later.
-- A transfer is recorded on a service order, and an order names a row of store_prices with unit 'service' (store_service_orders.sku references it). Only six
-- services had a row (drizzle/0081). This adds one row for each other service the store's pages sell today, at the owner's approved price before the 15% VAT:
-- the sixteen of shared/storeServices.ts STORE_SERVICES without a row, and the two video ads (99 and 249 with VAT: 8,609 and 21,652 halalas before it).
-- ON CONFLICT DO NOTHING: a row that already exists stays as it is. No table, column, constraint or existing row changes.
-- Impact: expand-only, 18 rows added to store_prices.
-- Rollback (only while no service order names them): DELETE FROM store_prices WHERE sku IN ('SCHEDULE_CHECK', 'TENDER_PROGRAMME', 'EARNED_VALUE', 'POWER_BI_ONE_PAGE', 'EXCEL_DASHBOARD', 'REPORT_TEMPLATE', 'APPS_SCRIPT_TASK', 'APPSHEET_APP', 'DIGITAL_FORMS', 'DOCS_TO_EXCEL_100', 'DOCS_TO_EXCEL', 'DATA_CLEANUP', 'TECHNICAL_TRANSLATION', 'CLAIM_REVIEW', 'PROJECT_CASHFLOW', 'RISK_REGISTER', 'VIDEO_AD_ONE', 'VIDEO_AD_THREE').
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order") VALUES
  ('SCHEDULE_CHECK', 'مراجعة جودة الجدول الزمني (P6) قبل التقديم', 'Project schedule (P6) quality check before you submit', 'service', 41900, ARRAY[]::text[], 130),
  ('TENDER_PROGRAMME', 'برنامج زمني ومنهجية لملف مناقصة', 'Tender programme and method statement', 'service', 166900, ARRAY[]::text[], 140),
  ('EARNED_VALUE', 'تحليل القيمة المكتسبة (EVM)', 'Earned value analysis (EVM)', 'service', 83900, ARRAY[]::text[], 150),
  ('POWER_BI_ONE_PAGE', 'لوحة Power BI من صفحة واحدة', 'One-page Power BI dashboard', 'service', 55900, ARRAY[]::text[], 160),
  ('EXCEL_DASHBOARD', 'لوحة تفاعلية في Excel', 'Interactive Excel dashboard', 'service', 83900, ARRAY[]::text[], 170),
  ('REPORT_TEMPLATE', 'قالب تقرير المشروع الأسبوعي أو الشهري', 'Weekly or monthly project report template', 'service', 83900, ARRAY[]::text[], 180),
  ('APPS_SCRIPT_TASK', 'سكربت Apps Script لمهمة واحدة', 'Apps Script for one task', 'service', 41900, ARRAY[]::text[], 190),
  ('APPSHEET_APP', 'تطبيق AppSheet صغير', 'Small AppSheet app', 'service', 222900, ARRAY[]::text[], 200),
  ('DIGITAL_FORMS', 'تحويل الاستمارات الورقية إلى نماذج رقمية', 'Paper forms turned into digital forms', 'service', 55900, ARRAY[]::text[], 210),
  ('DOCS_TO_EXCEL_100', 'تحويل المستندات إلى Excel حتى 100 صف', 'Documents to Excel, up to 100 rows', 'service', 19900, ARRAY[]::text[], 220),
  ('DOCS_TO_EXCEL', 'تحويل المستندات إلى Excel حتى 500 صف', 'Documents to Excel, up to 500 rows', 'service', 55900, ARRAY[]::text[], 230),
  ('DATA_CLEANUP', 'تنظيف وتوحيد ملف بيانات', 'Data file cleaned and standardised', 'service', 55900, ARRAY[]::text[], 240),
  ('TECHNICAL_TRANSLATION', 'ترجمة مستند فني بين العربية والإنجليزية', 'Technical document translated, Arabic and English', 'service', 55900, ARRAY[]::text[], 250),
  ('CLAIM_REVIEW', 'مراجعة مستخلص مقاول', 'Contractor payment claim review', 'service', 83900, ARRAY[]::text[], 260),
  ('PROJECT_CASHFLOW', 'نموذج التدفق النقدي للمشروع', 'Project cash flow forecast', 'service', 83900, ARRAY[]::text[], 270),
  ('RISK_REGISTER', 'سجل المخاطر وخطة الاستجابة', 'Risk register and response plan', 'service', 69900, ARRAY[]::text[], 280),
  ('VIDEO_AD_ONE', 'فيديو إعلاني واحد', 'One video ad', 'service', 8609, ARRAY[]::text[], 290),
  ('VIDEO_AD_THREE', 'ثلاثة فيديوهات إعلانية لمتجر واحد', 'Three video ads for one store', 'service', 21652, ARRAY[]::text[], 300)
ON CONFLICT ("sku") DO NOTHING;
