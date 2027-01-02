import { randomUUID } from "node:crypto";
import type { PublishApp } from "../shared/publishApps";
import { logInfo } from "./_core/logger";

/**
 * The publishing service (Zernio, docs.zernio.com v2, read 2027-01-02) as this store uses it: one profile per customer, publishing permission only, one image
 * post per platform, sent ahead with its hour. The key is ZERNIO_API_KEY, read here at each call and never logged, returned or kept anywhere else.
 * Every write, a removal too, carries an Idempotency-Key, so an answer that got lost can be asked for again and is the same thing, never a second one.
 */
/** docs.zernio.com/quickstart and openapi-v2.json `servers`. (zernio.com/api answers v1 only: a v2 path there is a 404.) */
export const BASE = "https://api.zernio.com/v2";
const TIMEOUT_MS = 20_000, VIDEO_TIMEOUT_MS = 90_000;
const FILE_NAMES: Record<string, string> = { "image/png": "post.png", "image/jpeg": "post.jpg", "video/mp4": "post.mp4" };

export type PublishPlatform = PublishApp;
/** unsure: the request may or may not have arrived (no answer, a timeout, the service's own error): only the same key may be tried again. */
export class ZernioError extends Error {
  constructor(readonly status: number, readonly code: string, readonly unsure: boolean, readonly details: Record<string, unknown> = {}) { super(`PUBLISH_SERVICE_${status}_${code}`); }
}
type Json = Record<string, unknown>;
type Fetch = typeof fetch;
const text = (value: unknown) => (typeof value === "string" && value ? value : null);
const object = (value: unknown): Json => (value && typeof value === "object" && !Array.isArray(value) ? (value as Json) : {});
const list = (value: unknown): Json[] => (Array.isArray(value) ? value.map(object) : []);

export const zernioKey = (env: NodeJS.ProcessEnv = process.env) => env.ZERNIO_API_KEY?.trim() || null;

export type PostState = "scheduled" | "published" | "failed" | "cancelled";
export type PublishedPost = { id: string; state: PostState; url: string | null; errorCode: string | null; errorText: string; externalId: string | null };

/** One post of ours has one platform line; its state is that line's. */
function readPost(body: Json, accountId: string): PublishedPost {
  const leg = list(body.platforms).find(item => text(item.accountId) === accountId) ?? list(body.platforms)[0] ?? {};
  const state = text(leg.status) ?? text(body.status) ?? "";
  const error = object(leg.error), platformError = object(leg.platformError);
  const url = text(leg.platformPostUrl);
  return {
    id: text(body.id) ?? "",
    state: state === "published" ? "published" : state === "failed" ? "failed" : state === "cancelled" ? "cancelled" : "scheduled",
    url: url && /^https:\/\/([a-z0-9-]+\.)*(instagram|tiktok|facebook|youtube)\.com\//i.test(url) ? url.slice(0, 500) : null,
    errorCode: text(error.code), errorText: `${text(error.message) ?? ""} ${text(platformError.message) ?? ""} ${text(platformError.code) ?? ""}`.trim().slice(0, 400),
    externalId: text(body.externalId),
  };
}

export type Joined = { status: string; accountId: string | null; pages: { id: string; name: string }[] };
function joinedFrom(body: Json): Joined {
  const accounts = Array.isArray(body.accountIds) ? body.accountIds : [];
  const pages = list(body.options).filter(item => item.kind === "page").flatMap(item => { const id = text(item.id), name = text(item.name); return id && name ? [{ id, name: name.slice(0, 120) }] : []; });
  return { status: text(body.status) ?? "failed", accountId: text(accounts[0]), pages };
}

export function createZernio(key: string, doFetch: Fetch = fetch) {
  async function call(method: string, path: string, body?: Json, idempotencyKey?: string): Promise<Json> {
    let response: Response, answer: Json;
    try {
      response = await doFetch(`${BASE}${path}`, {
        method, redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { Authorization: `Bearer ${key}`, Accept: "application/json", ...(body ? { "Content-Type": "application/json" } : {}), ...(method === "GET" ? {} : { "Idempotency-Key": idempotencyKey ?? randomUUID() }) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      answer = object(await response.json().catch(() => ({})));
    } catch { throw new ZernioError(0, "no_answer", true); }
    // a 2xx whose body could not be read is also unsure: the same key reads it again
    if (response.ok) { if (method !== "DELETE" && !Object.keys(answer).length) throw new ZernioError(response.status, "empty_answer", true); return answer; }
    const error = object(answer.error);
    const code = (text(error.code) ?? "unknown").replace(/[^a-z0-9_]/gi, "").slice(0, 60) || "unknown";
    const unsure = response.status >= 500 || response.status === 408 || response.status === 429 || code === "idempotency_conflict";
    logInfo("publishing.service_refused", { method, path: path.split("?")[0]!.replace(/\/[A-Za-z0-9_-]{16,}/g, "/…"), status: response.status, code });
    throw new ZernioError(response.status, code, unsure, { ...object(error.details), message: text(error.message) ?? "" });
  }

  return {
    async createProfile(name: string, externalId: string, idempotencyKey: string): Promise<string> {
      let id: string | null;
      try { id = text((await call("POST", "/profiles", { name, externalId, timezone: "Asia/Riyadh" }, idempotencyKey)).id); } catch (error) {
        // made by an earlier try whose next step failed (a key is remembered for a day only): it is the same customer's, found by our own number on it
        if (!(error instanceof ZernioError && (error.code === "profile_external_id_conflict" || error.code === "profile_name_conflict"))) throw error;
        id = text(list((await call("GET", `/profiles?externalId=${encodeURIComponent(externalId)}`)).data).find(item => item.externalId === externalId)?.id);
      }
      if (!id) throw new ZernioError(200, "no_profile", true);
      return id;
    },
    /** The official consent page's address, asking for publishing only. */
    async startConnection(platform: PublishPlatform, profileId: string, redirectUrl: string, idempotencyKey: string): Promise<{ id: string; authUrl: string }> {
      const body = await call("POST", "/connections", { platform, profileId, redirectUrl, scopes: ["posting"] }, idempotencyKey);
      const id = text(body.id), authUrl = text(body.authUrl);
      if (!id || !authUrl || !authUrl.startsWith("https://")) throw new ZernioError(200, "no_consent_page", true);
      return { id, authUrl };
    },
    /** «awaiting_selection»: Facebook joined a person who manages several Pages, and waits for which one (`pages`). */
    async readConnection(id: string): Promise<Joined> { return joinedFrom(await call("GET", `/connections/${encodeURIComponent(id)}`)); },
    async choosePage(id: string, pageId: string, idempotencyKey: string): Promise<Joined> { return joinedFrom(await call("POST", `/connections/${encodeURIComponent(id)}/complete`, { optionIds: [pageId] }, idempotencyKey)); },
    async accountHealth(accountId: string): Promise<{ handle: string | null; platform: string | null; canPost: boolean; needsReconnect: boolean }> {
      const body = await call("GET", `/accounts/${encodeURIComponent(accountId)}/health`);
      return { handle: text(body.username)?.slice(0, 120) ?? null, platform: text(body.platform), canPost: body.canPost !== false, needsReconnect: body.needsReconnect === true || body.tokenValid === false };
    },
    async disconnect(accountId: string): Promise<void> {
      try { await call("DELETE", `/accounts/${encodeURIComponent(accountId)}`); } catch (error) { if (!(error instanceof ZernioError && error.status === 404)) throw error; }
    },
    /** What TikTok lets this account choose for «who may see it», shown to the customer exactly as TikTok names it. */
    async tiktokChoices(accountId: string): Promise<string[]> {
      const body = await call("GET", `/accounts/${encodeURIComponent(accountId)}/publishing-limits?mediaType=photo`);
      return list(body.privacyLevels).map(item => text(item.value)).filter((value): value is string => Boolean(value && /^[A-Z_]{3,40}$/.test(value)));
    },
    async uploadMedia(bytes: Buffer, contentType: string, idempotencyKey: string): Promise<string> {
      const started = await call("POST", "/media/uploads", { filename: FILE_NAMES[contentType] ?? "post.jpg", contentType, size: bytes.length }, idempotencyKey);
      const id = text(started.id), uploadUrl = text(started.uploadUrl), url = text(started.url);
      if (!id || !uploadUrl?.startsWith("https://") || !url?.startsWith("https://")) throw new ZernioError(200, "no_upload", true);
      let put: Response;
      // the signed address is the only authority here: our key is not sent to the storage host
      try { put = await doFetch(uploadUrl, { method: "PUT", headers: { "Content-Type": contentType }, body: new Uint8Array(bytes), redirect: "error", signal: AbortSignal.timeout(contentType === "video/mp4" ? VIDEO_TIMEOUT_MS : TIMEOUT_MS) }); } catch { throw new ZernioError(0, "upload_no_answer", true); }
      if (!put.ok) throw new ZernioError(put.status, "upload_refused", true);
      await call("POST", `/media/uploads/${encodeURIComponent(id)}/complete`, {}, `${idempotencyKey}-done`);
      return url;
    },
    async createPost(input: { key: string; platform: PublishPlatform; accountId: string; caption: string; mediaUrl: string; publishAt: Date; tiktokPrivacy: string | null; video?: { title: string; forKids: boolean; ai: boolean } | null }): Promise<PublishedPost> {
      const firstLine = input.caption.split("\n").map(line => line.trim()).find(Boolean) ?? input.caption;
      const body = await call("POST", "/posts", {
        content: input.platform === "tiktok" ? firstLine.slice(0, 90) : input.caption,
        mediaItems: [{ type: input.video ? "video" : "image", url: input.mediaUrl }],
        platforms: [{
          platform: input.platform, accountId: input.accountId,
          // the customer's own choice of who sees it, and «your business» as TikTok asks a shop to say; no music is added to a post nobody heard
          ...(input.platform === "tiktok" ? { platformOptions: { privacyLevel: input.tiktokPrivacy, allowComment: true, photoCoverIndex: 0, description: input.caption, autoAddMusic: false, commercialContentType: "brand_organic", contentPreviewConfirmed: true, expressConsentGiven: true } } : {}),
          // YouTube: the channel owner's own answer on children, and our plain word that it was made with AI
          ...(input.video ? { platformOptions: { title: input.video.title, visibility: "public", madeForKids: input.video.forKids, containsSyntheticMedia: input.video.ai } } : {}),
        }],
        scheduledFor: input.publishAt.toISOString(), timezone: "Asia/Riyadh", externalId: input.key,
      }, input.key);
      const post = readPost(body, input.accountId);
      if (!post.id) throw new ZernioError(200, "no_post", true);
      return post;
    },
    async readPost(id: string, accountId: string): Promise<PublishedPost> { return readPost(await call("GET", `/posts/${encodeURIComponent(id)}`), accountId); },
    /** true: it will not go out. false: it is already out (or going), so it can't be called back from here. */
    async cancelPost(id: string): Promise<boolean> {
      try { await call("DELETE", `/posts/${encodeURIComponent(id)}`); return true; } catch (error) {
        if (error instanceof ZernioError && error.status === 404) return true;
        if (error instanceof ZernioError && !error.unsure && [400, 409, 422].includes(error.status)) return false;
        throw error;
      }
    },
    async ensureWebhook(url: string, secret: string, events: string[]): Promise<void> {
      const found = list((await call("GET", "/webhooks?limit=100")).data).some(item => text(item.url) === url && item.isActive !== false);
      if (!found) await call("POST", "/webhooks", { name: "DASHIO store", url, events, secret, isActive: true }, `dashio-webhook-${Date.now()}`);
    },
  };
}
export type Zernio = ReturnType<typeof createZernio>;
