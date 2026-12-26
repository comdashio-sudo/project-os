import React from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import "../../../pages/zeroDataEntryXml.css";

// Zero Data Entry's offer page shows what the e-invoice month checker gives back (coordinator, 2026-12-25): the result of its made-up try-out month
// (server/zatcaSample.ts, 40 files from five suppliers), as the screen draws it: how many invoices had no error we found, how many go back to the
// supplier, the question for the buyer, the VAT at stake, and the largest invoice to send back. What it does not do (read ordinary PDFs or photos,
// check the digital signature's validity or the order of elements) is never shown as done.
const TEXT = {
  ar: { rest: "والخمسة الباقية: فاتورة فرقها هللة تقريب، وإيصالان برمز QR فقط، وصورة لم نقرأ رمزها، وعرض سعر ليس فاتورة.", caption: "نتيجة الشهر التجريبي: 40 ملفاً مختلقاً لخمسة موردين", fine: "لم نجد فيها خطأ", back: "تُرد للمورد", ask: "سؤال لك", stake: "ضريبة مختلفة في الفواتير المردودة:", riyal: "ريال", withVat: "ريال، الفرق شامل الضريبة", seller: "شركة الأفق لتجارة الحديد", cause: "إجمالي البنود لا يطابق مجموع أسطرها", seller2: "مصنع النخبة للخرسانة الجاهزة", cause2: "الضريبة محسوبة خطأ" },
  en: { rest: "The other five: an invoice off by a halala of rounding, two receipts with a QR only, a photo whose code we didn't read, and a quote that isn't an invoice.", caption: "The try-out month's result: 40 made-up files from five suppliers", fine: "no error we found", back: "go back to the supplier", ask: "question for you", stake: "VAT that differs in the invoices sent back:", riyal: "SAR", withVat: "SAR, the difference includes VAT", seller: "Al Ofuq Steel Trading", cause: "The items' total doesn't match its lines", seller2: "Al Nukhba Ready Mix", cause2: "The VAT is worked out wrong" },
  ur: { rest: "باقی پانچ: ایک انوائس جس میں ایک ہللہ کا راؤنڈنگ فرق ہے، دو رسیدیں صرف QR والی، ایک تصویر جس کا کوڈ ہم نہیں پڑھ سکے، اور ایک کوٹیشن جو انوائس نہیں۔", caption: "آزمائشی مہینے کا نتیجہ: پانچ سپلائرز کی 40 فرضی فائلیں", fine: "کوئی غلطی نہیں ملی", back: "سپلائر کو واپس", ask: "آپ کے لیے سوال", stake: "واپس کی جانے والی انوائسز میں مختلف ٹیکس:", riyal: "ریال", withVat: "ریال، فرق ٹیکس سمیت", seller: "شركة الأفق لتجارة الحديد", cause: "اشیا کا مجموعہ اس کی سطروں سے نہیں ملتا", seller2: "مصنع النخبة للخرسانة الجاهزة", cause2: "ٹیکس غلط حساب کیا گیا" },
};

/** the try-out month's two largest invoices to send back, as the month checker and the screen give them (server/zatcaScene.test.ts holds them to it) */
const ROWS = [{ invoice: "AF-1182", amount: "11,256.48", seller: "seller", cause: "cause" }, { invoice: "INV-1184", amount: "1.00", seller: "seller2", cause: "cause2" }] as const;
const FIGS = { fine: 30, back: 4, ask: 1, vat: "1,469.23" } as const;

export function ZeroDataEntryXmlScene() {
  const { language } = useLanguage();
  const t = pickLanguage(language, TEXT);
  return (
    <figure className="zx zx-scene" dir={language === "en" ? "ltr" : "rtl"} aria-label={t.caption} data-scene="zero-data-entry-xml">
      <figcaption className="zx-small">{t.caption}</figcaption>
      <div className="zx-figs"><div><b>{FIGS.fine}</b><span>{t.fine}</span></div><div className="is-back"><b>{FIGS.back}</b><span>{t.back}</span></div><div><b>{FIGS.ask}</b><span>{t.ask}</span></div></div>
      <p className="zx-small" data-scene-rest>{t.rest}</p>
      <p className="zx-stake">{t.stake} <b dir="ltr">{FIGS.vat}</b> {t.riyal}</p>
      <div className="zx-list">
        {ROWS.map(r => (
          <div key={r.invoice} className="zx-row zx-row-static"><span className="zx-row-main"><span className="zx-row-top"><b>{r.invoice}</b> · <bdi>{t[r.seller]}</bdi></span><span className="zx-cause">{t[r.cause]}</span></span><span className="zx-amount" dir="ltr">{r.amount}<small>{t.withVat}</small></span></div>
        ))}
      </div>
    </figure>
  );
}
