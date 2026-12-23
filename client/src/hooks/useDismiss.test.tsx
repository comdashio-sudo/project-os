// @vitest-environment jsdom
// Owner 2026-12-23: pressing outside an open filter closes it, on every page. Synthetic data only.
import React, { useRef, useState } from "react";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));
import { ItemMultiSelect } from "@/components/ItemMultiSelect";
import { useDismiss } from "./useDismiss";

afterEach(() => { cleanup(); document.body.style.pointerEvents = ""; vi.useRealTimers(); });
const items = [{ code: "W-01", name: "Excavation" }, { code: "W-02", name: "Footings" }] as never[];
const press = (target: Element, pointerType = "mouse") => {
  for (const type of ["pointerdown", "pointerup"]) { const event = new MouseEvent(type, { bubbles: true, cancelable: true }); Object.defineProperty(event, "pointerType", { value: pointerType }); fireEvent(target, event); }
};
function Filters({ onChange = vi.fn() }: { onChange?: (next: string[]) => void }) {
  return <div><ItemMultiSelect items={items} selected={["W-01"]} onChange={onChange} label="First" /><ItemMultiSelect items={items} selected={[]} onChange={onChange} label="Second" /><button type="button">Elsewhere</button></div>;
}
const lists = () => screen.queryAllByRole("listbox").length;

describe("an open filter list closes on a press outside it", () => {
  it("POSITIVE: a press elsewhere closes it, and what was chosen stays as it was", () => {
    const onChange = vi.fn(); render(<Filters onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /First/ })); expect(lists()).toBe(1);
    press(screen.getByText("Elsewhere"));
    expect(lists()).toBe(0); expect(onChange).not.toHaveBeenCalled();
  });
  it("POSITIVE: opening a second filter closes the first, so two are never open together", () => {
    render(<Filters />);
    fireEvent.click(screen.getByRole("button", { name: /First/ }));
    const second = screen.getByRole("button", { name: /Second/ }); press(second); fireEvent.click(second);
    expect(lists()).toBe(1); expect(second.getAttribute("aria-expanded")).toBe("true");
  });
  it("POSITIVE: Escape closes it and gives the focus back to its button; moving on with Tab closes it too", () => {
    render(<Filters />); const first = screen.getByRole("button", { name: /First/ });
    fireEvent.click(first); screen.getByRole("searchbox").focus(); fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(lists()).toBe(0); expect(document.activeElement).toBe(first);
    fireEvent.click(first); act(() => screen.getByText("Elsewhere").focus()); expect(lists()).toBe(0);
  });
  it("NEGATIVE: a press inside (the search, an item) keeps it open", () => {
    const onChange = vi.fn(); render(<Filters onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /First/ }));
    press(screen.getByRole("searchbox")); const item = screen.getByRole("checkbox", { name: /Footings/ }); press(item); fireEvent.click(item);
    expect(lists()).toBe(1); expect(onChange).toHaveBeenCalledWith(["W-01", "W-02"]);
  });
  it("NEGATIVE: a finger that starts to scroll does not close it; a tap does", () => {
    render(<Filters />); fireEvent.click(screen.getByRole("button", { name: /First/ }));
    const down = new MouseEvent("pointerdown", { bubbles: true }); Object.defineProperty(down, "pointerType", { value: "touch" });
    fireEvent(screen.getByText("Elsewhere"), down); expect(lists()).toBe(1);
    press(screen.getByText("Elsewhere"), "touch"); expect(lists()).toBe(0);
  });
});

function Fold() {
  const ref = useRef<HTMLDivElement>(null); const [open, setOpen] = useState(true);
  useDismiss(ref, open, () => setOpen(false), { inline: true });
  return <div><div ref={ref}><button type="button" aria-expanded={open}>Filters</button>{open && <p>panel</p>}</div><p>below</p><div data-radix-popper-content-wrapper=""><span>option</span></div></div>;
}
describe("a folded filter panel that is part of the page", () => {
  it("POSITIVE: closes after the press has reached what was pressed", () => {
    vi.useFakeTimers(); render(<Fold />); press(screen.getByText("below"));
    expect(screen.queryByText("panel")).toBeTruthy(); act(() => { vi.advanceTimersByTime(300); }); expect(screen.queryByText("panel")).toBeNull();
  });
  it("NEGATIVE: a choice in a list opened from the panel does not close the panel, nor does the press that closes that list", () => {
    vi.useFakeTimers(); render(<Fold />); press(screen.getByText("option")); act(() => { vi.advanceTimersByTime(300); }); expect(screen.queryByText("panel")).toBeTruthy();
    document.body.style.pointerEvents = "none"; press(document.documentElement); act(() => { vi.advanceTimersByTime(300); }); expect(screen.queryByText("panel")).toBeTruthy();
  });
});

describe("no page can bring back a list that stays open", () => {
  it("GUARD: every hand-made floating panel uses useDismiss (Radix lists close by themselves)", () => {
    const root = path.resolve("client/src"); const missing: string[] = []; let found = 0;
    const walk = (dir: string) => { for (const entry of readdirSync(dir, { withFileTypes: true })) { const file = path.join(dir, entry.name);
      if (entry.isDirectory()) { if (file !== path.join(root, "components", "ui")) walk(file); continue; }
      if (!entry.name.endsWith(".tsx") || entry.name.includes(".test.")) continue;
      const source = readFileSync(file, "utf8");
      if (!/className="[^"]*\babsolute\b[^"]*\bz-\d+[^"]*\bshadow-(?:md|lg|xl)\b/.test(source)) continue;
      found += 1; if (!source.includes("useDismiss(")) missing.push(path.relative(root, file)); } };
    walk(root);
    expect(found).toBeGreaterThanOrEqual(3); expect(missing).toEqual([]);
  });
});
