import { describe, expect, it } from "vitest";
import { freeStock, issue, previewIssue, previewReserve, release, remainingShare, reserve } from "./materialReservation";

// Synthetic quantities only.
describe("material reservation", () => {
  it("shows the shortage before reserving: share first, then stock", () => {
    expect(previewReserve({ onHand: 100, share: 30, unitId: "v1", quantity: 40, reservations: [] })).toMatchObject({ code: "OVER_SHARE", short: 10 });
    expect(previewReserve({ onHand: 20, share: 30, unitId: "v1", quantity: 25, reservations: [] })).toMatchObject({ code: "OVER_STOCK", available: 20, short: 5 });
    expect(previewReserve({ onHand: 100, share: 30, unitId: "v1", quantity: 30, reservations: [] })).toBeNull();
  });
  it("second reservation sees the first (no double counting of the same stock)", () => {
    const a = reserve({ id: "a", onHand: 50, share: 40, unitId: "v1", quantity: 40, reservations: [] });
    expect(freeStock(50, a)).toBe(10);
    expect(previewReserve({ onHand: 50, share: 40, unitId: "v2", quantity: 15, reservations: a })).toMatchObject({ code: "OVER_STOCK", short: 5 });
    expect(() => reserve({ id: "b", onHand: 50, share: 40, unitId: "v2", quantity: 15, reservations: a })).toThrow("OVER_STOCK");
  });
  it("partial issue lowers shelf and open part together; free stock is unchanged by it", () => {
    const a = reserve({ id: "a", onHand: 50, share: 40, unitId: "v1", quantity: 40, reservations: [] });
    const step = issue({ onHand: 50, reservations: a, id: "a", quantity: 15.5 });
    expect(step.onHand).toBe(34.5);
    expect(step.reservations[0]).toMatchObject({ issued: 15.5 });
    expect(freeStock(step.onHand, step.reservations)).toBe(10);
    expect(remainingShare(40, "v1", step.reservations)).toBe(0);
    expect(previewIssue({ onHand: step.onHand, reservation: step.reservations[0]!, quantity: 24.5 })).toBeNull();
    expect(previewIssue({ onHand: step.onHand, reservation: step.reservations[0]!, quantity: 24.501 })).toMatchObject({ code: "OVER_SHARE" });
  });
  it("release returns the open part to free stock without touching the shelf, and cannot be done twice", () => {
    const a = reserve({ id: "a", onHand: 50, share: 40, unitId: "v1", quantity: 40, reservations: [] });
    const step = issue({ onHand: 50, reservations: a, id: "a", quantity: 10 });
    const freed = release({ reservations: step.reservations, id: "a" });
    expect(freeStock(step.onHand, freed)).toBe(40);
    expect(() => release({ reservations: freed, id: "a" })).toThrow("RELEASE_QUANTITY_INVALID");
  });
  it("an issue beyond the shelf is short even within the reservation", () => {
    const a = reserve({ id: "a", onHand: 50, share: 40, unitId: "v1", quantity: 40, reservations: [] });
    expect(previewIssue({ onHand: 8, reservation: a[0]!, quantity: 10 })).toMatchObject({ code: "OVER_STOCK", short: 2 });
  });
  it("thousandths do not drift", () => {
    expect(freeStock(0.3, [{ id: "x", unitId: "u", reserved: 0.1, issued: 0, released: 0 }, { id: "y", unitId: "u", reserved: 0.2, issued: 0, released: 0 }])).toBe(0);
  });
});
