// What a person keeps on their own account beyond the name (owner's order 15-12): their photo, their signature, their job title and phone. One row per user,
// keyed by the user id. Like server/userLanguage.ts, every function takes the user id of the signed-in caller and nothing else (routers.ts passes ctx.user.id;
// the procedures' inputs have no user field), so a caller reads and writes only their own row. The table is created only by drizzle/0077_user_profile_details.sql.
// The photo and the signature are small images kept as data URLs: the server checks the type by the file's own first bytes (not by what the browser says), the
// size, and that the text is clean base64, so nothing but a picture is ever stored or handed back.
import { eq, sql } from "drizzle-orm";
import { foreignKey, integer, pgTable, text, timestamp, varchar } from "drizzle-orm/pg-core";
import { TRPCError } from "@trpc/server";
import { users } from "../drizzle/schema";
import { getDb } from "./db";

export const userProfileDetails = pgTable(
  "user_profile_details",
  {
    userId: integer("user_id").primaryKey(),
    jobTitle: varchar("job_title", { length: 120 }),
    phone: varchar("phone", { length: 40 }),
    avatarData: text("avatar_data"),
    signatureData: text("signature_data"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  table => [foreignKey({ columns: [table.userId], foreignColumns: [users.id], name: "user_profile_details_user_fk" }).onDelete("cascade")],
);

/** The largest picture kept, in bytes of the file itself (the browser shrinks a photo to well under this before sending it). */
export const MAX_PROFILE_IMAGE_BYTES = 150 * 1024;
export const PROFILE_IMAGE_KINDS = ["png", "jpeg", "webp"] as const;
type ImageKind = (typeof PROFILE_IMAGE_KINDS)[number];

export type ProfileDetails = { jobTitle: string | null; phone: string | null; avatar: string | null; signature: string | null };

/** The kind of picture these bytes are, read from the bytes themselves; null when they are none of PNG, JPEG or WebP (an SVG is refused on purpose: it can carry script). */
export function imageKind(bytes: Uint8Array): ImageKind | null {
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 && bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a) return "png";
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (bytes.length >= 12 && Buffer.from(bytes.subarray(0, 4)).toString("latin1") === "RIFF" && Buffer.from(bytes.subarray(8, 12)).toString("latin1") === "WEBP") return "webp";
  return null;
}

const DATA_URL = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/;
const refuse = (message: string) => new TRPCError({ code: "BAD_REQUEST", message });

/** Checks a data URL and returns it unchanged; throws a coded refusal when it is not a small PNG, JPEG or WebP whose bytes match its declared type. */
export function checkedImageDataUrl(value: string): string {
  const match = DATA_URL.exec(value);
  if (!match) throw refuse("PROJECT_OS_PROFILE_IMAGE_INVALID");
  const bytes = Buffer.from(match[2]!, "base64");
  if (bytes.length > MAX_PROFILE_IMAGE_BYTES) throw refuse("PROJECT_OS_PROFILE_IMAGE_TOO_LARGE");
  if (imageKind(bytes) !== match[1]) throw refuse("PROJECT_OS_PROFILE_IMAGE_INVALID");
  return value;
}

const empty: ProfileDetails = { jobTitle: null, phone: null, avatar: null, signature: null };

export async function getProfileDetails(userId: number): Promise<ProfileDetails> {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  const [row] = await db.select().from(userProfileDetails).where(eq(userProfileDetails.userId, userId)).limit(1);
  return row ? { jobTitle: row.jobTitle, phone: row.phone, avatar: row.avatarData, signature: row.signatureData } : empty;
}

/** Each field: left out = keep it, null = remove it, a value = replace it. The picture fields are checked before anything is written. */
export type ProfileDetailsChange = { jobTitle?: string | null; phone?: string | null; avatar?: string | null; signature?: string | null };

export async function saveProfileDetails(userId: number, change: ProfileDetailsChange): Promise<ProfileDetails> {
  const set: Partial<typeof userProfileDetails.$inferInsert> = {};
  if (change.jobTitle !== undefined) set.jobTitle = change.jobTitle;
  if (change.phone !== undefined) set.phone = change.phone;
  if (change.avatar !== undefined) set.avatarData = change.avatar === null ? null : checkedImageDataUrl(change.avatar);
  if (change.signature !== undefined) set.signatureData = change.signature === null ? null : checkedImageDataUrl(change.signature);
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  if (Object.keys(set).length) {
    await db.insert(userProfileDetails).values({ userId, ...set }).onConflictDoUpdate({ target: userProfileDetails.userId, set: { ...set, updatedAt: sql`now()` } });
  }
  return getProfileDetails(userId);
}
