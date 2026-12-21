// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));
import { VillaMap } from "./VillaMap";

// Q-67 (6): the map as a way to choose villas. Synthetic shapes only.
const square = (villa: string, x: number) => ({ villa, points: [{ x, y: 0 }, { x: x + 10, y: 0 }, { x: x + 10, y: 10 }, { x, y: 10 }] });
const villas = [
  { villa: "700", number: 700, block: "BLK 33", phase: "PH1", model: "C", status: "COMPLETE" }, { villa: "701", number: 701, block: "BLK 33", phase: "PH1", model: "C", status: "IN_PROGRESS" },
  { villa: "702", number: 702, block: "BLK 34", phase: "PH2", model: "D", status: "NOT_STARTED" },
];
afterEach(() => cleanup());

function Harness({ models, onSent, list = villas }: { models: string[] | null; onSent?: (villas: string[]) => void; list?: typeof villas | Array<Omit<(typeof villas)[number], "status"> & { status: string | null }> }) {
  const [chosen, setChosen] = React.useState<string[]>([]);
  return <VillaMap shapes={[square("700", 0), square("701", 20), square("702", 40)]} yUp={false} villas={list as typeof villas} models={models} chosen={chosen} onChosen={next => { setChosen(next); onSent?.(next); }} />;
}

describe("VillaMap (Q-67 6)", () => {
  it("POSITIVE: each villa is coloured by the item's status; a tap chooses and a second tap un-chooses; a block's name chooses its villas; the bar counts them", () => {
    const sent = vi.fn();
    render(<Harness models={["C", "D"]} onSent={sent} />);
    const villa = (number: string) => document.querySelector(`[data-map-villa="${number}"]`)!;
    expect(villa("700").querySelector("polygon")!.getAttribute("class")).toContain("fill-success");
    expect(villa("701").querySelector("polygon")!.getAttribute("class")).toContain("fill-warning");
    expect(villa("702").querySelector("polygon")!.getAttribute("class")).toContain("fill-muted-foreground/35");
    fireEvent.click(villa("702"));
    expect(villa("702").getAttribute("aria-pressed")).toBe("true");
    // the villa keeps its number (the choice is the pressed state and the bold outline, no longer a ✓); an unchosen villa is not pressed
    expect(villa("702").querySelector("text")!.textContent).toBe("702");
    expect(villa("702").getAttribute("data-chosen")).toBe("true");
    expect(villa("701").getAttribute("aria-pressed")).toBe("false");
    expect(villa("702").querySelector("polygon")!.getAttribute("stroke-width")).toBe("2.5");
    // the block names are hidden until asked for
    expect(screen.queryByRole("button", { name: "BLK 33" })).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: "Show block names" }));
    fireEvent.click(screen.getByRole("button", { name: "BLK 33" }));
    expect(sent).toHaveBeenLastCalledWith(["702", "700", "701"]);
    expect(document.querySelector("[data-map-chosen]")!.textContent).toBe("3 villas chosen");
    fireEvent.click(villa("702"));
    expect(sent).toHaveBeenLastCalledWith(["700", "701"]);
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(sent).toHaveBeenLastCalledWith([]);
  });

  it("NEGATIVE: a villa the item does not apply to (its model) is faded and cannot be chosen, by a tap or with its block", () => {
    const sent = vi.fn();
    render(<Harness models={["C"]} onSent={sent} />);
    const off = document.querySelector('[data-map-villa="702"]')!;
    expect(off.getAttribute("aria-disabled")).toBe("true");
    expect(off.querySelector("polygon")!.getAttribute("class")).toContain("fill-transparent");
    fireEvent.click(off);
    expect(sent).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: "Show block names" }));
    fireEvent.click(screen.getByRole("button", { name: "BLK 34" }));
    expect(sent).toHaveBeenLastCalledWith([]);
  });

  it("owner's request 2026-12-20 POSITIVE: with an item chosen the updated villas are marked (green ✓ complete, amber ◐ in progress), named in their label, with the legend and the count; the model colours step aside", () => {
    render(<Harness models={["C", "D"]} />);
    const villa = (number: string) => document.querySelector(`[data-map-villa="${number}"]`)!;
    expect(villa("700").getAttribute("data-unit-mark")).toBe("COMPLETE");
    expect(villa("700").querySelector("polygon")!.getAttribute("class")).toContain("fill-success");
    // the model colour (an inline fill) does not cover the status colour while an item is chosen
    expect((villa("700").querySelector("polygon") as SVGPolygonElement).style.fill).toBe("");
    expect(villa("700").getAttribute("aria-label")).toBe("Villa 700 · Complete (updated)");
    expect(villa("700").querySelector("title")!.textContent).toBe("Villa 700 · Complete (updated)");
    expect(villa("700").querySelector("text")!.textContent).toBe("✓ 700");
    expect(villa("701").getAttribute("data-unit-mark")).toBe("IN_PROGRESS");
    expect(villa("701").querySelector("text")!.textContent).toBe("◐ 701");
    expect(villa("702").getAttribute("data-unit-mark")).toBe("NOT_UPDATED");
    expect(villa("702").querySelector("polygon")!.getAttribute("class")).toContain("fill-muted-foreground/35");
    expect(villa("702").getAttribute("aria-label")).toBe("Villa 702 · Not updated yet");
    const legend = screen.getByRole("list", { name: "Unit status for this item" });
    expect(Array.from(legend.querySelectorAll("li")).map(item => item.textContent)).toEqual(["✓Complete (updated)", "◷Done · awaiting review", "◐In progress (updated)", "Not updated yet"]);
    expect(document.querySelector("[data-unit-updated-count]")!.textContent).toBe("2 of 3 updated for this item");
    expect(screen.queryByRole("checkbox", { name: "Villa type colours" })).toBeNull();
  });

  it("owner's request 2026-12-20 NEGATIVE: before an item is chosen (no status from the server) nothing is marked, no legend, and the model colours stay; a villa the item does not apply to is not counted", () => {
    render(<Harness models={null} list={villas.map(villa => ({ ...villa, status: null }))} />);
    const villa = (number: string) => document.querySelector(`[data-map-villa="${number}"]`)!;
    expect(villa("700").hasAttribute("data-unit-mark")).toBe(false);
    expect(villa("700").getAttribute("aria-label")).toBe("Villa 700");
    expect(villa("700").querySelector("text")!.textContent).toBe("700");
    expect((villa("700").querySelector("polygon") as SVGPolygonElement).style.fill).not.toBe("");
    expect(document.querySelector("[data-unit-legend]")).toBeNull();
    expect(screen.getByRole("checkbox", { name: "Villa type colours" })).toBeTruthy();
    cleanup();
    render(<Harness models={["C"]} />);
    // 702 (model D) does not take the item: it is neither marked nor counted
    expect(document.querySelector('[data-map-villa="702"] text')!.textContent).toBe("702");
    expect(document.querySelector("[data-unit-updated-count]")!.textContent).toBe("2 of 2 updated for this item");
  });
});
