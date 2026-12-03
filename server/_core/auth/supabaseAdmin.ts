// Q-79 (owner's order, 2026-12-02): a manager creates a member's account with a temporary password, because the production site sends no e-mail.
// This is the ONE place the Supabase service-role key is read. It is used by the server only, for exactly three calls to Supabase Auth's admin API
// (create a confirmed account, find an account by address, set an account's password) and for nothing else: it can read or write no table, and it is
// never sent to the browser, logged, stored or put in an error. Without SUPABASE_SERVICE_ROLE_KEY the feature is off and says so (NOT_CONFIGURED).
import { randomInt } from "node:crypto";

export type AdminUserErrorCode = "NOT_CONFIGURED" | "PASSWORD_WEAK" | "UNAVAILABLE";
export class AdminUserError extends Error {
  constructor(readonly code: AdminUserErrorCode) { super(code); this.name = "AdminUserError"; }
}

export type SupabaseAdminConfig = { url: string; serviceRoleKey: string; authUrl?: string; fetchImpl?: typeof fetch; timeoutMs?: number };

export interface AdminUserProvider {
  /** A new, e-mail-confirmed account with this password. "exists" when Supabase Auth already knows the address (nothing is changed then). */
  createConfirmedUser(email: string, password: string): Promise<{ id: string } | "exists">;
  /** The Supabase Auth account of an address (its id, and whether anyone ever proved they own the mailbox), or null. */
  findUser(email: string): Promise<{ id: string; confirmed: boolean } | null>;
  setPassword(authUserId: string, password: string): Promise<void>;
}

export function supabaseAdminConfigFromEnv(env: NodeJS.ProcessEnv = process.env): SupabaseAdminConfig | null {
  const url = (env.SUPABASE_URL ?? "").replace(/\/+$/, "");
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  const authUrl = (env.SUPABASE_AUTH_URL ?? "").replace(/\/+$/, "");
  return url && serviceRoleKey ? { url, serviceRoleKey, ...(authUrl ? { authUrl } : {}) } : null;
}

type AdminBody = { error_code?: string; id?: string; users?: Array<{ id?: string; email?: string | null; email_confirmed_at?: string | null; confirmed_at?: string | null; last_sign_in_at?: string | null }> };
const PAGE_SIZE = 200;
const MAX_PAGES = 25; // 5,000 accounts: an address not found by then is reported as not found, never guessed

export function createSupabaseAdminProvider(config: SupabaseAdminConfig): AdminUserProvider {
  const fetchImpl = config.fetchImpl ?? fetch;
  const timeoutMs = config.timeoutMs ?? 10_000;
  const base = config.authUrl ?? `${config.url}/auth/v1`;
  const headers = { apikey: config.serviceRoleKey, Authorization: `Bearer ${config.serviceRoleKey}`, "Content-Type": "application/json" };

  async function call(method: string, path: string, body?: unknown): Promise<{ status: number; body: AdminBody }> {
    let response: Response;
    try {
      response = await fetchImpl(`${base}${path}`, { method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }), signal: AbortSignal.timeout(timeoutMs) });
    } catch { throw new AdminUserError("UNAVAILABLE"); }
    const parsed = (await response.json().catch(() => ({}))) as AdminBody;
    return { status: response.status, body: parsed && typeof parsed === "object" ? parsed : {} };
  }

  return {
    async createConfirmedUser(email, password) {
      const { status, body } = await call("POST", "/admin/users", { email, password, email_confirm: true });
      if (status >= 200 && status < 300 && typeof body.id === "string") return { id: body.id };
      if (body.error_code === "email_exists" || body.error_code === "user_already_exists") return "exists";
      if (status === 422 && body.error_code === "weak_password") throw new AdminUserError("PASSWORD_WEAK");
      throw new AdminUserError("UNAVAILABLE");
    },
    async findUser(email) {
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const { status, body } = await call("GET", `/admin/users?page=${page}&per_page=${PAGE_SIZE}`);
        if (status !== 200) throw new AdminUserError("UNAVAILABLE");
        const users = Array.isArray(body.users) ? body.users : [];
        const found = users.find(user => user.email?.trim().toLowerCase() === email && typeof user.id === "string");
        // "confirmed" = someone once proved they own the mailbox (a code was verified, or a sign-in happened): such an account is somebody's, whatever the app knows of it
        if (found?.id) return { id: found.id, confirmed: Boolean(found.email_confirmed_at || found.confirmed_at || found.last_sign_in_at) };
        if (users.length < PAGE_SIZE) return null;
      }
      return null;
    },
    async setPassword(authUserId, password) {
      const { status, body } = await call("PUT", `/admin/users/${encodeURIComponent(authUserId)}`, { password, email_confirm: true });
      if (status >= 200 && status < 300) return;
      if (status === 422 && body.error_code === "weak_password") throw new AdminUserError("PASSWORD_WEAK");
      throw new AdminUserError("UNAVAILABLE");
    },
  };
}

let cached: { key: string; provider: AdminUserProvider } | null | undefined;
let forTests: AdminUserProvider | null | undefined;
/** Tests only: a stand-in for Supabase Auth's admin API (null = "not configured"); undefined puts the real one back. */
export function useAdminUserProviderForTests(provider: AdminUserProvider | null | undefined) { forTests = provider; }
/** The provider for this process, or null when SUPABASE_SERVICE_ROLE_KEY is not set (the feature then says "not configured"). */
export function adminUserProvider(): AdminUserProvider | null {
  if (forTests !== undefined) return forTests;
  const config = supabaseAdminConfigFromEnv();
  if (!config) { cached = null; return null; }
  const key = `${config.url}|${config.authUrl ?? ""}|${config.serviceRoleKey.length}`;
  if (!cached || cached.key !== key) cached = { key, provider: createSupabaseAdminProvider(config) };
  return cached.provider;
}

const SAFE = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/l/I: it is read aloud or typed from a message
/** Four groups of four (e.g. kF7m-Qx2P-vN8c-Rt4w): 19 characters, about 92 bits, easy to dictate. Always meets the 10-character minimum. */
export function generateTemporaryPassword(): string {
  const group = () => Array.from({ length: 4 }, () => SAFE[randomInt(SAFE.length)]).join("");
  return [group(), group(), group(), group()].join("-");
}
export const TEMPORARY_PASSWORD_MIN = 10;
