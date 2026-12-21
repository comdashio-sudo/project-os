-- Owner's order 2026-12-20 («تقرير أوزان بنود المشروع»): the project's weighted progress matrix, exported monthly at month end.
--   pmc_activity_definitions.sort_order: the item's place in the weights table as it was imported (the file's row order), so the report lists the items in the
--     owner's order. NULL for every item written before this migration (they are listed after the ordered ones, by code); nothing is back-filled.
--   pmc_weights_reports: one stored workbook per project and month (month «YYYY-MM», the day it reports, the Storage key, SHA-256 and size, the counts and the
--     project's progress that day). The unique (tenant, project, month) index makes the month-end run idempotent.
-- Impact: expand-only. One nullable column and one new, empty table; nothing existing changes. Row-level security, the grants and the column rules come from
-- project_os_apply_conventions(), run after this file.
-- Rollback (no older code reads them): DROP TABLE "pmc_weights_reports"; ALTER TABLE "pmc_activity_definitions" DROP COLUMN "sort_order";
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "pmc_activity_definitions" ADD COLUMN IF NOT EXISTS "sort_order" integer;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pmc_weights_reports" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"tenant_id" varchar(36) NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"month" varchar(7) NOT NULL,
	"as_of" date NOT NULL,
	"file_key" varchar(1024) NOT NULL,
	"file_name" varchar(255) NOT NULL,
	"sha256" varchar(64) NOT NULL,
	"size" integer NOT NULL,
	"units" integer NOT NULL,
	"items" integer NOT NULL,
	"progress_percent" numeric(7, 4) NOT NULL,
	"created_by_user_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pmc_weights_reports_month_check" CHECK ("pmc_weights_reports"."month" ~ '^[0-9]{4}-(0[1-9]|1[0-2])$' AND "pmc_weights_reports"."size" >= 0 AND "pmc_weights_reports"."units" >= 0 AND "pmc_weights_reports"."items" >= 0)
);
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "pmc_weights_reports" ADD CONSTRAINT "pmc_weights_reports_tenant_id_companies_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "pmc_weights_reports" ADD CONSTRAINT "pmc_weights_reports_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "pmc_weights_reports" ADD CONSTRAINT "pmc_weights_reports_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "pmc_weights_reports_project_month_unique" ON "pmc_weights_reports" USING btree ("tenant_id","project_id","month");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pmc_weights_reports_tenant_project_idx" ON "pmc_weights_reports" USING btree ("tenant_id","project_id","month");
