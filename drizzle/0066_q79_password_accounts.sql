-- Q-79: a manager can create a member's account with a temporary password (the production site sends no e-mail). Two columns on users:
--   must_set_password: true until the person has chosen their own password; while true a password sign-in opens no session (server/_core/auth/routes.ts).
--   auth_user_id: the Supabase Auth id of an account created that way, so the manager can issue a new temporary password to someone who never signed in.
-- Impact: expand-only. One NOT NULL column with a constant default (no table rewrite on PostgreSQL 11+) and one nullable column; no existing row changes meaning.
-- Rollback (no older code reads them): ALTER TABLE "users" DROP COLUMN "must_set_password", DROP COLUMN "auth_user_id";
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "must_set_password" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "auth_user_id" varchar(36);
