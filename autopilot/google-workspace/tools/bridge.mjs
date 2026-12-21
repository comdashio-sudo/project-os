// Claude-run mode: runs the built Code.gs once against ONE real message that a connector already fetched, and prints what Code.gs
// would write (rows per tab, the draft, the file to keep). The caller then makes exactly those writes with the Gmail, Drive and
// Sheets connectors. Same code, same rules, same ledger as the Apps Script trigger, so a message processed here is skipped there.
// node tools/bridge.mjs --message msg.json --ledger ledger.json [--drive-url URL] > actions.json
//   msg.json: { id, from, subject, date (ISO), link, attachments: [{ name, path, contentType }] }
//   ledger.json: rows of the «الوارد» tab below its heading, as Sheets returns them
import { readFileSync } from "node:fs";
import { build } from "../build.mjs";
import { makeGas } from "../src/memory-gas.mjs";

const arg = n => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const msg = JSON.parse(readFileSync(arg("--message"), "utf8"));
const ledger = arg("--ledger") ? JSON.parse(readFileSync(arg("--ledger"), "utf8")) : [];
const driveUrl = arg("--drive-url");

const g = makeGas({ me: msg.me ?? "owner@example.test" });
const ctx = g.load(build());
ctx.apSetup();
const ss = Object.values(g.state.sheets)[0];
const inboxTab = ss.getSheetByName(ctx.AP_TABS.inbox.name);
for (const r of ledger) inboxTab._rows.push(r);
const before = Object.fromEntries(Object.entries(ctx.AP_TABS).map(([k, t]) => [k, ss.getSheetByName(t.name)._rows.length]));
g.deliver({ from: msg.from, subject: msg.subject, messageId: msg.id, date: new Date(msg.date), permalink: msg.link, labelName: ctx.AP_DEFAULTS.label,
  attachments: msg.attachments.map(a => [a.name, new Uint8Array(readFileSync(a.path)), a.contentType]) });
const summary = JSON.parse(JSON.stringify(ctx.apRunNow()));
const files = Object.values(g.state.files).filter(f => f._blob).map(f => ({ name: f._name, description: f._desc, placeholderUrl: f.getUrl() }));
let out = JSON.stringify({
  summary, files,
  rows: Object.fromEntries(Object.entries(ctx.AP_TABS).map(([k, t]) => [t.name, ss.getSheetByName(t.name)._rows.slice(before[k])]).filter(([, r]) => r.length)),
  drafts: g.state.drafts.map(d => ({ to: d.to, body: d.body, placeholderId: d.id })),
}, null, 1);
if (driveUrl) for (const f of files) out = out.split(f.placeholderUrl).join(driveUrl);
process.stdout.write(out + "\n");
