// @vitest-environment jsdom
import React from "react";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import FreeVatTemplate, { FREE_VAT_TEMPLATE_FILE } from "./FreeVatTemplate";
import { pageGate } from "@shared/storeCatalog";

const state = vi.hoisted(() => ({ language: "ar" as "ar" | "en" | "ur" }));
vi.mock("@/components/LanguageToggle", () => ({ LanguageToggle: () => <button type="button">Language</button> }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: state.language, isArabic: state.language === "ar" }) }));
vi.mock("wouter", () => ({ Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a> }));

afterEach(() => { cleanup(); state.language = "ar"; });

describe("the free VAT invoice-check template page (owner, 2026-12-23)", () => {
  it("downloads the template straight from the site, with no sign-up, and leads on to Zero Data Entry and the store's order form", () => {
    const { container } = render(<FreeVatTemplate />);
    const download = container.querySelector('[data-cta="download-vat-template"]') as HTMLAnchorElement;
    expect(download.getAttribute("href")).toBe("/store/samples/dashio-vat-invoice-check.xlsx");
    expect(download.hasAttribute("download")).toBe(true);
    expect(container.querySelector('[data-cta="to-zde"]')?.getAttribute("href")).toBe("/products/zero-data-entry");
    expect(container.querySelector('[data-cta="to-order"]')?.getAttribute("href")).toBe("/services/documents-to-excel#order");
    // the free file, then the paid table that finishes the job, with its launch price and what comes after it
    expect(container.querySelector('[data-cta="free-to-table"]')?.getAttribute("href")).toBe("/services/invoices-to-table?utm_source=free-tool&utm_campaign=vat"); expect((container.querySelector("[data-free-to]")?.textContent ?? "").replace(/[\u2066-\u2069]/g, "")).toMatch(/49 .*شامل الضريبة.*لأول 50 .*ثم 99/);
    expect(container.textContent).not.toContain("TikTok");
    expect(container.querySelectorAll("[data-checks] li").length).toBe(4);
    expect(container.textContent).not.toMatch(/تسجيل الدخول|sign in/i);
  });

  it("while Zero Data Entry's page offers the e-invoice checker, says so: XML files free now, sale not open, never a sample only or a week (coordinator, 2026-12-25)", () => {
    expect(pageGate("ZERO_DATA_ENTRY")).toBe("ZDE_XML"); // when that gate closes, the page goes back to its reader's words: turn this test round then
    for (const language of ["ar", "en", "ur"] as const) {
      state.language = language;
      const { container, unmount } = render(<FreeVatTemplate />);
      const line = container.querySelector("[data-zde-line]")?.textContent ?? "";
      expect(line).toMatch(/XML/);
      expect(line).toMatch(/البيع لم يُفتح بعد|sale has not opened yet|فروخت ابھی شروع نہیں ہوئی/);
      expect(line).not.toMatch(/مثال جاهز|ready sample|تیار نمونے|قريباً|opens soon|جلد کھلے|أسبوعاً|for a week|ایک ہفتہ|PDF|Word/);
      unmount();
    }
  });

  it("reads in English too", () => {
    state.language = "en";
    const { container } = render(<FreeVatTemplate />);
    expect(container.textContent).toContain("VAT invoice check template");
    expect(container.textContent).toContain("Download the template (Excel)");
  });

  it("ships the exact file: v3's formulas as they passed the quality thread's 25 cases (2026-12-24), plain example names and stored results (2026-12-25), a workbook with no macros and no link out", () => {
    const file = readFileSync(path.join(process.cwd(), "client/public", FREE_VAT_TEMPLATE_FILE));
    expect(createHash("sha256").update(file).digest("hex").startsWith("59b53f97")).toBe(true);
    expect(file.subarray(0, 2).toString()).toBe("PK"); // an .xlsx is a zip
    expect(file.includes(Buffer.from("vbaProject"))).toBe(false);
    expect(file.includes(Buffer.from("externalLink"))).toBe(false);
  });
});
