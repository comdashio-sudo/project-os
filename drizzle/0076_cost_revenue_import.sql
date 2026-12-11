-- Owner's order 12-12 (cost and revenue files of the project, Al-Asalah): what a cost-and-revenue file says, kept line by line with where each figure came from.
--   cost_revenue_imports: one saved file (its name, hash, sheet), the figures the cost officer approved at the time (whole halalas), the checks that passed, the VAT rate
--     shown apart. At most ONE active import per file hash in a project (the same file saved twice is refused by the database too). A newer import marks the one before it «replaced»; undoing the newer one makes it active again. An undone import stays as history.
--   cost_revenue_lines: the lines of an import — file, sheet, row number, the original item, the matched WBS item (or none), the amount and the revenue in halalas, and one of three
--     states: imported (read from the file), matched (exactly one WBS item answers to it), approved (the cost officer approved it); the revenue of a line is approved separately (revenue_approved). Nothing here moves a cost entry, a budget or a WBS item.
-- Impact: expand-only. Two new, empty tables; nothing existing changes. Row-level security, the updated_at trigger and the grants come from project_os_apply_conventions(), run after this file.
-- Rollback (no older code reads them): DROP TABLE "cost_revenue_lines"; DROP TABLE "cost_revenue_imports";
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "cost_revenue_imports" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"tenant_id" varchar(36) NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"file_name" varchar(255) NOT NULL,
	"file_hash" varchar(64) NOT NULL,
	"sheet_name" varchar(120) NOT NULL,
	"status" varchar(8) DEFAULT 'active' NOT NULL,
	"approved_precast_halalas" bigint NOT NULL,
	"approved_non_precast_halalas" bigint NOT NULL,
	"approved_total_halalas" bigint NOT NULL,
	"vat_rate_bp" integer DEFAULT 1500 NOT NULL,
	"tolerance_halalas" integer DEFAULT 0 NOT NULL,
	"rounding_residual_halalas" bigint DEFAULT 0 NOT NULL,
	"check_json" text,
	"summary_json" text,
	"created_by_user_id" integer NOT NULL,
	"undone_by_user_id" integer,
	"undone_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cost_revenue_imports_status_check" CHECK ("cost_revenue_imports"."status" IN ('active', 'replaced', 'undone')),
	CONSTRAINT "cost_revenue_imports_figures_check" CHECK ("cost_revenue_imports"."approved_precast_halalas" >= 0 AND "cost_revenue_imports"."approved_non_precast_halalas" >= 0 AND "cost_revenue_imports"."approved_precast_halalas" + "cost_revenue_imports"."approved_non_precast_halalas" = "cost_revenue_imports"."approved_total_halalas"),
	CONSTRAINT "cost_revenue_imports_vat_check" CHECK ("cost_revenue_imports"."vat_rate_bp" BETWEEN 0 AND 10000 AND "cost_revenue_imports"."tolerance_halalas" >= 0)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "cost_revenue_lines" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"tenant_id" varchar(36) NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"import_id" varchar(36) NOT NULL,
	"row_key" varchar(220) NOT NULL,
	"kind" varchar(12) NOT NULL,
	"source_sheet" varchar(120) NOT NULL,
	"source_row" integer NOT NULL,
	"section" varchar(255),
	"original_item" varchar(255) NOT NULL,
	"unit" varchar(32),
	"quantity" numeric(18, 4),
	"amount_halalas" bigint NOT NULL,
	"revenue_halalas" bigint DEFAULT 0 NOT NULL,
	"match_status" varchar(12) NOT NULL,
	"match_by" varchar(6),
	"wbs_item_id" varchar(36),
	"change_kind" varchar(10) NOT NULL,
	"state" varchar(10) DEFAULT 'imported' NOT NULL,
	"approved_by_user_id" integer,
	"approved_at" timestamp with time zone,
	"approval_note" text,
	"revenue_approved" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cost_revenue_lines_kind_check" CHECK ("cost_revenue_lines"."kind" IN ('non_precast', 'precast')),
	CONSTRAINT "cost_revenue_lines_state_check" CHECK ("cost_revenue_lines"."state" IN ('imported', 'matched', 'approved')),
	CONSTRAINT "cost_revenue_lines_match_check" CHECK ("cost_revenue_lines"."match_status" IN ('unique', 'ambiguous', 'unmatched', 'contested', 'none')),
	CONSTRAINT "cost_revenue_lines_change_check" CHECK ("cost_revenue_lines"."change_kind" IN ('new', 'modified', 'duplicate')),
	CONSTRAINT "cost_revenue_lines_approved_check" CHECK (("cost_revenue_lines"."state" = 'approved') = ("cost_revenue_lines"."approved_by_user_id" IS NOT NULL AND "cost_revenue_lines"."approved_at" IS NOT NULL))
);
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "cost_revenue_imports" ADD CONSTRAINT "cost_revenue_imports_tenant_id_companies_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "cost_revenue_imports" ADD CONSTRAINT "cost_revenue_imports_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "cost_revenue_imports" ADD CONSTRAINT "cost_revenue_imports_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "cost_revenue_imports" ADD CONSTRAINT "cost_revenue_imports_undone_by_user_id_users_id_fk" FOREIGN KEY ("undone_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "cost_revenue_lines" ADD CONSTRAINT "cost_revenue_lines_tenant_id_companies_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "cost_revenue_lines" ADD CONSTRAINT "cost_revenue_lines_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "cost_revenue_lines" ADD CONSTRAINT "cost_revenue_lines_import_fk" FOREIGN KEY ("import_id") REFERENCES "public"."cost_revenue_imports"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "cost_revenue_lines" ADD CONSTRAINT "cost_revenue_lines_wbs_fk" FOREIGN KEY ("wbs_item_id") REFERENCES "public"."wbs_items"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "cost_revenue_lines" ADD CONSTRAINT "cost_revenue_lines_approved_by_fk" FOREIGN KEY ("approved_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cost_revenue_imports_active_hash_unique" ON "cost_revenue_imports" USING btree ("project_id","file_hash") WHERE "cost_revenue_imports"."status" = 'active';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "cost_revenue_imports_tenant_project_idx" ON "cost_revenue_imports" USING btree ("tenant_id","project_id","created_at");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "cost_revenue_lines_import_key_unique" ON "cost_revenue_lines" USING btree ("import_id","row_key");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "cost_revenue_lines_tenant_project_idx" ON "cost_revenue_lines" USING btree ("tenant_id","project_id");
