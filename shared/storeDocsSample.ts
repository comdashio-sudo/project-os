// The worked sample of «documents to Excel» (owner, 2026-12-25: «جهّز لكل خدمة ومنتج نموذجاً حقيقياً»). A real run on 2026-12-25: eleven scanned delivery notes of a
// made-up café, 100 rows, read without seeing the answers, then compared with them: 900 cells, none wrong. The buyer's own file and the scans are in
// client/public/store/samples (documents-to-excel.xlsx, documents-scans.pdf); here are the pages the store shows, with the place of each row on its scan.

/** Item, unit, quantity, price, line total; null where the note does not say or cannot be read. */
export type NoteRow = readonly [item: string, unit: string, quantity: number | null, price: number | null, total: number];
type Point = readonly [number, number];
export type SamplePage = { page: number; note: number; printed: number; rows: readonly NoteRow[]; corners?: readonly [Point, Point, Point, Point]; copyOf?: number };
export const DOCS_SAMPLE = { pages: 11, rows: 100, cells: 900, questions: 5, notes: 10, scan: { width: 1240, height: 1370 } } as const;
export const SAMPLE_PAGES: readonly SamplePage[] = [
  { page: 11, note: 4104, printed: 8921.0, corners: [[104, 308], [1163, 332], [1146, 1113], [86, 1088]], rows: [
      ["مناديل", "كرتون", 18, 43.0, 774.0],
      ["شراب فانيلا", "زجاجة", 36, 44.75, 1611.0],
      ["شاي أحمر", "علبة", 23, 16.0, 384.0],
      ["مبيض قهوة", "علبة", 33, 32.75, 982.5],
      ["بن كولومبي محمص", "كجم", 28, null, 2436.0],
      ["شراب كراميل", "زجاجة", 30, 36.25, 1087.5],
      ["أغطية أكواب", "كرتون", 10, 61.5, 615.0],
      ["أكياس ورقية", "حزمة", 34, 18.5, 629.0],
      ["كرواسون مجمد", "كرتون", 4, 100.5, 402.0],
  ] },
  { page: 1, note: 4031, printed: 9476.0, corners: [[80, 331], [1140, 310], [1157, 1168], [97, 1189]], rows: [
      ["أغطية أكواب", "كرتون", 2, 69.5, 139.0],
      ["مبيض قهوة", "علبة", null, 26.75, 401.25],
      ["أكواب ورقية 12 أونص", "كرتون", 18, 100.25, 1804.5],
      ["كرواسون مجمد", "كرتون", 23, 80.5, 1851.5],
      ["شراب كراميل", "زجاجة", 3, 40.25, 120.75],
      ["مناديل", "كرتون", 17, 46.25, 786.25],
      ["أكياس ورقية", "حزمة", 25, 21.75, 543.75],
      ["ماء 330 مل", "شد", 18, 17.25, 310.5],
      ["حليب طازج كامل الدسم", "كرتون", 12, 63.0, 756.0],
      ["أكواب ورقية 8 أونص", "كرتون", 26, 106.25, 2762.5],
  ] },
  { page: 8, note: 4046, printed: 8657.5, copyOf: 3, rows: [] },
];

export type RowFlag = { kind: "price" | "quantity" | "total"; works: number };
/** What the file marks on a row: a missing price or quantity, with what the other two figures give, or a line total that is not quantity × price. */
export function rowFlag([, , quantity, price, total]: NoteRow): RowFlag | null {
  if (price === null) return { kind: "price", works: total / (quantity as number) };
  if (quantity === null) return { kind: "quantity", works: total / price };
  const works = Math.round(quantity * price * 100) / 100;
  return works === total ? null : { kind: "total", works };
}
/** The four corners of a row on its scan (row 0 is the first under the heading), read between the corners of the whole table, so a tilted scan is followed. */
export function rowBox(page: SamplePage, row: number): readonly Point[] {
  if (!page.corners) return [];
  const [tl, tr, br, bl] = page.corners, lines = page.rows.length + 1;
  const at = (a: Point, b: Point, k: number): Point => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const top = (row + 1) / lines, foot = (row + 2) / lines;
  return [at(tl, bl, top), at(tr, br, top), at(tr, br, foot), at(tl, bl, foot)];
}
