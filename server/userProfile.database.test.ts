import { randomUUID } from "node:crypto";
import { like } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { users } from "../drizzle/schema";
import type { TrpcContext } from "./_core/context";
import { getDb } from "./db";
import { appRouter } from "./routers";
import { isTestDatabaseUrl } from "./testing/testDatabase";

const PNG = `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]).toString("base64")}`;

// Owner's order 15-12 on a real database and through the real router: the person's own photo, signature, job title and phone. Synthetic people only (*.example.test).
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("the profile details kept on the account", () => {
  const stamp = randomUUID().slice(0, 8);
  const ids: Record<"a" | "b", number> = { a: 0, b: 0 };
  const signedIn = (name: "a" | "b") => appRouter.createCaller({ user: { id: ids[name], openId: `prof-${name}-${stamp}`, name, email: `prof-${name}-${stamp}@example.test`, loginMethod: "test", role: "user" } } as unknown as TrpcContext);
  const signedOut = () => appRouter.createCaller({ user: null } as unknown as TrpcContext);

  beforeAll(async () => {
    const db = await getDb();
    if (!db) throw new Error("Database not available");
    for (const name of ["a", "b"] as const) {
      await db.insert(users).values({ openId: `prof-${name}-${stamp}`, name, email: `prof-${name}-${stamp}@example.test`, loginMethod: "test", role: "user" });
      const [row] = await db.select({ id: users.id }).from(users).where(like(users.openId, `prof-${name}-${stamp}`));
      ids[name] = row!.id;
    }
  });
  afterAll(async () => { const db = await getDb(); if (db) await db.delete(users).where(like(users.email, `%-${stamp}@example.test`)); });

  it("starts empty, keeps what is saved, changes only the fields sent, and removes with null", async () => {
    const a = signedIn("a");
    expect(await a.userProfile.get()).toEqual({ jobTitle: null, phone: null, avatar: null, signature: null });
    expect(await a.userProfile.save({ jobTitle: "  مدير مشروع ", avatar: PNG })).toEqual({ jobTitle: "مدير مشروع", phone: null, avatar: PNG, signature: null });
    expect((await a.userProfile.save({ signature: PNG, phone: "+966500000000" })).avatar).toBe(PNG);
    expect(await a.userProfile.get()).toMatchObject({ jobTitle: "مدير مشروع", phone: "+966500000000", signature: PNG });
    expect(await a.userProfile.save({ avatar: null, phone: "" })).toMatchObject({ avatar: null, phone: null, signature: PNG });
  });
  it("is one person's own: another account sees nothing of it", async () => {
    await signedIn("a").userProfile.save({ jobTitle: "x", avatar: PNG });
    expect(await signedIn("b").userProfile.get()).toEqual({ jobTitle: null, phone: null, avatar: null, signature: null });
  });
  it("refuses a bad picture and writes nothing, and a signed-out caller", async () => {
    const b = signedIn("b");
    await expect(b.userProfile.save({ jobTitle: "kept?", avatar: "data:image/png;base64,PHN2Zz4=" })).rejects.toThrow("PROJECT_OS_PROFILE_IMAGE_INVALID");
    expect((await b.userProfile.get()).jobTitle).toBeNull();
    await expect(signedOut().userProfile.get()).rejects.toThrow();
  });
});
