// The sort of the P6 activities grid (smartImport.p6Grid): the server orders the WHOLE read file (after the search) before it cuts a page, so a page is a page
// of the sorted list, never a sorted page. Only the columns below can be asked for (the router's enum refuses any other key); text compares with digits read as
// numbers («A-2» before «A-10»), dates as their ISO day, the percentage as a number; an empty value is last in both directions; equal values keep the file's
// row order (the row number is unique), so a page never shuffles between two requests.
export const P6_GRID_SORT_KEYS = ["row", "code", "name", "wbsCode", "plannedStart", "plannedFinish", "percentComplete", "status"] as const;
export type P6GridSortKey = (typeof P6_GRID_SORT_KEYS)[number];
export type P6GridSort = { key: P6GridSortKey; direction: "asc" | "desc" };
type GridRow = { row: number; code: string; name: string; wbsCode: string; plannedStart: string; plannedFinish: string; percentComplete: number; status: string };

const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });
const empty = (value: unknown) => value === null || value === undefined || value === "" || (typeof value === "number" && !Number.isFinite(value));

export function sortP6GridRows<Row extends GridRow>(rows: readonly Row[], sort: P6GridSort | undefined): Row[] {
  if (!sort) return [...rows];
  const sign = sort.direction === "desc" ? -1 : 1;
  return [...rows].sort((a, b) => {
    const x = a[sort.key]; const y = b[sort.key];
    if (empty(x) || empty(y)) return empty(x) && empty(y) ? a.row - b.row : empty(x) ? 1 : -1;
    const order = typeof x === "number" && typeof y === "number" ? x - y : collator.compare(String(x), String(y));
    return order !== 0 ? sign * order : a.row - b.row;
  });
}
