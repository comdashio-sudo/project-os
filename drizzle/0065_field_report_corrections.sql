-- Q-82 (the owner, I3 03-12 (3)): the site record (field_reports) in the entries table. A record is kept as it was entered; «edit» on a figure adds a
-- correction beside it (which field, the value before and the value after, who and when), never an overwrite. The entries table shows the latest
-- corrected value, marked, with what was entered beside it.
-- Impact: expand-only. One new, empty table, and a unique key on field_reports over (id, tenant_id, project_id) — id is already its primary key, so
-- every existing row satisfies it — which the correction's composite foreign key needs, so a correction is tied to a record of the SAME company and project.
-- The field is one of a closed list (CHECK). Row-level security, the column grants and the conventions come from project_os_apply_conventions(), run after this file.
-- Rollback (no older code reads either): DROP TABLE "field_report_corrections"; ALTER TABLE "field_reports" DROP CONSTRAINT "field_reports_id_tenant_project_unique";
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "field_reports" ADD CONSTRAINT "field_reports_id_tenant_project_unique" UNIQUE("id","tenant_id","project_id"); EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL; END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "field_report_corrections" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"tenant_id" varchar(36) NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"report_id" varchar(36) NOT NULL,
	"field" varchar(24) NOT NULL,
	"from_value" text NOT NULL,
	"to_value" text NOT NULL,
	"created_by_user_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "field_report_corrections_field_check" CHECK ("field_report_corrections"."field" IN ('workforceCount', 'shift', 'weather', 'summary'))
);
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "field_report_corrections" ADD CONSTRAINT "field_report_corrections_tenant_id_companies_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "field_report_corrections" ADD CONSTRAINT "field_report_corrections_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "field_report_corrections" ADD CONSTRAINT "field_report_corrections_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "field_report_corrections" ADD CONSTRAINT "field_report_corrections_report_fk" FOREIGN KEY ("report_id","tenant_id","project_id") REFERENCES "public"."field_reports"("id","tenant_id","project_id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "field_report_corrections_report_idx" ON "field_report_corrections" USING btree ("report_id");
