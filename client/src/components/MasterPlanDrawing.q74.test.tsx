/** @vitest-environment jsdom */
// Q-74: the owner's PDF showed a grey plan with no numbers and asked whether the link worked. Synthetic fixtures only (a made-up plan of numbered squares).
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MasterPlanDrawing } from "./MasterPlanDrawing";

vi.setConfig({ testTimeout: 30_000 }); // these draw 200 to 1,230 shapes: 4–5 s alone, over the default 5 s when the whole suite runs at once (main's CI failed on it)
const state = vi.hoisted(() => ({ data: undefined as unknown, vector: vi.fn() }));
vi.mock("@/_core/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: 7, name: "Planner" } }) }));
vi.mock("@/lib/raster/pdfVector", () => ({ readPdfVector: (...args: unknown[]) => state.vector(...args) }));
vi.mock("@/components/ds", async importOriginal => ({ ...(await importOriginal<typeof import("@/components/ds")>()), Select: (await import("../test/dsSelectStandIn")).NativeSelect }));
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "en", isArabic: false, isRtl: false }) }));
vi.mock("@/lib/trpc", () => {
  const mutation = () => ({ useMutation: () => ({ mutateAsync: vi.fn(), isPending: false }) });
  return { trpc: {
    useUtils: () => ({ masterPlans: { drawingLayout: { fetch: vi.fn(), invalidate: vi.fn() } } }),
    directUploads: { create: mutation() },
    pmc: { qcMap: { useQuery: () => ({ data: undefined, error: null }) }, siteMap: { useQuery: () => ({ data: { activities: [], units: [] }, error: null }) } },
    masterPlans: {
      list: { useQuery: () => ({ data: state.data, isLoading: false, error: null, refetch: vi.fn() }) },
      drawingUnits: { useQuery: (input: { masterPlanVersionId: string }) => {
        const data = state.data as { entities: Array<Record<string, unknown>> };
        return { data: { source: "plan", units: data.entities.filter(entity => entity.masterPlanVersionId === input.masterPlanVersionId).map(entity => ({ ...entity, blockCode: null, modelCode: null })) }, error: null, refetch: vi.fn() };
      } },
      drawingLayout: { useQuery: () => ({ data: undefined, isLoading: false, error: null, refetch: vi.fn() }) },
      uploadDrawingVersion: mutation(), saveDrawing: mutation(), saveDrawingLayout: mutation(), linkDrawingUnit: mutation(), unlinkDrawingUnit: mutation(), saveDrawingCalibration: mutation(),
    },
  } };
});

const code = (n: number) => `B1-U-${String(n).padStart(4, "0")}`;
const unit = (n: number) => ({ id: `unit-${n}`, masterPlanVersionId: "v1", code: code(n), name: code(n), entityType: "unit", status: "not_started", progressPercent: "0" });
/** `villas` numbered squares in rows of 40 (10 wide, 20 apart), `labelled` of them carrying their number, plus one big unnumbered frame. */
function drawing(villas: number, labelled: number) {
  const polygon = (id: string, x: number, y: number, size = 10) => ({ id, layer: "PDF", points: [{ x, y }, { x: x + size, y }, { x: x + size, y: y + size }, { x, y: y + size }], source: "lwpolyline" as const });
  const polygons = [polygon("frame", -5, -5, 90)];
  const texts = [] as Array<{ layer: string; position: { x: number; y: number }; text: string }>;
  for (let n = 1; n <= villas; n += 1) {
    const x = ((n - 1) % 40) * 20; const y = Math.floor((n - 1) / 40) * 20;
    polygons.push(polygon(`s${n}`, x, y));
    if (n <= labelled) texts.push({ layer: "PDF", position: { x: x + 5, y: y + 5 }, text: code(n) });
  }
  return { drawing: { layers: ["PDF"], polygons, texts, warnings: [], ignoredEntities: {} }, pageCount: 1, polygonCount: polygons.length, textCount: texts.length, outlinesSetAside: 0 };
}
async function open(villas: number, labelled: number, confirmAll = true) {
  state.data = { plans: [{ id: "plan-1", code: "MP-1", title: "Plan", status: "active", createdAt: new Date("2026-10-01") }], versions: [{ id: "v1", masterPlanId: "plan-1", versionNumber: 1 }], entities: Array.from({ length: villas }, (_, i) => unit(i + 1)) };
  state.vector.mockResolvedValue(drawing(villas, labelled));
  const view = render(<MasterPlanDrawing tenantId="t" projectId="p" />);
  const input = view.container.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files: [new File(["%PDF synthetic"], "plan.pdf")] } });
  await waitFor(() => expect(view.container.querySelector("[data-vector-note]")).toBeTruthy());
  if (confirmAll) { fireEvent.click(view.container.querySelector("[data-confirm-all]")!); await waitFor(() => expect(screen.getByText(new RegExp(`Confirmed: ${labelled} `))).toBeTruthy()); }
  return view;
}
afterEach(() => { cleanup(); state.data = undefined; state.vector.mockReset(); });

describe("Q-74: did the link work, what is each colour, where are the numbers", () => {
  it("(1) says «Linked 200 of 200 villas» in green, names the unnumbered frame apart, and says nothing has started", async () => {
    const { container } = await open(200, 200);
    const sentence = container.querySelector("[data-link-sentence]")!;
    expect(sentence.textContent).toBe("Linked 200 of 200 villas");
    expect(sentence.getAttribute("data-link-sentence")).toBe("all");
    expect(container.querySelector("[data-no-number]")?.textContent).toMatch(/^1 shape carries no villa number/);
    expect(container.querySelector("[data-nothing-started]")?.textContent).toMatch(/Every villa is still at no progress/);
  });

  it("(1) a shortage is said with the count and a way to it", async () => {
    const { container } = await open(10, 8);
    expect(container.querySelector("[data-link-sentence]")!.textContent).toMatch(/^Linked 8 of 10 villas, 2 left/);
    expect(container.querySelector("[data-link-sentence]")!.getAttribute("data-link-sentence")).toBe("some");
    fireEvent.click(container.querySelector("[data-show-remaining]")!);
    expect(container.querySelectorAll("polygon[aria-pressed='true']").length).toBe(1);
  });

  it("(2) «not started» and «not linked» look different: solid fill and border against no fill and a red dashed border; the key names all six", async () => {
    const { container } = await open(10, 10);
    const polygons = Array.from(container.querySelectorAll("polygon[data-look]"));
    const linked = polygons.find(node => node.getAttribute("data-look") === "linked")!;
    const frame = polygons.find(node => node.getAttribute("data-look") === "unlinked")!;
    expect(linked.getAttribute("fill")).toBe("var(--status-todo)");
    expect(Number(linked.getAttribute("fill-opacity"))).toBeGreaterThanOrEqual(0.9);
    expect(linked.getAttribute("stroke-dasharray")).toBeNull();
    expect(frame.getAttribute("fill")).toBe("none");
    expect(frame.getAttribute("stroke")).toBe("var(--status-blocked)");
    expect(frame.getAttribute("stroke-dasharray")).toBeTruthy();
    expect(linked.getAttribute("vector-effect")).toBe("non-scaling-stroke");
    expect(Array.from(container.querySelectorAll("[data-shape-key] li")).map(node => node.textContent)).toEqual(["Not started", "In progress", "Complete", "Stopped", "Proposed", "Not linked"]);
  });

  it("(6) + Q-78 (2): what a villa shows follows its size on screen — at the fitted size a 12-pixel villa holds only its short number (9 px or more), never the step's lines", async () => {
    const { container } = await open(200, 200);
    // 40 villas of 10 units across an ~800-unit plan fitted into 1,000 px: about 12 px each — at most a one-digit number at 9 px, never the step's lines
    const fitted = Array.from(container.querySelectorAll("[data-villa-number]")).map(text => text.textContent);
    expect(fitted.every(text => /^\d$/.test(text ?? ""))).toBe(true);
    expect(container.querySelectorAll("[data-villa-detail]").length).toBe(0);
    // two steps in (150%, about 19 px a villa): «42» fits (16 px wide at 9 px), «123» does not (24 px) — so exactly villas 1–99 show their number, whole
    fireEvent.change(container.querySelector('input[type="range"]')!, { target: { value: "150" } });
    await waitFor(() => expect(container.querySelector("[data-zoom-percent]")?.textContent).toBe("150%"));
    await waitFor(() => expect(container.querySelectorAll("[data-villa-number]").length).toBe(99));
    expect(Array.from(container.querySelectorAll("[data-villa-number]")).every(text => /^\d{1,2}$/.test(text.textContent ?? ""))).toBe(true);
    expect(container.querySelectorAll("[data-villa-detail]").length).toBe(0);
    fireEvent.change(container.querySelector('input[type="range"]')!, { target: { value: "100" } });
    await waitFor(() => expect(container.querySelector("[data-zoom-percent]")?.textContent).toBe("100%"));
    // NEGATIVE: zoomed out below the fit, every villa is colour only and the screen says how to see the numbers, with the button to get there
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    await waitFor(() => expect(container.querySelectorAll("[data-villa-number]").length).toBe(0));
    expect(container.querySelector("[data-numbers-note]")?.textContent).toMatch(/Zoom in to see the villa numbers/);
    fireEvent.click(screen.getByRole("button", { name: "Zoom to where numbers show" }));
    await waitFor(() => expect(container.querySelectorAll("[data-villa-number]").length).toBeGreaterThan(0));
    expect(container.querySelector("[data-numbers-note]")).toBeNull();
  });

  it("(6) a hint gives a villa's number and state, and a villa is reached by its number", async () => {
    const { container } = await open(200, 200);
    fireEvent.pointerEnter(container.querySelector("polygon[aria-label*='B1-U-0005']")!);
    expect(container.querySelector("[data-villa-hint]")!.textContent).toMatch(/Villa 5.*Not started/);
    fireEvent.click(container.querySelector("[data-goto-villa] button")!);
    fireEvent.click(await screen.findByRole("option", { name: /^B1-U-0042|^42/ }));
    await waitFor(() => expect(container.querySelector("[data-villa-hint]")!.textContent).toMatch(/Villa 42/));
    expect(container.querySelector("polygon[aria-label*='B1-U-0042']")!.getAttribute("aria-pressed")).toBe("true");
  });
});
