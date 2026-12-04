-- I4 04-12 15:45 (4 د): the completion report's first cold load timed out on a large project. Its two «recent change» joins read a cell's history by
-- unit_activity_progress_id (first start, last completion, latest change), and the page's «undo the whole batch» sizes read the history by note; no index
-- led with either column, so every row of a page scanned the project's whole history. Measured on ~244k villa × activity rows in
-- server/pmcCompletionReport.scale.database.test.ts (before/after in docs/STATE.md).
-- Impact: expand-only. Two btree indexes on pmc_unit_activity_history; no column, row or policy changes.
-- Rollback: DROP INDEX IF EXISTS "pmc_history_progress_changed_idx"; DROP INDEX IF EXISTS "pmc_history_tenant_project_note_idx";
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pmc_history_progress_changed_idx" ON "pmc_unit_activity_history" USING btree ("unit_activity_progress_id","changed_at","id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pmc_history_tenant_project_note_idx" ON "pmc_unit_activity_history" USING btree ("tenant_id","project_id","note");
