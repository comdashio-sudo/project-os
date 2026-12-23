// Zero Data Entry's arithmetic on an invoice or a payment certificate, shared by the server (which reads the file) and the trial screen (which re-checks
// once the buyer fills in a figure we could not read). The rule after the live check of 2026-12-23, when the tool said «يطابق» about files with errors
// after reading 3 of 11 fields: a check is said to match only when every figure it needs was read and the sum was done. A check that lacks a figure is
// not left out: it is returned in `unchecked` with the fields it needs, so the screen says «لم أستطع التحقق» and asks for them. No green for a partial read.

export type CheckKind = "invoice" | "paymentClaim" | "inspectionRequest";
/** computed and stated, where a check compares two figures, let the screen say it in words («the sum is 2,750 and the invoice says 2,760»). */
export type DocumentCheck = { code: string; ok: boolean; detail: string; fields: string[]; computed?: number; stated?: number; item?: string };
/** A check we could not do: MISSING_FIELDS (a figure it needs was not read), PART_MISSING (the sum does not close and a part of it, such as the
 *  advance recovery, was not found, so we cannot tell an error from a line we did not see) or BASIS_UNCLEAR (the VAT is on no base we can tell). */
export type UncheckedCheck = { code: string; reason: "MISSING_FIELDS" | "PART_MISSING" | "BASIS_UNCLEAR"; missing: string[]; fields: string[] };
export type Verdict = "bad" | "unverified" | "ok" | "none";

const near = (a: number, b: number) => Math.abs(a - b) <= Math.max(0.01, Math.abs(b) * 0.0005);
const money = (n: number) => String(Math.round(n * 100) / 100);

/**
 * numbers: each field's figure, null when it was not read as a number. found: the fields whose label was found in the file (with or without a readable
 * figure); a part of a sum that was not found at all may be absent from the document, so it counts as 0 only while the sum still closes.
 */
export function documentChecks(kind: CheckKind, numbers: Record<string, number | null | undefined>, found: ReadonlySet<string>) {
  const n = (k: string) => (typeof numbers[k] === "number" && Number.isFinite(numbers[k]) ? (numbers[k] as number) : null);
  const checks: DocumentCheck[] = [];
  const unchecked: UncheckedCheck[] = [];
  const need = (code: string, fields: string[]) => { const missing = fields.filter(f => n(f) === null); if (missing.length) unchecked.push({ code, reason: "MISSING_FIELDS", missing, fields }); return !missing.length; };

  if (kind === "invoice") {
    if (need("INVOICE_TOTAL", ["subtotal", "vat", "total"])) {
      const [sub, vat, total] = [n("subtotal")!, n("vat")!, n("total")!];
      checks.push({ code: "INVOICE_TOTAL", ok: near(sub + vat, total), detail: `${money(sub)} + ${money(vat)} = ${money(sub + vat)} / ${money(total)}`, fields: ["subtotal", "vat", "total"], computed: sub + vat, stated: total });
    }
    if (need("VAT_15", ["subtotal", "vat"])) {
      const [sub, vat] = [n("subtotal")!, n("vat")!];
      checks.push({ code: "VAT_15", ok: near(sub * 0.15, vat), detail: `15% × ${money(sub)} = ${money(sub * 0.15)} / ${money(vat)}`, fields: ["subtotal", "vat"], computed: sub * 0.15, stated: vat });
    }
  }

  if (kind === "paymentClaim") {
    // to date − previous = this period
    if (need("CLAIM_THIS_PERIOD", ["toDate", "previous", "thisPeriod"])) {
      const [toDate, previous, current] = [n("toDate")!, n("previous")!, n("thisPeriod")!];
      checks.push({ code: "CLAIM_THIS_PERIOD", ok: near(toDate - previous, current), detail: `${money(toDate)} − ${money(previous)} = ${money(toDate - previous)} / ${money(current)}`, fields: ["toDate", "previous", "thisPeriod"], computed: toDate - previous, stated: current });
    }
    // retention = rate × this period (or × to date, when the certificate holds back on the cumulative value)
    if (n("retentionPct") !== null || found.has("retentionPct")) {
      if (need("CLAIM_RETENTION", ["retentionPct", "thisPeriod", "retention"])) {
        const [pct, current, retention] = [n("retentionPct")!, n("thisPeriod")!, n("retention")!];
        const toDate = n("toDate");
        const onToDate = toDate !== null && !near(current * pct / 100, retention) && near(toDate * pct / 100, retention);
        const base = onToDate ? toDate! : current;
        checks.push({ code: "CLAIM_RETENTION", ok: near(base * pct / 100, retention), detail: `${money(pct)}% × ${money(base)} = ${money(base * pct / 100)} / ${money(retention)}`, fields: onToDate ? ["retentionPct", "toDate", "retention"] : ["retentionPct", "thisPeriod", "retention"], computed: base * pct / 100, stated: retention });
      }
    }
    // net = this period − retention − advance recovery, before VAT (or after it, where the net line already holds the VAT); a part not found in the
    // file counts as 0 only while the sum closes. Then, where a total due is written, net + VAT = total due.
    if (need("CLAIM_NET", ["thisPeriod", "net"])) {
      const parts = ["retention", "advanceRecovery"];
      const unreadable = [...parts, "claimVat"].filter(p => found.has(p) && n(p) === null);
      const absent = parts.filter(p => !found.has(p) && n(p) === null);
      const [current, net] = [n("thisPeriod")!, n("net")!];
      const before = current - (n("retention") ?? 0) - (n("advanceRecovery") ?? 0);
      const vat = n("claimVat");
      const withVat = vat !== null && !near(before, net) && near(before + vat, net);
      const computed = withVat ? before + vat! : before;
      const fields = ["thisPeriod", ...parts.filter(p => n(p) !== null), ...(withVat ? ["claimVat"] : []), "net"];
      if (unreadable.length) unchecked.push({ code: "CLAIM_NET", reason: "MISSING_FIELDS", missing: unreadable, fields: ["thisPeriod", ...parts, "net"] });
      else if (!near(computed, net) && absent.length) unchecked.push({ code: "CLAIM_NET", reason: "PART_MISSING", missing: absent, fields: ["thisPeriod", ...parts, "net"] });
      else checks.push({ code: "CLAIM_NET", ok: near(computed, net), detail: `${money(current)} − ${money(n("retention") ?? 0)} − ${money(n("advanceRecovery") ?? 0)}${withVat ? ` + ${money(vat!)}` : ""} = ${money(computed)} / ${money(net)}`, fields, computed, stated: net });
      const due = n("totalDue");
      if (due !== null) {
        if (vat === null) unchecked.push({ code: "CLAIM_TOTAL_DUE", reason: "MISSING_FIELDS", missing: ["claimVat"], fields: ["net", "claimVat", "totalDue"] });
        else { const sum = withVat ? net : net + vat; checks.push({ code: "CLAIM_TOTAL_DUE", ok: near(sum, due), detail: `${money(net)}${withVat ? "" : ` + ${money(vat)}`} = ${money(sum)} / ${money(due)}`, fields: ["net", "claimVat", "totalDue"], computed: sum, stated: due }); }
      }
    }
    // the certificate's VAT, on whichever base it is worked out: this period, after retention, after the advance recovery, or after both
    if (n("claimVat") !== null && n("thisPeriod") !== null) {
      const [vat, current, retention, advance] = [n("claimVat")!, n("thisPeriod")!, n("retention") ?? 0, n("advanceRecovery") ?? 0];
      const bases = [current, current - retention, current - advance, current - retention - advance];
      const base = bases.find(b => near(b * 0.15, vat));
      if (base !== undefined) checks.push({ code: "CLAIM_VAT", ok: true, detail: `15% × ${money(base)} = ${money(base * 0.15)} / ${money(vat)}`, fields: ["thisPeriod", "claimVat"], computed: base * 0.15, stated: vat });
      else unchecked.push({ code: "CLAIM_VAT", reason: "BASIS_UNCLEAR", missing: [], fields: ["thisPeriod", "claimVat"] });
    } else if (found.has("claimVat") && n("claimVat") === null) unchecked.push({ code: "CLAIM_VAT", reason: "MISSING_FIELDS", missing: ["claimVat"], fields: ["thisPeriod", "claimVat"] });
    const toDate = n("toDate"); const value = n("contractValue");
    if (toDate !== null && value !== null && toDate > value) checks.push({ code: "CLAIM_OVER_CONTRACT", ok: false, detail: `${money(toDate)} > ${money(value)}`, fields: ["toDate", "contractValue"] });
  }
  return { checks, unchecked };
}

/** What the screen may say about the arithmetic: bad (a check failed), unverified (a check could not be done), ok (every check was done and matches),
 *  none (this kind of document has no arithmetic). «يطابق» is said only for ok. */
export function verdictOf(doc: { checks: ReadonlyArray<{ ok: boolean }>; unchecked?: ReadonlyArray<unknown> }): Verdict {
  if (doc.checks.some(check => !check.ok)) return "bad";
  if (doc.unchecked?.length) return "unverified";
  return doc.checks.length ? "ok" : "none";
}
