// Q-94 (owner's order 09-12): reserving a material for a villa against its share and the stock on the shelf, and saying BEFORE an issue whether it would fall short.
// This is the arithmetic only; it reads and writes nothing. The table, the locking that makes two simultaneous reservations safe, and the screen come on top of it.
// Quantities are held in thousandths so a sum never drifts. Rules:
//  - a reservation's open part = reserved − issued − released; only the open part holds stock back;
//  - what is free to reserve = on hand − the open parts of every reservation (nothing is counted twice: an issue against a reservation lowers on hand AND its open part together);
//  - a villa may hold (issued + open) no more than its share of the material.
export type Reservation = { id: string; unitId: string; reserved: number; issued: number; released: number };
export type Shortage = { code: "OVER_SHARE" | "OVER_STOCK"; requested: number; available: number; short: number };

const milli = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 1000);
const unmilli = (n: number) => n / 1000;
const open = (r: Reservation) => Math.max(0, milli(r.reserved) - milli(r.issued) - milli(r.released));

export const openQuantity = (r: Reservation) => unmilli(open(r));
export const freeStock = (onHand: number, reservations: Reservation[]) => unmilli(milli(onHand) - reservations.reduce((t, r) => t + open(r), 0));
/** What a villa may still reserve under its share: share − (issued + open) of its own reservations. */
export const remainingShare = (share: number, unitId: string, reservations: Reservation[]) =>
  unmilli(milli(share) - reservations.filter(r => r.unitId === unitId).reduce((t, r) => t + milli(r.issued) + open(r), 0));

/** Preview of a new reservation: null when it fits, else the shortage and which limit bites first (the share is checked before the stock). */
export function previewReserve(input: { onHand: number; share: number; unitId: string; quantity: number; reservations: Reservation[] }): Shortage | null {
  const q = milli(input.quantity);
  if (q <= 0) throw new Error("PROJECT_OS_RESERVATION_QUANTITY_INVALID");
  const share = milli(remainingShare(input.share, input.unitId, input.reservations));
  if (q > share) return { code: "OVER_SHARE", requested: input.quantity, available: unmilli(Math.max(0, share)), short: unmilli(q - Math.max(0, share)) };
  const free = milli(freeStock(input.onHand, input.reservations));
  if (q > free) return { code: "OVER_STOCK", requested: input.quantity, available: unmilli(Math.max(0, free)), short: unmilli(q - Math.max(0, free)) };
  return null;
}

export function reserve(input: Parameters<typeof previewReserve>[0] & { id: string }): Reservation[] {
  const short = previewReserve(input);
  if (short) throw new Error(`PROJECT_OS_RESERVATION_${short.code}`);
  return [...input.reservations, { id: input.id, unitId: input.unitId, reserved: input.quantity, issued: 0, released: 0 }];
}

/** Preview of an issue against a reservation (partial allowed): short when it asks for more than the reservation's open part or than is on the shelf. */
export function previewIssue(input: { onHand: number; reservation: Reservation; quantity: number }): Shortage | null {
  const q = milli(input.quantity);
  if (q <= 0) throw new Error("PROJECT_OS_ISSUE_QUANTITY_INVALID");
  const room = open(input.reservation);
  if (q > room) return { code: "OVER_SHARE", requested: input.quantity, available: unmilli(room), short: unmilli(q - room) };
  const shelf = Math.max(0, milli(input.onHand));
  if (q > shelf) return { code: "OVER_STOCK", requested: input.quantity, available: unmilli(shelf), short: unmilli(q - shelf) };
  return null;
}

/** Issue: raises the reservation's issued part and lowers on hand by the same amount, so the stock is counted once. */
export function issue(input: { onHand: number; reservations: Reservation[]; id: string; quantity: number }) {
  const target = input.reservations.find(r => r.id === input.id);
  if (!target) throw new Error("PROJECT_OS_RESERVATION_NOT_FOUND");
  const short = previewIssue({ onHand: input.onHand, reservation: target, quantity: input.quantity });
  if (short) throw new Error(`PROJECT_OS_ISSUE_${short.code}`);
  return {
    onHand: unmilli(milli(input.onHand) - milli(input.quantity)),
    reservations: input.reservations.map(r => (r.id === input.id ? { ...r, issued: unmilli(milli(r.issued) + milli(input.quantity)) } : r)),
  };
}

/** Release the unused open part (or `quantity` of it): stock goes back to free; nothing leaves the shelf. */
export function release(input: { reservations: Reservation[]; id: string; quantity?: number }): Reservation[] {
  const target = input.reservations.find(r => r.id === input.id);
  if (!target) throw new Error("PROJECT_OS_RESERVATION_NOT_FOUND");
  const room = open(target);
  const q = input.quantity === undefined ? room : milli(input.quantity);
  if (q <= 0 || q > room) throw new Error("PROJECT_OS_RELEASE_QUANTITY_INVALID");
  return input.reservations.map(r => (r.id === input.id ? { ...r, released: unmilli(milli(r.released) + q) } : r));
}
