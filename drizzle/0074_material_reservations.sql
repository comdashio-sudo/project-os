-- Q-94 (owner's orders 09-12 and 10-12 01:48): materials reserved for a villa against its approved share and the stock on the shelf.
--   material_boq_links: which BOQ item a material is used under, and how much material one BOQ unit takes (factor). A villa's approved share of the
--     material is then Σ over those items of the BOQ quantity per villa of the villa's model (subcontract_activity_boq_links) × factor. A material with no
--     link (or no BOQ quantity for the villa's model) has NO approved share, and the server refuses to reserve it.
--   material_reservations: one reservation of a material in a warehouse for one villa: reserved, issued (by issues made against it) and released.
--     Its open part (reserved − issued − released) holds that stock back from every other reservation and from issues that are not made against it.
-- Concurrency: every reservation, release and issue of a warehouse takes the warehouse row FOR UPDATE first (as issues already do), so two of them on the
-- same stock run one after the other and the second sees the first.
-- Impact: expand-only. Two new, empty tables; nothing existing changes. Row-level security, the updated_at trigger and the grants come from
-- project_os_apply_conventions(), run after this file.
-- Rollback (no older code reads them): DROP TABLE "material_reservations"; DROP TABLE "material_boq_links";
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "material_boq_links" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"tenant_id" varchar(36) NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"material_id" varchar(36) NOT NULL,
	"boq_item_id" varchar(36) NOT NULL,
	"factor" numeric(18, 6) DEFAULT '1' NOT NULL,
	"updated_by_user_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "material_boq_links_factor_positive" CHECK ("material_boq_links"."factor" > 0)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "material_reservations" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"tenant_id" varchar(36) NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"warehouse_id" varchar(36) NOT NULL,
	"material_id" varchar(36) NOT NULL,
	"pmc_unit_id" varchar(36) NOT NULL,
	"reserved_quantity" numeric(18, 3) NOT NULL,
	"issued_quantity" numeric(18, 3) DEFAULT '0' NOT NULL,
	"released_quantity" numeric(18, 3) DEFAULT '0' NOT NULL,
	"status" varchar(8) DEFAULT 'open' NOT NULL,
	"note" text,
	"created_by_user_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "material_reservations_status_check" CHECK ("material_reservations"."status" IN ('open', 'closed')),
	CONSTRAINT "material_reservations_quantities_check" CHECK ("material_reservations"."reserved_quantity" > 0 AND "material_reservations"."issued_quantity" >= 0 AND "material_reservations"."released_quantity" >= 0 AND "material_reservations"."issued_quantity" + "material_reservations"."released_quantity" <= "material_reservations"."reserved_quantity")
);
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "material_boq_links" ADD CONSTRAINT "material_boq_links_tenant_id_companies_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "material_boq_links" ADD CONSTRAINT "material_boq_links_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "material_boq_links" ADD CONSTRAINT "material_boq_links_updated_by_user_id_users_id_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "material_boq_links" ADD CONSTRAINT "material_boq_links_material_fk" FOREIGN KEY ("material_id") REFERENCES "public"."material_masters"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "material_boq_links" ADD CONSTRAINT "material_boq_links_boq_fk" FOREIGN KEY ("boq_item_id") REFERENCES "public"."boq_items"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "material_reservations" ADD CONSTRAINT "material_reservations_tenant_id_companies_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "material_reservations" ADD CONSTRAINT "material_reservations_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "material_reservations" ADD CONSTRAINT "material_reservations_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "material_reservations" ADD CONSTRAINT "material_reservations_warehouse_fk" FOREIGN KEY ("warehouse_id") REFERENCES "public"."project_warehouses"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "material_reservations" ADD CONSTRAINT "material_reservations_material_fk" FOREIGN KEY ("material_id") REFERENCES "public"."material_masters"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "material_reservations" ADD CONSTRAINT "material_reservations_unit_fk" FOREIGN KEY ("pmc_unit_id") REFERENCES "public"."pmc_units"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "material_boq_links_unique" ON "material_boq_links" USING btree ("project_id","material_id","boq_item_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "material_boq_links_tenant_project_idx" ON "material_boq_links" USING btree ("tenant_id","project_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "material_reservations_tenant_project_idx" ON "material_reservations" USING btree ("tenant_id","project_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "material_reservations_stock_idx" ON "material_reservations" USING btree ("warehouse_id","material_id","status");
