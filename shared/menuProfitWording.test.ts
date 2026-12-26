// Menu Profit wording (critic 2026-12-26): a loss made only in the dining room is not headed «on delivery», and a kept period does not also
// say it is priced at today's prices. The browser journey checks both on the page in Arabic; this checks the three languages' words.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const app = readFileSync("client/public/tools/menu-profit/app.js", "utf8");
const all = (key: string) => [...app.matchAll(new RegExp(key + ": '([^']*)'", "g"))].map(m => m[1]);

describe("menu profit: the loss heading follows the real channel", () => {
  it("has a dining-room and a mixed heading in Arabic, English and Urdu, none of them naming delivery", () => {
    for (const key of ["kLossDine", "kLossAll"]) {
      const words = all(key);
      expect(words).toHaveLength(3);
      for (const w of words) expect(w).not.toMatch(/توصيل|delivery|ڈیلیوری/i);
    }
  });
  it("picks the heading from the channels the losses are on", () => {
    const src = app.match(/const lossHead = ([^\n]*);/)![1];
    const lossHead = new Function("return " + src)() as (ls: { kind: string }[]) => string;
    expect(lossHead([])).toBe("kLoss");
    expect(lossHead([{ kind: "app" }, { kind: "own" }])).toBe("kLoss");
    expect(lossHead([{ kind: "dine" }])).toBe("kLossDine");
    expect(lossHead([{ kind: "dine" }, { kind: "app" }])).toBe("kLossAll");
  });
  it("a kept period shows no «today's prices» tag; only an old one does", () => {
    expect(app).toMatch(/w\.held && !list \? '' :/);
  });
});
