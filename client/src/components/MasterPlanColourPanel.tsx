// Q-8 (b): what the drawing is coloured by — the plan's own unit status, or a PMC activity's site status per villa — with the block and model filters, the key
// with a count per colour, and the PNG export of the coloured drawing.
import React from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { Select } from "@/components/ds";
import { QC_KEYS, SITE_COLOUR, SITE_KEYS, type ColourKey } from "@/lib/masterPlanColouring";

const text = {
  ar: {
    colourBy: "التلوين حسب", planStatus: "حالة الوحدة في الخطة", villaProgress: "إنجاز الفيلا الكلي", block: "البلوك", model: "النموذج", phase: "المرحلة", all: "الكل", exportPng: "تصدير PNG", exportPdf: "تصدير PDF للطباعة", exporting: "جارٍ تجهيز الملف…", exportWhole: "يُصدَّر المخطط كاملًا بكل الأرقام وإطارات البلوكات والمفتاح، أيًّا كان التكبير على الشاشة.", card: "بطاقة الفيلا",
    rule: "تُطابَق الوحدة مع الفيلا برقمها في الرمز (\u2066V-04\u2069 ← الفيلا 4).", noSource: "تعذّر تحميل حالات الموقع؛ التلوين بحالة الوحدة في الخطة.",
    source: "المصدر", site: "الموقع", qc: "استلام QC",
    keys: { NOT_STARTED: "لم يبدأ", IN_PROGRESS: "قيد التنفيذ", UNDER_REVIEW: "مكتمل · بانتظار المراجعة", COMPLETE: "مكتمل", RECEIVED: "مستلم", NOT_RECEIVED: "غير مستلم", NOT_IN_MODEL: "ليس في نموذج الفيلا", NOT_MATCHED: "بلا فيلا مطابقة" },
  },
  en: {
    colourBy: "Colour by", planStatus: "Unit status in the plan", villaProgress: "The villa's overall progress", block: "Block", model: "Model", phase: "Phase", all: "All", exportPng: "Export PNG", exportPdf: "Export PDF for print", exporting: "Preparing the file…", exportWhole: "The whole plan is exported with every number, the block frames and the key, whatever the zoom on screen.", card: "Villa card",
    rule: "A unit is matched to a villa by the number in its code (V-04 → villa 4).", noSource: "Site statuses could not be loaded; colouring by the plan's unit status.",
    source: "Source", site: "Site", qc: "QC receipt",
    keys: { NOT_STARTED: "Not Started", IN_PROGRESS: "On Progress", UNDER_REVIEW: "Done · awaiting review", COMPLETE: "Done", RECEIVED: "Received", NOT_RECEIVED: "Not received", NOT_IN_MODEL: "Not in the villa's model", NOT_MATCHED: "No matching villa" },
  },
  ur: {
    colourBy: "رنگ بلحاظ", planStatus: "منصوبے میں یونٹ کی حالت", villaProgress: "ولا کی مجموعی پیش رفت", block: "بلاک", model: "ماڈل", phase: "مرحلہ", all: "سب", exportPng: "PNG برآمد کریں", exportPdf: "پرنٹ کے لیے PDF برآمد کریں", exporting: "فائل تیار ہو رہی ہے…", exportWhole: "پورا نقشہ ہر نمبر، بلاک کے فریم اور کنجی کے ساتھ برآمد ہوتا ہے، اسکرین پر زوم جو بھی ہو۔", card: "ولا کارڈ",
    rule: "یونٹ کو اس کے کوڈ کے نمبر سے ولا سے ملایا جاتا ہے (\u2066V-04\u2069 ← ولا 4)۔", noSource: "سائٹ کی حالتیں لوڈ نہیں ہو سکیں؛ منصوبے کی یونٹ حالت سے رنگ۔",
    source: "ماخذ", site: "سائٹ", qc: "QC وصولی",
    keys: { NOT_STARTED: "شروع نہیں", IN_PROGRESS: "جاری", UNDER_REVIEW: "زیر جائزہ", COMPLETE: "مکمل", RECEIVED: "وصول", NOT_RECEIVED: "وصول نہیں", NOT_IN_MODEL: "ولا کے ماڈل میں نہیں", NOT_MATCHED: "مطابق ولا نہیں" },
  },
};
export const useColourText = () => pickLanguage(useLanguage().language, text);


export function MasterPlanColourPanel(props: {
  /** the one item the drawing is coloured by (the filter bar above holds the chosen items; colouring by an item needs exactly one) */
  activityCode: string;
  source: "site" | "qc";
  onSource: (source: "site" | "qc") => void;
  counts: Record<ColourKey, number> | null;
  failed: boolean;
  /** Q-83 (3): the whole plan as a page for print, PNG or PDF (drawingExport.ts) */
  onExport: (format: "png" | "pdf") => void;
  exporting?: boolean;
  /** what the last export made (its size and how many villas carry their number), or why it failed */
  exportNote?: string | null;
  /** Q-83 (2): a PMC project's drawing is coloured by each villa's progress when no activity is chosen (a PMC villa has no status in the plan) */
  byProgress?: boolean;
}) {
  const t = useColourText();
  return (
    <div className="space-y-2 rounded-lg bg-muted p-3" data-colour-panel>
      <div className="flex flex-wrap items-end gap-2">
        {props.activityCode ? (
          <label className="flex flex-col text-xs">{t.source}
            <Select className="mt-1" aria-label={t.source} value={props.source} onValueChange={value => props.onSource(value === "qc" ? "qc" : "site")} options={[{ value: "site", label: t.site }, { value: "qc", label: t.qc }]} />
          </label>
        ) : null}
        <button type="button" className="min-h-[44px] rounded-lg border border-border bg-card px-3 text-sm disabled:opacity-60" disabled={props.exporting} data-export="png" onClick={() => props.onExport("png")}>{t.exportPng}</button>
        <button type="button" className="min-h-[44px] rounded-lg border border-border bg-card px-3 text-sm disabled:opacity-60" disabled={props.exporting} data-export="pdf" onClick={() => props.onExport("pdf")}>{t.exportPdf}</button>
      </div>
      <p className="text-xs text-muted-foreground">{t.exportWhole}</p>
      {props.exporting ? <p role="status" className="text-xs" data-export-state="busy">{t.exporting}</p> : props.exportNote ? <p role="status" className="text-xs" data-export-state="done">{props.exportNote}</p> : null}
      {props.failed ? <p role="note" className="text-xs text-warning-soft-foreground">{t.noSource}</p> : null}
      {props.activityCode && props.counts ? (
        <>
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label={t.colourBy} data-colour-key>
            {(props.source === "qc" ? QC_KEYS : SITE_KEYS).filter(key => key !== "NOT_MATCHED" || props.counts![key] > 0).map(key => (
              <li key={key} className="flex items-center gap-1" data-key={key}>
                <span aria-hidden="true" className="inline-block h-3 w-3 rounded-sm ring-1 ring-muted-foreground" style={{ background: SITE_COLOUR[key] }} />
                {t.keys[key]}: <b data-count>{props.counts![key]}</b>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">{t.rule}</p>
        </>
      ) : null}
    </div>
  );
}

/** The coloured drawing as a PNG: the SVG with its fills resolved to real colours (a canvas does not read CSS variables); a picture from another origin is left out. */
/** The drawing's canvas with a white band added under it that carries the lines (the filters applied), wrapped to the width, right-to-left when the text is Arabic. */
export function withNoteBand(canvas: HTMLCanvasElement, note: readonly string[]): HTMLCanvasElement {
  const fontSize = Math.max(22, Math.round(canvas.width / 70)); const pad = Math.round(fontSize * 0.8); const lineHeight = Math.round(fontSize * 1.5);
  const probe = document.createElement("canvas").getContext("2d")!; probe.font = `${fontSize}px sans-serif`;
  const text = note.join("  ·  "); const rtl = /[\u0600-\u06FF]/.test(text);
  const lines: string[] = []; let current = "";
  for (const word of text.split(/\s+/)) { const next = current ? `${current} ${word}` : word; if (current && probe.measureText(next).width > canvas.width - 2 * pad) { lines.push(current); current = word; } else current = next; }
  if (current) lines.push(current);
  const out = document.createElement("canvas"); out.width = canvas.width; out.height = canvas.height + lines.length * lineHeight + 2 * pad;
  const context = out.getContext("2d")!;
  context.fillStyle = "white"; context.fillRect(0, 0, out.width, out.height); context.drawImage(canvas, 0, 0);
  context.fillStyle = "gainsboro"; context.fillRect(0, canvas.height, out.width, 2);
  context.fillStyle = "black"; context.font = `${fontSize}px sans-serif`; context.textBaseline = "top"; context.direction = rtl ? "rtl" : "ltr"; context.textAlign = rtl ? "right" : "left";
  lines.forEach((line, index) => context.fillText(line, rtl ? out.width - pad : pad, canvas.height + pad + index * lineHeight));
  return out;
}

export async function exportDrawingPng(svg: SVGSVGElement, fileName: string, note: readonly string[] = []): Promise<void> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const originals = Array.from(svg.querySelectorAll("polygon, polyline, line, circle, rect, text"));
  Array.from(clone.querySelectorAll("polygon, polyline, line, circle, rect, text")).forEach((node, index) => {
    const style = getComputedStyle(originals[index]!);
    node.setAttribute("fill", style.fill); node.setAttribute("stroke", style.stroke);
  });
  // an SVG drawn as a picture loads nothing it links to: the plan's picture is drawn on the canvas first (a local file only), the shapes over it
  for (const image of Array.from(clone.querySelectorAll("image"))) image.remove();
  const source = svg.querySelector("image");
  const sourceHref = source?.getAttribute("href") ?? "";
  const [viewX, viewY, width, height] = (svg.getAttribute("viewBox") ?? "0 0 1 1").split(/\s+/).map(Number);
  const scale = 2000 / Math.max(width!, height!);
  clone.setAttribute("width", String(Math.round(width! * scale))); clone.setAttribute("height", String(Math.round(height! * scale)));
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: "image/svg+xml" }));
  try {
    const picture = new Image();
    await new Promise<void>((resolve, reject) => { picture.onload = () => resolve(); picture.onerror = () => reject(new Error("svg")); picture.src = url; });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width! * scale); canvas.height = Math.round(height! * scale);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "white"; context.fillRect(0, 0, canvas.width, canvas.height);
    if (source && /^(blob:|data:)/.test(sourceHref)) {
      const plan = new Image();
      const loaded = await new Promise<boolean>(resolve => { plan.onload = () => resolve(true); plan.onerror = () => resolve(false); plan.src = sourceHref; });
      if (loaded) {
        // the picture sits at (0, 0) in drawing units with the size given on the element; the export shows the part in view, at the canvas scale
        const toPixels = plan.naturalWidth / Number(source.getAttribute("width") || plan.naturalWidth);
        context.globalAlpha = 1;
        context.drawImage(plan, viewX! * toPixels, viewY! * toPixels, width! * toPixels, height! * toPixels, 0, 0, canvas.width, canvas.height);
      }
    }
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    // Q-108: the picture says what it shows — the matching count and every chosen filter are written on a band under it
    const out = note.length ? withNoteBand(canvas, note) : canvas;
    const png = await new Promise<Blob>((resolve, reject) => out.toBlob(blob => (blob ? resolve(blob) : reject(new Error("png"))), "image/png"));
    const link = document.createElement("a");
    link.href = URL.createObjectURL(png); link.download = fileName; document.body.appendChild(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  } finally {
    URL.revokeObjectURL(url);
  }
}
