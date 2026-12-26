// Coordinator, 2026-12-26: the free check now runs in the visitor's browser (client/src/lib/zatcaBrowser/checkMonth.ts), the paid month on the server
// (server/zatcaMonth.ts). Both run the same engine files; this test holds them to the same verdicts and figures on every file we have: the store's
// try-out month, the engine's own generated months (every planted fault, credit notes, duplicates, QR-only receipts, broken files), every fault the
// generator plants as XML and as PDF/A-3, and the photo fixtures. The browser's side is bundled as the browser gets it and run in a process whose Buffer
// is the browser's (Node's own is taken away first), so the frozen rules read their bytes through it as they do on a visitor's device. Its PNG reader is
// pngjs here (no canvas in Node); the ZDE journey holds the canvas reader to the same figures in a real browser.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { build } from "esbuild";
import { beforeAll, describe, expect, it } from "vitest";
import { FAULTS, monthSet, pdfWithXml, zatcaInvoice, zatcaSet } from "../scripts/zatca-generate";
import { checkMonth, monthView } from "./zatcaMonth";

type Input = { name: string; bytes: Buffer };
const root = path.resolve(__dirname, "..");
const fixtures = path.join(__dirname, "fixtures", "zatca");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zde-parity-"));
const runner = path.join(dir, "run", "browser.mjs");

beforeAll(async () => {
  const entry = path.join(dir, "entry.ts");
  fs.writeFileSync(entry, `
    import { readFileSync, writeFileSync } from "node:fs";
    import { PNG } from "pngjs";
    const NodeBuffer = globalThis.Buffer;
    delete globalThis.Buffer; // the browser has none: the shim must be what the engine reads its bytes through
    await import(${JSON.stringify(path.join(root, "server", "pdfjsNode.ts"))}); // a browser has its own DOMMatrix; Node needs the stand-in for pdf.js to load
    const { checkMonthHere } = await import(${JSON.stringify(path.join(root, "client", "src", "lib", "zatcaBrowser", "checkMonth.ts"))});
    if (globalThis.Buffer === NodeBuffer || typeof globalThis.Buffer?.from !== "function") throw new Error("the browser's Buffer is not in place");
    const files = JSON.parse(readFileSync(process.argv[2], "utf8")).map(f => ({ name: f.name, bytes: Uint8Array.from(atob(f.base64), c => c.charCodeAt(0)) }));
    const png = async bytes => { const img = PNG.sync.read(NodeBuffer.from(bytes)); return { data: img.data, width: img.width, height: img.height }; };
    writeFileSync(process.argv[3], JSON.stringify(await checkMonthHere(files, png)));
  `);
  await build({ entryPoints: [entry], outfile: runner, bundle: true, platform: "node", target: "node22", format: "esm", external: ["pg-native"], absWorkingDir: root, logLevel: "error", nodePaths: [path.join(root, "node_modules")],
    banner: { js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);" } });
}, 120_000);

let n = 0;
async function both(files: Input[]) {
  const server = await checkMonth(files);
  const { workbook: _book, ...serverView } = monthView(server.report, server.workbook);
  const input = path.join(dir, `in-${++n}.json`), output = path.join(dir, `out-${n}.json`);
  fs.writeFileSync(input, JSON.stringify(files.map(f => ({ name: f.name, base64: f.bytes.toString("base64") }))));
  execFileSync(process.execPath, [runner, input, output], { cwd: path.dirname(runner), stdio: ["ignore", "ignore", "pipe"] });
  return { serverView: JSON.parse(JSON.stringify(serverView)), browserView: JSON.parse(fs.readFileSync(output, "utf8")) };
}

describe("the free check in the browser and the paid month on the server give the same result", () => {
  it("on the store's try-out month (40 files)", async () => {
    const sample = JSON.parse(fs.readFileSync(path.join(fixtures, "sample-month.json"), "utf8")) as Array<{ name: string; base64: string }>;
    const { serverView, browserView } = await both(sample.map(f => ({ name: f.name, bytes: Buffer.from(f.base64, "base64") })));
    expect(browserView).toEqual(serverView);
    expect(browserView.counts).toEqual({ exact: 36, qr: 2, none: 1, pictures: 1, broken: 0 });
  }, 120_000);

  for (const seed of [1, 2, 3, 7, 11]) it(`on the engine's generated month ${seed}`, async () => {
    const { files } = await monthSet(seed);
    const { serverView, browserView } = await both(files.map(f => ({ name: f.name, bytes: Buffer.from(f.bytes) })));
    expect(browserView).toEqual(serverView);
  }, 120_000);

  it("on every fault the generator plants, as XML and as PDF/A-3, and a set of right invoices", async () => {
    const files: Input[] = [];
    FAULTS.forEach((fault, k) => {
      const d = zatcaInvoice(fault, 900 + k, { icv: 400 + k, id: `F-${400 + k}` });
      files.push({ name: `${fault}.xml`, bytes: Buffer.from(d.xml) }, { name: `${fault}.pdf`, bytes: pdfWithXml(d.xml, `${fault}.xml`) });
    });
    zatcaSet(30, 5).forEach((d, k) => files.push({ name: `set-${k}.xml`, bytes: Buffer.from(d.xml) }));
    const { serverView, browserView } = await both(files);
    expect(browserView).toEqual(serverView);
    expect(browserView.faults.length).toBeGreaterThan(FAULTS.length);
  }, 120_000);

  it("on the photo fixtures and files that are not invoices", async () => {
    const files: Input[] = ["qr-photo.jpg", "qr-receipt-small.jpg"].map(name => ({ name, bytes: fs.readFileSync(path.join(fixtures, name)) }));
    files.push({ name: "notes.txt", bytes: Buffer.from("not an invoice") }, { name: "broken.xml", bytes: Buffer.from("<Invoice><cbc:ID>") }, { name: "empty.pdf", bytes: pdfWithXml("x", "notes.txt") });
    const { serverView, browserView } = await both(files);
    expect(browserView).toEqual(serverView);
    expect(browserView.counts.qr).toBeGreaterThan(0);
  }, 120_000);
});
