// Owner's order 2026-12-21: the consultant's «ناهض» export turned into the monthly «تقرير أوزان بنود المشروع» — the same workbook and layout as the platform's
// own report (server/domain/weightsReport.ts), with the platform's items and weights, where each cell is the CONSULTANT's status instead of the platform's:
//   «Ok» (any case) = 1 (approved by the consultant); «-», empty, or any other value = 0 (other values are counted and listed, never guessed); a unit of the
//   project the file does not have, or an item of the platform no column of the file is linked to, = 0 — and both are listed in the preview.
// The owner's own bridge outside the platform (his workbook, 2026-12) does the same per cell: LOWER(TRIM(value)) = "ok" is «delivered», crossed with the
// site's «Done» into four classes (done and delivered, done and not delivered, delivered and not done, neither). That cross is the comparison sheet here.
//
// Matching, by what the file says and never by position:
//   a column → an item: the owner's own link from an earlier consultant import (pmc_consultant_columns, method «owner»), else the WIR code written in full
//     («WIR.7.3.512 (0.25)» → «WIR.7.3.512»: the achieved figure in brackets and spaces dropped, case ignored), else the last number of the WIR when exactly one
//     item of the platform carries it; a second column reaching an item already taken is listed, not used.
//   a row → a unit: zone + block + unit number (digits only, «B01» = «1»), else the unit number alone when exactly one unit of the project has it.
// Pure: nothing here reads a database. The service (server/pmcNahedhWeights.ts) hands in the platform's report input and the owner's links.
import type ExcelJS from "exceljs";
import type { ConsultantModel } from "./smartImport/consultantExport";
import { wirNumber } from "./smartImport/consultantExport";
import { toLatinDigits } from "./blockMatch";
import { columnLetter, summarise, unitShares, type WeightsReportInput, type WeightsReportLanguage } from "./weightsReport";

export type ColumnMethod = "owner" | "code" | "number";
export type NahedhMatch = {
  /** per column of the file: the index of the platform item it fills, or -1 */
  columnItem: number[];
  columnMethod: Array<ColumnMethod | null>;
  /** per platform unit: the index of the file's unit row, or -1 */
  unitRow: number[];
  /** per column: a second column reaching an item another column already fills (listed, not used) */
  duplicate: boolean[];
  /** file unit rows matched by their number alone (zone or block written differently) */
  byNumberOnly: number;
};
export type NahedhPreview = {
  layout: ConsultantModel["layout"]; sheet: string; exportDate: string | null; projectInFile: string | null; projectPercentInFile: number | null;
  units: { inFile: number; matched: number; byNumberOnly: number; notInProject: Array<{ row: number; zone: string; block: string; unit: string }>; projectUnitsNotInFile: Array<{ zone: string; block: string; unit: string }> };
  columns: { inFile: number; matched: number; byOwner: number; byCode: number; byNumber: number; unmatched: Array<{ column: string; wir: string | null; activity: string; reason: "NO_ITEM" | "DUPLICATE" }>; itemsNotInFile: Array<{ code: string; name: string; wir: string | null }> };
  cells: { ok: number; dash: number; other: number; otherExamples: Array<{ row: number; column: string; value: string }> };
  ratio: { compared: number; equal: number; different: number; maxDifference: number; examples: Array<{ zone: string; block: string; unit: string; file: number; computed: number }> };
  /** item weights the file's summary rows give, against the platform's (items whose two weights differ) */
  weights: { compared: number; different: number; examples: Array<{ wir: string | null; file: number; platform: number }> };
  consultantProgress: number; platformProgress: number;
  comparison: { doneAndApproved: number; doneNotApproved: number; approvedNotDone: number; neither: number };
};

const digits = (value: string | number | null | undefined) => { const text = toLatinDigits(String(value ?? "")).trim(); const match = text.match(/\d+/g); return match ? String(Number(match[match.length - 1])) : text.toLowerCase(); };
/** «WIR.7.3.512 (0.25)», « wir.7.3.512 » → «WIR.7.3.512» */
export const wirKey = (value: string | null | undefined) => (value ?? "").replace(/\s*\([^)]*\)\s*$/, "").replace(/\s+/g, "").toUpperCase() || null;
const unitLabel = (unit: WeightsReportInput["units"][number]) => unit.villaLabel ?? String(unit.number);

export function matchNahedh(model: ConsultantModel, platform: WeightsReportInput, ownerLinks: Map<string, string> = new Map()): NahedhMatch {
  // columns → items
  const itemByCode = new Map(platform.items.map((item, index) => [item.code, index]));
  const itemByWir = new Map<string, number[]>(); const itemByNumber = new Map<string, number[]>();
  platform.items.forEach((item, index) => {
    const key = wirKey(item.wir); if (key) itemByWir.set(key, [...(itemByWir.get(key) ?? []), index]);
    const number = wirNumber(wirKey(item.wir)); if (number) itemByNumber.set(number, [...(itemByNumber.get(number) ?? []), index]);
  });
  const taken = new Set<number>();
  const columnItem: number[] = []; const columnMethod: Array<ColumnMethod | null> = [];
  for (const column of model.columns) {
    const owner = ownerLinks.get(column.key); const byOwner = owner !== undefined ? itemByCode.get(owner) : undefined;
    const code = itemByWir.get(wirKey(column.wir) ?? "") ?? []; const number = itemByNumber.get(wirNumber(wirKey(column.wir)) ?? "") ?? [];
    let index = -1; let method: ColumnMethod | null = null;
    if (byOwner !== undefined) { index = byOwner; method = "owner"; }
    else if (code.length === 1) { index = code[0]; method = "code"; }
    else if (number.length === 1) { index = number[0]; method = "number"; }
    if (index >= 0 && taken.has(index)) { columnItem.push(-2); columnMethod.push(null); continue; } // -2: a second column for an item already filled
    if (index >= 0) taken.add(index);
    columnItem.push(index); columnMethod.push(method);
  }
  // rows → units
  const full = new Map<string, number[]>(); const byNumber = new Map<string, number[]>();
  model.units.forEach((unit, row) => {
    const key = `${digits(unit.zone)}|${digits(unit.block)}|${digits(unit.unit)}`; full.set(key, [...(full.get(key) ?? []), row]);
    byNumber.set(digits(unit.unit), [...(byNumber.get(digits(unit.unit)) ?? []), row]);
  });
  const platformByNumber = new Map<string, number>();
  for (const unit of platform.units) platformByNumber.set(digits(unitLabel(unit)), (platformByNumber.get(digits(unitLabel(unit))) ?? 0) + 1);
  const used = new Set<number>(); let byNumberOnly = 0;
  const unitRow = platform.units.map(unit => {
    const exact = full.get(`${digits(unit.zone)}|${digits(unit.block)}|${digits(unitLabel(unit))}`) ?? [];
    if (exact.length === 1 && !used.has(exact[0])) { used.add(exact[0]); return exact[0]; }
    const loose = byNumber.get(digits(unitLabel(unit))) ?? [];
    if (exact.length === 0 && loose.length === 1 && platformByNumber.get(digits(unitLabel(unit))) === 1 && !used.has(loose[0])) { used.add(loose[0]); byNumberOnly += 1; return loose[0]; }
    return -1;
  });
  return { columnItem: columnItem.map(value => (value === -2 ? -1 : value)), columnMethod, unitRow, duplicate: columnItem.map(value => value === -2), byNumberOnly };
}

/** The platform's report input with the consultant's statuses in its cells (the platform's items, weights, units and layout unchanged). */
export function consultantInput(model: ConsultantModel, platform: WeightsReportInput, match: NahedhMatch): WeightsReportInput {
  const columnOfItem = new Map<number, number>(); match.columnItem.forEach((item, column) => { if (item >= 0) columnOfItem.set(item, column); });
  return {
    ...platform, source: "nahedh",
    units: platform.units.map((unit, u) => {
      const row = match.unitRow[u];
      return { ...unit, values: unit.values.map((value, i) => { if (value === null) return null; const column = columnOfItem.get(i); return row >= 0 && column !== undefined && model.units[row].marks[column] === "ok" ? 1 : 0; }) };
    }),
  };
}

const DONE = (value: number | null) => value !== null && value >= 1 - 1e-9;
const round = (value: number, digits = 10) => Math.round(value * 10 ** digits) / 10 ** digits;

/** What the preview shows: the counts matched, the cells, the file's own unit ratio against the one computed with the platform's weights, and the cross. */
export function previewNahedh(model: ConsultantModel, platform: WeightsReportInput, match: NahedhMatch, consultant: WeightsReportInput = consultantInput(model, platform, match)): NahedhPreview {
  const duplicates = match.duplicate;
  const matchedRows = new Set(match.unitRow.filter(row => row >= 0));
  const matchedItems = new Set(match.columnItem.filter(item => item >= 0));
  let ok = 0; let dash = 0; let other = 0;
  for (const unit of model.units) for (const mark of unit.marks) { if (mark === "ok") ok += 1; else if (mark === "dash") dash += 1; else other += 1; }
  // the file's ratio per unit against the consultant's cells weighed with the platform's weights
  const ratioExamples: NahedhPreview["ratio"]["examples"] = []; let compared = 0; let equal = 0; let maxDifference = 0;
  consultant.units.forEach((unit, u) => {
    const row = match.unitRow[u]; if (row < 0) return;
    const file = model.units[row].reportedPercent; if (file === null) return;
    const computed = unitShares(unit, consultant.items, consultant.divisions).total;
    compared += 1; const difference = Math.abs(computed - file);
    maxDifference = Math.max(maxDifference, difference);
    if (difference <= 0.00005 + 1e-9) equal += 1; else if (ratioExamples.length < 50) ratioExamples.push({ zone: unit.zone, block: unit.block, unit: unitLabel(unit), file, computed: round(computed) });
  });
  const weightExamples: NahedhPreview["weights"]["examples"] = []; let weightsCompared = 0; let weightsDifferent = 0;
  model.columns.forEach((column, c) => {
    const item = match.columnItem[c]; if (item < 0 || column.fileWeight === null) return;
    weightsCompared += 1;
    if (Math.abs(column.fileWeight - platform.items[item].weight) > 0.00005) { weightsDifferent += 1; if (weightExamples.length < 50) weightExamples.push({ wir: column.wir, file: column.fileWeight, platform: platform.items[item].weight }); }
  });
  const cross = { doneAndApproved: 0, doneNotApproved: 0, approvedNotDone: 0, neither: 0 };
  platform.units.forEach((unit, u) => unit.values.forEach((value, i) => {
    if (value === null) return;
    const done = DONE(value); const approved = consultant.units[u].values[i] === 1;
    if (done && approved) cross.doneAndApproved += 1; else if (done) cross.doneNotApproved += 1; else if (approved) cross.approvedNotDone += 1; else cross.neither += 1;
  }));
  return {
    layout: model.layout, sheet: model.sheet, exportDate: model.exportDate, projectInFile: model.project, projectPercentInFile: model.projectPercent,
    units: {
      inFile: model.units.length, matched: matchedRows.size, byNumberOnly: match.byNumberOnly,
      notInProject: model.units.map((unit, row) => ({ unit, row })).filter(entry => !matchedRows.has(entry.row)).slice(0, 200).map(({ unit }) => ({ row: unit.row, zone: unit.zone, block: unit.block, unit: unit.unit })),
      projectUnitsNotInFile: platform.units.filter((_unit, u) => match.unitRow[u] < 0).slice(0, 200).map(unit => ({ zone: unit.zone, block: unit.block, unit: unitLabel(unit) })),
    },
    columns: {
      inFile: model.columns.length, matched: matchedItems.size,
      byOwner: match.columnMethod.filter(method => method === "owner").length, byCode: match.columnMethod.filter(method => method === "code").length, byNumber: match.columnMethod.filter(method => method === "number").length,
      unmatched: model.columns.filter((_column, c) => match.columnItem[c] < 0).map(column => ({ column: columnLetter(column.column), wir: column.wir, activity: column.activity, reason: duplicates[column.index] ? "DUPLICATE" as const : "NO_ITEM" as const })),
      itemsNotInFile: platform.items.filter((_item, i) => !matchedItems.has(i)).map(item => ({ code: item.code, name: item.name, wir: item.wir })),
    },
    cells: { ok, dash, other, otherExamples: model.unexpectedCells.slice(0, 20).map(cell => ({ row: cell.row, column: columnLetter(cell.column), value: cell.value.slice(0, 40) })) },
    ratio: { compared, equal, different: compared - equal, maxDifference: round(maxDifference), examples: ratioExamples },
    weights: { compared: weightsCompared, different: weightsDifferent, examples: weightExamples },
    consultantProgress: summarise(consultant).progress, platformProgress: summarise(platform).progress,
    comparison: cross,
  };
}

// ------------------------------------------------------------------ the comparison sheets added after the report's own two sheets

const TEXT = {
  ar: {
    units: "مقارنة الوحدات", items: "مقارنة البنود", cells: "الفروقات", unmatched: "غير المطابق",
    unitHeaders: ["ZONE", "BLOCK", "كود الفيلا", "رمز النموذج", "نسبة الاستشاري في الملف", "نسبة الاستشاري بأوزان المنصة", "إنجاز المنصة", "الفرق (المنصة − الاستشاري)", "منتهٍ ومعتمد", "منتهٍ وغير معتمد", "معتمد وغير منتهٍ", "غير منتهٍ وغير معتمد"],
    itemHeaders: ["رمز البند", "البند", "طلب الاستلام (WIR)", "وزن البند", "معتمد من الاستشاري", "منتهٍ في المنصة", "منتهٍ ومعتمد", "منتهٍ وغير معتمد", "معتمد وغير منتهٍ"],
    cellHeaders: ["ZONE", "BLOCK", "كود الفيلا", "رمز البند", "البند", "طلب الاستلام (WIR)", "الحالة"],
    doneNotApproved: "منتهٍ في المنصة وغير معتمد من الاستشاري", approvedNotDone: "معتمد من الاستشاري وغير منتهٍ في المنصة",
    unmatchedHeaders: ["النوع", "العمود / الصف", "WIR", "الاسم", "السبب"],
    kinds: { column: "عمود في الملف بلا بند", unit: "وحدة في الملف ليست في المشروع", item: "بند في المنصة ليس في الملف (0)", projectUnit: "وحدة في المشروع ليست في الملف (0)", other: "قيمة غير Ok و«-» (0)" },
    reasons: { NO_ITEM: "لا بند بهذا الـWIR", DUPLICATE: "عمود ثانٍ لبند مطابق من قبل" },
  },
  en: {
    units: "Units comparison", items: "Items comparison", cells: "Differences", unmatched: "Not matched",
    unitHeaders: ["ZONE", "BLOCK", "Villa code", "Model", "Consultant ratio in the file", "Consultant ratio with platform weights", "Platform progress", "Difference (platform − consultant)", "Done and approved", "Done, not approved", "Approved, not done", "Neither"],
    itemHeaders: ["Item code", "Item", "Inspection request (WIR)", "Item weight", "Approved by the consultant", "Done on the platform", "Done and approved", "Done, not approved", "Approved, not done"],
    cellHeaders: ["ZONE", "BLOCK", "Villa code", "Item code", "Item", "Inspection request (WIR)", "Status"],
    doneNotApproved: "Done on the platform, not approved by the consultant", approvedNotDone: "Approved by the consultant, not done on the platform",
    unmatchedHeaders: ["Kind", "Column / row", "WIR", "Name", "Reason"],
    kinds: { column: "Column of the file with no item", unit: "Unit of the file not in the project", item: "Platform item not in the file (0)", projectUnit: "Project unit not in the file (0)", other: "Value other than Ok and «-» (0)" },
    reasons: { NO_ITEM: "No item has this WIR", DUPLICATE: "A second column for an item already matched" },
  },
} as const;

const HEADER_FILL = { type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: "FFE7EEF7" } };
const PERCENT2 = "0.00%";
const asNumber = (value: string) => (/^\d{1,9}$/.test(value) ? Number(value) : value);

/** The four comparison sheets: per unit, per item, every cell where the two sides differ, and what the file and the project did not match. */
export function addNahedhSheets(book: ExcelJS.Workbook, model: ConsultantModel, platform: WeightsReportInput, consultant: WeightsReportInput, match: NahedhMatch, language: WeightsReportLanguage) {
  const t = language === "en" ? TEXT.en : TEXT.ar; const rtl = language !== "en";
  const sheet = (name: string, headers: readonly string[], widths: number[]) => {
    const ws = book.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1, rightToLeft: rtl }] });
    headers.forEach((label, index) => { const cell = ws.getCell(1, index + 1); cell.value = label; cell.font = { bold: true }; cell.fill = HEADER_FILL; cell.alignment = { wrapText: true, vertical: "middle" }; });
    widths.forEach((width, index) => { ws.getColumn(index + 1).width = width; });
    ws.getRow(1).height = 36;
    return ws;
  };
  const units = sheet(t.units, t.unitHeaders, [8, 8, 11, 12, 16, 18, 14, 18, 12, 12, 12, 12]);
  const perItem = platform.items.map(() => ({ approved: 0, done: 0, both: 0, doneOnly: 0, approvedOnly: 0 }));
  const differences: Array<[number, number, "doneNotApproved" | "approvedNotDone"]> = [];
  platform.units.forEach((unit, u) => {
    const row = match.unitRow[u];
    const counts = { both: 0, doneOnly: 0, approvedOnly: 0, neither: 0 };
    unit.values.forEach((value, i) => {
      if (value === null) return;
      const done = DONE(value); const approved = consultant.units[u].values[i] === 1;
      if (approved) perItem[i].approved += 1; if (done) perItem[i].done += 1;
      if (done && approved) { counts.both += 1; perItem[i].both += 1; } else if (done) { counts.doneOnly += 1; perItem[i].doneOnly += 1; differences.push([u, i, "doneNotApproved"]); }
      else if (approved) { counts.approvedOnly += 1; perItem[i].approvedOnly += 1; differences.push([u, i, "approvedNotDone"]); } else counts.neither += 1;
    });
    const platformTotal = unitShares(unit, platform.items, platform.divisions).total; const consultantTotal = unitShares(consultant.units[u], consultant.items, consultant.divisions).total;
    const file = row >= 0 ? model.units[row].reportedPercent : null;
    const values = [asNumber(unit.zone), asNumber(unit.block), asNumber(unitLabel(unit)), unit.model, file ?? "", consultantTotal, platformTotal, round(platformTotal - consultantTotal), counts.both, counts.doneOnly, counts.approvedOnly, counts.neither];
    const r = units.getRow(u + 2); values.forEach((value, index) => { r.getCell(index + 1).value = value; if (index >= 4 && index <= 7 && typeof value === "number") r.getCell(index + 1).numFmt = PERCENT2; });
  });
  const items = sheet(t.items, t.itemHeaders, [14, 48, 18, 10, 14, 14, 12, 12, 12]);
  platform.items.forEach((item, i) => {
    const r = items.getRow(i + 2);
    [item.code, item.name, item.wir ?? "", item.weight, perItem[i].approved, perItem[i].done, perItem[i].both, perItem[i].doneOnly, perItem[i].approvedOnly].forEach((value, index) => { r.getCell(index + 1).value = value; });
    r.getCell(4).numFmt = PERCENT2;
  });
  const cells = sheet(t.cells, t.cellHeaders, [8, 8, 11, 14, 48, 18, 44]);
  differences.forEach(([u, i, kind], index) => {
    const unit = platform.units[u]; const item = platform.items[i];
    cells.getRow(index + 2).values = [asNumber(unit.zone), asNumber(unit.block), asNumber(unitLabel(unit)), item.code, item.name, item.wir ?? "", kind === "doneNotApproved" ? t.doneNotApproved : t.approvedNotDone];
  });
  const unmatched = sheet(t.unmatched, t.unmatchedHeaders, [34, 16, 18, 48, 34]);
  const rows: Array<Array<string | number>> = [];
  const duplicates = match.duplicate;
  model.columns.forEach((column, c) => { if (match.columnItem[c] < 0) rows.push([t.kinds.column, columnLetter(column.column), column.wir ?? "", column.activity, duplicates[c] ? t.reasons.DUPLICATE : t.reasons.NO_ITEM]); });
  const matchedRows = new Set(match.unitRow.filter(row => row >= 0));
  model.units.forEach((unit, row) => { if (!matchedRows.has(row)) rows.push([t.kinds.unit, unit.row, "", `${unit.zone}-${unit.block}-${unit.unit}`, ""]); });
  const matchedItems = new Set(match.columnItem.filter(item => item >= 0));
  platform.items.forEach((item, i) => { if (!matchedItems.has(i)) rows.push([t.kinds.item, item.code, item.wir ?? "", item.name, ""]); });
  platform.units.forEach((unit, u) => { if (match.unitRow[u] < 0) rows.push([t.kinds.projectUnit, "", "", `${unit.zone}-${unit.block}-${unitLabel(unit)}`, ""]); });
  model.unexpectedCells.forEach(cell => rows.push([t.kinds.other, `${columnLetter(cell.column)}${cell.row}`, "", cell.value.slice(0, 60), ""]));
  rows.forEach((values, index) => { unmatched.getRow(index + 2).values = values; });
}
