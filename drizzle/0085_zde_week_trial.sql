-- Owner's decision 2026-12-22 (relayed by the coordinator, his words «حوّلها لأسبوع»): the Zero Data Entry trial lasts one week instead of 30 minutes. Every
-- other rule of drizzle/0080 stays: the week starts at the first SUCCESSFUL result by the server's clock and never moves (the trigger), one trial per person
-- per tool, preview only, export locked until a purchase the server recorded, nothing charged when it ends. The other tools keep 30 minutes.
--   · the length CHECK becomes: 30 minutes for every tool, or 7 days for ZERO_DATA_ENTRY alone. Trials already written (30 minutes) still satisfy it, and none
--     is lengthened: a person who already used a 30-minute Zero Data Entry trial does not get a week.
--   · a week of preview needs a ceiling on how much it reads: results_used counts the successful results of a trial, and a CHECK keeps it at 25 at most. The
--     server adds one per successful result with a conditional UPDATE (results_used < 25), so two requests at once cannot pass the ceiling.
-- Impact: one column (NOT NULL DEFAULT 0, no table rewrite), one CHECK added, one CHECK replaced in the same transaction. No row changes.
-- Rollback (only while no Zero Data Entry trial longer than 30 minutes exists): put back product_trials_thirty_minutes as 0080 wrote it, drop
-- product_trials_length, product_trials_results_cap and the column.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "product_trials" ADD COLUMN IF NOT EXISTS "results_used" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "product_trials" DROP CONSTRAINT IF EXISTS "product_trials_results_cap";
--> statement-breakpoint
ALTER TABLE "product_trials" ADD CONSTRAINT "product_trials_results_cap" CHECK ("results_used" BETWEEN 0 AND 25);
--> statement-breakpoint
ALTER TABLE "product_trials" DROP CONSTRAINT IF EXISTS "product_trials_thirty_minutes";
--> statement-breakpoint
ALTER TABLE "product_trials" DROP CONSTRAINT IF EXISTS "product_trials_length";
--> statement-breakpoint
ALTER TABLE "product_trials" ADD CONSTRAINT "product_trials_length" CHECK ("expires_at" = "first_result_at" + interval '30 minutes' OR ("product_code" = 'ZERO_DATA_ENTRY' AND "expires_at" = "first_result_at" + interval '7 days'));
--> statement-breakpoint
-- The application role may update the new counter (UPDATE is granted per column; a new column has no grant until it is given one).
DO $$ BEGIN IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'project_os_app') THEN GRANT UPDATE ("results_used") ON "product_trials" TO project_os_app; END IF; END $$;
