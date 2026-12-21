// A SYNTHETIC «ناهض» consultant export in the two layouts the owner's files have (structure only — no value, name, code or figure from any real project):
//   current: row 1 «Project Name / Customer Name / Contractor Name» labels, row 2 their values (the project followed by its figure «(nn.nn %)»); row 3 the identity
//            headers (Zone, Zone Ratio, Block, Block Ratio, Cluster, Unit, Ratio, Villa Type) then «DIVISION nn : NAME(weight)» merged over its items; row 4 the
//            sub-groups «Name(weight)»; row 5 the English item names; row 6 the scope; row 7 «WIR.a.b.n (achieved)» WITHOUT a «%»; then one row per unit («Ok» or
//            «-»); after them «Total Units» under Cluster with the unit count under Unit, the division weights, and the weights / share / achieved rows.
//   older:   the same from row 1 (the date only in the sheet's name), Excel-table placeholders «ColumnNN» in the empty header cells, and a row of second names
//            between the scope and the WIR (so the WIR is row 6 and the units start at row 7).
import ExcelJS from "exceljs";

export type NahedhFixtureColumn = { wir: string; name: string; altName?: string; division: string; subgroup: string; scope?: string; /** a fraction of one villa */ weight: number };
export type NahedhFixtureUnit = { zone: string; block: string; unit: string };
export type NahedhFixtureOptions = {
  layout?: "current" | "older";
  columns: NahedhFixtureColumn[];
  units: NahedhFixtureUnit[];
  /** per unit, per column: true = «Ok»; or a string written as it is («-», «", «N/A»…) */
  cells: Array<Array<boolean | string>>;
  /** the sheet's name (the export names it after its time) */
  sheetName?: string;
  project?: string;
};

const pct = (fraction: number, sign = "") => `${(fraction * 100).toFixed(2)}${sign}`;

export async function buildNahedhExport(options: NahedhFixtureOptions): Promise<Uint8Array> {
  const older = options.layout === "older";
  const book = new ExcelJS.Workbook();
  const ws = book.addWorksheet(options.sheetName ?? (older ? "2026-06-24 12-49-11pm" : "2026-12-21 02-14-46pm"));
  const top = older ? 1 : 3; const FIRST = 9; const n = options.columns.length;
  const ok = (value: boolean | string) => value === true || (typeof value === "string" && value.trim().toLowerCase() === "ok");
  const share = options.columns.map((_column, c) => options.units.filter((_unit, u) => ok(options.cells[u][c])).length / Math.max(1, options.units.length));
  const ratioOf = (u: number) => options.columns.reduce((sum, column, c) => sum + (ok(options.cells[u][c]) ? column.weight : 0), 0);
  if (!older) {
    ws.getCell(1, 1).value = "Project Name"; ws.getCell(1, 12).value = "Customer Name"; ws.getCell(1, 23).value = "Contractor Name";
    const project = options.units.reduce((sum, _unit, u) => sum + ratioOf(u), 0) / Math.max(1, options.units.length);
    ws.getCell(2, 1).value = `${options.project ?? "Synthetic consultant project"} (${pct(project)} %)`; ws.getCell(2, 12).value = "Example Client Co."; ws.getCell(2, 23).value = "Example Contractor Co.";
  }
  ["Zone", "Zone Ratio", "Block", "Block Ratio", "Cluster", "Unit", "Ratio", "Villa Type"].forEach((label, i) => { ws.getCell(top, i + 1).value = label; });
  const groups = (row: number, key: "division" | "subgroup") => {
    let start = 0;
    while (start < n) {
      let end = start; while (end + 1 < n && options.columns[end + 1][key] === options.columns[start][key]) end += 1;
      const achieved = options.columns.slice(start, end + 1).reduce((sum, column, k) => sum + column.weight * share[start + k], 0);
      ws.getCell(row, FIRST + start).value = `${options.columns[start][key]}(${pct(achieved)})`;
      for (let c = start + 1; c <= end; c++) if (older && row === top) ws.getCell(row, FIRST + c).value = `Column${FIRST + c}`; // an Excel table's placeholder headers
      start = end + 1;
    }
  };
  groups(top, "division"); groups(top + 1, "subgroup");
  options.columns.forEach((column, c) => {
    ws.getCell(top + 2, FIRST + c).value = column.name;
    ws.getCell(top + 3, FIRST + c).value = column.scope ?? "Whole Building";
    if (older) ws.getCell(top + 4, FIRST + c).value = column.altName ?? `اسم ${c + 1}`;
    ws.getCell(older ? top + 5 : top + 4, FIRST + c).value = `${column.wir} (${pct(column.weight * share[c])})`;
  });
  const first = older ? top + 6 : top + 5;
  options.units.forEach((unit, u) => {
    const r = first + u;
    ws.getCell(r, 1).value = /^\d+$/.test(unit.zone) ? Number(unit.zone) : unit.zone; ws.getCell(r, 3).value = /^\d+$/.test(unit.block) ? Number(unit.block) : unit.block;
    ws.getCell(r, 5).value = "-"; ws.getCell(r, 6).value = /^\d+$/.test(unit.unit) ? Number(unit.unit) : unit.unit; ws.getCell(r, 7).value = `${pct(ratioOf(u))}%`; ws.getCell(r, 8).value = "-";
    options.cells[u].forEach((value, c) => { ws.getCell(r, FIRST + c).value = value === true ? "Ok" : value === false ? "-" : value; });
  });
  // the summary rows: the label under Cluster and the unit count under Unit (never a unit), then the weights rows without a label
  const s = first + options.units.length;
  ws.getCell(s, 5).value = "Total Units"; ws.getCell(s, 6).value = options.units.length; ws.getCell(s, 8).value = "Total Number Of Transactions";
  options.columns.forEach((_column, c) => { ws.getCell(s, FIRST + c).value = options.units.filter((_unit, u) => ok(options.cells[u][c])).length; });
  options.columns.forEach((column, c) => {
    ws.getCell(s + 4, FIRST + c).value = `${pct(column.weight)}%`;
    ws.getCell(s + 5, FIRST + c).value = `${pct(share[c])}%`;
    ws.getCell(s + 6, FIRST + c).value = `${pct(column.weight * share[c])}%`;
  });
  return new Uint8Array(await book.xlsx.writeBuffer());
}
