// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { decideMoyasarWebhook, moyasarFormSettings } from "../../../server/storeMoyasar";
import { buildCompanyQuoteEmail, buildLeadEmail } from "../../../server/storeLeads";
import { POST_CODE_HEADER, postCodeOf, validPostCode } from "@shared/postCode";
import { keepPostCode, keptPostCode, postCodeHeaders, withPostCode } from "./postCode";

const link = (source: string, campaign: string, content = "") => `?utm_source=${source}&utm_medium=social&utm_campaign=${campaign}${content ? `&utm_content=${content}` : ""}`;
const intentId = "11111111-2222-4333-8444-555555555555";
const cfg = { publishableKey: "pk_test_made_up", webhookSecret: "made-up-secret", live: false } as Parameters<typeof decideMoyasarWebhook>[1];

describe("a post's code reaches the request and the payment (coordinator, 2026-12-26); made-up orders only", () => {
  beforeEach(() => sessionStorage.clear());

  it("reads one code from a post's link, and the old names already used in posts", () => {
    expect(postCodeOf(link("instagram", "mp", "21"))).toBe("ig-mp-21");
    expect(postCodeOf(link("TikTok", "MP", "21"))).toBe("tt-mp-21");
    expect(postCodeOf(link("instagram", "18-menu-profit"))).toBe("ig-18-menu-profit");
    expect(postCodeOf("?utm_source=free-tool&utm_campaign=menu-profit")).toBe("fr-menu-profit");
    expect(postCodeOf(link("youtube", "bio-youtube"))).toBe("yt-bio-youtube");
  });

  it("drops what is not a code: another source, an address, a name, markup, a line break, something long", () => {
    for (const search of ["", "?token=secret", link("facebook", "mp", "21"), link("constructor", "mp", "21"), link("instagram", "a%40b.com"), link("instagram", "%3Cb%3E"), link("instagram", "mp%0ABcc"), link("instagram", "x".repeat(80)), "?utm_source=instagram"]) expect(postCodeOf(search)).toBeNull();
    for (const raw of [undefined, ["ig-mp-21"], "ig-mp-21\nBcc: a@b.c", "IG-MP-21", "ig-", "zz-mp-21"]) expect(validPostCode(raw)).toBeNull();
  });

  it("stays for the visit through pages without a tag, and the last post clicked wins", () => {
    keepPostCode(link("instagram", "mp", "21"));
    keepPostCode(""); keepPostCode("?lang=en");
    expect(keptPostCode()).toBe("ig-mp-21");
    keepPostCode(link("tiktok", "docs", "12"));
    expect(keptPostCode()).toBe("tt-docs-12");
  });

  it("travels with the two request forms and with nothing else", () => {
    expect(postCodeHeaders(["storeCommerce.lead"])).toEqual({});
    keepPostCode(link("instagram", "mp", "21"));
    expect(postCodeHeaders(["storeCommerce.lead"])).toEqual({ [POST_CODE_HEADER]: "ig-mp-21" });
    expect(postCodeHeaders(["storeCommerce.companyQuote"])).toEqual({ [POST_CODE_HEADER]: "ig-mp-21" });
    expect(postCodeHeaders(["auth.me", "storeCommerce.storefront", "storeCommerce.companyIntent", "storeCommerce.rate"])).toEqual({});
  });

  it("is written in the owner's mail, «غير معروف» without one, and a made-up header value is never repeated", () => {
    const order = { name: "أحمد", phone: "966551234567", product: "CLAIM_REVIEW", message: "", language: "ar" };
    expect(buildLeadEmail({ ...order, post: "ig-mp-21" }, "o@example.com", new Date(0)).text).toContain("رمز المنشور: ig-mp-21");
    expect(buildLeadEmail(order, "o@example.com", new Date(0)).text).toContain("رمز المنشور: غير معروف");
    const spoofed = buildLeadEmail({ ...order, post: "<b>x</b>" }, "o@example.com", new Date(0));
    expect(spoofed.text).toContain("رمز المنشور: غير معروف"); expect(spoofed.html).not.toContain("<b>x");
    const company = { platform: "DASHIO", intent: "quote", company: "شركة مثال", name: "أحمد", role: "", phone: "0551234567", email: "", need: "", language: "ar", website: "" } as const;
    expect(buildCompanyQuoteEmail(company, "966551234567", "o@example.com", new Date(0), "li-dash-14").text).toContain("رمز المنشور: li-dash-14");
  });

  it("rides in the payment's own metadata without touching what the webhook reads", () => {
    const form = moyasarFormSettings(cfg, { intentId, totalHalalas: 6785, description: "ربح المنيو", callbackUrl: "https://dashio.example.test/pay" });
    expect(withPostCode(form)).toBe(form);
    keepPostCode(link("instagram", "mp", "21"));
    const sent = withPostCode(form);
    expect(sent).toEqual({ ...form, metadata: { ...form.metadata, post: "ig-mp-21" } });
    const paid = (metadata: unknown) => decideMoyasarWebhook({ type: "payment_paid", secret_token: cfg.webhookSecret, live: false, data: { id: "pay_made_up_0001", status: "paid", amount: 6785, currency: "SAR", metadata } } as never, cfg);
    expect(paid(sent.metadata)).toEqual(paid(form.metadata));
    expect(paid(sent.metadata)).toMatchObject({ kind: "paid", intentId });
  });
});
