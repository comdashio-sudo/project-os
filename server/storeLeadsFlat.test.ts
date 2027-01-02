import { describe, expect, it, vi } from "vitest";
// as the store will be once the owner opens the three (shared/flatOpen.ts)
vi.mock("../shared/flatOpen", () => ({ FLAT_OPEN: ["AI_ADS", "COMPANY_PROFILES", "CV_WRITING"], FLAT_HELD: ["AD_TEMPLATE"], FLAT_WAITING: [] }));
import { buildLeadEmail } from "./storeLeads";

describe("the owner's mail for a service at one price", () => {
  it("states it as the page and the form do: the same total, no price before the VAT, no speed (owner, 2026-12-26: 99, 249, 344, 79 and 129; the CV 49 since 2026-12-30)", () => {
    // one video ad says its launch price, 79, while the store's list says it stands or was not read (shared/launchOffers.ts), and its own 99 once the launch is over
    const over = buildLeadEmail({ name: "أحمد", phone: "966500000101", product: "VIDEO_AD_ONE", message: "", language: "ar", page: "/services/video-ad" }, "o@example.com", new Date(0), [{ sku: "VIDEO_AD_ONE", amountHalalas: 8609, launch: null }] as never);
    expect(over.text).toContain("السعر المعتمد: 99 ريال شامل الضريبة، والمدة يومان من أيام العمل");
    for (const [product, total, days] of [["VIDEO_AD_ONE", 79, "يومان من أيام العمل"], ["VIDEO_AD_THREE", 249, "3 أيام عمل"], ["COMPANY_PROFILE", 344, "4 أيام عمل"], ["CV_ONE_LANGUAGE", 49, "خلال 24 ساعة"], ["CV_TWO_LANGUAGES", 129, "يومان من أيام العمل"]] as const) {
      const mail = buildLeadEmail({ name: "أحمد", phone: "966500000101", product, message: "", language: "ar", page: "/services/video-ad" }, "o@example.com", new Date(0));
      expect(mail.subject, product).toContain(`(${product})`); expect(mail.subject).not.toMatch(/عادي|مستعجل|تنبيه|عرض سعر/);
      expect(mail.text).toContain(`السعر المعتمد: ${total} ريال شامل الضريبة، ${product === "CV_ONE_LANGUAGE" ? "و" : "والمدة "}${days}`);
      expect(mail.text).not.toMatch(/قبل الضريبة|السرعة:/);
    }
  });
});
