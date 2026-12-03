// Q-73 (6): fails (exit 1) when a build's start-up assets go over scripts/perf-budget.json. Run after `pnpm build`: `pnpm perf:budget`.
import { readFileSync } from "node:fs";
import { budgetBreaches, measureBuild } from "./lib/perfBudget.mjs";

const budget = JSON.parse(readFileSync(new URL("./perf-budget.json", import.meta.url), "utf8"));
const measured = measureBuild(new URL("../dist/public", import.meta.url).pathname);
console.log(JSON.stringify({ mainJsGzip: measured.mainJsGzip, cssGzip: measured.cssGzip, initialRequests: measured.initialRequests, budget: { mainJsGzipBytes: budget.mainJsGzipBytes, cssGzipBytes: budget.cssGzipBytes, initialRequests: budget.initialRequests } }));
const breaches = budgetBreaches(measured, budget);
if (breaches.length) { for (const breach of breaches) console.error(`performance budget exceeded: ${breach}`); process.exit(1); }
