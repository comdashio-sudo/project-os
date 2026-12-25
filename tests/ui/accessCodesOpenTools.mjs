// QA runner only: the same code with every tool open, to photograph a code that works before any tool has really opened
import { readFileSync, writeFileSync } from "node:fs";
const file = "shared/storeCatalog.ts"; let text = readFileSync(file, "utf8");
const before = text;
text = text.replace(/export const OWN_FILE_CLOSED: readonly string\[\] = \[[\s\S]*?\n\];/, "export const OWN_FILE_CLOSED: readonly string[] = [];")
  .replace(/export const OWN_FILE_CLOSED_PERIODS: ([^=]+) = \{[\s\S]*?\n\};/, "export const OWN_FILE_CLOSED_PERIODS: $1 = {};");
if (text === before || !text.includes("OWN_FILE_CLOSED: readonly string[] = [];") || !/PERIODS: .* = \{\};/.test(text)) throw new Error("not replaced");
writeFileSync(file, text);
