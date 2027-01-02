import { describe, expect, it } from "vitest";
import type { TrpcContext } from "./_core/context";
import { appRouter } from "./routers";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// طبقي (owner, 2027-01-02 «موافق», drizzle/0101): one price row, 49 with the VAT, paid once, no renewal; and a visitor who bought nothing is not let in.
describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("طبقي's price and access", () => {
  const caller = appRouter.createCaller({ user: { id: 2_000_000_101, openId: "tabaqi-nobody", name: "nobody", email: "tabaqi-nobody@example.test", loginMethod: "test", role: "user" } } as unknown as TrpcContext);

  it("costs 49 with the VAT, once, from its own row", async () => {
    const row = (await caller.storeCommerce.storefront()).items.find(item => item.sku === "TABAQI")!;
    expect([row.amountHalalas, row.vatHalalas, row.amountHalalas + row.vatHalalas, row.unit, row.tools]).toEqual([4261, 639, 4900, "once", ["TABAQI"]]);
  });

  it("is not paid for someone who bought nothing", async () => {
    expect((await caller.productTrials.access({ product: "TABAQI" })).state).not.toBe("paid");
  });
});
