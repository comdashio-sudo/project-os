/** @vitest-environment jsdom */
// Q-94: the reservation screen — a villa with an approved share can be reserved for; a villa without one says «لا حصة معتمدة» and offers no reserve
// button; a material with no share at all says why and how to give it one; an open reservation can be released.
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ board: undefined as unknown, reserved: [] as unknown[], released: [] as unknown[], linked: [] as unknown[] }));
vi.mock("@/lib/trpc", () => {
  const mutation = (key: "reserved" | "released" | "linked") => () => ({ mutate: (input: unknown) => (h as Record<string, unknown[]>)[key].push(input), isPending: false, error: null });
  return { trpc: { warehouses: {
    reservationOptions: { useQuery: () => ({ isLoading: false, refetch: () => undefined, data: { warehouses: [{ id: "w1", code: "WH-1", name: "Main" }], boqItems: [{ id: "b1", code: "BOQ-PL", description: "Plaster", unitOfMeasure: "m2" }], materials: [{ id: "m1", code: "GYPSUM-BAG", description: "Gypsum", unitOfMeasure: "bag", boqLinks: [{ boqCode: "BOQ-PL", factor: 0.4 }] }] } }) },
    reservationBoard: { useQuery: () => ({ data: h.board, refetch: () => undefined }) },
    reserveForUnit: { useMutation: mutation("reserved") },
    releaseReservation: { useMutation: mutation("released") },
    saveMaterialBoqLink: { useMutation: mutation("linked") },
  } } };
});
vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ language: "ar", isArabic: true }) }));

import { MaterialReservations } from "./MaterialReservations";

const villas = [
  { unitId: "u1", unitNumber: 1, blockCode: "B1", modelCode: "A", share: 20, held: 15, remaining: 5 },
  { unitId: "u3", unitNumber: 3, blockCode: "B1", modelCode: "B", share: null, held: 0, remaining: null },
];
const boardWith = (over: object = {}) => ({ unitOfMeasure: "bag", onHand: 30, reservedOpen: 15, free: 15, hasApprovedShare: true, villas, reservations: [{ id: "r1", unitId: "u1", unitNumber: 1, reserved: 15, issued: 0, released: 0, open: 15, status: "open", note: null, createdAt: new Date() }], ...over });

describe("MaterialReservations", () => {
  afterEach(cleanup);
  beforeEach(() => { h.board = boardWith(); h.reserved = []; h.released = []; });

  it("shows the stock and each villa's share; reserves for villa 1 with the typed quantity", () => {
    render(<MaterialReservations tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-reservation-free]")!.textContent).toContain("15");
    const row = document.querySelector('[data-reservation-villa="1"]')!;
    expect(row.textContent).toContain("20");
    fireEvent.change(screen.getByLabelText("الكمية · الفيلا 1"), { target: { value: "4" } });
    fireEvent.submit(row.querySelector("form")!);
    expect(h.reserved).toEqual([{ tenantId: "t", projectId: "p", warehouseId: "w1", materialId: "m1", pmcUnitId: "u1", quantity: 4 }]);
  });

  it("NEGATIVE: a villa without an approved share says «لا حصة معتمدة» and has no reserve button", () => {
    render(<MaterialReservations tenantId="t" projectId="p" />);
    const row = document.querySelector('[data-reservation-villa="3"]')!;
    expect(row.querySelector("[data-villa-no-share]")!.textContent).toBe("لا حصة معتمدة");
    expect(row.querySelector("form")).toBeNull();
    expect(row.querySelector("button")).toBeNull();
  });

  it("NEGATIVE: a material with no share for any villa says why and how to give it one", () => {
    h.board = boardWith({ hasApprovedShare: false, villas: villas.map(villa => ({ ...villa, share: null, remaining: null })), reservations: [] });
    render(<MaterialReservations tenantId="t" projectId="p" />);
    expect(document.querySelector("[data-no-approved-share]")!.textContent).toContain("لا حصة معتمدة");
    expect(document.querySelectorAll('[data-reservation-villa] form')).toHaveLength(0);
    expect(document.querySelector("[data-material-boq-link]")).not.toBeNull();
  });

  it("releases an open reservation", () => {
    render(<MaterialReservations tenantId="t" projectId="p" />);
    fireEvent.click(screen.getByRole("button", { name: "ألغِ المفتوح" }));
    expect(h.released).toEqual([{ tenantId: "t", projectId: "p", reservationId: "r1" }]);
  });
});
