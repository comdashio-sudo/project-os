import { createHmac, randomUUID } from "node:crypto";
import { like, sql } from "drizzle-orm";
import express from "express";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { users } from "../drizzle/schema";
import type { Mailer, OutgoingMail } from "./_core/auth/mailer";
import { ENV } from "./_core/env";
import { getDb } from "./db";
import { approvePost, catchUp, changePost, createNoticeHandler, finishLink, forgetToldForTests, handOver, myPicture, myPublishing, noticeSecret, prepareVideo, videoUpload, NOTICE_PATH, preparePost, publishingDaily, startLink, unlink, type PublishingWorld } from "./storePublishing";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";
import { isTestDatabaseUrl } from "./testing/testDatabase";
import { BASE, createZernio } from "./zernioClient";

// A whole stand-in for the publishing service, speaking its documented answers, so nothing real is joined, sent or paid. Synthetic people only.
type Post = { id: string; key: string; body: Record<string, any>; state: string; url: string | null; error?: { code: string; message: string } };
function fakeService() {
  const state = {
    connections: new Map<string, { platform: string; status: string; accountIds: string[]; body: any; options?: { id: string; name: string; kind: string }[] }>(), accounts: new Map<string, string>(), posts: new Map<string, Post>(), profiles: new Map<string, string>(), externalIds: new Map<string, string>(),
    webhooks: [] as any[], wrongAddress: false, calls: [] as string[], auth: new Set<string>(), uploads: 0, putAuth: [] as (string | null)[],
    /** what the next «create a post» does: "lost" makes it and loses the answer; "down" answers 503 without making it; an object is the service's refusal */
    next: [] as ("lost" | "down" | { status: number; code: string; details?: any })[], refuseLink: false, serial: 0,
  };
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  const error = (status: number, code: string, details?: unknown) => json(status, { error: { code, message: code, details } });
  const view = (post: Post) => ({ id: post.id, status: post.state, externalId: post.body.externalId, platforms: [{ accountId: post.body.platforms[0].accountId, status: post.state === "scheduled" ? "pending" : post.state, platformPostUrl: post.url, error: post.error ?? null }] });
  const doFetch = (async (input: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET", url = new URL(input), headers = new Headers(init.headers), body = typeof init.body === "string" ? JSON.parse(init.body) : null;
    if (url.host === "storage.example.test") { state.putAuth.push(headers.get("authorization")); return new Response("", { status: 200 }); }
    if (state.wrongAddress || url.origin !== "https://api.zernio.com" || !url.pathname.startsWith("/v2/")) return new Response("not found", { status: 404 }); // the documented address and no other (docs.zernio.com/quickstart)
    const path = url.pathname.replace(/^\/v2/, "");
    state.calls.push(`${method} ${path}`); state.auth.add(headers.get("authorization") ?? "");
    if (method !== "GET" && !headers.get("idempotency-key")) return error(400, "missing_required_field");
    if (path === "/profiles" && method === "GET") return json(200, { data: [...state.profiles.values()].map(id => ({ id, externalId: state.externalIds.get(id) })).filter(item => item.externalId === url.searchParams.get("externalId")), pagination: { nextCursor: null, hasMore: false } });
    if (path === "/profiles" && !state.profiles.has(headers.get("idempotency-key")!) && [...state.externalIds.values()].includes(body.externalId)) return error(409, "profile_external_id_conflict");
    if (path === "/profiles") { const key = headers.get("idempotency-key")!; if (!state.profiles.has(key)) { state.profiles.set(key, `profile-${++state.serial}`); state.externalIds.set(state.profiles.get(key)!, body.externalId); } return json(201, { id: state.profiles.get(key) }); }
    if (path === "/connections") {
      if (state.refuseLink) return error(402, "payment_required");
      const id = `connection-${++state.serial}-${randomUUID()}`; state.connections.set(id, { platform: body.platform, status: "awaiting_authorization", accountIds: [], body });
      return json(201, { id, status: "awaiting_authorization", authUrl: `https://consent.example.test/${id}` });
    }
    if (path.endsWith("/complete") && path.startsWith("/connections/")) {
      const found = state.connections.get(path.split("/")[2]!)!, page = found.options!.find(item => item.id === body.optionIds[0]);
      if (!page || body.optionIds.length !== 1) return error(400, "invalid_field_value");
      found.status = "connected"; found.accountIds = [`account-${page.id}`]; state.accounts.set(found.accountIds[0]!, "facebook"); return json(200, { id: path, ...found });
    }
    if (path.startsWith("/connections/")) { const found = state.connections.get(path.split("/")[2]!); return found ? json(200, { id: path, ...found }) : error(404, "not_found"); }
    if (path.endsWith("/health")) { const id = path.split("/")[2]!; return state.accounts.has(id) ? json(200, { id, platform: state.accounts.get(id), username: "shop.example", canPost: true, tokenValid: true }) : error(404, "not_found"); }
    if (path.endsWith("/publishing-limits")) return json(200, { privacyLevels: [{ value: "PUBLIC_TO_EVERYONE" }, { value: "SELF_ONLY" }] });
    if (method === "DELETE" && path.startsWith("/accounts/")) { state.accounts.delete(path.split("/")[2]!); return json(202, { id: "job", status: "queued", type: "account_disconnect" }); }
    if (path === "/media/uploads") { const id = `upload-${++state.uploads}`; return json(201, { id, uploadUrl: `https://storage.example.test/${id}`, url: `https://media.example.test/${id}.jpg`, expiresIn: 600 }); }
    if (path.startsWith("/media/uploads/")) return json(200, { id: "x", status: "ready" });
    if (path === "/webhooks") { if (method === "GET") return json(200, { data: state.webhooks }); state.webhooks.push({ ...body, isActive: true }); return json(201, { id: "hook" }); }
    if (method === "POST" && path === "/posts") {
      const key = headers.get("idempotency-key")!, made = [...state.posts.values()].find(post => post.key === key);
      if (made) return JSON.stringify(made.body) === JSON.stringify(body) ? json(201, view(made)) : error(422, "idempotency_key_reused");
      const next = state.next.shift();
      if (next === "down") return error(503, "temporarily_unavailable");
      if (typeof next === "object") return error(next.status, next.code, next.details);
      const post: Post = { id: `post-${++state.serial}-${randomUUID()}`, key, body, state: "scheduled", url: null };
      state.posts.set(post.id, post);
      if (next === "lost") throw new TypeError("fetch failed");
      return json(201, view(post));
    }
    if (path.startsWith("/posts/")) {
      const post = state.posts.get(path.split("/")[2]!);
      if (!post) return error(404, "not_found");
      if (method === "DELETE") { if (post.state === "published") return error(400, "invalid_resource_state"); state.posts.delete(post.id); return json(200, { id: post.id, deleted: true }); }
      return json(200, view(post));
    }
    return error(404, "no_route");
  }) as unknown as typeof fetch;
  return { state, doFetch, postsMade: () => state.calls.filter(call => call === "POST /posts").length };
}

// the smallest files with a true header of their kind and size
const png = (width: number, height: number) => { const bytes = Buffer.alloc(120, 7); bytes.writeUInt32BE(0x89504e47, 0); bytes.write("\r\n\x1a\n", 4, "latin1"); bytes.writeUInt32BE(13, 8); bytes.write("IHDR", 12, "latin1"); bytes.writeUInt32BE(width, 16); bytes.writeUInt32BE(height, 20); return bytes.toString("base64"); };

describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("a customer's post goes out after their approval, once", () => {
  const stamp = randomUUID().slice(0, 8), names = ["owner", "anna", "badr", "carl", "dana"] as const, ids = {} as Record<(typeof names)[number], number>;
  const email = (name: string) => `publish-${name}-${stamp}@example.test`, KEY = `test-key-${randomUUID()}`, secretBefore = ENV.cookieSecret;
  let fake: ReturnType<typeof fakeService>, mails: OutgoingMail[], now: Date, world: PublishingWorld;
  const db = async () => (await getDb())!;
  const rows = async (query: ReturnType<typeof sql>) => ((await (await db()).execute(query)) as unknown as { rows: Record<string, any>[] }).rows;
  const answer = (promise: Promise<unknown>) => promise.then(() => "ok", (error: { message?: string }) => error.message ?? "error");
  const clean = async () => { await rows(sql`DELETE FROM store_publish_targets`); await rows(sql`DELETE FROM store_publish_posts`); await rows(sql`DELETE FROM store_publish_links`); };
  beforeAll(async () => {
    (ENV as { cookieSecret: string }).cookieSecret = randomUUID();
    for (const name of names) {
      await (await db()).insert(users).values({ openId: `publish-${name}-${stamp}`, name, email: email(name), loginMethod: "test", role: name === "owner" ? "admin" : "user" });
      ids[name] = (await (await db()).select({ id: users.id }).from(users).where(like(users.openId, `publish-${name}-${stamp}`)))[0]!.id;
    }
    for (const name of ["anna", "badr"] as const) await rows(sql`INSERT INTO store_service_orders (id, user_id, sku, speed, scope, deliver_by, net_halalas, vat_halalas, total_halalas, status, created_by_user_id, paid_at, paid_by, transfer_ref, apps)
      VALUES (${randomUUID()}, ${ids[name]}, 'MARKETING_BOTH_W3', 'normal', 'a month of posts for a shop', '2027-02-01', 43391, 6509, 49900, 'paid', ${ids.owner}, ${new Date().toISOString()}, 'transfer', 'TEST-1', ARRAY['instagram', 'tiktok'])`);
  });
  beforeEach(async () => {
    await clean(); forgetToldForTests();
    fake = fakeService(); mails = []; now = new Date();
    const mailer: Mailer = { send: async mail => { mails.push(mail); } };
    world = { service: createZernio(KEY, fake.doFetch), mailer, now: () => now, baseUrl: "https://store.example.test", ownerEmail: email("owner"), open: true, files: null };
  });
  afterAll(async () => { await clean(); await rows(sql`DELETE FROM store_service_orders WHERE created_by_user_id = ${ids.owner}`); await (await db()).delete(users).where(like(users.openId, `publish-%-${stamp}`)); (ENV as { cookieSecret: string }).cookieSecret = secretBefore; });

  const join = async (who: keyof typeof ids, platform: "instagram" | "tiktok" | "youtube", account = `account-${randomUUID()}`) => {
    const { consentUrl } = await startLink(ids[who], platform, world);
    const connection = fake.state.connections.get(consentUrl.split("/").pop()!)!;
    connection.status = "connected"; connection.accountIds = [account]; fake.state.accounts.set(account, platform);
    return finishLink(ids[who], platform, world);
  };
  const prepare = (who: keyof typeof ids, platforms: ("instagram" | "tiktok")[] = ["instagram"], caption = `عرض اليوم ${randomUUID()}\n#قهوة`) => preparePost(ids.owner, { email: email(who), caption, image: png(1080, 1350), platforms, publishAt: new Date(now.getTime() + 3_600_000).toISOString() }, world);
  const shown = async (who: keyof typeof ids, id: string) => (await myPublishing(ids[who], world)).posts.find(post => post.id === id)!;
  const approve = async (who: keyof typeof ids, id: string, tiktokPrivacy?: string) => approvePost(ids[who], { postId: id, seen: (await shown(who, id)).seen, tiktokPrivacy }, world);

  it("joins on the official page with publishing permission only, and believes the service, not the address bar", async () => {
    const { consentUrl } = await startLink(ids.anna, "instagram", world);
    expect(consentUrl).toMatch(/^https:\/\/consent\.example\.test\//);
    const asked = [...fake.state.connections.values()][0]!.body;
    expect(asked.scopes).toEqual(["posting"]);
    expect(asked.redirectUrl).toBe("https://store.example.test/my-posts?joined=instagram");
    expect(await finishLink(ids.anna, "instagram", world)).toEqual({ status: "waiting", handle: null });
    expect((await join("anna", "instagram")).status).toBe("linked");
    expect((await myPublishing(ids.anna, world)).links).toEqual([{ platform: "instagram", status: "linked", handle: "shop.example" }]);
    expect(fake.state.profiles.size).toBe(1); // one profile for the customer, whatever they press
  });
  it("a refusal on the consent page joins nothing, and one social account serves one customer", async () => {
    const { consentUrl } = await startLink(ids.anna, "tiktok", world);
    fake.state.connections.get(consentUrl.split("/").pop()!)!.status = "failed";
    expect((await finishLink(ids.anna, "tiktok", world)).status).toBe("not_joined");
    await join("anna", "instagram", "same-account");
    expect((await join("badr", "instagram", "same-account")).status).toBe("taken");
  });
  it("sends nothing before the approval, whatever runs", async () => {
    await join("anna", "instagram");
    const { id } = await prepare("anna");
    await handOver(world); await catchUp(world);
    now = new Date(now.getTime() + 2 * 3_600_000); await catchUp(world);
    expect(fake.postsMade()).toBe(0);
    expect(await approve("anna", id).catch(error => error.message)).toBe("PROJECT_OS_PUBLISHING_TIME_PASSED"); // its hour went by without them
  });
  it("hands over exactly the approved text, picture and hour, once, however often it is pressed", async () => {
    await join("anna", "instagram");
    const { id } = await prepare("anna"), post = await shown("anna", id);
    const answers = await Promise.all([1, 2, 3].map(() => answer(approvePost(ids.anna, { postId: id, seen: post.seen }, world))));
    expect(answers).toEqual(["ok", "ok", "ok"]);
    await handOver(world); await catchUp(world);
    expect(fake.postsMade()).toBe(1);
    const sent = [...fake.state.posts.values()][0]!.body;
    expect(sent.content).toBe(post.caption); expect(sent.scheduledFor).toBe(post.publishAt); expect(sent.timezone).toBe("Asia/Riyadh");
    expect((await shown("anna", id)).targets).toEqual([{ platform: "instagram", status: "scheduled", url: null, reason: null }]);
  });
  it("a changed post needs a new approval: the old one is refused, and the version handed over is called back", async () => {
    await join("anna", "instagram");
    const { id } = await prepare("anna"), before = await shown("anna", id);
    await approve("anna", id);
    await changePost(ids.anna, { postId: id, caption: "نص جديد" }, world);
    expect(fake.state.posts.size).toBe(0);
    await handOver(world); expect(fake.postsMade()).toBe(1);
    expect(await answer(approvePost(ids.anna, { postId: id, seen: before.seen }, world))).toBe("PROJECT_OS_PUBLISHING_CHANGED");
    await approve("anna", id);
    expect([...fake.state.posts.values()].map(post => post.body.content)).toEqual(["نص جديد"]);
  });
  it("the database itself refuses an approval of something else, and a second line for the same version", async () => {
    await join("anna", "instagram");
    const { id } = await prepare("anna");
    await expect(rows(sql`UPDATE store_publish_posts SET status = 'approved', approved_at = now(), approved_fingerprint = ${"0".repeat(64)} WHERE id = ${id}`)).rejects.toThrow();
    await approve("anna", id);
    await expect(rows(sql`UPDATE store_publish_posts SET caption = 'x', fingerprint = ${"1".repeat(64)} WHERE id = ${id}`)).rejects.toThrow();
    await expect(rows(sql`INSERT INTO store_publish_targets (id, post_id, link_id, platform, revision) SELECT ${randomUUID()}, post_id, link_id, platform, revision FROM store_publish_targets WHERE post_id = ${id}`)).rejects.toThrow();
  });
  it("a lost answer is asked for again with the same key and stays one post", async () => {
    await join("anna", "instagram"); fake.state.next.push("lost");
    const { id } = await prepare("anna");
    await approve("anna", id);
    expect((await shown("anna", id)).targets[0]!.status).toBe("waiting");
    expect(await answer(changePost(ids.anna, { postId: id, stop: true }, world))).toBe("PROJECT_OS_PUBLISHING_BUSY"); // it may be there: «stopped» would be a guess
    await catchUp(world);
    expect(fake.state.posts.size).toBe(1); expect(fake.postsMade()).toBe(2);
    expect((await shown("anna", id)).targets[0]!.status).toBe("scheduled");
  });
  it("a server that died in the middle is taken over after three minutes, with the same key", async () => {
    await join("anna", "instagram"); const { id } = await prepare("anna"); await approve("anna", id);
    await rows(sql`UPDATE store_publish_targets SET status = 'sending', external_id = NULL`);
    expect(await handOver(world)).toBe(0);
    now = new Date(now.getTime() + 4 * 60_000);
    expect(await handOver(world)).toBe(1);
    expect(fake.state.posts.size).toBe(1);
  });
  it("a post that never got an answer is not sent late: the customer is told to look first", async () => {
    await join("anna", "instagram"); fake.state.next.push("down");
    const { id } = await prepare("anna"); await approve("anna", id);
    now = new Date(now.getTime() + 3 * 3_600_000); await catchUp(world);
    expect(fake.state.posts.size).toBe(0);
    expect((await shown("anna", id)).targets[0]).toMatchObject({ status: "failed", reason: "unsure" });
  });
  it("«same text today» is a repeat, unless that post is this very line", async () => {
    await join("anna", "instagram"); const { id } = await prepare("anna"); await approve("anna", id);
    const mine = [...fake.state.posts.values()][0]!;
    fake.state.next.push({ status: 409, code: "duplicate_content", details: { existingPostId: mine.id } });
    const other = await prepare("anna"); await approve("anna", other.id);
    expect((await shown("anna", other.id)).targets[0]).toMatchObject({ status: "failed", reason: "duplicate" });
  });
  it("shows «published» with the platform's link; a failure is told once, in plain words, to the customer and the owner", async () => {
    await join("anna", "instagram"); const good = await prepare("anna"), bad = await prepare("anna"); await approve("anna", good.id); await approve("anna", bad.id);
    const [first, second] = [...fake.state.posts.values()];
    first!.state = "published"; first!.url = "https://www.instagram.com/p/Example1/";
    second!.state = "failed"; second!.error = { code: "account_needs_reconnect", message: "Access token expired for user 99" };
    now = new Date(now.getTime() + 3_700_000);
    await catchUp(world, ids.anna); await catchUp(world, ids.anna);
    expect((await shown("anna", good.id)).targets[0]).toEqual({ platform: "instagram", status: "published", url: "https://www.instagram.com/p/Example1/", reason: null });
    expect((await shown("anna", bad.id)).targets[0]).toMatchObject({ status: "failed", reason: "reconnect" });
    expect(mails.map(mail => mail.to).sort()).toEqual([email("anna"), email("owner")].sort());
    expect(mails[0]!.text).toContain("اربط الحساب"); expect(JSON.stringify(mails)).not.toContain("token");
    expect(await answer(changePost(ids.anna, { postId: good.id, stop: true }, world))).toBe("PROJECT_OS_PUBLISHING_ALREADY_OUT");
  });
  it("TikTok: the customer chooses who sees it; the whole text goes with it; nothing is chosen for them", async () => {
    await join("anna", "tiktok"); const { id } = await prepare("anna", ["tiktok"]);
    expect(await answer(approve("anna", id))).toBe("PROJECT_OS_PUBLISHING_CHOOSE_AUDIENCE");
    expect(await answer(approve("anna", id, "MADE_UP"))).toBe("PROJECT_OS_PUBLISHING_CHOOSE_AUDIENCE");
    await approve("anna", id, "PUBLIC_TO_EVERYONE");
    const options = [...fake.state.posts.values()][0]!.body.platforms[0].platformOptions;
    expect(options).toMatchObject({ privacyLevel: "PUBLIC_TO_EVERYONE", autoAddMusic: false, commercialContentType: "brand_organic" });
    expect(options.description).toContain("#قهوة");
  });
  it("another person's post and picture read as not there, and the owner can't approve for a customer", async () => {
    await join("anna", "instagram"); const { id } = await prepare("anna"), seen = (await shown("anna", id)).seen;
    for (const who of ["badr", "owner"] as const) {
      expect(await answer(approvePost(ids[who], { postId: id, seen }, world))).toBe("PROJECT_OS_PUBLISHING_NO_POST");
      expect(await answer(changePost(ids[who], { postId: id, stop: true }, world))).toBe("PROJECT_OS_PUBLISHING_NO_POST");
      expect(await answer(myPicture(ids[who], id))).toBe("PROJECT_OS_PUBLISHING_NO_POST");
    }
    expect(fake.postsMade()).toBe(0);
  });
  it("only a running paid month may join and approve, and nobody but the owner before he opens it", async () => {
    expect(await answer(startLink(ids.carl, "instagram", world))).toBe("PROJECT_OS_PUBLISHING_NOT_YOURS");
    expect(await answer(startLink(ids.anna, "instagram", { ...world, open: false }))).toBe("PROJECT_OS_PUBLISHING_NOT_YOURS");
    expect(await answer(startLink(ids.owner, "instagram", { ...world, open: false }))).toBe("ok");
    expect(await answer(startLink(ids.owner, "instagram", { ...world, service: null }))).toBe("PROJECT_OS_PUBLISHING_OFF");
    expect(await answer(preparePost(ids.anna, { email: email("anna"), caption: "x", image: png(1080, 1350), platforms: ["instagram"], publishAt: new Date(now.getTime() + 3_600_000).toISOString() }, world))).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED");
  });
  it("approving without a joined account says which one to join; a picture Instagram would cut is refused when it is prepared", async () => {
    const { id } = await prepare("anna"); expect(await answer(approve("anna", id))).toBe("PROJECT_OS_PUBLISHING_JOIN_INSTAGRAM");
    expect(await answer(preparePost(ids.owner, { email: email("anna"), caption: "x", image: png(1080, 1920), platforms: ["instagram"], publishAt: new Date(now.getTime() + 3_600_000).toISOString() }, world))).toBe("PROJECT_OS_PUBLISHING_PICTURE_SHAPE");
    expect(await answer(preparePost(ids.owner, { email: email("anna"), caption: "x", image: Buffer.alloc(200, 1).toString("base64"), platforms: ["instagram"], publishAt: new Date(now.getTime() + 3_600_000).toISOString() }, world))).toBe("PROJECT_OS_PUBLISHING_PICTURE");
  });
  it("a customer's own page can put a post in front of them: it still waits for their approval; its picture is emptied a month after its hour", async () => {
    await join("anna", "instagram");
    const { id } = await preparePost(ids.anna, { caption: "من صفحتي", image: png(1080, 1350), platforms: ["instagram"], publishAt: new Date(now.getTime() + 3_600_000).toISOString() }, world);
    await publishingDaily(world); expect(fake.postsMade()).toBe(0); expect((await myPicture(ids.anna, id)).dataUrl).toMatch(/^data:image\/png/);
    expect(await answer(preparePost(ids.carl, { caption: "x", image: png(1080, 1350), platforms: ["instagram"], publishAt: new Date(now.getTime() + 3_600_000).toISOString() }, world))).toBe("PROJECT_OS_PUBLISHING_NOT_YOURS");
    now = new Date(now.getTime() + 32 * 86_400_000); await publishingDaily(world);
    expect((await myPicture(ids.anna, id)).dataUrl).toBeNull(); expect((await shown("anna", id)).caption).toBe("من صفحتي");
  });
  it("leaving: waiting posts are called back, the permission is removed at the service, and the account can be joined again", async () => {
    await join("anna", "instagram", "leaving"); const { id } = await prepare("anna"); await approve("anna", id);
    expect(await unlink(ids.anna, "instagram", world)).toEqual({ stopped: 1 });
    expect(fake.state.posts.size).toBe(0); expect(fake.state.accounts.has("leaving")).toBe(false);
    expect((await myPublishing(ids.anna, world)).links).toEqual([]);
    expect((await join("anna", "instagram", "leaving")).status).toBe("linked");
  });
  // owner, 2027-01-02, 12:03: each app opens for who paid for it, and no other
  const orders = async (...list: { apps: string[] | null; sku?: string; daysAgo?: number; status?: string }[]) => {
    await rows(sql`DELETE FROM store_service_orders WHERE user_id = ${ids.dana}`);
    for (const { apps, sku = "MARKETING_BASIC", daysAgo = 0, status = "paid" } of list) await rows(sql`INSERT INTO store_service_orders (id, user_id, sku, speed, scope, deliver_by, net_halalas, vat_halalas, total_halalas, status, created_by_user_id, paid_at, paid_by, transfer_ref, apps)
      VALUES (${randomUUID()}, ${ids.dana}, ${sku}, 'normal', 'a month of posts for a shop', '2027-02-01', 26000, 3900, 29900, ${status}, ${ids.owner}, ${new Date(Date.now() - daysAgo * 86_400_000).toISOString()}, 'transfer', 'TEST-2', string_to_array(${apps?.join(",") ?? null}, ','))`);
  };
  const may = async () => Object.fromEntries(await Promise.all((["instagram", "tiktok", "facebook", "youtube"] as const).map(async app => [app, await answer(startLink(ids.dana, app, world))])));
  const NO = "PROJECT_OS_PUBLISHING_APP_NOT_PAID", NONE = "PROJECT_OS_PUBLISHING_NOT_YOURS";
  it("joining: one app opens that one, two open the two, an order that names no app, a refunded or an unpaid one and an ended month open nothing", async () => {
    await orders({ apps: ["instagram"] }); expect(await may()).toEqual({ instagram: "ok", tiktok: NO, facebook: NO, youtube: NO });
    await orders({ apps: ["tiktok"], sku: "MARKETING_ONE_D1" }); expect(await may()).toEqual({ instagram: NO, tiktok: "ok", facebook: NO, youtube: NO });
    await orders({ apps: ["instagram", "tiktok"], sku: "MARKETING_BOTH_W3" }); expect(await may()).toEqual({ instagram: "ok", tiktok: "ok", facebook: NO, youtube: NO });
    await orders({ apps: ["facebook"] }, { apps: ["tiktok"] }); expect(await may()).toEqual({ instagram: NO, tiktok: "ok", facebook: "ok", youtube: NO });
    await orders({ apps: ["youtube"], sku: "MONTHLY_VIDEOS_START" }); expect(await may()).toEqual({ instagram: NO, tiktok: NO, facebook: NO, youtube: "ok" });
    for (const closed of [{ apps: null }, { apps: ["instagram"], status: "refunded" }, { apps: ["instagram"], status: "awaiting_payment" }, { apps: ["instagram"], daysAgo: 39 }]) { await orders(closed); expect(await may()).toEqual({ instagram: NONE, tiktok: NONE, facebook: NONE, youtube: NONE }); }
    await orders({ apps: ["instagram"], daysAgo: 39 }, { apps: ["tiktok"], daysAgo: 1 }); expect(await may()).toEqual({ instagram: NO, tiktok: "ok", facebook: NO, youtube: NO }); // renewed for one of them only
  });
  it("the page: a paid app with its end, an unpaid one marked so; an account already joined can still be taken off after its month", async () => {
    await orders({ apps: ["instagram"] }); await join("dana", "instagram");
    const page = await myPublishing(ids.dana, world);
    expect(page.apps.map(({ app, paid, until }) => [app, paid, until !== null])).toEqual([["instagram", true, true], ["tiktok", false, false]]);
    await orders({ apps: ["instagram"], daysAgo: 39 });
    const after = await myPublishing(ids.dana, world);
    expect(after.allowed).toBe(false); expect(after.apps.every(item => !item.paid)).toBe(true); expect(after.links).toHaveLength(1);
    expect(await unlink(ids.dana, "instagram", world)).toEqual({ stopped: 0 });
  });
  it("approval: refused for an app nobody paid for, though it was joined before, and for an hour after the paid month", async () => {
    await orders({ apps: ["instagram", "tiktok"], sku: "MARKETING_BOTH_W3" }); await join("dana", "instagram"); await join("dana", "tiktok");
    const both = await prepare("dana", ["instagram", "tiktok"]), one = await prepare("dana", ["instagram"]);
    await orders({ apps: ["instagram"] });
    expect(await answer(approve("dana", both.id, "PUBLIC_TO_EVERYONE"))).toBe(NO); expect(await answer(approve("dana", one.id))).toBe("ok");
    await orders({ apps: ["instagram"], daysAgo: 37 }); const late = await prepare("dana", ["instagram"]);
    await rows(sql`UPDATE store_publish_posts SET publish_at = now() + interval '3 days' WHERE id = ${late.id}`);
    expect(await answer(approve("dana", late.id))).toBe("PROJECT_OS_PUBLISHING_AFTER_MONTH");
    expect(fake.postsMade()).toBe(1);
  });
  it("hand-over: a post approved while it was paid does not leave once it is not, and one already at the service is called back; the customer is told once", async () => {
    await orders({ apps: ["instagram"] }); await join("dana", "instagram");
    fake.state.next.push("down"); const first = await prepare("dana"); await approve("dana", first.id); // approved, its first sending failed
    const second = await prepare("dana"); await approve("dana", second.id);
    await catchUp(world); expect(fake.state.posts.size).toBe(2);
    await rows(sql`UPDATE store_publish_targets SET status = 'waiting', external_id = NULL WHERE post_id = ${first.id}`);
    await orders({ apps: ["instagram"], status: "refunded" }); mails.length = 0;
    await publishingDaily(world); await publishingDaily(world);
    for (const { id } of [first, second]) expect((await shown("dana", id)).targets[0]).toMatchObject({ status: "failed", reason: "unpaid" });
    expect([...fake.state.posts.values()].filter(post => post.body.content === (second as { id: string }).id)).toEqual([]);
    expect(fake.state.posts.size).toBe(1); // the second was called back; the first's own line had lost its number in this test and is not sent again
    expect(mails.filter(mail => mail.to === email("dana"))).toHaveLength(2); expect(mails[0]!.text).toContain("شهرك المدفوع");
  });
  it("Facebook: one Page is joined as it is; several wait for the person's choice, and only a Page the service offered is taken", async () => {
    await orders({ apps: ["facebook"] });
    const IDS: Record<string, string> = { "محل": "shop", "مطعم": "food" };
    const ask = async (pages: string[]) => { const { consentUrl } = await startLink(ids.dana, "facebook", world); const connection = fake.state.connections.get(consentUrl.split("/").pop()!)!; connection.status = "awaiting_selection"; connection.options = pages.map(name => ({ id: `page-${IDS[name]}`, name, kind: "page" })); };
    await ask(["محل"]); expect(await finishLink(ids.dana, "facebook", world)).toEqual({ status: "linked", handle: "محل" });
    await unlink(ids.dana, "facebook", world);
    await ask(["محل", "مطعم"]); const asked = await finishLink(ids.dana, "facebook", world);
    expect(asked).toEqual({ status: "choose", handle: null, pages: [{ id: "page-shop", name: "محل" }, { id: "page-food", name: "مطعم" }] });
    expect((await finishLink(ids.dana, "facebook", world, "page-somebody-else")).status).toBe("choose");
    expect(await finishLink(ids.dana, "facebook", world, "page-food")).toEqual({ status: "linked", handle: "مطعم" });
    const { id } = await prepare("dana", ["facebook"], "نص كامل\n#قهوة"); await approve("dana", id);
    const sent = [...fake.state.posts.values()][0]!.body; expect(sent.platforms).toEqual([{ platform: "facebook", accountId: "account-page-food" }]); expect(sent.content).toBe("نص كامل\n#قهوة");
  });
  it("YouTube: the watched file itself goes out with its title, the channel owner's answer on children and the AI word; another file under its name never does", async () => {
    const stored = new Map<string, Buffer>(), removed: string[] = [], mp4 = (body: string) => Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypisom"), Buffer.from(body)]);
    world = { ...world, files: { uploadUrl: async key => ({ url: `https://files.example.test/${key}`, headers: { "Content-Type": "video/mp4" } }), head: async key => stored.has(key) ? { size: stored.get(key)!.length } : null, read: async key => stored.get(key)!, link: async key => `https://files.example.test/${key}?signed`, remove: async key => { removed.push(key); stored.delete(key); } } };
    await orders({ apps: ["youtube"], sku: "MONTHLY_VIDEOS_START" }); await join("dana", "youtube");
    const make = async (body = mp4(randomUUID()), by = ids.owner) => { const { key } = await videoUpload(ids.owner, world); stored.set(key, body); return { key, ...(await prepareVideo(by, { email: email("dana"), key, title: "كيف نحمّص القهوة", caption: "وصف الفيديو", image: png(1080, 1920), ai: true, publishAt: new Date(now.getTime() + 3_600_000).toISOString() }, world)) }; };
    expect(await answer(videoUpload(ids.dana, world))).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED"); expect(await answer(make(mp4("x"), ids.dana))).toBe("PROJECT_OS_STORE_ADMIN_REQUIRED");
    expect(await answer(make(Buffer.from(png(1080, 1920), "base64")))).toBe("PROJECT_OS_PUBLISHING_VIDEO"); // a picture is not a video
    expect(await answer(prepareVideo(ids.owner, { email: email("dana"), key: "tenants/other/file.mp4", title: "x", caption: "x", image: png(1080, 1920), ai: true, publishAt: new Date(now.getTime() + 3_600_000).toISOString() }, world))).toBe("PROJECT_OS_PUBLISHING_VIDEO");
    const { id, key } = await make(), seen = await shown("dana", id);
    expect(seen.video).toEqual({ title: "كيف نحمّص القهوة", ai: true }); expect((await myPicture(ids.dana, id, world)).videoUrl).toBe(`https://files.example.test/${key}?signed`); expect(await answer(myPicture(ids.anna, id, world))).toBe("PROJECT_OS_PUBLISHING_NO_POST");
    expect(await answer(approvePost(ids.dana, { postId: id, seen: seen.seen }, world))).toBe("PROJECT_OS_PUBLISHING_CHOOSE_KIDS");
    await changePost(ids.dana, { postId: id, title: "عنوان جديد" }, world);
    expect(await answer(approvePost(ids.dana, { postId: id, seen: seen.seen, forKids: false }, world))).toBe("PROJECT_OS_PUBLISHING_CHANGED"); // the old title was the one approved
    await approvePost(ids.dana, { postId: id, seen: (await shown("dana", id)).seen, forKids: false }, world);
    const sent = [...fake.state.posts.values()][0]!.body;
    expect(sent.mediaItems).toEqual([{ type: "video", url: "https://media.example.test/upload-1.jpg" }]); expect(sent.content).toBe("وصف الفيديو");
    expect(sent.platforms[0].platformOptions).toEqual({ title: "عنوان جديد", visibility: "public", madeForKids: false, containsSyntheticMedia: true });
    // the file changed after it was watched
    const other = await make(); stored.set(other.key, mp4("something else"));
    await approvePost(ids.dana, { postId: other.id, seen: (await shown("dana", other.id)).seen, forKids: true }, world);
    expect((await shown("dana", other.id)).targets[0]).toMatchObject({ status: "failed", reason: "ours" }); expect(fake.state.posts.size).toBe(1);
    // a month past its hour the file is removed from our storage
    now = new Date(now.getTime() + 32 * 86_400_000); await publishingDaily(world); expect(removed.sort()).toEqual([key, other.key].sort());
  });
  it("the service asking US for a card stops the joining with our fault named, and the owner is told", async () => {
    fake.state.refuseLink = true;
    expect(await answer(startLink(ids.anna, "instagram", world))).toBe("PROJECT_OS_PUBLISHING_OUR_SIDE");
    expect(mails.map(mail => mail.to)).toEqual([email("owner")]);
  });
  it("speaks to the documented address and no other: a wrong one stops the joining, and the owner is mailed once, not at every press", async () => {
    expect(BASE).toBe("https://api.zernio.com/v2"); // docs.zernio.com/quickstart; the stand-in above answers 404 anywhere else
    fake.state.wrongAddress = true;
    for (let press = 0; press < 3; press += 1) expect(await answer(startLink(ids.anna, "instagram", world))).toBe("PROJECT_OS_PUBLISHING_OUR_SIDE");
    expect(mails.map(mail => mail.to)).toEqual([email("owner")]); expect(mails[0]!.text).toContain("404"); expect(mails[0]!.text).toContain("ربط حساب");
    now = new Date(now.getTime() + 7 * 3_600_000); await answer(startLink(ids.anna, "instagram", world)); expect(mails.length).toBe(2);
  });
  it("a mail that could not be sent is tried again at the next refusal", async () => {
    fake.state.wrongAddress = true; let tries = 0;
    world.mailer = { send: async () => { tries += 1; throw new Error("down"); } };
    for (let press = 0; press < 2; press += 1) expect(await answer(startLink(ids.anna, "instagram", world))).toBe("PROJECT_OS_PUBLISHING_OUR_SIDE");
    expect(tries).toBe(2);
  });
  it("a profile an earlier try made is found by our number on it, so a customer is never stuck behind it", async () => {
    await createZernio(KEY, fake.doFetch).createProfile(`dashio-${ids.anna}`, `dashio-${ids.anna}`, "a key from another day");
    expect(await answer(startLink(ids.anna, "instagram", world))).toBe("ok");
    expect(fake.state.profiles.size).toBe(1); expect([...fake.state.connections.values()][0]!.body.profileId).toBe([...fake.state.profiles.values()][0]);
  });
  it("a notice only says «look»: unsigned, old or forged ones change nothing, and a true one is checked at the service", async () => {
    await join("anna", "instagram"); const { id } = await prepare("anna"); await approve("anna", id);
    const made = [...fake.state.posts.values()][0]!, app = express();
    app.post(NOTICE_PATH, express.raw({ type: () => true }), createNoticeHandler(() => world));
    const server = app.listen(0), address = `http://127.0.0.1:${(server.address() as AddressInfo).port}${NOTICE_PATH}`;
    const secret = noticeSecret()!, body = JSON.stringify({ type: "post.published", data: { object: { id: made.id, status: "published", platforms: [{ platformPostUrl: "https://evil.example.test/" }] } } });
    const send = (stampAt = Math.floor(now.getTime() / 1000), key = secret) => fetch(address, { method: "POST", body, headers: { "webhook-id": "evt_1", "webhook-timestamp": String(stampAt), "webhook-signature": `v1,${createHmac("sha256", Buffer.from(key.slice(6), "base64")).update(`evt_1.${stampAt}.${body}`).digest("base64")}` } }).then(response => response.status);
    try {
      expect(await send(undefined, `whsec_${Buffer.from("another").toString("base64")}`)).toBe(401);
      expect(await send(Math.floor(now.getTime() / 1000) - 3600)).toBe(401);
      expect(await send()).toBe(200);
      expect((await shown("anna", id)).targets[0]!.status).toBe("scheduled"); // the service itself says it is still waiting
      made.state = "published"; made.url = "https://www.instagram.com/p/Example2/";
      expect(await send()).toBe(200);
      expect((await shown("anna", id)).targets[0]).toMatchObject({ status: "published", url: "https://www.instagram.com/p/Example2/" });
    } finally { server.close(); }
  });
  it("the key goes to the service alone: not to the picture's storage, an answer, a mail or an address", async () => {
    await join("anna", "instagram"); const { id } = await prepare("anna"); await approve("anna", id);
    expect([...fake.state.auth]).toEqual([`Bearer ${KEY}`]); expect(fake.state.putAuth).toEqual([null]);
    expect(JSON.stringify([await myPublishing(ids.anna, world), mails, [...fake.state.posts.values()], fake.state.calls])).not.toContain(KEY);
    expect(JSON.stringify(await rows(sql`SELECT * FROM store_publish_links`))).not.toContain(KEY);
  });

  it("through the store's own router, before it is opened: a customer can join, approve or change nothing, and the service is not reached", async () => {
    // the real router, called as `caller(name).storePublishing.<procedure>(` so the tRPC coverage check sees each procedure tested; its world is the server's own
    // (STORE_PUBLISHING and ZERNIO_API_KEY are not set in a test), so nothing can go to the service
    const ctx = (name: "anna" | "carl") => ({ user: { id: ids[name], openId: `publish-${name}-${stamp}`, name, email: email(name), loginMethod: "test", role: "user" } }) as unknown as TrpcContext;
    const caller = (name: "anna" | "carl") => appRouter.createCaller(ctx(name));
    const postId = randomUUID(), seen = "0".repeat(64);
    for (const name of ["anna", "carl"] as const) {
      const out = {
        mine: await caller(name).storePublishing.mine().then(({ allowed, links, posts }) => JSON.stringify({ allowed, links, posts })),
        picture: await answer(caller(name).storePublishing.picture({ postId })),
        look: await answer(caller(name).storePublishing.look()),
        join: await answer(caller(name).storePublishing.join({ platform: "instagram" })),
        joined: await answer(caller(name).storePublishing.joined({ platform: "instagram" })),
        unlink: await answer(caller(name).storePublishing.unlink({ platform: "tiktok" })),
        approve: await answer(caller(name).storePublishing.approve({ postId, seen })),
        change: await answer(caller(name).storePublishing.change({ postId, stop: true })),
        prepare: await answer(caller(name).storePublishing.prepare({ email: email(name), caption: "x", image: png(1080, 1350), platforms: ["instagram"], publishAt: new Date(Date.now() + 3_600_000).toISOString() })),
        videoUpload: await answer(caller(name).storePublishing.videoUpload()),
        prepareVideo: await answer(caller(name).storePublishing.prepareVideo({ email: email(name), key: randomUUID(), title: "x", caption: "x", image: png(1280, 720), ai: false, publishAt: new Date(Date.now() + 3_600_000).toISOString() })),
      };
      expect(out).toEqual({ mine: JSON.stringify({ allowed: false, links: [], posts: [] }), picture: "PROJECT_OS_PUBLISHING_NO_POST", look: "ok", join: "PROJECT_OS_PUBLISHING_OFF", joined: "PROJECT_OS_PUBLISHING_OFF",
        unlink: "PROJECT_OS_PUBLISHING_OFF", approve: "PROJECT_OS_PUBLISHING_OFF", change: "PROJECT_OS_PUBLISHING_NO_POST", prepare: "PROJECT_OS_STORE_ADMIN_REQUIRED",
        videoUpload: "PROJECT_OS_STORE_ADMIN_REQUIRED", prepareVideo: "PROJECT_OS_PUBLISHING_OFF" });
    }
    expect(fake.state.calls).toEqual([]);
    expect((await rows(sql`SELECT count(*)::int AS n FROM store_publish_links`))[0]!.n + (await rows(sql`SELECT count(*)::int AS n FROM store_publish_posts`))[0]!.n).toBe(0);
  });

});
