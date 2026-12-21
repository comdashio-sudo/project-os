// The in-product preview of DASHIO Autopilot (owner's order D126): a customer gives one file and sees what Autopilot would write — the tabs, the
// alerts and the follow-up draft — without linking any mailbox. It runs the built Code.gs itself in the in-memory Apps Script runtime, so the
// preview and the product apply the same rules. Nothing leaves the process: no Google call, no storage, no file kept after the call returns.
import { CODE_GS } from "../dist/code.mjs";
import vm from "node:vm";
import { makeGas } from "./memory-gas.mjs";

export const PREVIEW_MAX_BYTES = 3_000_000;
/** The most rows of each tab sent for display; the count of the rest is given. */
export const PREVIEW_MAX_ROWS = 20;
/** A file that makes the reader spin is stopped, not waited for. */
export const PREVIEW_TIMEOUT_MS = 10_000;
/** Columns that only make sense for real mail in the customer's own Google account (sender, subject, ids, hashes, links, times of this run). */
const HIDDEN = new Set(["وقت المعالجة", "المرسل", "الموضوع", "تاريخ الرسالة", "معرّف الرسالة", "بصمة الملف SHA-256", "الملف في Drive", "الرسالة في Gmail", "مسودة المتابعة"]);
const SKIP_TABS = new Set(["runs"]);

const plain = x => JSON.parse(JSON.stringify(x));
const cell = v => (typeof v === "string" ? v.replace(/^'/, "") : v);

/** @returns {{ ok: boolean, statusLabel: string, template: string, errors: number, warnings: number, tabs: Array<{ key: string, name: string, headers: string[], rows: unknown[][], totalRows: number }>, draft: string | null }} */
export function previewAutopilotFile({ fileName, bytes, contentType = "application/octet-stream" }) {
  if (!(bytes instanceof Uint8Array)) throw new TypeError("bytes must be a Uint8Array");
  if (bytes.length === 0) throw new RangeError("AUTOPILOT_PREVIEW_EMPTY");
  if (bytes.length > PREVIEW_MAX_BYTES) throw new RangeError("AUTOPILOT_PREVIEW_TOO_LARGE");
  const g = makeGas({ me: "preview@example.test" });
  const ctx = g.load(CODE_GS);
  ctx.apSetup();
  g.deliver({ from: "sender@example.test", subject: fileName, labelName: ctx.AP_DEFAULTS.label, attachments: [[fileName, bytes, contentType]] });
  const summary = plain(vm.runInContext("apRunNow()", g.context, { timeout: PREVIEW_TIMEOUT_MS }));
  if (summary.errors.length) throw new Error("AUTOPILOT_PREVIEW_FAILED");
  const ss = Object.values(g.state.sheets)[0];
  const tabs = [];
  for (const [key, spec] of Object.entries(plain(ctx.AP_TABS))) {
    if (SKIP_TABS.has(key)) continue;
    const rows = plain(ss.getSheetByName(spec.name)._rows).slice(1);
    if (!rows.length) continue;
    const keep = spec.headers.map((h, i) => (HIDDEN.has(h) ? -1 : i)).filter(i => i >= 0);
    tabs.push({ key, name: spec.name, headers: keep.map(i => spec.headers[i]), rows: rows.slice(0, PREVIEW_MAX_ROWS).map(r => keep.map(i => cell(r[i] ?? ""))), totalRows: rows.length });
  }
  const inbox = plain(ss.getSheetByName(ctx.AP_TABS.inbox.name)._rows)[1] ?? [];
  const status = String(inbox[8] ?? "");
  return { ok: status.startsWith("مقروء"), statusLabel: status, template: String(inbox[7] ?? ""), errors: Number(inbox[9] ?? 0), warnings: Number(inbox[10] ?? 0), tabs, draft: g.state.drafts[0]?.body ?? null };
}
