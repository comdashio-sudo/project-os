// Store numbers from production, counts only (coordinator, 2026-12-23: «how many real sign-ups, trials and orders exist today, with counts only and no
// names»). Run by hand from .github/workflows/store-counts.yml. It opens ONE read-only transaction (SET TRANSACTION READ ONLY: any write is refused by
// the database itself), runs fixed SELECT count(...) queries, and prints a JSON object of numbers. No name, e-mail, id or row content is ever selected
// or printed; the only text that reaches the log is the database's name.
// "Real" leaves out the accounts the project itself uses: the owner's own addresses (comdashio…), the approved test account, and the addresses of the
// demonstration and test fixtures (example.test, example.com, *.invalid). OWNER_EMAIL, when set, is left out too.
import pg from "pg";
import { parseDatabaseUrlOrExit } from "../lib/pgErrorReport.mjs";

const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL is required."); process.exit(2); }
const ca = (process.env.DATABASE_SSL_CA ?? "").replace(/\\n/g, "\n").trim();
const local = ["localhost", "127.0.0.1", "::1"].includes(parseDatabaseUrlOrExit(url, { script: "store-counts" }).hostname);
const client = new pg.Client({ connectionString: url, ssl: local || process.env.DATABASE_SSL === "off" ? undefined : { rejectUnauthorized: Boolean(ca), ...(ca ? { ca } : {}) } });

/** The test and own accounts, as a SQL condition on users.email (parameter $1: the owner's address or ''). */
const NOT_OURS = `(u.email IS NOT NULL AND lower(u.email) NOT LIKE 'comdashio%' AND lower(u.email) NOT LIKE '%@example.test' AND lower(u.email) NOT LIKE '%@example.com' AND lower(u.email) NOT LIKE '%.invalid' AND lower(u.email) <> lower($1))`;

export const QUERIES = {
  users_total: `SELECT count(*)::int AS n FROM users`,
  users_real: `SELECT count(*)::int AS n FROM users u WHERE ${NOT_OURS}`,
  users_real_last_7_days: `SELECT count(*)::int AS n FROM users u WHERE ${NOT_OURS} AND u.created_at > now() - interval '7 days'`,
  companies_total: `SELECT count(*)::int AS n FROM companies`,
  self_service_signups_real: `SELECT count(*)::int AS n FROM self_service_signup_attempts a JOIN users u ON u.id = a.user_id WHERE ${NOT_OURS}`,
  trial_identities_real: `SELECT count(DISTINCT a.identity_id)::int AS n FROM product_trial_accounts a JOIN users u ON u.id = a.user_id WHERE ${NOT_OURS}`,
  // numbers still waiting for the owner's review: they start the open tools (Zero Data Entry, Invest, Collections) at once, and wait only for the others
  trial_identities_waiting_review_real: `SELECT count(DISTINCT a.identity_id)::int AS n FROM product_trial_accounts a JOIN product_trial_identities i ON i.id = a.identity_id JOIN users u ON u.id = a.user_id WHERE i.status = 'pending_review' AND ${NOT_OURS}`,
  trials_real_by_product: `SELECT t.product_code AS k, count(*)::int AS n FROM product_trials t JOIN users u ON u.id = t.started_by_user_id WHERE ${NOT_OURS} GROUP BY 1 ORDER BY 1`,
  trials_real_last_7_days: `SELECT count(*)::int AS n FROM product_trials t JOIN users u ON u.id = t.started_by_user_id WHERE ${NOT_OURS} AND t.created_at > now() - interval '7 days'`,
  purchases_paid_real_by_product: `SELECT p.product_code AS k, count(*)::int AS n FROM product_tool_purchases p JOIN users u ON u.id = p.user_id WHERE p.status = 'paid' AND p.provider <> 'mock' AND ${NOT_OURS} GROUP BY 1 ORDER BY 1`,
  purchases_by_status_and_provider: `SELECT p.status || '/' || p.provider AS k, count(*)::int AS n FROM product_tool_purchases p GROUP BY 1 ORDER BY 1`,
  // The payment thread's check before the one-month rule goes live (2026-12-23): paid monthly purchases whose month has already run out. It must be 0.
  // An upper bound: a pair counts when its last payment is a month old AND its payments laid end to end are used up.
  monthly_rule_would_lose_access_now: `WITH p AS (SELECT p.user_id, p.product_code, p.paid_at, pr.unit FROM product_tool_purchases p LEFT JOIN store_prices pr ON pr.sku = p.sku WHERE p.status = 'paid'),
    g AS (SELECT user_id, product_code, bool_and(unit IS NOT DISTINCT FROM 'month') AS monthly_only, count(*) AS n, min(paid_at) AS first_paid, max(paid_at) AS last_paid FROM p GROUP BY 1, 2)
    SELECT count(*) FILTER (WHERE monthly_only AND last_paid + interval '1 month' <= now() AND first_paid + n * interval '1 month' <= now())::int AS n FROM g`,
};
const USES_OWNER = name => QUERIES[name].includes("$1");

await client.connect();
const out = {};
try {
  await client.query("BEGIN");
  await client.query("SET TRANSACTION READ ONLY");
  const { rows: [{ name }] } = await client.query("SELECT current_database() AS name");
  out.database = name;
  const owner = (process.env.OWNER_EMAIL ?? "").trim();
  for (const key of Object.keys(QUERIES)) {
    const { rows } = await client.query(QUERIES[key], USES_OWNER(key) ? [owner] : []);
    out[key] = rows.length === 1 && !("k" in rows[0]) ? rows[0].n : Object.fromEntries(rows.map(row => [row.k, row.n]));
  }
  out.read_at = new Date().toISOString();
} finally {
  await client.query("ROLLBACK").catch(() => undefined);
  await client.end();
}
console.log(JSON.stringify(out));
