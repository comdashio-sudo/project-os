import { describe, expect, it } from "vitest";
import { readLedgerTable } from "./ledgerImports";

// Q-66 (adviser's I68: the review grid in every import screen): what a ledger file's grid reads — the rows as written with the file's other columns beside
// them, on a column problem too — and that the analysis still reads nothing from a file refused for its columns. Synthetic data only.
const csv = (lines: string[]) => Buffer.from(lines.join("\n"), "utf8");

describe("Q-66: a ledger file's rows for the review grid", () => {
  it("POSITIVE: with withPreview, every row keyed by field, and the columns no field reads beside it (an empty cell is not a value)", async () => {
    const table = await readLedgerTable("costs", "csv", csv(["Cost Date,Amount,WBS Code,Category,Notes", "2026-11-01,100,W1,material,check", "2026-11-02,250,W2,labor,"]), { __others__: "ignore" }, { withPreview: true });
    expect(table.errors).toEqual([]);
    expect(table.rows.map(row => row.rowNumber)).toEqual([2, 3]);
    expect(table.rows[0].cells).toMatchObject({ amount: "100", wbsCode: "W1" });
    expect(table.rows[0].unused).toEqual({ Notes: "check" });
    expect(table.rows[1].unused).toBeUndefined();
  });

  it("POSITIVE: a file refused for its columns still gives its rows to the grid — the missing field empty, the unknown column beside it", async () => {
    const table = await readLedgerTable("costs", "csv", csv(["Cost Date,Paid,WBS Code,Category", "2026-11-01,100,W1,material"]), undefined, { withPreview: true });
    expect(table.errors.map(error => error.code)).toEqual(expect.arrayContaining(["IMPORT_REQUIRED_COLUMN_MISSING"]));
    expect(table.rows).toHaveLength(1);
    expect(table.rows[0].cells.amount).toBeUndefined();
    expect(table.rows[0].unused).toEqual({ Paid: "100" });
  });

  it("NEGATIVE: without withPreview (the analysis and the write) a refused file has no rows, and a read file's rows carry no other columns", async () => {
    const refused = await readLedgerTable("costs", "csv", csv(["Cost Date,Paid,WBS Code,Category", "2026-11-01,100,W1,material"]));
    expect(refused.rows).toEqual([]);
    const read = await readLedgerTable("costs", "csv", csv(["Cost Date,Amount,WBS Code,Category,Notes", "2026-11-01,100,W1,material,check"]), { __others__: "ignore" });
    expect(read.rows[0].unused).toBeUndefined();
  });
});
