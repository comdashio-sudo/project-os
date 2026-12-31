import { formatNumber } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { CLAIM_LINES, claimTotals, type ClaimLine } from "@shared/storeClaimSample";
import React, { useEffect, useRef, useState } from "react";
import "./claimCheck.css";

// «Before and after» of a contractor's bill checked before you pay (daily round 2026-12-31): the twelve items of the sample claim, each claimed value beside the
// right one, and the 22,856 riyals of difference split into the four items that carry it. Pressing an item, on the bar or in the table, shows how its figure was
// cut and what to ask the contractor for. Every figure comes from shared/storeClaimSample.ts, which its test holds to the sample's own Excel files.

const n = (value: number) => <bdi dir="ltr">{formatNumber(value)}</bdi>;
const TOTAL = claimTotals();
const CUT = CLAIM_LINES.filter(line => line.cut).sort((a, b) => b.gap - a.gap);

export function ClaimCheck({ open, href }: { open: string; href: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { claimed: "يطالب المقاول", right: "القيمة الصحيحة", gap: "الفرق", of: (cut: number, all: number) => `في ${cut} بنود من ${all}`, bar: "أين الفرق؟ اضغط أي جزء", item: "البند", claimV: "المطالبة", rightV: "الصحيح", diff: "الفرق", all: "المجموع", ok: "مطابق",
      unit: { m3: "م³", m2: "م²", t: "طن", point: "نقطة" }, asked: "المطالبة:", sum: "الصحيح:", ask: "اطلب",
      rate: (claimed: number, rate: number) => <>سعر المستخلص {n(claimed)} وسعر العقد {n(rate)}.</>, rateAsk: (rate: number) => <>تصحيح السعر إلى سعر العقد {n(rate)}.</>,
      over: (claimed: number, boq: number, u: string) => <>المطالب به {n(claimed)} {u} وجدول الكميات {n(boq)} {u}، بلا أمر تغيير.</>, overAsk: (extra: number, u: string) => <>أمر تغيير معتمد للزيادة ({n(extra)} {u}) قبل دفعها.</>,
      uninspected: (approved: number, claimed: number, u: string) => approved ? <>طلبات الفحص المعتمدة تغطي {n(approved)} {u} فقط من {n(claimed)}.</> : <>لا يوجد طلب فحص معتمد لهذا البند.</>, uninspectedAsk: (extra: number, u: string) => <>طلب فحص معتمد لـ{n(extra)} {u} قبل دفعها.</>,
      caption: "مستخلص مختلق لمشروع ومقاول مختلقين." },
    en: { claimed: "The contractor claims", right: "The right value", gap: "Difference", of: (cut: number, all: number) => `in ${cut} of ${all} items`, bar: "Where is the difference? Press any part", item: "Item", claimV: "Claimed", rightV: "Right", diff: "Gap", all: "Total", ok: "matches",
      unit: { m3: "m³", m2: "m²", t: "t", point: "points" }, asked: "Claimed:", sum: "Right:", ask: "Ask for",
      rate: (claimed: number, rate: number) => <>The claim's rate is {n(claimed)}; the contract's is {n(rate)}.</>, rateAsk: (rate: number) => <>the rate corrected to the contract's {n(rate)}.</>,
      over: (claimed: number, boq: number, u: string) => <>{n(claimed)} {u} claimed against {n(boq)} {u} in the bill of quantities, with no change order.</>, overAsk: (extra: number, u: string) => <>an approved change order for the extra {n(extra)} {u} before paying it.</>,
      uninspected: (approved: number, claimed: number, u: string) => approved ? <>Approved inspections cover only {n(approved)} {u} of {n(claimed)}.</> : <>There is no approved inspection for this item.</>, uninspectedAsk: (extra: number, u: string) => <>an approved inspection for {n(extra)} {u} before paying it.</>,
      caption: "A made-up claim for a made-up project and contractor." },
    ur: { claimed: "ٹھیکیدار مانگتا ہے", right: "درست رقم", gap: "فرق", of: (cut: number, all: number) => `${all} میں سے ${cut} مدوں میں`, bar: "فرق کہاں ہے؟ کوئی حصہ دبائیں", item: "مد", claimV: "مطالبہ", rightV: "درست", diff: "فرق", all: "کل", ok: "درست",
      unit: { m3: "m³", m2: "m²", t: "ٹن", point: "پوائنٹ" }, asked: "مطالبہ:", sum: "درست:", ask: "مانگیں",
      rate: (claimed: number, rate: number) => <>بل کا نرخ {n(claimed)} ہے اور معاہدے کا {n(rate)}۔</>, rateAsk: (rate: number) => <>نرخ کو معاہدے کے {n(rate)} پر درست کرنا۔</>,
      over: (claimed: number, boq: number, u: string) => <>{n(claimed)} {u} کا مطالبہ، جبکہ مقداروں کے جدول میں {n(boq)} {u}، تبدیلی کے حکم کے بغیر۔</>, overAsk: (extra: number, u: string) => <>اضافی {n(extra)} {u} کے لیے منظور شدہ تبدیلی کا حکم، ادائیگی سے پہلے۔</>,
      uninspected: (approved: number, claimed: number, u: string) => approved ? <>منظور شدہ معائنے {n(claimed)} میں سے صرف {n(approved)} {u} کا احاطہ کرتے ہیں۔</> : <>اس مد کا کوئی منظور شدہ معائنہ نہیں۔</>, uninspectedAsk: (extra: number, u: string) => <>{n(extra)} {u} کا منظور شدہ معائنہ، ادائیگی سے پہلے۔</>,
      caption: "ایک فرضی پروجیکٹ اور ٹھیکیدار کا فرضی بل۔" },
  });
  const [chosen, setChosen] = useState(CUT[0].code);
  // the checks come in one by one the first time the bill is seen; drawn pages and reduced motion show it whole
  const box = useRef<HTMLElement>(null);
  const [phase, setPhase] = useState<"still" | "wait" | "on">("still");
  useEffect(() => {
    const node = box.current;
    if (!node || typeof IntersectionObserver === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    if (node.getBoundingClientRect().top < window.innerHeight * 0.9) return;
    setPhase("wait");
    const watch = new IntersectionObserver(seen => { if (seen.some(item => item.isIntersecting)) { setPhase("on"); watch.disconnect(); } }, { threshold: 0.2 });
    watch.observe(node);
    return () => watch.disconnect();
  }, []);
  const why = (line: ClaimLine) => {
    const u = t.unit[line.unit], parts: { says: React.ReactNode; ask: React.ReactNode }[] = [];
    if (line.cut?.rate) parts.push({ says: t.rate(line.claimedRate, line.rate), ask: t.rateAsk(line.rate) });
    if (line.cut?.overBoq) parts.push({ says: t.over(line.claimed, line.boq, u), ask: t.overAsk(line.claimed - line.boq, u) });
    if (line.cut?.uninspected) parts.push({ says: t.uninspected(line.approved, line.claimed, u), ask: t.uninspectedAsk(line.claimed - line.approved, u) });
    return (
      <div className="cc-why" aria-live="polite">
        <p><span>{t.asked}</span> {n(line.claimed)} {u} × {n(line.claimedRate)} = {n(line.claimValue)}</p>
        {parts.map((part, index) => <p key={index} data-says="">{part.says}</p>)}
        <p><span>{t.sum}</span> {n(line.rightQty)} {u} × {n(line.rate)} = {n(line.rightValue)}</p>
        {parts.map((part, index) => <p key={`a${index}`} data-ask=""><b>{t.ask}:</b> {part.ask}</p>)}
      </div>
    );
  };
  return (
    <figure className="cc" data-scene="claim-check" data-phase={phase} ref={box}>
      <dl className="cc-sum">
        <div><dt>{t.claimed}</dt><dd>{n(TOTAL.claimed)}</dd></div>
        <div><dt>{t.right}</dt><dd>{n(TOTAL.right)}</dd></div>
        <div data-gap=""><dt>{t.gap} <small>{t.of(TOTAL.cut, CLAIM_LINES.length)}</small></dt><dd>{n(TOTAL.gap)}</dd></div>
      </dl>
      <p className="cc-bar-title">{t.bar}</p>
      <div className="cc-bar">{CUT.map((line, index) => (
        <button key={line.code} type="button" data-tone={index} aria-pressed={line.code === chosen} style={{ flexGrow: line.gap, "--i": index } as React.CSSProperties} onClick={() => setChosen(line.code)}>
          <b>{line.name[language]}</b><span>{n(line.gap)}</span>
        </button>
      ))}</div>
      <table className="cc-table">
        <thead><tr><th>{t.item}</th><th>{t.claimV}</th><th>{t.rightV}</th><th>{t.diff}</th></tr></thead>
        <tbody>{CLAIM_LINES.map((line, index) => {
          const tone = CUT.findIndex(cut => cut.code === line.code), on = line.code === chosen;
          return (
            <React.Fragment key={line.code}>
              <tr data-cut={line.cut ? tone : undefined} data-on={on ? "" : undefined} style={{ "--i": index } as React.CSSProperties}>
                <td>{line.cut ? <button type="button" aria-pressed={on} onClick={() => setChosen(line.code)}><small>{line.code}</small> {line.name[language]}</button> : <><small>{line.code}</small> {line.name[language]}</>}</td>
                <td>{n(line.claimValue)}</td><td>{n(line.rightValue)}</td>
                <td>{line.gap ? <b>{n(line.gap)}</b> : <span className="cc-ok"><i aria-hidden="true">✓</i> {t.ok}</span>}</td>
              </tr>
              {on ? <tr className="cc-open"><td colSpan={4}>{why(line)}</td></tr> : null}
            </React.Fragment>
          );
        })}</tbody>
        <tfoot><tr><td>{t.all}</td><td>{n(TOTAL.claimed)}</td><td>{n(TOTAL.right)}</td><td><b>{n(TOTAL.gap)}</b></td></tr></tfoot>
      </table>
      <figcaption>{t.caption} <a href={href} target="_blank" rel="noopener" data-cta="open-sample">{open}</a></figcaption>
    </figure>
  );
}
