import { describe, expect, it } from "vitest";
import { roleDisplayName } from "@shared/roleNames";
import { membershipInvitationEmail } from "./emailNotifications";

// Q-12 (c): the invitation mail's words. Synthetic names only.
const FSI = "\u2068";
const PDI = "\u2069";
const iso = (value: string) => `${FSI}${value}${PDI}`;

describe("membership invitation e-mail", () => {
  const base = { companyName: "Example Builders Co.", roleName: "Site engineer", link: "https://app.example.test/invite/accept?token=abc", expiresOn: "2026-11-19" };
  it("names the company, the project and the role, Arabic first, with the link and the expiry", () => {
    const mail = membershipInvitationEmail({ ...base, projectName: "VIL-7 · Example Villas" });
    expect(mail.subject).toBe(`دعوة للانضمام إلى ${iso("Example Builders Co.")} — مشروع ${iso("VIL-7 · Example Villas")}`);
    expect(mail.text.indexOf(`دُعيت للانضمام إلى شركة «${iso("Example Builders Co.")}» في مشروع «${iso("VIL-7 · Example Villas")}» بدور «${iso("Site engineer")}».`)).toBe(0);
    expect(mail.text).toContain(`صالحة حتى ${iso("2026-11-19")}`);
    expect(mail.text).toContain(`You are invited to join «${iso("Example Builders Co.")}» on the project «${iso("VIL-7 · Example Villas")}» as «${iso("Site engineer")}».`);
    expect(mail.text).toContain(base.link);
  });
  it("a company-wide invitation names no project, and markup in a name is escaped in the html", () => {
    const mail = membershipInvitationEmail({ ...base, companyName: "<b>Co</b>", projectName: null });
    expect(mail.subject).toBe(`دعوة للانضمام إلى ${iso("<b>Co</b>")}`);
    expect(mail.text).not.toContain("مشروع");
    expect(mail.html).toContain("&lt;b&gt;Co&lt;/b&gt;");
    expect(mail.html).not.toContain("<b>Co</b>");
  });

  it("the mail is a designed page: one accept button on the link, the details card, the three steps with the sign-in code, the personal-link note, and both languages", () => {
    const mail = membershipInvitationEmail({ ...base, projectName: "VIL-7 · Example Villas" });
    expect(mail.html.startsWith("<!DOCTYPE html>")).toBe(true);
    expect(mail.html).toContain(`<a href="${base.link}"`);
    expect(mail.html).toContain(">قبول الدعوة</a>");
    expect(mail.html).toContain(">Accept the invitation</a>");
    for (const word of ["الشركة", "المشروع", "الدور", "صالحة حتى", "Example Builders Co.", "VIL-7 · Example Villas", "Site engineer", "2026-11-19", "رمز دخول (", "OTP", "sign-in code (OTP)", "لا تشاركه", "do not share it"]) expect(mail.html).toContain(word);
    expect(mail.html).toContain('dir="rtl"');
    expect(mail.html).toContain('dir="ltr"');
    expect(mail.text).toContain("الخطوات:");
    expect(mail.text).toContain(`قبول الدعوة:\n${base.link}`);
  });
  it("a company-wide invitation shows no project row, and a link with markup characters is escaped in every attribute and text", () => {
    const mail = membershipInvitationEmail({ ...base, projectName: null, link: 'https://app.example.test/invite/accept?token=a&b="x"<y>' });
    expect(mail.html).not.toContain(">المشروع<");
    expect(mail.html).not.toContain('"x"<y>');
    expect(mail.html).toContain("token=a&amp;b=&quot;x&quot;&lt;y&gt;");
  });
});

// 2026-12-17: Arabic with embedded Latin (a company, a project code, a date, an address, OTP) rendered in the wrong order, and the role showed its raw code.
describe("invitation mail: order-safe markup and the role in each part's language", () => {
  const invitation = { companyName: "Example Builders Co.", projectName: "VIL-7 · Example Villas", roleCode: "SITE_ENGINEER", roleName: "SITE_ENGINEER", link: "https://app.example.test/invite/accept?token=t0k3n&x=1", expiresOn: "2026-12-24" };
  const arPart = (html: string) => html.slice(html.indexOf('data-mail-part="ar"'), html.indexOf('data-mail-part="en"'));
  const enPart = (html: string) => html.slice(html.indexOf('data-mail-part="en"'));

  it("ar: the Arabic part is an RTL container with lang=ar; every Latin value in it is an isolated LTR span, the link an LTR block, OTP isolated", () => {
    const { html } = membershipInvitationEmail(invitation);
    expect(html).toMatch(/^<!DOCTYPE html><html lang="ar" dir="rtl">/);
    expect(html).toContain('<td dir="rtl" lang="ar" data-mail-part="ar"');
    const ar = arPart(html);
    // the lead sentence: Arabic words, then each value isolated in its own direction, in reading order
    expect(ar).toContain('دُعيت للانضمام إلى شركة «<span dir="ltr" style="unicode-bidi:isolate">Example Builders Co.</span>» في مشروع «<span dir="ltr" style="unicode-bidi:isolate">VIL-7 · Example Villas</span>» بدور «<span dir="rtl" style="unicode-bidi:isolate">مهندس الموقع</span>».');
    // the date in the details card and OTP in the second step
    expect(ar).toContain('<span dir="ltr" style="unicode-bidi:isolate">2026-12-24</span>');
    expect(ar).toContain('رمز دخول (<span dir="ltr" style="unicode-bidi:isolate">OTP</span>)');
    // the address: a paragraph of its own, left to right, the link itself LTR too (escaped)
    expect(ar).toContain('<p dir="ltr" style="margin:2px 0 0;text-align:left;font-size:12px;line-height:1.7"><a href="https://app.example.test/invite/accept?token=t0k3n&amp;x=1" dir="ltr"');
    // no bare Latin value sits directly in Arabic text: what follows each «, up to the next tag, is Arabic or nothing
    for (const match of Array.from(ar.matchAll(/«([^<«»]*)/g))) expect(match[1]).toMatch(/^[\u0600-\u06FF\s]*$/);
  });

  it("ar: the role is shown by its Arabic display name, never its raw code, in the text, the html and the subject", () => {
    const mail = membershipInvitationEmail(invitation);
    expect(mail.text).toContain(`بدور «${iso("مهندس الموقع")}»`);
    expect(arPart(mail.html)).toContain("مهندس الموقع");
    expect(mail.text + mail.html + mail.subject).not.toContain("SITE_ENGINEER");
  });

  it("en: the English part is an LTR container with lang=en, with the role's English display name and the values isolated", () => {
    const mail = membershipInvitationEmail(invitation);
    expect(mail.html).toContain('<td dir="ltr" lang="en" data-mail-part="en"');
    const en = enPart(mail.html);
    expect(en).toContain('You are invited to join «<span dir="ltr" style="unicode-bidi:isolate">Example Builders Co.</span>» on the project «<span dir="ltr" style="unicode-bidi:isolate">VIL-7 · Example Villas</span>» as «<span dir="ltr" style="unicode-bidi:isolate">Site Engineer</span>».');
    expect(en).not.toContain("مهندس الموقع");
    expect(mail.text).toContain(`as «${iso("Site Engineer")}».`);
    expect(mail.text).toContain(`Accept the invitation:\n${invitation.link}`);
  });

  it("an Arabic company name in the English part is isolated right to left, so the English sentence keeps its order", () => {
    const { html } = membershipInvitationEmail({ ...invitation, companyName: "شركة المثال للمقاولات", projectName: null });
    expect(enPart(html)).toContain('join «<span dir="rtl" style="unicode-bidi:isolate">شركة المثال للمقاولات</span>» as');
  });

  it("the plain text never wraps the link in invisible characters (a mail client must still detect it), and each link stands on its own line", () => {
    const { text } = membershipInvitationEmail(invitation);
    expect(text.split("\n").filter(line => line === invitation.link)).toHaveLength(2);
    expect(text).not.toContain(`${FSI}https`);
  });

  it("fallbacks: a company's own role keeps its name in both parts; a role with neither code nor name shows «—»", () => {
    const custom = membershipInvitationEmail({ ...invitation, roleCode: "IM_SITE", roleName: "مشرف الموقع" });
    expect(arPart(custom.html)).toContain("مشرف الموقع");
    expect(enPart(custom.html)).toContain("مشرف الموقع");
    const none = membershipInvitationEmail({ ...invitation, roleCode: null, roleName: "" });
    expect(none.text).toContain(`بدور «${iso("—")}»`);
    expect(none.text).toContain(`as «${iso("—")}»`);
  });
});

describe("roleDisplayName (shared with the screens)", () => {
  it("names a built-in role in ar, en and ur, keeps a company's own name, and spells an unnamed unknown code as words", () => {
    expect(roleDisplayName({ code: "SITE_ENGINEER", name: "x" }, "ar")).toBe("مهندس الموقع");
    expect(roleDisplayName({ code: "SITE_ENGINEER", name: "x" }, "en")).toBe("Site Engineer");
    expect(roleDisplayName({ code: "SITE_ENGINEER", name: "x" }, "ur")).toBe("سائٹ انجینئر");
    expect(roleDisplayName({ code: "IM_SITE", name: "Site lead" }, "ar")).toBe("Site lead");
    expect(roleDisplayName({ code: "CUSTOM_ROLE", name: "" }, "en")).toBe("Custom role");
    expect(roleDisplayName({ code: null, name: null }, "ar")).toBe("");
  });
});
