-- Owner's order 06-12 10:02: a status row imported WITHOUT an execution date showed the import's own time as if the work were done then. date_unknown marks
-- such a cell (and the history row that wrote it): screens and exports say «execution date not available»; the import time stays in changed_at and in the
-- audit trail. Expand-only: two booleans with a false default; no row, index or policy change.
-- Rollback: ALTER TABLE "pmc_unit_activity_progress" DROP COLUMN IF EXISTS "date_unknown"; ALTER TABLE "pmc_unit_activity_history" DROP COLUMN IF EXISTS "date_unknown";
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "pmc_unit_activity_progress" ADD COLUMN IF NOT EXISTS "date_unknown" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "pmc_unit_activity_history" ADD COLUMN IF NOT EXISTS "date_unknown" boolean DEFAULT false NOT NULL;
