import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { pitchOf, say, type StorePitch } from "@shared/storeMarketing";
import type { CatalogLanguage } from "@shared/productCatalog";
import React, { useEffect, useState } from "react";
import { STAGES, type StageSpec } from "./stages";
import "./productStage.css";

// Owner's order 2026-12-23: every offer's page opens on a moving picture of its own work, at Zero Data Entry's level or above (stages.ts says what each
// one draws and the honesty rule). The same frame as LiveStage: the paper the customer has today behind, the checked result in front, a chip that walks
// through the work, and a verdict. It is a drawing in the browser: it reads no file, sends nothing, and says it is an example. Motion stops for people who
// asked for less, and they see the finished picture.
export const hasStage = (id: string) => Boolean(STAGES[id] ?? pitchOf(id));

/** An offer with no picture of its own yet (a new one arrives with its pull request) gets one drawn from its own words: its steps as stations, what comes
 * out as the result's lines, and its outcome as the verdict. It says only what its page already says. */
export const fallbackStage = (pitch: StorePitch): StageSpec => ({
  kind: "flow", label: pitch.outcome, title: pitch.outcome,
  status: [{ ar: "يعمل", en: "Working" }, { ar: "يعمل", en: "Working" }, { ar: "جاهز", en: "Ready" }],
  nodes: pitch.how.slice(0, 3), rows: pitch.outputs.slice(0, 3).map(output => ({ label: output, value: "✓", tone: "ok" as const })),
  verdict: { tone: pitch.readiness === "live" ? "ok" : "warn", text: pitch.limits && pitch.readiness !== "live" ? pitch.limits : pitch.solution },
});

const itemsOf = (spec: StageSpec) => spec.rows?.length ?? spec.bars?.length ?? spec.tasks?.length ?? spec.chat?.length ?? spec.kpis?.length ?? 3;

/** compact: the store card's version, the result window alone with a short caption, moving only while the card is on screen. */
export function ProductStage({ id, compact = false }: { id: string; compact?: boolean }) {
  const pitch = pitchOf(id);
  const full = STAGES[id] ?? (pitch ? fallbackStage(pitch) : undefined);
  const spec = full && compact ? { ...full, paper: undefined, kpis: full.kind === "invest" ? full.kpis : undefined, rows: full.rows?.slice(0, 3), bars: full.bars?.slice(0, 3), tasks: full.tasks?.slice(0, 4), chat: full.chat?.slice(0, 2) } : full;
  const ref = React.useRef<HTMLElement>(null);
  const [onScreen, setOnScreen] = useState(!compact);
  useEffect(() => {
    if (!compact || !ref.current || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(entries => setOnScreen(entries.some(entry => entry.isIntersecting)), { rootMargin: "80px" });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [compact]);
  const { language } = useLanguage();
  const lang: CatalogLanguage = language === "en" ? "en" : language === "ur" ? "ur" : "ar";
  const t = pickLanguage(language, {
    ar: { note: "رسم توضيحي ببيانات مختلقة في المتصفح، لا يقرأ ملفاً ولا يرسل شيئاً.", short: "مثال ببيانات مختلقة", today: "اليوم عندك", result: "مع المنتج" },
    en: { note: "A drawing with made-up data in your browser: it reads no file and sends nothing.", short: "Example with made-up data", today: "What you have today", result: "With the product" },
    ur: { note: "فرضی ڈیٹا کے ساتھ براؤزر میں ایک خاکہ: یہ کوئی فائل نہیں پڑھتا اور کچھ نہیں بھیجتا۔", short: "فرضی ڈیٹا کے ساتھ مثال", today: "آج آپ کے پاس", result: "پروڈکٹ کے ساتھ" },
  });
  const count = spec ? itemsOf(spec) : 0;
  const last = count + 1; // one step per item, then the verdict
  const [step, setStep] = useState(last);
  useEffect(() => {
    if (!spec || !onScreen) return;
    const still = typeof window.matchMedia !== "function" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still) return;
    let current = 0;
    setStep(0);
    const timer = window.setInterval(() => { current = current >= last + 6 ? 0 : current + 1; setStep(Math.min(current, last)); }, 750);
    return () => window.clearInterval(timer);
  }, [Boolean(spec), id, last, onScreen]); // eslint-disable-line react-hooks/exhaustive-deps -- spec is rebuilt each render in compact mode
  if (!spec) return null;
  const done = step >= last;
  const status = say(spec.status[done ? 2 : step < Math.ceil(count / 2) ? 0 : 1], lang);
  const shown = (index: number) => step > index;

  const body = (() => {
    switch (spec.kind) {
      case "bars": return (
        <div className="ps-bars">{spec.bars!.map((bar, index) => (
          <div key={index} className="ps-bar" data-tone={bar.tone}><span>{say(bar.label, lang)}</span><i><b style={{ width: `${shown(index) ? bar.value : 0}%` }} /></i><em dir="ltr">{shown(index) ? `${bar.value}%` : "—"}</em></div>
        ))}</div>
      );
      case "gantt": return (
        <div className="ps-gantt">
          {spec.tasks!.map((task, index) => (
            <div key={index} className="ps-task" data-critical={task.critical ? "" : undefined}><span>{say(task.label, lang)}</span><i><b style={{ insetInlineStart: `${task.start}%`, width: `${shown(index) ? task.len : 0}%` }} /></i></div>
          ))}
          {compact ? null : <div className="ps-legend"><span><i data-critical="" />{lang === "ar" ? "المسار الحرج" : "Critical path"}</span><span><i />{lang === "ar" ? "نشاط عادي" : "Other activity"}</span></div>}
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
          {compact ? null : <div className="sl-slider"><small>{lang === "ar" ? "هامش الربح المطلوب" : "Target margin"}</small><div className="sl-track"><i /><b /></div></div>}
          <div className="sl-kpis">{spec.kpis!.map((kpi, index) => <span key={index} data-in={shown(index) ? "" : undefined}>{say(kpi.label, lang)}<b dir="ltr" data-bad={kpi.tone === "bad" ? "" : undefined}>{shown(index) ? kpi.value : "—"}</b></span>)}</div>
        </div>
      );
      case "chat": return (
        <div className="ps-chat">{spec.chat!.map((line, index) => <p key={index} className="ps-bubble" data-from={line.from} data-in={shown(index) ? "" : undefined}>{say(line.text, lang)}</p>)}</div>
      );
      default: return <>{spec.rows!.map((row, index) => <div key={index} className="sl-row" data-in={shown(index) ? "" : undefined} data-tone={row.tone}><span>{say(row.label, lang)}</span><span className="sl-v" dir="ltr">{row.value}</span></div>)}</>;
    }
  })();

  return (
    <figure ref={ref} className={compact ? "ps-stage ps-compact" : "sl-stage ps-stage"} role="img" aria-label={say(spec.label, lang)} data-stage={spec.kind} data-offer={id} style={{ margin: 0 }}>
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
      <div className="sl-ledger ps-win" data-kind={spec.kind} aria-hidden="true" data-wide={spec.kind === "gantt" || spec.kind === "bars" || spec.kind === "invest" ? "" : undefined} data-solo={spec.paper || compact ? undefined : ""}>
        {compact ? null : <div className="ps-dots"><i /><i /><i /><span>{t.result}</span></div>}
        <div className="sl-ledger-hd"><strong>{say(spec.title, lang)}</strong><span className="sl-chip" data-bad={done && spec.verdict.tone === "bad" ? "" : undefined} data-warn={done && spec.verdict.tone === "warn" ? "" : undefined}>{status}</span></div>
        {spec.kind !== "invest" && spec.kpis ? <div className="sl-kpis ps-kpis">{spec.kpis.map((kpi, index) => <span key={index}>{say(kpi.label, lang)}<b dir="ltr" data-bad={kpi.tone === "bad" ? "" : undefined}>{done ? kpi.value : "—"}</b></span>)}</div> : null}
        {body}
        <div className="sl-verdict ps-verdict" data-in={done ? "" : undefined} data-tone={spec.verdict.tone}><span className="sl-ring" /><span>{say(spec.verdict.text, lang)}</span></div>
      </div>
      <figcaption className={compact ? "ps-cap" : "sl-note"}>{compact ? t.short : t.note}</figcaption>
    </figure>
  );
}
