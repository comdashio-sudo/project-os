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
