// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

// Owner's order 18-12: the P6 preview's affected rows, as the server returned them (synthetic rows), on the screen and in the Excel file.
const h = vi.hoisted(() => ({ build: vi.fn(async () => new ArrayBuffer(8)), download: vi.fn() }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));
vi.mock("@/lib/excelExport", () => ({ buildTableWorkbook: h.build, downloadWorkbook: h.download, exportFileName: (base: string) => `${base}.xlsx` }));
import { P6ImportImpact, impactLines, type ImpactRow } from "./P6ImportImpact";

const rows: ImpactRow[] = [
  { entity: "activities", key: "T1", label: "First", action: "update", changes: [{ field: "name", from: "First", to: "First renamed" }, { field: "plannedValue", from: "1000", to: "1200" }], conflict: null, consequence: "UPDATED" },
  { entity: "activities", key: "T3", label: "Third", action: "update", changes: [{ field: "percentComplete", from: "60", to: "40" }], conflict: "PROGRESS_OVERWRITTEN", consequence: "UPDATED" },
  { entity: "activities", key: "T5", label: "Fifth", action: "absent", changes: [], conflict: null, consequence: "KEPT" },
];
afterEach(() => { cleanup(); h.build.mockClear(); h.download.mockClear(); });

describe("P6ImportImpact", () => {
  it("counts, one line per changed field, the absent row kept, the conflict said", () => {
    render(<P6ImportImpact impact={rows} total={3} language="en" />);
    expect(document.querySelector('[data-impact-count="update"]')!.textContent).toContain("2");
    expect(document.querySelector('[data-impact-count="absent"]')!.textContent).toContain("1");
    expect(document.querySelector('[data-impact-count="conflict"]')!.textContent).toContain("1");
    expect(document.querySelectorAll('[data-impact-row="activities:T1"]')).toHaveLength(2);
    expect(document.querySelector('[data-impact-row="activities:T1"]')!.textContent).toContain("First renamed");
    expect(document.querySelector('[data-impact-row="activities:T5"]')!.textContent).toContain("never deleted");
    expect(document.querySelector('[data-impact-row="activities:T3"]')!.textContent).toContain("replaces progress");
    expect((document.querySelector("[data-impact-download]") as HTMLElement).className).toContain("min-h-11");
  });
  it("the filter shows the conflicts only; the file holds every line whatever the filter", async () => {
    render(<P6ImportImpact impact={rows} total={3} language="ar" />);
    fireEvent.click(Array.from(document.querySelectorAll('[role="radio"]')).find(node => node.textContent === "تعارضات")!);
    expect(document.querySelectorAll("[data-impact-row]")).toHaveLength(1);
    fireEvent.click(document.querySelector("[data-impact-download]")!);
    await waitFor(() => expect(h.download).toHaveBeenCalled());
    const call = h.build.mock.calls[0] as unknown as [{ rows: unknown[]; meta: { locale: string } }];
    expect(call[0].rows).toEqual(impactLines(rows)); expect(call[0].rows).toHaveLength(4); expect(call[0].meta.locale).toBe("ar");
  });
  it("NEGATIVE: nothing stored changes — said, no table; a list over the limit says so", () => {
    render(<P6ImportImpact impact={[]} total={0} language="ur" />);
    expect(document.querySelector("[data-p6-impact-none]")).toBeTruthy(); expect(document.querySelector("[data-impact-rows]")).toBeNull();
    cleanup();
    render(<P6ImportImpact impact={rows} total={25_000} language="en" />);
    expect(document.querySelector("[data-impact-truncated]")!.textContent).toContain("25,000");
  });
});
