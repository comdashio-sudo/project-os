-- Owner, 2026-12-24 17:44 («اريد اتاحة التجريب المجاني او الاشتراك المجاني لمدة مثلاً شهر او شهرين ... حسب ما اراه انا ... ب كود مثلاً عند الشراء»): free access
-- to one store tool for as long as the owner decides, opened by a code he issues himself (server/storeAccessCodes.ts, /store-admin/codes and /redeem).
--   · store_access_codes: one row per code. The code itself is random (12 characters, about 59 bits) and never stored readable: code_hash finds it (SHA-256),
--     code_sealed is the same code under AES-256-GCM with the server's own key, so the owner can copy it again. The owner sets the tool, the length (days or
--     months), how many people it serves (default 1) and the last day it can be used (default 30 days); he can stop it and start it again.
--   · store_access_grants: one row per person who used a code: when the free access starts and ends. One person uses one code once (two unique indexes: by
--     account, and by the phone identity when there is one). A trigger keeps the start, end, person and tool as first written; only the owner's early end may
--     be added, once. Access ends by the clock: nothing renews it, and no card, price or purchase row exists in it (product_tool_purchases stays money only).
--   · store_admin_log takes the entity 'access_code', so every code made, stopped or started again, and every access ended early, is in the append-only log.
-- Product codes are checked by the server against its own list of tools (TOOL_CODES), not by a CHECK here, so a new tool needs no change to these tables.
-- These are a person's records and the store's, not a company's: global tables in project_os_apply_conventions(). That list also names the two tables of the
-- Moyasar branch (store_payment_intents, store_invoices), which do not exist yet in production: a name with no table does nothing, and a database that already
-- has them (the payment test copy) keeps them classified.
-- Impact: expand-only. Two new, empty tables, two triggers on them, one CHECK re-added wider; no existing row changes, nothing is deleted, no price changes.
-- Rollback (no older code reads them): DROP TABLE store_access_grants, store_access_codes; DROP FUNCTION store_access_grants_fixed(), store_access_codes_fixed();
--   re-create project_os_apply_conventions() from drizzle/0082_invest_studies.sql. The wider CHECK on the log can stay (the log is append-only).
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
-- rows this session has written so far, to compare at the end (the last statement of this file)
SELECT set_config('project_os.m0088_rows', (SELECT coalesce(sum(n_tup_ins + n_tup_upd + n_tup_del), 0)::text FROM pg_stat_xact_user_tables WHERE schemaname = 'public'), true);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "store_access_codes" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"code_hash" varchar(64) NOT NULL,
	"code_sealed" text NOT NULL,
	"product_code" varchar(40) NOT NULL,
	"length_count" integer NOT NULL,
	"length_unit" varchar(10) NOT NULL,
	"max_people" integer DEFAULT 1 NOT NULL,
	"usable_until" timestamp with time zone NOT NULL,
	"note" varchar(80) DEFAULT '' NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_by_user_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_access_codes_creator_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id"),
	CONSTRAINT "store_access_codes_hash_check" CHECK ("code_hash" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "store_access_codes_product_check" CHECK ("product_code" ~ '^[A-Z0-9_]{2,40}$'),
	CONSTRAINT "store_access_codes_length_check" CHECK (("length_unit" = 'day' AND "length_count" BETWEEN 1 AND 366) OR ("length_unit" = 'month' AND "length_count" BETWEEN 1 AND 24)),
	CONSTRAINT "store_access_codes_people_check" CHECK ("max_people" BETWEEN 1 AND 1000)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "store_access_codes_hash_unique" ON "store_access_codes" ("code_hash");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "store_access_grants" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"code_id" varchar(36) NOT NULL,
	"product_code" varchar(40) NOT NULL,
	"user_id" integer NOT NULL,
	"identity_id" varchar(36),
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"ended_early_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_access_grants_code_fk" FOREIGN KEY ("code_id") REFERENCES "store_access_codes"("id"),
	CONSTRAINT "store_access_grants_user_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id"),
	CONSTRAINT "store_access_grants_dates_check" CHECK ("ends_at" > "starts_at" AND "ends_at" <= "starts_at" + interval '750 days')
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "store_access_grants_code_user_unique" ON "store_access_grants" ("code_id", "user_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "store_access_grants_code_person_unique" ON "store_access_grants" ("code_id", "identity_id") WHERE "identity_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "store_access_grants_user_product_idx" ON "store_access_grants" ("user_id", "product_code");
--> statement-breakpoint
-- What a code opens, and for how long, never changes once issued (a different length is a new code).
CREATE OR REPLACE FUNCTION store_access_codes_fixed() RETURNS trigger LANGUAGE plpgsql AS $t$
BEGIN
  IF NEW.code_hash IS DISTINCT FROM OLD.code_hash OR NEW.code_sealed IS DISTINCT FROM OLD.code_sealed OR NEW.product_code IS DISTINCT FROM OLD.product_code
     OR NEW.length_count IS DISTINCT FROM OLD.length_count OR NEW.length_unit IS DISTINCT FROM OLD.length_unit OR NEW.created_by_user_id IS DISTINCT FROM OLD.created_by_user_id THEN
    RAISE EXCEPTION 'PROJECT_OS_ACCESS_CODE_FIXED' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $t$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS store_access_codes_fixed ON "store_access_codes";
--> statement-breakpoint
CREATE TRIGGER store_access_codes_fixed BEFORE UPDATE ON "store_access_codes" FOR EACH ROW EXECUTE FUNCTION store_access_codes_fixed();
--> statement-breakpoint
-- A person's free access is never lengthened, moved or handed to someone else: only an early end may be written, once.
CREATE OR REPLACE FUNCTION store_access_grants_fixed() RETURNS trigger LANGUAGE plpgsql AS $t$
BEGIN
  IF NEW.code_id IS DISTINCT FROM OLD.code_id OR NEW.product_code IS DISTINCT FROM OLD.product_code OR NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.identity_id IS DISTINCT FROM OLD.identity_id OR NEW.starts_at IS DISTINCT FROM OLD.starts_at OR NEW.ends_at IS DISTINCT FROM OLD.ends_at
     OR (OLD.ended_early_at IS NOT NULL AND NEW.ended_early_at IS DISTINCT FROM OLD.ended_early_at) THEN
    RAISE EXCEPTION 'PROJECT_OS_FREE_ACCESS_FIXED' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $t$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS store_access_grants_fixed ON "store_access_grants";
--> statement-breakpoint
CREATE TRIGGER store_access_grants_fixed BEFORE UPDATE ON "store_access_grants" FOR EACH ROW EXECUTE FUNCTION store_access_grants_fixed();
--> statement-breakpoint
ALTER TABLE "store_admin_log" DROP CONSTRAINT IF EXISTS "store_admin_log_entity_check";
--> statement-breakpoint
ALTER TABLE "store_admin_log" ADD CONSTRAINT "store_admin_log_entity_check" CHECK ("entity" IN ('price', 'offer', 'campaign', 'access_code'));
--> statement-breakpoint
CREATE OR REPLACE FUNCTION project_os_apply_conventions() RETURNS integer LANGUAGE plpgsql AS $fn$
DECLARE
  t record;
  global_tables constant text[] := ARRAY['users', 'auth_sessions', 'user_language_preferences', 'user_profile_details', 'product_trial_identities', 'product_trial_accounts', 'product_trials', 'product_tool_purchases', 'store_prices', 'store_offers', 'store_offer_redemptions', 'store_admin_log', 'store_marketing_consents', 'store_campaigns', 'store_campaign_recipients', 'invest_studies', 'invest_study_checks', 'store_access_codes', 'store_access_grants', 'store_payment_intents', 'store_invoices', 'permissions', 'commercial_features', 'commercial_plans', 'plan_feature_entitlements', 'scheduled_jobs', 'self_service_signup_attempts', 'invoice_counters', 'auth_code_attempts', 'user_mfa'];
  child_tables constant jsonb := '{
    "data_import_errors":            ["import_id",         "data_imports"],
    "data_import_row_results":       ["import_id",         "data_imports"],
    "subcontract_certificate_lines": ["certificate_id",    "subcontract_certificates"],
    "tenant_license_feature_overrides": ["tenant_license_id", "tenant_licenses"],
    "membership_roles":              ["membership_id",     "memberships"],
    "role_permissions":              ["role_id",           "roles"]
  }'::jsonb;
  -- Work order 20, item 3 (audit 4.3): the application role may UPDATE a column only when the column is not immutable. A statement that moves a row to another company (tenant_id),
  -- rewrites its identity (id) or its history (created_at), or re-points a person's identity (users.open_id and the like) is refused by the database with 42501 before row-level security is
  -- even consulted, whatever the application code or an injected statement says. A column added later is writable by default: this function runs after every migration and grants it.
  immutable_cols constant text[] := ARRAY['id', 'tenant_id', 'created_at'];
  immutable_extra constant jsonb := '{
    "users":         ["open_id"],
    "auth_sessions": ["user_id"],
    "memberships":   ["user_id"],
    "user_mfa":      ["user_id"]
  }'::jsonb;
  imm text[];            -- the immutable columns of the table in hand
  writable text;         -- its writable columns, as a quoted list for GRANT UPDATE (...)
  pred text;
  swept integer := 0;
  reapplied integer := 0;
  child jsonb;
  policy_names text[];  -- the policies this table must carry, in the order they are created
  policy_sql text[];    -- the statements that create them
  sig text;             -- a fingerprint of everything the sweep would do to this table; it is stamped on each policy, so a changed rule shows up as a changed fingerprint
  want_privs text[];
  have_privs text[];
  conforming boolean;
  i integer;
BEGIN
  -- Work order 15: a table that already matches the convention is LEFT ALONE. Every statement below (trigger, grants, row-level security, policies) takes an
  -- exclusive lock, so re-running it on all tables every time collided with autovacuum (CI saw the deadlock) and would queue behind any long query in production.
  -- "Matches" means: row-level security is on, the application role holds exactly the privileges it should, the updated_at trigger is there when the table has
  -- the column, the table carries exactly the policies it should, and each of them carries the fingerprint of the rule as written now. Nothing the check reads
  -- takes a lock on the table (it reads the catalogs), so a table someone holds locked is skipped, not waited for. Drift of any kind (a policy dropped, a grant
  -- widened, row-level security switched off) makes the table non-matching, and it is re-applied in full. When a migration changes a rule below, the fingerprint
  -- changes with it and every table is re-applied once.
  FOR t IN SELECT c.oid AS oid, c.relname AS name, c.relrowsecurity AS rls_on, c.relacl AS acl,
                  EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'tenant_id' AND NOT a.attisdropped) AS has_tenant,
                  EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attname = 'updated_at' AND NOT a.attisdropped) AS has_updated
             FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
            WHERE n.nspname = 'public' AND c.relkind = 'r' ORDER BY c.relname
  LOOP
    swept := swept + 1;

    -- 1. what this table must look like (an unclassified table is refused here, before anything is touched)
    imm := immutable_cols || ARRAY(SELECT jsonb_array_elements_text(coalesce(immutable_extra -> t.name, '[]'::jsonb)));
    IF t.name = 'audit_logs' THEN
      want_privs := ARRAY['INSERT', 'SELECT'];
    ELSE
      -- UPDATE is not a table-level privilege any more: it is granted per column below (a column-level REVOKE would subtract nothing from a table-level grant)
      want_privs := ARRAY['DELETE', 'INSERT', 'SELECT'];
    END IF;
    IF t.name = 'audit_logs' THEN
      pred := format('((SELECT app_system()) OR %I = ANY ((SELECT app_tenant_ids())::text[]))', 'tenant_id');
      policy_names := ARRAY['project_os_read', 'project_os_insert'];
      policy_sql := ARRAY[
        format('CREATE POLICY project_os_read ON %I FOR SELECT TO project_os_app USING %s', t.name, pred),
        format('CREATE POLICY project_os_insert ON %I FOR INSERT TO project_os_app WITH CHECK %s', t.name, pred)];
    ELSIF t.name = 'companies' THEN
      -- A company is its own tenant: its row is readable, changeable and deletable when its id is among the caller's companies, and a change may not move
      -- the row to another id. CREATING one is a system act (sign-up). Who may change the company is the application's permission check; this layer
      -- only keeps one company's context away from another company's row. (A single FOR ALL policy with a system-only check also refused the owner's own
      -- erasure of their company: the browser rehearsal found it, the database tests ran in a system context and did not.)
      pred := format('((SELECT app_system()) OR %I = ANY ((SELECT app_tenant_ids())::text[]))', 'id');
      policy_names := ARRAY['project_os_read', 'project_os_update', 'project_os_delete', 'project_os_insert'];
      policy_sql := ARRAY[
        format('CREATE POLICY project_os_read ON %I FOR SELECT TO project_os_app USING %s', t.name, pred),
        format('CREATE POLICY project_os_update ON %I FOR UPDATE TO project_os_app USING %s WITH CHECK %s', t.name, pred, pred),
        format('CREATE POLICY project_os_delete ON %I FOR DELETE TO project_os_app USING %s', t.name, pred),
        format('CREATE POLICY project_os_insert ON %I FOR INSERT TO project_os_app WITH CHECK ((SELECT app_system()))', t.name)];
    ELSIF t.name = ANY (global_tables) THEN
      policy_names := ARRAY['project_os_isolation'];
      policy_sql := ARRAY[format('CREATE POLICY project_os_isolation ON %I FOR ALL TO project_os_app USING (true) WITH CHECK (true)', t.name)];
    ELSIF child_tables ? t.name THEN
      child := child_tables -> t.name;
      pred := format('((SELECT app_system()) OR %I IN (SELECT id FROM %I WHERE tenant_id = ANY ((SELECT app_tenant_ids())::text[])))', child ->> 0, child ->> 1);
      policy_names := ARRAY['project_os_isolation'];
      policy_sql := ARRAY[format('CREATE POLICY project_os_isolation ON %I FOR ALL TO project_os_app USING %s WITH CHECK %s', t.name, pred, pred)];
    ELSIF t.has_tenant THEN
      pred := format('((SELECT app_system()) OR %I = ANY ((SELECT app_tenant_ids())::text[]))', 'tenant_id');
      policy_names := ARRAY['project_os_isolation'];
      policy_sql := ARRAY[format('CREATE POLICY project_os_isolation ON %I FOR ALL TO project_os_app USING %s WITH CHECK %s', t.name, pred, pred)];
    ELSE
      RAISE EXCEPTION 'table % has no tenant_id and is not classified in project_os_apply_conventions(): add it to global_tables or child_tables', t.name;
    END IF;
    sig := md5(array_to_string(policy_sql, E'\n') || '|' || array_to_string(want_privs, ',') || '|' || array_to_string(imm, ','));

    -- 2. does it already look like that? (catalog reads only)
    SELECT array_agg(a.privilege_type::text ORDER BY a.privilege_type::text) INTO have_privs
      FROM aclexplode(t.acl) a JOIN pg_roles r ON r.oid = a.grantee WHERE r.rolname = 'project_os_app';
    conforming := t.rls_on
      AND have_privs IS NOT DISTINCT FROM want_privs
      AND NOT EXISTS (SELECT 1 FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attnum > 0 AND NOT a.attisdropped
                         AND has_column_privilege('project_os_app', t.oid, a.attnum, 'UPDATE') IS DISTINCT FROM (t.name <> 'audit_logs' AND NOT (a.attname::text = ANY (imm))))
      AND (NOT t.has_updated OR EXISTS (SELECT 1 FROM pg_trigger tg WHERE tg.tgrelid = t.oid AND tg.tgname = 'set_updated_at' AND NOT tg.tgisinternal
                                         AND tg.tgfoid = 'project_os_set_updated_at'::regproc AND tg.tgtype = 19))
      AND (SELECT coalesce(array_agg(p.polname::text ORDER BY p.polname::text), ARRAY[]::text[]) FROM pg_policy p
            WHERE p.polrelid = t.oid AND p.polname::text = ANY (ARRAY['project_os_isolation', 'project_os_read', 'project_os_insert', 'project_os_update', 'project_os_delete']))
          = (SELECT array_agg(n ORDER BY n) FROM unnest(policy_names) n)
      AND NOT EXISTS (SELECT 1 FROM pg_policy p WHERE p.polrelid = t.oid AND p.polname::text = ANY (policy_names)
                         AND coalesce(obj_description(p.oid, 'pg_policy'), '') <> sig);
    IF conforming THEN CONTINUE; END IF;
    reapplied := reapplied + 1;

    -- 3. otherwise (a new table, a changed rule, or drift) apply it in full, as before
    -- updated_at upkeep
    IF t.has_updated THEN
      EXECUTE format('DROP TRIGGER IF EXISTS set_updated_at ON %I', t.name);
      EXECUTE format('CREATE TRIGGER set_updated_at BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION project_os_set_updated_at()', t.name);
    END IF;

    -- grants: everything except what the audit trail is denied
    IF t.name = 'audit_logs' THEN
      EXECUTE format('REVOKE ALL ON %I FROM project_os_app', t.name);
      EXECUTE format('GRANT SELECT, INSERT ON %I TO project_os_app', t.name);
    ELSE
      EXECUTE format('REVOKE ALL ON %I FROM project_os_app', t.name);
      EXECUTE format('GRANT SELECT, INSERT, DELETE ON %I TO project_os_app', t.name);
      SELECT string_agg(quote_ident(a.attname::text), ', ' ORDER BY a.attnum) INTO writable
        FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attnum > 0 AND NOT a.attisdropped AND NOT (a.attname::text = ANY (imm));
      IF writable IS NOT NULL THEN EXECUTE format('GRANT UPDATE (%s) ON %I TO project_os_app', writable, t.name); END IF;
    END IF;

    -- row-level security
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t.name);
    EXECUTE format('DROP POLICY IF EXISTS project_os_isolation ON %I', t.name);
    EXECUTE format('DROP POLICY IF EXISTS project_os_read ON %I', t.name);
    EXECUTE format('DROP POLICY IF EXISTS project_os_insert ON %I', t.name);
    EXECUTE format('DROP POLICY IF EXISTS project_os_update ON %I', t.name);
    EXECUTE format('DROP POLICY IF EXISTS project_os_delete ON %I', t.name);
    FOR i IN 1 .. array_length(policy_sql, 1) LOOP
      EXECUTE policy_sql[i];
      EXECUTE format('COMMENT ON POLICY %I ON %I IS %L', policy_names[i], t.name, sig);
    END LOOP;
  END LOOP;

  -- sequences (the users identity) and the one SECURITY DEFINER helper
  EXECUTE 'GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO project_os_app';
  RAISE NOTICE 'project_os_apply_conventions: % tables, % applied, % already matched', swept, reapplied, swept - reapplied;
  RETURN swept;
END $fn$;
--> statement-breakpoint
-- The proof that this file touches no existing data, made by the database itself inside the release (owner's yes, 2026-12-24, covers two new tables and one
-- wider rule only): if a statement above inserted, changed or deleted one row in any table, it stops here and nothing of it is kept.
DO $c$
DECLARE written numeric;
BEGIN
  SELECT coalesce(sum(n_tup_ins + n_tup_upd + n_tup_del), 0) - current_setting('project_os.m0088_rows')::numeric INTO written FROM pg_stat_xact_user_tables WHERE schemaname = 'public';
  IF written <> 0 THEN RAISE EXCEPTION 'PROJECT_OS_0088_TOUCHED_ROWS: %', written; END IF;
END $c$;
