// «مطابقة السندات», the third sheet of the documents-to-Excel sample file (client/public/store/samples/documents-to-excel.xlsx), as the store shows it: for each of the
// ten delivery notes of the made-up café, the rows we copied, their sum, the total printed under the note, and the gap. The page 8 copy of note 4046 was not entered.
// shared/storeDocsMatch.test.ts reads the file itself and fails if a figure here moves away from it.

export type NoteMatch = { note: number; rows: number; copied: number; printed: number; questions: number };
export const DOCS_MATCH: readonly NoteMatch[] = [
  { note: 4031, rows: 10, copied: 9476, printed: 9476, questions: 1 },
  { note: 4039, rows: 9, copied: 13544.25, printed: 13544.25, questions: 0 },
  { note: 4046, rows: 11, copied: 8657.5, printed: 8657.5, questions: 1 },
  { note: 4050, rows: 12, copied: 10325.5, printed: 10325.5, questions: 0 },
  { note: 4061, rows: 9, copied: 14030.75, printed: 14030.75, questions: 0 },
  { note: 4077, rows: 8, copied: 7557.25, printed: 7557.25, questions: 0 },
  { note: 4081, rows: 12, copied: 14297.25, printed: 14297.25, questions: 0 },
  { note: 4082, rows: 11, copied: 12546.25, printed: 12546.25, questions: 0 },
  { note: 4087, rows: 9, copied: 7120.75, printed: 7120.75, questions: 0 },
  { note: 4104, rows: 9, copied: 8921, printed: 8921, questions: 3 },
];
/** The note whose second copy (page 8) was set aside and asked about, not entered twice. */
export const DOCS_MATCH_COPY = { note: 4046, page: 8 } as const;
export const docsMatchTotals = () => DOCS_MATCH.reduce((sum, item) => ({ rows: sum.rows + item.rows, copied: sum.copied + item.copied, printed: sum.printed + item.printed, questions: sum.questions + item.questions }), { rows: 0, copied: 0, printed: 0, questions: 0 });
