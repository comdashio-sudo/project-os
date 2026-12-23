import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { storeQuietProblems } from "../../scripts/check-store-quiet.mjs";

const root = path.resolve(import.meta.dirname, "../..");
const liveShift = readFileSync(path.join(root, "client/src/components/store/liveShift.css"), "utf8");

describe("the store's speed guard (owner 2026-12-23, «1/10 in speed»)", () => {
  it("passes the store as it is", () => {
    expect(storeQuietProblems({ "liveShift.css": liveShift })).toEqual([]);
  });

  it("fails a new endless animation, one inside @media too, and a backdrop blur with no store override", () => {
    const problems = storeQuietProblems({ "liveShift.css": liveShift, "new.css": ".ps-glow{animation:glow 2s infinite}@media (min-width:600px){.ps-spin::after{animation:spin 1s linear infinite}}.ps-glass{backdrop-filter:blur(8px)}" });
    expect(problems).toEqual([
      'new.css: ".ps-glow" runs an endless animation the store\'s pause rule does not hold still',
      'new.css: ".ps-spin::after" runs an endless animation the store\'s pause rule does not hold still',
      'new.css: ".ps-glass" blurs what is behind it, with no .store-live override',
    ]);
  });

  it("fails when the pause rule itself is gone", () => {
    expect(storeQuietProblems({ "x.css": ".a{color:red}" })).toContain("liveShift.css no longer has the rule that holds the store's endless animations still");
  });
});
