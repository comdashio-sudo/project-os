// Q-74 (6): a villa's number is drawn only where it can be read. 1,230 texts at the fitted size are a smear, so below the threshold nothing is drawn, and the
// person is told so, can ask for a villa by number, and has a button that zooms to the level where the numbers show.
/** A villa is wide enough for its number when it is at least this many screen pixels across. */
export const LABEL_MIN_PX = 14;
const FALLBACK_SVG_PX = 1000;

/** The screen width of a shape of `boxWidth` drawing units, with the plan fitted into `svgPx` pixels and zoomed to `percent`. */
export function screenWidthOf(boxWidth: number, geometryWidth: number, svgPx: number, percent: number): number {
  if (!(geometryWidth > 0)) return 0;
  return boxWidth * ((svgPx > 0 ? svgPx : FALLBACK_SVG_PX) / geometryWidth) * (percent / 100);
}

export function numbersVisible(boxWidth: number, geometryWidth: number, svgPx: number, percent: number): boolean {
  return screenWidthOf(boxWidth, geometryWidth, svgPx, percent) >= LABEL_MIN_PX;
}

/** The zoom (whole percent, a multiple of 25, at most 800) at which a typical villa (the median width) is wide enough for its number. */
export function zoomForNumbers(boxWidths: number[], geometryWidth: number, svgPx: number): number {
  const sorted = boxWidths.filter(width => width > 0).sort((a, b) => a - b);
  if (!sorted.length || !(geometryWidth > 0)) return 200;
  const median = sorted[Math.floor(sorted.length / 2)]!;
  const atFit = screenWidthOf(median, geometryWidth, svgPx, 100);
  const percent = Math.ceil((LABEL_MIN_PX / atFit) * 100 / 25) * 25;
  return Math.min(800, Math.max(100, percent));
}


/** The text drawn in a villa: nothing below the threshold; the whole code when it fits at about 7 px a character; else the villa's own number. */
export function labelFor(code: string, number: number | null, screenPx: number): string | null {
  if (screenPx < LABEL_MIN_PX) return null;
  if (number === null || screenPx >= code.length * 7) return code;
  return String(number);
}

// Q-78 (2) (the owner, 29-11, after the live map: «the texts inside the small villas crowd and overlap»): what a villa shows is chosen by its size on screen —
// a very small villa only its colour; larger, its number; larger, the number and the progress; larger, the number, the progress and the step. Every line is at
// least MIN_TEXT_PX high and fits the villa's width whole (no letter cut, nothing over a neighbour); below that the hint and the tap say it.
/** The smallest text drawn inside a villa, in screen pixels. */
export const MIN_TEXT_PX = 9;
/** The largest, so a villa zoomed far in does not shout. */
export const MAX_TEXT_PX = 16;
/**
 * A character's advance as a share of the font size, and a line's height. Measured on the rendered map (the number line is bold): «149» at 11.4 px is 25.9 px
 * wide (0.76 a character), «100%» at 16 px is 46.8 px (0.73) — so 0.8 leaves room; Arabic is narrower still. The text keeps INNER of the villa's box.
 */
export const CHAR_WIDTH = 0.8;
export const LINE_HEIGHT = 1.2;
export const INNER = 0.9;
/** The step's name is cut at a word, never inside one, to at most this many characters (the tooltip and the panel give it whole). */
const STEP_CHARS = 22;

export type VillaDetailLevel = "colour" | "number" | "numberPercent" | "full";
export type VillaDetail = { level: VillaDetailLevel; fontPx: number; lines: string[] };

/** The step's name shortened at a word boundary to `max` characters (with «…»); a single long word is not cut — the line is then left out instead. */
export function shortStep(name: string, max = STEP_CHARS): string {
  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length <= max) return clean;
  const words = clean.split(" ");
  let out = "";
  for (const word of words) { if ((out ? out.length + 1 : 0) + word.length > max - 1) break; out = out ? `${out} ${word}` : word; }
  return out ? `${out}…` : clean;
}

/** The font (screen px) at which `lines` fit a box of `widthPx` × `heightPx`, at most MAX_TEXT_PX. */
const fontFor = (lines: string[], widthPx: number, heightPx: number) => {
  const longest = Math.max(...lines.map(line => line.length), 1);
  return Math.min(MAX_TEXT_PX, (heightPx * INNER) / (lines.length * LINE_HEIGHT), (widthPx * INNER) / (longest * CHAR_WIDTH));
};

/**
 * The richest text a villa of `widthPx` × `heightPx` screen pixels can hold with every line at least MIN_TEXT_PX and whole. The villa's code is used when
 * it fits, else its own number. `percent` and `step` are left out when not known (a villa with no progress shows its number only).
 */
export function villaDetail(input: { widthPx: number; heightPx: number; code: string; number: number | null; percent?: number | null; step?: string | null }): VillaDetail {
  const { widthPx, heightPx } = input;
  const names = input.number === null || String(input.number) === input.code ? [input.code] : [input.code, String(input.number)];
  const percent = input.percent === null || input.percent === undefined || !Number.isFinite(input.percent) ? null : `${Math.round(input.percent)}%`;
  const step = input.step ? shortStep(input.step) : null;
  const tries: Array<{ level: VillaDetailLevel; lines: (name: string) => string[] }> = [];
  if (percent !== null && step) tries.push({ level: "full", lines: name => [name, step, percent] });
  if (percent !== null) tries.push({ level: "numberPercent", lines: name => [name, percent] });
  tries.push({ level: "number", lines: name => [name] });
  for (const attempt of tries) for (const name of names) {
    const lines = attempt.lines(name);
    const fontPx = fontFor(lines, widthPx, heightPx);
    if (fontPx >= MIN_TEXT_PX) return { level: attempt.level, fontPx, lines };
  }
  return { level: "colour", fontPx: 0, lines: [] };
}

/**
 * The «zoom to where numbers show» target: the lowest zoom (whole percent, a multiple of 25, from 100 to 800) at which a typical villa (the median box)
 * holds its number at MIN_TEXT_PX or more — so the jump lands where the numbers are readable and do not overlap, not further.
 */
export function zoomForReadableNumbers(boxes: Array<{ width: number; height: number }>, geometryWidth: number, svgPx: number, code = "0000"): number {
  const sorted = boxes.filter(box => box.width > 0 && box.height > 0).sort((a, b) => Math.min(a.width, a.height) - Math.min(b.width, b.height));
  if (!sorted.length || !(geometryWidth > 0)) return 200;
  const median = sorted[Math.floor(sorted.length / 2)]!;
  for (let percent = 100; percent <= 800; percent += 25) {
    const widthPx = screenWidthOf(median.width, geometryWidth, svgPx, percent); const heightPx = screenWidthOf(median.height, geometryWidth, svgPx, percent);
    if (villaDetail({ widthPx, heightPx, code, number: null }).level !== "colour") return percent;
  }
  return 800;
}

/** Q-90 (2): the smallest a selected villa's number is written at, whatever its size on screen: the villa the person tapped always says which it is. */
export const SELECTED_TEXT_PX = 13;
/**
 * Q-90 (2): what a villa writes once its state is known. A selected (or picked) villa whose box is too small for any text still shows its number, at
 * SELECTED_TEXT_PX; one whose text is smaller than that is raised to it. Every label carries a halo in the opposite ink (white text: a dark halo; dark
 * text: a light one) so it reads over the selection's thick outline, the type hatching and a neighbour's colour at any zoom.
 */
export function villaLabel(detail: VillaDetail, o: { selected: boolean; code: string; ink: "light" | "dark" }): (VillaDetail & { halo: string; haloPx: number }) | null {
  const halo = o.ink === "light" ? "var(--map-progress-ink-0)" : "var(--card)";
  let shown = detail;
  if (o.selected && shown.level === "colour") shown = { level: "number", fontPx: SELECTED_TEXT_PX, lines: [o.code] };
  else if (o.selected && shown.fontPx < SELECTED_TEXT_PX) shown = { ...shown, fontPx: SELECTED_TEXT_PX };
  if (shown.level === "colour") return null;
  return { ...shown, halo, haloPx: Math.max(2, Math.round(shown.fontPx * 0.22 * 10) / 10) };
}
