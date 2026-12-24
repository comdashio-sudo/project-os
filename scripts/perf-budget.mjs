// Q-73 (6): fails (exit 1) when a build's start-up assets go over scripts/perf-budget.json. Run after `pnpm build`: `pnpm perf:budget`.
import { readFileSync } from "node:fs";
import { budgetBreaches, measureBuild } from "./lib/perfBudget.mjs";

const budget = JSON.parse(readFileSync(new URL("./perf-budget.json", import.meta.url), "utf8"));
const measured = measureBuild(new URL("../dist/public", import.meta.url).pathname);
console.log(JSON.stringify({ mainJsGzip: measured.mainJsGzip, cssGzip: measured.cssGzip, initialRequests: measured.initialRequests, budget: { mainJsGzipBytes: budget.mainJsGzipBytes, cssGzipBytes: budget.cssGzipBytes, initialRequests: budget.initialRequests } }));
const breaches = budgetBreaches(measured, budget);
// the store's Urdu dictionary (shared/storeMarketingUr.ts) stays out of the first load: only Urdu readers fetch it (shared/storeUrdu.ts, coordinator
// 2026-12-24). Two of its lines that nothing else carries tell whether it came back into a start-up file.
const DICTIONARY_MARKS = ["Two hours left, waiting for the pump.", "پمپ کا انتظار"];
for (const file of [...measured.files.scripts, ...measured.files.preloads.filter(name => name.endsWith(".js"))]) {
  const text = readFileSync(new URL(`../dist/public/${file.replace(/^\//, "")}`, import.meta.url), "utf8");
  if (DICTIONARY_MARKS.some(mark => text.includes(mark))) breaches.push(`the Urdu dictionary (shared/storeMarketingUr.ts) is in the start-up file ${file}`);
}
if (breaches.length) { for (const breach of breaches) console.error(`performance budget exceeded: ${breach}`); process.exit(1); }
