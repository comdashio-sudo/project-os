// Owner's order 2026-12-21, corrected 2026-12-22 («يجب ان يكون كل البنود نفس جدول الاوزان ونفس نسبة ناهض تعكس على اوزان البنود»): the consultant's «ناهض» export
// turned into the monthly «تقرير أوزان بنود المشروع» — the same workbook and layout as the platform's own report (server/domain/weightsReport.ts).
//
// Why it was corrected: the first version filled the PLATFORM's catalogue from the file. A project's catalogue may be an older, shorter weights table (items the consultant
// splits in two are one item there) and may hold no WIR, so columns were dropped and the units' ratios could not equal the consultant's. Now the FILE decides:
//   units    every unit of the file, in its order (the platform's unit adds its ERP code, model and phase when it is matched);
//   items    every item column of the file, always. Their names, division, stage and order come from the project's saved WEIGHTS TABLE (the monthly sheet, matched by the full
//            WIR) when there is one, else from the platform's item the column is linked to, else from the file itself. A column the table lacks is added after the table's items;
//            an item of the table no column carries stays, with 0 and no weight, and is listed;
//   weights  the weight the file's own summary rows give each item (written with two decimals: the table's weight is used when it rounds to the same figure);
//   cells    «Ok» (any case) = 1; «-», empty or any other value = 0 (other values are counted and listed, never guessed).
// So a unit's total is the consultant's own ratio by construction, and that is CHECKED per unit: a report whose ratios differ from the file's is never stored.
// The platform's progress is only compared (the comparison sheets), for the items and units that could be matched; it is never changed.
//
// Matching a column to a platform item: the owner's own link from an earlier consultant import (pmc_consultant_columns, method «owner»), else the full WIR, else the last
// number of the WIR when exactly one item carries it, else exactly the same name (the table's or the file's, after normalisation) — never a similar one.
// Pure: nothing here reads a database.
import type ExcelJS from "exceljs";
import type { ConsultantModel } from "./smartImport/consultantExport";
import type { MatrixModel } from "./smartImport/matrix";
import { wirNumber } from "./smartImport/consultantExport";
import { toLatinDigits } from "./blockMatch";
import { columnLetter, summarise, unitShares, type WeightsReportInput, type WeightsReportItem, type WeightsReportLanguage, type WeightsReportUnit } from "./weightsReport";

export type ColumnMethod = "owner" | "code" | "number" | "name";
/** The project's weights table, as its monthly sheet writes it: the items of the report, in order. */
export type NahedhTableItem = { name: string; groupName: string; divisionName: string; wir: string; weight: number };
export type NahedhTable = { fileName: string; items: NahedhTableItem[]; units: Array<{ zone: string; block: string; unit: string; oracleCode: string | null; stage: string | null; model: string }> };
export type NahedhReport = {
  /** the report: the consultant's cells */
  consultant: WeightsReportInput;
  /** per unit and item of the report: the platform's credit, or null when the unit or the item has no counterpart on the platform */
  platformValues: Array<Array<number | null>>;
  /** per unit of the report: the index of the platform's unit, or -1 */
  platformUnit: number[];
  /** per item of the report: the index of the platform's item, or -1; the file's column, or -1 (an item only the table has) */
  platformItem: number[]; itemColumn: number[]; method: Array<ColumnMethod | null>;
  /** the file's weight of the item when it differs from the table's */
  weightChanges: Array<{ item: number; table: number; file: number }>;
  named: { table: number; platform: number; file: number };
  byNumberOnly: number;
};
export type NahedhPreview = {
  layout: ConsultantModel["layout"]; sheet: string; exportDate: string | null; projectInFile: string | null; projectPercentInFile: number | null;
  units: { inFile: number; onPlatform: number; byNumberOnly: number; notOnPlatform: Array<{ row: number; zone: string; block: string; unit: string }>; platformUnitsNotInFile: Array<{ zone: string; block: string; unit: string }> };
  items: { inFile: number; inReport: number; named: NahedhReport["named"]; onPlatform: number; addedToTable: Array<{ wir: string | null; name: string }>; tableOnly: Array<{ wir: string | null; name: string }>; notOnPlatform: Array<{ wir: string | null; name: string }>; platformItemsNotInFile: Array<{ code: string; name: string; wir: string | null }> };
  cells: { ok: number; dash: number; other: number; otherExamples: Array<{ row: number; column: string; value: string }> };
  /** the file's own ratio of each unit against the report's total of it */
  ratio: { compared: number; equal: number; different: number; maxDifference: number; examples: Array<{ zone: string; block: string; unit: string; file: number; computed: number }> };
  weights: { total: number; changed: Array<{ wir: string | null; name: string; table: number; file: number }> };
  consultantProgress: number; platformProgress: number | null;
  comparison: { doneAndApproved: number; doneNotApproved: number; approvedNotDone: number; neither: number };
};

const digits = (value: string | number | null | undefined) => { const text = toLatinDigits(String(value ?? "")).trim(); const match = text.match(/\d+/g); return match ? String(Number(match[match.length - 1])) : text.toLowerCase(); };
/** «WIR.7.3.512 (0.25)», « wir.7.3.512 » → «WIR.7.3.512» */
export const wirKey = (value: string | null | undefined) => (value ?? "").replace(/\s*\([^)]*\)\s*$/, "").replace(/\s+/g, "").toUpperCase() || null;
/** The same words, written differently (letter forms, case, spaces, punctuation). Nothing is dropped: «… Ground floor» and «… First floor» stay two names. */
const sameName = (value: string) => value.toLowerCase().normalize("NFKC").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[^a-z0-9\u0621-\u064A\u0660-\u0669]+/g, " ").trim();
const unitLabel = (unit: Pick<WeightsReportUnit, "villaLabel" | "number">) => unit.villaLabel ?? String(unit.number);
const placeKey = (zone: string, block: string, unit: string) => `${digits(zone)}|${digits(block)}|${digits(unit)}`;
const round = (value: number, places = 10) => Math.round(value * 10 ** places) / 10 ** places;
/** The export writes a weight and a ratio with two decimals of a percent: half of the last one, and the float's own error. */
const HALF = 0.00005 + 1e-9;

/** The monthly weights sheet (server/domain/smartImport/matrix.ts reads it) as the project's weights table. Refused when its items do not carry distinct WIR numbers or do not add up to 100%. */
export function tableFromMatrix(model: MatrixModel, fileName: string): { ok: true; table: NahedhTable } | { ok: false; reason: "NO_WIR" | "DUPLICATE_WIR" | "NOT_100"; detail: string } {
  const missing = model.activities.filter(activity => !wirKey(activity.wir));
  if (missing.length) return { ok: false, reason: "NO_WIR", detail: missing.slice(0, 5).map(activity => activity.name).join(" · ") };
  const keys = model.activities.map(activity => wirKey(activity.wir)!); const repeated = keys.filter((key, i) => keys.indexOf(key) !== i);
  if (repeated.length) return { ok: false, reason: "DUPLICATE_WIR", detail: Array.from(new Set(repeated)).slice(0, 5).join(" · ") };
  const total = model.activities.reduce((sum, activity) => sum + activity.weight, 0);
  if (Math.abs(total - 1) > 0.0005) return { ok: false, reason: "NOT_100", detail: `${(total * 100).toFixed(2)}%` };
  return { ok: true, table: {
    fileName, items: model.activities.map((activity, i) => ({ name: activity.name, groupName: activity.groupName, divisionName: activity.divisionName, wir: keys[i], weight: activity.weight })),
    units: model.units.map(unit => ({ zone: unit.zone, block: unit.block, unit: unit.villaLabel ?? String(unit.serial), oracleCode: unit.oracleCode, stage: unit.stage, model: unit.modelCode })),
  } };
}

/** The report the file gives, with the platform's side beside it. */
export function buildNahedhReport(model: ConsultantModel, platform: WeightsReportInput, table: NahedhTable | null = null, ownerLinks: Map<string, string> = new Map()): NahedhReport {
  // 1. the table's items by their WIR; each column takes at most one, and an item takes at most one column
  const tableByWir = new Map((table?.items ?? []).map((item, index) => [wirKey(item.wir)!, index]));
  const tableOfColumn: number[] = []; const columnOfTable = new Map<number, number>();
  model.columns.forEach((column, c) => { const index = tableByWir.get(wirKey(column.wir) ?? "") ?? -1; if (index >= 0 && !columnOfTable.has(index)) { columnOfTable.set(index, c); tableOfColumn.push(index); } else tableOfColumn.push(-1); });

  // 2. the platform's item of each column (compared only, and the name when there is no table)
  const itemByCode = new Map(platform.items.map((item, index) => [item.code, index]));
  const group = (key: (item: WeightsReportItem) => string | null) => { const map = new Map<string, number[]>(); platform.items.forEach((item, index) => { const value = key(item); if (value) map.set(value, [...(map.get(value) ?? []), index]); }); return map; };
  const byWir = group(item => wirKey(item.wir)); const byNumber = group(item => wirNumber(wirKey(item.wir))); const byName = group(item => sameName(item.name));
  const taken = new Set<number>(); const platformOfColumn: number[] = model.columns.map(() => -1); const methodOfColumn: Array<ColumnMethod | null> = model.columns.map(() => null);
  // the surest way first for EVERY column, so a guess by a number never takes the item another column names in full
  const passes: Array<[ColumnMethod, (c: number) => number[]]> = [
    ["owner", c => { const code = ownerLinks.get(model.columns[c].key); const index = code === undefined ? undefined : itemByCode.get(code); return index === undefined ? [] : [index]; }],
    ["code", c => byWir.get(wirKey(model.columns[c].wir) ?? "") ?? []],
    ["name", c => { const names = [table?.items[tableOfColumn[c]]?.name, model.columns[c].activityAlt, model.columns[c].activity].filter((name): name is string => Boolean(name)); for (const name of names) { const hits = byName.get(sameName(name)) ?? []; if (hits.length === 1) return hits; } return []; }],
    ["number", c => byNumber.get(wirNumber(wirKey(model.columns[c].wir)) ?? "") ?? []],
  ];
  for (const [method, find] of passes) model.columns.forEach((_column, c) => { if (platformOfColumn[c] >= 0) return; const hits = find(c); if (hits.length === 1 && !taken.has(hits[0])) { taken.add(hits[0]); platformOfColumn[c] = hits[0]; methodOfColumn[c] = method; } });

  // 3. the items of the report: the table's in its order, then the file's columns the table does not have (all of them without a table)
  const weightOf = (c: number, known: number | null) => {
    const file = model.columns[c].fileWeight;
    if (file === null) return known ?? 0;
    return known !== null && Math.abs(known - file) <= HALF ? known : file;
  };
  const items: WeightsReportItem[] = []; const itemColumn: number[] = []; const weightChanges: NahedhReport["weightChanges"] = []; const named = { table: 0, platform: 0, file: 0 };
  (table?.items ?? []).forEach((item, index) => {
    const c = columnOfTable.get(index) ?? -1; const weight = c >= 0 ? weightOf(c, item.weight) : 0;
    if (c >= 0) { named.table += 1; if (Math.abs(weight - item.weight) > HALF) weightChanges.push({ item: items.length, table: item.weight, file: weight }); }
    items.push({ code: item.wir, name: item.name, groupName: item.groupName, divisionName: item.divisionName, wir: item.wir, weight }); itemColumn.push(c);
  });
  // without a table the platform's names are used only when every column has its platform item: half of one table and half of another is neither
  const allOnPlatform = !table && platformOfColumn.every(index => index >= 0);
  const rest = model.columns.map((_column, c) => c).filter(c => tableOfColumn[c] < 0);
  if (allOnPlatform) rest.sort((a, b) => platformOfColumn[a] - platformOfColumn[b]);
  for (const c of rest) {
    const column = model.columns[c]; const own = allOnPlatform ? platform.items[platformOfColumn[c]] : null;
    if (own) named.platform += 1; else named.file += 1;
    const weight = weightOf(c, own ? own.weight : null);
    if (own && Math.abs(weight - own.weight) > HALF) weightChanges.push({ item: items.length, table: own.weight, file: weight });
    const place = column.location && !/^whole building$/i.test(column.location) ? ` - ${column.location}` : "";
    items.push({ code: wirKey(column.wir) ?? column.key, name: own?.name ?? (column.activityAlt || `${column.activity}${place}`), groupName: own?.groupName ?? column.subgroup, divisionName: own?.divisionName ?? column.section, wir: wirKey(column.wir), weight });
    itemColumn.push(c);
  }
  const divisions: string[] = []; for (const item of items) if (!divisions.includes(item.divisionName)) divisions.push(item.divisionName);

  // 4. the units: the file's, each with the platform's unit when it is found (zone + block + number, else the number when it is the only one on both sides)
  const place = new Map<string, number[]>(); const number = new Map<string, number[]>();
  platform.units.forEach((unit, u) => { const key = placeKey(unit.zone, unit.block, unitLabel(unit)); place.set(key, [...(place.get(key) ?? []), u]); const n = digits(unitLabel(unit)); number.set(n, [...(number.get(n) ?? []), u]); });
  const fileNumbers = new Map<string, number>(); for (const unit of model.units) fileNumbers.set(digits(unit.unit), (fileNumbers.get(digits(unit.unit)) ?? 0) + 1);
  const tableUnits = new Map((table?.units ?? []).map(unit => [placeKey(unit.zone, unit.block, unit.unit), unit]));
  const used = new Set<number>(); let byNumberOnly = 0;
  const platformUnit = model.units.map(unit => { const hits = place.get(placeKey(unit.zone, unit.block, unit.unit)) ?? []; if (hits.length === 1 && !used.has(hits[0])) { used.add(hits[0]); return hits[0]; } return -1; });
  model.units.forEach((unit, row) => { if (platformUnit[row] >= 0) return; const hits = number.get(digits(unit.unit)) ?? []; if (hits.length === 1 && fileNumbers.get(digits(unit.unit)) === 1 && !used.has(hits[0])) { used.add(hits[0]); platformUnit[row] = hits[0]; byNumberOnly += 1; } });
  const weights = items.map(item => item.weight);
  const units: WeightsReportUnit[] = model.units.map((unit, row) => {
    const own = platformUnit[row] >= 0 ? platform.units[platformUnit[row]] : null; const listed = tableUnits.get(placeKey(unit.zone, unit.block, unit.unit));
    return {
      number: row + 1, externalCode: own?.externalCode ?? listed?.oracleCode ?? null, villaLabel: unit.unit, phase: own?.phase ?? listed?.stage ?? null, zone: unit.zone, block: unit.block,
      model: own?.model ?? listed?.model ?? (unit.villaType === "-" ? "" : unit.villaType), unitWeight: 1,
      values: itemColumn.map(c => (c >= 0 && unit.marks[c] === "ok" ? 1 : 0)), weights,
    };
  });
  const platformItem = itemColumn.map(c => (c >= 0 ? platformOfColumn[c] : -1));
  return {
    consultant: { ...platform, source: "nahedh", items, divisions, units }, platformUnit, platformItem, itemColumn, method: itemColumn.map(c => (c >= 0 ? methodOfColumn[c] : null)), weightChanges, named, byNumberOnly,
    platformValues: platformUnit.map(u => platformItem.map(i => (u >= 0 && i >= 0 ? platform.units[u].values[i] : null))),
  };
}

const DONE = (value: number) => value >= 1 - 1e-9;

/** What the preview shows: what the report holds, the file's ratio of every unit against the report's, and the cross with the platform where both sides are known. */
export function previewNahedh(model: ConsultantModel, platform: WeightsReportInput, report: NahedhReport): NahedhPreview {
  const { consultant } = report;
  let ok = 0; let dash = 0; let other = 0;
  for (const unit of model.units) for (const mark of unit.marks) { if (mark === "ok") ok += 1; else if (mark === "dash") dash += 1; else other += 1; }
  const examples: NahedhPreview["ratio"]["examples"] = []; let compared = 0; let equal = 0; let maxDifference = 0;
  consultant.units.forEach((unit, row) => {
    const file = model.units[row].reportedPercent; if (file === null) return;
    const computed = unitShares(unit, consultant.items, consultant.divisions).total; const difference = Math.abs(computed - file);
    compared += 1; maxDifference = Math.max(maxDifference, difference);
    if (difference <= HALF) equal += 1; else if (examples.length < 50) examples.push({ zone: unit.zone, block: unit.block, unit: unitLabel(unit), file, computed: round(computed) });
  });
  const cross = { doneAndApproved: 0, doneNotApproved: 0, approvedNotDone: 0, neither: 0 };
  report.platformValues.forEach((values, u) => values.forEach((value, i) => {
    if (value === null) return;
    const done = DONE(value); const approved = consultant.units[u].values[i] === 1;
    if (done && approved) cross.doneAndApproved += 1; else if (done) cross.doneNotApproved += 1; else if (approved) cross.approvedNotDone += 1; else cross.neither += 1;
  }));
  const nameOf = (i: number) => ({ wir: consultant.items[i].wir, name: consultant.items[i].name });
  const indexes = consultant.items.map((_item, i) => i); const usedItems = new Set(report.platformItem); const usedUnits = new Set(report.platformUnit);
  return {
    layout: model.layout, sheet: model.sheet, exportDate: model.exportDate, projectInFile: model.project, projectPercentInFile: model.projectPercent,
    units: {
      inFile: model.units.length, onPlatform: report.platformUnit.filter(u => u >= 0).length, byNumberOnly: report.byNumberOnly,
      notOnPlatform: model.units.filter((_unit, row) => report.platformUnit[row] < 0).slice(0, 200).map(unit => ({ row: unit.row, zone: unit.zone, block: unit.block, unit: unit.unit })),
      platformUnitsNotInFile: platform.units.filter((_unit, u) => !usedUnits.has(u)).slice(0, 200).map(unit => ({ zone: unit.zone, block: unit.block, unit: unitLabel(unit) })),
    },
    items: {
      inFile: model.columns.length, inReport: consultant.items.length, named: report.named, onPlatform: report.platformItem.filter(i => i >= 0).length,
      addedToTable: report.named.table ? indexes.slice(consultant.items.length - report.named.file).map(nameOf) : [],
      tableOnly: indexes.filter(i => report.itemColumn[i] < 0).map(nameOf),
      notOnPlatform: indexes.filter(i => report.itemColumn[i] >= 0 && report.platformItem[i] < 0).map(nameOf),
      platformItemsNotInFile: platform.items.filter((_item, i) => !usedItems.has(i)).map(item => ({ code: item.code, name: item.name, wir: item.wir })),
    },
    cells: { ok, dash, other, otherExamples: model.unexpectedCells.slice(0, 20).map(cell => ({ row: cell.row, column: columnLetter(cell.column), value: cell.value.slice(0, 40) })) },
    ratio: { compared, equal, different: compared - equal, maxDifference: round(maxDifference), examples },
    weights: { total: round(consultant.items.reduce((sum, item) => sum + item.weight, 0)), changed: report.weightChanges.map(change => ({ ...nameOf(change.item), table: change.table, file: change.file })) },
    consultantProgress: summarise(consultant).progress, platformProgress: platform.items.length && platform.units.length ? summarise(platform).progress : null,
    comparison: cross,
  };
}

/** The rule of storing: every unit's ratio in the file was compared, and every one of them is the report's. */
export const ratiosAgree = (preview: NahedhPreview) => preview.ratio.compared === preview.units.inFile && preview.ratio.different === 0;

// ------------------------------------------------------------------ the comparison sheets added after the report's own two sheets

const TEXT = {
  ar: {
    units: "مقارنة الوحدات", items: "مقارنة البنود", cells: "الفروقات", unmatched: "غير المطابق",
    unitHeaders: ["ZONE", "BLOCK", "كود الفيلا", "رمز النموذج", "نسبة الاستشاري في الملف", "نسبة الاستشاري في التقرير", "إنجاز المنصة", "الفرق (المنصة − الاستشاري)", "منتهٍ ومعتمد", "منتهٍ وغير معتمد", "معتمد وغير منتهٍ", "غير منتهٍ وغير معتمد"],
    itemHeaders: ["رمز البند", "البند", "طلب الاستلام (WIR)", "وزن البند", "معتمد من الاستشاري", "منتهٍ في المنصة", "منتهٍ ومعتمد", "منتهٍ وغير معتمد", "معتمد وغير منتهٍ"],
    cellHeaders: ["ZONE", "BLOCK", "كود الفيلا", "رمز البند", "البند", "طلب الاستلام (WIR)", "الحالة"],
    doneNotApproved: "منتهٍ في المنصة وغير معتمد من الاستشاري", approvedNotDone: "معتمد من الاستشاري وغير منتهٍ في المنصة",
    unmatchedHeaders: ["النوع", "العمود / الصف", "WIR", "الاسم", "التفصيل"],
    kinds: { column: "بند في التقرير بلا مقابل في المنصة (لا يُقارن)", unit: "وحدة في التقرير ليست في المنصة (لا تُقارن)", item: "بند في المنصة ليس في ملف ناهض", projectUnit: "وحدة في المنصة ليست في ملف ناهض", tableOnly: "بند في جدول الأوزان ليس في ملف ناهض (0)", weight: "وزن في ناهض يختلف عن جدول الأوزان (استُعمل وزن ناهض)", other: "قيمة غير Ok و«-» (0)" },
  },
  en: {
    units: "Units comparison", items: "Items comparison", cells: "Differences", unmatched: "Not matched",
    unitHeaders: ["ZONE", "BLOCK", "Villa code", "Model", "Consultant ratio in the file", "Consultant ratio in the report", "Platform progress", "Difference (platform − consultant)", "Done and approved", "Done, not approved", "Approved, not done", "Neither"],
    itemHeaders: ["Item code", "Item", "Inspection request (WIR)", "Item weight", "Approved by the consultant", "Done on the platform", "Done and approved", "Done, not approved", "Approved, not done"],
    cellHeaders: ["ZONE", "BLOCK", "Villa code", "Item code", "Item", "Inspection request (WIR)", "Status"],
    doneNotApproved: "Done on the platform, not approved by the consultant", approvedNotDone: "Approved by the consultant, not done on the platform",
    unmatchedHeaders: ["Kind", "Column / row", "WIR", "Name", "Detail"],
    kinds: { column: "Report item with no platform item (not compared)", unit: "Report unit not on the platform (not compared)", item: "Platform item not in the Nahedh file", projectUnit: "Platform unit not in the Nahedh file", tableOnly: "Weights table item not in the Nahedh file (0)", weight: "Nahedh weight differs from the weights table (Nahedh's is used)", other: "Value other than Ok and «-» (0)" },
  },
} as const;

const HEADER_FILL = { type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: "FFE7EEF7" } };
const PERCENT2 = "0.00%";
const asNumber = (value: string) => (/^\d{1,9}$/.test(value) ? Number(value) : value);

/** The four comparison sheets: per unit, per item, every cell where the two sides differ, and what could not be compared or was not in both. */
export function addNahedhSheets(book: ExcelJS.Workbook, model: ConsultantModel, platform: WeightsReportInput, report: NahedhReport, language: WeightsReportLanguage) {
  const { consultant } = report;
  const t = language === "en" ? TEXT.en : TEXT.ar; const rtl = language !== "en";
  const sheet = (name: string, headers: readonly string[], widths: number[]) => {
    const ws = book.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1, rightToLeft: rtl }] });
    headers.forEach((label, index) => { const cell = ws.getCell(1, index + 1); cell.value = label; cell.font = { bold: true }; cell.fill = HEADER_FILL; cell.alignment = { wrapText: true, vertical: "middle" }; });
    widths.forEach((width, index) => { ws.getColumn(index + 1).width = width; });
    ws.getRow(1).height = 36;
    return ws;
  };
  const units = sheet(t.units, t.unitHeaders, [8, 8, 11, 12, 16, 18, 14, 18, 12, 12, 12, 12]);
  const perItem = consultant.items.map(() => ({ approved: 0, done: 0, both: 0, doneOnly: 0, approvedOnly: 0 }));
  const differences: Array<[number, number, "doneNotApproved" | "approvedNotDone"]> = [];
  consultant.units.forEach((unit, u) => {
    const counts = { both: 0, doneOnly: 0, approvedOnly: 0, neither: 0 };
    unit.values.forEach((mark, i) => {
      const approved = mark === 1; if (approved) perItem[i].approved += 1;
      const value = report.platformValues[u][i]; if (value === null) return;
      const done = DONE(value); if (done) perItem[i].done += 1;
      if (done && approved) { counts.both += 1; perItem[i].both += 1; } else if (done) { counts.doneOnly += 1; perItem[i].doneOnly += 1; differences.push([u, i, "doneNotApproved"]); }
      else if (approved) { counts.approvedOnly += 1; perItem[i].approvedOnly += 1; differences.push([u, i, "approvedNotDone"]); } else counts.neither += 1;
    });
    const own = report.platformUnit[u] >= 0 ? unitShares(platform.units[report.platformUnit[u]], platform.items, platform.divisions).total : null;
    const total = unitShares(unit, consultant.items, consultant.divisions).total;
    const values = [asNumber(unit.zone), asNumber(unit.block), asNumber(unitLabel(unit)), unit.model, model.units[u].reportedPercent ?? "", total, own ?? "", own === null ? "" : round(own - total), counts.both, counts.doneOnly, counts.approvedOnly, counts.neither];
    const r = units.getRow(u + 2); values.forEach((value, index) => { r.getCell(index + 1).value = value; if (index >= 4 && index <= 7 && typeof value === "number") r.getCell(index + 1).numFmt = PERCENT2; });
  });
  const items = sheet(t.items, t.itemHeaders, [18, 48, 18, 10, 14, 14, 12, 12, 12]);
  consultant.items.forEach((item, i) => {
    const r = items.getRow(i + 2); const known = report.platformItem[i] >= 0;
    [item.code, item.name, item.wir ?? "", item.weight, perItem[i].approved, known ? perItem[i].done : "", known ? perItem[i].both : "", known ? perItem[i].doneOnly : "", known ? perItem[i].approvedOnly : ""].forEach((value, index) => { r.getCell(index + 1).value = value; });
    r.getCell(4).numFmt = PERCENT2;
  });
  const cells = sheet(t.cells, t.cellHeaders, [8, 8, 11, 18, 48, 18, 44]);
  differences.forEach(([u, i, kind], index) => {
    const unit = consultant.units[u]; const item = consultant.items[i];
    cells.getRow(index + 2).values = [asNumber(unit.zone), asNumber(unit.block), asNumber(unitLabel(unit)), item.code, item.name, item.wir ?? "", kind === "doneNotApproved" ? t.doneNotApproved : t.approvedNotDone];
  });
  const unmatched = sheet(t.unmatched, t.unmatchedHeaders, [44, 18, 18, 48, 34]);
  const rows: Array<Array<string | number>> = []; const percent = (value: number) => `${(value * 100).toFixed(2)}%`;
  for (const change of report.weightChanges) { const item = consultant.items[change.item]; rows.push([t.kinds.weight, item.code, item.wir ?? "", item.name, `${percent(change.table)} → ${percent(change.file)}`]); }
  consultant.items.forEach((item, i) => { if (report.itemColumn[i] < 0) rows.push([t.kinds.tableOnly, item.code, item.wir ?? "", item.name, ""]); else if (report.platformItem[i] < 0) rows.push([t.kinds.column, item.code, item.wir ?? "", item.name, ""]); });
  const usedItems = new Set(report.platformItem); const usedUnits = new Set(report.platformUnit);
  platform.items.forEach((item, i) => { if (!usedItems.has(i)) rows.push([t.kinds.item, item.wir ?? "", item.wir ?? "", item.name, percent(item.weight)]); });
  consultant.units.forEach((unit, u) => { if (report.platformUnit[u] < 0) rows.push([t.kinds.unit, model.units[u].row, "", `${unit.zone}-${unit.block}-${unitLabel(unit)}`, ""]); });
  platform.units.forEach((unit, u) => { if (!usedUnits.has(u)) rows.push([t.kinds.projectUnit, "", "", `${unit.zone}-${unit.block}-${unitLabel(unit)}`, ""]); });
  model.unexpectedCells.forEach(cell => rows.push([t.kinds.other, `${columnLetter(cell.column)}${cell.row}`, "", cell.value.slice(0, 60), ""]));
  rows.forEach((values, index) => { unmatched.getRow(index + 2).values = values; });
}
