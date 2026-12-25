-- Owner's P0 order 2026-12-22 (instant e-payment with Moyasar instead of a bank transfer) and his choice of «المسار المجاني» the same day: the DASHIO store
-- takes a card payment through Moyasar's own form, with no secret key on this server and no fixed outbound IP. What makes it safe is here and in
-- server/storeMoyasar.ts:
--   · store_payment_intents: one row per «pay» press. The SERVER's quote is frozen on it (net, VAT, total, offer) and it expires after 30 minutes. Moyasar's
--     form is opened for exactly that total, and the payment carries the intent's id in its metadata.
--   · the webhook (secret_token compared in constant time, live flag equal to this server's mode) opens the tools only when the payment's amount and currency
--     equal the intent's, the intent is still pending and unexpired, and the payment id was never seen: one payment id, one sale (a unique index), so a
--     resent webhook records nothing twice. Anything else is kept for the owner as needs_review, with its reason; nothing is opened and nothing is refunded here.
--   · product_tool_purchases gains the provider 'moyasar' (the purchase keeps the payment id as provider_ref) and the status 'refunded': a full refund from
--     Moyasar's dashboard ends the access (every access check reads status = 'paid').
--   · product_tool_purchases gains first_used_at (nullable): when the buyer first used what they paid for, written once by the server. The store's refund
--     rule reads it (7 days only if unused); an empty value counts as unused.
--   · store_invoices: the simplified tax invoice of each card sale (or of a service paid by bank transfer, when the owner records it) and the credit note of a
--     full refund, append-only, numbered by one counter (STORE_INVOICE).
--   · store_service_orders: one done-for-you service the owner agreed with a buyer in writing (owner, 2026-12-25 00:18: services paid online through Moyasar
--     only, no bank transfer). The owner fixes it on the server: the buyer's account, the service, its speed, the scope, the delivery date and the amount (the
--     store's price for the speed, or his quote for a service without one). The buyer pays exactly that amount through the same intent and webhook; the order
--     turns 'paid' (or 'refunded') in the webhook's transaction, and one order has at most one paid payment. Off unless STORE_SERVICE_PAYMENTS=1. Until
--     Moyasar is live the buyer may instead transfer to store_transfer_account, and the owner records the transfer (paid_by 'transfer').
-- The intent is a person's record, not a company's: a global table in project_os_apply_conventions() (like product_tool_purchases).
-- Impact: expand-only. Four new, empty tables (intents, invoices, service orders, the services' transfer account); three CHECKs re-added wider in the same transaction; no existing row changes.
-- Rollback (only while no row names 'moyasar' or 'refunded'): DROP TABLE store_payment_intents; DROP TABLE store_service_orders; DROP TABLE store_transfer_account; put back store_admin_log_entity_check as drizzle/0088 wrote it; ALTER TABLE product_tool_purchases DROP COLUMN first_used_at; DROP TABLE store_invoices; DROP FUNCTION store_invoices_append_only(); DELETE FROM invoice_counters WHERE id = 'STORE_INVOICE'; put back the two CHECKs as drizzle/0080 wrote them; and
--   re-create project_os_apply_conventions() from drizzle/0088_store_access_codes.sql.
SET LOCAL lock_timeout = '5s';
--> statement-breakpoint
-- rows this session has written so far, to compare at the end (the last statement of this file)
SELECT set_config('project_os.m0089_rows', (SELECT coalesce(sum(n_tup_ins + n_tup_upd + n_tup_del), 0)::text FROM pg_stat_xact_user_tables WHERE schemaname = 'public'), true);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "store_service_orders" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"sku" varchar(40) NOT NULL,
	"speed" varchar(10) NOT NULL,
	"scope" varchar(2000) NOT NULL,
	"deliver_by" date NOT NULL,
	"net_halalas" integer NOT NULL,
	"vat_halalas" integer NOT NULL,
	"total_halalas" integer NOT NULL,
	"status" varchar(20) DEFAULT 'awaiting_payment' NOT NULL,
	"created_by_user_id" integer NOT NULL,
	"paid_at" timestamp with time zone,
	"paid_by" varchar(10),
	"transfer_ref" varchar(60),
	"cancelled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_service_orders_user_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id"),
	CONSTRAINT "store_service_orders_creator_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id"),
	CONSTRAINT "store_service_orders_sku_fk" FOREIGN KEY ("sku") REFERENCES "store_prices"("sku"),
	CONSTRAINT "store_service_orders_speed_check" CHECK ("speed" IN ('normal', 'urgent')),
	CONSTRAINT "store_service_orders_scope_check" CHECK (length(btrim("scope")) >= 10),
	CONSTRAINT "store_service_orders_status_check" CHECK ("status" IN ('awaiting_payment', 'paid', 'refunded', 'cancelled')),
	CONSTRAINT "store_service_orders_amounts_check" CHECK ("net_halalas" >= 100 AND "vat_halalas" >= 0 AND "total_halalas" = "net_halalas" + "vat_halalas"),
	CONSTRAINT "store_service_orders_paid_check" CHECK ("status" NOT IN ('paid', 'refunded') OR ("paid_at" IS NOT NULL AND "paid_by" IS NOT NULL)),
	CONSTRAINT "store_service_orders_paid_by_check" CHECK ("paid_by" IS NULL OR "paid_by" IN ('card', 'transfer')),
	CONSTRAINT "store_service_orders_transfer_check" CHECK ("paid_by" IS DISTINCT FROM 'transfer' OR length(btrim(coalesce("transfer_ref", ''))) >= 3)
);
--> statement-breakpoint
-- The bank account a service buyer transfers to, ONLY until card payment through Moyasar is live (owner, 2026-12-25: «نعم، للخدمات فقط»، «وعند تفعيل ميسر
-- الغيه من كل مكان»). One row, typed by the store's owner himself in the store's admin; shown only on the buyer's own unpaid order page, never on a public
-- page, in a mail, a log or the admin log (which records only that it changed). Once Moyasar is live the server neither shows, accepts nor changes it.
CREATE TABLE IF NOT EXISTS "store_transfer_account" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"holder" varchar(120) NOT NULL,
	"bank" varchar(80) NOT NULL,
	"iban" varchar(24) NOT NULL,
	"updated_by_user_id" integer NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_transfer_account_one_row" CHECK ("id" = 1),
	CONSTRAINT "store_transfer_account_iban_check" CHECK ("iban" ~ '^SA[0-9]{22}$'),
	CONSTRAINT "store_transfer_account_holder_check" CHECK (length(btrim("holder")) >= 2 AND length(btrim("bank")) >= 2),
	CONSTRAINT "store_transfer_account_user_fk" FOREIGN KEY ("updated_by_user_id") REFERENCES "users"("id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "store_service_orders_user_idx" ON "store_service_orders" ("user_id", "created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "store_payment_intents" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"sku" varchar(40) NOT NULL,
	"offer_id" varchar(36),
	"net_halalas" integer NOT NULL,
	"vat_halalas" integer NOT NULL,
	"total_halalas" integer NOT NULL,
	"currency" varchar(3) DEFAULT 'SAR' NOT NULL,
	"live" boolean NOT NULL,
	"consent" boolean DEFAULT false NOT NULL,
	"status" varchar(20) DEFAULT 'pending' NOT NULL,
	"moyasar_payment_id" varchar(64),
	"review_reason" varchar(60),
	"expires_at" timestamp with time zone NOT NULL,
	"paid_at" timestamp with time zone,
	"service_order_id" varchar(36),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_payment_intents_order_fk" FOREIGN KEY ("service_order_id") REFERENCES "store_service_orders"("id"),
	CONSTRAINT "store_payment_intents_user_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id"),
	CONSTRAINT "store_payment_intents_status_check" CHECK ("status" IN ('pending', 'paid', 'failed', 'expired', 'refunded', 'needs_review')),
	CONSTRAINT "store_payment_intents_amounts_check" CHECK ("net_halalas" > 0 AND "vat_halalas" >= 0 AND "total_halalas" = "net_halalas" + "vat_halalas"),
	CONSTRAINT "store_payment_intents_currency_check" CHECK ("currency" = 'SAR'),
	CONSTRAINT "store_payment_intents_paid_check" CHECK ("status" NOT IN ('paid', 'refunded') OR ("paid_at" IS NOT NULL AND "moyasar_payment_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "store_payment_intents_payment_unique" ON "store_payment_intents" ("moyasar_payment_id") WHERE "moyasar_payment_id" IS NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "store_payment_intents_user_idx" ON "store_payment_intents" ("user_id", "created_at");
--> statement-breakpoint
-- one service order is paid once: a second payment for the same order is kept for the owner (needs_review), never a second paid sale
CREATE UNIQUE INDEX IF NOT EXISTS "store_payment_intents_order_paid_unique" ON "store_payment_intents" ("service_order_id") WHERE "service_order_id" IS NOT NULL AND "status" IN ('paid', 'refunded');
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" DROP CONSTRAINT IF EXISTS "product_tool_purchases_provider_check";
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" ADD CONSTRAINT "product_tool_purchases_provider_check" CHECK ("provider" IN ('mock', 'manual', 'moyasar'));
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" DROP CONSTRAINT IF EXISTS "product_tool_purchases_status_check";
--> statement-breakpoint
ALTER TABLE "product_tool_purchases" ADD CONSTRAINT "product_tool_purchases_status_check" CHECK ("status" IN ('paid', 'cancelled', 'refunded'));
--> statement-breakpoint
-- the first time the buyer used what they paid for (owner, 2026-12-23: a refund within 7 days only if nothing was used, none after the first use).
-- Written once by the server after the first paid result (server/productTrials.ts recordFirstPaidUse); empty means unused, in the buyer's favour.
ALTER TABLE "product_tool_purchases" ADD COLUMN IF NOT EXISTS "first_used_at" timestamp with time zone;
--> statement-breakpoint
-- the simplified tax invoice of each card sale, and the credit note of its full refund (ZATCA: Article 53 of the VAT Implementing Regulations; one
-- sequential counter for invoices and notes, never reset; a note names the invoice it amends). Written once by the server in the payment's own
-- transaction (server/storeInvoices.ts); never changed or deleted: a refund is a new credit note, not an edit. The seller's details are copied from the
-- owner's settings at the moment of issue, as the invoice must keep them.
CREATE TABLE IF NOT EXISTS "store_invoices" (
	"id" varchar(36) PRIMARY KEY NOT NULL,
	"number" integer NOT NULL,
	"kind" varchar(12) NOT NULL,
	"intent_id" varchar(36),
	"service_order_id" varchar(36),
	"user_id" integer NOT NULL,
	"original_invoice_id" varchar(36),
	"issued_at" timestamp with time zone NOT NULL,
	"seller_name" varchar(120) NOT NULL,
	"seller_vat" varchar(15) NOT NULL,
	"seller_address" varchar(200) NOT NULL,
	"item_ar" varchar(200) NOT NULL,
	"item_en" varchar(200) NOT NULL,
	"net_halalas" integer NOT NULL,
	"vat_halalas" integer NOT NULL,
	"total_halalas" integer NOT NULL,
	"qr" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "store_invoices_number_unique" UNIQUE ("number"),
	CONSTRAINT "store_invoices_intent_kind_unique" UNIQUE ("intent_id", "kind"),
	CONSTRAINT "store_invoices_intent_fk" FOREIGN KEY ("intent_id") REFERENCES "store_payment_intents"("id"),
	CONSTRAINT "store_invoices_order_kind_unique" UNIQUE ("service_order_id", "kind"),
	CONSTRAINT "store_invoices_order_fk" FOREIGN KEY ("service_order_id") REFERENCES "store_service_orders"("id"),
	-- a card sale's invoice belongs to its payment; a service paid by bank transfer has no card payment, so its invoice belongs to the order (exactly one)
	CONSTRAINT "store_invoices_source_check" CHECK (("intent_id" IS NULL) <> ("service_order_id" IS NULL)),
	CONSTRAINT "store_invoices_user_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id"),
	CONSTRAINT "store_invoices_original_fk" FOREIGN KEY ("original_invoice_id") REFERENCES "store_invoices"("id"),
	CONSTRAINT "store_invoices_kind_check" CHECK (("kind" = 'invoice' AND "original_invoice_id" IS NULL) OR ("kind" = 'credit_note' AND "original_invoice_id" IS NOT NULL)),
	CONSTRAINT "store_invoices_amounts_check" CHECK ("net_halalas" > 0 AND "vat_halalas" >= 0 AND "total_halalas" = "net_halalas" + "vat_halalas"),
	CONSTRAINT "store_invoices_vat_check" CHECK ("seller_vat" ~ '^3[0-9]{13}3$')
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "store_invoices_user_idx" ON "store_invoices" ("user_id", "issued_at");
--> statement-breakpoint
CREATE OR REPLACE FUNCTION store_invoices_append_only() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  RAISE EXCEPTION 'store_invoices is append-only: an invoice is never changed or deleted, a refund is a new credit note' USING ERRCODE = '42501';
END $fn$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS store_invoices_append_only ON "store_invoices";
--> statement-breakpoint
CREATE TRIGGER store_invoices_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON "store_invoices" FOR EACH STATEMENT EXECUTE FUNCTION store_invoices_append_only();
--> statement-breakpoint
ALTER TABLE "store_invoices" ENABLE ALWAYS TRIGGER store_invoices_append_only;
--> statement-breakpoint
-- the store's own counter (invoices and credit notes together), apart from the platform's subscription invoices (SALES_INVOICE)
INSERT INTO "invoice_counters" ("id", "next_number") VALUES ('STORE_INVOICE', 1) ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
-- the owner's service orders are written to the store's append-only admin log (who fixed or stopped which order), as prices, offers and free codes are
ALTER TABLE "store_admin_log" DROP CONSTRAINT IF EXISTS "store_admin_log_entity_check";
--> statement-breakpoint
ALTER TABLE "store_admin_log" ADD CONSTRAINT "store_admin_log_entity_check" CHECK ("entity" IN ('price', 'offer', 'campaign', 'access_code', 'service_order', 'transfer_account'));
--> statement-breakpoint
CREATE OR REPLACE FUNCTION project_os_apply_conventions() RETURNS integer LANGUAGE plpgsql AS $fn$
DECLARE
  t record;
  global_tables constant text[] := ARRAY['users', 'auth_sessions', 'user_language_preferences', 'user_profile_details', 'product_trial_identities', 'product_trial_accounts', 'product_trials', 'product_tool_purchases', 'store_prices', 'store_offers', 'store_offer_redemptions', 'store_admin_log', 'store_marketing_consents', 'store_campaigns', 'store_campaign_recipients', 'invest_studies', 'invest_study_checks', 'store_access_codes', 'store_access_grants', 'store_payment_intents', 'store_invoices', 'store_service_orders', 'store_transfer_account', 'permissions', 'commercial_features', 'commercial_plans', 'plan_feature_entitlements', 'scheduled_jobs', 'self_service_signup_attempts', 'invoice_counters', 'auth_code_attempts', 'user_mfa'];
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
-- The proof that this file changes no existing row, made by the database itself inside the release: the only row it may write is the store invoice counter's
-- own new row (STORE_INVOICE, one insert, or none when it is already there). Anything else stops it here, and nothing of it is kept.
DO $c$
DECLARE written numeric;
BEGIN
  SELECT coalesce(sum(n_tup_ins + n_tup_upd + n_tup_del), 0) - current_setting('project_os.m0089_rows')::numeric INTO written FROM pg_stat_xact_user_tables WHERE schemaname = 'public';
  IF written > 1 THEN RAISE EXCEPTION 'PROJECT_OS_0089_TOUCHED_ROWS: %', written; END IF;
END $c$;
