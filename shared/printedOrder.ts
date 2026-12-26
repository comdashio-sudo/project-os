/* Where the words and figures of a right-to-left line stand once printed. Reading the text back never shows a swap: «3/5 ÷ 1/2» was right in the file and printed as «1/2 ÷ 3/5» (2026-12-26).
   This is the part of the Unicode bidirectional algorithm that a line of ours needs (W1 to W7, N1, N2, I1, I2, L2, and isolates as one neutral); no embeddings or overrides, which none of our files writes. */
const RTL = /[\u0590-\u05FF\u0600-\u0605\u0608\u060B\u060D\u061B-\u064A\u066D-\u066F\u0671-\u06D5\u06E5-\u06EF\u06FA-\u07FF\u200F\uFB1D-\uFDFF\uFE70-\uFEFC]/, LTR = /[A-Za-z\u00AA\u00B5\u00BA\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02B8\u200E]/;
type Kind = "L" | "R" | "AL" | "EN" | "AN" | "ES" | "ET" | "CS" | "NSM" | "BN" | "ON";
const kind = (c: string): Kind => /[0-9²³¹\u2070-\u2089\u06F0-\u06F9]/.test(c) ? "EN" : /[\u0660-\u0669\u066B\u066C]/.test(c) ? "AN" : /[\u064B-\u065F\u0670\u0300-\u036F]/.test(c) ? "NSM" : c === "\u061C" ? "AL" : c === "\u200F" ? "R" : RTL.test(c) ? "AL" : LTR.test(c) ? "L" : /[+\-\u2212]/.test(c) ? "ES" : /[#$%\u00A2-\u00A5°±\u066A\u2030\u20A0-\u20CF]/.test(c) ? "ET" : /[,./:\u00A0\u060C\u2044]/.test(c) ? "CS" : /[\u200B-\u200D\u2060\uFEFF]/.test(c) ? "BN" : "ON";

/** The line's characters as they stand from left to right, in a line whose direction is right to left (or left to right). An isolate (or a <bdi>, written \u2068…\u2069) is one thing to the words around it. */
function seats(chars: string[], rtl: boolean, start = 0): number[] {
  const base: Kind = rtl ? "R" : "L", at = rtl ? 1 : 0, items: (string | number[])[] = [], place: number[] = [];
  for (let i = 0; i < chars.length; i += 1) {
    if (!/[\u2066-\u2068]/.test(chars[i])) { items.push(chars[i]); place.push(start + i); continue; }
    let deep = 1, z = i + 1; for (; z < chars.length && deep; z += 1) deep += /[\u2066-\u2068]/.test(chars[z]) ? 1 : chars[z] === "\u2069" ? -1 : 0;
    const inside = chars.slice(i + 1, deep ? z : z - 1); let hold = 0; const first = inside.find(c => { if (/[\u2066-\u2068]/.test(c)) hold += 1; else if (c === "\u2069") hold -= 1; return !hold && ["L", "R", "AL"].includes(kind(c)); });
    place.push(start + i); items.push(seats(inside, chars[i] === "\u2067" || chars[i] === "\u2068" && first !== undefined && kind(first) !== "L", start + i + 1)); i = z - 1;
  }
  const t: Kind[] = items.map(c => typeof c === "string" ? kind(c) : "ON"), on = items.map((_, i) => i).filter(i => t[i] !== "BN"), sure = (k: Kind) => k === "L" || k === "R" || k === "AL";
  let last: Kind = base; on.forEach(i => { if (t[i] === "NSM") t[i] = typeof items[i] === "string" ? last : "ON"; last = t[i]; }); // W1
  last = base; on.forEach(i => { if (sure(t[i])) last = t[i]; else if (t[i] === "EN" && last === "AL") t[i] = "AN"; }); on.forEach(i => { if (t[i] === "AL") t[i] = "R"; }); // W2, W3
  on.forEach((i, n) => { const a = t[on[n - 1]], b = t[on[n + 1]]; if (t[i] === "ES" && a === "EN" && b === "EN") t[i] = "EN"; else if (t[i] === "CS" && a === b && (a === "EN" || a === "AN")) t[i] = a; }); // W4
  for (let n = 0; n < on.length; n += 1) if (t[on[n]] === "ET") { let z = n; while (t[on[z]] === "ET") z += 1; const near = t[on[n - 1]] === "EN" || t[on[z]] === "EN"; for (let k = n; k < z; k += 1) t[on[k]] = near ? "EN" : "ON"; n = z - 1; } // W5, W6
  on.forEach(i => { if (t[i] === "ES" || t[i] === "CS") t[i] = "ON"; }); // W6
  last = base; on.forEach(i => { if (t[i] === "L" || t[i] === "R") last = t[i]; else if (t[i] === "EN" && last === "L") t[i] = "L"; }); // W7
  const side = (k?: Kind): Kind => k === undefined ? base : k === "L" ? "L" : "R";
  const pairs: [number, number][] = [], opened: { c: string; n: number }[] = []; on.forEach((i, n) => { const c = items[i]; if (t[i] !== "ON" || typeof c !== "string") return; const k = "([{".indexOf(c), z = ")]}".indexOf(c); if (k >= 0) opened.push({ c: ")]}"[k], n }); else if (z >= 0) for (let q = opened.length - 1; q >= 0; q -= 1) if (opened[q].c === c) { pairs.push([opened[q].n, n]); opened.length = q; break; } });
  for (const [from, to] of pairs.sort((x, y) => x[0] - y[0])) { const within = on.slice(from + 1, to).map(i => t[i]).filter(k => k !== "ON").map(side); let before: "R" | "L" = base as "R" | "L"; for (let n = from - 1; n >= 0; n -= 1) if (t[on[n]] !== "ON") { before = side(t[on[n]]) as "R" | "L"; break; } if (within.length) t[on[from]] = t[on[to]] = within.includes(base) ? base : before; } // N0
  for (let n = 0; n < on.length; n += 1) if (t[on[n]] === "ON") { let z = n; while (z < on.length && t[on[z]] === "ON") z += 1; const a = side(t[on[n - 1]]), b = side(t[on[z]]); for (let k = n; k < z; k += 1) t[on[k]] = a === b ? a : base; n = z - 1; } // N1, N2
  const level = t.map(k => k === "BN" ? -1 : k === "R" ? 1 : k === "L" ? (rtl ? 2 : 0) : 2); level.forEach((l, i) => { if (l < 0) level[i] = i ? level[i - 1] : at; }); // I1, I2
  const seat = items.map((_, i) => i); for (let l = 2; l > 0; l -= 1) for (let i = 0; i < seat.length; i += 1) if (level[seat[i]] >= l) { let z = i; while (z < seat.length && level[seat[z]] >= l) z += 1; seat.splice(i, z - i, ...seat.slice(i, z).reverse()); i = z; } // L2
  return seat.flatMap(i => { const item = items[i]; return typeof item === "string" ? [place[i]] : item; });
}
/** The line as an eye meets it from left to right. */
export const printed = (line: string, rtl = true): string => { const chars = Array.from(line); return seats(chars, rtl).map(i => chars[i]).join("").replace(/[\u200B-\u200F\u061C\u2060\u2066-\u2069]/g, ""); };
/** Neighbours of an Arabic line (two figures, two Latin words, one of each) with a sign or an Arabic comma between them, printed the wrong way round: [["3⁄5", "1⁄2"]] for «3⁄5 ÷ 1⁄2». Empty when the line reads as written. */
export function swaps(line: string): [string, string][] {
  const chars = Array.from(line), at = new Map(seats(chars, true).map((i, x) => [i, x])), items: { text: string; from: number; to: number }[] = [], out: [string, string][] = [];
  const word = /[0-9A-Za-z\u0660-\u0669]/, inner = /[.,/:%°٪⁄@_#&'\u200E\-]/;
  for (let i = 0; i < chars.length; i += 1) if (word.test(chars[i])) { let z = i; while (z + 1 < chars.length && (word.test(chars[z + 1]) || inner.test(chars[z + 1]) && chars.slice(z + 1).findIndex(c => word.test(c)) === chars.slice(z + 1).findIndex(c => !inner.test(c)) && word.test(chars[z + 1 + chars.slice(z + 1).findIndex(c => !inner.test(c))] ?? ""))) z += 1; items.push({ text: chars.slice(i, z + 1).join("").replace(/\u200E/g, ""), from: i, to: z }); i = z; }
  items.forEach((b, n) => { const a = items[n - 1]; if (!a) return; const gap = chars.slice(a.to + 1, b.from).join(""); if (/[\u0621-\u064A]/.test(gap) || !/[،؛•|·÷×+−=<>]|\s[-–]\s/.test(gap)) return; if (at.get(b.from)! > at.get(a.from)!) out.push([a.text, b.text]); });
  return out;
}
/** The paragraphs of a Word file made without squeezing, as the tools here make them. */
export const paragraphs = (docx: Uint8Array): string[] => { const text = new TextDecoder().decode(docx); return text.split("</w:p>").map(p => Array.from(p.matchAll(/<w:t(?: [^>]*)?>([^<]*)</g)).map(m => m[1]).join("").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&")).filter(Boolean); };
