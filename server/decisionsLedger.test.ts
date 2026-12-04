import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Q-17: every decision the owner approved from docs/DECISIONS_PROPOSED.md (#205, #210) is in docs/DECISIONS.md with a status from STATE's closed list.
const STATUSES = ["PROVEN", "PROVEN_ON_STAGING", "SOURCE_VERIFIED", "WRITTEN", "UNVERIFIED", "OPEN", "BLOCKED_BY_OWNER", "BLOCKED_BY_PLATFORM", "BLOCKED_BY_CLAUDE_CODE", "HANDOFF_REQUIRED"];
const proposed = readFileSync("docs/DECISIONS_PROPOSED.md", "utf8");
const ledger = readFileSync("docs/DECISIONS.md", "utf8");

describe("the owner's D-38 decisions ledger", () => {
  const ids = Array.from(new Set(Array.from(proposed.matchAll(/^\| ((?:205|210)-\d+) \|/gm), match => match[1])));
  it("reads the sixteen proposed decisions", () => expect(ids).toHaveLength(16));
  it.each(ids)("%s is recorded with a status from the closed list", id => {
    const row = ledger.split("\n").find(line => line.startsWith(`| ${id} |`));
    expect(row, `${id} missing from docs/DECISIONS.md`).toBeTruthy();
    const status = row!.split("|").map(cell => cell.trim()).filter(Boolean).at(-1)!.replace(/`/g, "");
    expect(STATUSES).toContain(status);
  });
  it("the proposal points to the ledger", () => expect(proposed).toContain("docs/DECISIONS.md"));
});
