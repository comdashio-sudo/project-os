import { describe, expect, it } from "vitest";
import { membershipInvitationEmail } from "./emailNotifications";

// Q-12 (c): the invitation mail's words. Synthetic names only.
describe("membership invitation e-mail", () => {
  const base = { companyName: "Example Builders Co.", roleName: "Site engineer", link: "https://app.example.test/invite/accept?token=abc", expiresOn: "2026-11-19" };
  it("names the company, the project and the role, Arabic first, with the link and the expiry", () => {
    const mail = membershipInvitationEmail({ ...base, projectName: "VIL-7 · Example Villas" });
    expect(mail.subject).toBe("دعوة للانضمام إلى Example Builders Co. — مشروع VIL-7 · Example Villas");
    expect(mail.text.indexOf("دُعيت للانضمام إلى شركة «Example Builders Co.» في مشروع «VIL-7 · Example Villas» بدور «Site engineer».")).toBe(0);
    expect(mail.text).toContain("صالحة حتى 2026-11-19");
    expect(mail.text).toContain("You are invited to join «Example Builders Co.» on the project «VIL-7 · Example Villas» as «Site engineer».");
    expect(mail.text).toContain(base.link);
  });
  it("a company-wide invitation names no project, and markup in a name is escaped in the html", () => {
    const mail = membershipInvitationEmail({ ...base, companyName: "<b>Co</b>", projectName: null });
    expect(mail.subject).toBe("دعوة للانضمام إلى <b>Co</b>");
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
    for (const word of ["الشركة", "المشروع", "الدور", "صالحة حتى", "Example Builders Co.", "VIL-7 · Example Villas", "Site engineer", "2026-11-19", "رمز دخول (OTP)", "sign-in code (OTP)", "لا تشاركه", "do not share it"]) expect(mail.html).toContain(word);
    expect(mail.html).toContain('dir="rtl"');
    expect(mail.html).toContain('dir="ltr"');
    expect(mail.text).toContain("الخطوات:");
    expect(mail.text).toContain(`قبول الدعوة: ${base.link}`);
  });
  it("a company-wide invitation shows no project row, and a link with markup characters is escaped in every attribute and text", () => {
    const mail = membershipInvitationEmail({ ...base, projectName: null, link: 'https://app.example.test/invite/accept?token=a&b="x"<y>' });
    expect(mail.html).not.toContain(">المشروع<");
    expect(mail.html).not.toContain('"x"<y>');
    expect(mail.html).toContain("token=a&amp;b=&quot;x&quot;&lt;y&gt;");
  });
});
