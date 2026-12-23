// The quality thread's open Zero Data Entry set (20 made-up files with their right answers, ci-sets/zero-data-entry, 2026-12-23) and the two files
// that broke the live tool, run on every change. The rules are the set's own (expected.json): every expected field read with its exact value or said
// to be unreadable and asked for; every root finding reported with its stated and correct value; no finding the set does not list; never «matches»
// while a finding exists or a figure a check needs was not read; a scanned file refused with no numbers.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readConstructionFile } from "./zeroDataEntry";
import { verdictOf } from "../shared/documentChecks";

const dir = new URL("./testing/fixtures/zde-ci/", import.meta.url);
type Expected = { file: string; kind: string; fields: Record<string, string | number>; lines?: unknown[]; findings: Array<{ code: string; stated?: number | string; correct?: number; carried?: boolean; item?: string }> };
const set = JSON.parse(readFileSync(new URL("expected.json", dir), "utf8")) as { files: Expected[] };

/** Our reading said as the set's findings: each failed check, and a VAT number of the wrong form. */
type Finding = { code: string; stated?: number | string; correct?: number; item?: string };
const SAME: Record<string, string> = { CLAIM_LINE_PERIOD: "CLAIM_LINE", CLAIM_RETENTION: "RETENTION", CLAIM_NET: "NET", CLAIM_THIS_PERIOD: "CLAIM_TOTAL", CLAIM_COLUMN_THIS_PERIOD: "CLAIM_TOTAL", INVOICE_LINES: "SUBTOTAL" };

export async function judge(e: Expected) {
  const out = await readConstructionFile(readFileSync(new URL(e.file, dir)), e.file);
  const problems: string[] = [];
  if (e.kind === "refuse") {
    if (out.read) problems.push("not refused");
    return { problems, out };
  }
  if (out.kind !== e.kind) { problems.push(`kind ${out.kind}`); return { problems, out }; }
  const ours: Finding[] = [];
  let verdict: string;
  if (out.document) {
    const doc = out.document;
    const value = (k: string) => { const f = doc.fields.find(x => x.key === k); return f ? f.number ?? f.value : undefined; };
    for (const [k, want] of Object.entries(e.fields)) {
      const got = value(k);
      const field = doc.fields.find(x => x.key === k);
      if (got === null || got === undefined) { if (!field || !field.review.length) problems.push(`${k} not read and not asked`); else if (!doc.unchecked.length && !doc.checks.some(c => !c.ok)) problems.push(`${k} unread but verdict ok`); }
      else if (String(got).replace(/\s/g, "") !== String(want)) problems.push(`${k}=${got} (want ${want})`);
    }
    for (const check of doc.checks) if (!check.ok) ours.push(check.code === "VAT_NUMBER" ? { code: "VAT_NUMBER_INVALID", stated: check.detail.replace(/[\s-]/g, "") } : { code: SAME[check.code] ?? check.code, stated: check.stated, correct: check.computed, item: check.item });
    verdict = verdictOf(doc);
  } else {
    const p = out.preview!;
    const total = p.checks.manpower.stated?.total;
    if (e.fields.manpowerTotal !== undefined && total !== e.fields.manpowerTotal) problems.push(`manpowerTotal=${total}`);
    if (total != null && total !== p.checks.manpower.computed.total) ours.push({ code: "MANPOWER_TOTAL", stated: total, correct: p.checks.manpower.computed.total });
    verdict = ours.length ? "bad" : p.errors.length ? "bad" : "ok";
  }
  const close = (a?: number | string, b?: number | string) => a === b || (typeof a === "number" && typeof b === "number" && Math.abs(a - b) < 0.01);
  for (const want of e.findings.filter(f => !f.carried)) if (!ours.some(f => f.code === want.code && close(f.stated, want.stated) && (want.correct === undefined || close(f.correct, want.correct)))) problems.push(`missing finding ${want.code} ${want.item ?? ""} ${want.stated}→${want.correct}`);
  for (const f of ours) if (!e.findings.some(want => want.code === f.code && close(f.stated, want.stated) && (want.correct === undefined || close(f.correct, want.correct)))) problems.push(`false finding ${f.code} ${f.item ?? ""} ${f.stated}→${f.correct}`);
  if (e.findings.length && verdict === "ok") problems.push("says matches with findings");
  return { problems, out, verdict };
}

describe("the quality thread's open ZDE set: 20 files with their right answers", () => {
  it.each(set.files.map(e => [e.file, e] as const))("%s", async (_name, e) => {
    const { problems } = await judge(e);
    expect(problems).toEqual([]);
  });
});
