// Owner's order 2026-12-14 («ناهض»): for every villa and every item of its model, what has to be delivered, what is CONFIRMED delivered, and what remains —
// kept apart from the execution status (an item can be Done on site and not yet delivered). The sources, as the platform holds them today:
//   required  — every item of the villa's model in the weights catalogue (pmc_activity_definitions): one villa × item = one delivery owed (a status, no quantity);
//   delivered — the consultant's deliveries export (pmc_consultant_cells, «Ok» = received), linked to the item by its WIR code or by hand (pmc_consultant_columns.activity_code).
// No quantity is invented: the export records a status only, so a row says «delivered / not delivered / no proof or link». An official approval stays TASLEEM's;
// when its result is read here it is shown with its reference, never decided here.
import { executionStatusOfStored, type ExecutionStatus } from "./executionStatus";

export type DeliveryStatus = "delivered" | "rejected" | "not_delivered" | "no_link" | "no_proof";
/** The consultant's answers that confirm a delivery; a rejection (REJECTED, code C or D) is shown as such and never counted as delivered. */
export const CONFIRMED_DELIVERY = new Set(["RECEIVED", "APPROVED", "CODE_A", "CODE_B"]);
const REJECTED_DELIVERY = new Set(["REJECTED", "CODE_C", "CODE_D"]);
export type DeliveryInput = {
  units: Array<{ id: string; villa: string; block: string; modelCode: string }>;
  items: Array<{ id: string; code: string; name: string; modelCode: string; wirCode: string | null }>;
  /** the platform's execution cell (unit × item definition) */
  execution: Map<string, string>;
  /** consultant columns linked to an item code */
  columnsFor: Map<string, Array<{ id: string; wirCode: string | null }>>;
  /** the consultant's cell (unit × column) */
  received: Map<string, { status: string; firstReceivedOn: string | null; statusOn?: string | null }>;
  /** what the latest export changed in a consultant cell (unit × column), against the export before it; absent = no change */
  changeOf?: Map<string, { from: string | null; to: string }>;
  /** whether there is an export before the latest one to compare with */
  hasPrevious?: boolean;
};
/** Against the previous month's file (each file a cumulative snapshot, compared not added). null: no previous file to compare with. */
export type SincePrevious = "newly_delivered" | "no_longer_delivered" | "unchanged" | null;
export type DeliveryRow = {
  villa: string; block: string; modelCode: string; itemCode: string; itemName: string; required: 1; delivered: 0 | 1; remaining: 0 | 1;
  delivery: DeliveryStatus; execution: ExecutionStatus; deliveredOn: string | null; proof: string | null;
  /** delivered while the platform does not have it executed: a difference to review, not a delivery to take back */
  conflict: "delivered_not_executed" | null;
  sincePrevious: SincePrevious;
};

/** One row per villa × item of its model. */
export function deliveryRows(input: DeliveryInput): DeliveryRow[] {
  const rows: DeliveryRow[] = [];
  for (const unit of input.units) for (const item of input.items) {
    if (item.modelCode !== unit.modelCode) continue;
    const execution = executionStatusOfStored(input.execution.get(`${unit.id}|${item.id}`) ?? "NOT_STARTED");
    const columns = input.columnsFor.get(item.code) ?? [];
    let delivery: DeliveryStatus; let deliveredOn: string | null = null; let proof: string | null = null;
    if (!columns.length) delivery = "no_link";
    else {
      const cells = columns.map(column => ({ column, cell: input.received.get(`${unit.id}|${column.id}`) }));
      const hit = cells.find(entry => entry.cell && CONFIRMED_DELIVERY.has(entry.cell.status));
      const refused = cells.find(entry => entry.cell && REJECTED_DELIVERY.has(entry.cell.status));
      if (hit) { delivery = "delivered"; deliveredOn = hit.cell!.firstReceivedOn ?? hit.cell!.statusOn ?? null; proof = hit.column.wirCode ? `WIR ${hit.column.wirCode}` : null; }
      else if (refused) { delivery = "rejected"; proof = refused.column.wirCode ? `WIR ${refused.column.wirCode}` : null; }
      else if (cells.some(entry => entry.cell)) { delivery = "not_delivered"; proof = cells.find(entry => entry.cell)!.column.wirCode ? `WIR ${cells.find(entry => entry.cell)!.column.wirCode}` : null; }
      else delivery = "no_proof"; // the item is linked, but this villa is in no export
    }
    const delivered = delivery === "delivered" ? 1 : 0;
    let sincePrevious: SincePrevious = input.hasPrevious ? "unchanged" : null;
    if (input.hasPrevious && input.changeOf) for (const column of columns) {
      const change = input.changeOf.get(`${unit.id}|${column.id}`); if (!change) continue;
      const was = change.from !== null && CONFIRMED_DELIVERY.has(change.from); const is = CONFIRMED_DELIVERY.has(change.to);
      if (!was && is) sincePrevious = "newly_delivered"; else if (was && !is && sincePrevious !== "newly_delivered") sincePrevious = "no_longer_delivered";
    }
    rows.push({ villa: unit.villa, block: unit.block, modelCode: unit.modelCode, itemCode: item.code, itemName: item.name, required: 1, delivered, remaining: delivered ? 0 : 1, delivery, execution, deliveredOn, proof,
      conflict: delivered && execution !== "DONE" ? "delivered_not_executed" : null, sincePrevious });
  }
  return rows.sort((a, b) => a.villa.localeCompare(b.villa, undefined, { numeric: true }) || a.itemCode.localeCompare(b.itemCode, undefined, { numeric: true }));
}

export type DeliveryFilter = { villa?: string; block?: string; item?: string; remainingOnly?: boolean };
export function filterDeliveryRows(rows: ReadonlyArray<DeliveryRow>, filter: DeliveryFilter): DeliveryRow[] {
  const villa = filter.villa?.trim().toLowerCase(); const item = filter.item?.trim().toLowerCase();
  return rows.filter(row => (!villa || row.villa.toLowerCase() === villa) && (!filter.block || row.block === filter.block)
    && (!item || row.itemCode.toLowerCase() === item || row.itemName.toLowerCase().includes(item)) && (!filter.remainingOnly || row.remaining === 1));
}

/** The same item across villas: owed, delivered, remaining, and how many have no proof or no link (never counted as «not delivered»). */
export function deliveryByItem(rows: ReadonlyArray<DeliveryRow>) {
  const out = new Map<string, { itemCode: string; itemName: string; required: number; delivered: number; remaining: number; notDelivered: number; noProofOrLink: number; doneNotDelivered: number; deliveredNotExecuted: number }>();
  for (const row of rows) {
    const entry = out.get(row.itemCode) ?? { itemCode: row.itemCode, itemName: row.itemName, required: 0, delivered: 0, remaining: 0, notDelivered: 0, noProofOrLink: 0, doneNotDelivered: 0, deliveredNotExecuted: 0 };
    entry.required += 1; entry.delivered += row.delivered; entry.remaining += row.remaining;
    if (row.delivery === "not_delivered" || row.delivery === "rejected") entry.notDelivered += 1; if (row.delivery === "no_link" || row.delivery === "no_proof") entry.noProofOrLink += 1;
    if (row.execution === "DONE" && !row.delivered) entry.doneNotDelivered += 1; if (row.conflict) entry.deliveredNotExecuted += 1;
    out.set(row.itemCode, entry);
  }
  return Array.from(out.values()).sort((a, b) => a.itemCode.localeCompare(b.itemCode, undefined, { numeric: true }));
}

export const DELIVERY_LABEL: Record<"ar" | "en" | "ur", Record<DeliveryStatus, string>> = {
  ar: { delivered: "سُلّم", rejected: "مرفوض", not_delivered: "لم يُسلّم", no_link: "لا ربط بالتسليم", no_proof: "لا يوجد إثبات" },
  en: { delivered: "Delivered", rejected: "Rejected", not_delivered: "Not delivered", no_link: "No delivery link", no_proof: "No proof" },
  ur: { delivered: "حوالے ہوا", rejected: "مسترد", not_delivered: "حوالے نہیں ہوا", no_link: "حوالگی سے ربط نہیں", no_proof: "کوئی ثبوت نہیں" },
};

export const SINCE_PREVIOUS_LABEL: Record<"ar" | "en" | "ur", Record<Exclude<SincePrevious, null>, string>> = {
  ar: { newly_delivered: "سُلّم هذا الشهر", no_longer_delivered: "لم يعد مسلّمًا", unchanged: "بلا تغيير" },
  en: { newly_delivered: "Delivered this month", no_longer_delivered: "No longer delivered", unchanged: "No change" },
  ur: { newly_delivered: "اس مہینے حوالے", no_longer_delivered: "اب حوالے نہیں", unchanged: "کوئی تبدیلی نہیں" },
};
