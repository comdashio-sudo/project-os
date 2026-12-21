// D126 (owner's order 2026-12-21): the one place where the Autopilot preview asks the shared trial layer what a person may see. The shared layer
// (one trial per person per product, 30 minutes of server time from the first successful result on the customer's own input, export only after a
// server-verified payment, no automatic charge) belongs to the store's owner; this file only names what the preview needs from it, so the timer is
// written once. Until that layer is registered here, the gate is closed: no trial opens that is not enforced by the server.
export type TrialProduct = "AUTOPILOT";
export type TrialState = "none" | "active" | "expired" | "paid";
export type TrialAccess = { state: TrialState; endsAt?: Date };

export interface ProductTrialGate {
  /** Where the person stands now (server time). "none" = never started; a new email, device or login does not reset it. */
  access(userId: number, product: TrialProduct): Promise<TrialAccess>;
  /** Called after the first SUCCESSFUL result on the person's own file: starts the 30 minutes once (idempotent), never re-opens an expired one. */
  startOnFirstResult(userId: number, product: TrialProduct): Promise<TrialAccess>;
}

const closed: ProductTrialGate = {
  async access() { return { state: "expired" }; },
  async startOnFirstResult() { return { state: "expired" }; },
};
let current: ProductTrialGate = closed;
let registered = false;

/** The shared trial layer registers itself once at start-up (and the tests register a stand-in). */
export function registerProductTrialGate(gate: ProductTrialGate) { current = gate; registered = true; }
export function productTrialGate(): ProductTrialGate { return current; }
export function productTrialGateRegistered() { return registered; }
/** For tests only: back to the closed gate. */
export function resetProductTrialGate() { current = closed; registered = false; }
