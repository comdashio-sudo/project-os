// The Deck Builder (client/public/tools/deck-builder) is a static page; its scripts are loaded here in the order the browser loads them (control, template,
// engine). It reads our Excel template only, and a cell with a problem is named before any slide. The store's picture of it (shared/storeStages.ts
// DECK_BUILDER) shows the same cell its own «file with a mistake» button gives, so the two never drift apart. Its own suites (signed figures, oracle, one
// form per figure) run in /mnt/project-files/ready-solutions/deck-builder/tests on the frozen version the store serves.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { STAGES } from "./storeStages";

const dir = "client/public/tools/deck-builder";
// each script as Node loads it (its module branch), so the kit needs no page; the engine's own require of the kit is answered with the copy beside it
const loaded: Record<string, unknown> = {};
const load = (file: string, as: string) => {
  const module = { exports: {} as unknown };
  const requireOf = (name: string) => loaded[name.replace(/^.*\//, "")];
  runInNewContext(readFileSync(file, "utf8"), { module, exports: module.exports, require: requireOf, console, Buffer }, { filename: file });
  return (loaded[as] = module.exports);
};
load(`${dir}/kit.js`, "kit.js"); load(`${dir}/control.js`, "control.js"); load(`${dir}/template.js`, "template.js");
const context: Record<string, unknown> = {}; context.window = context; context.self = context;
for (const file of ["client/public/tools/kit/vendor/xlsx.full.min.js", `${dir}/templates/examples.js`]) runInNewContext(readFileSync(file, "utf8"), context, { filename: file });
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const X = context.XLSX as any, E = load(`${dir}/engine.js`, "engine.js") as any, T = loaded["template.js"] as any, EX = context.DeckExamples as Record<string, string>;
const book = (base64: string) => T.sheets(X.read(Buffer.from(base64, "base64"), { type: "buffer", cellNF: true }), X);
type Problem = { sheet: string; cell: string; ar: string; en: string };

describe("deck builder: our template is checked before the deck", () => {
  it.each(["ar", "en"] as const)("NEGATIVE in %s: the example with a mistake names cell B6, the contract value typed as words, and builds no slide of figures", lang => {
    const deck = E.build("", { type: "status", lang, data: book(EX[lang]) });
    const errors = deck.stats.template.errors as Problem[];
    expect(deck.stats.template.ok).toBe(false);
    expect(errors.map(error => error.cell)).toEqual(["B6"]);
    expect(errors[0]![lang]).toMatch(lang === "ar" ? /قيمة العقد/ : /Contract value/);
    expect(deck.slides.map((slide: { kind: string }) => slide.kind)).toEqual(["title", "closing"]);
  });

  it.each(["ar", "en"] as const)("POSITIVE in %s: the same file with the contract value as a number is read", lang => {
    const data = book(EX[lang]) as { name: string; rows: unknown[][] }[];
    const row = data[1]!.rows[5]!; // «Project data», row 6: the contract value
    expect(String(row[1])).toContain("214");
    row[1] = 214;
    const deck = E.build("", { type: "status", lang, data });
    expect((deck.stats.template.errors as Problem[]).filter(error => error.cell === "B6")).toEqual([]);
  });

  it("the store's picture shows the same cell as the product's own example", () => {
    const stage = STAGES.DECK_BUILDER!;
    expect(stage.paper!.lines.filter(line => line.tone === "bad").map(line => line.value)).toEqual(["B6"]);
    expect(stage.rows!.find(row => row.tone === "bad")!.value).toBe("B6");
    expect(stage.verdict.text.ar).toContain("B6");
    expect(stage.verdict.text.en).toContain("B6");
  });
});

// The store serves the frozen version quality passed (v1n, fingerprint fc856dacf782cc9f): these are its MANIFEST.sha256 lines. A new export changes them
// only with the new frozen version's own lines.
const FROZEN: Record<string, string> = {
  "control.js": "79f0785d880ce203c51f11e1961a91d2e3899e7d4103dc3dfbc9c47554e0c2b3",
  "engine.js": "23acc1d4cbbc2c4eb22e3a0845e03d38e0f85e93dcd2e55fc18e7f21152221d3",
  "template.js": "22bbc1159b1eef071c60701474754b795d9f076835bda5cc6405d0bbb234dbad",
  "pptx.js": "85512051854271acb217493ae8cdc327cc4a32eb46de365ffc0fb0830c93e4cf",
  "kit.js": "10a43e32d2737eae16075ec6e40398132a844d5954ea32c5843f3132ae08e181",
};
describe("deck builder: the store serves the version quality passed", () => {
  it("sends nothing from its page: the one request is its own empty template, and pictures are read on the device", () => {
    for (const file of ["engine.js", "control.js", "template.js", "pptx.js", "store-bridge.js"]) expect(readFileSync(`${dir}/${file}`, "utf8"), file).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket/);
    const app = readFileSync(`${dir}/app.js`, "utf8");
    expect(app.match(/fetch\([^)]*/g)).toEqual(["fetch('templates/dashio-deck-template-' + lang + '.xlsx'"]);
    expect(app).not.toMatch(/XMLHttpRequest|sendBeacon|WebSocket/);
  });
  it.each(Object.keys(FROZEN))("%s is the frozen v1n file", file => {
    expect(createHash("sha256").update(readFileSync(`${dir}/${file}`)).digest("hex")).toBe(FROZEN[file]);
  });
});
