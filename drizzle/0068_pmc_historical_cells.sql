-- Q-17 item 10 (the owner's decision 210-5, 2026-11-13): a status file of work finished before the platform is imported as «historical». Those rows were completed
-- before any inspection could be recorded, so the company's "block" quality rule does not stop them; each such cell carries the mark, and a later save on the site
-- clears it (the cell is then the site's, under the rule). The bypass needs BOTH the mark on the row AND the import's transaction-local flag
-- (project_os.pmc_historical_import, set only by server/pmcImportService.ts inside its own transaction): no other path, a script included, completes a cell unchecked.
-- Impact: expand-only. One NOT NULL boolean with a constant default (metadata-only, no rewrite; every cell false) and the guard function replaced in place.
-- Rollback: restore the previous project_os_qc_completion_guard() body (drizzle/0000_baseline.sql before this change), then
--   ALTER TABLE "pmc_unit_activity_progress" DROP COLUMN "historical";
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "pmc_unit_activity_progress" ADD COLUMN IF NOT EXISTS "historical" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION project_os_qc_completion_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE completion_mode text;
BEGIN
  IF NEW.status = 'COMPLETE' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'COMPLETE') THEN
    -- 210-5: a historical import (the row's mark and the import's own transaction flag together)
    IF NEW.historical AND current_setting('project_os.pmc_historical_import', true) IS NOT DISTINCT FROM 'on' THEN
      RETURN NEW;
    END IF;
    SELECT qc_completion_mode::text INTO completion_mode FROM tenant_policies WHERE tenant_id = NEW.tenant_id;
    IF completion_mode = 'block' AND NOT project_os_cell_qc_accepted(NEW.unit_id, NEW.activity_definition_id) THEN
      RAISE EXCEPTION 'QC_NOT_ACCEPTED: unit % activity % has no accepted inspection', NEW.unit_id, NEW.activity_definition_id USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION project_os_qc_completion_guard() FROM PUBLIC;
