import { useLanguage } from "@/contexts/LanguageContext";
import { formatNumber } from "@/components/ds/format";
import { pickLanguage } from "@/lib/language";
import { DOCS_SAMPLE, rowBox, rowFlag, SAMPLE_PAGES, type RowFlag } from "@shared/storeDocsSample";
import React, { useState } from "react";

// «Documents to Excel», tried by the visitor on a real run (shared/storeDocsSample.ts): the scan beside the rows it became. A row chosen in the table is framed
// on the scan and enlarged under it, so the reader checks our copy with their own eyes; a row we were not sure of says what we ask instead of a guess.

const { width: W, height: H } = DOCS_SAMPLE.scan;
/** The part of the scan that is enlarged: the figures' columns, from the total to the quantity. */
const STRIP = { left: 60, width: 520, height: 104 };
const pct = (value: number, of: number) => `${(value / of) * 100}%`;
const money = (value: number) => formatNumber(value, 2);

export function DocsSample() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { tabs: { 11: "ختم فوق السعر", 1: "كمية ناقصة", 8: "سند مكرر" } as Record<number, string>, pick: "اختر مشكلة، ثم اضغط أي سطر لتراه في الورقة.", scan: (page: number) => `الورقة كما وصلت، الصفحة ${page} من ${DOCS_SAMPLE.pages}`, table: "ما صار في Excel", close: "السطر نفسه في الورقة", item: "الصنف", quantity: "الكمية", price: "السعر", total: "الإجمالي",
      fine: "الكمية × السعر = الإجمالي. السطر مطابق.", price_: (v: string) => `السعر تحت الختم. الحساب يعطي ${v}، فتركناه فارغاً وسألنا.`, quantity_: (v: string) => `الكمية غير مكتوبة. الحساب يعطي ${v}، فتركناها فارغة وسألنا.`, total_: (v: string, w: string) => `الحساب يعطي ${v} والمكتوب ${w}. نقلنا المكتوب وسألنا أيهما الصحيح.`,
      copy: (page: number) => `هذه الورقة نسخة من الصفحة ${page}. لم ندخلها مرتين، وسألنا: هل هي نسخة فعلاً أم استلام ثانٍ؟`, ask: "سؤال", caption: "تنفيذ حقيقي على سندات مقهى مختلق، وليس من عمل عميل." },
    en: { tabs: { 11: "A stamp over the price", 1: "A missing quantity", 8: "The same note twice" } as Record<number, string>, pick: "Choose a problem, then press any row to see it on the paper.", scan: (page: number) => `The paper as it arrived, page ${page} of ${DOCS_SAMPLE.pages}`, table: "What it became in Excel", close: "The same row on the paper", item: "Item", quantity: "Quantity", price: "Price", total: "Total",
      fine: "Quantity × price = total. The row matches.", price_: (v: string) => `The price is under the stamp. The other figures give ${v}, so we left it empty and asked.`, quantity_: (v: string) => `The quantity is not written. The other figures give ${v}, so we left it empty and asked.`, total_: (v: string, w: string) => `The figures give ${v} and the paper says ${w}. We copied the paper and asked which is right.`,
      copy: (page: number) => `This paper is a copy of page ${page}. We did not enter it twice, and asked: is it a copy, or a second delivery?`, ask: "question", caption: "A real run on the notes of a made-up café, not a customer's work. The notes are in Arabic." },
    ur: { tabs: { 11: "قیمت پر مہر", 1: "مقدار غائب", 8: "ایک رسید دو بار" } as Record<number, string>, pick: "مسئلہ چنیں، پھر کسی قطار کو دبائیں تاکہ وہ کاغذ پر نظر آئے۔", scan: (page: number) => `کاغذ جیسا ملا، صفحہ ${page} از ${DOCS_SAMPLE.pages}`, table: "Excel میں جو بنا", close: "کاغذ پر وہی قطار", item: "شے", quantity: "مقدار", price: "قیمت", total: "کل",
      fine: "مقدار × قیمت = کل۔ قطار درست ہے۔", price_: (v: string) => `قیمت مہر کے نیچے ہے۔ حساب سے ${v} بنتی ہے، اس لیے خالی چھوڑ کر پوچھا۔`, quantity_: (v: string) => `مقدار لکھی نہیں۔ حساب سے ${v} بنتی ہے، اس لیے خالی چھوڑ کر پوچھا۔`, total_: (v: string, w: string) => `حساب سے ${v} بنتا ہے اور کاغذ پر ${w} ہے۔ کاغذ والا لکھا اور پوچھا کہ درست کیا ہے۔`,
      copy: (page: number) => `یہ کاغذ صفحہ ${page} کی نقل ہے۔ ہم نے اسے دو بار نہیں لکھا، اور پوچھا: نقل ہے یا دوسری وصولی؟`, ask: "سوال", caption: "ایک فرضی کیفے کی رسیدوں پر حقیقی کام، کسی گاہک کا کام نہیں۔ رسیدیں عربی میں ہیں۔" },
  });
  const [at, setAt] = useState(0);
  const page = SAMPLE_PAGES[at];
  const firstAsked = (index: number) => Math.max(0, SAMPLE_PAGES[index].rows.findIndex(row => rowFlag(row) && rowFlag(row)?.kind !== "total"));
  const [row, setRow] = useState(() => firstAsked(0));
  const chosen = page.rows[row], flag = chosen ? rowFlag(chosen) : null;
  const says = (found: RowFlag | null, total: number) => !found ? t.fine : found.kind === "price" ? t.price_(money(found.works)) : found.kind === "quantity" ? t.quantity_(formatNumber(found.works)) : t.total_(money(found.works), money(total));
  const box = rowBox(page, row), src = `/store/samples/documents-scan-${page.page}.webp`;
  const middle = box.length ? (box[0][1] + box[3][1]) / 2 + ((box[1][1] - box[0][1]) * 0.24) : 0;
  return (
    <figure className="sv-sample dx" data-sample="documents">
      <p className="dx-pick">{t.pick}</p>
      <div className="dx-tabs">{SAMPLE_PAGES.map((item, index) => <button key={item.page} type="button" aria-pressed={index === at} onClick={() => { setAt(index); setRow(firstAsked(index)); }}>{t.tabs[item.page]}</button>)}</div>
      <div className="dx-pair">
        <div className="dx-paper">
          <b>{t.scan(page.page)}</b>
          <div className="dx-scan">
            <img src={src} alt={t.scan(page.page)} width={900} height={994} decoding="async" fetchPriority="high" />
            {box.length ? <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><polygon points={box.map(point => point.join(",")).join(" ")} /></svg> : null}
          </div>
        </div>
        <div className="dx-out">
          <b>{t.table}</b>
          {page.copyOf ? <p className="dx-copy" data-ask="">{t.copy(page.copyOf)}</p> : <>
            <table>
              <thead><tr><th>{t.item}</th><th>{t.quantity}</th><th>{t.price}</th><th>{t.total}</th></tr></thead>
              <tbody>{page.rows.map((line, index) => {
                const asked = rowFlag(line);
                return (
                  <tr key={line[0]} data-ask={asked ? "" : undefined} data-on={index === row ? "" : undefined} onClick={() => setRow(index)}>
                    <td><button type="button" aria-pressed={index === row} onClick={() => setRow(index)}><bdi lang="ar">{line[0]}</bdi></button></td>
                    <td>{line[2] === null ? <em>{t.ask}</em> : formatNumber(line[2])}</td><td>{line[3] === null ? <em>{t.ask}</em> : money(line[3])}</td><td>{money(line[4])}</td>
                  </tr>
                );
              })}</tbody>
            </table>
            {chosen ? <div className="dx-close" aria-live="polite">
              <span>{t.close}</span>
              <div className="dx-strip" style={{ aspectRatio: `${STRIP.width} / ${STRIP.height}` }}><img src={src} alt="" aria-hidden="true" style={{ width: pct(W, STRIP.width), left: pct(-STRIP.left, STRIP.width), top: pct(STRIP.height / 2 - middle, STRIP.height) }} /></div>
              <p data-ask={flag ? "" : undefined}>{says(flag, chosen[4])}</p>
            </div> : null}
          </>}
        </div>
      </div>
      <figcaption>{t.caption}</figcaption>
    </figure>
  );
}
