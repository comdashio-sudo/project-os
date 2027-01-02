import { sql } from "drizzle-orm";
import { getDb } from "./database";
import { logWarn } from "./logger";

// The code and the database are one system, but they do not always arrive together: the application deploys from the repository, while the schema is applied by the owner's
// Bootstrap / "Supabase setup" run. When a release needs a column the database does not have yet, an INSERT or SELECT naming it fails (42703 / 42P01) and, if nothing expects that,
// every sign-in is a server error (2026-10-26). So: what this release needs is listed here, the answer is cached for half a minute, the code that depends on it asks first,
// and /api/readyz says what is missing so a post-deploy check can raise it as a warning.
export const REQUIRED_SCHEMA = [
  { migration: "0010_wo20_session_idle", kind: "column", table: "auth_sessions", column: "last_seen_at" },
  { migration: "0011_wo20_two_step_verification", kind: "column", table: "auth_sessions", column: "mfa_verified_at" },
  { migration: "0011_wo20_two_step_verification", kind: "table", table: "user_mfa" },
  { migration: "0013_wo20_smart_import", kind: "table", table: "import_source_profiles" },
  { migration: "0013_wo20_smart_import", kind: "table", table: "data_import_sources" },
  { migration: "0013_wo20_smart_import", kind: "table", table: "smart_reading_usage" },
  { migration: "0014_wo20_unit_external_code", kind: "column", table: "pmc_units", column: "external_code" },
  { migration: "0015_wo16_user_language", kind: "table", table: "user_language_preferences" },
  // 0016 narrows the "same file twice" rule to confirmed imports (the index's WHERE clause names the three confirmed statuses)
  { migration: "0016_wo20_import_duplicate_confirmed_only", kind: "unique-index-confirmed-only", table: "data_imports", column: "data_imports_tenant_file_hash_unique" },
  { migration: "0017_wo20_p6_schedule", kind: "table", table: "schedule_calendars" },
  { migration: "0017_wo20_p6_schedule", kind: "table", table: "activity_relationships" },
  { migration: "0017_wo20_p6_schedule", kind: "table", table: "activity_code_types" },
  { migration: "0017_wo20_p6_schedule", kind: "table", table: "activity_code_values" },
  { migration: "0017_wo20_p6_schedule", kind: "table", table: "activity_code_assignments" },
  { migration: "0017_wo20_p6_schedule", kind: "table", table: "activity_resource_assignments" },
  { migration: "0017_wo20_p6_schedule", kind: "column", table: "activities", column: "external_id" },
  { migration: "0018_wo20_import_format_xls", kind: "enum-value", table: "data_imports_source_format", column: "xls" },
  { migration: "0019_wo22_site_consultant", kind: "table", table: "pmc_site_activities" },
  { migration: "0019_wo22_site_consultant", kind: "table", table: "pmc_site_cells" },
  { migration: "0019_wo22_site_consultant", kind: "table", table: "pmc_consultant_columns" },
  { migration: "0019_wo22_site_consultant", kind: "table", table: "pmc_consultant_cells" },
  { migration: "0019_wo22_site_consultant", kind: "table", table: "pmc_cell_notes" },
  { migration: "0019_wo22_site_consultant", kind: "table", table: "pmc_plan_months" },
  { migration: "0019_wo22_site_consultant", kind: "column", table: "pmc_units", column: "villa_label" },
  { migration: "0019_wo22_site_consultant", kind: "column", table: "pmc_activity_definitions", column: "wir_code" },
  { migration: "0019_wo22_site_consultant", kind: "column", table: "site_daily_reports", column: "contractor_id" },
  { migration: "0020_wo23_project_profile", kind: "table", table: "project_profiles" },
  { migration: "0020_wo23_project_profile", kind: "table", table: "project_companies" },
  { migration: "0021_wo23_report_approvers", kind: "table", table: "project_report_approvers" },
  { migration: "0022_reports_reference_lists", kind: "table", table: "project_labour_roles" },
  { migration: "0022_reports_reference_lists", kind: "table", table: "project_equipment" },
  { migration: "0022_reports_reference_lists", kind: "column", table: "pmc_site_activities", column: "measure_unit" },
  { migration: "0023_d81_company_require_two_step", kind: "column", table: "companies", column: "require_two_step" },
  { migration: "0023_d81_company_require_two_step", kind: "column", table: "user_mfa", column: "required_by_self" },
  { migration: "0024_d79_database_file_storage", kind: "table", table: "stored_files" },
  { migration: "0025_daily_report_core", kind: "table", table: "site_daily_report_labour" },
  { migration: "0025_daily_report_core", kind: "table", table: "site_daily_report_equipment" },
  { migration: "0025_daily_report_core", kind: "table", table: "project_report_counters" },
  { migration: "0025_daily_report_core", kind: "column", table: "site_daily_reports", column: "report_number" },
  { migration: "0026_daily_report_sections", kind: "table", table: "site_daily_report_materials" },
  { migration: "0026_daily_report_sections", kind: "table", table: "site_daily_report_hse" },
  { migration: "0026_daily_report_sections", kind: "table", table: "site_daily_report_obstacles" },
  { migration: "0026_daily_report_sections", kind: "table", table: "site_daily_report_tomorrow" },
  { migration: "0027_daily_report_approval", kind: "column", table: "site_daily_reports", column: "checked_at" },
  { migration: "0027_daily_report_approval", kind: "column", table: "site_daily_report_photos", column: "pmc_unit_id" },
  { migration: "0028_master_plan_drawing_calibration", kind: "column", table: "master_plan_drawings", column: "calibration" },
  { migration: "0029_project_planned_labour", kind: "table", table: "project_planned_labour" },
  { migration: "0030_invitation_email", kind: "column", table: "email_outbox", column: "recipient_email" },
  { migration: "0031_company_logo", kind: "column", table: "companies", column: "logo_key" },
  { migration: "0032_qc_receipts", kind: "table", table: "pmc_qc_receipts" },
  { migration: "0032_qc_receipts", kind: "table", table: "pmc_qc_receipt_events" },
  { migration: "0033_stall_settings", kind: "table", table: "project_stall_settings" },
  { migration: "0034_weekly_reports", kind: "table", table: "weekly_reports" },
  { migration: "0034_weekly_reports", kind: "table", table: "weekly_report_photos" },
  { migration: "0035_stocktakes", kind: "table", table: "stocktakes" },
  { migration: "0035_stocktakes", kind: "table", table: "stocktake_lines" },
  { migration: "0037_schedule_snapshots", kind: "table", table: "schedule_snapshots" },
  { migration: "0037_schedule_snapshots", kind: "table", table: "schedule_snapshot_activities" },
  { migration: "0036_qc_receipt_batch_id", kind: "column", table: "pmc_qc_receipt_events", column: "batch_id" },
  // G-209: a trigger is present when the table carries it by that name
  { migration: "0038_p6_same_project_guards", kind: "trigger", table: "activity_code_assignments", column: "activity_code_assignments_same_project" },
  { migration: "0038_p6_same_project_guards", kind: "trigger", table: "activity_resource_assignments", column: "activity_resource_assignments_same_project" },
  { migration: "0038_p6_same_project_guards", kind: "trigger", table: "activity_code_values", column: "activity_code_values_same_project" },
  { migration: "0038_p6_same_project_guards", kind: "trigger", table: "activities", column: "activities_calendar_same_project" },
  { migration: "0039_project_meetings", kind: "table", table: "project_meetings" },
  { migration: "0039_project_meetings", kind: "table", table: "project_meeting_attendees" },
  { migration: "0039_project_meetings", kind: "table", table: "project_meeting_items" },
  { migration: "0039_project_meetings", kind: "column", table: "actions", column: "meeting_id" },
  { migration: "0039_project_meetings", kind: "trigger", table: "project_meetings", column: "project_meetings_issue_only" },
  { migration: "0039_project_meetings", kind: "trigger", table: "project_meeting_items", column: "project_meeting_items_append_only" },
  { migration: "0042_pmc_english_names", kind: "column", table: "pmc_activity_groups", column: "name_en" },
  { migration: "0042_pmc_english_names", kind: "column", table: "pmc_activity_stages", column: "name_en" },
  { migration: "0042_pmc_english_names", kind: "column", table: "pmc_activity_definitions", column: "name_en" },
  { migration: "0039_project_meetings", kind: "trigger", table: "project_meeting_attendees", column: "project_meeting_attendees_append_only" },
  { migration: "0040_work_confirmations", kind: "table", table: "subcontract_work_confirmations" },
  { migration: "0040_work_confirmations", kind: "table", table: "subcontract_work_confirmation_lines" },
  { migration: "0041_material_request_warehouse", kind: "column", table: "procurement_requisitions", column: "warehouse_id" },
  { migration: "0041_material_request_warehouse", kind: "column", table: "procurement_requisitions", column: "subcontract_id" },
  { migration: "0043_risk_register", kind: "column", table: "risks", column: "next_review_at" },
  { migration: "0043_risk_register", kind: "column", table: "risks", column: "closed_at" },
  { migration: "0043_risk_register", kind: "column", table: "risks", column: "closure_reason" },
  { migration: "0043_risk_register", kind: "column", table: "risks", column: "issue_id" },
  { migration: "0044_safety_register", kind: "table", table: "safety_incidents" },
  { migration: "0044_safety_register", kind: "table", table: "work_permits" },
  { migration: "0045_employee_reports_to", kind: "column", table: "employees", column: "reports_to_employee_id" },
  // 0046 adds a catalogue row only (Q-53): ready when the permission exists; the code that checks it would otherwise refuse every profitability read
  { migration: "0046_profit_read_permission", kind: "permission", table: "permissions", column: "project.profit.read" },
  { migration: "0047_strategy_assumptions", kind: "table", table: "strategy_assumptions" },
  { migration: "0047_strategy_assumptions", kind: "table", table: "strategy_assumption_changes" },
  { migration: "0048_strategy_market", kind: "column", table: "strategy_assumptions", column: "evidence" },
  { migration: "0049_strategy_competitors_swot", kind: "table", table: "strategy_competitors" },
  { migration: "0049_strategy_competitors_swot", kind: "table", table: "strategy_swot_items" },
  { migration: "0050_strategy_opportunities", kind: "table", table: "strategy_opportunities" },
  { migration: "0051_strategy_goals_variances", kind: "table", table: "strategy_goals" },
  { migration: "0051_strategy_goals_variances", kind: "table", table: "strategy_initiatives" },
  { migration: "0051_strategy_goals_variances", kind: "table", table: "strategy_variances" },
  { migration: "0052_subcontract_activity_boq_links", kind: "table", table: "subcontract_activity_boq_links" },
  { migration: "0053_site_reports_many_per_day", kind: "column", table: "site_daily_reports", column: "label" },
  { migration: "0054_strategy_changes_erasure", kind: "trigger", table: "strategy_assumption_changes", column: "strategy_assumption_changes_delete_on_erasure" },
  { migration: "0055_pmc_schedule_stage_links", kind: "table", table: "pmc_schedule_stage_links" },
  { migration: "0056_master_plan_links_pmc_units", kind: "column", table: "master_plan_drawing_links", column: "pmc_unit_id" },
  { migration: "0057_import_duplicate_per_kind", kind: "unique-index-per-kind", table: "data_imports", column: "data_imports_tenant_file_hash_unique" },
  { migration: "0058_pmc_unit_phase_package", kind: "column", table: "pmc_units", column: "phase" },
  { migration: "0059_daily_report_approval_policy", kind: "column", table: "tenant_policies", column: "daily_report_approval" },
  { migration: "0060_daily_report_corrections", kind: "table", table: "site_daily_report_corrections" },
  { migration: "0061_pmc_scope_engineers", kind: "table", table: "pmc_scope_engineers" },
  { migration: "0062_budget_line_activity_no", kind: "column", table: "budget_lines", column: "activity_no" },
  { migration: "0063_project_trial_flag", kind: "column", table: "projects", column: "is_trial" },
  { migration: "0064_membership_permission_overrides", kind: "table", table: "membership_permission_overrides" },
  { migration: "0065_field_report_corrections", kind: "table", table: "field_report_corrections" },
  { migration: "0066_q79_password_accounts", kind: "column", table: "users", column: "must_set_password" },
  { migration: "0067_custom_fields", kind: "table", table: "custom_fields" },
  { migration: "0067_custom_fields", kind: "table", table: "custom_field_values" },
  { migration: "0068_pmc_historical_cells", kind: "column", table: "pmc_unit_activity_progress", column: "historical" },
  // I4: without it the completion report still answers, slowly; listed so a database behind this release says so in /api/readyz
  { migration: "0069_pmc_history_progress_index", kind: "index", table: "pmc_unit_activity_history", column: "pmc_history_progress_changed_idx" },
  { migration: "0069_pmc_history_progress_index", kind: "index", table: "pmc_unit_activity_history", column: "pmc_history_tenant_project_note_idx" },
  { migration: "0070_project_removal", kind: "column", table: "projects", column: "removed_at" },
  { migration: "0070_project_removal", kind: "column", table: "projects", column: "removed_by_user_id" },
  { migration: "0070_project_removal", kind: "column", table: "projects", column: "removal_reason" },
  { migration: "0071_pmc_date_unknown", kind: "column", table: "pmc_unit_activity_progress", column: "date_unknown" },
  { migration: "0071_pmc_date_unknown", kind: "column", table: "pmc_unit_activity_history", column: "date_unknown" },
  { migration: "0072_pmc_schedule_activity_links", kind: "table", table: "pmc_schedule_activity_links" },
  { migration: "0073_daily_report_site_weather", kind: "column", table: "projects", column: "site_latitude" },
  { migration: "0073_daily_report_site_weather", kind: "column", table: "projects", column: "site_longitude" },
  { migration: "0073_daily_report_site_weather", kind: "column", table: "project_equipment", column: "category" },
  { migration: "0074_material_reservations", kind: "table", table: "material_boq_links" },
  { migration: "0074_material_reservations", kind: "table", table: "material_reservations" },
  { migration: "0075_activity_productivity", kind: "table", table: "activity_productivity_settings" },
  { migration: "0076_cost_revenue_import", kind: "table", table: "cost_revenue_imports" },
  { migration: "0076_cost_revenue_import", kind: "table", table: "cost_revenue_lines" },
  { migration: "0077_user_profile_details", kind: "table", table: "user_profile_details" },
  { migration: "0078_monthly_weights_report", kind: "table", table: "pmc_weights_reports" },
  { migration: "0078_monthly_weights_report", kind: "column", table: "pmc_activity_definitions", column: "sort_order" },
  { migration: "0079_weights_report_source", kind: "column", table: "pmc_weights_reports", column: "source" },
  { migration: "0079_weights_report_source", kind: "index", table: "pmc_weights_reports", column: "pmc_weights_reports_project_month_source_unique" },
  { migration: "0080_store_trials", kind: "table", table: "product_trial_identities" },
  { migration: "0080_store_trials", kind: "table", table: "product_trial_accounts" },
  { migration: "0080_store_trials", kind: "table", table: "product_trials" },
  { migration: "0080_store_trials", kind: "table", table: "product_tool_purchases" },
  { migration: "0081_store_prices_offers", kind: "table", table: "store_prices" },
  { migration: "0081_store_prices_offers", kind: "table", table: "store_offers" },
  { migration: "0081_store_prices_offers", kind: "table", table: "store_offer_redemptions" },
  { migration: "0081_store_prices_offers", kind: "table", table: "store_admin_log" },
  { migration: "0081_store_prices_offers", kind: "table", table: "store_marketing_consents" },
  { migration: "0081_store_prices_offers", kind: "table", table: "store_campaigns" },
  { migration: "0081_store_prices_offers", kind: "table", table: "store_campaign_recipients" },
  { migration: "0081_store_prices_offers", kind: "column", table: "product_tool_purchases", column: "amount_halalas" },
  { migration: "0082_invest_studies", kind: "table", table: "invest_studies" },
  { migration: "0082_invest_studies", kind: "table", table: "invest_study_checks" },
  { migration: "0083_invest_weekly_summary", kind: "column", table: "invest_studies", column: "weekly_summary" },
  { migration: "0083_invest_weekly_summary", kind: "column", table: "invest_studies", column: "last_summary_at" },
  { migration: "0084_store_collections", kind: "check-allows", table: "product_trials", column: "product_trials_product_check", value: "COLLECTIONS" },
  { migration: "0085_zde_week_trial", kind: "column", table: "product_trials", column: "results_used" },
  { migration: "0086_store_ready_solutions", kind: "check-allows", table: "product_trials", column: "product_trials_product_check", value: "CASHFLOW_SIMULATOR" },
  { migration: "0087_collections_week_trial", kind: "check-allows", table: "product_trials", column: "product_trials_length", value: "COLLECTIONS" },
  { migration: "0088_store_access_codes", kind: "table", table: "store_access_codes" },
  { migration: "0088_store_access_codes", kind: "table", table: "store_access_grants" },
  { migration: "0088_store_access_codes", kind: "check-allows", table: "store_admin_log", column: "store_admin_log_entity_check", value: "access_code" },
  { migration: "0089_store_moyasar", kind: "table", table: "store_payment_intents" },
  { migration: "0089_store_moyasar", kind: "check-allows", table: "product_tool_purchases", column: "product_tool_purchases_provider_check", value: "moyasar" },
  { migration: "0089_store_moyasar", kind: "column", table: "product_tool_purchases", column: "first_used_at" },
  { migration: "0089_store_moyasar", kind: "table", table: "store_invoices" },
  { migration: "0089_store_moyasar", kind: "table", table: "store_service_orders" },
  { migration: "0089_store_moyasar", kind: "table", table: "store_transfer_account" },
  { migration: "0089_store_moyasar", kind: "column", table: "store_payment_intents", column: "service_order_id" },
  { migration: "0089_store_moyasar", kind: "check-allows", table: "store_admin_log", column: "store_admin_log_entity_check", value: "service_order" },
  // 0090 changes rows only (past entered daily reports become sent); the code runs the same before and after it, so only its table is asked for
  { migration: "0090_daily_reports_sent", kind: "table", table: "site_daily_reports" },
  // 0091 adds rows, not structure: ready when the last of its eighteen service prices is there
  { migration: "0091_store_service_rows", kind: "price-row", table: "store_prices", column: "VIDEO_AD_THREE" },
  // 0092 adds five prices and moves one: ready when the last of them is there
  { migration: "0092_store_pictures_claim_review", kind: "price-row", table: "store_prices", column: "BOOKING_APP" },
  { migration: "0093_store_cv_ratings", kind: "table", table: "store_cv_ratings" },
  // 0094 adds the launch columns and eight service rows: ready when the last rows and the order column are there
  { migration: "0094_store_launch_offers", kind: "price-row", table: "store_prices", column: "CLAIM_REVIEW_SMALL" },
  { migration: "0094_store_launch_offers", kind: "price-row", table: "store_prices", column: "COMPANY_PROFILE" },
  { migration: "0094_store_launch_offers", kind: "price-row", table: "store_prices", column: "CV_ONE_LANGUAGE" },
  { migration: "0094_store_launch_offers", kind: "price-row", table: "store_prices", column: "MONTHLY_VIDEOS_PRO" },
  // 0095 adds launch_only and six service rows: ready when the column and the last row are there
  { migration: "0095_store_six_more_rows", kind: "column", table: "store_prices", column: "launch_only" },
  { migration: "0095_store_six_more_rows", kind: "price-row", table: "store_prices", column: "VIDEO_LUXURY" },
  // 0096 adds three service rows: ready when the last is there
  { migration: "0096_store_three_ai_rows", kind: "price-row", table: "store_prices", column: "AI_READABLE_SITE" },
  // 0097 adds the shop website and the month plan rows: ready when the last is there
  { migration: "0097_store_site_and_month_plan", kind: "price-row", table: "store_prices", column: "MONTH_PLAN_ONE" },
  // 0098 lets the trial and purchase layer hold the instant designed CV and adds its price: ready when its row is there
  { migration: "0098_store_cv_now", kind: "price-row", table: "store_prices", column: "CV_NOW" },
  // 0099 adds the three rows of the AI marketing worker: ready when the last is there
  { migration: "0099_store_marketing_worker", kind: "price-row", table: "store_prices", column: "MARKETING_FULL" },
  // 0100 adds صنّارة's monthly price
  { migration: "0100_store_sinnara_month", kind: "price-row", table: "store_prices", column: "SINNARA_MONTH" },
  // 0101 adds طبقي's code and its one price
  { migration: "0101_store_tabaqi", kind: "price-row", table: "store_prices", column: "TABAQI" },
  // 0102 adds مغناطيس for the two apps together
  { migration: "0102_store_magnet_two_apps", kind: "price-row", table: "store_prices", column: "MARKETING_BOTH_W3" },
  { migration: "0102_store_magnet_two_apps", kind: "price-row", table: "store_prices", column: "MARKETING_BOTH_D1" },
  // 0103 adds the three tables of the marketing worker's publishing: ready when the last is there
  { migration: "0103_store_publishing", kind: "table", table: "store_publish_targets" },
  // 0104 adds the apps an order pays for, and a video on a post
  { migration: "0104_store_publish_apps", kind: "column", table: "store_service_orders", column: "apps" },
  { migration: "0104_store_publish_apps", kind: "column", table: "store_publish_posts", column: "video_ai" },
  { migration: "0104_store_publish_apps", kind: "price-row", table: "store_prices", column: "MARKETING_ONE_D1" },
  { migration: "0094_store_launch_offers", kind: "column", table: "store_service_orders", column: "launch" },
  // 0012 takes UPDATE on the immutable columns away from the application role: applied when the role (the one running this query) can no longer update tenant_id
  { migration: "0012_wo20_column_level_update", kind: "immutable-column-locked", table: "projects", column: "tenant_id" },
] as const;

/** PostgreSQL codes that mean "the schema is behind the code": undefined column, undefined table. Drizzle wraps the driver's error, so the code may sit on `cause`. */
export function isSchemaBehind(error: unknown): boolean {
  for (let current: unknown = error, depth = 0; current && depth < 4; depth++, current = (current as { cause?: unknown }).cause) {
    const code = (current as { code?: string }).code;
    if (code === "42703" || code === "42P01") return true;
  }
  return false;
}

export type SchemaReadiness = { ready: boolean; missing: string[] };
/** What /api/readyz says in public: only which migrations are pending, nothing about the data. */
export const pendingMigrations = (readiness: SchemaReadiness) => Array.from(new Set(readiness.missing.map(item => item.match(/\((\d{4}_[a-z0-9_]+)\)/)?.[1] ?? item)));
let cached: { at: number; value: SchemaReadiness } | null = null;
export const clearSchemaReadinessCache = () => { cached = null; };

export async function schemaReadiness(now = Date.now()): Promise<SchemaReadiness> {
  if (cached && now - cached.at < 30_000) return cached.value;
  const db = await getDb();
  if (!db) return { ready: false, missing: ["database"] };
  const missing: string[] = [];
  try {
    for (const item of REQUIRED_SCHEMA) {
      const present = item.kind === "table"
        ? (await db.execute(sql`SELECT to_regclass(${`public.${item.table}`}) IS NOT NULL AS present`)).rows[0]?.present
        : item.kind === "enum-value"
        ? (await db.execute(sql`SELECT EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid WHERE t.typname = ${item.table} AND e.enumlabel = ${item.column}) AS present`)).rows[0]?.present
        : item.kind === "unique-index-confirmed-only"
        ? (await db.execute(sql`SELECT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = ${item.table} AND indexname = ${item.column} AND indexdef LIKE '%confirmed%importing%completed%') AS present`)).rows[0]?.present
        : item.kind === "unique-index-per-kind"
        ? (await db.execute(sql`SELECT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = ${item.table} AND indexname = ${item.column} AND indexdef LIKE '%project_id, module_code, file_hash%') AS present`)).rows[0]?.present
        : item.kind === "index"
        ? (await db.execute(sql`SELECT EXISTS (SELECT 1 FROM pg_indexes WHERE schemaname = 'public' AND tablename = ${item.table} AND indexname = ${item.column}) AS present`)).rows[0]?.present
        : item.kind === "trigger"
        ? (await db.execute(sql`SELECT EXISTS (SELECT 1 FROM pg_trigger WHERE tgrelid = ${`public.${item.table}`}::regclass AND tgname = ${item.column} AND NOT tgisinternal) AS present`)).rows[0]?.present
        : item.kind === "permission"
        ? (await db.execute(sql`SELECT EXISTS (SELECT 1 FROM permissions WHERE code = ${item.column}) AS present`)).rows[0]?.present
        : item.kind === "price-row"
        ? (await db.execute(sql`SELECT EXISTS (SELECT 1 FROM store_prices WHERE sku = ${item.column}) AS present`)).rows[0]?.present
        : item.kind === "check-allows"
        ? (await db.execute(sql`SELECT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = ${`public.${item.table}`}::regclass AND conname = ${item.column} AND pg_get_constraintdef(oid) LIKE ${`%'${"value" in item ? item.value : ""}'%`}) AS present`)).rows[0]?.present
        : item.kind === "immutable-column-locked"
        ? (await db.execute(sql`SELECT (current_user <> 'project_os_app') OR NOT has_column_privilege(current_user, ${`public.${item.table}`}, ${item.column}, 'UPDATE') AS present`)).rows[0]?.present
        : (await db.execute(sql`SELECT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = ${item.table} AND column_name = ${item.column}) AS present`)).rows[0]?.present;
      if (!present) missing.push(item.kind === "table" ? `${item.table} (${item.migration})` : `${item.table}.${item.column} (${item.migration})`);
    }
  } catch { return { ready: false, missing: ["schema could not be read"] }; }
  const value = { ready: missing.length === 0, missing };
  cached = { at: now, value };
  if (!value.ready) logWarn("schema.behind", { pending: pendingMigrations(value).join(", ") });
  return value;
}
