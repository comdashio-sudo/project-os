// The store's speed guard in the light pull-request gate (owner 2026-12-23, «1/10 in speed»: the store stopped answering on an ordinary laptop). No build,
// no browser, about a second. It fails when the store's stylesheets bring back what made the page heavy:
//  - an endless animation that is not held still by the pause rule in liveShift.css (it may run only under the pointer);
//  - a backdrop blur with no `.store-live <selector>{backdrop-filter:none` override after it.
// The live numbers (first content, layout shift, main-thread blocking, the first tap) are checked after every release by .github/workflows/store-speed.yml.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const files = [
  ...readdirSync(path.join(root, "client/src/components/store")).filter(name => name.endsWith(".css")).map(name => `client/src/components/store/${name}`),
  "client/src/pages/Products.store.css",
  "client/src/pages/productPage.css",
];
// the endless animations liveShift.css's pause rule holds still, by the selector of the rule that starts them
export const PAUSED = [".sl-pulse", ".sl-beam", ".sl-ring::after", ".sl-emp[data-status=ready]::before", ".sl-state i", ".sl-ticker span", ".sl-wire::after", ".sl-track i", ".sl-track b"];
const PAUSE_RULE = ".store-live :is(.sl-pulse,.sl-beam,.sl-state i,.sl-ticker span,.sl-track i,.sl-track b),.store-live :is(.sl-ring,.sl-wire)::after,.store-live .sl-emp::before{animation-play-state:paused!important}";

/** Each rule of a stylesheet as [selector, body], comments removed, @media blocks opened. */
export function rulesOf(css) {
  const rules = [];
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const walk = block => {
    let depth = 0; let start = 0; let selector = "";
    for (let index = 0; index < block.length; index += 1) {
      const char = block[index];
      if (char === "{") { if (depth === 0) { selector = block.slice(start, index).trim(); start = index + 1; } depth += 1; }
      else if (char === "}") { depth -= 1; if (depth === 0) { const body = block.slice(start, index); if (selector.startsWith("@")) walk(body); else rules.push([selector, body]); start = index + 1; } }
    }
  };
  walk(text);
  return rules;
}

export function storeQuietProblems(sources) {
  const problems = [];
  const all = Object.values(sources).join("\n");
  if (!all.includes(PAUSE_RULE)) problems.push("liveShift.css no longer has the rule that holds the store's endless animations still");
  for (const [file, css] of Object.entries(sources)) {
    for (const [selector, body] of rulesOf(css)) {
      if (/\binfinite\b/.test(body) && /animation\s*:/.test(body)) {
        for (const one of selector.split(",").map(item => item.trim())) if (!PAUSED.includes(one)) problems.push(`${file}: "${one}" runs an endless animation the store's pause rule does not hold still`);
      }
      if (/backdrop-filter\s*:\s*blur/.test(body)) {
        for (const one of selector.split(",").map(item => item.trim())) if (!all.includes(`.store-live ${one}{backdrop-filter:none`)) problems.push(`${file}: "${one}" blurs what is behind it, with no .store-live override`);
      }
    }
  }
  return problems;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const problems = storeQuietProblems(Object.fromEntries(files.map(file => [file, readFileSync(path.join(root, file), "utf8")])));
  if (problems.length) { for (const problem of problems) console.error(`store speed: ${problem}`); process.exit(1); }
  console.log(`store speed ok: ${files.length} stylesheets, no endless animation or backdrop blur left running`);
}
