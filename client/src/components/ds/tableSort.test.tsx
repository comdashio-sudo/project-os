/** @vitest-environment jsdom */
import React from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildExportLayout } from "@/lib/excelExport";
import { useTableSort } from "./DataTable";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true, isRtl: true }) }));
afterEach(cleanup);

type Row = { name: string; amount: number | null; share: number; day: string; at: Date };
const ROWS: Row[] = [
  { name: "بلوك 10", amount: 1200.5, share: 0.25, day: "2026-11-03", at: new Date("2026-11-03T09:00:00Z") },
  { name: "بلوك 2", amount: null, share: 1, day: "2026-10-28", at: new Date("2026-10-28T09:00:00Z") },
  { name: "أ بلوك", amount: -40, share: 0.075, day: "2026-12-01", at: new Date("2026-12-01T09:00:00Z") },
];
let shown: Row[] = [];
function Table() {
  const sort = useTableSort(ROWS, { name: row => row.name, amount: row => row.amount, share: row => row.share, day: row => row.day, at: row => row.at });
  shown = sort.rows;
  return <table><thead><tr>{(["name", "amount", "share", "day", "at"] as const).map(key => <th key={key} aria-sort={sort.ariaSort(key)}>{sort.header(key, key)}</th>)}</tr></thead>
    <tbody>{sort.rows.map(row => <tr key={row.name} data-row><td>{row.name}</td></tr>)}</tbody>
    <tfoot><tr data-total><td>الإجمالي</td></tr></tfoot></table>;
}
const order = () => screen.getAllByRole("row").slice(1).map(row => row.textContent);
const press = (name: string) => fireEvent.click(within(screen.getByRole("columnheader", { name: new RegExp(name) })).getByRole("button"));

describe("useTableSort (hand-built tables)", () => {
  it("keeps the given order until a header is pressed, then sorts names with digits as numbers (بلوك 2 before بلوك 10)", () => {
    render(<Table />);
    expect(order()).toEqual(["بلوك 10", "بلوك 2", "أ بلوك", "الإجمالي"]);
    press("name");
    expect(order()).toEqual(["أ بلوك", "بلوك 2", "بلوك 10", "الإجمالي"]);
    expect(screen.getByRole("columnheader", { name: /name/ }).getAttribute("aria-sort")).toBe("ascending");
    press("name");
    expect(order()).toEqual(["بلوك 10", "بلوك 2", "أ بلوك", "الإجمالي"]);
    expect(screen.getByRole("columnheader", { name: /name/ }).getAttribute("aria-sort")).toBe("descending");
  });

  it("numbers and percentages by value, negatives first; an empty value stays last in both directions; the totals row never moves", () => {
    render(<Table />);
    press("amount");
    expect(order()).toEqual(["أ بلوك", "بلوك 10", "بلوك 2", "الإجمالي"]);
    press("amount");
    expect(order()).toEqual(["بلوك 10", "أ بلوك", "بلوك 2", "الإجمالي"]);
    press("share");
    expect(order()).toEqual(["أ بلوك", "بلوك 10", "بلوك 2", "الإجمالي"]);
  });

  it("dates as dates (ISO day text and Date objects alike)", () => {
    render(<Table />);
    press("day");
    expect(order()).toEqual(["بلوك 2", "بلوك 10", "أ بلوك", "الإجمالي"]);
    press("at"); press("at");
    expect(order()).toEqual(["أ بلوك", "بلوك 10", "بلوك 2", "الإجمالي"]);
  });

  it("the rows handed to the Excel export are the shown order", () => {
    render(<Table />);
    press("amount");
    const layout = buildExportLayout([{ header: "name", value: (row: Row) => row.name }, { header: "amount", value: (row: Row) => row.amount, kind: "number" }], shown,
      { title: "t", company: "c", project: "p", exportedAt: new Date("2026-12-17T09:00:00Z"), locale: "ar" });
    expect(layout.rows.map(row => row[0].value)).toEqual(screen.getAllByRole("row").slice(1, -1).map(row => row.textContent));
  });
});
