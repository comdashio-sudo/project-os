-- Q-82 batch 4 (the owner, 02-12): «حذف كل بيانات التجربة» works only in a project marked as a trial. The mark is one flag on the project, set and cleared by
-- whoever holds project.manage after typing the project's name (server/trialProject.ts, audited). Nothing is erased by the wipe: the cells and QC receipts
-- go back by new saves beside their history.
-- Impact: expand-only. One NOT NULL boolean with a constant default on an existing table (metadata-only in PostgreSQL 11+, no rewrite); every project is false.
-- Rollback (no older code reads it): ALTER TABLE "projects" DROP COLUMN "is_trial";
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "is_trial" boolean DEFAULT false NOT NULL;
