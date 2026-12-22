-- Owner 2026-12-22 («موافق ل اصلاح النقط», after the step 7 report said the weekly summary was not done): DASHIO Invest, step 7's last part. A person may
--   ask for a weekly e-mail about a kept study: how its latest follow-up reads against the plan. Off for every study until its owner switches it on.
--   invest_studies.weekly_summary: the owner's choice for this study (default false). invest_studies.last_summary_at: when the last summary was sent, so the
--   daily job sends at most one per study every seven days and a job that runs twice sends nothing twice.
-- The mail goes through the same switch and the same daily budget as the other notifications (EMAIL_NOTIFICATIONS_ENABLED and the SMTP sender,
--   server/emailGate.ts): while either is missing nothing is sent, and nothing waits to be sent later.
-- Impact: expand-only. Two new columns with a default on a table of a person's own records; nothing existing changes, no row is rewritten.
-- Rollback (no older code reads them): ALTER TABLE invest_studies DROP COLUMN last_summary_at, DROP COLUMN weekly_summary;
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "invest_studies" ADD COLUMN IF NOT EXISTS "weekly_summary" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "invest_studies" ADD COLUMN IF NOT EXISTS "last_summary_at" timestamp with time zone;
