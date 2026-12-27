/** @vitest-environment node */
// Live speed check 2026-12-27 (runs 52120530375, 52138236648): desktop cold /products/zero-data-entry jumped 0.12 (limit 0.1) when the sentence under
// the try-out month's figures lost a line at the font swap. Fails on the old code: nothing kept that sentence's height on a wide screen.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "zeroDataEntryXml.css"), "utf8");

describe("Zero Data Entry offer picture (store speed, 2026-12-27)", () => {
  it("on a wide screen the sentence under the figures keeps three lines from the first paint, so the font swap moves nothing below it", () => {
    expect(css).toMatch(/@media \(min-width: 900px\) \{ \.zx\.zx-scene \[data-scene-rest\] \{ min-height: calc\(3 \* 1\.6em\); \} \}/);
    // its line height is the one the reserve counts in
    expect(css).toMatch(/\.zx-small \{[^}]*line-height: 1\.6;/);
  });
});
