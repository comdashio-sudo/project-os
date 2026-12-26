// @vitest-environment jsdom
// 2026-12-26: read without scripts, the way most AI assistants and link previews read a page, every ?lang=en and ?lang=ur address of the live store gave the
// Arabic page under an English or Urdu title. Each copy is now drawn in its own language.
import React from "react";
import { describe, expect, it } from "vitest";
import { renderStorePage, storeSeoPages } from "./storeEntry";
(globalThis as { React?: unknown }).React = React; // the drawn page is built without its own React import, as in storeEntry.seed.test.tsx

const title = (html: string) => (/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const arabicLetters = /[\u0600-\u06ff]/;

describe("a store page is drawn in the language of its address", () => {
  for (const { path } of storeSeoPages(null)) {
    it(path, () => {
      const at = path === "/" ? "/products" : path;
      const [ar, en, ur] = (["ar", "en", "ur"] as const).map(language => title(renderStorePage(at, null, language)));
      expect(ar).toMatch(arabicLetters);
      expect(en).not.toBe("");
      expect(en).not.toMatch(arabicLetters);
      expect(ur).toMatch(arabicLetters);
      expect(ur).not.toBe(ar);
    });
  }
});
