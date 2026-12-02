// The master plan's villa-type data palette: one fixed colour per house model, the key the owner's own dashboard uses, plus the plan's outline and badge
// ink. These are data colours on a drawing, not interface chrome, so they are not tokens; each line carries the design rules' mark with its reason.
export const VILLA_TYPE_PALETTE = ["#91bed7", "#c1dae9", "#86c6c3", "#57b3af", "#ffca73", "#ef9999", "#ac9bc8"]; // design-rules: allow hardcoded-colour — villa-type data palette of the plan, one colour per model
/** The colour of the n-th model: the palette, then evenly spaced hues for more models than the palette holds. */
export const villaTypeColour = (index: number) => VILLA_TYPE_PALETTE[index] ?? `hsl(${(index * 137.508) % 360} 50% 74%)`; // design-rules: allow hardcoded-colour — generated hue for a model beyond the fixed palette
export const VILLA_NO_TYPE_FILL = "#e1e5e9"; // design-rules: allow hardcoded-colour — fill of a villa whose model is unknown on the data palette
export const VILLA_OUTLINE = "#596979"; // design-rules: allow hardcoded-colour — outline of a villa shape on the drawing
export const VILLA_BADGE_INK = "#102536"; // design-rules: allow hardcoded-colour — ink of a villa number drawn over a status badge
