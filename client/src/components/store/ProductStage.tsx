import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { pitchOf, say } from "@shared/storeMarketing";
import type { CatalogLanguage } from "@shared/productCatalog";
import React, { useEffect, useLayoutEffect, useState } from "react";
import { STAGES, fallbackStage, type StageSpec } from "@shared/storeStages";

export { fallbackStage };
import "./productStage.css";

// Owner's order 2026-12-23: every offer's page opens on a moving picture of its own work, at Zero Data Entry's level or above (shared/storeStages.ts says what each
// one draws and the honesty rule). The same frame as LiveStage: the paper the customer has today behind, the checked result in front, a chip that walks
// through the work, and a verdict. It is a drawing in the browser: it reads no file, sends nothing, and says it is an example. Motion stops for people who
// asked for less, and they see the finished picture.
export const hasStage = (id: string) => Boolean(STAGES[id] ?? pitchOf(id));


const itemsOf = (spec: StageSpec) => spec.rows?.length ?? spec.bars?.length ?? spec.tasks?.length ?? spec.chat?.length ?? spec.kpis?.length ?? spec.quiz?.choices.length ?? 3;

/** compact: the store card's version, the result window alone with a short caption, moving only while the card is on screen. */
export function ProductStage({ id, compact = false }: { id: string; compact?: boolean }) {
  const pitch = pitchOf(id);
  const full = STAGES[id] ?? (pitch ? fallbackStage(pitch) : undefined);
  const spec = full && compact ? { ...full, paper: undefined, kpis: full.kind === "invest" || full.kind === "ring" ? full.kpis : undefined, rows: full.rows?.slice(0, 3), bars: full.bars?.slice(0, full.kind === "week" || full.kind === "tiles" || full.kind === "columns" || full.kind === "heat" ? 5 : 3), tasks: full.tasks?.slice(0, 4), chat: full.chat?.slice(0, 2) } : full;
  const ref = React.useRef<HTMLElement>(null);
  const [onScreen, setOnScreen] = useState(false);
  // speed (owner 2026-12-23, «the store is slow»): a card's picture is drawn only once the card comes near the screen (600 px ahead), so the store does not
  // build twenty pictures before the first one is seen; the cards on the first screen are drawn before the first paint (useLayoutEffect). Where the browser
  // cannot tell (no IntersectionObserver, and the drawing made at build time) every picture is drawn.
  const [near, setNear] = useState(!compact || typeof IntersectionObserver !== "function");
  useLayoutEffect(() => {
    if (near || !ref.current) return;
    const box = ref.current.getBoundingClientRect();
    if (box.top < window.innerHeight + 600 && box.bottom > -600) setNear(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps -- only the first look decides; the observer below does the rest
  // owner 2026-12-23 15:32 («1/10 in speed»): a store card's picture is still, its finished result, and it moves only while the pointer or the keyboard is
  // on that card, so a page of thirty cards never animates thirty pictures at once
  // (the offer page's own large picture the same way: it holds its result and replays while the pointer is on it)
  useEffect(() => {
    if (!ref.current) return;
    const element = ref.current;
    const card = compact ? element.closest("article") ?? element : element;
    const start = () => setOnScreen(true);
    const stop = () => setOnScreen(false);
    card.addEventListener("pointerenter", start); card.addEventListener("pointerleave", stop); card.addEventListener("focusin", start); card.addEventListener("focusout", stop);
    const coming = compact && !near && typeof IntersectionObserver === "function" ? new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) { setNear(true); coming?.disconnect(); } }, { rootMargin: "600px" }) : null;
    coming?.observe(element);
    return () => { coming?.disconnect(); card.removeEventListener("pointerenter", start); card.removeEventListener("pointerleave", stop); card.removeEventListener("focusin", start); card.removeEventListener("focusout", stop); };
  }, [compact, near]);
  const { language } = useLanguage();
  const lang: CatalogLanguage = language === "en" ? "en" : language === "ur" ? "ur" : "ar";
  const t = pickLanguage(language, {
    ar: { note: "رسم توضيحي ببيانات مختلقة في المتصفح، لا يقرأ ملفاً ولا يرسل شيئاً.", short: "مثال ببيانات مختلقة", today: "اليوم عندك", result: "مع المنتج", critical: "المسار الحرج", other: "نشاط عادي", margin: "هامش الربح المطلوب", impact: "الأثر", likelihood: "الاحتمال", approved: "معتمد", planned: "المخطط", stamp: "معتمد", photo: "صورة" },
    en: { note: "A drawing with made-up data in your browser: it reads no file and sends nothing.", short: "Example with made-up data", today: "What you have today", result: "With the product", critical: "Critical path", other: "Other activity", margin: "Target margin", impact: "Impact", likelihood: "Likelihood", approved: "Approved", planned: "Planned", stamp: "Approved", photo: "Photo" },
    ur: { note: "فرضی ڈیٹا کے ساتھ براؤزر میں ایک خاکہ: یہ کوئی فائل نہیں پڑھتا اور کچھ نہیں بھیجتا۔", short: "فرضی ڈیٹا کے ساتھ مثال", today: "آج آپ کے پاس", result: "پروڈکٹ کے ساتھ", critical: "اہم راستہ", other: "عام سرگرمی", margin: "مطلوبہ منافع کا مارجن", impact: "اثر", likelihood: "امکان", approved: "منظور شدہ", planned: "منصوبہ", stamp: "منظور", photo: "تصویر" },
  });
  const count = spec ? itemsOf(spec) : 0;
  const last = count + 1; // one step per item, then the verdict
  const [step, setStep] = useState(last);
  useEffect(() => {
    if (!spec || !onScreen) { setStep(last); return; }
    const still = typeof window.matchMedia !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) return;
    // owner 2026-12-23 10:10: the first frame a visitor sees is the finished result, painted at once; the walk-through replays only after it has been seen
    let current = last;
    const timer = window.setInterval(() => { current = current >= last + 6 ? 0 : current + 1; setStep(Math.min(current, last)); }, 750);
    return () => window.clearInterval(timer);
  }, [Boolean(spec), id, last, onScreen]); // eslint-disable-line react-hooks/exhaustive-deps -- spec is rebuilt each render in compact mode
  if (!spec) return null;
  // a card far below the screen: the frame of its picture, empty, until it comes near
  if (!near) return <figure ref={ref} className="ps-stage ps-compact" data-wait="" aria-hidden="true" style={{ margin: 0 }} />;
  const done = step >= last;
  const status = say(spec.status[done ? 2 : step < Math.ceil(count / 2) ? 0 : 1], lang);
  const shown = (index: number) => step > index;
  // owner 2026-12-23 10:03 «أشرطة فارغة»: while the walk-through replays, an item not reached yet stays visible at a third of its size with its figure dimmed, never an empty bar or a dash
  const grow = (index: number, value: number) => (shown(index) ? value : Math.round(value * 0.3));
  const dim = (index: number) => (shown(index) ? undefined : "");

  const body = (() => {
    switch (spec.kind) {
      case "bars": return (
        <div className="ps-bars">{spec.bars!.map((bar, index) => (
          <div key={index} className="ps-bar" data-tone={bar.tone}><span>{say(bar.label, lang)}</span><i><b style={{ width: `${grow(index, bar.value)}%` }} /></i><em dir="ltr" data-dim={dim(index)}>{`${bar.value}%`}</em></div>
        ))}</div>
      );
      case "gantt": return (
        <div className="ps-gantt">
          {spec.tasks!.map((task, index) => (
            <div key={index} className="ps-task" data-critical={task.critical ? "" : undefined}><span>{say(task.label, lang)}</span><i><b style={{ insetInlineStart: `${task.start}%`, width: `${grow(index, task.len)}%` }} /></i></div>
          ))}
          {compact ? null : <div className="ps-legend"><span><i data-critical="" />{t.critical}</span><span><i />{t.other}</span></div>}
        </div>
      );
      case "flow": return (
        <>
          <div className="sl-flow ps-flow">{spec.nodes!.map((node, index) => <React.Fragment key={index}>{index ? <span className="sl-wire" aria-hidden="true" /> : null}<span className="sl-node" data-on={step > index ? "" : undefined}>{say(node, lang)}</span></React.Fragment>)}</div>
          {spec.rows!.map((row, index) => <div key={index} className="sl-row" data-in={step > index + 1 ? "" : undefined} data-tone={row.tone}><span>{say(row.label, lang)}</span><span className="sl-v" dir="ltr">{row.value}</span></div>)}
        </>
      );
      case "invest": return (
        <div className="ps-invest">
          <svg viewBox="0 0 300 110" className="ps-curve" aria-hidden="true" data-in={step > 0 ? "" : undefined}>
            <line x1="0" y1="62" x2="300" y2="62" className="ps-zero" />
            <path d="M0 62 C 30 70, 60 96, 95 98 S 150 80, 180 56 S 250 14, 300 8" className="ps-line" />
          </svg>
          {compact ? null : <div className="sl-slider"><small>{t.margin}</small><div className="sl-track"><i /><b /></div></div>}
          <div className="sl-kpis">{spec.kpis!.map((kpi, index) => <span key={index} data-in={shown(index) ? "" : undefined}>{say(kpi.label, lang)}<b dir="ltr" data-bad={kpi.tone === "bad" ? "" : undefined} data-dim={dim(index)}>{kpi.value}</b></span>)}</div>
        </div>
      );
      case "chat": return (
        <div className="ps-chat">{spec.chat!.map((line, index) => <p key={index} className="ps-bubble" data-from={line.from} data-in={shown(index) ? "" : undefined}>{say(line.text, lang)}</p>)}</div>
      );
      case "week": return (
        <div className="ps-week">{spec.bars!.map((day, index) => (
          <div key={index} className="ps-day" data-tone={day.tone} data-in={shown(index) ? "" : undefined}><small>{say(day.label, lang)}</small><i><b style={{ height: `${grow(index, day.value)}%` }} /></i><em dir="ltr" data-dim={dim(index)}>{`${day.value}%`}</em><span className="ps-tick">✓</span></div>
        ))}</div>
      );
      case "ring": {
        const value = Number.parseFloat(spec.kpis?.[0]?.value ?? "0") || 0;
        const plan = Number.parseFloat(spec.kpis?.[1]?.value ?? "0") || 0;
        const arc = (pct: number) => `${(pct / 100) * 276.5} 276.5`;
        const now = done ? value : Math.round(value * Math.max(0.3, step / last));
        return (
          <div className="ps-ring">
            <svg viewBox="0 0 110 110" aria-hidden="true"><circle cx="55" cy="55" r="44" className="ps-ring-bg" /><circle cx="55" cy="55" r="44" className="ps-ring-plan" strokeDasharray={arc(plan)} /><circle cx="55" cy="55" r="44" className="ps-ring-val" strokeDasharray={arc(now)} /><text x="55" y="52" textAnchor="middle" className="ps-ring-num" direction="ltr">{`${now}%`}</text><text x="55" y="70" textAnchor="middle" className="ps-ring-cap">{t.approved}</text></svg>
            <div className="ps-bars">{spec.bars!.slice(0, compact ? 3 : 4).map((bar, index) => (
              <div key={index} className="ps-bar" data-tone={bar.tone}><span>{say(bar.label, lang)}</span><i><b style={{ width: `${grow(index, bar.value)}%` }} /></i><em dir="ltr" data-dim={dim(index)}>{`${bar.value}%`}</em></div>
            ))}</div>
          </div>
        );
      }
      case "tiles": return (
        <div className="ps-tiles">{spec.bars!.map((tile, index) => (
          <div key={index} className="ps-tile" data-tone={tile.tone} data-in={shown(index) ? "" : undefined}><small>{say(tile.label, lang)}</small><b dir="ltr" data-dim={dim(index)}>{`${tile.value}%`}</b><i><u style={{ width: `${grow(index, tile.value)}%` }} /></i></div>
        ))}</div>
      );
      case "heat": {
        // a 3 × 3 risk grid: a project on plan sits low, a warning in the middle, a late one high
        const cell = (tone?: string) => (tone === "bad" ? 2 : tone === "warn" ? 4 : 6);
        return (
          <div className="ps-heat">
            <div className="ps-grid">{Array.from({ length: 9 }, (_, index) => (
              <span key={index} data-level={index === 2 ? "hi" : index === 4 || index === 1 || index === 5 ? "mid" : "lo"}>{spec.bars!.map((bar, i) => (cell(bar.tone) === index ? <b key={i} data-tone={bar.tone} data-dim={dim(i)}>{say(bar.label, lang)}</b> : null))}</span>
            ))}</div>
            <small className="ps-axis-y">{t.likelihood}</small><small className="ps-axis-x">{t.impact}</small>
          </div>
        );
      }
      case "columns": return (
        <div className="ps-cols">{spec.bars!.map((col, index) => (
          <div key={index} className="ps-col" data-tone={col.tone}><em dir="ltr" data-dim={dim(index)}>{`${col.value}%`}</em><i><b style={{ height: `${grow(index, col.value)}%` }} /></i><small>{say(col.label, lang)}</small></div>
        ))}</div>
      );
      case "quiz": return (
        <div className="ps-quiz">
          <p dir="ltr">{spec.quiz!.sentence}</p>
          <div dir="ltr">{spec.quiz!.choices.map((choice, index) => <span key={choice} data-in={shown(index) ? "" : undefined} data-pick={choice === spec.quiz!.answer ? "right" : choice === spec.quiz!.picked ? "wrong" : undefined}>{choice}</span>)}</div>
          <small dir="auto">{say(spec.quiz!.why, lang)}</small>
        </div>
      );
      default: return (
        <div className="ps-list" data-look={spec.look}>
          {spec.rows!.map((row, index) => <div key={index} className="sl-row" data-in={shown(index) ? "" : undefined} data-tone={row.tone}>{spec.look === "checklist" ? <span className="ps-check" data-on={row.tone === "ok" ? "" : undefined} /> : null}<span>{say(row.label, lang)}</span>{spec.photos && row.tone === "ok" ? <span className="ps-photo">{t.photo}</span> : null}<span className="sl-v" dir="ltr">{row.value}</span></div>)}
          {spec.look === "stamp" ? <span className="ps-stamp" data-in={done ? "" : undefined}>{t.stamp}</span> : null}
        </div>
      );
    }
  })();

  return (
    <figure ref={ref} className={compact ? "ps-stage ps-compact" : "sl-stage ps-stage"} role="img" aria-label={say(spec.label, lang)} data-stage={spec.kind} data-offer={id} data-still={onScreen ? undefined : ""} style={{ margin: 0 }}>
      {spec.paper ? (
        <div className="sl-sheet ps-paper" aria-hidden="true">
          <span className="ps-tag">{t.today}</span>
          <h3>{say(spec.paper.title, lang)}</h3><div className="sl-meta">{say(spec.paper.meta, lang)}</div>
          <div className="sl-bar" /><div className="sl-bar s" />
          {spec.paper.lines.map((line, index) => <div key={index} className="sl-ln" data-state={step > index ? "hit" : undefined}><span>{say(line.label, lang)}</span><b dir="ltr">{line.value}</b></div>)}
          <div className="sl-bar t" /><div className="sl-bar" /><div className="sl-bar s" />
          <div className="sl-beam" />
        </div>
      ) : null}
      <div className="sl-ledger ps-win" data-kind={spec.kind} aria-hidden="true" data-wide={spec.kind === "gantt" || spec.kind === "bars" ? "" : undefined} data-solo={spec.paper || compact ? undefined : ""}>
        {compact ? null : <div className="ps-dots"><i /><i /><i /><span>{t.result}</span></div>}
        <div className="sl-ledger-hd"><strong>{say(spec.title, lang)}</strong><span className="sl-chip" data-bad={done && spec.verdict.tone === "bad" ? "" : undefined} data-warn={done && spec.verdict.tone === "warn" ? "" : undefined}>{status}</span></div>
        {spec.kind !== "invest" && spec.kind !== "ring" && spec.kpis ? <div className="sl-kpis ps-kpis">{spec.kpis.map((kpi, index) => <span key={index}>{say(kpi.label, lang)}<b dir="ltr" data-bad={kpi.tone === "bad" ? "" : undefined} data-dim={done ? undefined : ""}>{kpi.value}</b></span>)}</div> : null}
        {body}
        <div className="sl-verdict ps-verdict" data-in={done ? "" : undefined} data-tone={spec.verdict.tone}><span className="sl-ring" /><span>{say(spec.verdict.text, lang)}</span></div>
      </div>
      <figcaption className={compact ? "ps-cap" : "sl-note"}>{compact ? t.short : t.note}</figcaption>
    </figure>
  );
}
