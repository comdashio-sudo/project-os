// Owner's order 2026-12-20: «تقرير أوزان بنود المشروع» — the project's weighted progress matrix as of a day, in the owner's own sheet layout:
//   row 1 the title and the report date; row 2 «وزن البند» over the division columns, then the weight of every item (a fraction of one villa);
//   rows 3–5 the fixed headers A–J (merged over the three rows) and the division names K… (merged), and over each item its stage/group (row 3), its
//   division (row 4) and its name (row 5); row 6 each item's inspection request (WIR); from row 7 one row per unit, each item cell the credit of the
//   item's status on that day (0..1). The villa total (J) and each division's weighted share (K…) are live formulas over the weights row, as in the
//   owner's file — WITHOUT the owner's division by the villa count (that file divides every villa's share by the number of villas, so its «villa progress» column is the villa's
//   contribution to the project, not the villa's progress); the project figure is the average of the villas in the totals row instead.
// Nothing here reads a database: the service (server/pmcWeightsReport.ts) hands in what the platform holds, this builds the workbook.
import ExcelJS from "exceljs";
import type { PmcUnitActivityStatus } from "./pmc";

export type WeightsReportLanguage = "ar" | "en" | "ur";
export type WeightsReportItem = { code: string; name: string; groupName: string; divisionName: string; wir: string | null; /** the weights row: a fraction of one villa */ weight: number };
export type WeightsReportUnit = {
  number: number; externalCode: string | null; villaLabel: string | null; phase: string | null; zone: string; block: string; model: string; unitWeight: number;
  /** per item, in the items' order: the credit on that day (0..1), or null when the unit's model has no such item */
  values: Array<number | null>;
  /** per item: the weight of the item in THIS unit's model (a fraction), or null */
  weights: Array<number | null>;
};
export type WeightsReportInput = { projectName: string; projectCode: string; asOf: string; language: WeightsReportLanguage; items: WeightsReportItem[]; divisions: string[]; units: WeightsReportUnit[]; factors: Record<PmcUnitActivityStatus, number>;
  /** whose statuses fill the cells: the platform's progress (default), or the consultant's approvals from a «ناهض» export (server/domain/nahedhWeights.ts) */
  source?: WeightsReportSource };
export type WeightsReportSource = "platform" | "nahedh";

export const FIRST_UNIT_ROW = 7;
export const FIXED_COLUMNS = 10; // A..J

const TEXT = {
  ar: {
    sheet: "الإنجاز التفصيلي", summary: "الملخص", title: (project: string) => `تقرير أوزان بنود المشروع — ${project}`, reportDate: "تاريخ التقرير :", weightLabel: "وزن البند", wir: "طلب الاستلام (WIR)",
    fixed: ["م", "كود اوراكيل", "رقم القطعة", "اسم المشروع", "STAGE", "ZONE", "BLOCK", "رمز النموذج", "كود الفيلا", "نسبة الانجاز الفعلي للفيلا"], villaPercent: "نسبة إنجاز الفيلا", total: "الإجمالي",
    project: "المشروع", asOf: "حتى تاريخ", units: "عدد الوحدات", items: "عدد البنود", progress: "نسبة الإنجاز الموزونة للمشروع", division: "القسم", divisionWeight: "وزن القسم", divisionShare: "الإنجاز الموزون من القسم", divisionCompletion: "نسبة إنجاز القسم",
    zone: "المنطقة", block: "البلوك", average: "متوسط إنجاز الوحدات", rule: "القاعدة",
    ruleText: (factors: string) => `كل خلية = نسبة حالة البند في آخر حركة مسجّلة حتى نهاية يوم التقرير بتوقيت الرياض (${factors})؛ الوحدة بلا حركة = 0. إنجاز الفيلا = مجموع (وزن البند × الخلية). المشروع = متوسط الفلل الموزون بوزن الوحدة.`,
    statuses: { NOT_STARTED: "لم يبدأ", IN_PROGRESS: "قيد التنفيذ", UNDER_REVIEW: "بانتظار المراجعة", COMPLETE: "مكتمل" },
    file: (project: string, date: string) => `تقرير أوزان بنود المشروع ${project} ${date}.xlsx`,
    nahedhTitle: (project: string) => `تقرير أوزان بنود المشروع حسب اعتماد الاستشاري (ناهض) — ${project}`,
    nahedhRule: (date: string) => `كل خلية = حالة البند في ملف ناهض (${date}): «Ok» = 100% (اعتمده الاستشاري)، و«-» أو الفارغ أو أي قيمة أخرى = 0؛ الوحدات وحدات الملف، والبنود بنود جدول الأوزان، والأوزان أوزان ناهض، فإنجاز كل فيلا يساوي نسبتها في ناهض. إنجاز الفيلا = مجموع (وزن البند × الخلية). المشروع = متوسط الفلل. لا يغيّر هذا التقرير إنجاز المنصة.`,
    nahedhFile: (project: string, date: string) => `تقرير الأوزان من ناهض ${project} ${date}.xlsx`,
  },
  en: {
    sheet: "Detailed progress", summary: "Summary", title: (project: string) => `Project items weights report — ${project}`, reportDate: "Report date:", weightLabel: "Item weight", wir: "Inspection request (WIR)",
    fixed: ["No.", "Oracle code", "Plot no.", "Project", "STAGE", "ZONE", "BLOCK", "Model", "Villa code", "Villa actual progress"], villaPercent: "Villa progress", total: "Total",
    project: "Project", asOf: "As of", units: "Units", items: "Items", progress: "Project weighted progress", division: "Division", divisionWeight: "Division weight", divisionShare: "Weighted progress of the division", divisionCompletion: "Division completion",
    zone: "Zone", block: "Block", average: "Average unit progress", rule: "Rule",
    ruleText: (factors: string) => `Each cell is the credit of the item's status at its last recorded change up to the end of the report day, Riyadh time (${factors}); a cell with no change is 0. Villa progress = sum of (item weight × cell). Project = the villas' average weighted by unit weight.`,
    statuses: { NOT_STARTED: "Not started", IN_PROGRESS: "In progress", UNDER_REVIEW: "Awaiting review", COMPLETE: "Complete" },
    file: (project: string, date: string) => `Project items weights report ${project} ${date}.xlsx`,
    nahedhTitle: (project: string) => `Project items weights report by the consultant's approvals (Nahedh) — ${project}`,
    nahedhRule: (date: string) => `Each cell is the item's status in the Nahedh export (${date}): «Ok» = 100% (approved by the consultant); «-», empty or any other value = 0; The units are the file's, the items the weights table's and the weights Nahedh's, so each villa's progress is its ratio in Nahedh. Villa progress = sum of (item weight × cell). Project = the villas' average. This report does not change the platform's progress.`,
    nahedhFile: (project: string, date: string) => `Weights report from Nahedh ${project} ${date}.xlsx`,
  },
} as const;
const textFor = (language: WeightsReportLanguage) => (language === "en" ? TEXT.en : TEXT.ar);

/** The file name the owner asked for: «تقرير أوزان بنود المشروع <project> <YYYY-MM-DD>.xlsx» (characters a file system refuses are replaced). */
export function weightsReportFileName(projectName: string, asOf: string, language: WeightsReportLanguage = "ar", source: WeightsReportSource = "platform"): string {
  const safe = projectName.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 120) || "project";
  return source === "nahedh" ? textFor(language).nahedhFile(safe, asOf) : textFor(language).file(safe, asOf);
}

/** Excel's letters for a 1-based column number. */
export function columnLetter(column: number): string {
  let out = ""; let n = column;
  while (n > 0) { const rest = (n - 1) % 26; out = String.fromCharCode(65 + rest) + out; n = Math.floor((n - 1) / 26); }
  return out;
}

const round = (value: number, digits = 10) => Math.round(value * 10 ** digits) / 10 ** digits;

/** What a unit's row adds up to: each division's weighted share and the villa's total, with the unit's own model weights (what the formulas compute). */
export function unitShares(unit: WeightsReportUnit, items: WeightsReportItem[], divisions: string[]) {
  const shares = divisions.map(() => 0);
  items.forEach((item, index) => {
    const value = unit.values[index]; const weight = unit.weights[index];
    if (value === null || weight === null) return;
    const division = divisions.indexOf(item.divisionName);
    if (division >= 0) shares[division] += weight * value;
  });
  return { shares: shares.map(share => round(share)), total: round(shares.reduce((sum, share) => sum + share, 0)) };
}

/** The row of weights is the unit's own when every item weighs the same in its model: then its row can be live formulas. */
export const unitMatchesWeightsRow = (unit: WeightsReportUnit, items: WeightsReportItem[]) => items.every((item, index) => Math.abs((unit.weights[index] ?? 0) - item.weight) < 1e-9);

export type WeightsReportSummary = {
  units: number; items: number; progress: number;
  divisions: Array<{ name: string; weight: number; share: number; completion: number | null }>;
  zones: Array<{ zone: string; units: number; progress: number }>;
  blocks: Array<{ zone: string; block: string; units: number; progress: number }>;
};

export function summarise(input: Pick<WeightsReportInput, "items" | "divisions" | "units">): WeightsReportSummary {
  const rows = input.units.map(unit => ({ unit, ...unitShares(unit, input.items, input.divisions) }));
  const weighted = (list: typeof rows, pick: (row: (typeof rows)[number]) => number) => {
    const total = list.reduce((sum, row) => sum + row.unit.unitWeight, 0);
    return total > 0 ? round(list.reduce((sum, row) => sum + row.unit.unitWeight * pick(row), 0) / total) : 0;
  };
  const divisions = input.divisions.map((name, index) => {
    const weight = round(input.items.reduce((sum, item) => sum + (item.divisionName === name ? item.weight : 0), 0));
    const share = weighted(rows, row => row.shares[index]);
    return { name, weight, share, completion: weight > 0 ? round(share / weight) : null };
  });
  const groupBy = (key: (unit: WeightsReportUnit) => string) => {
    const map = new Map<string, typeof rows>();
    for (const row of rows) map.set(key(row.unit), [...(map.get(key(row.unit)) ?? []), row]);
    return map;
  };
  const zones = Array.from(groupBy(unit => unit.zone), ([zone, list]) => ({ zone, units: list.length, progress: weighted(list, row => row.total) }));
  const blocks = Array.from(groupBy(unit => `${unit.zone}\u0000${unit.block}`), ([key, list]) => ({ zone: key.split("\u0000")[0], block: key.split("\u0000")[1], units: list.length, progress: weighted(list, row => row.total) }));
  return { units: rows.length, items: input.items.length, progress: weighted(rows, row => row.total), divisions, zones, blocks };
}

const PERCENT2 = "0.00%";
const PERCENT0 = "0%";
const THIN = { style: "thin" as const, color: { argb: "FFBFBFBF" } };
const BORDER = { top: THIN, left: THIN, bottom: THIN, right: THIN };
const HEADER_FILL = { type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: "FFE7EEF7" } };

/** The workbook: the matrix sheet in the owner's layout, then a summary sheet (and whatever sheets `extend` adds after them). */
export async function buildWeightsReportWorkbook(input: WeightsReportInput, options: { extend?: (book: ExcelJS.Workbook) => void } = {}): Promise<{ bytes: Uint8Array; summary: WeightsReportSummary }> {
  const t = textFor(input.language);
  const rtl = input.language !== "en";
  const book = new ExcelJS.Workbook();
  book.creator = "Dashio";
  // Excel recomputes every formula when the file opens (a stored result of 0 is not written by the library, so a reader that does not compute would see none)
  book.calcProperties = { fullCalcOnLoad: true };
  const sheet = book.addWorksheet(t.sheet, { views: [{ state: "frozen", xSplit: FIXED_COLUMNS + input.divisions.length, ySplit: FIRST_UNIT_ROW - 1, rightToLeft: rtl }] });
  const nd = input.divisions.length;
  const firstDivision = FIXED_COLUMNS + 1; // K
  const firstItem = firstDivision + nd; // S for eight divisions
  const lastItem = firstItem + input.items.length - 1;
  const villaColumn = lastItem + 1; // EQ in the owner's file
  const L = columnLetter;
  const itemsRange = (row: number | string, absoluteRow = false) => `${absoluteRow ? "$" : ""}${L(firstItem)}${absoluteRow ? "$" : ""}${row}:${absoluteRow ? "$" : ""}${L(lastItem)}${absoluteRow ? "$" : ""}${row}`;
  const weightsRange = `$${L(firstItem)}$2:$${L(lastItem)}$2`;
  const divisionRange = `$${L(firstItem)}$4:$${L(lastItem)}$4`;
  const lastUnitRow = FIRST_UNIT_ROW + input.units.length - 1;
  const totalsRow = lastUnitRow + 1;

  // row 1: the title, and the report date where the owner keeps it (the third and fourth item columns)
  sheet.getCell(1, 1).value = input.source === "nahedh" ? t.nahedhTitle(input.projectName) : t.title(input.projectName);
  sheet.getCell(1, 1).font = { bold: true, size: 14 };
  const dateLabelColumn = input.items.length >= 4 ? firstItem + 2 : firstDivision;
  sheet.getCell(1, dateLabelColumn).value = t.reportDate;
  sheet.getCell(1, dateLabelColumn).font = { bold: true };
  const dateCell = sheet.getCell(1, dateLabelColumn + 1);
  dateCell.value = new Date(`${input.asOf}T00:00:00.000Z`);
  dateCell.numFmt = "yyyy-mm-dd";

  // row 2: «وزن البند» over the division columns, the weights, their sum after the last item
  if (nd > 0) { sheet.mergeCells(2, firstDivision, 2, firstDivision + nd - 1); sheet.getCell(2, firstDivision).value = t.weightLabel; sheet.getCell(2, firstDivision).font = { bold: true }; sheet.getCell(2, firstDivision).alignment = { horizontal: "center" }; }
  input.items.forEach((item, index) => { const cell = sheet.getCell(2, firstItem + index); cell.value = item.weight; cell.numFmt = PERCENT2; });
  if (input.items.length) { const cell = sheet.getCell(2, villaColumn); cell.value = { formula: `SUM(${itemsRange(2)})`, result: round(input.items.reduce((sum, item) => sum + item.weight, 0)) }; cell.numFmt = PERCENT2; }

  // rows 3–5: the fixed headers and the divisions merged over the three rows; each item's group, division and name
  const header = (row: number, column: number, value: string) => { const cell = sheet.getCell(row, column); cell.value = value; cell.font = { bold: true }; cell.fill = HEADER_FILL; cell.border = BORDER; cell.alignment = { wrapText: true, vertical: "middle", horizontal: "center" }; };
  t.fixed.forEach((label, index) => { sheet.mergeCells(3, index + 1, 5, index + 1); header(3, index + 1, label); });
  input.divisions.forEach((name, index) => { sheet.mergeCells(3, firstDivision + index, 5, firstDivision + index); header(3, firstDivision + index, name); });
  input.items.forEach((item, index) => { header(3, firstItem + index, item.groupName); header(4, firstItem + index, item.divisionName); header(5, firstItem + index, item.name); });
  if (input.items.length) { sheet.mergeCells(3, villaColumn, 5, villaColumn); header(3, villaColumn, t.villaPercent); }
  // row 6: the inspection request of each item
  if (nd > 0) { sheet.mergeCells(6, firstDivision, 6, firstDivision + nd - 1); sheet.getCell(6, firstDivision).value = t.wir; sheet.getCell(6, firstDivision).alignment = { horizontal: "center" }; }
  input.items.forEach((item, index) => { sheet.getCell(6, firstItem + index).value = item.wir ?? ""; sheet.getCell(6, firstItem + index).border = BORDER; });

  // rows 7…: the units
  input.units.forEach((unit, u) => {
    const r = FIRST_UNIT_ROW + u;
    const row = sheet.getRow(r);
    const { shares, total } = unitShares(unit, input.items, input.divisions);
    const live = unitMatchesWeightsRow(unit, input.items);
    row.getCell(1).value = unit.number;
    row.getCell(2).value = unit.externalCode ?? { formula: `F${r}&"-"&G${r}&"-"&I${r}`, result: `${unit.zone}-${unit.block}-${unit.villaLabel ?? unit.number}` };
    row.getCell(3).value = unit.villaLabel ?? "";
    row.getCell(4).value = input.projectCode;
    row.getCell(5).value = unit.phase ?? "";
    row.getCell(6).value = asNumberWhenNumeric(unit.zone);
    row.getCell(7).value = asNumberWhenNumeric(unit.block);
    row.getCell(8).value = unit.model;
    row.getCell(9).value = asNumberWhenNumeric(unit.villaLabel ?? String(unit.number));
    row.getCell(10).value = nd > 0 ? { formula: `SUM(${L(firstDivision)}${r}:${L(firstDivision + nd - 1)}${r})`, result: total } : total;
    row.getCell(10).numFmt = PERCENT2;
    input.divisions.forEach((_name, d) => {
      const cell = row.getCell(firstDivision + d);
      // a unit whose model weighs an item differently from the weights row gets its own figure, not a formula over another model's weights
      cell.value = live && input.items.length ? { formula: `SUMPRODUCT(--(${divisionRange}=${L(firstDivision + d)}$3),${weightsRange},$${L(firstItem)}${r}:$${L(lastItem)}${r})`, result: shares[d] } : shares[d];
      cell.numFmt = PERCENT2;
    });
    unit.values.forEach((value, index) => { if (value === null) return; const cell = row.getCell(firstItem + index); cell.value = value; cell.numFmt = PERCENT0; });
    if (input.items.length) { const cell = row.getCell(villaColumn); cell.value = live ? { formula: `SUMPRODUCT(${weightsRange},${itemsRange(r)})`, result: total } : total; cell.numFmt = PERCENT2; }
  });

  // the totals row: the average of the units (weighted by unit weight when they differ: then a figure)
  const summary = summarise(input);
  if (input.units.length) {
    const row = sheet.getRow(totalsRow);
    row.getCell(1).value = t.total; row.getCell(1).font = { bold: true };
    const sameWeight = input.units.every(unit => unit.unitWeight === input.units[0].unitWeight);
    const average = (column: number, result: number) => (sameWeight ? { formula: `AVERAGE(${L(column)}${FIRST_UNIT_ROW}:${L(column)}${lastUnitRow})`, result } : result);
    row.getCell(10).value = average(10, summary.progress);
    input.divisions.forEach((_name, d) => { row.getCell(firstDivision + d).value = average(firstDivision + d, summary.divisions[d].share); });
    input.items.forEach((_item, index) => {
      const present = input.units.filter(unit => unit.values[index] !== null);
      const result = present.length ? round(present.reduce((sum, unit) => sum + (unit.values[index] ?? 0), 0) / present.length) : 0;
      row.getCell(firstItem + index).value = present.length && sameWeight ? { formula: `AVERAGE(${L(firstItem + index)}${FIRST_UNIT_ROW}:${L(firstItem + index)}${lastUnitRow})`, result } : result;
    });
    if (input.items.length) row.getCell(villaColumn).value = average(villaColumn, summary.progress);
    for (let c = 10; c <= (input.items.length ? villaColumn : 10); c++) { row.getCell(c).numFmt = PERCENT2; row.getCell(c).font = { bold: true }; }
  }

  // widths as in the owner's sheet (narrower where the owner's were wide by accident)
  const widths = [8, 14, 11, 14, 9, 9, 9, 13, 11, 16];
  widths.forEach((width, index) => { sheet.getColumn(index + 1).width = width; });
  for (let c = firstDivision; c < firstItem; c++) sheet.getColumn(c).width = 22;
  for (let c = firstItem; c <= lastItem; c++) sheet.getColumn(c).width = 18;
  if (input.items.length) sheet.getColumn(villaColumn).width = 16;
  for (const r of [3, 4, 5]) sheet.getRow(r).height = r === 5 ? 60 : 36;

  // the summary sheet
  const s = book.addWorksheet(t.summary, { views: [{ rightToLeft: rtl }] });
  const factorsText = (Object.keys(input.factors) as PmcUnitActivityStatus[]).map(status => `${t.statuses[status]} = ${Math.round(input.factors[status] * 100)}%`).join("، ");
  const lines: Array<[string, string | number | Date, string?]> = [
    [t.project, input.projectName], [t.asOf, new Date(`${input.asOf}T00:00:00.000Z`), "yyyy-mm-dd"], [t.units, summary.units], [t.items, summary.items], [t.progress, summary.progress, PERCENT2], [t.rule, input.source === "nahedh" ? t.nahedhRule(input.asOf) : t.ruleText(factorsText)],
  ];
  lines.forEach(([label, value, format], index) => { const row = s.getRow(index + 1); row.getCell(1).value = label; row.getCell(1).font = { bold: true }; row.getCell(2).value = value; if (format) row.getCell(2).numFmt = format; });
  let at = lines.length + 2;
  const table = (headers: string[], rows: Array<Array<string | number | null>>, formats: Array<string | undefined>) => {
    headers.forEach((label, index) => { const cell = s.getCell(at, index + 1); cell.value = label; cell.font = { bold: true }; cell.fill = HEADER_FILL; cell.border = BORDER; });
    at += 1;
    for (const values of rows) { values.forEach((value, index) => { const cell = s.getCell(at, index + 1); cell.value = value ?? ""; cell.border = BORDER; if (formats[index] && typeof value === "number") cell.numFmt = formats[index]!; }); at += 1; }
    at += 1;
  };
  table([t.division, t.divisionWeight, t.divisionShare, t.divisionCompletion], summary.divisions.map(d => [d.name, d.weight, d.share, d.completion]), [undefined, PERCENT2, PERCENT2, PERCENT2]);
  table([t.zone, t.units, t.average], summary.zones.map(z => [asNumberWhenNumeric(z.zone), z.units, z.progress]), [undefined, undefined, PERCENT2]);
  table([t.zone, t.block, t.units, t.average], summary.blocks.map(b => [asNumberWhenNumeric(b.zone), asNumberWhenNumeric(b.block), b.units, b.progress]), [undefined, undefined, undefined, PERCENT2]);
  s.getColumn(1).width = 34; s.getColumn(2).width = 22; s.getColumn(3).width = 22; s.getColumn(4).width = 22;
  s.getCell(lines.length, 2).alignment = { wrapText: true, vertical: "top" };
  options.extend?.(book);

  const bytes = new Uint8Array(await book.xlsx.writeBuffer());
  return { bytes, summary };
}

/** «3» is written as the number 3, as the owner's file has it; «Z1» stays text. */
function asNumberWhenNumeric(value: string): string | number {
  return /^\d{1,9}$/.test(value) ? Number(value) : value;
}

// ------------------------------------------------------------------ the day and the month

const RIYADH_OFFSET_MS = 3 * 3_600_000;
/** The calendar day in Riyadh (UTC+3, no daylight saving) of a moment, «YYYY-MM-DD». */
export const riyadhDate = (at: Date) => new Date(at.getTime() + RIYADH_OFFSET_MS).toISOString().slice(0, 10);
/** The first moment after the day `asOf` ends in Riyadh: everything recorded before it counts on that day. */
export const endOfRiyadhDay = (asOf: string) => new Date(Date.parse(`${asOf}T00:00:00.000Z`) + 86_400_000 - RIYADH_OFFSET_MS);
/** The last day of a month «YYYY-MM». */
export function lastDayOfMonth(month: string): string {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m, 0)).toISOString().slice(0, 10);
}
export const isMonth = (value: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
export const isDay = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) && new Date(`${value}T00:00:00.000Z`).toISOString().slice(0, 10) === value;
/**
 * The month whose report is due at `now`: the latest month whose last day has ENDED in Riyadh. At 23:59 on the 30th of November (Riyadh) that is still
 * October; at 00:00 on the 1st of December it is November. The daily cron asks every day, so a missed run is made up the next day (and a month already
 * stored is skipped).
 */
export function monthDue(now: Date): string {
  const today = riyadhDate(now);
  const [year, month] = today.split("-").map(Number);
  const previous = new Date(Date.UTC(year, month - 2, 1));
  return previous.toISOString().slice(0, 7);
}

// ------------------------------------------------------------------ the status of a cell on a day

export type CellOnDay = { status: PmcUnitActivityStatus; lastChangedAt: Date; /** the last change recorded before the cut, if any */ before: PmcUnitActivityStatus | null; /** the first change recorded after it: its «from» */ firstAfterFrom: PmcUnitActivityStatus | null | undefined };
/**
 * A cell's status at the cut (the end of the report day): the status of its last recorded change before the cut; with none before it, the status the first
 * later change started from (NOT_STARTED when it started from nothing); with no recorded change at all, the cell's status if it was set before the cut
 * (an import without history), otherwise NOT_STARTED.
 */
export function statusOnDay(cell: CellOnDay, cut: Date): PmcUnitActivityStatus {
  if (cell.before) return cell.before;
  if (cell.firstAfterFrom !== undefined) return cell.firstAfterFrom ?? "NOT_STARTED";
  return cell.lastChangedAt.getTime() < cut.getTime() ? cell.status : "NOT_STARTED";
}
