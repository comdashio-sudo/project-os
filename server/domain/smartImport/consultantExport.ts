// Work order 22: the consultant's export (one sheet, many merged cells). Recognised by its STRUCTURE, not by position:
//   a header row naming Zone · Block · Unit · Villa Type (with Zone Ratio, Block Ratio, Cluster, Ratio beside them), then the CSI sections «name (weight%)» over the activity
//   columns; under it the sub-groups «name (weight%)», the activity, the location (Whole Building, Ground floor, First Floor, Boundary Wall, Annex) and «WIR (achieved%)»;
//   one row per villa, its cells «Ok» (received) or «-» (not received); after the villas the summary rows (Total Units, the weights, the progress) which are never units.
// Two layouts of the same export are read (2026-12-21, the owner's two files): the current one, «WIR (achieved)» four rows under the header and the villas after it, and an
// older one whose extra row of Arabic activity names sits between the location and the WIR (the WIR row is found by what it holds, never by a fixed offset). A weight may be
// written with or without its «%» («(0.25)» is 0.25%); a summary row is recognised by its label in any identity column («Total Units» under Cluster); an empty
// header cell an Excel table named «Column12» is empty; the export's date may be only in the sheet's name («2026-12-21 02-14-46pm»), and the project may be a label
// («Project Name») over its value.
// Nothing here writes: it turns the sheet into a model the importer compares with what the platform holds.
import { parseDate } from "./dates";
import type { Cell, SheetGrid } from "./sheetReader";

export type ConsultantColumn = {
  index: number; column: number;
  /** what identifies the column from one weekly export to the next: its WIR, else section | activity | location */
  key: string;
  wir: string | null; section: string; sectionWeight: number | null; subgroup: string; subgroupWeight: number | null; activity: string; location: string; reportedPercent: number | null;
  /** the older layout's second name of the activity (the row between the location and the WIR), else "" */
  activityAlt: string;
  /** the activity's own weight as the summary rows give it (a fraction of one villa), when a summary row is consistent with the WIR's achieved figure; else null */
  fileWeight: number | null;
};
export type ConsultantUnit = { row: number; zone: string; block: string; cluster: string; unit: string; villaType: string; reportedPercent: number | null; received: boolean[];
  /** per column: «ok» (received), «dash» (written as not received, or empty), «other» (any other value: not received, and reported) */
  marks: Array<"ok" | "dash" | "other"> };
export type ConsultantModel = {
  sheet: string; project: string | null; client: string | null; contractor: string | null; exportDate: string | null;
  headerRow: number; columns: ConsultantColumn[]; units: ConsultantUnit[];
  /** «current»: the WIR four rows under the header; «older»: an extra row of names before it */
  layout: "current" | "older";
  /** the row (1-based) of the WIR numbers */
  wirRow: number;
  /** the project's own figure written after its name («… (nn.nn %)»), a fraction */
  projectPercent: number | null;
  /** cells that are neither «Ok» nor «-»/empty: reported, never guessed (the first 50; unexpectedCount is all of them) */
  unexpectedCells: Array<{ row: number; column: number; value: string }>;
  unexpectedCount: number;
  summaryRows: number; warnings: string[];
};
export type ConsultantDetection = { ok: true; model: ConsultantModel } | { ok: false; reason: string };

const text = (cell: Cell | undefined) => (cell === null || cell === undefined ? "" : cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell).trim());
const lower = (cell: Cell | undefined) => text(cell).toLowerCase().replace(/\s+/g, " ");
/** an Excel table's placeholder header («Column12») is an empty cell */
const TABLE_PLACEHOLDER = /^column\s*\d+$/i;
/** «Concrete (12.50%)» → { name: "Concrete", weight: 0.125 }; «WIR.7.3.512 (0.25)» → 0.25% too (the export writes its percentages without «%») */
export function nameAndPercent(value: string): { name: string; percent: number | null } {
  const match = value.match(/^(.*?)\s*\(\s*([\d.]+)\s*%?\s*\)\s*$/);
  if (!match) return { name: value.trim(), percent: null };
  return { name: match[1].trim(), percent: Number(match[2]) / 100 };
}
/** The number part of a WIR, so «WIR-0105», «WIR 105» and «105» are the same request. */
export const wirNumber = (value: string | null | undefined) => { const match = (value ?? "").match(/\d+/g); return match ? String(Number(match[match.length - 1])) : null; };
const RECEIVED = /^(ok|okay|yes|y|✓|√|received)$/i;
const NOT_RECEIVED = /^(-|—|–|no|n|x|)$/i;
const SUMMARY = /^(total units|total|section weight|sections? total|activity weight|activity progress|weight|progress|sum)/i;
const WIR_CELL = /^wir\b/i;
/** «78.55%», «0.25%», 0.7855 → a fraction; anything else null */
const fractionOf = (cell: Cell | undefined): number | null => {
  if (typeof cell === "number" && Number.isFinite(cell)) return cell;
  const match = text(cell).match(/^(-?[\d.]+)\s*%$/);
  return match && Number.isFinite(Number(match[1])) ? Number(match[1]) / 100 : null;
};

export function detectConsultantExport(grid: SheetGrid): ConsultantDetection {
  const rows = grid.rows;
  if (rows.length < 12) return { ok: false, reason: "TOO_SMALL" };
  // 1. the header row: Zone, Block, Unit and Villa Type in the first columns
  let header = -1; const at: Record<string, number> = {};
  for (let r = 0; r < Math.min(15, rows.length); r++) {
    const labels = rows[r].slice(0, 20).map(lower);
    const find = (test: RegExp) => labels.findIndex(label => test.test(label));
    const zone = find(/^zone$/); const block = find(/^block$/); const unit = find(/^unit$|^villa$|^villa no\.?$/); const type = find(/^villa type$|^type$/);
    if (zone >= 0 && block >= 0 && unit >= 0 && type >= 0) {
      header = r; Object.assign(at, { zone, block, unit, type, zoneRatio: find(/^zone ratio$/), blockRatio: find(/^block ratio$/), cluster: find(/^cluster$/), ratio: find(/^ratio$/) });
      break;
    }
  }
  if (header < 0) return { ok: false, reason: "NO_HEADER_ROW" };
  const identityEnd = Math.max(...Object.values(at).filter(value => value >= 0));
  const firstActivity = identityEnd + 1;
  const sub = header + 1; const act = header + 2; const loc = header + 3;
  // the WIR row: the first of the rows under the location whose activity cells are WIR numbers (four rows under the header in the current layout, five in the older one)
  let wirRow = header + 4;
  for (let r = header + 4; r <= Math.min(header + 6, rows.length - 1); r++) {
    const filled = (rows[r] ?? []).slice(firstActivity).map(text).filter(Boolean);
    if (filled.length >= 10 && filled.filter(value => WIR_CELL.test(value)).length >= filled.length * 0.8) { wirRow = r; break; }
  }
  const alt = wirRow > header + 4 ? header + 4 : -1; const firstUnit = wirRow + 1;
  const width = Math.max(...rows.slice(header, firstUnit).map(row => row.length));
  // 2. the activity columns: a name in the activity row (sections and sub-groups are merged across them; carry the first value along)
  const carry = (rowIndex: number) => { const out: string[] = []; let last = ""; for (let c = firstActivity; c < width; c++) { const value = text(rows[rowIndex]?.[c]); if (value && !TABLE_PLACEHOLDER.test(value)) last = value; out[c] = last; } return out; };
  const sections = carry(header); const subgroups = carry(sub);
  const columns: ConsultantColumn[] = [];
  const seen = new Map<string, number>();
  for (let c = firstActivity; c < width; c++) {
    const activity = text(rows[act]?.[c]);
    if (!activity) continue;
    const wirCell = nameAndPercent(text(rows[wirRow]?.[c]));
    const section = nameAndPercent(sections[c] ?? ""); const subgroup = nameAndPercent(subgroups[c] ?? "");
    const location = text(rows[loc]?.[c]);
    const wir = wirCell.name || null;
    let key = wir ? `WIR:${wirNumber(wir) ?? wir}` : `${section.name}|${activity}|${location}`.slice(0, 250);
    const repeat = seen.get(key) ?? 0; seen.set(key, repeat + 1);
    if (repeat) key = `${key}#${repeat + 1}`;
    columns.push({ index: columns.length, column: c + 1, key, wir, section: section.name, sectionWeight: section.percent, subgroup: subgroup.name, subgroupWeight: subgroup.percent, activity, location, reportedPercent: wirCell.percent, activityAlt: alt >= 0 ? text(rows[alt]?.[c]) : "", fileWeight: null });
  }
  if (columns.length < 10) return { ok: false, reason: "NO_ACTIVITY_COLUMNS" };
  if (columns.filter(column => column.wir).length < columns.length * 0.8) return { ok: false, reason: "NO_WIR_ROW" };

  // 3. the villas: until a summary row or an empty unit
  const units: ConsultantUnit[] = []; const unexpected: ConsultantModel["unexpectedCells"] = [];
  let summaryRows = 0; let cells = 0; let conforming = 0; let unexpectedCount = 0; let summaryStart = rows.length;
  for (let r = firstUnit; r < rows.length; r++) {
    const row = rows[r];
    // a summary row's label may be in any identity column (the export writes «Total Units» under Cluster, and the unit count under Unit)
    if (row.slice(0, identityEnd + 1).some(cell => SUMMARY.test(lower(cell)))) { summaryRows = rows.length - r; summaryStart = r; break; }
    const unit = text(row[at.unit]);
    if (!unit) { if (rows.slice(r, r + 3).every(next => !text(next[at.unit]))) { summaryRows = rows.length - r; summaryStart = r; break; } continue; }
    const marks: ConsultantUnit["marks"] = [];
    const received = columns.map(column => {
      const value = text(row[column.column - 1]); cells += 1;
      if (RECEIVED.test(value)) { conforming += 1; marks.push("ok"); return true; }
      if (NOT_RECEIVED.test(value)) { conforming += 1; marks.push("dash"); return false; }
      unexpectedCount += 1; marks.push("other");
      if (unexpected.length < 50) unexpected.push({ row: r + 1, column: column.column, value });
      return false;
    });
    const ratio = at.ratio >= 0 ? nameAndPercent(`x (${text(row[at.ratio]).replace("%", "")}%)`).percent : null;
    units.push({ row: r + 1, zone: text(row[at.zone]), block: text(row[at.block]), cluster: at.cluster >= 0 ? text(row[at.cluster]) : "", unit, villaType: text(row[at.type]), reportedPercent: Number.isFinite(ratio) ? ratio : null, received, marks });
  }
  // each activity's own weight, from the summary rows: the row whose figure × the share of villas received is the WIR's achieved figure for (nearly) every column
  if (units.length) {
    const share = columns.map((_column, c) => units.filter(unit => unit.received[c]).length / units.length);
    for (let r = summaryStart; r < rows.length; r++) {
      const values = columns.map(column => fractionOf(rows[r]?.[column.column - 1]));
      const checked = columns.filter((column, c) => values[c] !== null && column.reportedPercent !== null && share[c] > 0);
      if (checked.length < columns.length * 0.5) continue;
      const consistent = checked.filter(column => Math.abs(values[column.index]! * share[column.index] - column.reportedPercent!) <= 0.00006 + values[column.index]! * 0.01);
      if (consistent.length >= checked.length * 0.9) {
        columns.forEach((column, c) => { column.fileWeight = values[c]; });
        break;
      }
    }
  }
  if (units.length < 5) return { ok: false, reason: "TOO_FEW_UNITS" };
  if (conforming < cells * 0.98) return { ok: false, reason: "CELLS_NOT_OK_OR_DASH" };

  // 4. project, client, contractor and the export's date, written in the first rows
  let project: string | null = null; let client: string | null = null; let contractor: string | null = null; let exportDate: string | null = null; let projectPercent: number | null = null;
  for (let r = 0; r < header; r++) for (let c = 0; c < rows[r].length; c++) {
    const cell = rows[r][c];
    const value = text(cell); if (!value) continue;
    // «Project Name» over its value (the current export): the value is the cell under the label
    const labelAbove = value.match(/^(project|customer|client|contractor)\s*name$/i);
    if (labelAbove && r + 1 < header) {
      const under = text(rows[r + 1]?.[c]); const label = labelAbove[1].toLowerCase();
      if (under) { if (label === "project") { const split = nameAndPercent(under); project = split.name; projectPercent = split.percent; } else if (label === "contractor") contractor = under; else client = under; }
      continue;
    }
    const pair = value.match(/^(project|client|contractor|export date|date)\s*:\s*(.+)$/i);
    if (pair) {
      const label = pair[1].toLowerCase();
      if (label === "project") project = pair[2].trim(); else if (label === "client") client = pair[2].trim(); else if (label === "contractor") contractor = pair[2].trim();
      else { const parsed = parseDate(pair[2].trim() as never); if (parsed) exportDate = parsed.iso; }
    } else if (cell instanceof Date && !exportDate) exportDate = cell.toISOString().slice(0, 10);
  }
  // the export's date in the sheet's own name («2026-12-21 02-14-46pm») when the rows do not carry one
  if (!exportDate) { const named = grid.name.match(/^(\d{4})-(\d{2})-(\d{2})\b/); if (named && !Number.isNaN(Date.parse(`${named[1]}-${named[2]}-${named[3]}T00:00:00Z`))) exportDate = `${named[1]}-${named[2]}-${named[3]}`; }
  const warnings: string[] = [];
  if (unexpected.length) warnings.push("CONSULTANT_UNEXPECTED_CELLS");
  if (!exportDate) warnings.push("CONSULTANT_EXPORT_DATE_MISSING");
  return { ok: true, model: { sheet: grid.name, project, client, contractor, exportDate, headerRow: header + 1, columns, units, layout: alt >= 0 ? "older" : "current", wirRow: wirRow + 1, projectPercent, unexpectedCells: unexpected, unexpectedCount, summaryRows, warnings } };
}
