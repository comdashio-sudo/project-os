// Owner, 2027-01-02 («لازم مغناطيس ينشر المنشورات بعد موافقة العميل»): a customer of the marketing worker joins their own Instagram and TikTok once, approves a
// post, and it goes out at its hour; then the page shows «published» with the link, or a plain reason.
//
// The rules, all decided on the server:
//   · nothing leaves without the customer's own approval of exactly what they saw: the approval names the post's fingerprint (text, pictures, hour, platforms),
//     the database refuses an approval of another one, and a change of any of them takes the approval back;
//   · never twice: one line per platform and version of a post (a unique index), claimed before it is sent, and its id is the service's idempotency key, so a
//     lost answer is asked for again and is the same post. A post whose fate stays unknown past its hour is said so, never sent again;
//   · an approved post is handed over at once with its hour, so the hour does not depend on a job of ours; changing or stopping it calls it back first;
//   · every procedure reads and writes only the signed-in person's rows. Only the store's owner prepares a post for somebody, and even he cannot approve it for them;
//   · joining happens on the platform's official page with publishing permission only. No password or access token passes through here;
//   · without ZERNIO_API_KEY, or before the owner opens it (STORE_PUBLISHING=1), only he can use it, for the trial on DASHIO's own accounts.
import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import type { Request, Response } from "express";
import { getDb } from "./_core/database";
import { ENV } from "./_core/env";
import type { Mailer } from "./_core/auth/mailer";
import { logError, logInfo } from "./_core/logger";
import { mailerFromEnv } from "./emailNotifications";
import { storeBaseUrl } from "./storeMoyasar";
import { createZernio, zernioKey, ZernioError, type PublishedPost, type PublishPlatform, type Zernio } from "./zernioClient";

export const PUBLISH_PAGE = "/my-posts";
export const PUBLISH_IMAGE_MAX_BYTES = 4 * 1024 * 1024;
const MINUTE = 60_000, DAY = 86_400_000;
/** A post is handed over at least this long before its hour, and at most this far ahead. */
const LEAD_MS = 2 * MINUTE, AHEAD_MS = 60 * DAY;
/** A line left «sending» this long lost its server: it may be asked for again with the same key. */
const STUCK_MS = 3 * MINUTE;
/** Past its hour by this much, a post that never got an answer is not sent any more. */
const LATE_MS = 60 * MINUTE;
const PAID_DAYS = 38; // a paid month and the first month's free week

const refuse = (code: "BAD_REQUEST" | "FORBIDDEN" | "CONFLICT" | "NOT_FOUND" | "PRECONDITION_FAILED", message: string) => new TRPCError({ code, message });
const rowsOf = <T>(result: unknown): T[] => ((result as { rows?: T[] }).rows ?? (result as T[]));
async function database() { const db = await getDb(); if (!db) throw new Error("Database connection is not available"); return db; }
type Db = Awaited<ReturnType<typeof database>>;
type Runner = Pick<Db, "execute">;
type Clock = () => Date;
/** What the outside world is, so a test can put a stand-in for each. */
export type PublishingWorld = { service: Zernio | null; mailer: Mailer | null; now: Clock; baseUrl: string; ownerEmail: string | null; open: boolean };
export function publishingWorld(env: NodeJS.ProcessEnv = process.env): PublishingWorld {
  const key = zernioKey(env);
  return { service: key ? createZernio(key) : null, mailer: mailerFromEnv(), now: () => new Date(Date.now()), baseUrl: storeBaseUrl(env), ownerEmail: env.OWNER_EMAIL?.trim() || null, open: env.STORE_PUBLISHING === "1" };
}
const serviceOf = (world: PublishingWorld) => { if (!world.service) throw refuse("PRECONDITION_FAILED", "PROJECT_OS_PUBLISHING_OFF"); return world.service; };

/** Who may join accounts and approve: the store's owner (the trial), and a customer whose marketing month is paid and running, once it is open. */
async function mayPublish(runner: Runner, userId: number, world: PublishingWorld): Promise<boolean> {
  const [me] = rowsOf<{ role: string }>(await runner.execute(sql`SELECT role::text AS role FROM users WHERE id = ${userId}`));
  if (me?.role === "admin") return true;
  if (!world.open) return false;
  const since = new Date(world.now().getTime() - PAID_DAYS * DAY), yearSince = new Date(world.now().getTime() - 373 * DAY);
  const [paid] = rowsOf(await runner.execute(sql`SELECT 1 FROM store_service_orders WHERE user_id = ${userId} AND status = 'paid' AND sku LIKE 'MARKETING\\_%'
    AND paid_at >= (CASE WHEN sku LIKE '%\\_YEAR' THEN ${yearSince.toISOString()}::timestamptz ELSE ${since.toISOString()}::timestamptz END) LIMIT 1`));
  return Boolean(paid);
}
async function assertMayPublish(runner: Runner, userId: number, world: PublishingWorld) { if (!(await mayPublish(runner, userId, world))) throw refuse("FORBIDDEN", "PROJECT_OS_PUBLISHING_NOT_YOURS"); }

// ---- joining an account
type Link = { id: string; user_id: number; platform: PublishPlatform; profile_id: string; connection_id: string | null; account_id: string | null; handle: string | null; status: "linking" | "linked" | "broken" | "unlinked" };
const linkOf = async (runner: Runner, userId: number, platform: PublishPlatform) =>
  rowsOf<Link>(await runner.execute(sql`SELECT * FROM store_publish_links WHERE user_id = ${userId} AND platform = ${platform} AND status <> 'unlinked'`))[0];

/** The address of the platform's official consent page for this customer. Nothing is joined until they agree there and come back. */
export async function startLink(userId: number, platform: PublishPlatform, world = publishingWorld()): Promise<{ consentUrl: string }> {
  const db = await database(), service = serviceOf(world);
  await assertMayPublish(db, userId, world);
  if (!/^https:\/\//.test(world.baseUrl)) throw refuse("PRECONDITION_FAILED", "PROJECT_OS_PUBLISHING_OFF");
  const current = await linkOf(db, userId, platform);
  if (current?.status === "linked") throw refuse("CONFLICT", "PROJECT_OS_PUBLISHING_ALREADY_LINKED");
  // one profile per customer at the service, for ever: its name is a number of ours, never the person's name or e-mail
  const [known] = rowsOf<{ profile_id: string }>(await db.execute(sql`SELECT profile_id FROM store_publish_links WHERE user_id = ${userId} ORDER BY created_at LIMIT 1`));
  try {
    const profileId = known?.profile_id ?? await service.createProfile(`dashio-${userId}`, `dashio-${userId}`, `dashio-profile-${userId}`);
    const started = await service.startConnection(platform, profileId, `${world.baseUrl}${PUBLISH_PAGE}?joined=${platform}`, randomUUID());
    if (current) await db.execute(sql`UPDATE store_publish_links SET connection_id = ${started.id}, profile_id = ${profileId} WHERE id = ${current.id}`);
    else await db.execute(sql`INSERT INTO store_publish_links (id, user_id, platform, profile_id, connection_id) VALUES (${randomUUID()}, ${userId}, ${platform}, ${profileId}, ${started.id})
      ON CONFLICT (user_id, platform) WHERE status <> 'unlinked' DO UPDATE SET connection_id = EXCLUDED.connection_id`);
    await ensureNotices(world);
    return { consentUrl: started.authUrl };
  } catch (error) { throw await serviceTrouble(error, world, "link"); }
}

/** After the consent page (or whenever the page opens): what really happened, asked of the service itself. Nothing in the address bar is believed. */
export async function finishLink(userId: number, platform: PublishPlatform, world = publishingWorld()): Promise<{ status: "linked" | "waiting" | "not_joined" | "taken" | "none"; handle: string | null }> {
  const db = await database(), service = serviceOf(world);
  const link = await linkOf(db, userId, platform);
  if (!link?.connection_id) return { status: link?.status === "linked" ? "linked" : "none", handle: link?.handle ?? null };
  const seen = await service.readConnection(link.connection_id).catch(async error => { throw await serviceTrouble(error, world, "link"); });
  if (seen.status === "awaiting_authorization" || seen.status === "awaiting_selection") return { status: "waiting", handle: null };
  if (seen.status !== "connected" || !seen.accountId) {
    // a refusal on the consent page leaves an account that was already joined as it was
    await db.execute(link.account_id ? sql`UPDATE store_publish_links SET connection_id = NULL WHERE id = ${link.id}` : sql`UPDATE store_publish_links SET status = 'unlinked', connection_id = NULL WHERE id = ${link.id}`);
    return { status: "not_joined", handle: null };
  }
  const health = await service.accountHealth(seen.accountId).catch(async error => { throw await serviceTrouble(error, world, "link"); });
  if (health.platform && health.platform !== platform) return { status: "not_joined", handle: null };
  const [other] = rowsOf(await db.execute(sql`SELECT 1 FROM store_publish_links WHERE account_id = ${seen.accountId} AND status IN ('linked', 'broken') AND user_id <> ${userId}`));
  if (other) { await db.execute(sql`UPDATE store_publish_links SET status = 'unlinked', connection_id = NULL WHERE id = ${link.id}`); return { status: "taken", handle: null }; }
  await db.execute(sql`UPDATE store_publish_links SET status = 'linked', account_id = ${seen.accountId}, handle = ${health.handle}, connection_id = NULL WHERE id = ${link.id}`);
  logInfo("publishing.linked", { platform });
  return { status: "linked", handle: health.handle };
}

/** Takes the permission back: posts waiting for their hour on this account are called back first, then the account is removed at the service. Always allowed. */
export async function unlink(userId: number, platform: PublishPlatform, world = publishingWorld()): Promise<{ stopped: number }> {
  const db = await database(), service = serviceOf(world);
  const link = await linkOf(db, userId, platform);
  if (!link) return { stopped: 0 };
  const open = rowsOf<Target>(await db.execute(sql`SELECT * FROM store_publish_targets WHERE link_id = ${link.id} AND status IN ('waiting', 'sending', 'scheduled')`));
  let stopped = 0;
  try {
    for (const target of open) if (await callBack(db, target, world)) stopped += 1;
    if (link.account_id) await service.disconnect(link.account_id);
  } catch (error) { throw await serviceTrouble(error, world, "unlink"); }
  await db.execute(sql`UPDATE store_publish_links SET status = 'unlinked', connection_id = NULL WHERE id = ${link.id}`);
  return { stopped };
}

// ---- a post
type Post = { id: string; user_id: number; caption: string; image_type: string; image_tall_type: string | null; platforms: PublishPlatform[]; publish_at: Date | string; fingerprint: string; revision: number; status: "waiting" | "approved" | "stopped"; approved_at: Date | null; tiktok_privacy: string | null };
type Target = { id: string; post_id: string; link_id: string; platform: PublishPlatform; revision: number; status: "waiting" | "sending" | "scheduled" | "published" | "failed" | "cancelled"; media_url: string | null; external_id: string | null; url: string | null; reason: FailReason | null; attempts: number; told_at: Date | null };
export type FailReason = "reconnect" | "duplicate" | "picture" | "limit" | "refused" | "unsure" | "unlinked" | "ours";
const POST_COLUMNS = sql.raw("p.id, p.user_id, p.caption, p.image_type, p.image_tall_type, p.platforms, p.publish_at, p.fingerprint, p.revision, p.status, p.approved_at, p.tiktok_privacy");

const sha = (value: Buffer | string) => createHash("sha256").update(value).digest("hex");
/** What an approval is an approval of. */
export const fingerprintOf = (post: { caption: string; image: string; tall: string | null; publishAt: Date; platforms: readonly string[] }) =>
  sha(JSON.stringify([post.caption, post.image, post.tall, post.publishAt.toISOString(), [...post.platforms].sort()]));

/** The picture's real kind and size, from its own bytes: a name or a declared type is not believed. */
export function pictureOf(bytes: Buffer): { type: "image/jpeg" | "image/png"; width: number; height: number } | null {
  if (bytes.length > 24 && bytes.readUInt32BE(0) === 0x89504e47 && bytes.toString("latin1", 12, 16) === "IHDR") return { type: "image/png", width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  if (bytes.length < 12 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
  for (let at = 2; at + 9 < bytes.length;) {
    if (bytes[at] !== 0xff) return null;
    const marker = bytes[at + 1]!;
    if (marker === 0xff) { at += 1; continue; }
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { type: "image/jpeg", width: bytes.readUInt16BE(at + 7), height: bytes.readUInt16BE(at + 5) };
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  return null;
}
function takePicture(base64: string, platform: PublishPlatform | null) {
  const bytes = Buffer.from(base64, "base64");
  if (!bytes.length || bytes.length > PUBLISH_IMAGE_MAX_BYTES) throw refuse("BAD_REQUEST", "PROJECT_OS_PUBLISHING_PICTURE");
  const picture = pictureOf(bytes);
  if (!picture || picture.width < 320 || picture.height < 320) throw refuse("BAD_REQUEST", "PROJECT_OS_PUBLISHING_PICTURE");
  // Instagram cuts or refuses a picture taller than 4:5 or wider than 1.91:1
  const ratio = picture.width / picture.height;
  if (platform === "instagram" && (ratio < 0.795 || ratio > 1.915)) throw refuse("BAD_REQUEST", "PROJECT_OS_PUBLISHING_PICTURE_SHAPE");
  return { bytes, type: picture.type };
}

export type NewPost = { email?: string; caption: string; image: string; imageTall?: string | null; platforms: PublishPlatform[]; publishAt: string };
/** More than this in a month is a fault or a flood, not a shop. */
const POSTS_A_MONTH = 200;
/** A finished post put in front of its customer: made by the customer in their own page, or by the store's owner for one customer. It waits there and publishes nothing. */
export async function preparePost(makerId: number, input: NewPost, world = publishingWorld()): Promise<{ id: string }> {
  const db = await database();
  let userId = makerId;
  if (input.email) {
    const [maker] = rowsOf<{ role: string }>(await db.execute(sql`SELECT role::text AS role FROM users WHERE id = ${makerId}`));
    if (maker?.role !== "admin") throw refuse("FORBIDDEN", "PROJECT_OS_STORE_ADMIN_REQUIRED");
    const people = rowsOf<{ id: number }>(await db.execute(sql`SELECT id FROM users WHERE lower(email) = ${input.email.trim().toLowerCase()}`));
    if (people.length !== 1) throw refuse("NOT_FOUND", "PROJECT_OS_PUBLISHING_NO_CUSTOMER");
    userId = people[0]!.id;
  } else await assertMayPublish(db, makerId, world);
  const [made] = rowsOf<{ n: number }>(await db.execute(sql`SELECT count(*)::int AS n FROM store_publish_posts WHERE user_id = ${userId} AND created_at > ${new Date(world.now().getTime() - 31 * DAY).toISOString()}::timestamptz`));
  if ((made?.n ?? 0) >= POSTS_A_MONTH) throw refuse("CONFLICT", "PROJECT_OS_PUBLISHING_BUSY");
  const caption = input.caption.trim(), platforms = input.platforms.filter((platform, at, all) => all.indexOf(platform) === at).sort(), publishAt = new Date(input.publishAt);
  assertTime(publishAt, world.now());
  const image = takePicture(input.image, platforms.includes("instagram") ? "instagram" : null), tall = input.imageTall ? takePicture(input.imageTall, null) : null;
  const id = randomUUID(), fingerprint = fingerprintOf({ caption, image: sha(image.bytes), tall: tall && sha(tall.bytes), publishAt, platforms });
  await db.execute(sql`INSERT INTO store_publish_posts (id, user_id, caption, image, image_type, image_tall, image_tall_type, platforms, publish_at, fingerprint, created_by_user_id)
    VALUES (${id}, ${userId}, ${caption}, ${image.bytes}, ${image.type}, ${tall?.bytes ?? null}, ${tall?.type ?? null}, string_to_array(${platforms.join(",")}, ','), ${publishAt.toISOString()}, ${fingerprint}, ${makerId})`);
  return { id };
}
function assertTime(at: Date, now: Date) {
  if (Number.isNaN(at.getTime()) || at.getTime() < now.getTime() + LEAD_MS) throw refuse("BAD_REQUEST", "PROJECT_OS_PUBLISHING_TIME_PASSED");
  if (at.getTime() > now.getTime() + AHEAD_MS) throw refuse("BAD_REQUEST", "PROJECT_OS_PUBLISHING_TIME_FAR");
}
async function lockPost(runner: Runner, userId: number, postId: string): Promise<Post> {
  const [post] = rowsOf<Post>(await runner.execute(sql`SELECT ${POST_COLUMNS} FROM store_publish_posts p WHERE p.id = ${postId} AND p.user_id = ${userId} FOR UPDATE`));
  if (!post) throw refuse("NOT_FOUND", "PROJECT_OS_PUBLISHING_NO_POST"); // somebody else's post reads exactly like one that is not there
  return post;
}

/** The customer's «publish it»: of this post as they saw it. It is handed over with its hour before this returns. */
export async function approvePost(userId: number, input: { postId: string; seen: string; tiktokPrivacy?: string | null }, world = publishingWorld()) {
  const db = await database(), service = serviceOf(world);
  await assertMayPublish(db, userId, world);
  const first = rowsOf<Post>(await db.execute(sql`SELECT ${POST_COLUMNS} FROM store_publish_posts p WHERE p.id = ${input.postId} AND p.user_id = ${userId}`))[0];
  if (!first) throw refuse("NOT_FOUND", "PROJECT_OS_PUBLISHING_NO_POST");
  const privacy = first.platforms.includes("tiktok") ? input.tiktokPrivacy ?? null : null;
  for (const platform of first.platforms) if ((await linkOf(db, userId, platform))?.status !== "linked") throw refuse("PRECONDITION_FAILED", platform === "instagram" ? "PROJECT_OS_PUBLISHING_JOIN_INSTAGRAM" : "PROJECT_OS_PUBLISHING_JOIN_TIKTOK");
  if (first.platforms.includes("tiktok")) {
    // TikTok's own rule: the person chooses who sees it, from what TikTok allows this account; nothing is chosen for them
    const link = await linkOf(db, userId, "tiktok");
    const allowed = privacy && link?.account_id ? await service.tiktokChoices(link.account_id).catch(async error => { throw await serviceTrouble(error, world, "approve"); }) : [];
    if (!privacy || !allowed.includes(privacy)) throw refuse("BAD_REQUEST", "PROJECT_OS_PUBLISHING_CHOOSE_AUDIENCE");
  }
  await db.transaction(async tx => {
    const post = await lockPost(tx, userId, input.postId);
    if (post.status === "approved" && post.fingerprint === input.seen) return; // pressed twice: the same approval
    if (post.status !== "waiting") throw refuse("CONFLICT", "PROJECT_OS_PUBLISHING_CHANGED");
    if (post.fingerprint !== input.seen) throw refuse("CONFLICT", "PROJECT_OS_PUBLISHING_CHANGED");
    assertTime(new Date(post.publish_at), world.now());
    for (const platform of post.platforms) {
      const link = await linkOf(tx, userId, platform);
      if (link?.status !== "linked") throw refuse("PRECONDITION_FAILED", platform === "instagram" ? "PROJECT_OS_PUBLISHING_JOIN_INSTAGRAM" : "PROJECT_OS_PUBLISHING_JOIN_TIKTOK");
      await tx.execute(sql`INSERT INTO store_publish_targets (id, post_id, link_id, platform, revision) VALUES (${randomUUID()}, ${post.id}, ${link.id}, ${platform}, ${post.revision}) ON CONFLICT (post_id, platform, revision) DO NOTHING`);
    }
    await tx.execute(sql`UPDATE store_publish_posts SET status = 'approved', approved_at = ${world.now().toISOString()}, approved_fingerprint = ${input.seen}, tiktok_privacy = ${privacy} WHERE id = ${post.id}`);
  });
  await handOver(world, input.postId);
  return targetsOf(db, input.postId);
}
const targetsOf = async (runner: Runner, postId: string) => rowsOf<Target>(await runner.execute(sql`SELECT t.* FROM store_publish_targets t JOIN store_publish_posts p ON p.id = t.post_id AND p.revision = t.revision WHERE t.post_id = ${postId} ORDER BY t.platform`))
  .map(({ platform, status, url, reason }) => ({ platform, status, url, reason }));

/** Sends every approved line that has not been handed over yet (one post's, or all). Each is claimed first, so two servers never send the same line. */
export async function handOver(world: PublishingWorld, postId: string | null = null): Promise<number> {
  const db = await database(), service = world.service;
  if (!service) return 0;
  const stuck = new Date(world.now().getTime() - STUCK_MS).toISOString();
  const claimed = rowsOf<Target & { user_id: number }>(await db.execute(sql`UPDATE store_publish_targets t SET status = 'sending', attempts = t.attempts + 1
      FROM store_publish_posts p WHERE p.id = t.post_id AND p.status = 'approved' AND p.approved_fingerprint = p.fingerprint AND p.revision = t.revision
        AND (${postId}::varchar IS NULL OR t.post_id = ${postId}) AND (t.status = 'waiting' OR (t.status = 'sending' AND t.updated_at < ${stuck}::timestamptz))
      RETURNING t.*`));
  for (const target of claimed) {
    const [post] = rowsOf<Post & { image: Buffer | null; image_tall: Buffer | null; account_id: string | null; link_status: string }>(await db.execute(sql`SELECT ${POST_COLUMNS}, p.image, p.image_tall, l.account_id, l.status AS link_status
      FROM store_publish_posts p JOIN store_publish_links l ON l.id = ${target.link_id} WHERE p.id = ${target.post_id}`));
    if (!post) continue;
    const publishAt = new Date(post.publish_at);
    try {
      if (post.link_status !== "linked" || !post.account_id) { await fail(db, target, "unlinked"); continue; }
      // the first try before the hour; a later one only while it can still be called on time. After that nobody can say whether the lost request went out
      if (world.now().getTime() > publishAt.getTime() + LATE_MS) { await fail(db, target, target.attempts > 1 ? "unsure" : "ours"); continue; }
      if (!post.image) { await fail(db, target, "ours"); continue; }
      const tall = target.platform === "tiktok" && post.image_tall;
      const mediaUrl = target.media_url ?? await service.uploadImage(Buffer.from(tall ? post.image_tall! : post.image), tall ? post.image_tall_type! : post.image_type, `${target.id}-picture-${target.attempts}`);
      // kept before the post is sent, so a second try sends the very same request
      if (!target.media_url) await db.execute(sql`UPDATE store_publish_targets SET media_url = ${mediaUrl} WHERE id = ${target.id}`);
      const sent = await service.createPost({ key: target.id, platform: target.platform, accountId: post.account_id, caption: post.caption, imageUrl: mediaUrl, publishAt, tiktokPrivacy: post.tiktok_privacy });
      await record(db, target, sent);
    } catch (error) {
      const adopted = await adoptDuplicate(error, target, post.account_id, service);
      if (adopted) { await record(db, target, adopted); continue; }
      if (error instanceof ZernioError && !error.unsure) { await fail(db, target, reasonOf(error.code, String(error.details.message ?? ""), error.status)); if (ourFault(error)) await tellOwner(world, error, "publish"); continue; }
      // no clear answer: the line goes back to wait, and the same key is used next time
      logError("publishing.handover_unsure", error, { platform: target.platform, attempt: target.attempts });
      await db.execute(sql`UPDATE store_publish_targets SET status = 'waiting' WHERE id = ${target.id} AND status = 'sending'`);
    }
  }
  await tellFailures(world);
  return claimed.length;
}
/** «Same text on this account already today»: when that other post is this very line (our key on it), a lost answer is found; otherwise it really is a repeat. */
async function adoptDuplicate(error: unknown, target: Target, accountId: string | null, service: Zernio): Promise<PublishedPost | null> {
  if (!(error instanceof ZernioError) || error.code !== "duplicate_content" || !accountId || typeof error.details.existingPostId !== "string") return null;
  const existing = await service.readPost(error.details.existingPostId, accountId).catch(() => null);
  return existing?.externalId === target.id ? existing : null;
}
async function record(runner: Runner, target: Pick<Target, "id">, seen: PublishedPost) {
  if (seen.state === "failed") { await runner.execute(sql`UPDATE store_publish_targets SET external_id = ${seen.id} WHERE id = ${target.id}`); await fail(runner, target, reasonOf(seen.errorCode ?? "", seen.errorText, 0)); return; }
  await runner.execute(sql`UPDATE store_publish_targets SET status = ${seen.state}, external_id = ${seen.id}, url = COALESCE(${seen.url}, url), reason = NULL WHERE id = ${target.id} AND status <> 'published'`);
}
const fail = (runner: Runner, target: Pick<Target, "id">, reason: FailReason) => runner.execute(sql`UPDATE store_publish_targets SET status = 'failed', reason = ${reason} WHERE id = ${target.id} AND status NOT IN ('published', 'cancelled')`);

/** Refused because of us (our bill, our key, a wrong address or a wrong request of ours), not because of the customer's post or account. */
const ourFault = ({ status, code }: { status: number; code: string }) => [401, 402, 403, 404].includes(status) || ["unknown_field", "missing_required_field", "endpoint_not_found"].includes(code);
/** The platform's refusal in one of a few kinds a shop owner can act on. Its own words are never shown or logged. */
export function reasonOf(code: string, message: string, status: number): FailReason {
  const said = `${code} ${message}`.toLowerCase();
  if (ourFault({ status, code })) return "ours";
  if (/duplicate/.test(said)) return "duplicate";
  if (/token|expired|reconnect|permission|scope|disconnect|unauthori[sz]ed|revoked|oauth|needs_reconnect/.test(said)) return "reconnect";
  if (/media|image|photo|aspect|picture|resolution|file/.test(said)) return "picture";
  if (/limit|quota|too many|rate|spam/.test(said)) return "limit";
  return "refused";
}

/** A line whose answer was lost may exist at the service: nobody can say «stopped» about it until it is settled. */
const unsettled = (target: Target) => target.status === "sending" || (target.status === "waiting" && target.attempts > 0);
/** Calls one line back. True when it will not go out; false when it is already out. */
async function callBack(runner: Runner, target: Target, world: PublishingWorld): Promise<boolean> {
  if (target.status === "published") return false;
  if (target.status === "failed" || target.status === "cancelled") return true;
  if (unsettled(target)) throw refuse("CONFLICT", "PROJECT_OS_PUBLISHING_BUSY");
  if (target.external_id && !(await serviceOf(world).cancelPost(target.external_id))) return false;
  await runner.execute(sql`UPDATE store_publish_targets SET status = 'cancelled' WHERE id = ${target.id} AND status IN ('waiting', 'scheduled')`);
  return true;
}

/** A change of the text or the hour, or «stop». An approved post is called back first; after a change it waits for a new approval. */
export async function changePost(userId: number, input: { postId: string; caption?: string; publishAt?: string; stop?: boolean }, world = publishingWorld()) {
  const db = await database();
  if (input.publishAt && !input.stop) assertTime(new Date(input.publishAt), world.now());
  // 1. the approval is taken back first, so nothing of this post can be handed over from here on
  const { post, targets } = await db.transaction(async tx => {
    const post = await lockPost(tx, userId, input.postId);
    if (post.status === "stopped") throw refuse("NOT_FOUND", "PROJECT_OS_PUBLISHING_NO_POST");
    const targets = rowsOf<Target>(await tx.execute(sql`SELECT * FROM store_publish_targets WHERE post_id = ${post.id} AND revision = ${post.revision} FOR UPDATE`));
    if (targets.some(target => target.status === "published")) throw refuse("CONFLICT", "PROJECT_OS_PUBLISHING_ALREADY_OUT");
    if (targets.some(unsettled)) throw refuse("CONFLICT", "PROJECT_OS_PUBLISHING_BUSY");
    await tx.execute(sql`UPDATE store_publish_posts SET status = 'waiting' WHERE id = ${post.id}`);
    return { post, targets };
  });
  // 2. what was handed over is called back at the service; if one line can't be, the approval stands as it was and the page shows what each line did
  try {
    for (const target of targets) if (!(await callBack(db, target, world))) throw refuse("CONFLICT", "PROJECT_OS_PUBLISHING_ALREADY_OUT");
  } catch (error) {
    await db.execute(sql`UPDATE store_publish_posts SET status = ${post.status} WHERE id = ${post.id} AND revision = ${post.revision}`);
    throw await serviceTrouble(error, world, "change");
  }
  // 3. the new version, waiting for its own approval
  if (input.stop) { await db.execute(sql`UPDATE store_publish_posts SET status = 'stopped' WHERE id = ${post.id}`); return; }
  const caption = input.caption?.trim() ?? post.caption, publishAt = input.publishAt ? new Date(input.publishAt) : new Date(post.publish_at);
  const [pictures] = rowsOf<{ image: Buffer | null; image_tall: Buffer | null }>(await db.execute(sql`SELECT image, image_tall FROM store_publish_posts WHERE id = ${post.id}`));
  if (!pictures?.image) throw refuse("CONFLICT", "PROJECT_OS_PUBLISHING_TIME_PASSED");
  const fingerprint = fingerprintOf({ caption, image: sha(pictures.image), tall: pictures.image_tall && sha(pictures.image_tall), publishAt, platforms: post.platforms });
  await db.execute(sql`UPDATE store_publish_posts SET caption = ${caption}, publish_at = ${publishAt.toISOString()}, fingerprint = ${fingerprint}, revision = revision + 1, approved_at = NULL, approved_fingerprint = NULL, tiktok_privacy = NULL WHERE id = ${post.id} AND revision = ${post.revision}`);
}

// ---- what became of it
/** Asks the service about lines whose hour has come (one person's, or everyone's), and hands over what an earlier try left. */
export async function catchUp(world: PublishingWorld, userId: number | null = null): Promise<void> {
  const db = await database(), service = world.service;
  if (!service) return;
  const [there] = rowsOf<{ found: string | null }>(await db.execute(sql`SELECT to_regclass('store_publish_targets')::text AS found`));
  if (!there?.found) return; // before drizzle/0103 is applied the daily job has nothing to do here
  await handOver(world);
  const due = rowsOf<Target & { account_id: string }>(await db.execute(sql`SELECT t.*, l.account_id FROM store_publish_targets t JOIN store_publish_posts p ON p.id = t.post_id JOIN store_publish_links l ON l.id = t.link_id
    WHERE t.status = 'scheduled' AND p.publish_at <= ${world.now().toISOString()}::timestamptz AND (${userId}::int IS NULL OR p.user_id = ${userId}) ORDER BY p.publish_at LIMIT 100`));
  for (const target of due) await look(world, target).catch(error => logError("publishing.look_failed", error, { platform: target.platform }));
  await tellFailures(world);
}
async function look(world: PublishingWorld, target: Target & { account_id: string }) {
  const seen = await world.service!.readPost(target.external_id!, target.account_id).catch(error => { if (error instanceof ZernioError && error.status === 404) return null; throw error; });
  if (!seen) { await fail(await database(), target, "unsure"); return; } // it is not at the service any more, and we did not stop it
  if (seen.state === "scheduled") return; // still going out
  await record(await database(), target, seen);
}

/** The daily job: everyone's posts looked at, and the pictures of posts a month past their hour emptied (the text, the state and the link stay). */
export async function publishingDaily(world = publishingWorld()): Promise<void> {
  await catchUp(world);
  const db = await database();
  const [there] = rowsOf<{ found: string | null }>(await db.execute(sql`SELECT to_regclass('store_publish_posts')::text AS found`));
  if (there?.found) await db.execute(sql`UPDATE store_publish_posts SET image = NULL, image_tall = NULL WHERE image IS NOT NULL AND publish_at < ${new Date(world.now().getTime() - 30 * DAY).toISOString()}::timestamptz`);
}

/** The signed-in person's page: their accounts and posts, and what each needs. */
export async function myPublishing(userId: number, world = publishingWorld()) {
  const db = await database();
  const allowed = await mayPublish(db, userId, world);
  const [me] = rowsOf<{ role: string }>(await db.execute(sql`SELECT role::text AS role FROM users WHERE id = ${userId}`));
  const links = rowsOf<Link>(await db.execute(sql`SELECT * FROM store_publish_links WHERE user_id = ${userId} AND status <> 'unlinked'`));
  const posts = rowsOf<Post>(await db.execute(sql`SELECT ${POST_COLUMNS} FROM store_publish_posts p WHERE p.user_id = ${userId} AND p.status <> 'stopped' ORDER BY (p.status = 'waiting') DESC, p.publish_at DESC LIMIT 40`));
  const tiktok = links.find(link => link.platform === "tiktok" && link.status === "linked");
  const audiences = world.service && tiktok && posts.some(post => post.status === "waiting" && post.platforms.includes("tiktok")) ? await world.service.tiktokChoices(tiktok.account_id!).catch(() => []) : [];
  return {
    ready: Boolean(world.service), allowed, trial: me?.role === "admin" && !posts.length, audiences,
    links: links.map(({ platform, status, handle }) => ({ platform, status, handle })),
    posts: await Promise.all(posts.map(async post => ({ id: post.id, caption: post.caption, platforms: post.platforms, publishAt: new Date(post.publish_at).toISOString(), seen: post.fingerprint, status: post.status, targets: post.status === "approved" ? await targetsOf(db, post.id) : [] }))),
  };
}
/** One post's picture, only for the person it was made for. */
export async function myPicture(userId: number, postId: string) {
  const [post] = rowsOf<{ image: Buffer | null; image_type: string }>(await (await database()).execute(sql`SELECT image, image_type FROM store_publish_posts WHERE id = ${postId} AND user_id = ${userId}`));
  if (!post) throw refuse("NOT_FOUND", "PROJECT_OS_PUBLISHING_NO_POST");
  return { dataUrl: post.image ? `data:${post.image_type};base64,${Buffer.from(post.image).toString("base64")}` : null };
}

// ---- telling people
const REASONS_AR: Record<FailReason, string> = {
  reconnect: "انتهى إذن النشر على حسابك. اضغط «اربط الحساب» مرة واحدة، ثم وافق على المنشور من جديد.",
  duplicate: "المنصة رفضته لأن النص نفسه نُشر على حسابك اليوم. غيّر جملة واحدة فيه ثم وافق عليه.",
  picture: "المنصة لم تقبل الصورة. نجهّز لك صورة بديلة ونضعها لموافقتك.",
  limit: "وصل حسابك إلى حد المنصة من المنشورات اليوم. اختر له موعداً غداً.",
  refused: "المنصة رفضت المنشور. نراجعه ونضع لك نسخة معدّلة لموافقتك.",
  unsure: "لم تؤكد المنصة نشره. افتح حسابك وتأكد قبل أن توافق عليه مرة ثانية، حتى لا يتكرر.",
  unlinked: "الحساب غير مربوط. اربطه ثم وافق على المنشور من جديد.",
  ours: "تعطل النشر من عندنا، وليس من حسابك. نصلحه ونخبرك.",
};
export const PLATFORM_AR: Record<PublishPlatform, string> = { instagram: "إنستغرام", tiktok: "تيك توك" };
const escaped = (value: string) => value.replace(/[&<>"]/g, mark => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[mark]!);
const arabicMail = (to: string, subject: string, lines: string[]) => ({ to, subject, text: lines.join("\n\n"), html: `<div dir="rtl" lang="ar" style="font-family:Tahoma,Arial,sans-serif;font-size:16px;line-height:1.8">${lines.map(line => `<p>${escaped(line)}</p>`).join("")}</div>` });
export function failureMail(to: string, caption: string, platform: PublishPlatform, reason: FailReason, pageUrl: string) {
  const first = caption.split("\n").find(line => line.trim())?.trim().slice(0, 80) ?? "";
  return arabicMail(to, `منشورك على ${PLATFORM_AR[platform]} لم يُنشر`, [`منشورك «${first}» لم يُنشر على ${PLATFORM_AR[platform]}.`, REASONS_AR[reason], `منشوراتك: ${pageUrl}`, "مغناطيس من داشيو"]);
}
/** One mail per failed line, claimed before it is sent: a failure is never told twice. The page shows the same reason. */
async function tellFailures(world: PublishingWorld) {
  if (!world.mailer) return;
  const db = await database();
  const failed = rowsOf<{ id: string; platform: PublishPlatform; reason: FailReason; caption: string; email: string | null }>(await db.execute(sql`UPDATE store_publish_targets t SET told_at = ${world.now().toISOString()}
    FROM store_publish_posts p JOIN users u ON u.id = p.user_id WHERE p.id = t.post_id AND t.status = 'failed' AND t.told_at IS NULL RETURNING t.id, t.platform, t.reason, p.caption, u.email`));
  for (const line of failed) for (const to of [line.email, world.ownerEmail === line.email ? null : world.ownerEmail]) {
    if (!to) continue;
    try { await world.mailer.send(failureMail(to, line.caption, line.platform, line.reason, `${world.baseUrl}${PUBLISH_PAGE}`)); } catch (error) { logError("publishing.failure_mail_failed", error, { platform: line.platform }); }
  }
}
type Step = "link" | "unlink" | "approve" | "change" | "publish";
const STEP_AR: Record<Step, string> = { link: "ربط حساب", unlink: "فصل حساب", approve: "الموافقة على منشور", change: "تعديل منشور", publish: "نشر منشور" };
/** The same trouble is mailed once in six hours by each server, however many customers meet it; every time is in the log. */
const TOLD_EVERY_MS = 6 * 60 * MINUTE, told = new Map<string, number>();
export function forgetToldForTests() { told.clear(); }
/** The service refuses US: the store's owner is told, in the log and by mail; the customer only reads that it is on our side. */
async function tellOwner(world: PublishingWorld, error: ZernioError, step: Step) {
  logError("publishing.service_trouble", error, { step, status: error.status, code: error.code });
  const same = `${step}:${error.status}:${error.code}`, before = told.get(same), at = world.now().getTime();
  if (!world.mailer || !world.ownerEmail || (before !== undefined && at - before < TOLD_EVERY_MS)) return;
  const why = error.status === 402 ? "خدمة النشر تطلب إضافة وسيلة دفع قبل ربط حساب جديد." : error.status === 401 || error.status === 403 ? "خدمة النشر رفضت مفتاح المتجر." : `خدمة النشر رفضت طلباً من المتجر (${error.status}، ${error.code}).`;
  told.set(same, at);
  try { await world.mailer.send(arabicMail(world.ownerEmail, "مغناطيس: النشر متوقف من عندنا", [why, `الخطوة التي توقفت: ${STEP_AR[step]}.`, "العميل يرى أن العطل من عندنا، وتتوقف هذه الخطوة حتى يُصلح."])); }
  catch (failure) { told.delete(same); logError("publishing.owner_mail_failed", failure, { step }); } // the next refusal tries the mail again
}
async function serviceTrouble(error: unknown, world: PublishingWorld, step: Step): Promise<unknown> {
  if (!(error instanceof ZernioError)) return error;
  // «وصلنا الخبر» on the customer's screen is true: every clear refusal that stops them reaches the owner
  if (error.unsure) logError("publishing.service_unsure", error, { step, status: error.status }); else await tellOwner(world, error, step);
  return refuse("PRECONDITION_FAILED", error.unsure ? "PROJECT_OS_PUBLISHING_TRY_AGAIN" : "PROJECT_OS_PUBLISHING_OUR_SIDE");
}

// ---- the service's notices (a post went out, or did not)
export const NOTICE_PATH = "/api/publishing/notices";
/** Made from the server's own secret, so there is no second secret to keep anywhere. */
export function noticeSecret(): string | null { return (ENV.cookieSecret ?? "").length < 16 ? null : `whsec_${createHmac("sha256", ENV.cookieSecret).update("dashio publishing notices v1").digest("base64")}`; }
async function ensureNotices(world: PublishingWorld) {
  const secret = noticeSecret();
  if (!secret) return;
  // without it the page and the daily job still find out what happened, only later, so a failure here stops nothing
  await world.service!.ensureWebhook(`${world.baseUrl}${NOTICE_PATH}`, secret, ["post.published", "post.partial", "post.failed"]).catch(error => logError("publishing.notices_not_set", error));
}
export function noticeIsGenuine(headers: { id?: string; timestamp?: string; signature?: string }, raw: Buffer, secret: string, now: Date): boolean {
  if (!headers.id || !headers.timestamp || !headers.signature || !/^\d{9,12}$/.test(headers.timestamp) || Math.abs(now.getTime() / 1000 - Number(headers.timestamp)) > 300) return false;
  const expected = createHmac("sha256", Buffer.from(secret.slice("whsec_".length), "base64")).update(`${headers.id}.${headers.timestamp}.`).update(raw).digest();
  return headers.signature.split(" ").some(part => { const given = Buffer.from(part.replace(/^v1,/, ""), "base64"); return part.startsWith("v1,") && given.length === expected.length && timingSafeEqual(given, expected); });
}
export function createNoticeHandler(worldOf: () => PublishingWorld = publishingWorld) {
  return async function noticeHandler(req: Request, res: Response) {
    const world = worldOf(), secret = noticeSecret();
    if (!world.service || !secret) { res.status(404).json({ code: "PROJECT_OS_NOT_FOUND" }); return; }
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!noticeIsGenuine({ id: req.get("webhook-id"), timestamp: req.get("webhook-timestamp"), signature: req.get("webhook-signature") }, raw, secret, world.now())) { res.status(401).json({ code: "PROJECT_OS_SCHEDULED_UNAUTHORIZED" }); return; }
    try {
      const notice = JSON.parse(raw.toString("utf8")) as { data?: { object?: { id?: unknown } } };
      const id = notice.data?.object?.id;
      // the notice only says «look now»: what is written comes from the service's own answer
      const [target] = typeof id === "string" ? rowsOf<Target & { account_id: string }>(await (await database()).execute(sql`SELECT t.*, l.account_id FROM store_publish_targets t JOIN store_publish_links l ON l.id = t.link_id WHERE t.external_id = ${id} AND t.status IN ('scheduled', 'failed')`)) : [];
      if (target) { await look(world, target); await tellFailures(world); }
      res.status(200).json({ ok: true });
    } catch (error) { logError("publishing.notice_failed", error); res.status(500).json({ code: "PROJECT_OS_SERVER_ERROR" }); }
  };
}
