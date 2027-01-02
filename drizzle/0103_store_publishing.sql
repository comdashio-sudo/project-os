-- Owner, 2027-01-02 («لازم مغناطيس ينشر المنشورات بعد موافقة العميل»): the marketing worker publishes a customer's posts itself, after the customer approves them.
-- The owner said yes to these three new tables in the store's live database («موافق», 2027-01-02 06:44Z, under the question that named them).
--   · store_publish_links: a customer's own Instagram or TikTok account, joined by the customer on the platform's official consent page (publishing only). No
--     password and no access token is stored here or anywhere in this store: the publishing service keeps the permission, and this row keeps its account number.
--   · store_publish_posts: one post made for one customer: its text, its picture, its hour, and the customer's approval. The approval holds the fingerprint of
--     exactly what was on screen (its pictures are emptied 30 days after its hour, its text and link stay); any later change gives the post a new fingerprint, so the database itself refuses an approval of something else (the CHECK).
--   · store_publish_targets: one line per platform of an approved post: its state, its link once published, or a short reason. Its id is the key sent to the
--     publishing service, so a repeated request is the same post and never a second one.
-- They belong to a person, not a company: global tables in project_os_apply_conventions(), which is re-created here with the three names added and no other change.
-- Row-level security is on and only the application's role reads them; every procedure filters by the signed-in person (server/storePublishing.ts).
-- Impact: expand-only. Three new, empty tables and their indexes; no existing table, row, rule or price changes, nothing is deleted.
-- Rollback (no older code reads them): DROP TABLE store_publish_targets; DROP TABLE store_publish_posts; DROP TABLE store_publish_links; re-create
--   project_os_apply_conventions() from drizzle/0093_store_cv_ratings.sql.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
-- rows this session has written so far, to compare at the end (the last statement of this file)
SELECT set_config('project_os.m0103_rows', (SELECT coalesce(sum(n_tup_ins + n_tup_upd + n_tup_del), 0)::text FROM pg_stat_xact_user_tables WHERE schemaname = 'public'), true);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "store_publish_links" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"platform" varchar(12) NOT NULL,
	"profile_id" varchar(80) NOT NULL,
	"connection_id" varchar(80),
	"account_id" varchar(80),
	"handle" varchar(120),
	"status" varchar(12) DEFAULT 'linking' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_publish_links_user_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id"),
	CONSTRAINT "store_publish_links_platform_check" CHECK ("platform" IN ('instagram', 'tiktok')),
	CONSTRAINT "store_publish_links_status_check" CHECK ("status" IN ('linking', 'linked', 'broken', 'unlinked')),
	CONSTRAINT "store_publish_links_account_check" CHECK ("status" NOT IN ('linked', 'broken') OR "account_id" IS NOT NULL)
);
--> statement-breakpoint
-- one living link per person and platform, and one person per social account
CREATE UNIQUE INDEX IF NOT EXISTS "store_publish_links_person_idx" ON "store_publish_links" ("user_id", "platform") WHERE "status" <> 'unlinked';
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "store_publish_links_account_idx" ON "store_publish_links" ("account_id") WHERE "status" IN ('linked', 'broken');
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "store_publish_posts" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"caption" varchar(2200) NOT NULL,
	"image" bytea,
	"image_type" varchar(12) NOT NULL,
	"image_tall" bytea,
	"image_tall_type" varchar(12),
	"platforms" text[] NOT NULL,
	"publish_at" timestamp with time zone NOT NULL,
	"fingerprint" char(64) NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"status" varchar(12) DEFAULT 'waiting' NOT NULL,
	"approved_at" timestamp with time zone,
	"approved_fingerprint" char(64),
	"tiktok_privacy" varchar(40),
	"created_by_user_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_publish_posts_user_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id"),
	CONSTRAINT "store_publish_posts_creator_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id"),
	CONSTRAINT "store_publish_posts_platforms_check" CHECK (cardinality("platforms") BETWEEN 1 AND 2 AND "platforms" <@ ARRAY['instagram', 'tiktok']),
	CONSTRAINT "store_publish_posts_image_check" CHECK ("image_type" IN ('image/jpeg', 'image/png') AND ("image" IS NULL OR octet_length("image") BETWEEN 1 AND 4194304)),
	-- the same post drawn tall for TikTok's screen, when it was made so
	CONSTRAINT "store_publish_posts_tall_check" CHECK ("image_tall" IS NULL OR ("image_tall_type" IN ('image/jpeg', 'image/png') AND octet_length("image_tall") BETWEEN 1 AND 4194304)),
	CONSTRAINT "store_publish_posts_caption_check" CHECK (length(btrim("caption")) >= 1),
	CONSTRAINT "store_publish_posts_status_check" CHECK ("status" IN ('waiting', 'approved', 'stopped')),
	-- approved means: by the customer, and exactly this text, picture, hour and platforms
	CONSTRAINT "store_publish_posts_approval_check" CHECK ("status" <> 'approved' OR ("approved_at" IS NOT NULL AND "approved_fingerprint" IS NOT NULL AND "approved_fingerprint" = "fingerprint"))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "store_publish_posts_person_idx" ON "store_publish_posts" ("user_id", "publish_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "store_publish_targets" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"post_id" varchar(36) NOT NULL,
	"link_id" varchar(36) NOT NULL,
	"platform" varchar(12) NOT NULL,
	"revision" integer NOT NULL,
	"status" varchar(12) DEFAULT 'waiting' NOT NULL,
	"media_url" varchar(1000),
	"external_id" varchar(80),
	"url" varchar(500),
	"reason" varchar(20),
	"attempts" integer DEFAULT 0 NOT NULL,
	"told_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_publish_targets_post_fk" FOREIGN KEY ("post_id") REFERENCES "store_publish_posts"("id"),
	CONSTRAINT "store_publish_targets_link_fk" FOREIGN KEY ("link_id") REFERENCES "store_publish_links"("id"),
	CONSTRAINT "store_publish_targets_platform_check" CHECK ("platform" IN ('instagram', 'tiktok')),
	CONSTRAINT "store_publish_targets_status_check" CHECK ("status" IN ('waiting', 'sending', 'scheduled', 'published', 'failed', 'cancelled')),
	CONSTRAINT "store_publish_targets_scheduled_check" CHECK ("status" NOT IN ('scheduled', 'published') OR "external_id" IS NOT NULL),
	CONSTRAINT "store_publish_targets_reason_check" CHECK ("status" <> 'failed' OR "reason" IS NOT NULL)
);
--> statement-breakpoint
-- one line per platform for each version of a post: the same version can never be queued twice
CREATE UNIQUE INDEX IF NOT EXISTS "store_publish_targets_once_idx" ON "store_publish_targets" ("post_id", "platform", "revision");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "store_publish_targets_external_idx" ON "store_publish_targets" ("external_id") WHERE "external_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "store_publish_targets_open_idx" ON "store_publish_targets" ("status", "updated_at") WHERE "status" IN ('waiting', 'sending', 'scheduled');
--> statement-breakpoint
CREATE OR REPLACE FUNCTION project_os_apply_conventions() RETURNS integer LANGUAGE plpgsql AS $fn$
DECLARE
  t record;
  global_tables constant text[] := ARRAY['users', 'auth_sessions', 'user_language_preferences', 'user_profile_details', 'product_trial_identities', 'product_trial_accounts', 'product_trials', 'product_tool_purchases', 'store_prices', 'store_offers', 'store_offer_redemptions', 'store_admin_log', 'store_marketing_consents', 'store_campaigns', 'store_campaign_recipients', 'invest_studies', 'invest_study_checks', 'store_access_codes', 'store_access_grants', 'store_payment_intents', 'store_invoices', 'store_service_orders', 'store_transfer_account', 'store_cv_ratings', 'store_publish_links', 'store_publish_posts', 'store_publish_targets', 'permissions', 'commercial_features', 'commercial_plans', 'plan_feature_entitlements', 'scheduled_jobs', 'self_service_signup_attempts', 'invoice_counters', 'auth_code_attempts', 'user_mfa'];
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
-- The proof that this file touches no existing data, made by the database itself inside the release: if a statement above inserted, changed or deleted one row
-- in any table, it stops here and nothing of it is kept.
DO $c$
DECLARE written numeric;
BEGIN
  SELECT coalesce(sum(n_tup_ins + n_tup_upd + n_tup_del), 0) - current_setting('project_os.m0103_rows')::numeric INTO written FROM pg_stat_xact_user_tables WHERE schemaname = 'public';
  IF written <> 0 THEN RAISE EXCEPTION 'PROJECT_OS_0103_TOUCHED_ROWS: %', written; END IF;
END $c$;
