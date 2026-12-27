import { formatNumber } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { DOCS_SAMPLE } from "@shared/storeDocsSample";
import { DOCS_MATCH, DOCS_MATCH_COPY, docsMatchTotals } from "@shared/storeDocsMatch";
import React, { useEffect, useRef, useState } from "react";
import "./docsMatch.css";

// «Before and after» of documents to Excel, drawn from the page's own sample (daily round 2026-12-27): the eleven scanned pages as they arrived, then the file's
// «مطابقة السندات» sheet, note by note, each copied sum beside the total printed under it, the gap zero, and the page 8 copy set aside and asked about. It replaces a
// picture of another sample (645 cells, invoices of a made-up shop) that disagreed with the figures above it and showed Urdu readers the English picture.

const money = (value: number) => formatNumber(value, 2);
/** A gap of zero reads «0», the shortest a phone column can be; any other gap keeps its halalas. */
const gapText = (value: number) => formatNumber(value, value ? 2 : 0);
const TOTAL = docsMatchTotals();

export function DocsMatch() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "قبل وبعد: كل سند يطابق مجموعه المطبوع", lead: `قبل: ${DOCS_SAMPLE.pages} صفحة ممسوحة لعشرة سندات، إحداها نسخة مكررة. بعد: ${TOTAL.rows} صف في جدول، ومجموع كل سند يساوي المطبوع أسفله. هذه ورقة «مطابقة السندات» من الملف الذي تفتحه أعلى الصفحة.`,
      before: "ما وصلنا", after: "ورقة المطابقة في ملفك", page: (n: number) => `الصفحة ${n}`, copy: "نسخة", note: "السند", rows: "الصفوف", rowsIn: (n: number) => `${n} ${n % 100 === 0 ? "صف" : n % 100 > 10 ? "صفاً" : "صفوف"}`, copied: "ما نقلناه", printed: "المطبوع", gap: "الفرق", asked: (n: number) => n === 1 ? "سؤال واحد" : `${n} أسئلة`,
      set: (page: number, note: number) => `الصفحة ${page} نسخة ثانية من السند ${note}: لم ندخلها مرتين، وسألناك هل هي نسخة أم استلام ثانٍ.`, all: "المجموع",
      asks: `${TOTAL.questions} أسئلة كتبناها بدل التخمين: كمية ناقصة، وسعر تحت الختم، وإجماليان لا يساويان الكمية × السعر، وسند مكرر.`, caption: "سندات مقهى مختلق، وليست من عمل عميل." },
    en: { title: "Before and after: every note matches its printed total", lead: `Before: ${DOCS_SAMPLE.pages} scanned pages of ten delivery notes, one of them a second copy. After: ${TOTAL.rows} rows in a table, and the sum of every note equals the total printed under it. This is the «Matching» sheet of the file you can open at the top of the page.`,
      before: "What reached us", after: "The matching sheet in your file", page: (n: number) => `Page ${n}`, copy: "copy", note: "Note", rows: "Rows", rowsIn: (n: number) => `${n} rows`, copied: "We copied", printed: "Printed", gap: "Gap", asked: (n: number) => n === 1 ? "1 question" : `${n} questions`,
      set: (page: number, note: number) => `Page ${page} is a second copy of note ${note}: we did not enter it twice, and asked whether it is a copy or a second delivery.`, all: "Total",
      asks: `${TOTAL.questions} questions we wrote instead of guessing: a missing quantity, a price under a stamp, two totals that are not quantity × price, and a repeated note.`, caption: "Notes of a made-up café, not a customer's work." },
    ur: { title: "پہلے اور بعد: ہر رسید اپنے چھپے ہوئے کل سے ملتی ہے", lead: `پہلے: دس رسیدوں کے ${DOCS_SAMPLE.pages} اسکین شدہ صفحے، جن میں ایک دوسری نقل ہے۔ بعد: جدول میں ${TOTAL.rows} قطاریں، اور ہر رسید کا مجموعہ اس کے نیچے چھپے کل کے برابر۔ یہ اسی فائل کی «مطابقت» شیٹ ہے جو آپ صفحے کے اوپر کھول سکتے ہیں۔`,
      before: "جو ہمیں ملا", after: "آپ کی فائل میں مطابقت شیٹ", page: (n: number) => `صفحہ ${n}`, copy: "نقل", note: "رسید", rows: "قطاریں", rowsIn: (n: number) => `${n} قطاریں`, copied: "ہم نے لکھا", printed: "چھپا ہوا", gap: "فرق", asked: (n: number) => n === 1 ? "1 سوال" : `${n} سوال`,
      set: (page: number, note: number) => `صفحہ ${page} رسید ${note} کی دوسری نقل ہے: ہم نے اسے دو بار نہیں لکھا، اور پوچھا کہ یہ نقل ہے یا دوسری وصولی۔`, all: "کل",
      asks: `${TOTAL.questions} سوال جو ہم نے اندازے کے بجائے لکھے: ایک غائب مقدار، مہر کے نیچے ایک قیمت، دو کل جو مقدار × قیمت نہیں، اور ایک دہرائی گئی رسید۔`, caption: "ایک فرضی کیفے کی رسیدیں، کسی گاہک کا کام نہیں۔" },
  });
  // Rows come in one by one the first time the ledger is seen; drawn pages and reduced motion show it whole, so nothing waits on the script.
  const box = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"still" | "wait" | "on">("still");
  useEffect(() => {
    const node = box.current;
    if (!node || typeof IntersectionObserver === "undefined" || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    if (node.getBoundingClientRect().top < window.innerHeight * 0.9) return;
    setPhase("wait");
    const watch = new IntersectionObserver(seen => { if (seen.some(item => item.isIntersecting)) { setPhase("on"); watch.disconnect(); } }, { threshold: 0.25 });
    watch.observe(node);
    return () => watch.disconnect();
  }, []);
  return (
    <section className="sl-sec" style={{ paddingTop: 0 }} data-section="before-after"><div className="sl-wrap dm" ref={box} data-phase={phase}>
      <div className="dm-head"><h2 className="sl-h2">{t.title}</h2><p>{t.lead}</p></div>
      <figure className="dm-scene" data-scene="docs-match">
        <div className="dm-before">
          <b>{t.before}</b>
          <ol className="dm-papers">{Array.from({ length: DOCS_SAMPLE.pages }, (_, index) => index + 1).map(page => (
            <li key={page} data-copy={page === DOCS_MATCH_COPY.page ? "" : undefined} style={{ "--i": page } as React.CSSProperties} aria-label={t.page(page)}>
              <i aria-hidden="true" /><span>{page === DOCS_MATCH_COPY.page ? t.copy : page}</span>
            </li>
          ))}</ol>
        </div>
        <div className="dm-after">
          <b>{t.after}</b>
          <table className="dm-ledger">
            <thead><tr><th>{t.note}</th><th>{t.rows}</th><th>{t.copied}</th><th>{t.printed}</th><th>{t.gap}</th></tr></thead>
            <tbody>{DOCS_MATCH.map((item, index) => (
              <React.Fragment key={item.note}>
                <tr style={{ "--i": index } as React.CSSProperties} data-asked={item.questions ? "" : undefined}>
                  <td><bdi>{item.note}</bdi><small className="dm-rows-in">{t.rowsIn(item.rows)}</small>{item.questions ? <small>{t.asked(item.questions)}</small> : null}</td>
                  <td>{item.rows}</td><td>{money(item.copied)}</td><td>{money(item.printed)}</td>
                  <td data-gap={item.printed - item.copied}><span aria-hidden="true">✓</span> {gapText(item.printed - item.copied)}</td>
                </tr>
                {item.note === DOCS_MATCH_COPY.note ? <tr className="dm-set" style={{ "--i": index } as React.CSSProperties}><td colSpan={5}>{t.set(DOCS_MATCH_COPY.page, DOCS_MATCH_COPY.note)}</td></tr> : null}
              </React.Fragment>
            ))}</tbody>
            <tfoot><tr style={{ "--i": DOCS_MATCH.length } as React.CSSProperties}><td>{t.all}<small className="dm-rows-in">{t.rowsIn(TOTAL.rows)}</small></td><td>{TOTAL.rows}</td><td>{money(TOTAL.copied)}</td><td>{money(TOTAL.printed)}</td><td data-gap={TOTAL.printed - TOTAL.copied}><span aria-hidden="true">✓</span> {gapText(TOTAL.printed - TOTAL.copied)}</td></tr></tfoot>
          </table>
        </div>
        <p className="dm-asks">{t.asks}</p>
        <figcaption>{t.caption}</figcaption>
      </figure>
    </div></section>
  );
}
