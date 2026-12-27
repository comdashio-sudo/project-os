-- Owner 2026-12-27: the daily report has no «draft» any more, and the reports already entered become SENT, none deleted («اجعلهم مرسلين لا تحذفهم»).
-- Impact: data only, no table, column or type change. In the companies the platform's owner is an active member of (no other customer's report is touched),
-- every daily report of a day before today (Riyadh) that was entered and never sent, and that holds something, becomes 'submitted', with one audit row each.
-- Today's reports stay as they are: someone may be filling them now. An empty report stays: sending one is refused everywhere.
-- No progress cell moves: a report line naming a villa's status is counted in the audit row (cellsNotMoved), and moves only through an approval on the screen.
-- With the company rule «daily reports need approval» off, a sent report counts in the weekly and monthly figures; with it on, these wait for an approver.
-- Rollback: UPDATE "site_daily_reports" SET "status" = 'draft', "submitted_at" = NULL WHERE "status" = 'submitted' AND "id" IN
--   (SELECT "entity_id" FROM "audit_logs" WHERE "action" = 'site_report.submitted' AND "metadata" LIKE '%migration 0090%');  (the audit rows stay)
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
WITH "sent" AS (
  UPDATE "site_daily_reports" "r"
  SET "status" = 'submitted', "submitted_at" = now(), "review_note" = NULL, "checked_by_user_id" = NULL, "checked_at" = NULL, "check_note" = NULL
  WHERE "r"."status" = 'draft'
    AND "r"."report_date" < (now() AT TIME ZONE 'Asia/Riyadh')::date
    AND "r"."tenant_id" IN (SELECT "m"."tenant_id" FROM "memberships" "m" JOIN "users" "u" ON "u"."id" = "m"."user_id" WHERE "u"."role" = 'admin' AND "m"."status" = 'active')
    AND (
      btrim(coalesce("r"."summary", '')) <> '' OR btrim(coalesce("r"."obstacles", '')) <> ''
      OR EXISTS (SELECT 1 FROM "site_daily_report_lines" "x" WHERE "x"."report_id" = "r"."id")
      OR EXISTS (SELECT 1 FROM "site_daily_report_labour" "x" WHERE "x"."report_id" = "r"."id")
      OR EXISTS (SELECT 1 FROM "site_daily_report_equipment" "x" WHERE "x"."report_id" = "r"."id")
      OR EXISTS (SELECT 1 FROM "site_daily_report_materials" "x" WHERE "x"."report_id" = "r"."id")
      OR EXISTS (SELECT 1 FROM "site_daily_report_hse" "x" WHERE "x"."report_id" = "r"."id")
      OR EXISTS (SELECT 1 FROM "site_daily_report_obstacles" "x" WHERE "x"."report_id" = "r"."id")
      OR EXISTS (SELECT 1 FROM "site_daily_report_tomorrow" "x" WHERE "x"."report_id" = "r"."id")
      OR EXISTS (SELECT 1 FROM "site_daily_report_photos" "x" WHERE "x"."report_id" = "r"."id")
    )
  RETURNING "r"."id", "r"."tenant_id", "r"."project_id", "r"."report_date"
)
INSERT INTO "audit_logs" ("id", "tenant_id", "actor_user_id", "action", "entity_type", "entity_id", "metadata")
SELECT gen_random_uuid()::text, "sent"."tenant_id", NULL, 'site_report.submitted', 'site_daily_report', "sent"."id",
  json_build_object('projectId', "sent"."project_id", 'reportDate', "sent"."report_date", 'source', 'migration 0090: owner''s order 2026-12-27, entered reports are sent',
    'cellsNotMoved', (SELECT count(*) FROM "site_daily_report_lines" "l" WHERE "l"."report_id" = "sent"."id" AND "l"."reported_status" IS NOT NULL))::text
FROM "sent";
