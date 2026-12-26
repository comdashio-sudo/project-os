// Coordinator, 2026-12-25: the live try-out month showed 0 invoices fine and 6 questions, where the page promises 30 and 1. The server runs on Vercel as
// one bundled file with no node_modules beside it (scripts/build-vercel.mjs), and pdf.js could not load there (server/pdfjsNode.ts), so the five PDF/A-3
// files read as «no embedded XML». The unit tests run the engine from the source tree, where the optional canvas package is installed, and never saw it.
// This test bundles the try-out month the way the release bundles the server, runs it from an empty folder, and asks for the figures the page draws.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { build } from "esbuild";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");
const release = fs.readFileSync(path.join(root, "scripts", "build-vercel.mjs"), "utf8");
// the options the release bundles the server with (kept here and checked against the script, so the two cannot part)
const OPTIONS = { bundle: true, platform: "node", target: "node22", format: "esm", external: ["pg-native"], banner: { js: "import { createRequire as __createRequire } from 'node:module'; const require = __createRequire(import.meta.url);" } } as const;

describe("the try-out month in the server as the release bundles it", () => {
  it("bundles with the release's own options", () => {
    expect(release).toMatch(/entryPoints: \[join\(root, "server", "vercel\.ts"\)\][\s\S]*?bundle: true,\s*platform: "node",\s*target: "node22",\s*format: "esm",[\s\S]*?external: \["pg-native"\],\s*banner: \{ js: "import \{ createRequire as __createRequire \} from 'node:module'; const require = __createRequire\(import\.meta\.url\);" \}/);
  });

  it("gives the figures the offer page draws, read from its PDF/A-3 files too", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zde-bundle-"));
    const entry = path.join(dir, "entry.ts");
    fs.writeFileSync(entry, `
      import { sampleMonth } from ${JSON.stringify(path.join(root, "server", "zatcaSample.ts"))};
      import { invoiceRows, sar } from ${JSON.stringify(path.join(root, "client", "src", "lib", "zatcaMonthScreen.ts"))};
      const v = await sampleMonth();
      const rows = invoiceRows(v.faults), big = rows.filter(r => !r.rounding);
      const touched = new Set([...v.faults, ...v.questions].flatMap(f => f.files));
      console.log("RESULT" + JSON.stringify({ fine: v.counts.exact - touched.size, back: big.length, ask: v.questions.length, vat: sar(rows.reduce((n, r) => n + r.vat, 0)), counts: v.counts }));
    `);
    const out = path.join(dir, "run", "index.mjs");
    await build({ ...OPTIONS, banner: { ...OPTIONS.banner }, external: [...OPTIONS.external], entryPoints: [entry], outfile: out, absWorkingDir: root, logLevel: "error" });
    // an empty folder, as on Vercel: nothing to require but what the bundle holds
    const printed = execFileSync(process.execPath, [out], { cwd: path.dirname(out), encoding: "utf8", env: { PATH: process.env.PATH ?? "" }, stdio: ["ignore", "pipe", "ignore"] });
    const got = JSON.parse(printed.slice(printed.indexOf("RESULT") + 6));
    const scene = fs.readFileSync(path.join(root, "client", "src", "components", "store", "scenes", "ZeroDataEntryXmlScene.tsx"), "utf8");
    const figs = scene.match(/const FIGS = \{ fine: (\d+), back: (\d+), ask: (\d+), vat: "([\d,.]+)" \}/)!;
    expect({ fine: got.fine, back: got.back, ask: got.ask, vat: got.vat }).toEqual({ fine: Number(figs[1]), back: Number(figs[2]), ask: Number(figs[3]), vat: figs[4] });
    expect(got.counts.none).toBe(1); // only the quote that is not an invoice: no PDF/A-3 reads as «no data»
    fs.rmSync(dir, { recursive: true, force: true });
  }, 120_000);
});
