-- Q-80 (2): a manager widens or narrows one member's permissions on ONE project, on top of the member's role. One row per (member, project, permission):
--   effect 'grant'  adds a permission on that project (never one the manager does not hold there; server/memberPermissionOverrides.ts),
--   effect 'revoke' takes one away on that project even when a company-wide or project role carries it; the server refuses it, not only the screen.
-- Impact: expand-only. One new, empty table; nothing existing changes meaning. Row-level security, the updated_at trigger and the column grants come from
-- project_os_apply_conventions(), run after this file.
-- Rollback (no older code reads it): DROP TABLE "membership_permission_overrides";
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "membership_permission_overrides" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"tenant_id" varchar(36) NOT NULL,
	"membership_id" varchar(36) NOT NULL,
	"project_id" varchar(36) NOT NULL,
	"permission_code" varchar(100) NOT NULL,
	"effect" varchar(8) NOT NULL,
	"created_by_user_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "membership_permission_overrides_effect_check" CHECK ("membership_permission_overrides"."effect" IN ('grant', 'revoke'))
);
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "membership_permission_overrides" ADD CONSTRAINT "membership_permission_overrides_tenant_id_companies_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."companies"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "membership_permission_overrides" ADD CONSTRAINT "membership_permission_overrides_membership_id_memberships_id_fk" FOREIGN KEY ("membership_id") REFERENCES "public"."memberships"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "membership_permission_overrides" ADD CONSTRAINT "membership_permission_overrides_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
DO $$ BEGIN ALTER TABLE "membership_permission_overrides" ADD CONSTRAINT "membership_permission_overrides_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "membership_permission_overrides_member_project_code_uq" ON "membership_permission_overrides" USING btree ("membership_id","project_id","permission_code");
