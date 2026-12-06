// Q-76 batch 1 (the owner, 29-11: «the map is not acceptable as a final result»; adviser's row 78): the master plan as a site map — every block in a light
// frame with «Block N · X villas» under it, each villa's number drawn inside it when it fits, its colour a nine-step green of its progress («no data» a
// separate grey), the exact figure on hover and on tap, and a colour key under the map with the total. The map fills the width of the screen. Read only:
// it draws the saved drawing's linked shapes and the villas the page already loads; the linking itself (Q-74) is untouched.
import { Select } from "@/components/ds";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Download, Maximize2, Printer, X } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage, type Language } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { unitNumberOf } from "@/lib/masterPlanColouring";
import { latestVersionId } from "@/lib/masterPlanDrawingLayout";
import { exportDrawingPng } from "@/components/MasterPlanColourPanel";
import { SectionMessage } from "@/components/SectionResilience";
import { PanZoomControls, usePanZoom } from "@/components/PanZoomMap";

/** The "all" choice of a filter list: the list component cannot hold an empty value. */
const ALL_CHOICES = "__all";
import {
  NO_DATA_FILL, NO_DATA_TEXT, PROGRESS_CLASSES, PROGRESS_FILL, PROGRESS_TEXT, blockFrames, isLate, centreOf, progressStep, siteBounds, siteTotals, siteVillas, villaSize,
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
    villa: "Villa", model: "Model", progress: "Progress", noData: "No data", classes: { notStarted: "Not started", inProgress: "In progress", complete: "Complete", noData: "No data" } as Record<ProgressClass, string>, late: "Behind its plan", behind: (points: string) => `behind its plan by ${points} points`, noPlan: "No baseline yet: late villas are not known",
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

const fillOf = (villa: SiteVilla) => { const step = progressStep(villa.percent); return step === null ? NO_DATA_FILL : PROGRESS_FILL[step]; };
const inkOf = (villa: SiteVilla) => { const step = progressStep(villa.percent); return step === null ? NO_DATA_TEXT : PROGRESS_TEXT[step]; };
const CLASS_SWATCH: Record<ProgressClass, string> = { notStarted: PROGRESS_FILL[0], inProgress: PROGRESS_FILL[4], complete: PROGRESS_FILL[8], noData: NO_DATA_FILL };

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

/** The map itself, from villas already put together (siteVillas): exported for the page and for tests. */
export function MasterPlanSiteMapView({ villas, language, fallbackWidth = 1000, initialModelColors = true, matchingIds, projectVillas }: { villas: SiteVilla[]; language: Language; fallbackWidth?: number; initialModelColors?: boolean; matchingIds?: ReadonlySet<string>; /** Q-83 (2): the project's villa count, so a map missing some says «X of Y» */ projectVillas?: number }) {
  const t = pickLanguage(language, text);
  const frames = useMemo(() => blockFrames(villas), [villas]);
  const bounds = useMemo(() => siteBounds(villas, frames), [villas, frames]);
  const totals = useMemo(() => siteTotals(villas), [villas]);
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
  const models = useMemo(() => Array.from(new Set(villas.map(v => v.model).filter((m): m is string => !!m))).sort(), [villas]);
  const modelColors = useMemo(() => new Map(models.map((model, index) => [model, ["#91bed7","#c1dae9","#86c6c3","#57b3af","#ffca73","#ef9999","#ac9bc8"][index] ?? `hsl(${(index * 137.508) % 360} 50% 74%)`])), [models]); // design-rules: allow hardcoded-colour — model palette colours are data and the map must print the same in every theme
  const box = useRef<HTMLDivElement>(null);
  const width = useWidth(box, fallbackWidth);
  // Q-76 batch 2: drag, pinch and the buttons zoom the map; the numbers come as the villas grow past 11 pixels
  const pan = usePanZoom(bounds);
  const svg = pan.svgProps.ref;
  const [chosen, setChosen] = useState<string | null>(null);
  // Q-76 batch 2: the model badges (on by default, hidden on request) and the clean «view only» screen for looking and printing
  const [badges, setBadges] = useState(initialModelColors);
  const [clean, setClean] = useState(false);
  const [unitCode, setUnitCode] = useState("");
  const [unitMissing, setUnitMissing] = useState(false);
  const unitSearch = pickLanguage(language, {
    ar: { label: "رقم الفيلا", find: "اذهب إلى الفيلا", missing: "لا توجد فيلا مرتبطة بهذا الرقم." },
    en: { label: "Villa number", find: "Go to villa", missing: "No linked villa has that number." },
    ur: { label: "ولا نمبر", find: "ولا پر جائیں", missing: "اس نمبر کا کوئی منسلک ولا نہیں ملا۔" },
  });
  useEffect(() => { if (!clean) return; const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setClean(false); }; window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey); }, [clean]);
  if (!bounds || !villas.length) return null;
  const shownWidth = Number(pan.svgProps.viewBox.split(/\s+/)[2]) || bounds.width;
  const pixelsPerUnit = width / shownWidth;
  const percentText = (villa: SiteVilla) => (villa.percent === null ? t.noData : language === "en" ? `${villa.percent}%` : ltr(`${villa.percent}%`));
  const describe = (villa: SiteVilla) => [t.chosen(villa.number, villa.block ? blockName(language, villa.block) : "—", villa.model ?? "—", percentText(villa)), ...(isLate(villa) ? [t.behind(language === "en" ? String(Math.abs(villa.againstPlan!)) : ltr(String(Math.abs(villa.againstPlan!))))] : [])].join(" · ");
  const picked = villas.find(villa => villa.polygonId === chosen) ?? null;
  const labelSize = size * 0.45;
  const findVilla = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const code = unitCode.trim().replace(/[\u0660-\u0669\u06f0-\u06f9]/g, digit => String(digit.charCodeAt(0) & 0xf));
    const villa = villas.find(item => item.number.toLowerCase() === code.toLowerCase());
    setUnitMissing(!villa);
    if (!villa) return;
    setChosen(villa.polygonId);
    pan.focus(villa.box);
  };

  return <section className={clean ? "fixed inset-0 z-[60] space-y-3 overflow-auto bg-card p-3 md:p-6" : "min-w-0 space-y-3 bg-card p-3 sm:p-5"} data-site-map {...(clean ? { "data-site-map-clean": "", role: "dialog", "aria-modal": true } : {})} aria-label={t.map}>
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h4 className="text-base font-semibold">{t.title}</h4>
        
      </div>
      <div className="flex shrink-0 flex-wrap gap-2" data-print-hide>
        <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm md:min-h-9" onClick={() => { if (svg.current) void exportDrawingPng(svg.current, `progress-map-${new Date().toISOString().slice(0, 10)}.png`); }} data-site-map-png>
          <Download className="h-4 w-4" aria-hidden />{t.png}
        </button>
        {clean ? <>
          <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm md:min-h-9" onClick={() => window.print()} data-site-map-print><Printer className="h-4 w-4" aria-hidden />{t.print}</button>
          <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-3 text-sm text-primary-foreground md:min-h-9" onClick={() => setClean(false)} data-site-map-close><X className="h-4 w-4" aria-hidden />{t.close}</button>
        </> : <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border px-3 text-sm md:min-h-9" onClick={() => setClean(true)} data-site-map-open-clean><Maximize2 className="h-4 w-4" aria-hidden />{t.clean}</button>}
      </div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2" data-print-hide>
      <div className="w-full"><PanZoomControls pan={pan} labels={t.zoom} /></div>
      <form noValidate onSubmit={findVilla} className="flex min-w-0 flex-wrap items-center gap-2">
        <input value={unitCode} onChange={event => { setUnitCode(event.target.value); setUnitMissing(false); }} aria-label={unitSearch.label} placeholder={unitSearch.label} className="min-h-11 w-36 rounded-lg border border-border bg-background px-3 text-sm" />
        <button type="submit" disabled={!unitCode.trim()} className="min-h-11 rounded-lg bg-primary px-3 text-sm text-primary-foreground disabled:opacity-50">{unitSearch.find}</button>
        {unitMissing && <span role="status" className="text-sm text-muted-foreground">{unitSearch.missing}</span>}
      </form>
      <label className="inline-flex min-h-11 items-center gap-2 text-sm md:min-h-9"><input type="checkbox" className="h-4 w-4" checked={badges} onChange={event => setBadges(event.target.checked)} data-site-map-badges-toggle />{t.badges}</label>
    </div>
    <div ref={box} className="w-full overflow-hidden rounded-xl border border-border bg-background" style={{backgroundImage:"radial-gradient(color-mix(in srgb, currentColor 12%, transparent) 0.8px, transparent 0.8px)",backgroundSize:"16px 16px"}} data-site-map-box>
      <svg {...pan.svgProps} role="img" aria-label={`${t.map} — ${t.total(totals.villas, totals.overall, projectVillas)}`} className="block h-auto w-full max-h-[78vh]" preserveAspectRatio="xMidYMid meet" data-site-map-svg data-zoom={pan.percent}>
        {!badges && frames.map(frame => <g key={frame.block} data-block-frame={frame.block}>
          <rect x={frame.box.x} y={frame.box.y} width={frame.box.width} height={frame.box.height} rx={size / 4} fill="none" stroke="var(--map-frame-line)" strokeWidth={size / 30} />
          <text x={frame.labelAt.x} y={frame.labelAt.y} fontSize={labelSize} textAnchor="middle" fill="var(--map-frame-ink)" fontWeight={600} data-block-label={frame.block} direction={language === "en" ? "ltr" : "rtl"}>{t.block(frame.block, frame.count)}</text>
        </g>)}
        {plotted.map(({villa, centre, rotation, labelSize, points}) => {
          const numberSize = Math.min(labelSize,16 / pixelsPerUnit);
          return <g key={villa.polygonId} opacity={matchingIds && !matchingIds.has(villa.polygonId) ? 0.24 : 1} data-villa={villa.number} data-step={progressStep(villa.percent) ?? "none"} onClick={() => setChosen(villa.polygonId)} style={{ cursor: "pointer" }}>
            <title>{describe(villa)}</title>
            <polygon points={points} /* design-rules: allow hardcoded-colour — model palette colours are data, the same in every theme */ fill={badges ? modelColors.get(villa.model ?? '') ?? '#e1e5e9' : fillOf(villa)} stroke={chosen === villa.polygonId ? "var(--foreground)" : isLate(villa) ? "var(--map-late)" : "#596979"} strokeWidth={chosen === villa.polygonId || isLate(villa) ? 2 : 0.55} vectorEffect="non-scaling-stroke" {...(isLate(villa) ? { "data-late": "" } : {})} />
            <text transform={`rotate(${rotation} ${centre.x} ${centre.y})`} direction="ltr" x={centre.x} y={centre.y + numberSize * 0.36} fontSize={numberSize} textAnchor="middle" /* design-rules: allow hardcoded-colour — model palette colours are data, the same in every theme */ fill={badges ? '#102536' : inkOf(villa)} fontWeight={600} pointerEvents="none" data-villa-number={villa.number}>{villa.number}</text>
          </g>;
        })}
      </svg>
    </div>
    {picked && <p className="rounded-lg bg-muted px-3 py-2 text-sm" aria-live="polite" data-site-map-chosen={picked.number}><bdi>{describe(picked)}</bdi></p>}
    <div className="flex flex-col gap-3 border-t border-border pt-3 lg:flex-row lg:items-center lg:justify-between" data-site-map-key>
      <ul className="flex flex-wrap gap-x-4 gap-y-2 text-sm" aria-label={t.key}>
        {badges && models.map(model => <li key={model} className="flex items-center gap-2"><span className="h-4 w-4 rounded-sm border" style={{background: modelColors.get(model)}} /><bdi>{model}</bdi></li>)}
        {!badges && PROGRESS_CLASSES.map(name => <li key={name} className="flex items-center gap-2" data-key-class={name}>
          <span className="inline-block h-4 w-4 rounded-sm border border-border" style={{ background: CLASS_SWATCH[name] }} aria-hidden />
          <span>{t.classes[name]}</span><bdi className="tabular-nums text-muted-foreground">{totals.counts[name]}</bdi>
        </li>)}
        {totals.late === undefined ? null : totals.late === null ? <li className="text-xs text-muted-foreground" data-key-late="none">{t.noPlan}</li>
          : <li className="flex items-center gap-2" data-key-late={totals.late}><span className="inline-block h-4 w-4 rounded-sm border-[3px]" style={{ borderColor: "var(--map-late)", background: CLASS_SWATCH.inProgress }} aria-hidden /><span>{t.late}</span><bdi className="tabular-nums text-muted-foreground">{totals.late}</bdi></li>}
      </ul>
      <div className="flex items-center gap-2 text-xs text-muted-foreground" aria-label={t.scale} data-site-map-scale>
        <span>0%</span>
        <span className="flex h-3 w-40 overflow-hidden rounded-sm border border-border" dir="ltr">{PROGRESS_FILL.map(colour => <span key={colour} className="h-full flex-1" style={{ background: colour }} />)}</span>
        <span>100%</span>
      </div>
      <p className="text-sm font-semibold" data-site-map-total><bdi>{t.total(totals.villas, totals.overall, projectVillas)}</bdi></p>
    </div>
  </section>;
}

/** The page's map: the newest plan version's saved drawing, its linked villas and their progress. Shows nothing while there is no linked villa. */
export function MasterPlanSiteMap({ tenantId, projectId, initialModelColors = true }: { tenantId: string; projectId: string; initialModelColors?: boolean }) {
  const { language } = useLanguage();
  const [filters, setFilters] = useState({ activity: "", model: "", block: "", schedule: "", status: "", completion: "", phase: "", workPackage: "", approval: "", ncr: "" });
  const plans = trpc.masterPlans.list.useQuery({ tenantId, projectId });
  const versionId = latestVersionId(plans.data);
  const scope = { tenantId, projectId, masterPlanVersionId: versionId ?? "00000000-0000-4000-8000-000000000000" };
  const units = trpc.masterPlans.drawingUnits.useQuery(scope, { enabled: versionId !== null });
  const layout = trpc.masterPlans.drawingLayout.useQuery(scope, { enabled: versionId !== null });
  // owner's order 06-12 20:27 (speed): the villas' progress and plan are asked with the drawing, not after it answers — one round trip less before the map
  // draws (on a phone ~0.5–1 s). They count only on a villas (PMC) plan: elsewhere their answer, or their refusal, is set aside
  const isPmc = units.data?.source === "pmc";
  const progress = trpc.pmc.siteMap.useQuery({ tenantId, projectId, activityCode: filters.activity || undefined }, { enabled: versionId !== null, retry: false });
  // Q-76 batch 3: each villa against its own plan today (the progress board's rule), for «late»
  const board = trpc.pmc.progressBoard.useQuery({ tenantId, projectId }, { enabled: versionId !== null, retry: false });
  const villas = useMemo(() => siteVillas({ polygons: layout.data?.polygons ?? [], links: layout.data?.links ?? [], units: units.data?.units ?? [], progress: isPmc ? progress.data?.units ?? [] : [], plan: isPmc ? board.data?.units : undefined }), [layout.data, units.data, progress.data, board.data]);
  // a source that failed is said with a retry, never read as «no villa linked» (the map would silently vanish)
  const failed = plans.error ?? units.error ?? layout.error ?? (isPmc ? progress.error ?? board.error : null);
  if (failed) return <SectionMessage title={pickLanguage(language, text).title} isArabic={language !== "en"} language={language} kind="error" error={failed} onRetry={() => { void plans.refetch(); void units.refetch(); void layout.refetch(); void progress.refetch(); void board.refetch(); }} />;
  if (!villas.length) return null;
  const rows = new Map((progress.data?.units ?? []).map(row => [row.unitNumber, row]));
  const boardRows = new Map((board.data?.units ?? []).map(row => [row.unitNumber,row]));
  const visible = villas.filter(villa => {
    const row = rows.get(unitNumberOf(villa.number) ?? -1);
    const completion = villa.percent == null ? "unknown" : villa.percent === 0 ? "zero" : villa.percent === 100 ? "done" : villa.percent < 50 ? "early" : "advanced";
    const record = boardRows.get(unitNumberOf(villa.number) ?? -1);
    const replies = record?.approvals;
    const approvalCount = filters.approval === "pending" ? replies?.pending : filters.approval === "rejected" ? replies?.rejected : replies?.approved;
    return (!filters.approval || (approvalCount ?? 0) > 0)
      && (!filters.ncr || (record && ((record.openNcrs.length > 0) === (filters.ncr === "open"))))
      && (!filters.workPackage || record?.package === filters.workPackage)
      && (!filters.phase || record?.phase === filters.phase) && (!filters.completion || completion === filters.completion || (filters.completion === "ongoing" && (completion === "early" || completion === "advanced"))) && (!filters.model || villa.model === filters.model)
      && (!filters.block || villa.block === filters.block)
      && (!filters.activity || (row?.status != null && (!filters.status || row.status === filters.status)))
      && (!filters.schedule || (filters.schedule === "late" ? isLate(villa) : filters.schedule === "unknown" ? villa.againstPlan == null : villa.againstPlan != null && !isLate(villa)));
  });
  const label = (ar: string, en: string, ur: string) => pickLanguage(language, { ar, en, ur });
  const options = (values: Array<string | null>) => Array.from(new Set(values.filter((v): v is string => !!v))).sort().map(v => [v,v]);
  const field = (key: keyof typeof filters, title: string, choices: string[][]) => <label className="grid min-w-0 gap-1.5 text-xs font-medium">{title}
    <Select aria-label={title} className="w-full min-w-0 text-sm" value={filters[key] || ALL_CHOICES} onValueChange={next => setFilters({...filters, ...(key === "activity" ? {status: ""} : {}), [key]: next === ALL_CHOICES ? "" : next})} options={[{ value: ALL_CHOICES, label: label("الكل","All","تمام") }, ...choices.map(([value, name]) => ({ value, label: name }))]} /></label>;
  const summary = siteTotals(visible);
  const metrics = [
    [label("الفلل المطابقة", "Matching villas", "مماثل ولاز"), `${visible.length} / ${villas.length}`],
    [summary.weighted ? label("إنجاز الفلل (موزون)", "Villa progress (weighted)", "ولاز کی پیش رفت (وزنی)") : label("متوسط إنجاز الفلل", "Mean villa progress", "اوسط پیش رفت"), summary.overall == null ? "—" : `${summary.overall}%`],
    [label("متأخرة عن الخطة", "Behind plan", "منصوبے سے پیچھے"), summary.late ?? "—"],
    [label("فلل مكتملة", "Completed villas", "مکمل ولاز"), summary.counts.complete],
  ];
  const activeFilters = Object.values(filters).filter(Boolean).length;
  const quickViews = [
    { title: label("كل الحالات","All statuses","تمام حالتیں"), schedule: "", completion: "" },
    { title: label("متأخرة","Behind plan","تاخیر"), schedule: "late", completion: "" },
    { title: label("مكتملة","Completed","مکمل"), schedule: "", completion: "done" },
  ];
  return <div className="mt-6 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-4 py-3 sm:px-6">
      <h3 className="text-lg font-bold tracking-tight">{label("متابعة تنفيذ الفلل","Villa delivery overview","ولاز کی پیش رفت")}</h3>
      <div className="flex gap-1 rounded-xl bg-muted p-1">{quickViews.map(view => {
        const selected = filters.schedule === view.schedule && filters.completion === view.completion;
        return <button type="button" key={view.title} aria-pressed={selected} onClick={() => setFilters({...filters,schedule:view.schedule,completion:view.completion})}
          className={`min-h-9 rounded-lg px-3 text-sm font-medium ${selected ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-card"}`}>{view.title}</button>;
      })}</div>
    </header>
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
        <div className="my-3 flex h-4 overflow-hidden rounded bg-muted">{PROGRESS_CLASSES.map(key => <span key={key} style={{width: (visible.length ? 100 * summary.counts[key] / visible.length : 0) + "%",background:CLASS_SWATCH[key]}} />)}</div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{PROGRESS_CLASSES.map(key => {
          const value = { notStarted: "zero", inProgress: "ongoing", complete: "done", noData: "unknown" }[key];
          const selected = filters.completion === value;
          return <button type="button" key={key} aria-pressed={selected}
            onClick={() => setFilters(current => ({...current, completion: current.completion === value ? "" : value}))}
            className={`rounded-lg border p-2 text-start transition-colors hover:bg-muted ${selected ? "border-primary bg-muted" : "border-border"}`}>
            <span className="block text-xs text-muted-foreground">{pickLanguage(language,text).classes[key]}</span>
            <bdi className="text-lg font-semibold">{summary.counts[key]}</bdi>
          </button>;
        })}</div>
      </div>
    </section>
    <details className="border-b border-border bg-muted/30">
      <summary className="cursor-pointer px-4 py-3 text-sm font-semibold sm:px-6">{label("تصفية المخطط","Filter plan","نقشے کے فلٹر")}{activeFilters > 0 && <bdi className="ms-2 rounded-full bg-primary px-2 text-primary-foreground">{activeFilters}</bdi>}</summary>
      <div className="grid grid-cols-2 items-end gap-3 px-4 pb-4 sm:grid-cols-3 sm:px-6">
      {field("model", label("نوع الفيلا","Villa model","ولا ماڈل"), options(villas.map(v => v.model)))}
      {field("workPackage",label("حزمة الأعمال","Work package","ورک پیکیج"),options((board.data?.units ?? []).map(row => row.package ?? null)))}
      {field("approval",label("طلبات الفحص","Inspection requests","معائنہ درخواستیں"),[["pending",label("بانتظار الرد","Pending","زیر التوا")],["rejected",label("مرفوضة","Rejected","مسترد")],["approved",label("معتمدة","Approved","منظور")]])}
      {field("ncr",label("عدم المطابقة","Nonconformances","عدم مطابقت"),[["open",label("لها NCR مفتوح","Has open NCR","کھلا NCR")],["none",label("بلا NCR مفتوح","No open NCR","کوئی کھلا NCR نہیں")]])}
      {field("phase", label("المرحلة","Phase","مرحلہ"), options((board.data?.units ?? []).map(row => row.phase ?? null)))}
      {field("block", label("البلوك","Block","بلاک"), options(villas.map(v => v.block)))}
      {field("activity", label("بند الأعمال","Work item","سرگرمی"), (progress.data?.activities ?? []).map(a => [a.code, a.code + " · " + a.name]))}
      {filters.activity && field("status",label("حالة البند","Item status","سرگرمی کی حالت"),[
        ["NOT_STARTED",label("لم يبدأ","Not started","شروع نہیں ہوا")],["IN_PROGRESS",label("قيد التنفيذ","In progress","جاری")],["UNDER_REVIEW",label("قيد المراجعة","Under review","زیر جائزہ")],["COMPLETE",label("مكتمل","Complete","مکمل")]])}
      {field("completion", label("نسبة إنجاز الفيلا","Villa completion","ولا کی پیش رفت"), [
        ["ongoing",label("قيد التنفيذ","In progress","جاری")],["zero","0%"],["early","0% < x < 50%"],["advanced","50% ≤ x < 100%"],["done","100%"],["unknown",label("بلا بيانات","No data","ڈیٹا دستیاب نہیں")]])}
      {field("schedule", label("الفيلا مقابل الخطة","Villa vs plan","منصوبے سے موازنہ"), [
        ["late",label("متأخرة","Behind","تاخیر")],["on",label("على الخطة أو متقدمة","On track or ahead","منصوبے کے مطابق یا آگے")],["unknown",label("بلا مقارنة","No comparison","موازنہ دستیاب نہیں")]])}
      <button type="button" className="min-h-11 px-2 text-sm underline" onClick={() => setFilters({activity:"",model:"",block:"",schedule:"",status:"",completion:"",phase:"",workPackage:"",approval:"",ncr:""})}>{label("مسح الفلاتر","Clear filters","فلٹر صاف کریں")}</button>
      </div>
    </details>
    {villas.every(villa => villa.percent === null) && <p className="mx-4 mt-3 border-s-2 border-warning ps-3 text-sm text-muted-foreground">{label("لا تتوفر نسب إنجاز مرتبطة بهذه الفلل.", "Linked progress percentages are unavailable for these villas.", "ان ولاز کے لیے منسلک پیش رفت دستیاب نہیں ہے۔")}</p>}
    <MasterPlanSiteMapView initialModelColors={initialModelColors || villas.every(villa => villa.percent === null)} villas={villas} matchingIds={new Set(visible.map(villa => villa.polygonId))} language={language} projectVillas={board.data?.units.length ?? progress.data?.units.length} />

  </div>;
}

