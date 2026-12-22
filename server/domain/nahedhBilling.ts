// Owner's order 2026-12-22 («ربط بين البنود وبين جدول الاوزان كنت اعملها يدوياً خارجاً يجب ان يخرج من المنصة»): what the consultant's approvals are worth.
// The rule is the owner's own sheet's:   value of an item = contract value × the item's weight;   earned = that × (villas approved ÷ villas);   the same as contract value ×
// the project's progress in Nahedh. What his sheet did by hand and this does from two stored Nahedh reports: the period's value = earned to date − earned at the earlier report,
// item by item and villa by villa, with every cell approved (or withdrawn) in between listed as the claim's backup.
// Items are linked by the exact WIR, never by its text with the achieved figure in brackets: that figure changes with every approval, and a link written with it breaks silently.
// NOT here, and said on the sheet: VAT, retention, advance-payment recovery, deductions. They are the contract's, not the progress's.
// Pure: nothing here reads a database.
import ExcelJS from "exceljs";
import { columnLetter, type WeightsReportInput } from "./weightsReport";

type Report = Pick<WeightsReportInput, "items" | "divisions" | "units">;
export type BillingItem = { wir: string | null; name: string; division: string; weight: number; approved: number; before: number | null; /** cells approved since the earlier report, and cells it had approved that are not any more */ added: number; withdrawn: number };
export type BillingUnit = { zone: string; block: string; unit: string; share: number; before: number | null };
export type BillingMove = { zone: string; block: string; unit: string; item: number; kind: "added" | "withdrawn" };
export type Billing = {
  units: number; items: BillingItem[]; villas: BillingUnit[]; moves: BillingMove[];
  /** fractions of the contract value */
  toDate: number; before: number | null;
  divisions: Array<{ name: string; weight: number; toDate: number; before: number | null }>;
  /** the earlier report's villas or items that this one does not have (their earlier approvals cannot be placed): counted, never dropped in silence */
  missing: { units: number; items: string[] };
};
const round = (value: number, places = 14) => Math.round(value * 10 ** places) / 10 ** places;
const digits = (value: string | number | null) => { const match = String(value ?? "").match(/\d+/g); return match ? String(Number(match[match.length - 1])) : String(value ?? "").toLowerCase(); };
const unitKey = (unit: Report["units"][number]) => `${digits(unit.zone)}|${digits(unit.block)}|${digits(unit.villaLabel ?? unit.number)}`;

/** Both reports are built by buildNahedhReport (cells 1 = approved). The earlier one is valued with THIS report's weights, so a weight changed in between is not billed as work. */
export function buildBilling(now: Report, earlier: Report | null): Billing {
  const n = now.units.length; const itemOf = earlier ? new Map(earlier.items.map((item, i) => [item.code, i])) : null; const unitOf = earlier ? new Map(earlier.units.map((unit, u) => [unitKey(unit), u])) : null;
  const items: BillingItem[] = now.items.map(item => ({ wir: item.wir, name: item.name, division: item.divisionName, weight: item.weight, approved: 0, before: earlier ? 0 : null, added: 0, withdrawn: 0 }));
  const moves: BillingMove[] = [];
  const villas = now.units.map(unit => {
    let share = 0; let before = 0; const old = unitOf?.get(unitKey(unit)); const label = unit.villaLabel ?? String(unit.number);
    now.items.forEach((item, i) => {
      const approved = unit.values[i] === 1; const j = itemOf?.get(item.code); const was = earlier !== null && old !== undefined && j !== undefined && earlier.units[old].values[j] === 1;
      if (approved) { items[i].approved += 1; share += item.weight; }
      if (was) { items[i].before! += 1; before += item.weight; }
      if (earlier && approved !== was) { items[i][approved ? "added" : "withdrawn"] += 1; moves.push({ zone: unit.zone, block: unit.block, unit: label, item: i, kind: approved ? "added" : "withdrawn" }); }
    });
    return { zone: unit.zone, block: unit.block, unit: label, share: round(share), before: earlier ? round(before) : null };
  });
  const sum = (list: BillingItem[], pick: (item: BillingItem) => number) => (n ? round(list.reduce((total, item) => total + item.weight * pick(item), 0) / n) : 0);
  const codes = new Set(now.items.map(item => item.code)); const keys = new Set(now.units.map(unitKey));
  return {
    units: n, items, villas, moves, toDate: sum(items, item => item.approved), before: earlier ? sum(items, item => item.before!) : null,
    divisions: now.divisions.map(name => { const list = items.filter(item => item.division === name); return { name, weight: round(list.reduce((total, item) => total + item.weight, 0)), toDate: sum(list, item => item.approved), before: earlier ? sum(list, item => item.before!) : null }; }),
    missing: { units: earlier ? earlier.units.filter(unit => !keys.has(unitKey(unit))).length : 0, items: earlier ? earlier.items.filter((item, i) => !codes.has(item.code) && earlier.units.some(unit => unit.values[i] === 1)).map(item => `${item.wir ?? ""} ${item.name}`.trim()) : [] },
  };
}

export type BillingSheetInput = { projectName: string; contractValue: number; currency: string; asOf: string; previousAsOf: string | null; /** the amount billed before, as the person knows it; else the earlier report's value */ billedBefore: number | null; language: "ar" | "en" | "ur" };
const TEXT = {
  ar: { summary: "ملخص الفوترة", items: "فوترة البنود", villas: "فوترة الفلل", moves: "اعتمادات الفترة", title: "قيمة الأعمال المعتمدة من الاستشاري (ناهض)", project: "المشروع", asOf: "حتى تاريخ", previous: "التقرير السابق", none: "لا يوجد", contract: "قيمة العقد", progress: "نسبة الإنجاز المعتمدة", toDate: "قيمة الأعمال حتى تاريخه", before: "المفوتر سابقًا", current: "قيمة الفترة الحالية", beforeSource: { typed: "مُدخل يدويًا", report: "محسوب من التقرير السابق" },
    rule: "القاعدة", ruleText: "قيمة البند = قيمة العقد × وزن البند. المستحق = قيمة البند × (الفلل المعتمدة ÷ عدد الفلل). الاعتماد «Ok» في ناهض. غيّر خلية قيمة العقد وتتحدث كل المبالغ.", excluded: "غير مشمول", excludedText: "ضريبة القيمة المضافة، والمحتجزات، واسترداد الدفعة المقدمة، والحسميات.",
    division: "القسم", weight: "الوزن", value: "القيمة", total: "الإجمالي", itemHeaders: ["م", "القسم", "WIR", "البند", "وزن البند", "قيمة البند", "عدد الفلل", "فلل معتمدة", "نسبة الاعتماد", "القيمة حتى تاريخه", "معتمد سابقًا", "القيمة السابقة", "صافي الفترة (فلل)", "قيمة الفترة"],
    villaHeaders: ["ZONE", "BLOCK", "الفيلا", "نسبة الإنجاز", "القيمة حتى تاريخه", "النسبة السابقة", "القيمة السابقة", "قيمة الفترة"], moveHeaders: ["ZONE", "BLOCK", "الفيلا", "WIR", "البند", "القيمة", "الحالة"], added: "اعتُمد في الفترة", withdrawn: "سُحب اعتماده", file: "فوترة ناهض" },
  en: { summary: "Billing summary", items: "Billing by item", villas: "Billing by villa", moves: "Period approvals", title: "Value of the work approved by the consultant (Nahedh)", project: "Project", asOf: "As of", previous: "Earlier report", none: "None", contract: "Contract value", progress: "Approved progress", toDate: "Value of work to date", before: "Billed before", current: "Value of this period", beforeSource: { typed: "typed in", report: "from the earlier report" },
    rule: "Rule", ruleText: "Item value = contract value × item weight. Earned = item value × (villas approved ÷ villas). Approved = «Ok» in Nahedh. Change the contract value cell and every amount follows.", excluded: "Not included", excludedText: "VAT, retention, advance-payment recovery and deductions.",
    division: "Division", weight: "Weight", value: "Value", total: "Total", itemHeaders: ["No.", "Division", "WIR", "Item", "Item weight", "Item value", "Villas", "Villas approved", "Approved", "Value to date", "Approved before", "Value before", "Net in the period (villas)", "Period value"],
    villaHeaders: ["ZONE", "BLOCK", "Villa", "Progress", "Value to date", "Progress before", "Value before", "Period value"], moveHeaders: ["ZONE", "BLOCK", "Villa", "WIR", "Item", "Value", "Status"], added: "Approved in the period", withdrawn: "Approval withdrawn", file: "Nahedh billing" },
} as const;
export const billingFileName = (project: string, asOf: string, language: "ar" | "en" | "ur") => `${(language === "en" ? TEXT.en : TEXT.ar).file} ${project.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "-").trim().slice(0, 120)} ${asOf}.xlsx`;

/** The claim's workbook: every amount is a live formula over one contract-value cell. */
export async function buildBillingWorkbook(billing: Billing, input: BillingSheetInput): Promise<Uint8Array> {
  const t = input.language === "en" ? TEXT.en : TEXT.ar; const rtl = input.language !== "en"; const C = input.contractValue; const n = billing.units || 1;
  const MONEY = "#,##0.00;[Red]-#,##0.00;-"; const PERCENT = "0.00%"; const FILL = { type: "pattern" as const, pattern: "solid" as const, fgColor: { argb: "FFE7EEF7" } };
  const book = new ExcelJS.Workbook(); book.creator = "Dashio"; book.calcProperties = { fullCalcOnLoad: true };
  const s = book.addWorksheet(t.summary, { views: [{ rightToLeft: rtl }] });
  const table = (name: string, headers: readonly string[], widths: number[]) => { const ws = book.addWorksheet(name, { views: [{ state: "frozen", ySplit: 1, rightToLeft: rtl }] }); headers.forEach((label, i) => { const cell = ws.getCell(1, i + 1); cell.value = label; cell.font = { bold: true }; cell.fill = FILL; cell.alignment = { wrapText: true, vertical: "middle", horizontal: "center" }; ws.getColumn(i + 1).width = widths[i]; }); ws.getRow(1).height = 34; return ws; };
  const items = table(t.items, t.itemHeaders, [6, 30, 17, 48, 10, 17, 9, 10, 10, 18, 10, 18, 12, 18]);
  const contract = `'${t.summary}'!$B$5`; const last = billing.items.length + 1; const put = (ws: ExcelJS.Worksheet, r: number, c: number, value: ExcelJS.CellValue, format?: string) => { const cell = ws.getCell(r, c); cell.value = value; if (format) cell.numFmt = format; return cell; };
  const has = billing.before !== null;
  billing.items.forEach((item, i) => {
    const r = i + 2; const value = C * item.weight;
    put(items, r, 1, i + 1); put(items, r, 2, item.division); put(items, r, 3, item.wir ?? ""); put(items, r, 4, item.name); put(items, r, 5, item.weight, PERCENT);
    put(items, r, 6, { formula: `${contract}*E${r}`, result: value }, MONEY); put(items, r, 7, billing.units); put(items, r, 8, item.approved); put(items, r, 9, { formula: `IF(G${r}=0,0,H${r}/G${r})`, result: item.approved / n }, PERCENT);
    put(items, r, 10, { formula: `F${r}*I${r}`, result: value * item.approved / n }, MONEY);
    if (has) { put(items, r, 11, item.before!); put(items, r, 12, { formula: `IF(G${r}=0,0,F${r}*K${r}/G${r})`, result: value * item.before! / n }, MONEY); put(items, r, 13, { formula: `H${r}-K${r}`, result: item.approved - item.before! }); put(items, r, 14, { formula: `J${r}-L${r}`, result: value * (item.approved - item.before!) / n }, MONEY); }
  });
  const totalRow = last + 1; put(items, totalRow, 4, t.total);
  for (const c of has ? [5, 6, 10, 12, 14] : [5, 6, 10]) { const L = columnLetter(c); const result = c === 5 ? billing.divisions.reduce((sum, d) => sum + d.weight, 0) : C * (c === 6 ? billing.divisions.reduce((sum, d) => sum + d.weight, 0) : c === 10 ? billing.toDate : c === 12 ? billing.before! : billing.toDate - billing.before!); put(items, totalRow, c, { formula: `SUM(${L}2:${L}${last})`, result }, c === 5 ? PERCENT : MONEY); }
  items.getRow(totalRow).font = { bold: true };

  const sheetRef = `'${t.items}'!`;
  put(s, 1, 1, t.title).font = { bold: true, size: 14 };
  const lines: Array<[string, ExcelJS.CellValue, string?]> = [
    [t.project, input.projectName], [t.asOf, new Date(`${input.asOf}T00:00:00.000Z`), "yyyy-mm-dd"], [t.previous, input.previousAsOf ? new Date(`${input.previousAsOf}T00:00:00.000Z`) : t.none, "yyyy-mm-dd"],
    [`${t.contract} (${input.currency})`, C, MONEY], [t.toDate, { formula: `${sheetRef}J${totalRow}`, result: C * billing.toDate }, MONEY], [t.progress, { formula: "IF(B5=0,0,B6/B5)", result: billing.toDate }, PERCENT],
    [t.before, input.billedBefore !== null ? input.billedBefore : has ? { formula: `${sheetRef}L${totalRow}`, result: C * billing.before! } : 0, MONEY],
    [t.current, { formula: "B6-B8", result: C * billing.toDate - (input.billedBefore ?? (has ? C * billing.before! : 0)) }, MONEY], [t.rule, t.ruleText], [t.excluded, t.excludedText],
  ];
  // the rows, in order: 2 project, 3 date, 4 earlier report, 5 contract value, 6 to date, 7 progress, 8 billed before, 9 this period, 10 rule, 11 not included
  lines.forEach(([label, value, format], i) => { put(s, i + 2, 1, label).font = { bold: true }; const cell = put(s, i + 2, 2, value, format); cell.alignment = { wrapText: true, vertical: "top", horizontal: rtl ? "right" : "left" }; });
  s.getCell(5, 2).font = { color: { argb: "FF0000FF" }, bold: true }; s.getCell(5, 2).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFFFF00" } };
  if (input.billedBefore !== null || has) put(s, 8, 3, input.billedBefore !== null ? t.beforeSource.typed : t.beforeSource.report);
  s.getCell(9, 1).font = s.getCell(9, 2).font = { bold: true, size: 13 };
  const top = 13; [t.division, t.weight, t.value, t.toDate, ...(has ? [t.before, t.current] : [])].forEach((label, i) => { const cell = put(s, top, i + 1, label); cell.font = { bold: true }; cell.fill = FILL; cell.alignment = { wrapText: true, horizontal: "center" }; });
  billing.divisions.forEach((division, i) => {
    const r = top + 1 + i; const by = (column: string) => `SUMIF(${sheetRef}$B$2:$B$${last},$A${r},${sheetRef}$${column}$2:$${column}$${last})`;
    put(s, r, 1, division.name); put(s, r, 2, { formula: by("E"), result: division.weight }, PERCENT); put(s, r, 3, { formula: by("F"), result: C * division.weight }, MONEY); put(s, r, 4, { formula: by("J"), result: C * division.toDate }, MONEY);
    if (has) { put(s, r, 5, { formula: by("L"), result: C * division.before! }, MONEY); put(s, r, 6, { formula: `D${r}-E${r}`, result: C * (division.toDate - division.before!) }, MONEY); }
  });
  const end = top + billing.divisions.length; put(s, end + 1, 1, t.total);
  for (let c = 2; c <= (has ? 6 : 4); c++) { const L = columnLetter(c); const pick = [0, 0, 1, C, C * billing.toDate, C * (billing.before ?? 0), C * (billing.toDate - (billing.before ?? 0))][c]; put(s, end + 1, c, { formula: `SUM(${L}${top + 1}:${L}${end})`, result: pick }, c === 2 ? PERCENT : MONEY); }
  s.getRow(end + 1).font = { bold: true }; [44, 34, 22, 22, 22, 22].forEach((width, i) => { s.getColumn(i + 1).width = width; }); s.getRow(10).height = 64; s.getRow(11).height = 34;

  const num = (value: string) => (/^\d{1,9}$/.test(value) ? Number(value) : value);
  const villas = table(t.villas, t.villaHeaders, [8, 8, 10, 12, 18, 12, 18, 18]);
  billing.villas.forEach((villa, i) => {
    const r = i + 2; put(villas, r, 1, num(villa.zone)); put(villas, r, 2, num(villa.block)); put(villas, r, 3, num(villa.unit)); put(villas, r, 4, villa.share, PERCENT); put(villas, r, 5, { formula: `${contract}/${n}*D${r}`, result: C / n * villa.share }, MONEY);
    if (villa.before !== null) { put(villas, r, 6, villa.before, PERCENT); put(villas, r, 7, { formula: `${contract}/${n}*F${r}`, result: C / n * villa.before }, MONEY); put(villas, r, 8, { formula: `E${r}-G${r}`, result: C / n * (villa.share - villa.before) }, MONEY); }
  });
  if (has) {
    const moves = table(t.moves, t.moveHeaders, [8, 8, 10, 17, 48, 16, 22]);
    billing.moves.forEach((move, i) => { const r = i + 2; const item = billing.items[move.item]; const sign = move.kind === "added" ? "" : "-";
      [num(move.zone), num(move.block), num(move.unit), item.wir ?? "", item.name].forEach((value, c) => put(moves, r, c + 1, value)); put(moves, r, 6, { formula: `${sign}${sheetRef}$F$${move.item + 2}/${n}`, result: (sign ? -1 : 1) * C * item.weight / n }, MONEY); put(moves, r, 7, move.kind === "added" ? t.added : t.withdrawn); });
  }
  return new Uint8Array(await book.xlsx.writeBuffer());
}
