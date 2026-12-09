-- Owner's order 05-12 22:57 (item 3): the platform owner removes a project from the company's project list and can restore it. Nothing of the project is
-- deleted: the row and everything under it stay; removed_at marks it out of every project list (server/scopeAccess.ts) until it is restored.
-- Impact: expand-only. Three nullable columns on projects; no row, index or policy change.
-- Rollback: ALTER TABLE "projects" DROP COLUMN IF EXISTS "removed_at", DROP COLUMN IF EXISTS "removed_by_user_id", DROP COLUMN IF EXISTS "removal_reason";
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "removed_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "removed_by_user_id" integer REFERENCES "users"("id");
--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "removal_reason" varchar(500);
