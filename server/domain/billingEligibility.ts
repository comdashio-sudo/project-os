// Q-92: what may still be billed, per villa × activity (a unit line) and per BOQ item (a quantity line), for one subcontract — read from the work
// confirmations (server/workConfirmations.ts) and the certificates they were pulled into. Pure: the service reads the lines, this sums them.
//   approved   the APPROVED lines, a correction with its sign; historical work (approved before the platform) is kept apart — it is never billed here
//   billed     the approved lines of confirmations held by a certificate that is not cancelled (a cancelled certificate releases its confirmations)
//   pending    lines still in draft or sent: not approved, so not billable yet
//   remaining  approved − billed
//   awaiting   the approved confirmations of the cell that no certificate holds — what the next pull would bill
//   repeat     the cell was billed before AND something new waits to be billed on it: the screen warns before the same villa × item is billed again
// Never money: percentages for villas, quantities for BOQ items.

export type EligibilityLine = {
  kind: "unit" | "quantity";
  cell: string; // `${unitId}|${activityId}` or the BOQ item id
  confirmationId: string;
  confirmationNumber: string;
  status: "draft" | "submitted" | "approved" | "rejected" | "cancelled";
  historical: boolean;
  value: number; // percent for a unit line, quantity for a quantity line
  certificateNumber: string | null;
  certificateStatus: string | null; // null when no certificate holds the confirmation
};

export type EligibilityRow = {
  kind: "unit" | "quantity";
  cell: string;
  approved: number;
  historical: number;
  billed: number;
  pending: number;
  remaining: number;
  billedIn: string[];
  awaiting: string[];
  repeat: boolean;
  overBilled: boolean;
};

const round = (value: number) => Math.round(value * 1000) / 1000;
const held = (line: EligibilityLine) => line.certificateStatus !== null && line.certificateStatus !== "cancelled";

export function eligibilityRows(lines: EligibilityLine[]): EligibilityRow[] {
  const rows = new Map<string, EligibilityRow>();
  for (const line of lines) {
    const key = `${line.kind}:${line.cell}`;
    const row = rows.get(key) ?? { kind: line.kind, cell: line.cell, approved: 0, historical: 0, billed: 0, pending: 0, remaining: 0, billedIn: [], awaiting: [], repeat: false, overBilled: false };
    rows.set(key, row);
    if (line.status === "draft" || line.status === "submitted") { row.pending += line.value; continue; }
    if (line.status !== "approved") continue; // rejected and cancelled lines count nowhere
    if (line.historical) { row.historical += line.value; continue; }
    row.approved += line.value;
    if (held(line)) {
      row.billed += line.value;
      if (line.certificateNumber && !row.billedIn.includes(line.certificateNumber)) row.billedIn.push(line.certificateNumber);
    } else if (!row.awaiting.includes(line.confirmationNumber)) row.awaiting.push(line.confirmationNumber);
  }
  return Array.from(rows.values()).map(row => {
    const approved = round(row.approved); const billed = round(row.billed);
    return {
      ...row, approved, billed, historical: round(row.historical), pending: round(row.pending), remaining: round(approved - billed),
      billedIn: row.billedIn.sort(), awaiting: row.awaiting.sort(),
      repeat: billed !== 0 && row.awaiting.length > 0,
      overBilled: billed > approved + 1e-9,
    };
  });
}
