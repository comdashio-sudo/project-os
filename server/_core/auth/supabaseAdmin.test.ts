import { describe, expect, it } from "vitest";
import { AdminUserError, createSupabaseAdminProvider, generateTemporaryPassword, supabaseAdminConfigFromEnv, TEMPORARY_PASSWORD_MIN } from "./supabaseAdmin";
import { createSupabaseCodeProvider } from "./supabaseAuth";

// Q-79: the only code that holds the service-role key. Synthetic key and addresses; the key must appear in a request header and nowhere else.
const KEY = "service-key-for-tests-only";
type Call = { url: string; method: string; headers: Record<string, string>; body: unknown };
function stub(answers: Array<{ status: number; body: unknown } | "network">) {
  const calls: Call[] = [];
  const fetchImpl = (async (url: string, init: RequestInit) => {
    calls.push({ url, method: init.method ?? "GET", headers: init.headers as Record<string, string>, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const next = answers.shift();
    if (next === undefined || next === "network") throw new Error("connection refused");
    return new Response(JSON.stringify(next.body), { status: next.status, headers: { "Content-Type": "application/json" } });
  }) as unknown as typeof fetch;
  return { calls, fetchImpl };
}
const admin = (answers: Parameters<typeof stub>[0]) => { const s = stub(answers); return { ...s, provider: createSupabaseAdminProvider({ url: "https://auth.example.test", serviceRoleKey: KEY, fetchImpl: s.fetchImpl }) }; };

describe("Supabase Auth admin provider (Q-79)", () => {
  it("creates a confirmed account with the password; the key travels in the request headers only", async () => {
    const { provider, calls } = admin([{ status: 200, body: { id: "11111111-0000-4000-8000-000000000001" } }]);
    expect(await provider.createConfirmedUser("a@example.test", "Kf7m-Qx2P-vN8c-Rt4w")).toEqual({ id: "11111111-0000-4000-8000-000000000001" });
    expect(calls[0]).toMatchObject({ method: "POST", url: "https://auth.example.test/auth/v1/admin/users", body: { email: "a@example.test", password: "Kf7m-Qx2P-vN8c-Rt4w", email_confirm: true } });
    expect(calls[0].headers).toMatchObject({ apikey: KEY, Authorization: `Bearer ${KEY}` });
    expect(JSON.stringify(calls[0].body)).not.toContain(KEY);
  });

  it("an address Supabase already knows is reported, not overwritten; a weak password and an outage are told apart; no error carries the key", async () => {
    expect(await admin([{ status: 422, body: { error_code: "email_exists" } }]).provider.createConfirmedUser("a@example.test", "pw")).toBe("exists");
    expect(await admin([{ status: 422, body: { error_code: "user_already_exists" } }]).provider.createConfirmedUser("a@example.test", "pw")).toBe("exists");
    await expect(admin([{ status: 422, body: { error_code: "weak_password" } }]).provider.createConfirmedUser("a@example.test", "pw")).rejects.toMatchObject({ code: "PASSWORD_WEAK" });
    for (const answer of [{ status: 500, body: {} }, { status: 401, body: { msg: KEY } }, "network" as const]) {
      const error = await admin([answer]).provider.createConfirmedUser("a@example.test", "pw").catch(reason => reason);
      expect(error).toBeInstanceOf(AdminUserError);
      expect((error as AdminUserError).code).toBe("UNAVAILABLE");
      expect(String((error as Error).message) + JSON.stringify(error)).not.toContain(KEY);
    }
  });

  it("finds an account by address across pages, and says null when it is not there", async () => {
    const page = (emails: string[]) => ({ status: 200, body: { users: emails.map((email, index) => ({ id: `id-${email}`, email, index })) } });
    const full = Array.from({ length: 200 }, (_, index) => `u${index}@example.test`);
    const found = admin([page(full), page(["Target@Example.test", "x@example.test"])]);
    expect(await found.provider.findUser("target@example.test")).toEqual({ id: "id-Target@Example.test", confirmed: false });
    expect(found.calls.map(call => call.url)).toEqual(["https://auth.example.test/auth/v1/admin/users?page=1&per_page=200", "https://auth.example.test/auth/v1/admin/users?page=2&per_page=200"]);
    expect(await admin([page(["x@example.test"])]).provider.findUser("target@example.test")).toBeNull();
    // an account whose mailbox was ever proven (a verified code, a sign-in) is somebody's
    const proven = admin([{ status: 200, body: { users: [{ id: "a", email: "a@example.test", email_confirmed_at: "2026-12-01T00:00:00Z" }, { id: "b", email: "b@example.test", last_sign_in_at: "2026-12-01T00:00:00Z" }] } }]);
    expect(await proven.provider.findUser("a@example.test")).toEqual({ id: "a", confirmed: true });
    expect(await admin([{ status: 200, body: { users: [{ id: "b", email: "b@example.test", last_sign_in_at: "2026-12-01T00:00:00Z" }] } }]).provider.findUser("b@example.test")).toEqual({ id: "b", confirmed: true });
  });

  it("sets a password by the account's id", async () => {
    const { provider, calls } = admin([{ status: 200, body: {} }]);
    await provider.setPassword("11111111-0000-4000-8000-000000000001", "Kf7m-Qx2P-vN8c-Rt4w");
    expect(calls[0]).toMatchObject({ method: "PUT", url: "https://auth.example.test/auth/v1/admin/users/11111111-0000-4000-8000-000000000001", body: { password: "Kf7m-Qx2P-vN8c-Rt4w" } });
  });

  it("is off without the key: no configuration at all", () => {
    expect(supabaseAdminConfigFromEnv({ SUPABASE_URL: "https://auth.example.test" })).toBeNull();
    expect(supabaseAdminConfigFromEnv({ SUPABASE_SERVICE_ROLE_KEY: KEY })).toBeNull();
    expect(supabaseAdminConfigFromEnv({ SUPABASE_URL: "https://auth.example.test/", SUPABASE_SERVICE_ROLE_KEY: KEY })).toMatchObject({ url: "https://auth.example.test" });
  });

  it("generated temporary passwords are long, easy to read aloud and different every time", () => {
    const seen = new Set(Array.from({ length: 200 }, generateTemporaryPassword));
    expect(seen.size).toBe(200);
    for (const password of seen) { expect(password).toMatch(/^[A-HJ-NP-Za-km-z2-9]{4}(-[A-HJ-NP-Za-km-z2-9]{4}){3}$/); expect(password.length).toBeGreaterThanOrEqual(TEMPORARY_PASSWORD_MIN); }
  });
});

describe("changing a temporary password with the anon key (Q-79)", () => {
  const anon = (answers: Parameters<typeof stub>[0]) => { const s = stub(answers); return { ...s, provider: createSupabaseCodeProvider({ url: "https://auth.example.test", anonKey: "anon-key-for-tests", fetchImpl: s.fetchImpl }) }; };
  const signedIn = { status: 200, body: { access_token: "user-token", user: { email: "a@example.test", email_confirmed_at: "2026-12-02T00:00:00Z" } } };

  it("signs in with the temporary password, sets the new one with the person's own token, and closes that session", async () => {
    const { provider, calls } = anon([signedIn, { status: 200, body: {} }, { status: 204, body: {} }]);
    await provider.changePassword("a@example.test", "temporary", "my own new password");
    expect(calls.map(call => `${call.method} ${call.url.replace("https://auth.example.test/auth/v1", "")}`)).toEqual(["POST /token?grant_type=password", "PUT /user", "POST /logout"]);
    expect(calls[1].headers).toMatchObject({ Authorization: "Bearer user-token", apikey: "anon-key-for-tests" });
    expect(JSON.stringify(calls)).not.toContain("service");
  });

  it("a wrong temporary password changes nothing; a weak new one is told apart from an outage", async () => {
    const wrong = anon([{ status: 400, body: { error_code: "invalid_credentials" } }]);
    await expect(wrong.provider.changePassword("a@example.test", "bad", "my own new password")).rejects.toMatchObject({ code: "CREDENTIALS_INVALID" });
    expect(wrong.calls).toHaveLength(1);
    await expect(anon([signedIn, { status: 422, body: { error_code: "weak_password" } }, { status: 204, body: {} }]).provider.changePassword("a@example.test", "temporary", "short")).rejects.toMatchObject({ code: "PASSWORD_WEAK" });
    await expect(anon([signedIn, { status: 500, body: {} }, { status: 204, body: {} }]).provider.changePassword("a@example.test", "temporary", "my own new password")).rejects.toMatchObject({ code: "MAIL_UNAVAILABLE" });
  });
});
