// Coordinator, 2026-12-26: Zero Data Entry's shared-link picture still said «from PDF and Word» after its page opened the e-invoice XML checker, because
// the pictures are drawn by hand and committed. Every committed picture is listed with the title it was drawn with, and that title must be the one its
// product's page opens today (shared/storeOg.ts): words that change without the picture being drawn again fail here.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ogJobs } from "./storeOg";

const dir = path.resolve(__dirname, "..", "client", "public", "store", "og");
const pictures = fs.readdirSync(dir).filter(file => file.endsWith(".png")).sort();
const drawn: Record<string, string> = JSON.parse(fs.readFileSync(path.join(dir, "titles.json"), "utf8"));

describe("the pictures a shared store link shows", () => {
  it("each committed picture is listed with the title it was drawn with, and nothing else is listed", () => {
    expect(Object.keys(drawn).sort()).toEqual(pictures);
  });
  for (const file of pictures) {
    it(`${file} carries the title of what its page opens today`, () => {
      const job = ogJobs().find(j => j.file === file);
      expect(job, `${file} has no product of that name`).toBeTruthy();
      expect(drawn[file]).toBe(job!.title);
    });
  }
  it("Zero Data Entry's picture speaks of the e-invoice XML checker, not of PDF and Word", () => {
    expect(drawn["zero-data-entry.png"]).toContain("XML");
    expect(drawn["zero-data-entry.png"]).not.toMatch(/PDF|Word/);
  });
});
