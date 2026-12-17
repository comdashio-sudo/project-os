-- Productivity of labour and equipment per activity (owner's order 10-12 09:34).
--   activity_productivity_settings: for one activity code of a project, the unit its executed quantity is measured in and the target output per labour
--     hour and per equipment hour. The actual figures are never stored: the report computes them from the daily reports (work lines' actual quantity,
--     labour and equipment lines' count x hours, linked to the same activity).
-- Impact: expand-only. One new, empty table; nothing existing changes. Row-level security, the updated_at trigger and the grants come from
-- project_os_apply_conventions(), run after this file.
-- Rollback (no older code reads it): DROP TABLE "activity_productivity_settings";
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "activity_productivity_settings" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"tenant_id" varchar(36) NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"activity_code" varchar(40) NOT NULL,
	"measure_unit" varchar(8) NOT NULL,
	"labour_target" numeric(14, 4),
	"equipment_target" numeric(14, 4),
	"updated_by_user_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activity_productivity_settings_unit_check" CHECK ("activity_productivity_settings"."measure_unit" IN ('m2', 'm3', 'lm', 'piece', 'ton', 'kg')),
	CONSTRAINT "activity_productivity_settings_targets_check" CHECK (("activity_productivity_settings"."labour_target" IS NULL OR "activity_productivity_settings"."labour_target" > 0) AND ("activity_productivity_settings"."equipment_target" IS NULL OR "activity_productivity_settings"."equipment_target" > 0))
);
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "activity_productivity_settings" ADD CONSTRAINT "activity_productivity_settings_tenant_id_companies_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "activity_productivity_settings" ADD CONSTRAINT "activity_productivity_settings_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "activity_productivity_settings" ADD CONSTRAINT "activity_productivity_settings_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "activity_productivity_settings_unique" ON "activity_productivity_settings" USING btree ("project_id","activity_code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "activity_productivity_settings_tenant_project_idx" ON "activity_productivity_settings" USING btree ("tenant_id","project_id");
