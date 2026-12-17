import React from "react";
import { ArrowDownUp, ArrowUp, ArrowDown } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useOptionalLanguage } from "@/contexts/optionalLanguage";
import { cn } from "@/lib/utils";
import { useDsText } from "./strings";

export type Column<Row> = { key: string; header: string; align?: "start" | "end"; numeric?: boolean; width?: string; render?: (row: Row) => React.ReactNode; sortValue?: (row: Row) => unknown };

type Direction = "ascending" | "descending";
export type TableSort = { key: string; direction: Direction };
function valueOf(value: unknown): string | number | null {
  if (value instanceof Date) value = value.getTime();
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  return typeof value === "string" && value.trim() ? value.trim() : null;
}
export function orderRows<Row>(rows: readonly Row[], read: (row: Row) => unknown, direction: Direction, language: string): Row[] {
  const collator = new Intl.Collator(language, { numeric: true, sensitivity: "base" });
  return rows.map(row => ({ row, value: valueOf(read(row)) })).sort((a, b) => {
    if (a.value === null) return b.value === null ? 0 : 1;
    if (b.value === null) return -1;
    const result = typeof a.value === "number" && typeof b.value === "number" ? a.value - b.value : collator.compare(String(a.value), String(b.value));
    return direction === "ascending" ? result : -result;
  }).map(item => item.row);
}
export function nextSort(sort: TableSort | null, key: string): TableSort {
  return { key, direction: sort?.key === key && sort.direction === "ascending" ? "descending" : "ascending" };
}
export function SortHeader({ label, direction, onSort }: { label: React.ReactNode; direction?: Direction; onSort: () => void }) {
  const Icon = direction === "ascending" ? ArrowUp : direction === "descending" ? ArrowDown : ArrowDownUp;
  return <button type="button" onClick={onSort} className={cn("inline-flex min-h-11 items-center gap-2 rounded px-1 hover:text-primary focus-visible:ring-2 focus-visible:ring-primary", direction && "text-primary")}>
    {label}<Icon aria-hidden="true" className="h-4 w-4 shrink-0" />
  </button>;
}
export function sortTableData<Row extends Record<string, unknown>>(rows: Row[], columns: Column<Row>[], sort: TableSort | null, language: string) {
  const column = columns.find(item => item.key === sort?.key);
  return sort && column ? orderRows(rows, column.sortValue ?? (row => row[column.key]), sort.direction, language) : rows;
}

/** A table that scrolls sideways inside its own box on a phone (the page never scrolls sideways), keeps its header in view, and sets numbers in tabular figures aligned to the end.
 *  Q-19 (D) readability: the box scrolls on BOTH axes up to 75% of the window, because a box with `overflow-x: auto` is the scroll container
 *  its sticky header sticks to — with the box growing to the table's full height, the header scrolled away with the page on a 200-row report.
 *  Headers are 13px (were 12px) and never wrap mid-label; cells are 14px. */
export function DataTable<Row extends Record<string, unknown>>({ columns, rows, caption, rowKey, empty, sort: controlledSort, onSortChange }: { columns: Column<Row>[]; rows: Row[]; caption: string; rowKey: (row: Row) => string; empty?: React.ReactNode; sort?: TableSort | null; onSortChange?: (sort: TableSort) => void }) {
  const text = useDsText();
  const { language } = useLanguage();
  const [localSort, setLocalSort] = React.useState<TableSort | null>(null);
  const sort = controlledSort === undefined ? localSort : controlledSort;
  const ordered = sortTableData(rows, columns, sort, language);
  return (
    <div className="max-h-[75vh] overflow-auto rounded-[var(--radius)] border border-border bg-card" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full min-w-[34rem] border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead className="sticky top-0 z-10 bg-muted text-muted-foreground">
          <tr>{columns.map(column => {
            const canSort = Boolean(column.header) && (Boolean(column.sortValue) || rows.some(row => valueOf(row[column.key]) !== null));
            const direction = canSort && sort?.key === column.key ? sort?.direction : undefined;
            return <th key={column.key} scope="col" aria-sort={direction} style={column.width ? { width: column.width } : undefined}
              className={cn("whitespace-nowrap px-4 py-1 text-[13px] font-semibold", column.align === "end" || column.numeric ? "text-end" : "text-start")}>
              {canSort ? <SortHeader label={column.header} direction={direction} onSort={() => (onSortChange ?? setLocalSort)(nextSort(sort, column.key))} /> : column.header}
            </th>;
          })}</tr>
        </thead>
        <tbody>
          {rows.length === 0 ? <tr><td colSpan={columns.length} className="px-4 py-8 text-center text-muted-foreground">{empty ?? text.rowsEmpty}</td></tr> : ordered.map(row => (
            <tr key={rowKey(row)} className="border-t border-border hover:bg-muted/50">
              {columns.map(column => <td key={column.key} className={cn("px-4 py-3 align-middle", column.numeric && "tabular-nums", column.align === "end" || column.numeric ? "text-end" : "text-start")}>{column.render ? column.render(row) : String(row[column.key] ?? "")}</td>)}
            </tr>))}
        </tbody>
      </table>
    </div>
  );
}

/** Sorting for a hand-built table (one that is not a DataTable): the same header button, the same order rules (numbers as numbers, dates as dates,
 *  names by the language's collation with digits read as numbers, empty values last in both directions) and the same aria-sort on the header.
 *  `rows` comes back in the shown order — pass it to the Excel export too, so the file keeps the order on screen. Totals rows stay outside `rows`. */
export function useTableSort<Row>(rows: readonly Row[], readers: Record<string, (row: Row) => unknown>, initial: TableSort | null = null) {
  // read without requiring LanguageProvider (a component drawn stand-alone still sorts; names then collate as Arabic, digits as numbers)
  const language = useOptionalLanguage() ?? "ar";
  const [sort, setSort] = React.useState<TableSort | null>(initial);
  const read = sort ? readers[sort.key] : undefined;
  const sorted = React.useMemo(() => (sort && read ? orderRows(rows, read, sort.direction, language) : [...rows]), [rows, sort, read, language]);
  const direction = (key: string) => (sort?.key === key ? sort.direction : undefined);
  return {
    rows: sorted,
    sort,
    setSort,
    /** aria-sort for the <th> of that column */
    ariaSort: direction,
    /** the header button: press once ascending, again descending */
    header: (key: string, label: React.ReactNode) => <SortHeader label={label} direction={direction(key)} onSort={() => setSort(current => nextSort(current, key))} />,
  };
}

/** The same sorting as useTableSort for a table drawn after an early return (where a hook cannot be called): the table is the child function. */
export function TableSortScope<Row>({ rows, readers, children }: { rows: readonly Row[]; readers: Record<string, (row: Row) => unknown>; children: (sort: ReturnType<typeof useTableSort<Row>>) => React.ReactNode }) {
  const sort = useTableSort(rows, readers);
  return <>{children(sort)}</>;
}
