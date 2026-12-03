-- Q-81 (4): custom columns a company adds to its activities (a name and a type: text, number or date), and their values per activity. Shown in the export,
-- read by the next schedule import beside the template's own columns.
-- Impact: expand-only. Two new, empty tables; nothing existing changes. One label per project and entity (unique); entity and type are closed lists (CHECK).
-- Row-level security, the updated_at trigger and the column grants come from project_os_apply_conventions(), run after this file.
-- Rollback (no older code reads them): DROP TABLE "custom_field_values"; DROP TABLE "custom_fields";
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "custom_fields" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"tenant_id" varchar(36) NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"entity" varchar(16) NOT NULL,
	"label" varchar(80) NOT NULL,
	"data_type" varchar(8) NOT NULL,
	"created_by_user_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "custom_fields_entity_check" CHECK ("custom_fields"."entity" IN ('activity', 'unit')),
	CONSTRAINT "custom_fields_type_check" CHECK ("custom_fields"."data_type" IN ('text', 'number', 'date'))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "custom_field_values" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"tenant_id" varchar(36) NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"field_id" varchar(36) NOT NULL,
	"entity_id" varchar(36) NOT NULL,
	"value" varchar(2000) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "custom_fields" ADD CONSTRAINT "custom_fields_tenant_id_companies_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "custom_fields" ADD CONSTRAINT "custom_fields_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "custom_fields" ADD CONSTRAINT "custom_fields_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "custom_field_values" ADD CONSTRAINT "custom_field_values_tenant_id_companies_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "custom_field_values" ADD CONSTRAINT "custom_field_values_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "custom_field_values" ADD CONSTRAINT "custom_field_values_field_id_custom_fields_id_fk" FOREIGN KEY ("field_id") REFERENCES "public"."custom_fields"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "custom_fields_project_entity_label_unique" ON "custom_fields" USING btree ("project_id","entity","label");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "custom_fields_tenant_project_idx" ON "custom_fields" USING btree ("tenant_id","project_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "custom_field_values_field_entity_unique" ON "custom_field_values" USING btree ("field_id","entity_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "custom_field_values_tenant_project_idx" ON "custom_field_values" USING btree ("tenant_id","project_id");
