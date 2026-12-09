-- Q-88: each activity of the live P6 schedule linked by a person to the weight items it carries (their groups are the project's sections) and the villas it
-- covers (all, some zones, some blocks, or named villas), so a schedule whose activities are not one villa each can be set planned against actual.
-- Impact: expand-only. One new, empty table; nothing existing changes. One link per project × activity; the scope is a closed list (CHECK).
-- Row-level security, the updated_at trigger and the column grants come from project_os_apply_conventions(), run after this file.
-- Rollback (no older code reads it): DROP TABLE "pmc_schedule_activity_links";
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pmc_schedule_activity_links" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"tenant_id" varchar(36) NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"activity_id" varchar(36) NOT NULL,
	"item_codes_json" text NOT NULL,
	"scope" varchar(8) DEFAULT 'all' NOT NULL,
	"scope_values_json" text DEFAULT '[]' NOT NULL,
	"suggested_score" numeric(5, 4),
	"updated_by_user_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pmc_schedule_activity_links_scope_check" CHECK ("pmc_schedule_activity_links"."scope" IN ('all', 'zones', 'blocks', 'units'))
);
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "pmc_schedule_activity_links" ADD CONSTRAINT "pmc_schedule_activity_links_tenant_id_companies_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "pmc_schedule_activity_links" ADD CONSTRAINT "pmc_schedule_activity_links_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "pmc_schedule_activity_links" ADD CONSTRAINT "pmc_schedule_activity_links_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "pmc_schedule_activity_links" ADD CONSTRAINT "pmc_activity_links_activity_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "pmc_schedule_activity_links_activity_unique" ON "pmc_schedule_activity_links" USING btree ("project_id","activity_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pmc_schedule_activity_links_tenant_project_idx" ON "pmc_schedule_activity_links" USING btree ("tenant_id","project_id");
