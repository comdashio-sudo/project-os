// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));
import { SearchCombobox } from "./SearchCombobox";

// Q-67 (1): the one searchable list of the field screens — typed search, groups, «last used» first, the keyboard. Synthetic data only.
const options = [
  { value: "IP-001", code: "IP-001", label: "Excavation", group: "Q01 — Earthworks" },
  { value: "IP-002", code: "IP-002", label: "Footings", group: "Q02 — Structure" },
  { value: "IP-003", code: "IP-003", label: "Columns", group: "Q02 — Structure" },
];
afterEach(() => cleanup());

describe("SearchCombobox (Q-67)", () => {
  it("shows activity search before opening and closes results after a selection", () => {
    const onChange = vi.fn();
    render(<SearchCombobox data-combobox="activity" options={options} value="IP-001" onChange={onChange} />);
    const input = screen.getByRole("combobox");
    expect(input.getAttribute("placeholder")).toMatch(/name or code/);
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.change(input, { target: { value: "foot" } });
    fireEvent.click(screen.getByRole("option", { name: /Footings/ }));
    expect(onChange).toHaveBeenCalledWith("IP-002");
    expect(input.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("POSITIVE: opens on a press, filters as you type, and Enter chooses the highlighted option; arrows move the highlight", () => {
    const onChange = vi.fn();
    render(<SearchCombobox options={options} onChange={onChange} placeholder="Activity" />);
    fireEvent.click(screen.getByRole("combobox"));
    const search = screen.getByRole("textbox", { name: "Activity" });
    fireEvent.change(search, { target: { value: "Q02" } });
    expect(screen.getAllByRole("option").map(option => option.getAttribute("data-value"))).toEqual(["IP-002", "IP-003"]);
    fireEvent.keyDown(search, { key: "ArrowDown" });
    fireEvent.keyDown(search, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("IP-003");
  });

  it("POSITIVE: «last used» comes first while nothing is typed, and the groups are headed", () => {
    render(<SearchCombobox options={options} onChange={vi.fn()} recent={["IP-003", "GONE"]} placeholder="Activity" />);
    fireEvent.click(screen.getByRole("combobox"));
    const list = screen.getByRole("listbox");
    expect(list.textContent).toMatch(/^Last used.*Columns.*Q01 — Earthworks.*Excavation.*Q02 — Structure.*Footings.*Columns/);
    fireEvent.change(screen.getByRole("textbox", { name: "Activity" }), { target: { value: "col" } });
    expect(list.textContent).not.toContain("Last used");
  });

  it("POSITIVE: several can be chosen; the button then says how many", () => {
    const onChangeMany = vi.fn();
    const { rerender } = render(<SearchCombobox multiple options={options} values={[]} onChangeMany={onChangeMany} placeholder="Blocks" />);
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: /Columns/ }));
    expect(onChangeMany).toHaveBeenLastCalledWith(["IP-003"]);
    expect(screen.queryByRole("listbox")).toBeNull();
    rerender(<SearchCombobox multiple options={options} values={["IP-001", "IP-003"]} onChangeMany={onChangeMany} placeholder="Blocks" />);
    expect(screen.getByRole("combobox").textContent).toBe("Excavation, Columns");
    const many = Array.from({ length: 5 }, (_, index) => ({ value: `B${index}`, label: `BLK ${index}` }));
    rerender(<SearchCombobox multiple options={many} values={many.map(option => option.value)} onChangeMany={onChangeMany} placeholder="Blocks" />);
    expect(screen.getByRole("combobox").textContent).toBe("5 chosen");
  });

  it("NEGATIVE: a search that matches nothing says so and chooses nothing on Enter", () => {
    const onChange = vi.fn();
    render(<SearchCombobox options={options} onChange={onChange} placeholder="Activity" />);
    fireEvent.click(screen.getByRole("combobox"));
    const search = screen.getByRole("textbox", { name: "Activity" });
    fireEvent.change(search, { target: { value: "zzz" } });
    expect(screen.getByRole("listbox").textContent).toBe("No results");
    fireEvent.keyDown(search, { key: "Enter" });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("review of main's accessibility check (#586): a list with no label is named by its placeholder; inside a labelled field its label names it, not the placeholder", () => {
    render(<SearchCombobox options={options} onChange={vi.fn()} placeholder="Unit card" />);
    expect(screen.getByRole("combobox", { name: "Unit card" })).toBeTruthy();
    cleanup();
    render(<><label htmlFor="pick">Activity</label><SearchCombobox id="pick" options={options} onChange={vi.fn()} placeholder="Choose" /></>);
    expect(screen.getByRole("combobox", { name: "Activity" })).toBeTruthy();
  });
});

// Owner's note 2026-12-20: the section filter of «تحديث الإنجاز» showed each section twice — a grey monospace copy of its bilingual name squeezing the
// name into one word a line, with a sideways scrollbar. Synthetic names only.
describe("SearchCombobox option text (owner's note 2026-12-20)", () => {
  const sections = [
    { value: "أعمال الأبواب و النوافذ Doors and Windows", code: "أعمال الأبواب و النوافذ Doors and Windows", label: "أعمال الأبواب و النوافذ" },
    { value: "Finishes أعمال التشطيبات", code: "Finishes أعمال التشطيبات", label: "Finishes" },
    { value: "W-12", code: "W-12", label: "Plaster" },
    { value: "ACT-001C19D0", code: "ACT-001C19D0", label: "Putty for the annex walls" },
  ];
  it("POSITIVE: one label per option; a code that only repeats the name, or the generated ACT- key, is not shown; a real code is shown once, small, in the normal font", () => {
    render(<SearchCombobox data-combobox="section" options={sections} placeholder="Section" />);
    fireEvent.click(screen.getByRole("combobox"));
    const items = screen.getAllByRole("option");
    expect(items.map(item => item.querySelectorAll("[data-option-label]").length)).toEqual([1, 1, 1, 1]);
    expect(items.map(item => item.querySelector("[data-option-code]")?.textContent ?? null)).toEqual([null, null, "W-12", null]);
    expect(items[0].textContent).toBe("أعمال الأبواب و النوافذ");
    for (const item of items) {
      expect(item.querySelector(".font-mono")).toBeNull();
      expect(item.textContent).not.toMatch(/\bACT-[0-9A-F]{8}\b/);
    }
    // the list wraps long names at full width and never scrolls sideways
    expect(screen.getByRole("listbox").className).toContain("overflow-x-hidden");
    expect(items[0].querySelector("[data-option-label]")!.className).toContain("whitespace-normal");
  });
  it("NEGATIVE: the chosen option's button shows its name, without the repeated bilingual code or the generated key", () => {
    const { unmount } = render(<SearchCombobox data-combobox="section" options={sections} value={sections[0].value} placeholder="Section" />);
    expect(screen.getByRole("combobox").textContent).toBe("أعمال الأبواب و النوافذ");
    unmount();
    render(<SearchCombobox data-combobox="section" options={sections} value="ACT-001C19D0" placeholder="Section" />);
    expect(screen.getByRole("combobox").textContent).toBe("Putty for the annex walls");
  });
});
