/** The coverage table, tested (coordinator 2026-12-24): a right file of every kind, and for every rule built or asked a file that breaks it, and pairs of faults in one file. */
import { describe, expect, it } from "vitest";
import { checkZatcaXml } from "./zatcaInvoice";
import { RULES } from "./zatcaRules";
import { CASES, UBL_FIRST, VARIANTS, invoiceXml, type Case } from "../scripts/zatca-cases";

const NOW = new Date("2026-12-24T12:00:00Z");
const check = (xml: string) => checkZatcaXml(xml, "xml", { now: NOW });
const xmlOf = (c: Case) => { const base = invoiceXml(c.spec ?? VARIANTS[c.variant].spec); return c.edit ? c.edit(base) : base; };
const flagged = (xml: string) => { const r = check(xml); return r.structured ? r.checks.filter(k => !k.ok).map(k => `${k.rule}:${k.level}`) : [`gate:${r.reason}`]; };

describe("ZATCA business rules, one by one", () => {
  it("every kind of right invoice passes, with only the questions its kind carries", () => {
    for (const [name, v] of Object.entries(VARIANTS)) {
      const r = check(invoiceXml(v.spec));
      expect([name, r.structured]).toEqual([name, true]);
      if (!r.structured) continue;
      const failing = r.checks.filter(k => !k.ok);
      expect([name, failing.filter(k => k.level !== "question").map(k => `${k.rule} ${k.detail}`)]).toEqual([name, []]);
      expect([name, Array.from(new Set(failing.map(k => k.rule))).sort()]).toEqual([name, [...v.questions].sort()]);
      expect([name, r.verdict]).toEqual([name, v.questions.length ? "question" : "ok"]);
      expect(r.notCovered.length).toBeGreaterThan(0);
    }
  });
  it("every broken file is named by its rule, at its level", () => {
    const wrong: string[] = []; const ublFirst: string[] = [];
    for (const c of CASES) {
      const r = check(xmlOf(c));
      if (c.level === "gate") { if (r.structured) wrong.push(`${c.rule} (${c.variant}): read past the gate, ${flagged(xmlOf(c)).join(" ")}`); continue; }
      // a value in the wrong data type is refused by UBL 2.1's layer before this rule runs: still a refusal, naming the field (UBL_FIRST below)
      if (!r.structured && r.reason === "BREAKS_UBL" && c.level === "fault") { ublFirst.push(c.rule); continue; }
      if (!r.structured) { wrong.push(`${c.rule} (${c.variant}): held at the gate, ${r.reason} ${(r.missing ?? []).join("; ")}`); continue; }
      if (!r.checks.some(k => !k.ok && k.rule === c.rule && k.level === c.level)) wrong.push(`${c.rule} (${c.variant}): not named at ${c.level}; got ${flagged(xmlOf(c)).join(" ") || "nothing"}`);
      if (c.level === "fault" && r.verdict !== "bad") wrong.push(`${c.rule} (${c.variant}): a fault, but the verdict is ${r.verdict}`);
    }
    expect(wrong).toEqual([]);
    expect(ublFirst.sort()).toEqual(UBL_FIRST);
  });
  it("every rule of the table that is built or asked has a broken file, and runs on the right ones", () => {
    const ran = new Set(Object.values(VARIANTS).flatMap(v => { const r = check(invoiceXml(v.spec)); return r.structured ? r.rulesRan : []; }));
    const covered = new Set(CASES.map(c => c.rule));
    const open = RULES.filter(r => r.status !== "not-covered");
    expect(open.filter(r => !covered.has(r.id)).map(r => r.id)).toEqual([]);
    expect(open.filter(r => !ran.has(r.id)).map(r => r.id)).toEqual([]);
    expect(new Set(RULES.map(r => r.id)).size).toBe(RULES.length);
  });
  it("VAT worked out line by line, a halala from the category's: a question all the way down, never a fault", () => {
    const spec = structuredClone(VARIANTS.simplified.spec);
    spec.lines = [{ name: "Tea", qty: 100, price: 10, cat: "S", pct: 15 }, { name: "Sugar", qty: 100, price: 10, cat: "S", pct: 15 }];
    // each line's VAT is 0.02 (0.015 half up), so the supplier's VAT is 0.04 where the category's 0.20 × 15% gives 0.03
    const qr = Buffer.concat(([[1, "شركة المثال للتوريد"], [2, "311111111111113"], [3, "2026-11-10T10:15:00"], [4, "0.24"], [5, "0.04"]] as Array<[number, string]>).flatMap(([t, v]) => { const b = Buffer.from(v); return [Buffer.from([t, b.length]), b]; })).toString("base64");
    const xml = invoiceXml(spec).replace(/(<cbc:TaxAmount currencyID="SAR">)0\.03(<\/cbc:TaxAmount>)/g, "$10.04$2").replace(/(<cbc:TaxInclusiveAmount currencyID="SAR">)0\.23/, "$10.24").replace(/(<cbc:PayableAmount currencyID="SAR">)0\.23/, "$10.24").replace(/(<cbc:ID>QR<\/cbc:ID><cac:Attachment><cbc:EmbeddedDocumentBinaryObject[^>]*>)[^<]+/, `$1${qr}`);
    const r = check(xml);
    expect(r.structured && r.verdict).toBe("question");
    expect(r.structured && r.checks.filter(k => !k.ok && k.level !== "question").map(k => k.code)).toEqual([]);
    expect(r.structured && r.checks.filter(k => !k.ok).map(k => k.code).sort()).toEqual(["BEFORE_VAT", "PAYABLE", "TOTAL_WITH_VAT", "VAT_AMOUNT", "VAT_TOTAL", "VAT_TOTALS_AGREE"].filter(c => c !== "BEFORE_VAT").sort());
  });
  // where two edits change the same element (one takes away what the other altered), or one makes the other's rule not apply, nothing is hidden
  const span = (a: string, b: string) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; let j = 0; while (j < a.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++; return [i, a.length - j] as const; };
  const NOT_APPLYING: Array<[string, string]> = [["BR-KSA-EN16931-11", "BR-KSA-EN16931-12"], ["BR-KSA-EN16931-04", "BR-KSA-EN16931-05"], ["BR-KSA-68", "BR-KSA-EN16931-09"], ["BR-KSA-68", "BR-53"], ["BR-KSA-EN16931-02", "BR-53"], ["BR-KSA-CL-04", "BR-KSA-83"], ["BR-KSA-73", "BR-KSA-80"], ["BR-S-08", "BR-47"], ["BR-53", "BR-KSA-87"], ["BR-53", "BR-KSA-88"], ["BR-53", "BR-KSA-89"], ["BR-53", "BR-KSA-90"]];
  const exempt = (a: Case, b: Case) => a.rule === b.rule || ["BR-KSA-18", "BR-CL-18"].includes(a.rule) || ["BR-KSA-18", "BR-CL-18"].includes(b.rule) || NOT_APPLYING.some(([x, y]) => (a.rule === x && b.rule === y) || (a.rule === y && b.rule === x));
  it("two faults in one file: neither hides the other", () => {
    const hidden: string[] = [];
    let pairs = 0;
    for (const [variant] of Object.entries(VARIANTS)) {
      const cs = CASES.filter(c => c.variant === variant && c.level !== "gate" && c.edit && !c.spec);
      for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
        const base = invoiceXml(VARIANTS[variant].spec);
        const [a0, a1] = span(base, cs[i].edit!(base)); const [b0, b1] = span(base, cs[j].edit!(base));
        if (a0 <= b1 + 40 && b0 <= a1 + 40 || exempt(cs[i], cs[j])) continue; // the two change the same element, or one makes the other's rule not apply
        let xml: string;
        try { xml = cs[j].edit!(cs[i].edit!(base)); } catch { continue; }
        const r = check(xml); pairs++;
        if (!r.structured) continue; // one of the two took away what the gate needs
        for (const c of [cs[i], cs[j]]) if (!r.checks.some(k => !k.ok && k.rule === c.rule && k.level === c.level)) hidden.push(`${variant}: ${cs[i].rule} + ${cs[j].rule} hid ${c.rule}`);
      }
    }
    expect(pairs).toBeGreaterThan(500);
    console.log(`pairs of faults checked: ${pairs}`);
    expect(hidden).toEqual([]);
  });
});
