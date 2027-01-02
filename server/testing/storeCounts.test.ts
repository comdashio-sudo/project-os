import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Store numbers from production (coordinator, 2026-12-23): counts only, read only, run by hand.
const script = readFileSync(new URL("../../scripts/ops/store-counts.mjs", import.meta.url), "utf8");
const workflow = readFileSync(new URL("../../.github/workflows/store-counts.yml", import.meta.url), "utf8");

describe("store counts: numbers only, nothing written", () => {
  it("runs inside one read-only transaction and rolls it back", () => {
    expect(script).toContain('await client.query("SET TRANSACTION READ ONLY");');
    expect(script.indexOf('SET TRANSACTION READ ONLY')).toBeLessThan(script.indexOf("for (const key of Object.keys(QUERIES))"));
    expect(script).toContain('await client.query("ROLLBACK")');
  });
  it("NEGATIVE: every query only counts, and none selects a name, an e-mail or a row", () => {
    const block = script.slice(script.indexOf("export const QUERIES"), script.indexOf("const USES_OWNER"));
    const queries = Array.from(block.matchAll(/`([^`]*)`/g)).map(match => match[1]).filter(query => /SELECT/i.test(query));
    expect(queries.length).toBeGreaterThanOrEqual(10);
    for (const query of queries) {
      expect(query, query).not.toMatch(/\b(INSERT|UPDATE|DELETE|ALTER|DROP|CREATE|TRUNCATE|GRANT)\b/i);
      const outer = query.slice(query.lastIndexOf("SELECT"));
      expect(outer, query).toMatch(/^SELECT (count\(|[a-z_.]+ (\|\| '\/' \|\| [a-z_.]+ )?AS k, count\()/);
      expect(query, query).not.toMatch(/SELECT[^;]*\b(email|name|phone|legal_name)\b\s*(,|AS|FROM)/i);
    }
  });
  it("is a button only: no schedule, no push trigger, read-only repository access", () => {
    expect(workflow).toMatch(/^on:\n  workflow_dispatch:\n/m);
    expect(workflow).not.toMatch(/schedule:|push:|pull_request:/);
    expect(workflow).toContain("permissions:\n  contents: read");
  });
});
