// Q-74: what the owner reads first on the master plan — whether the link worked (one sentence over the drawing), what each colour means (a key beside it), a
// hint with a villa's number, type and state, and the way to a villa by its number. Display only: nothing here changes how shapes are linked.
import React, { useImperativeHandle, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { formatNumber } from "@/components/ds/format";
import { SearchCombobox, type ComboOption } from "@/components/SearchCombobox";
import { UNIT_STATUS_COLOUR, PROPOSED_COLOUR, type LinkStatus } from "@/lib/dxf/dxfReview";

const text = {
  ar: {
    linkedAll: (n: number) => `رُبطت ${formatNumber(n)} من ${formatNumber(n)} فيلا`,
    linkedSome: (linked: number, total: number, left: number) => `رُبطت ${formatNumber(linked)} من ${formatNumber(total)} فيلا، الباقي ${formatNumber(left)}`,
    showLeft: "اعرض الباقي",
    noNumber: (n: number) => `${n === 1 ? "شكل واحد لا يحمل" : n === 2 ? "شكلان لا يحملان" : n <= 10 ? `${formatNumber(n)} أشكال لا تحمل` : `${formatNumber(n)} شكلًا لا تحمل`} رقم فيلا (حدود أو مستطيل تسمية) وليس نقصًا`,
    nothingStarted: "كل الفلل بلا إنجاز بعد — اللون الرمادي يعني «لم تبدأ» وليس أن الربط فشل.",
    key: "مفتاح الألوان", todo: "لم تبدأ", progress: "قيد التنفيذ", done: "مكتملة", blocked: "متوقفة", proposed: "مقترح", unlinked: "غير مربوط",
    zoomNote: "كبّر لترى أرقام الفلل", zoomButton: "كبّر إلى مستوى الأرقام",
    goto: "اذهب إلى فيلا", gotoPlaceholder: "رقم الفيلا",
    hintType: "النوع", hintBlock: "البلوك", hintNone: "لا فيلا", villa: "فيلا",
  },
  en: {
    linkedAll: (n: number) => `Linked ${formatNumber(n)} of ${formatNumber(n)} villas`,
    linkedSome: (linked: number, total: number, left: number) => `Linked ${formatNumber(linked)} of ${formatNumber(total)} villas, ${formatNumber(left)} left`,
    showLeft: "Show the rest",
    noNumber: (n: number) => `${formatNumber(n)} ${n === 1 ? "shape carries" : "shapes carry"} no villa number (a border or a title box) — not a shortage`,
    nothingStarted: "Every villa is still at no progress — grey means «not started», not that the link failed.",
    key: "Colour key", todo: "Not started", progress: "In progress", done: "Complete", blocked: "Stopped", proposed: "Proposed", unlinked: "Not linked",
    zoomNote: "Zoom in to see the villa numbers", zoomButton: "Zoom to where numbers show",
    goto: "Go to a villa", gotoPlaceholder: "Villa number",
    hintType: "Type", hintBlock: "Block", hintNone: "No villa", villa: "Villa",
  },
  ur: {
    linkedAll: (n: number) => `${formatNumber(n)} میں سے ${formatNumber(n)} ولا جڑے`,
    linkedSome: (linked: number, total: number, left: number) => `${formatNumber(total)} میں سے ${formatNumber(linked)} ولا جڑے، ${formatNumber(left)} باقی`,
    showLeft: "باقی دکھائیں",
    noNumber: (n: number) => `${formatNumber(n)} شکلوں پر ولا نمبر نہیں (حد یا نام کا خانہ) — کمی نہیں`,
    nothingStarted: "تمام ولاز میں ابھی کوئی پیش رفت نہیں — خاکستری کا مطلب «شروع نہیں» ہے، ربط ناکام نہیں۔",
    key: "رنگوں کی کنجی", todo: "شروع نہیں", progress: "جاری", done: "مکمل", blocked: "رکی ہوئی", proposed: "تجویز شدہ", unlinked: "غیر جڑا ہوا",
    zoomNote: "ولا نمبر دیکھنے کے لیے بڑا کریں", zoomButton: "نمبروں کی سطح تک بڑا کریں",
    goto: "ولا پر جائیں", gotoPlaceholder: "ولا نمبر",
    hintType: "قسم", hintBlock: "بلاک", hintNone: "کوئی ولا نہیں", villa: "ولا",
  },
};
export const useLinkBarText = () => pickLanguage(useLanguage().language, text);

export function LinkStatusBar({ status, nothingStarted, onShowRemaining }: { status: LinkStatus; nothingStarted: boolean; onShowRemaining: () => void }) {
  const t = useLinkBarText();
  if (status.total === 0) return null;
  return (
    <div className="space-y-1" data-link-status>
      <p role="status" data-link-sentence={status.complete ? "all" : "some"} className={`rounded-lg p-3 text-sm font-medium ${status.complete ? "bg-success-soft text-success-soft-foreground" : "bg-warning-soft text-warning-soft-foreground"}`}>
        {status.complete ? t.linkedAll(status.total) : t.linkedSome(status.linked, status.total, status.remaining)}
        {!status.complete ? <button type="button" className="ms-3 min-h-11 underline" data-show-remaining onClick={onShowRemaining}>{t.showLeft}</button> : null}
      </p>
      {status.noNumber > 0 ? <p className="text-xs text-muted-foreground" data-no-number>{t.noNumber(status.noNumber)}</p> : null}
      {nothingStarted ? <p className="text-sm text-foreground" data-nothing-started>{t.nothingStarted}</p> : null}
    </div>
  );
}

/** The six looks of a shape, as the drawing paints them: a not-started villa is a solid fill, a shape with no link is empty with a dashed red border. */
export function ShapeKey() {
  const t = useLinkBarText();
  const entries: Array<{ key: string; label: string; fill: string; dash?: boolean }> = [
    { key: "not_started", label: t.todo, fill: UNIT_STATUS_COLOUR.not_started! },
    { key: "in_progress", label: t.progress, fill: UNIT_STATUS_COLOUR.in_progress! },
    { key: "completed", label: t.done, fill: UNIT_STATUS_COLOUR.completed! },
    { key: "blocked", label: t.blocked, fill: UNIT_STATUS_COLOUR.blocked! },
    { key: "proposed", label: t.proposed, fill: PROPOSED_COLOUR },
    { key: "unlinked", label: t.unlinked, fill: "none", dash: true },
  ];
  return (
    <ul aria-label={t.key} data-shape-key className="flex flex-wrap gap-x-4 gap-y-2 text-xs">
      {entries.map(entry => (
        <li key={entry.key} data-key={entry.key} className="inline-flex items-center gap-1.5">
          <svg aria-hidden="true" width="22" height="16" viewBox="0 0 22 16"><rect x="1" y="1" width="20" height="14" rx="2" fill={entry.fill} fillOpacity={entry.dash ? 1 : 0.92} stroke={entry.dash ? "var(--status-blocked)" : "var(--muted-foreground)"} strokeWidth={entry.dash ? 1.5 : 1} strokeDasharray={entry.dash ? "4 2.5" : undefined} /></svg>
          {entry.label}
        </li>
      ))}
    </ul>
  );
}

export type HintVilla = { code: string; number: number | null; modelCode?: string | null; blockCode?: string | null; statusText: string };
export type HintHandle = { show: (villa: HintVilla | null) => void };

/** The hint card: its own state, so moving over 1,230 shapes redraws this line and never the drawing. */
export const VillaHint = React.forwardRef<HintHandle>(function VillaHint(_props, ref) {
  const t = useLinkBarText();
  const [villa, setVilla] = useState<HintVilla | null>(null);
  useImperativeHandle(ref, () => ({ show: setVilla }), []);
  return (
    <p role="status" aria-live="polite" data-villa-hint className="min-h-10 rounded-lg border border-border bg-card px-3 py-2 text-sm">
      {villa ? <>
        <b><bdi dir="ltr">{villa.number !== null ? `${t.villa} ${villa.number}` : villa.code}</bdi></b>
        {villa.blockCode ? <> · {t.hintBlock} <bdi dir="ltr">{villa.blockCode}</bdi></> : null}
        {villa.modelCode ? <> · {t.hintType} <bdi dir="ltr">{villa.modelCode}</bdi></> : null}
        {" · "}{villa.statusText}
      </> : <span className="text-muted-foreground">{t.hintNone}</span>}
    </p>
  );
});

export function GoToVilla({ options, onGo }: { options: ComboOption[]; onGo: (polygonId: string) => void }) {
  const t = useLinkBarText();
  if (!options.length) return null;
  return (
    <div className="w-52" data-goto-villa>
      <SearchCombobox data-combobox="goto-villa" aria-label={t.goto} options={options} onChange={onGo} placeholder={t.goto} />
    </div>
  );
}

export function NumbersNote({ shown, onZoom }: { shown: boolean; onZoom: () => void }) {
  const t = useLinkBarText();
  if (shown) return null;
  return (
    <p className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground" data-numbers-note>
      {t.zoomNote}
      <button type="button" className="min-h-11 rounded-lg border border-border bg-white px-3 text-sm text-foreground" onClick={onZoom}>{t.zoomButton}</button>
    </p>
  );
}
