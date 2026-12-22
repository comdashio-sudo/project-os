// Quality 10/10 (D129), axis 4: how long each tool's engine takes to turn the customer's input into a result, on this machine, with no network and no
// database. Synthetic fixtures only. Run: node --import tsx scripts/bench-tools.mts [rounds]. Prints JSON: median and worst in milliseconds per case.
import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { readConstructionFile } from "../server/zeroDataEntry";
import { sampleInvestInput, simulateInvestment } from "../shared/investFeasibility";
import { buildCashflow, defaultCashflowOptions } from "../shared/investCashflow";

const rounds = Number(process.argv[2] ?? 15);
const fixture = (name: string) => readFileSync(new URL(`../server/testing/fixtures/${name}`, import.meta.url));
const stats = (times: number[]) => { const sorted = [...times].sort((a, b) => a - b); return { median: +sorted[Math.floor(sorted.length / 2)]!.toFixed(1), worst: +sorted[sorted.length - 1]!.toFixed(1) }; };
async function time(run: () => Promise<unknown> | unknown) { const times: number[] = []; await run(); for (let i = 0; i < rounds; i++) { const t = performance.now(); await run(); times.push(performance.now() - t); } return stats(times); }

const out: Record<string, { median: number; worst: number }> = {};
for (const name of ["daily-report-ar-libreoffice.pdf", "invoice-ar-libreoffice.pdf", "claim-en-libreoffice.pdf", "claim-lines-ar-libreoffice.pdf"]) {
  const bytes = fixture(name);
  out[`ZDE ${name}`] = await time(() => readConstructionFile(bytes, name));
}
const input = { ...sampleInvestInput(), salePricePerM2: 5400 };
out["Invest simulate + monthly cash flow"] = await time(() => { simulateInvestment(input); buildCashflow(input, defaultCashflowOptions()); });
console.log(JSON.stringify({ rounds, node: process.version, at: new Date().toISOString(), results: out }, null, 2));
