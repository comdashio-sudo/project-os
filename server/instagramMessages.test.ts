import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createApp } from "./_core/app";
import { answerMessage, buildMessageMail, incomingMessages, instagramApi, instagramConfig, resetInstagramForTests, signatureOf, signedByMeta, type Incoming, type Instagram, type Said } from "./instagramMessages";
import { CHAT_LABEL, replyToMessage } from "../shared/messageReply";

// Every message, name and number here is made up.
const NOW = Date.parse("2026-12-28T12:00:00Z"), OWN = "17840000000000001", CUSTOMER = "900000000000001";
const message = (over: Partial<Incoming> = {}): Incoming => ({ id: "mid.1", from: CUSTOMER, text: "ابي فيديو اعلان لمطعمي", readable: true, at: NOW - 5_000, ...over });
const notice = (messaging: unknown[], object = "instagram") => ({ object, entry: [{ id: OWN, time: NOW, messaging }] });
const event = (over: Record<string, unknown> = {}, from = CUSTOMER) => ({ sender: { id: from }, recipient: { id: OWN }, timestamp: NOW, message: { mid: "mid.1", text: "ابي فيديو", ...over } });

function world(said: Said[] = []) {
  const sent: { to: string; text: string }[] = [], mails: ReturnType<typeof buildMessageMail>[] = [];
  const api: Instagram = { history: async () => said, send: async (to, text) => { sent.push({ to, text }); }, username: async () => "sample.buyer" };
  return { sent, mails, api, deps: { api, rows: async () => [], mail: async (build: (to: string) => ReturnType<typeof buildMessageMail>) => { mails.push(build("o@example.com")); }, now: () => NOW } };
}
beforeEach(() => resetInstagramForTests());

describe("which messages are answered", () => {
  it("takes a customer's message and leaves out our own, deleted ones, reactions, read receipts and other objects", () => {
    expect(incomingMessages(notice([event()]))).toEqual([{ id: "mid.1", from: CUSTOMER, text: "ابي فيديو", readable: true, at: NOW }]);
    expect(incomingMessages(notice([event({ is_echo: true }, OWN), event({}, OWN), event({ is_deleted: true }), { sender: { id: CUSTOMER }, reaction: { mid: "x" } }, { sender: { id: CUSTOMER }, read: { mid: "x" } }]))).toEqual([]);
    expect(incomingMessages(notice([event()], "page"))).toEqual([]);
    for (const broken of [null, 5, "x", [], {}, { object: "instagram" }, { object: "instagram", entry: [null, { messaging: [null, {}] }] }]) expect(incomingMessages(broken)).toEqual([]);
    expect(incomingMessages(notice([event({ text: undefined, attachments: [{ type: "image" }] })]))[0]).toMatchObject({ readable: false, text: "" });
  });
  it("answers once: a copy of the notice, on this instance or on a new one, sends nothing", async () => {
    const one = world();
    expect(await answerMessage(message(), one.deps)).toBe("answered"); expect(await answerMessage(message(), one.deps)).toBe("already");
    expect(one.sent).toHaveLength(1); expect(one.mails).toHaveLength(1);
    resetInstagramForTests(); // another instance, which remembers nothing: the conversation tells it
    const two = world([{ id: "mid.1", ours: false, text: message().text, at: NOW - 5_000 }, { id: "mid.2", ours: true, text: one.sent[0].text, at: NOW - 2_000 }]);
    expect(await answerMessage(message(), two.deps)).toBe("already"); expect(two.sent).toEqual([]); expect(two.mails).toEqual([]);
  });
  it("answers the next message of the same customer, with no second mail for the same enquiry", async () => {
    const before = replyToMessage("ابي فيديو").text;
    const w = world([{ id: "mid.0", ours: false, text: "ابي فيديو", at: NOW - 60_000 }, { id: "mid.0b", ours: true, text: before, at: NOW - 55_000 }, { id: "mid.1", ours: false, text: "كم السعر", at: NOW - 5_000 }]);
    expect(await answerMessage(message({ text: "كم سعر الفيديو" }), w.deps)).toBe("answered"); expect(w.sent).toHaveLength(1); expect(w.mails).toEqual([]);
  });
  it("stays quiet while one of us is talking, and comes back a day later", async () => {
    const person = (at: number) => [{ id: "p", ours: true, text: "أهلاً، أرسل لي الملف", at }, { id: "mid.1", ours: false, text: "تم", at: NOW - 5_000 }];
    const w = world(person(NOW - 3_600_000));
    expect(await answerMessage(message(), w.deps)).toBe("person_talking"); expect(w.sent).toEqual([]);
    resetInstagramForTests();
    const later = world(person(NOW - 25 * 3_600_000));
    expect(await answerMessage(message(), later.deps)).toBe("answered");
  });
  it("sends the customer nothing it is not sure of: an unread conversation goes to the owner by mail", async () => {
    const w = world(); w.api.history = async () => { throw new Error("instagram answered 500"); };
    expect(await answerMessage(message(), w.deps)).toBe("unread"); expect(w.sent).toEqual([]); expect(w.mails[0].text).toContain("لم يصله رد");
    resetInstagramForTests();
    const refused = world(); refused.api.send = async () => { throw new Error("instagram answered 403"); };
    expect(await answerMessage(message(), refused.deps)).toBe("not_sent"); expect(refused.mails[0].subject).toContain("لم يُرد عليها");
  });
  it("leaves an old notice, and a customer or a bot that writes without end", async () => {
    const w = world();
    expect(await answerMessage(message({ at: NOW - 30 * 3_600_000 }), w.deps)).toBe("old");
    const outcomes: string[] = [];
    for (let at = 0; at < 12; at++) outcomes.push(await answerMessage(message({ id: `m${at}`, text: "قطط" }), w.deps));
    expect(outcomes.filter(one => one === "answered")).toHaveLength(8); expect(outcomes.slice(8).every(one => one === "too_many")).toBe(true); expect(w.mails.length).toBeLessThanOrEqual(3);
  });
  it("still answers when the mail fails", async () => {
    const w = world(); expect(await answerMessage(message(), { ...w.deps, mail: async () => { throw new Error("smtp"); } })).toBe("answered"); expect(w.sent).toHaveLength(1);
  });
});

describe("the owner's mail", () => {
  it("names the channel, the service and the next step, escapes what was written, and drops a card number", async () => {
    const w = world();
    await answerMessage(message({ text: "ابي فيديو <b>الآن</b> 4111 1111 1111 1111" }), w.deps);
    expect(w.mails[0].subject).toContain("رد عليها المساعد: فيديو"); expect(w.mails[0].text).toContain("القناة: إنستغرام"); expect(w.mails[0].text).toContain("@sample.buyer");
    expect(w.mails[0].text).not.toContain("4111"); expect(w.mails[0].html).not.toContain("<b>");
  });
  it("says when a person is needed", async () => {
    const w = world(); await answerMessage(message({ text: "دفعت لكم امس وما وصلني شي" }), w.deps);
    expect(w.mails[0].subject).toContain("تحتاج رداً منا");
  });
});

describe("Meta's calls", () => {
  const answers = (...bodies: unknown[]) => { const calls: { url: string; init: RequestInit }[] = []; const call = (async (url: string, init: RequestInit) => { calls.push({ url, init }); return new Response(JSON.stringify(bodies.shift() ?? {}), { status: 200 }); }) as unknown as typeof fetch; return { calls, call }; };
  it("reads the conversation and tells our messages from theirs; the token is in the header only", async () => {
    const { calls, call } = answers({ data: [{ id: "conv1" }] }, { messages: { data: [{ id: "b", created_time: "2026-12-28T12:00:05+0000", from: { id: OWN }, message: "رد" }, { id: "a", created_time: "2026-12-28T12:00:00+0000", from: { id: CUSTOMER }, message: "سؤال" }] } });
    expect(await instagramApi("made-up-token", call).history(CUSTOMER)).toEqual([{ id: "b", ours: true, text: "رد", at: NOW + 5_000 }, { id: "a", ours: false, text: "سؤال", at: NOW }]);
    for (const { url, init } of calls) { expect(url.startsWith("https://graph.instagram.com/")).toBe(true); expect(url).not.toContain("made-up-token"); expect((init.headers as Record<string, string>).Authorization).toBe("Bearer made-up-token"); }
  });
  it("fails, and does not guess, when Meta refuses or has no such conversation", async () => {
    await expect(instagramApi("t", (async () => new Response("{}", { status: 400 })) as unknown as typeof fetch).send(CUSTOMER, "x")).rejects.toThrow("400");
    await expect(instagramApi("t", answers({ data: [] }).call).history(CUSTOMER)).rejects.toThrow();
  });
});

describe("the address, over HTTP", () => {
  let server: Server, base = ""; const SECRET = "made-up-secret", VERIFY = "made-up-verify";
  beforeEach(async () => { const { app, finish } = createApp({ production: false, apiRequestsPerMinute: 100_000, registerAuth: () => undefined }); finish(app); server = createServer(app); await new Promise<void>(done => server.listen(0, "127.0.0.1", done)); base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/instagram/webhook`; });
  afterEach(async () => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); await new Promise(done => server.close(done)); });
  const post = (body: string, signature?: string) => fetch(base, { method: "POST", headers: { "Content-Type": "application/json", ...(signature ? { "X-Hub-Signature-256": signature } : {}) }, body });
  const setUp = (on: string) => { vi.stubEnv("INSTAGRAM_APP_SECRET", SECRET); vi.stubEnv("INSTAGRAM_VERIFY_TOKEN", VERIFY); vi.stubEnv("INSTAGRAM_ACCESS_TOKEN", "made-up-token"); vi.stubEnv("INSTAGRAM_REPLIES", on); };

  it("does not exist until it is set up", async () => { expect((await post("{}")).status).toBe(404); expect((await fetch(`${base}?hub.mode=subscribe`)).status).toBe(404); expect(instagramConfig({} as NodeJS.ProcessEnv)).toBeNull(); });
  it("gives Meta its challenge only with our own token", async () => {
    setUp("off");
    const asked = (token: string) => fetch(`${base}?hub.mode=subscribe&hub.verify_token=${token}&hub.challenge=1158201444`);
    const good = await asked(VERIFY); expect(good.status).toBe(200); expect(await good.text()).toBe("1158201444"); expect((await asked("wrong")).status).toBe(403);
  });
  it("refuses an unsigned call, a wrong signature and a changed body, and calls nobody", async () => {
    setUp("on"); const real = fetch, out = vi.fn(); vi.stubGlobal("fetch", ((url: string, init?: RequestInit) => (String(url).startsWith("http://127.0.0.1") ? real(url, init) : out(url))) as typeof fetch);
    const body = JSON.stringify(notice([event()])), good = signatureOf(Buffer.from(body), SECRET);
    for (const signature of [undefined, "sha256=00", signatureOf(Buffer.from(body), "another")]) expect((await post(body, signature)).status).toBe(401);
    expect((await post(body.replace("mid.1", "mid.9"), good)).status).toBe(401); expect(out).not.toHaveBeenCalled();
    expect(signedByMeta({ parsed: true }, good, SECRET)).toBe(false);
  });
  it("switched off, a signed message is taken and nothing is sent; switched on, the customer is answered once", async () => {
    const real = fetch, posts: string[] = [];
    vi.stubGlobal("fetch", (async (url: string, init?: RequestInit) => {
      if (String(url).startsWith("http://127.0.0.1")) return real(url, init);
      if (init?.method === "POST") { posts.push(String(init.body)); return new Response("{}", { status: 200 }); }
      return new Response(JSON.stringify(String(url).includes("/me/conversations") ? { data: [{ id: "c1" }] } : String(url).includes("username") ? { username: "sample" } : { messages: { data: [] } }), { status: 200 });
    }) as typeof fetch);
    const at = Date.now(), body = JSON.stringify(notice([{ ...event(), timestamp: at }])), signature = signatureOf(Buffer.from(body), SECRET);
    setUp("off"); expect((await post(body, signature)).status).toBe(200); expect(posts).toEqual([]);
    setUp("yes"); expect((await post(body, signature)).status).toBe(200); expect(posts).toEqual([]); // only the exact word turns it on
    setUp("on"); for (let copy = 0; copy < 3; copy++) expect((await post(body, signature)).status).toBe(200);
    expect(posts).toHaveLength(1); expect(JSON.parse(posts[0])).toMatchObject({ recipient: { id: CUSTOMER } }); expect(JSON.parse(posts[0]).message.text.startsWith(CHAT_LABEL.ar)).toBe(true);
  });
});
