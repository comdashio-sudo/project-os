-- Q-89: the daily report fills its weather, temperature and wind from the site's coordinates (server/siteWeather.ts, MET Norway, free, no key), and totals the
-- day's equipment by class. Expand-only: two nullable coordinates on projects and one nullable class on project_equipment, checked against a closed list.
-- No row changes, no index, no policy change; column grants come from project_os_apply_conventions(), run after this file.
-- Rollback (older code reads none of them): ALTER TABLE "project_equipment" DROP CONSTRAINT IF EXISTS "project_equipment_category_check";
--   ALTER TABLE "project_equipment" DROP COLUMN IF EXISTS "category"; ALTER TABLE "projects" DROP COLUMN IF EXISTS "site_latitude"; ALTER TABLE "projects" DROP COLUMN IF EXISTS "site_longitude";
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "site_latitude" numeric(8, 5);
--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "site_longitude" numeric(8, 5);
--> statement-breakpoint
ALTER TABLE "project_equipment" ADD COLUMN IF NOT EXISTS "category" varchar(12);
--> statement-breakpoint
ALTER TABLE "project_equipment" DROP CONSTRAINT IF EXISTS "project_equipment_category_check";
--> statement-breakpoint
ALTER TABLE "project_equipment" ADD CONSTRAINT "project_equipment_category_check" CHECK ("project_equipment"."category" IS NULL OR "project_equipment"."category" IN ('heavy', 'light', 'transport', 'other'));
