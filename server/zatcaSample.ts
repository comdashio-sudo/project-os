/**
 * The try-out month of Zero Data Entry's e-invoice engine (coordinator 2026-12-24): a made-up month of 50 files (server/fixtures/zatca/sample-month.json,
 * from scripts/zatca-sample.ts) run through the engine as it is, on each open. The screen is closed to a buyer's own files until quality passes it.
 */
import { checkMonth, monthView, type MonthView } from "./zatcaMonth";

let cached: Promise<MonthView> | null = null;
export function sampleMonth(): Promise<MonthView> {
  cached ??= (async () => {
    const sample = (await import("./fixtures/zatca/sample-month.json")).default as Array<{ name: string; base64: string }>;
    const { report, workbook } = await checkMonth(sample.map(f => ({ name: f.name, bytes: Buffer.from(f.base64, "base64") })));
    return monthView(report, workbook, "zero-data-entry-sample-month.xlsx");
  })().catch(error => { cached = null; throw error; });
  return cached;
}
