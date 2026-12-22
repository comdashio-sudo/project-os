-- Owner's orders 2026-12-21 (D126-STORE, his words: «اعتمد الأسعار», «تعديل الاسعار ب اعتباري صاحب المتجر», «او عمل عروض», «وبعدد اشخاص محددين», and invitations to
-- past buyers for the other products): the store's prices, offers, a log of every change, marketing consent, and the owner's campaigns.
--   store_prices: one row per thing the store sells, in halalas BEFORE the 15% VAT, seeded with the launch prices the owner approved on 2026-12-21
--     (/mnt/project-files/pricing/approved-launch-prices-2026-12-21.md; DASHIO's side only: TASLEEM's prices stay on TASLEEM). NULL = not for sale online
--     (a quote). `tools` are the standalone tools a purchase opens.
--   store_offers: a percent (1-100) or fixed (halalas) discount on one or more prices, between two moments, optionally behind a code and capped at a number of
--     people. store_offer_redemptions holds one row per person (trial identity) per offer: the unique index is what makes «the first N people» exact under
--     concurrent checkouts; the server takes the offer row FOR UPDATE and counts before it inserts.
--   store_admin_log: who changed what, with the row before and after; append-only (a trigger refuses UPDATE and DELETE).
--   store_marketing_consents: a buyer's own opt-in to offers about other products (unticked by default, Saudi PDPL), with its time and a one-click
--     unsubscribe token; withdrawn_at set = never written to again.
--   store_campaigns / store_campaign_recipients: what the owner sent, to whom (only opted-in buyers, never about a product they own), and when.
-- product_tool_purchases gains the price actually charged (computed on the server), the VAT and the offer, so a later price change never rewrites a past sale.
-- Impact: expand-only. Seven new tables (twelve seeded price rows) and four nullable columns; nothing existing changes.
-- Rollback (no older code reads them): DROP the seven tables and the trigger function, ALTER TABLE product_tool_purchases DROP the four columns, and
--   re-create project_os_apply_conventions() from drizzle/0080_store_trials.sql.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "store_prices" (
	"sku" varchar(40) PRIMARY KEY NOT NULL,
	"name_ar" varchar(160) NOT NULL,
	"name_en" varchar(160) NOT NULL,
	"unit" varchar(20) NOT NULL,
	"amount_halalas" integer,
	"tools" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"updated_by_user_id" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_prices_sku_check" CHECK ("sku" ~ '^[A-Z0-9_]{2,40}$'),
	CONSTRAINT "store_prices_unit_check" CHECK ("unit" IN ('month', 'once', 'file', 'study', 'service')),
	CONSTRAINT "store_prices_amount_check" CHECK ("amount_halalas" IS NULL OR ("amount_halalas" > 0 AND "amount_halalas" <= 100000000)),
	CONSTRAINT "store_prices_tools_check" CHECK ("tools" <@ ARRAY['ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST']::text[])
);
--> statement-breakpoint
INSERT INTO "store_prices" ("sku", "name_ar", "name_en", "unit", "amount_halalas", "tools", "sort_order") VALUES
  ('DOCS_EMPLOYEE', 'موظف المستندات (Zero Data Entry وAutopilot)', 'The documents employee (Zero Data Entry and Autopilot)', 'month', 9900, ARRAY['ZERO_DATA_ENTRY','AUTOPILOT'], 10),
  ('INVEST', 'محلل الجدوى (Dashio Invest)', 'The feasibility analyst (Dashio Invest)', 'month', 9900, ARRAY['INVEST'], 20),
  ('INVEST_STUDY', 'محلل الجدوى: دراسة واحدة', 'The feasibility analyst: one study', 'study', 4500, ARRAY['INVEST'], 30),
  ('FOLLOW_UP_WHATSAPP', 'مدير المتابعة (واتساب)', 'The follow-up manager (WhatsApp)', 'month', 9900, ARRAY[]::text[], 40),
  ('DASHIO_THREE', 'باقة موظفي داشيو الثلاثة', 'The three DASHIO employees bundle', 'month', 16900, ARRAY['ZERO_DATA_ENTRY','AUTOPILOT','INVEST'], 50),
  ('SMART_READING', 'القراءة الذكية للملفات الممسوحة', 'Smart reading of scanned files', 'file', 25, ARRAY[]::text[], 60),
  ('P6_MONTHLY_UPDATE', 'تحديث جدول P6 شهري', 'Monthly P6 schedule update', 'service', 41900, ARRAY[]::text[], 70),
  ('P6_SMALL', 'جدول P6 صغير حتى 300 نشاط', 'Small P6 schedule, up to 300 activities', 'service', 111900, ARRAY[]::text[], 80),
  ('P6_MEDIUM', 'جدول P6 متوسط حتى 1,000 نشاط مع الموارد والتكلفة', 'Medium P6 schedule, up to 1,000 activities with resources and cost', 'service', 277900, ARRAY[]::text[], 90),
  ('POWER_BI', 'لوحة Power BI حتى 5 صفحات ومصدر واحد', 'Power BI dashboard, up to 5 pages and one source', 'service', 166900, ARRAY[]::text[], 100),
  ('FEASIBILITY_STUDY', 'دراسة جدوى عقارية منفذة', 'A real-estate feasibility study, done for you', 'service', 138900, ARRAY[]::text[], 110),
  ('SMALL_AUTOMATION', 'أتمتة صغيرة (Apps Script أو Excel)', 'A small automation (Apps Script or Excel)', 'service', 111900, ARRAY[]::text[], 120)
ON CONFLICT ("sku") DO NOTHING;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "store_offers" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"title_ar" varchar(160) NOT NULL,
	"title_en" varchar(160) NOT NULL,
	"kind" varchar(10) NOT NULL,
	"value" integer NOT NULL,
	"skus" text[] NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"code" varchar(40),
	"max_people" integer,
	"show_seats_left" boolean DEFAULT false NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_by_user_id" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_offers_kind_check" CHECK ("kind" IN ('percent', 'fixed')),
	CONSTRAINT "store_offers_value_check" CHECK ("value" > 0 AND ("kind" <> 'percent' OR "value" <= 100)),
	CONSTRAINT "store_offers_dates_check" CHECK ("ends_at" > "starts_at"),
	CONSTRAINT "store_offers_skus_check" CHECK (cardinality("skus") BETWEEN 1 AND 50),
	CONSTRAINT "store_offers_code_check" CHECK ("code" IS NULL OR "code" ~ '^[A-Z0-9-]{3,40}$'),
	CONSTRAINT "store_offers_people_check" CHECK ("max_people" IS NULL OR ("max_people" > 0 AND "max_people" <= 1000000))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "store_offers_code_unique" ON "store_offers" ("code") WHERE "code" IS NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "store_offer_redemptions" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"offer_id" varchar(36) NOT NULL,
	"identity_id" varchar(36) NOT NULL,
	"user_id" integer NOT NULL,
	"purchase_ref" varchar(120) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "store_offer_redemptions_person_unique" ON "store_offer_redemptions" ("offer_id", "identity_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "store_admin_log" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"actor_user_id" integer NOT NULL,
	"entity" varchar(20) NOT NULL,
	"entity_id" varchar(40) NOT NULL,
	"action" varchar(20) NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_admin_log_entity_check" CHECK ("entity" IN ('price', 'offer', 'campaign')),
	CONSTRAINT "store_admin_log_action_check" CHECK ("action" IN ('create', 'update', 'activate', 'deactivate', 'send'))
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "store_admin_log_entity_idx" ON "store_admin_log" ("entity", "entity_id", "created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "store_marketing_consents" (
	"user_id" integer PRIMARY KEY NOT NULL,
	"opted_in" boolean NOT NULL,
	"consented_at" timestamp with time zone,
	"withdrawn_at" timestamp with time zone,
	"unsubscribe_token" varchar(64) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_marketing_consents_token_check" CHECK ("unsubscribe_token" ~ '^[0-9a-f]{64}$'),
	CONSTRAINT "store_marketing_consents_time_check" CHECK (NOT "opted_in" OR "consented_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "store_marketing_consents_token_unique" ON "store_marketing_consents" ("unsubscribe_token");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "store_campaigns" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"actor_user_id" integer NOT NULL,
	"audience_tools" text[] NOT NULL,
	"promote_skus" text[] NOT NULL,
	"offer_id" varchar(36),
	"subject_ar" varchar(160) NOT NULL,
	"subject_en" varchar(160) NOT NULL,
	"body_ar" varchar(2000) NOT NULL,
	"body_en" varchar(2000) NOT NULL,
	"recipient_count" integer DEFAULT 0 NOT NULL,
	"sent_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_campaigns_audience_check" CHECK (cardinality("audience_tools") >= 1 AND "audience_tools" <@ ARRAY['ZERO_DATA_ENTRY', 'AUTOPILOT', 'INVEST']::text[]),
	CONSTRAINT "store_campaigns_promote_check" CHECK (cardinality("promote_skus") >= 1)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "store_campaign_recipients" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"campaign_id" varchar(36) NOT NULL,
	"user_id" integer NOT NULL,
	"status" varchar(20) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_campaign_recipients_status_check" CHECK ("status" IN ('sent', 'failed'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "store_campaign_recipients_unique" ON "store_campaign_recipients" ("campaign_id", "user_id");
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" ADD COLUMN IF NOT EXISTS "sku" varchar(40);
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" ADD COLUMN IF NOT EXISTS "amount_halalas" integer;
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" ADD COLUMN IF NOT EXISTS "vat_halalas" integer;
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" ADD COLUMN IF NOT EXISTS "offer_id" varchar(36);
--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_prices_updated_by_fk') THEN ALTER TABLE "store_prices" ADD CONSTRAINT "store_prices_updated_by_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES users("id"); END IF; END $$;
--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_offers_created_by_fk') THEN ALTER TABLE "store_offers" ADD CONSTRAINT "store_offers_created_by_fk" FOREIGN KEY ("created_by_user_id") REFERENCES users("id"); END IF; END $$;
--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_offer_redemptions_offer_fk') THEN ALTER TABLE "store_offer_redemptions" ADD CONSTRAINT "store_offer_redemptions_offer_fk" FOREIGN KEY ("offer_id") REFERENCES store_offers("id") ON DELETE RESTRICT; END IF; END $$;
--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_offer_redemptions_identity_fk') THEN ALTER TABLE "store_offer_redemptions" ADD CONSTRAINT "store_offer_redemptions_identity_fk" FOREIGN KEY ("identity_id") REFERENCES product_trial_identities("id") ON DELETE RESTRICT; END IF; END $$;
--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_offer_redemptions_user_fk') THEN ALTER TABLE "store_offer_redemptions" ADD CONSTRAINT "store_offer_redemptions_user_fk" FOREIGN KEY ("user_id") REFERENCES users("id"); END IF; END $$;
--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_admin_log_actor_fk') THEN ALTER TABLE "store_admin_log" ADD CONSTRAINT "store_admin_log_actor_fk" FOREIGN KEY ("actor_user_id") REFERENCES users("id"); END IF; END $$;
--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_marketing_consents_user_fk') THEN ALTER TABLE "store_marketing_consents" ADD CONSTRAINT "store_marketing_consents_user_fk" FOREIGN KEY ("user_id") REFERENCES users("id") ON DELETE CASCADE; END IF; END $$;
--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_campaigns_actor_fk') THEN ALTER TABLE "store_campaigns" ADD CONSTRAINT "store_campaigns_actor_fk" FOREIGN KEY ("actor_user_id") REFERENCES users("id"); END IF; END $$;
--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_campaigns_offer_fk') THEN ALTER TABLE "store_campaigns" ADD CONSTRAINT "store_campaigns_offer_fk" FOREIGN KEY ("offer_id") REFERENCES store_offers("id"); END IF; END $$;
--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_campaign_recipients_campaign_fk') THEN ALTER TABLE "store_campaign_recipients" ADD CONSTRAINT "store_campaign_recipients_campaign_fk" FOREIGN KEY ("campaign_id") REFERENCES store_campaigns("id") ON DELETE RESTRICT; END IF; END $$;
--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_campaign_recipients_user_fk') THEN ALTER TABLE "store_campaign_recipients" ADD CONSTRAINT "store_campaign_recipients_user_fk" FOREIGN KEY ("user_id") REFERENCES users("id") ON DELETE CASCADE; END IF; END $$;
--> statement-breakpoint
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'product_tool_purchases_offer_fk') THEN ALTER TABLE "product_tool_purchases" ADD CONSTRAINT "product_tool_purchases_offer_fk" FOREIGN KEY ("offer_id") REFERENCES store_offers("id"); END IF; END $$;
--> statement-breakpoint
-- The log is the record of who changed a price or an offer: a row is never rewritten or removed (a column rule for every column, so a trigger).
CREATE OR REPLACE FUNCTION project_os_store_admin_log_append_only() RETURNS trigger LANGUAGE plpgsql AS $t$
BEGIN
  RAISE EXCEPTION 'PROJECT_OS_STORE_LOG_APPEND_ONLY' USING ERRCODE = '42501';
END $t$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS store_admin_log_append_only ON "store_admin_log";
--> statement-breakpoint
CREATE TRIGGER store_admin_log_append_only BEFORE UPDATE OR DELETE ON "store_admin_log" FOR EACH ROW EXECUTE FUNCTION project_os_store_admin_log_append_only();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION project_os_apply_conventions() RETURNS integer LANGUAGE plpgsql AS $fn$
DECLARE
  t record;
  global_tables constant text[] := ARRAY['users', 'auth_sessions', 'user_language_preferences', 'user_profile_details', 'product_trial_identities', 'product_trial_accounts', 'product_trials', 'product_tool_purchases', 'store_prices', 'store_offers', 'store_offer_redemptions', 'store_admin_log', 'store_marketing_consents', 'store_campaigns', 'store_campaign_recipients', 'permissions', 'commercial_features', 'commercial_plans', 'plan_feature_entitlements', 'scheduled_jobs', 'self_service_signup_attempts', 'invoice_counters', 'auth_code_attempts', 'user_mfa'];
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
