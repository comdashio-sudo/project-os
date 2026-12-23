// Q-76 batch 1 (the owner, 29-11: «the map is not acceptable as a final result»; adviser's row 78): the master plan as a site map — every block in a light
// frame with «Block N · X villas» under it, each villa's number drawn inside it when it fits, its colour a nine-step green of its progress («no data» a
// separate grey), the exact figure on hover and on tap, and a colour key under the map with the total. The map fills the width of the screen. Read only:
// it draws the saved drawing's linked shapes and the villas the page already loads; the linking itself (Q-74) is untouched.
import { activityItemLabel, visibleActivityCode } from "@shared/activityCodes";
import { Select } from "@/components/ds";
import { formatDate } from "@/components/ds/format";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useDismiss } from "@/hooks/useDismiss";
import { VillaBlockTable } from "@/components/VillaBlockTable";
import { ChevronLeft, ChevronRight, Download, Maximize2, Printer, X } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage, type Language } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { useCan } from "@/lib/permissions";
import { useLocation } from "wouter";
import { useSearch as useAddressSearch } from "wouter/use-browser-location";
import { unitNumberOf } from "@/lib/masterPlanColouring";
import { VillaBoq } from "@/components/VillaBoq";
import { exportDrawingPng } from "@/components/MasterPlanColourPanel";
import { SectionMessage } from "@/components/SectionResilience";
import { PanZoomControls, usePanZoom } from "@/components/PanZoomMap";
import { PlanFilterBar, VillaStatusBar, buildBadges, usePlanFilterText } from "@/components/PlanFilterBar";
import { EMPTY_FILTERS, activeCount, carriesItems, itemsClass, loadFilters, readFilters, saveFilters, unavailableReasons, type SiteFilters } from "@/lib/siteMapFilters";

/** The "all" choice of a filter list: the list component cannot hold an empty value. */
const ALL_CHOICES = "__all";
import {
  NO_DATA_FILL, NO_DATA_TEXT, PROGRESS_CLASSES, PROGRESS_FILL, PROGRESS_STEPS, PROGRESS_TEXT, blockFrames, classOf, isLate, centreOf, progressStep, siteBounds, siteTotals, siteVillas, villaSize,
  type ProgressClass, type SiteVilla,
} from "@/lib/masterPlanSiteMap";

const text = {
  ar: {
    title: "خريطة الإنجاز", hint: "كل فيلا بلون نسبة إنجازها، وكل بلوك في إطاره. المس فيلا لتفاصيلها.", block: (code: string, count: number) => `${blockName("ar", code)} · ${count} فيلا`,
    villa: "فيلا", model: "النموذج", progress: "الإنجاز", noData: "لا بيانات", classes: { notStarted: "لم تبدأ", inProgress: "قيد التنفيذ", complete: "مكتملة", noData: "لا بيانات" } as Record<ProgressClass, string>, late: "متأخرة عن خطتها", behind: (points: string) => `متأخرة عن خطتها بـ ${points} نقطة`, noPlan: "لا خطة أساس بعد: لا تُعرف المتأخرة",
    total: (villas: number, overall: number | null, of?: number) => `${villas}${of && of > villas ? ` من ${of} فيلا على الخريطة` : " فيلا"} · الإنجاز الكلي ${overall === null ? "—" : ltr(`${overall}%`)}`, key: "مفتاح الألوان", scale: "تدرج الإنجاز",
    png: "تصدير صورة PNG", zoom: { zoomIn: "تكبير", zoomOut: "تصغير", reset: "ملاءمة الشاشة", slider: "مستوى التكبير" }, zoomHint: "كبّر لترى أرقام الفلل", badges: "تلوين الفلل حسب النوع", clean: "عرض فقط", close: "إغلاق العرض", print: "طباعة", chosen: (number: string, block: string, model: string, percent: string) => `فيلا ${number} · ${block} · النموذج ${model} · الإنجاز ${percent}`, map: "خريطة إنجاز الفلل",
  },
  en: {
    title: "Progress map", hint: "Each villa in the colour of its progress, each block in its frame. Tap a villa for its details.", block: (code: string, count: number) => `${blockName("en", code)} · ${count} villas`,
    villa: "Villa", model: "Model", progress: "Progress", noData: "No data", classes: { notStarted: "Not Started", inProgress: "On Progress", complete: "Done", noData: "No data" } as Record<ProgressClass, string>, late: "Behind its plan", behind: (points: string) => `behind its plan by ${points} points`, noPlan: "No baseline yet: late villas are not known",
    total: (villas: number, overall: number | null, of?: number) => `${villas}${of && of > villas ? ` of ${of} villas on the map` : " villas"} · overall progress ${overall === null ? "—" : `${overall}%`}`, key: "Colour key", scale: "Progress scale",
    png: "Export PNG image", zoom: { zoomIn: "Zoom in", zoomOut: "Zoom out", reset: "Fit to screen", slider: "Zoom level" }, zoomHint: "Zoom in to see the villa numbers", badges: "Villa type on the map", clean: "View only", close: "Close the view", print: "Print", chosen: (number: string, block: string, model: string, percent: string) => `Villa ${number} · ${block} · model ${model} · progress ${percent}`, map: "Villa progress map",
  },
  ur: {
    title: "پیش رفت کا نقشہ", hint: "ہر ولا اپنی پیش رفت کے رنگ میں، ہر بلاک اپنے فریم میں۔ تفصیل کے لیے ولا کو چھوئیں۔", block: (code: string, count: number) => `${blockName("ur", code)} · ${count} ولاز`,
    villa: "ولا", model: "ماڈل", progress: "پیش رفت", noData: "کوئی ڈیٹا نہیں", classes: { notStarted: "شروع نہیں", inProgress: "جاری", complete: "مکمل", noData: "کوئی ڈیٹا نہیں" } as Record<ProgressClass, string>, late: "اپنے منصوبے سے پیچھے", behind: (points: string) => `اپنے منصوبے سے ${points} پوائنٹ پیچھے`, noPlan: "ابھی بیس لائن نہیں: پیچھے رہ جانے والے معلوم نہیں",
    total: (villas: number, overall: number | null, of?: number) => `${of && of > villas ? `${of} میں سے ${villas} ولاز نقشے پر` : `${villas} ولاز`} · مجموعی پیش رفت ${overall === null ? "—" : ltr(`${overall}%`)}`, key: "رنگوں کی کلید", scale: "پیش رفت کا درجہ",
    png: "PNG تصویر برآمد کریں", zoom: { zoomIn: "بڑا کریں", zoomOut: "چھوٹا کریں", reset: "اسکرین پر فٹ", slider: "زوم کی سطح" }, zoomHint: "ولا نمبر دیکھنے کے لیے بڑا کریں", badges: "نقشے پر ولا کی قسم", clean: "صرف دیکھیں", close: "منظر بند کریں", print: "پرنٹ", chosen: (number: string, block: string, model: string, percent: string) => `ولا ${number} · ${block} · ماڈل ${model} · پیش رفت ${percent}`, map: "ولاز کی پیش رفت کا نقشہ",
  },
};

/** Bidi isolation inside one string (an SVG text has no <bdi>): a block code or a figure keeps its own direction inside Arabic or Urdu. */
const isolate = (value: string) => `\u2068${value}\u2069`;
const ltr = (value: string) => `\u2066${value}\u2069`;

/** A code that already says it is a block («BLK 33», «Block 7», «بلوك 3») is shown as it is, otherwise «Block N» in the page's language (as Q-62). */
function blockName(language: Language, code: string) {
  if (/^(?:blk|block|بلوك|بلاک)(?:\s|-|\d|$)/i.test(code.trim())) return isolate(code);
  return pickLanguage(language, { ar: `بلوك ${isolate(code)}`, en: `Block ${code}`, ur: `بلاک ${isolate(code)}` });
}

const SCOPE_STEP: Record<ProgressClass, number | null> = { notStarted: 0, inProgress: 4, complete: 8, noData: null };
// the colour follows the filter's scope: the chosen items when there are any (three flat colours, the key's own), else the villa's weighted progress (nine steps)
const fillOf = (villa: SiteVilla) => { if (villa.scope) { const at = SCOPE_STEP[villa.scope]; return at === null ? NO_DATA_FILL : PROGRESS_FILL[at]; } const step = progressStep(villa.percent); return step === null || villa.state === "noData" ? NO_DATA_FILL : PROGRESS_FILL[step]; };
const inkOf = (villa: SiteVilla) => { if (villa.scope) { const at = SCOPE_STEP[villa.scope]; return at === null ? NO_DATA_TEXT : PROGRESS_TEXT[at]; } const step = progressStep(villa.percent); return step === null || villa.state === "noData" ? NO_DATA_TEXT : PROGRESS_TEXT[step]; };
const CLASS_SWATCH: Record<ProgressClass, string> = { notStarted: PROGRESS_FILL[0], inProgress: PROGRESS_FILL[4], complete: PROGRESS_FILL[8], noData: NO_DATA_FILL };

// owner's order 07-12: the map's lenses — the same villas coloured by what the person is asking: progress, the villa against its own plan, its type, its
// delivery phase. The key below the map follows the lens. «Against plan» only where the villa has a plan of its own (a baseline per item).
export type MapLens = "progress" | "variance" | "type" | "phase";
const VARIANCE_BANDS = [
  { id: "far", fits: (v: number) => v <= -20, fill: "var(--map-variance-0)", ink: "var(--map-variance-ink-0)", label: "≤ −20" },
  { id: "behind", fits: (v: number) => v > -20 && v <= -10, fill: "var(--map-variance-1)", ink: "var(--map-variance-ink-1)", label: "−20 … −10" },
  { id: "slight", fits: (v: number) => v > -10 && v < 0, fill: "var(--map-variance-2)", ink: "var(--map-variance-ink-2)", label: "−10 … 0" },
  { id: "on", fits: (v: number) => v >= 0 && v <= 10, fill: "var(--map-variance-3)", ink: "var(--map-variance-ink-3)", label: "0 … +10" },
  { id: "ahead", fits: (v: number) => v > 10, fill: "var(--map-variance-4)", ink: "var(--map-variance-ink-4)", label: "> +10" },
] as const;
const varianceBand = (villa: SiteVilla) => (typeof villa.againstPlan === "number" ? VARIANCE_BANDS.find(band => band.fits(villa.againstPlan as number)) ?? null : null);
/** Category colours (types, phases): data colours, the same in every theme; dark text reads on each. */
const CATEGORY_FILL = ["#91bed7", "#ffca73", "#86c6c3", "#ef9999", "#c1dae9", "#57b3af", "#ac9bc8", "#d6c48f"]; // design-rules: allow hardcoded-colour — category colours are data, the same in every theme
const categoryColours = (values: string[]) => new Map(values.map((value, index) => [value, CATEGORY_FILL[index] ?? `hsl(${(index * 137.508) % 360} 50% 74%)`])); // design-rules: allow hardcoded-colour — category colours are data
const LENS_TEXT = {
  ar: { title: "عدسة الخريطة", progress: ["نسبة الإنجاز", "الإنجاز الموزون لكل فيلا"], variance: ["الفرق عن المخطط", "فعلي الفيلا مقابل مخططها اليوم"], type: ["نوع الفيلا", "النموذج المعماري"], phase: ["مرحلة التسليم", "المرحلة أو المنطقة"],
    noVillaPlan: "لا مخطط على مستوى الفيلا في هذا المشروع؛ الانحراف الإجمالي من مخطط المشروع في الشريط أعلاه.", noData: "لا بيانات", none: "غير محدد",
    card: { log: "السجل", state: "الحالة", percent: "الإنجاز", last: "آخر تحديث", current: "البند الجاري", plan: "مقابل مخططها", open: "فتح بطاقة الفيلا", close: "إغلاق", never: "لا تحديث بعد", update: "تحديث الإنجاز", back: "العودة إلى الخريطة", copy: "نسخ الرابط", previous: "الفيلا السابقة", next: "الفيلا التالية", villa: "إنجاز الفيلا", block: (n: number) => `إنجاز البلوك (${n} فيلا)`, position: (i: number, n: number, block: string) => `${i} من ${n} في ${block}`, items: "البنود", weight: "الوزن", earned: "المنجز", date: "آخر تغيير", loading: "جارٍ تحميل البنود…", failed: "تعذّر تحميل البنود.", total: "المجموع" },
    states: { notStarted: "لم يبدأ", inProgress: "قيد التنفيذ", complete: "مكتمل", noData: "لا بيانات" }, scopeOne: "حالة البند المختار", scopeMany: (n: number) => `الحالة المجمّعة لـ ${n} بنود مختارة` },
  en: { title: "Map lens", progress: ["Progress", "Weighted progress of each villa"], variance: ["Against plan", "Villa actual against its plan today"], type: ["Villa type", "Architectural model"], phase: ["Delivery phase", "Phase or zone"],
    noVillaPlan: "No villa-level plan in this project; the overall variance from the project plan is in the strip above.", noData: "No data", none: "Not set",
    card: { log: "Log", state: "Status", percent: "Progress", last: "Last update", current: "Current item", plan: "Against its plan", open: "Open the villa card", close: "Close", never: "No update yet", update: "Update progress", back: "Back to map", copy: "Copy link", previous: "Previous villa", next: "Next villa", villa: "Villa progress", block: (n: number) => `Block progress (${n} villas)`, position: (i: number, n: number, block: string) => `${i} of ${n} in ${block}`, items: "Items", weight: "Weight", earned: "Earned", date: "Last change", loading: "Loading the items…", failed: "The items could not be loaded.", total: "Total" },
    states: { notStarted: "Not Started", inProgress: "On Progress", complete: "Done", noData: "No data" }, scopeOne: "Status of the chosen item", scopeMany: (n: number) => `Combined status of ${n} chosen items` },
  ur: { title: "نقشے کا لینس", progress: ["پیش رفت", "ہر ولا کی وزنی پیش رفت"], variance: ["منصوبے سے فرق", "ولا کی اصل بمقابلہ آج کا منصوبہ"], type: ["ولا کی قسم", "تعمیراتی ماڈل"], phase: ["حوالگی کا مرحلہ", "مرحلہ یا زون"],
    noVillaPlan: "اس منصوبے میں ولا کی سطح کا منصوبہ نہیں؛ مجموعی فرق اوپر کی پٹی میں ہے۔", noData: "ڈیٹا نہیں", none: "متعین نہیں",
    card: { log: "ریکارڈ", state: "حالت", percent: "پیش رفت", last: "آخری تازہ کاری", current: "جاری آئٹم", plan: "اپنے منصوبے کے مقابلے میں", open: "ولا کارڈ کھولیں", close: "بند کریں", never: "ابھی کوئی تازہ کاری نہیں", update: "پیش رفت اپ ڈیٹ کریں", back: "نقشے پر واپس", copy: "لنک کاپی کریں", previous: "پچھلا ولا", next: "اگلا ولا", villa: "ولا کی پیش رفت", block: (n: number) => `بلاک کی پیش رفت (${n} ولاز)`, position: (i: number, n: number, block: string) => `${block} میں ${n} میں سے ${i}`, items: "آئٹمز", weight: "وزن", earned: "حاصل", date: "آخری تبدیلی", loading: "آئٹمز لوڈ ہو رہے ہیں…", failed: "آئٹمز لوڈ نہیں ہو سکے۔", total: "کل" },
    states: { notStarted: "شروع نہیں", inProgress: "جاری", complete: "مکمل", noData: "ڈیٹا نہیں" }, scopeOne: "منتخب آئٹم کی حالت", scopeMany: (n: number) => `${n} منتخب آئٹمز کی مجموعی حالت` },
};

/** The width of the map on screen, so a number is drawn only where it can be read. */
function useWidth(ref: React.RefObject<HTMLElement | null>, fallback: number) {
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const read = () => setWidth(element.clientWidth || fallback);
    read();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(read);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, fallback]);
  return width;
}

/**
 * Owner's order 07-12 13:47: leaving the map for the progress update and coming back to the same villa, lens and filters (the zoom is kept by the
 * pan-zoom's own storage). Kept for this tab only, read once when the map comes back, then cleared.
 */
export type MapReturn = { villa: string; lens: MapLens; filters?: SiteFilters };
const returnKey = (tenantId: string, projectId: string) => `site-map-return:${tenantId}:${projectId}`;
export function keepMapReturn(tenantId: string, projectId: string, state: MapReturn) { try { sessionStorage.setItem(returnKey(tenantId, projectId), JSON.stringify(state)); } catch { /* no storage: the map opens as usual */ } }
export function takeMapReturn(tenantId: string, projectId: string): MapReturn | null {
  try { const raw = sessionStorage.getItem(returnKey(tenantId, projectId)); sessionStorage.removeItem(returnKey(tenantId, projectId)); const value = raw ? JSON.parse(raw) as MapReturn : null; return value && typeof value.villa === "string" ? value : null; } catch { return null; }
}

/** The map itself, from villas already put together (siteVillas): exported for the page and for tests. */
export function MasterPlanSiteMapView({ villas, language, fallbackWidth = 1000, initialModelColors = true, matchingIds, projectVillas, viewKey, cardHref, villaItems, initialLens, initialVilla, initialBlock, onUpdate, logHref, barExtra, exportNote }: { /** the lines written under the exported picture: the matching count and every chosen filter (Q-108) */ exportNote?: readonly string[]; villas: SiteVilla[]; language: Language; fallbackWidth?: number; initialModelColors?: boolean; matchingIds?: ReadonlySet<string>; projectVillas?: number; viewKey?: string; cardHref?: (villaNumber: string) => string; /** the villa's items with their weights, drawn inside its panel (the page supplies the read) */ villaItems?: (villaNumber: string) => React.ReactNode; initialLens?: MapLens; initialVilla?: string; /** «update progress» for this villa, given only to a person who may update */ onUpdate?: (villaNumber: string, lens: MapLens) => void; /** the villa's entries in the progress log (the concept's «السجل») */ logHref?: (villaNumber: string) => string; /** a block to choose and zoom on when the map opens (?block= from the quick search) */ initialBlock?: string; /** owner's order 13-12: the villa-status bar, directly above the map beside the villa search */ barExtra?: React.ReactNode }) {
  const t = pickLanguage(language, text);
  const frames = useMemo(() => blockFrames(villas), [villas]);
  const bounds = useMemo(() => siteBounds(villas, frames), [villas, frames]);
  const totals = useMemo(() => siteTotals(villas), [villas]);
  const scoped = villas[0]?.scopeItems?.length ?? 0;
  const size = useMemo(() => villaSize(villas), [villas]);
  const plotted = useMemo(() => villas.map(villa => {
          const centre = centreOf(villa);
          let angle = 0, longest = 0;
          villa.points.forEach((point, i) => {
            const next = villa.points[(i + 1) % villa.points.length];
            const dx = next.x - point.x, dy = next.y - point.y;
            if (dx * dx + dy * dy > longest) {
              longest = dx * dx + dy * dy;
              angle = Math.atan2(dy, dx);
            }
          });
          const cos = Math.cos(angle), sin = Math.sin(angle);
          let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
          for (const p of villa.points) {
            const x = p.x * cos + p.y * sin, y = p.y * cos - p.x * sin;
            left = Math.min(left, x); right = Math.max(right, x);
            top = Math.min(top, y); bottom = Math.max(bottom, y);
          }
          const labelSize = Math.min((right-left)*1.3/Math.max(1,villa.number.length), (bottom-top)*0.7);
          const rotation = ((angle * 180 / Math.PI + 270) % 180) - 90;
          return {villa, centre, rotation, labelSize, points:villa.points.map(p => `${p.x},${p.y}`).join(" ")};
  }), [villas]);
  const { modelCounts, phaseCounts, varianceCounts } = useMemo(() => {
    const modelCounts = new Map<string, number>();
    const phaseCounts = new Map<string, number>();
    const varianceCounts = new Map<string, number>();
    for (const villa of villas) {
      if (villa.model) modelCounts.set(villa.model, (modelCounts.get(villa.model) ?? 0) + 1);
      const phase = villa.phase || "";
      phaseCounts.set(phase, (phaseCounts.get(phase) ?? 0) + 1);
      const band = varianceBand(villa)?.id ?? "";
      varianceCounts.set(band, (varianceCounts.get(band) ?? 0) + 1);
    }
    return { modelCounts, phaseCounts, varianceCounts };
  }, [villas]);
  const models = useMemo(() => Array.from(modelCounts.keys()).sort(), [modelCounts]);
  const phases = useMemo(() => Array.from(phaseCounts.keys()).filter(Boolean).sort(), [phaseCounts]);
  const labelLimit = useMemo(() => plotted.reduce((limit, villa) => (
    villa.labelSize > 0 ? Math.min(limit, villa.labelSize) : limit
  ), Infinity), [plotted]);
  const modelColors = useMemo(() => new Map(models.map((model, index) => [model, ["#91bed7","#c1dae9","#86c6c3","#57b3af","#ffca73","#ef9999","#ac9bc8"][index] ?? `hsl(${(index * 137.508) % 360} 50% 74%)`])), [models]); // design-rules: allow hardcoded-colour — model palette colours are data and the map must print the same in every theme
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box, fallbackWidth);
  // Q-76 batch 2: drag, pinch and the buttons zoom the map; the numbers come as the villas grow past 11 pixels
  // the map keeps its place for this person and project: back from a villa's card, it opens where it was left (owner's order 07-12)
  const pan = usePanZoom(bounds, viewKey ? { storageKey: viewKey } : {});
  const svg = pan.svgProps.ref;
  const [chosen, setChosen] = useState<string | null>(() => (initialVilla ? villas.find(villa => villa.number === initialVilla)?.polygonId ?? null : null));
  // owner's order 07-12: the lens (Q-76's model badges are now the «villa type» lens) and the clean «view only» screen for looking and printing
  const [lens, setLens] = useState<MapLens>(initialLens ?? (initialModelColors ? "type" : "progress"));
  // items chosen in the filter: the map turns to the status colours of those items (the person can still pick another lens after)
  useEffect(() => { if (scoped > 0) setLens("progress"); }, [scoped]);
  const badges = lens === "type";
  const lt = pickLanguage(language, LENS_TEXT);
  const phaseColours = useMemo(() => categoryColours(phases), [phases]);
  const hasVillaPlan = villas.some(villa => typeof villa.againstPlan === "number");
  const lensFill = (villa: SiteVilla) => lens === "type" ? modelColors.get(villa.model ?? "") ?? NO_DATA_FILL : lens === "phase" ? (villa.phase ? phaseColours.get(villa.phase) ?? NO_DATA_FILL : NO_DATA_FILL) : lens === "variance" ? varianceBand(villa)?.fill ?? NO_DATA_FILL : fillOf(villa);
  const lensInk = (villa: SiteVilla) => lens === "type" || lens === "phase" ? "var(--map-badge)" : lens === "variance" ? varianceBand(villa)?.ink ?? NO_DATA_TEXT : inkOf(villa);
  const [clean, setClean] = useState(false);
  const [unitCode, setUnitCode] = useState("");
  const [unitMissing, setUnitMissing] = useState(false);
  const unitSearch = pickLanguage(language, {
    ar: { label: "رقم الفيلا أو البلوك", find: "اذهب", missing: "لا فيلا ولا بلوك مربوط بهذا الرقم.", block: (code: string, n: number) => `البلوك ${code} · ${n} فيلا`, clearBlock: "كل البلوكات" },
    en: { label: "Villa or block number", find: "Go", missing: "No linked villa or block has that number.", block: (code: string, n: number) => `Block ${code} · ${n} villas`, clearBlock: "All blocks" },
    ur: { label: "ولا یا بلاک نمبر", find: "جائیں", missing: "اس نمبر کا کوئی منسلک ولا یا بلاک نہیں ملا۔", block: (code: string, n: number) => `بلاک ${code} · ${n} ولاز`, clearBlock: "تمام بلاک" },
  });
  useEffect(() => { if (!clean) return; const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setClean(false); }; window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey); }, [clean]);
  if (!bounds || !villas.length) return null;
  const shownWidth = Number(pan.svgProps.viewBox.split(/\s+/)[2]) || bounds.width;
  const pixelsPerUnit = width / shownWidth;
  const numberSize = Math.min(labelLimit, 16 / pixelsPerUnit);
  // one decimal at most: the card said «15.7895%» (owner's order 07-12)
  const percentText = (villa: SiteVilla) => { if (villa.percent === null) return t.noData; const shown = `${Math.round(villa.percent * 10) / 10}%`; return language === "en" ? shown : ltr(shown); };
  const describe = (villa: SiteVilla) => [t.chosen(villa.number, villa.block ? blockName(language, villa.block) : "—", villa.model ?? "—", percentText(villa)), ...(isLate(villa) ? [t.behind(language === "en" ? String(Math.abs(villa.againstPlan!)) : ltr(String(Math.abs(villa.againstPlan!))))] : [])].join(" · ");
  const picked = villas.find(villa => villa.polygonId === chosen) ?? null;
  const blocks = useMemo(() => Array.from(new Set(villas.map(villa => villa.block).filter((b): b is string => Boolean(b)))), [villas]);
  const blockOf = (code: string): string | null => {
    const wanted = code.trim().toLowerCase(); if (!wanted) return null;
    const exact = blocks.find(b => b.toLowerCase() === wanted); if (exact) return exact;
    if (/^\d+$/.test(wanted)) { const n = Number(wanted); const found = blocks.filter(b => { const m = /(\d+)\s*$/.exec(b); return m !== null && Number(m[1]) === n; }); if (found.length === 1) return found[0]!; }
    return null;
  };
  const [chosenBlock, setChosenBlock] = useState<string | null>(null);
  const showBlock = (block: string) => {
    const members = villas.filter(villa => villa.block === block); if (!members.length) return;
    const xs = members.flatMap(m => [m.box.x, m.box.x + m.box.width]), ys = members.flatMap(m => [m.box.y, m.box.y + m.box.height]);
    setChosen(null); setChosenBlock(block);
    pan.focus({ x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) });
  };
  // a block named in the address (the quick search's result) is chosen and zoomed on once the villas are drawn
  const askedBlock = useRef(initialBlock ?? null);
  useEffect(() => { const wanted = askedBlock.current; if (!wanted || !villas.length) return; askedBlock.current = null; const block = blockOf(wanted); if (block) showBlock(block); }, [villas.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const labelSize = size * 0.45;
  const findVilla = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = unitCode.trim().replace(/[\u0660-\u0669\u06f0-\u06f9]/g, digit => String(digit.charCodeAt(0) & 0xf));
    const villa = villas.find(item => item.number.toLowerCase() === code.toLowerCase());
    if (villa) { setUnitMissing(false); setChosen(villa.polygonId); pan.focus(villa.box); return; }
    // owner's order 07-12 22:54: the same box finds a block — by its code, or a number that ends its code («7» → «BLK 07»)
    const block = blockOf(code);
    setUnitMissing(!block);
    if (block) showBlock(block);
  };

  return <section className={clean ? "fixed inset-0 z-[60] space-y-3 overflow-auto bg-card p-3 md:p-6" : "min-w-0 space-y-3 bg-card p-3 sm:p-5"} data-site-map {...(clean ? { "data-site-map-clean": "", role: "dialog", "aria-modal": true } : {})} aria-label={t.map}>
    <div className="flex flex-row items-center justify-between gap-2 sm:items-start">
      <div>
        <h4 className="text-base font-semibold">{t.title}</h4>
        
      </div>
      <div className="flex shrink-0 flex-wrap gap-2" data-print-hide>
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm md:min-h-9" onClick={() => { if (svg.current) void exportDrawingPng(svg.current, `progress-map-${new Date().toISOString().slice(0, 10)}.png`, exportNote); }} data-site-map-png>
          <Download className="h-4 w-4" aria-hidden /><span className="sr-only sm:not-sr-only">{t.png}</span>
        </button>
        {clean ? <>
          <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm md:min-h-9" onClick={() => window.print()} data-site-map-print><Printer className="h-4 w-4" aria-hidden />{t.print}</button>
          <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-3 text-sm text-primary-foreground md:min-h-9" onClick={() => setClean(false)} data-site-map-close><X className="h-4 w-4" aria-hidden />{t.close}</button>
        </> : <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm md:min-h-9" onClick={() => setClean(true)} data-site-map-open-clean><Maximize2 className="h-4 w-4" aria-hidden /><span className="sr-only sm:not-sr-only">{t.clean}</span></button>}
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2" data-print-hide>
      <div className="w-full [&>[role=toolbar]]:mb-0"><PanZoomControls pan={pan} labels={t.zoom} /></div>
      {barExtra && <div className="w-full min-w-0" data-map-bar>{barExtra}</div>}
      <form noValidate onSubmit={findVilla} className="flex w-full min-w-0 flex-wrap items-center gap-2 sm:w-auto">
        <input value={unitCode} onChange={event => { setUnitCode(event.target.value); setUnitMissing(false); }} aria-label={unitSearch.label} placeholder={unitSearch.label} className="min-h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-sm sm:w-44 sm:flex-none" />
        <button type="submit" disabled={!unitCode.trim()} className="min-h-11 rounded-lg bg-primary px-3 text-sm text-primary-foreground disabled:opacity-50">{unitSearch.find}</button>
        {unitMissing && <span role="status" className="text-sm text-muted-foreground">{unitSearch.missing}</span>}
        {chosenBlock && <span role="status" className="inline-flex items-center gap-2 text-sm font-semibold" data-site-map-block={chosenBlock}>{unitSearch.block(chosenBlock, villas.filter(v => v.block === chosenBlock).length)}
          <button type="button" className="min-h-11 rounded-lg border border-border px-3 text-sm font-medium" onClick={() => { setChosenBlock(null); pan.reset(); }} data-site-map-block-clear>{unitSearch.clearBlock}</button></span>}
      </form>
    </div>
    {/* owner's order 07-12 20:30 (a large, clear map): the lenses are a row over the map up to a wide screen, so the map takes the card's whole width; a column beside it only from 1536 px */}
    <div className="grid gap-3 2xl:grid-cols-[14rem_minmax(0,1fr)]" data-map-with-lenses>
    <nav aria-label={lt.title} className="flex gap-2 overflow-x-auto 2xl:flex-col 2xl:overflow-visible" data-print-hide data-map-lenses>
      <p className="hidden text-xs font-semibold text-muted-foreground 2xl:block">{lt.title}</p>
      {(["progress", "variance", "type", "phase"] as const).map(id => {
        const [name, hint] = lt[id];
        const unavailable = id === "variance" && !hasVillaPlan;
        return <button key={id} type="button" aria-pressed={lens === id} disabled={unavailable} onClick={() => setLens(id)} data-lens={id}
          className={`min-h-11 shrink-0 rounded-xl border px-3 py-2 text-start text-sm transition-colors disabled:opacity-50 ${lens === id ? "border-2 border-primary bg-primary text-primary-foreground shadow-sm [&_span]:text-primary-foreground/85" : "border-border bg-card hover:bg-muted"}`}>
          <span className="block font-semibold">{name}</span><span className="hidden text-xs text-muted-foreground 2xl:block">{unavailable ? lt.noVillaPlan : hint}</span>
        </button>;
      })}
    </nav>
    <div className="relative min-w-0">
    <div ref={box} className="w-full overflow-hidden rounded-xl border border-border bg-background" style={{backgroundImage:"radial-gradient(color-mix(in srgb, currentColor 12%, transparent) 0.8px, transparent 0.8px)",backgroundSize:"16px 16px"}} data-site-map-box>
      <svg {...pan.svgProps} role="img" aria-label={`${t.map} — ${t.total(totals.villas, totals.overall, projectVillas)}`} className="block h-auto w-full max-h-[78vh]" preserveAspectRatio="xMidYMid meet" data-site-map-svg data-zoom={pan.percent}>
        {!badges && frames.map(frame => <g key={frame.block} data-block-frame={frame.block}>
          <polygon points={frame.outline.map(point => `${point.x},${point.y}`).join(" ")} fill="none" stroke={chosenBlock === frame.block ? "var(--primary)" : "var(--map-frame-line)"} strokeWidth={chosenBlock === frame.block ? size / 8 : size / 30} strokeLinejoin="round" data-block-outline {...(chosenBlock === frame.block ? { "data-block-chosen": "" } : {})} />
          <text x={frame.labelAt.x} y={frame.labelAt.y} fontSize={labelSize} textAnchor="middle" fill="var(--map-frame-ink)" fontWeight={600} data-block-label={frame.block} direction={language === "en" ? "ltr" : "rtl"}>{t.block(frame.block, frame.count)}</text>
        </g>)}
        {plotted.map(({villa, centre, rotation, points}) => {
          return <g key={villa.polygonId} opacity={matchingIds && !matchingIds.has(villa.polygonId) ? 0.24 : 1} data-villa={villa.number} data-step={progressStep(villa.percent) ?? "none"} onClick={() => setChosen(villa.polygonId)} style={{ cursor: "pointer" }}>
            <title>{describe(villa)}</title>
            <polygon points={points} /* design-rules: allow hardcoded-colour — model palette colours are data, the same in every theme */ fill={lensFill(villa)} data-lens-fill={lens} stroke={chosen === villa.polygonId ? "var(--foreground)" : lens !== "variance" && isLate(villa) ? "var(--map-late)" : "#596979"} strokeWidth={chosen === villa.polygonId ? 3 : lens !== "variance" && isLate(villa) ? 2 : 0.55} vectorEffect="non-scaling-stroke" {...(isLate(villa) ? { "data-late": "" } : {})} />
            <text transform={`rotate(${rotation} ${centre.x} ${centre.y})`} direction="ltr" x={centre.x} y={centre.y + numberSize * 0.36} fontSize={numberSize} textAnchor="middle" /* design-rules: allow hardcoded-colour — model palette colours are data, the same in every theme */ fill={lensInk(villa)} fontWeight={600} pointerEvents="none" data-villa-number={villa.number}>{villa.number}</text>
          </g>;
        })}
      </svg>
    </div>
    {/* the villa's panel over the map, not a new page: closing it leaves the map exactly where it was (owner's orders 07-12). It shows the villa and its
        whole block — each one's progress — steps through the block's villas, and lists the villa's items with their weights (owner's idea 07-12 11:48) */}
    {picked && (() => {
      const mates = picked.block ? villas.filter(villa => villa.block === picked.block) : [picked];
      const at = mates.findIndex(villa => villa.polygonId === picked.polygonId);
      const blockOverall = siteTotals(mates).overall;
      const step = (by: number) => { const next = mates[(at + by + mates.length) % mates.length]; setChosen(next.polygonId); };
      const onePlace = (value: number | null) => value === null ? "—" : `${Math.round(value * 10) / 10}%`;
      return <div role="dialog" aria-label={describe(picked)} className="fixed inset-x-0 bottom-[var(--bottom-bar-h,0px)] z-40 flex max-h-[62dvh] flex-col rounded-t-2xl border border-border bg-card shadow-2xl md:bottom-0 lg:absolute lg:inset-x-auto lg:inset-y-2 lg:end-2 lg:z-10 lg:max-h-none lg:w-[24rem] lg:rounded-xl lg:shadow-lg" data-site-map-chosen={picked.number} data-villa-card>
      {/* owner's order 09-12 18:59 (3): on a phone the card is a sheet over the bottom bar — the map stays where it was, its zoom too; the grip says it is a sheet */}
      <span aria-hidden="true" className="mx-auto mt-2 block h-1.5 w-10 rounded-full bg-muted lg:hidden" />
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2">
        <button type="button" className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm hover:bg-muted lg:min-h-9" onClick={() => setChosen(null)} data-villa-card-close><X className="h-4 w-4" aria-hidden />{lt.card.back}</button>
        {cardHref && <button type="button" className="min-h-9 rounded-lg px-2 text-sm underline hover:bg-muted" onClick={() => { void navigator.clipboard?.writeText(new URL(cardHref(picked.number), window.location.origin).toString()); }} data-villa-card-copy>{lt.card.copy}</button>}
      </div>
      <div className="flex items-center justify-between gap-2 border-b border-border px-2 py-1 text-sm" data-villa-card-steps>
        <button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-lg hover:bg-muted disabled:opacity-40 lg:h-9 lg:w-9" disabled={mates.length < 2} aria-label={lt.card.previous} onClick={() => step(-1)} data-villa-card-previous><ChevronRight className="h-4 w-4 ltr:rotate-180" aria-hidden /></button>
        <bdi data-villa-card-position>{lt.card.position(at + 1, mates.length, picked.block ? blockName(language, picked.block) : "—")}</bdi>
        <button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-lg hover:bg-muted disabled:opacity-40 lg:h-9 lg:w-9" disabled={mates.length < 2} aria-label={lt.card.next} onClick={() => step(1)} data-villa-card-next><ChevronLeft className="h-4 w-4 ltr:rotate-180" aria-hidden /></button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
        <p className="text-lg font-bold"><bdi>{picked.number}</bdi> <span className="text-sm font-normal text-muted-foreground">{picked.block ? blockName(language, picked.block) : ""}{picked.model ? ` · ${picked.model}` : ""}{picked.phase ? ` · ${picked.phase}` : ""}</span></p>
        <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-lg border border-border px-3 py-2"><dt className="text-xs text-muted-foreground">{lt.card.villa}</dt><dd className="text-xl font-bold" data-villa-card-percent><bdi>{percentText(picked)}</bdi></dd></div>
          <div className="rounded-lg border border-border px-3 py-2"><dt className="text-xs text-muted-foreground">{lt.card.block(mates.length)}</dt><dd className="text-xl font-bold" data-villa-card-block-percent><bdi dir="ltr">{onePlace(blockOverall)}</bdi></dd></div>
          <div><dt className="text-xs text-muted-foreground">{picked.scopeItems?.length ? (picked.scopeItems.length === 1 ? lt.scopeOne : lt.scopeMany(picked.scopeItems.length)) : lt.card.state}</dt><dd className="font-semibold" data-villa-card-status>{lt.states[classOf(picked)]}</dd></div>
          <div><dt className="text-xs text-muted-foreground">{lt.card.last}</dt><dd className="font-semibold" data-villa-card-last>{picked.lastUpdatedAt ? <bdi>{formatDate(picked.lastUpdatedAt, language)}</bdi> : lt.card.never}</dd></div>
          <div><dt className="text-xs text-muted-foreground">{lt.card.plan}</dt><dd className="font-semibold"><bdi dir="ltr">{typeof picked.againstPlan === "number" ? `${picked.againstPlan > 0 ? "+" : ""}${picked.againstPlan}` : "—"}</bdi></dd></div>
          {picked.current && <div><dt className="text-xs text-muted-foreground">{lt.card.current}</dt><dd><bdi>{picked.current}</bdi></dd></div>}
        </dl>
        {picked.scopeItems && picked.scopeItems.length > 1 ? <ul className="mt-3 space-y-1 rounded-lg border border-border p-2 text-sm" data-villa-card-scope-items>{picked.scopeItems.map(item => <li key={item.code} className="flex items-center justify-between gap-2" data-scope-item={item.code} data-scope-status={item.status}><bdi>{activityItemLabel(item.code, item.name)}</bdi><span className="inline-flex items-center gap-1.5"><span className="inline-block h-3 w-3 rounded-sm border border-border" style={{ background: CLASS_SWATCH[item.status] }} aria-hidden />{lt.states[item.status]}</span></li>)}</ul> : null}
        {villaItems ? <div className="mt-3" data-villa-card-items>{villaItems(picked.number)}</div> : null}
      </div>
      {(cardHref || onUpdate || logHref) && <div className="flex flex-wrap gap-2 border-t border-border p-3">
        {onUpdate && <button type="button" onClick={() => onUpdate(picked.number, lens)} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground" data-villa-card-update>{lt.card.update}</button>}
        {cardHref && <a href={cardHref(picked.number)} className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-lg px-3 text-sm font-semibold ${onUpdate ? "border border-border" : "bg-primary text-primary-foreground"}`} data-villa-card-open>{lt.card.open}</a>}
        {logHref && <a href={logHref(picked.number)} className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-border px-3 text-sm font-semibold" data-villa-card-log>{lt.card.log}</a>}
      </div>}
    </div>; })()}
    </div>
    </div>
    <div className="flex flex-col gap-3 border-t border-border pt-3 lg:flex-row lg:items-center lg:justify-between" data-site-map-key>
      <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label={t.key}>
        {lens === "type" && models.map(model => <li key={model} className="flex items-center gap-2" data-key-model={model}><span className="h-4 w-4 rounded-sm border" style={{background: modelColors.get(model)}} /><bdi>{model}</bdi><bdi className="tabular-nums text-muted-foreground">{modelCounts.get(model)}</bdi></li>)}
        {lens === "phase" && [...phases.map(phase => <li key={phase} className="flex items-center gap-2" data-key-phase={phase}><span className="h-4 w-4 rounded-sm border" style={{background: phaseColours.get(phase)}} /><bdi>{phase}</bdi><bdi className="tabular-nums text-muted-foreground">{phaseCounts.get(phase)}</bdi></li>),
          ...(phaseCounts.has("") ? [<li key="none" className="flex items-center gap-2"><span className="h-4 w-4 rounded-sm border" style={{background: NO_DATA_FILL}} />{lt.none}<bdi className="tabular-nums text-muted-foreground">{phaseCounts.get("")}</bdi></li>] : [])]}
        {lens === "variance" && [...VARIANCE_BANDS.map(band => <li key={band.id} className="flex items-center gap-2" data-key-variance={band.id}><span className="h-4 w-4 rounded-sm border" style={{background: band.fill}} /><bdi dir="ltr">{band.label}</bdi><bdi className="tabular-nums text-muted-foreground">{varianceCounts.get(band.id) ?? 0}</bdi></li>),
          <li key="none" className="flex items-center gap-2"><span className="h-4 w-4 rounded-sm border" style={{background: NO_DATA_FILL}} />{lt.noData}<bdi className="tabular-nums text-muted-foreground">{varianceCounts.get("") ?? 0}</bdi></li>]}
        {lens === "progress" && scoped > 0 && <li className="basis-full text-xs font-semibold" data-key-scope={scoped === 1 ? "item" : "items"}>{scoped === 1 ? lt.scopeOne : lt.scopeMany(scoped)}</li>}
        {lens === "progress" && PROGRESS_CLASSES.map(name => <li key={name} className="flex items-center gap-2" data-key-class={name}>
          <span className="inline-block h-4 w-4 rounded-sm border border-border" style={{ background: CLASS_SWATCH[name] }} aria-hidden />
          <span>{t.classes[name]}</span><bdi className="tabular-nums text-muted-foreground">{totals.counts[name]}</bdi>
        </li>)}
        {lens === "variance" || totals.late === undefined ? null : totals.late === null ? <li className="text-xs text-muted-foreground" data-key-late="none">{t.noPlan}</li>
          : <li className="flex items-center gap-2" data-key-late={totals.late}><span className="inline-block h-4 w-4 rounded-sm border-[3px]" style={{ borderColor: "var(--map-late)", background: CLASS_SWATCH.inProgress }} aria-hidden /><span>{t.late}</span><bdi className="tabular-nums text-muted-foreground">{totals.late}</bdi></li>}
      </ul>
      {lens === "progress" && scoped === 0 && <div className="flex items-center gap-2 text-xs text-muted-foreground" aria-label={t.scale} data-site-map-scale>
        <span>0%</span>
        <span className="flex h-3 w-40 overflow-hidden rounded-sm border border-border" dir="ltr">{PROGRESS_FILL.map(colour => <span key={colour} className="h-full flex-1" style={{ background: colour }} />)}</span>
        <span>100%</span>
      </div>}
      <p className="text-sm font-semibold" data-site-map-total><bdi>{t.total(totals.villas, totals.overall, projectVillas)}</bdi></p>
    </div>
  </section>;
}

/** The villa's items inside its panel: each item's weight, what it has earned (its weight once complete, else 0 — the completion report's rule), its
 * status and last change; the earned total is the villa's progress. Read only when a villa is opened (pmc.unitCard, by number). */
export function VillaItems({ tenantId, projectId, villaNumber, language }: { tenantId: string; projectId: string; villaNumber: string; language: Language }) {
  const lt = pickLanguage(language, LENS_TEXT);
  const unitNumber = unitNumberOf(villaNumber);
  const card = trpc.pmc.unitCard.useQuery({ tenantId, projectId, unitNumber: unitNumber ?? 0 }, { enabled: unitNumber !== null, retry: false });
  if (unitNumber === null) return null;
  if (card.isLoading) return <p className="text-sm text-muted-foreground" role="status">{lt.card.loading}</p>;
  if (card.error || !card.data) return <p className="text-sm text-muted-foreground" role="alert">{lt.card.failed}</p>;
  const rows = card.data.activities.map(item => { const weight = Number(item.weightPercent) || 0; return { ...item, weight, earned: item.status === "COMPLETE" ? weight : 0 }; });
  const sum = rows.reduce((total, row) => total + row.weight, 0) || 1;
  const share = (value: number) => `${Math.round((value / sum) * 10000) / 100}%`;
  return <table className="w-full text-sm" data-villa-items>
    <caption className="pb-1 text-start text-xs font-semibold text-muted-foreground">{lt.card.items} · <bdi>{rows.length}</bdi></caption>
    <thead><tr className="border-b border-border text-xs text-muted-foreground"><th className="py-1 text-start font-medium">{lt.card.items}</th><th className="px-1 text-end font-medium">{lt.card.weight}</th><th className="px-1 text-end font-medium">{lt.card.date}</th><th className="text-end font-medium">{lt.card.earned}</th></tr></thead>
    <tbody>{rows.map(row => <tr key={row.definitionId} className="border-b border-border/60 align-top" data-villa-item={row.code} data-item-status={row.status}>
      <td className="py-1.5"><bdi>{row.name}</bdi>{visibleActivityCode(row.code) ? <span className="block text-xs text-muted-foreground"><bdi>{visibleActivityCode(row.code)}</bdi></span> : null}</td>
      <td className="px-1 py-1.5 text-end tabular-nums" dir="ltr">{share(row.weight)}</td>
      <td className="px-1 py-1.5 text-end text-xs text-muted-foreground">{row.lastChangedAt ? <bdi>{formatDate(new Date(row.lastChangedAt).toISOString(), language)}</bdi> : "—"}</td>
      <td className={`py-1.5 text-end font-semibold tabular-nums ${row.earned ? "" : "text-muted-foreground"}`} dir="ltr">{share(row.earned)}</td>
    </tr>)}</tbody>
    <tfoot><tr className="font-semibold"><td className="py-1.5">{lt.card.total}</td><td className="px-1 text-end tabular-nums" dir="ltr">100%</td><td /><td className="text-end tabular-nums" dir="ltr" data-villa-items-earned>{share(rows.reduce((total, row) => total + row.earned, 0))}</td></tr></tfoot>
  </table>;
}

/** The page's map: the newest plan version's saved drawing, its linked villas and their progress. Shows nothing while there is no linked villa. */
export function MasterPlanSiteMap({ tenantId, projectId, initialModelColors = true }: { tenantId: string; projectId: string; initialModelColors?: boolean }) {
  // owner's order 15-12: the villas as the map or as a table by block, kept for this tab and project
  const modeKey = `site-map-mode:${tenantId}:${projectId}`;
  const [mode, setModeState] = useState<"map" | "table">(() => { try { return window.sessionStorage.getItem(modeKey) === "table" ? "table" : "map"; } catch { return "map"; } });
  const setMode = (next: "map" | "table") => { setModeState(next); try { window.sessionStorage.setItem(modeKey, next); } catch { /* no storage: the choice lasts until the page is left */ } };
  const { language } = useLanguage();
  // back from the progress update: the same villa, lens and filters (owner's order 07-12 13:47)
  const [restored] = useState(() => takeMapReturn(tenantId, projectId));
  // owner's order 13-12 14:31: every filter stands alone (an item no longer clears the others), the items are several and found by typing, and the choices
  // survive a visit to a villa's page (kept for this tab, per project)
  const planText = usePlanFilterText();
  const [filters, setFiltersState] = useState<SiteFilters>(() => restored?.filters ? readFilters(restored.filters) : loadFilters(tenantId, projectId) ?? EMPTY_FILTERS);
  const planFilters = useRef<HTMLDetailsElement>(null); const [planFiltersOpen, setPlanFiltersOpen] = useState(false);
  useDismiss(planFilters, planFiltersOpen, () => { if (planFilters.current) planFilters.current.open = false; }, { inline: true });
  const setFilters = (next: Partial<SiteFilters> | ((current: SiteFilters) => SiteFilters)) => setFiltersState(current => typeof next === "function" ? next(current) : { ...current, ...next });
  useEffect(() => { saveFilters(tenantId, projectId, filters); }, [tenantId, projectId, filters]);
  const oneItem = filters.items.length === 1 ? filters.items[0]! : "";
  const mayUpdate = useCan("project.pmc.update", projectId);
  const [, navigate] = useLocation();
  // owner's order 07-12 22:54: a block from the quick search (?block=) opens chosen and zoomed on; another block asked later opens the map anew on it
  const addressSearch = useAddressSearch(); // re-draws when only the search part changes (a block picked while already on the board)
  const blockAsked = new URLSearchParams(addressSearch).get("block") ?? undefined;
  // owner's order 07-12 13:02 (speed): the plan version, its units and its layout in one request (was three, one after another), asked at once —
  // beside the villas' progress and plan, not after them; the board's figures above never wait for it
  const drawing = trpc.masterPlans.siteDrawing.useQuery({ tenantId, projectId });
  const versionId = drawing.data?.versionId ?? null;
  const plans = { isLoading: drawing.isLoading, error: drawing.error, refetch: drawing.refetch };
  const units = { data: drawing.data?.units ?? undefined, isLoading: drawing.isLoading, error: null, refetch: drawing.refetch };
  const layout = { data: drawing.data?.layout ?? undefined, isLoading: drawing.isLoading, error: null, refetch: drawing.refetch };
  // owner's order 06-12 20:27 (speed): the villas' progress and plan are asked with the drawing, not after it answers — one round trip less before the map
  // draws (on a phone ~0.5–1 s). They count only on a villas (PMC) plan: elsewhere their answer, or their refusal, is set aside
  const isPmc = units.data?.source === "pmc";
  const progress = trpc.pmc.siteMap.useQuery({ tenantId, projectId, activityCode: oneItem || undefined, activityCodes: filters.items.length ? filters.items : undefined }, { retry: false });
  // Q-76 batch 3: each villa against its own plan today (the progress board's rule), for «late»
  const board = trpc.pmc.progressBoard.useQuery({ tenantId, projectId }, { retry: false });
  const villas = useMemo(() => siteVillas({ polygons: layout.data?.polygons ?? [], links: layout.data?.links ?? [], units: units.data?.units ?? [], progress: isPmc ? progress.data?.units ?? [] : [], plan: isPmc ? board.data?.units : undefined }), [layout.data, units.data, progress.data, board.data]);
  // a source that failed is said with a retry, never read as «no villa linked» (the map would silently vanish)
  const failed = plans.error ?? units.error ?? layout.error ?? (isPmc ? progress.error ?? board.error : null);
  if (failed) return <SectionMessage title={pickLanguage(language, text).title} isArabic={language !== "en"} language={language} kind="error" error={failed} onRetry={() => { void plans.refetch(); void units.refetch(); void layout.refetch(); void progress.refetch(); void board.refetch(); }} />;
  // owner's order 07-12: a villas project whose plan is not saved, or not linked yet, says so — the map no longer just vanishes
  const projectVillaCount = board.data?.units.length ?? 0;
  if (!villas.length) {
    if (plans.isLoading || (versionId !== null && (units.isLoading || layout.isLoading)) || board.isLoading || projectVillaCount === 0) return null;
    return <div className="rounded-2xl border border-dashed border-border bg-card p-5 text-sm" data-site-map-unlinked="all">
      <p className="font-semibold">{pickLanguage(language, { ar: "خريطة الفلل غير جاهزة", en: "The villa map is not ready", ur: "ولا کا نقشہ تیار نہیں" })}</p>
      <p className="mt-1 text-muted-foreground">{pickLanguage(language, { ar: versionId === null ? `لم يُحفظ مخطط عام لهذا المشروع بعد؛ ${projectVillaCount} فيلا بلا ربط.` : `المخطط محفوظ لكن لم تُربط أي فيلا من ${projectVillaCount}.`, en: versionId === null ? `No master plan is saved for this project yet; ${projectVillaCount} villas are unlinked.` : `The plan is saved but none of ${projectVillaCount} villas is linked.`, ur: versionId === null ? `اس منصوبے کا ماسٹر پلان ابھی محفوظ نہیں؛ ${projectVillaCount} ولاز غیر منسلک۔` : `پلان محفوظ ہے لیکن ${projectVillaCount} میں سے کوئی ولا منسلک نہیں۔` })}</p>
      <a href={`/projects/${tenantId}/${projectId}/import/master-plan`} className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-primary px-4 font-semibold text-primary-foreground">{pickLanguage(language, { ar: "افتح المخطط العام", en: "Open the master plan", ur: "ماسٹر پلان کھولیں" })}</a>
    </div>;
  }
  const rows = new Map((progress.data?.units ?? []).map(row => [row.unitNumber, row]));
  const boardRows = new Map((board.data?.units ?? []).map(row => [row.unitNumber,row]));
  const modelItems = progress.data?.modelItems;
  // ONE status filter: about the chosen items when there are any, else about the villa as a whole
  const itemClassOf = (villa: SiteVilla, code: string): ProgressClass => itemsClass([rows.get(unitNumberOf(villa.number) ?? -1)?.itemStatus?.[code]]);
  const statusOf = (villa: SiteVilla): ProgressClass => filters.items.length ? itemsClass(filters.items.map(code => rows.get(unitNumberOf(villa.number) ?? -1)?.itemStatus?.[code])) : classOf(villa);
  const passesOthers = (villa: SiteVilla) => {
    const record = boardRows.get(unitNumberOf(villa.number) ?? -1);
    const replies = record?.approvals;
    const approvalCount = filters.approval === "pending" ? replies?.pending : filters.approval === "rejected" ? replies?.rejected : replies?.approved;
    return (!filters.approval || (approvalCount ?? 0) > 0)
      && (!filters.ncr || (record && ((record.openNcrs.length > 0) === (filters.ncr === "open"))))
      && (!filters.workPackage || record?.package === filters.workPackage)
      && (!filters.phase || record?.phase === filters.phase) && (!filters.model || villa.model === filters.model)
      && (!filters.block || villa.block === filters.block)
      && carriesItems(villa.model, filters.items, modelItems)
      && (!filters.schedule || (filters.schedule === "late" ? isLate(villa) : filters.schedule === "unknown" ? villa.againstPlan == null : villa.againstPlan != null && !isLate(villa)));
  };
  const visible = villas.filter(villa => passesOthers(villa) && (!filters.villaStatus || statusOf(villa) === filters.villaStatus));
  const visibleIds = new Set(visible.map(villa => villa.polygonId));
  // the map's colours and key follow the same scope as the status filter: the chosen items, each villa keeping every chosen item's own status for its card
  const scopedVillas = filters.items.length ? villas.map(villa => ({ ...villa, scope: statusOf(villa), scopeItems: filters.items.map(code => ({ code, name: (progress.data?.activities ?? []).find(item => item.code === code)?.name, status: itemClassOf(villa, code) })) })) : villas;
  const statusCounts = (() => { const counts = Object.fromEntries(PROGRESS_CLASSES.map(name => [name, 0])) as Record<ProgressClass, number>; for (const villa of villas) if (passesOthers(villa)) counts[statusOf(villa)] += 1; return counts; })();
  const label = (ar: string, en: string, ur: string) => pickLanguage(language, { ar, en, ur });
  const options = (values: Array<string | null>) => Array.from(new Set(values.filter((v): v is string => !!v))).sort().map(v => [v,v]);
  const field = (key: Exclude<keyof SiteFilters, "items" | "villaStatus">, title: string, choices: string[][]) => <label className="grid min-w-0 gap-1.5 text-xs font-medium">{title}
    <Select aria-label={title} className="w-full min-w-0 text-sm" value={filters[key] || ALL_CHOICES} onValueChange={next => setFilters({ [key]: next === ALL_CHOICES ? "" : next } as Partial<SiteFilters>)} options={[{ value: ALL_CHOICES, label: label("الكل","All","تمام") }, ...choices.map(([value, name]) => ({ value, label: name }))]} /></label>;
  const summary = siteTotals(visible);
  const statusTotal = PROGRESS_CLASSES.reduce((sum, key) => sum + statusCounts[key], 0);
  const metrics = [
    [label("الفلل المطابقة", "Matching villas", "مماثل ولاز"), `${visible.length} / ${villas.length}`],
    [summary.weighted ? label("إنجاز الفلل (موزون)", "Villa progress (weighted)", "ولاز کی پیش رفت (وزنی)") : label("متوسط إنجاز الفلل", "Mean villa progress", "اوسط پیش رفت"), summary.overall == null ? "—" : `${summary.overall}%`],
    [label("متأخرة عن الخطة", "Behind plan", "منصوبے سے پیچھے"), summary.late ?? "—"],
    [label("فلل مكتملة", "Completed villas", "مکمل ولاز"), summary.counts.complete],
  ];
  const activeFilters = activeCount(filters);
  const quickViews = [
    { title: label("كل الحالات","All statuses","تمام حالتیں"), schedule: "", villaStatus: "" as "" | ProgressClass },
    { title: label("متأخرة","Behind plan","تاخیر"), schedule: "late", villaStatus: "" as "" | ProgressClass },
    { title: label("الجاري فقط","In progress only","صرف جاری"), schedule: "", villaStatus: "inProgress" as "" | ProgressClass },
    { title: label("مكتملة","Completed","مکمل"), schedule: "", villaStatus: "complete" as "" | ProgressClass },
  ];
  const extraBadgeDefs: Array<{ key: keyof SiteFilters; title: string; show: (value: string) => string }> = [{ key: "workPackage", title: label("حزمة الأعمال","Work package","ورک پیکیج"), show: v => v }, { key: "approval", title: label("طلبات الفحص","Inspection requests","معائنہ درخواستیں"), show: v => v }, { key: "ncr", title: label("عدم المطابقة","Nonconformances","عدم مطابقت"), show: v => v }, { key: "status", title: label("حالة البند","Item status","سرگرمی کی حالت"), show: v => v }, { key: "completion", title: label("نسبة إنجاز الفيلا","Villa completion","ولا کی پیش رفت"), show: v => v }, { key: "schedule", title: label("الفيلا مقابل الخطة","Villa vs plan","منصوبے سے موازنہ"), show: v => v }];
  const exportNote = [`${metrics[0]![0]}: ${metrics[0]![1]}`, ...buildBadges(filters, progress.data?.activities ?? [], () => undefined, planText, extraBadgeDefs).map(badge => badge.label)];
  return <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-card shadow-sm" data-site-map-panel>
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-4 py-3 sm:px-6">
      <h3 className="text-lg font-bold tracking-tight">{label("متابعة تنفيذ الفلل","Villa delivery overview","ولاز کی پیش رفت")}</h3>
      <div className="flex flex-wrap gap-1 rounded-xl bg-muted p-1">{quickViews.map(view => {
        const selected = filters.schedule === view.schedule && filters.villaStatus === view.villaStatus;
        return <button type="button" key={view.title} aria-pressed={selected} onClick={() => setFilters({ schedule: view.schedule, villaStatus: view.villaStatus })}
          className={`min-h-11 rounded-lg px-3 text-sm font-medium ${selected ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-card"}`} data-quick-view={view.villaStatus || view.schedule || "all"}>{view.title}</button>;
      })}</div>
    </header>
    {projectVillaCount > villas.length && <p className="border-b border-border bg-warning/10 px-4 py-2 text-sm sm:px-6" role="status" data-site-map-unlinked={projectVillaCount - villas.length}>
      {pickLanguage(language, { ar: `مربوط ${villas.length} من ${projectVillaCount} فيلا · ${projectVillaCount - villas.length} بلا ربط`, en: `${villas.length} of ${projectVillaCount} villas linked · ${projectVillaCount - villas.length} unlinked`, ur: `${projectVillaCount} میں سے ${villas.length} ولاز منسلک · ${projectVillaCount - villas.length} غیر منسلک` })}
      {" "}<a className="font-semibold underline" href={`/projects/${tenantId}/${projectId}/import/master-plan`}>{pickLanguage(language, { ar: "أكمل الربط", en: "Finish linking", ur: "منسلک کرنا مکمل کریں" })}</a>
    </p>}
    <div className="border-b border-border p-3 sm:px-6" data-print-hide>
      <PlanFilterBar filters={filters} set={setFilters} clearAll={() => setFiltersState(EMPTY_FILTERS)} items={progress.data?.activities ?? []}
        blocks={Array.from(new Set(villas.map(v => v.block).filter((v): v is string => !!v))).sort()} models={Array.from(new Set(villas.map(v => v.model).filter((v): v is string => !!v))).sort()}
        phases={Array.from(new Set((board.data?.units ?? []).map(row => row.phase).filter((v): v is string => !!v))).sort()}
        matching={visible.length} total={villas.length} reasons={unavailableReasons(filters, modelItems)} byItem={false} itemsFilterOnly={filters.items.length > 0}
        extraBadges={extraBadgeDefs} />
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2 sm:px-6" data-print-hide data-site-map-mode>
      <h4 className="text-sm font-semibold">{label("عرض الفلل", "Show villas as", "ولاز کا منظر")}</h4>
      <div className="flex gap-1 rounded-xl bg-muted p-1" role="group" aria-label={label("طريقة عرض الفلل", "How the villas are shown", "ولاز دکھانے کا طریقہ")}>
        {([["map", label("خريطة", "Map", "نقشہ")], ["table", label("جدول بالبلوكات", "Table by block", "بلاک وار جدول")]] as const).map(([value, title]) =>
          <button type="button" key={value} aria-pressed={mode === value} onClick={() => setMode(value)} data-site-map-mode-button={value}
            className={`min-h-11 rounded-lg px-3 text-sm font-medium ${mode === value ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-card"}`}>{title}</button>)}
      </div>
    </div>
    {mode === "table" ? <>
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-4 py-2 sm:px-6" data-print-hide><VillaStatusBar value={filters.villaStatus} onChange={next => setFilters({ villaStatus: next })} counts={statusCounts} itemMode={filters.items.length > 0} /></div>
      <VillaBlockTable villas={scopedVillas.filter(villa => visibleIds.has(villa.polygonId))} statusOf={statusOf} fillOf={fillOf} hrefFor={number => `/m/${tenantId}/${projectId}/unit/${encodeURIComponent(number)}`} language={language} />
    </> :     <MasterPlanSiteMapView key={`blocks:${blockAsked ?? ""}`} initialBlock={blockAsked} barExtra={<VillaStatusBar value={filters.villaStatus} onChange={next => setFilters({ villaStatus: next })} counts={statusCounts} itemMode={filters.items.length > 0}/>} initialModelColors={initialModelColors || villas.every(villa => villa.percent === null)} villas={scopedVillas} matchingIds={new Set(visible.map(villa => villa.polygonId))} language={language} projectVillas={board.data?.units.length ?? progress.data?.units.length}
      viewKey={`site-map-view:${tenantId}:${projectId}`} cardHref={number => `/m/${tenantId}/${projectId}/unit/${encodeURIComponent(number)}`}
      logHref={isPmc ? number => `/projects/${tenantId}/${projectId}/progress-log?villa=${encodeURIComponent(number)}` : undefined}
      villaItems={number => <div className="space-y-3"><VillaBoq tenantId={tenantId} projectId={projectId} unitNumber={unitNumberOf(number)} language={language} /><VillaItems tenantId={tenantId} projectId={projectId} villaNumber={number} language={language} /></div>}
      initialLens={restored?.lens} initialVilla={restored?.villa} exportNote={exportNote}
      onUpdate={isPmc && mayUpdate ? (number, lens) => { keepMapReturn(tenantId, projectId, { villa: number, lens, filters }); navigate(`/m/${tenantId}/${projectId}/progress?villa=${encodeURIComponent(number)}&return=map`); } : undefined} />}
    {/* the counts, the coverage and the filters: under the map, folded — the map is the board's main element (owner's order 07-12) */}
    <details className="border-t border-border" data-site-map-analysis>
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold sm:px-6">{label("الأرقام والتصفية","Figures and filters","اعداد و فلٹر")}{activeFilters > 0 && <bdi className="ms-2 rounded-full bg-primary px-2 text-primary-foreground">{activeFilters}</bdi>}</summary>
    <dl className="grid grid-cols-2 gap-px border-t border-border bg-border sm:grid-cols-4" aria-live="polite">{metrics.map(([name,value]) =>
      <div key={name} className="bg-card px-4 py-3 sm:px-6"><dt className="text-xs text-muted-foreground">{name}</dt>
        <dd className="mt-1 text-xl font-semibold tabular-nums"><bdi>{value}</bdi></dd></div>)}</dl>
    <section className="grid gap-4 border-b border-border bg-muted/25 p-4 md:grid-cols-[1fr_2fr] sm:p-6">
      <div className="rounded-xl border border-border bg-card p-4 text-foreground">
        <h4 className="text-sm">{label("تغطية بيانات الإنجاز","Progress data coverage","پیش رفت کے ڈیٹا کی دستیابی")}</h4>
        <p className="my-2 text-3xl font-semibold tabular-nums" dir="ltr"><bdi>{visible.length ? Math.round(100 * (visible.length-summary.counts.noData) / visible.length) + "%" : "—"}</bdi></p>
        <span className="text-xs">{label("فلل لها نسبة مسجلة","Villas with reported progress","درج شدہ پیش رفت والے ولاز")} · <bdi>{visible.length-summary.counts.noData} / {visible.length}</bdi></span>
      </div>
      <div className="rounded-xl border border-border bg-card p-4">
        <h4 className="font-semibold">{label("توزيع حالة التنفيذ","Delivery status distribution","کام کی حالت")}</h4>
        <div className="my-3 flex h-4 overflow-hidden rounded bg-muted">{PROGRESS_CLASSES.map(key => <span key={key} style={{width: (statusTotal ? 100 * statusCounts[key] / statusTotal : 0) + "%",background:CLASS_SWATCH[key]}} />)}</div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{PROGRESS_CLASSES.map(key => {
          const selected = filters.villaStatus === key;
          return <button type="button" key={key} aria-pressed={selected}
            onClick={() => setFilters(current => ({...current, villaStatus: current.villaStatus === key ? "" : key}))}
            className={`rounded-lg border p-2 text-start transition-colors hover:bg-muted ${selected ? "border-primary bg-muted" : "border-border"}`}>
            <span className="block text-xs text-muted-foreground">{pickLanguage(language,text).classes[key]}</span>
            <bdi className="text-lg font-semibold">{statusCounts[key]}</bdi>
          </button>;
        })}</div>
      </div>
    </section>
    <details ref={planFilters} className="border-b border-border bg-muted/30" onToggle={event => setPlanFiltersOpen(event.currentTarget.open)} data-plan-filters>
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold sm:px-6">{label("تصفية المخطط","Filter plan","نقشے کے فلٹر")}{activeFilters > 0 && <bdi className="ms-2 rounded-full bg-primary px-2 text-primary-foreground">{activeFilters}</bdi>}</summary>
      <div className="grid grid-cols-2 items-end gap-3 px-4 pb-4 sm:grid-cols-3 sm:px-6">
      {field("workPackage",label("حزمة الأعمال","Work package","ورک پیکیج"),options((board.data?.units ?? []).map(row => row.package ?? null)))}
      {field("approval",label("طلبات الفحص","Inspection requests","معائنہ درخواستیں"),[["pending",label("بانتظار الرد","Pending","زیر التوا")],["rejected",label("مرفوضة","Rejected","مسترد")],["approved",label("معتمدة","Approved","منظور")]])}
      {field("ncr",label("عدم المطابقة","Nonconformances","عدم مطابقت"),[["open",label("لها NCR مفتوح","Has open NCR","کھلا NCR")],["none",label("بلا NCR مفتوح","No open NCR","کوئی کھلا NCR نہیں")]])}
      {field("schedule", label("الفيلا مقابل الخطة","Villa vs plan","منصوبے سے موازنہ"), [
        ["late",label("متأخرة","Behind","تاخیر")],["on",label("على الخطة أو متقدمة","On track or ahead","منصوبے کے مطابق یا آگے")],["unknown",label("بلا مقارنة","No comparison","موازنہ دستیاب نہیں")]])}
      <button type="button" className="min-h-11 px-2 text-sm underline" onClick={() => setFiltersState(EMPTY_FILTERS)}>{label("مسح الفلاتر","Clear filters","فلٹر صاف کریں")}</button>
      </div>
    </details>
    {villas.every(villa => villa.percent === null) && <p className="mx-4 mt-3 border-s-2 border-warning ps-3 text-sm text-muted-foreground">{label("لا تتوفر نسب إنجاز مرتبطة بهذه الفلل.", "Linked progress percentages are unavailable for these villas.", "ان ولاز کے لیے منسلک پیش رفت دستیاب نہیں ہے۔")}</p>}
    </details>

  </div>;
}

