-- Owner's order 2026-12-21: the consultant's «ناهض» export turned into the month's weights report, stored beside the platform's own (server/pmcNahedhWeights.ts).
--   pmc_weights_reports.source: whose statuses fill the cells — 'platform' (every row so far, and the month-end run) or 'nahedh' (the consultant's approvals);
--   source_file_name / source_file_sha256 / source_file_key: the consultant's file the report was made from (NULL for a platform report); the original is kept in Storage.
--   One report per project, month AND source: the unique index (tenant, project, month) becomes (tenant, project, month, source), so a month holds the
--   platform's report and the consultant's side by side. The old index is dropped only after the new one exists (it is a narrower form of the same rule).
-- Impact: expand-only for the data (three nullable columns, one column with a default every existing row takes, one CHECK every existing row meets). The one
--   step that is not additive is replacing the unique index: no row is changed or removed.
-- Rollback (written plan): DELETE FROM pmc_weights_reports WHERE source = 'nahedh' (after keeping their Storage objects, if wanted);
--   CREATE UNIQUE INDEX pmc_weights_reports_project_month_unique ON pmc_weights_reports (tenant_id, project_id, month);
--   DROP INDEX pmc_weights_reports_project_month_source_unique; ALTER TABLE pmc_weights_reports DROP CONSTRAINT pmc_weights_reports_source_check,
--   DROP COLUMN source_file_key, DROP COLUMN source_file_sha256, DROP COLUMN source_file_name, DROP COLUMN source. Older code never reads the new columns.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "pmc_weights_reports" ADD COLUMN IF NOT EXISTS "source" varchar(16) DEFAULT 'platform' NOT NULL;
--> statement-breakpoint
ALTER TABLE "pmc_weights_reports" ADD COLUMN IF NOT EXISTS "source_file_name" varchar(255);
--> statement-breakpoint
ALTER TABLE "pmc_weights_reports" ADD COLUMN IF NOT EXISTS "source_file_sha256" varchar(64);
--> statement-breakpoint
ALTER TABLE "pmc_weights_reports" ADD COLUMN IF NOT EXISTS "source_file_key" varchar(1024);
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "pmc_weights_reports" ADD CONSTRAINT "pmc_weights_reports_source_check" CHECK ("pmc_weights_reports"."source" IN ('platform', 'nahedh')); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "pmc_weights_reports_project_month_source_unique" ON "pmc_weights_reports" USING btree ("tenant_id","project_id","month","source");
--> statement-breakpoint
DROP INDEX IF EXISTS "pmc_weights_reports_project_month_unique";
