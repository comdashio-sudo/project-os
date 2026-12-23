-- Owner's decision 2026-12-23 20:37 (his «موافق» to the coordinator's question «هل نجعل تجربة التحصيل أسبوعاً؟»): the Collections agent's trial lasts one week
-- instead of 30 minutes, as Zero Data Entry's does (drizzle/0085). Every other rule stays: the week starts at the first SUCCESSFUL import by the server's clock and
-- never moves (the trigger), one trial per person per tool, preview only, export locked until a purchase the server recorded, at most 25 successful results
-- (product_trials_results_cap), nothing charged when it ends, and nothing is sent by DASHIO (the person sends each reminder from their own mail or WhatsApp).
--   · the length CHECK becomes: 30 minutes for every tool, or 7 days for ZERO_DATA_ENTRY or COLLECTIONS. Trials already written (30 minutes) still satisfy it,
--     and none is lengthened: a person who already used a 30-minute Collections trial does not get a week.
-- Numbered 0088 because 0087 is the first-paid-use record on the Moyasar test branch; scripts/migrate.mjs applies by name, so either may land first.
-- Impact: one CHECK replaced in the same transaction. No row changes, no table rewrite (Postgres validates the new CHECK against the existing rows).
-- Rollback (only while no Collections trial longer than 30 minutes exists): put back the CHECK exactly as drizzle/0085 wrote it:
--   ALTER TABLE "product_trials" DROP CONSTRAINT "product_trials_length";
--   ALTER TABLE "product_trials" ADD CONSTRAINT "product_trials_length" CHECK ("expires_at" = "first_result_at" + interval '30 minutes' OR ("product_code" = 'ZERO_DATA_ENTRY' AND "expires_at" = "first_result_at" + interval '7 days'));
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
ALTER TABLE "product_trials" DROP CONSTRAINT IF EXISTS "product_trials_length";
--> statement-breakpoint
ALTER TABLE "product_trials" ADD CONSTRAINT "product_trials_length" CHECK ("expires_at" = "first_result_at" + interval '30 minutes' OR ("product_code" IN ('ZERO_DATA_ENTRY', 'COLLECTIONS') AND "expires_at" = "first_result_at" + interval '7 days'));
