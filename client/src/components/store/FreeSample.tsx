import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { FREE_SAMPLE_TERMS, freeSampleOpen, freeSampleService } from "@shared/freeSample";
import { serviceHalalas } from "@shared/storeServices";
import React from "react";
import { storeMoney, storeVat } from "./money";
import { useServiceRows } from "./ServicesSection";

/** The offer of shared/freeSample.ts, on for this visitor now: its date by their clock, and the server's word when it has come (it says no once ten shops have taken it). */
export function useFreeSample(): boolean {
  const store = trpc.storeCommerce.storefront.useQuery(undefined, { staleTime: 60_000 });
  return freeSampleOpen(Date.now()) && (store.data as { freeSample?: boolean } | undefined)?.freeSample !== false;
}

/** Over the title: the offer in one line, leading to its conditions. */
export function FreeSampleChip() {
  const { language } = useLanguage();
  return <a href="#free-sample" className="dx-free-chip" data-cta="free-sample-more">{pickLanguage(language, { ar: "جديد: أول 5 فواتير مجاناً", en: "New: your first 5 invoices free", ur: "نیا: پہلی 5 انوائسز مفت" })}</a>;
}

/** Under the buttons at the top of the documents page: what is free, what comes after it, and the button that opens the form on it. */
export function FreeSampleOffer({ onPick }: { onPick: () => void }) {
  const { language } = useLanguage();
  const rows = useServiceRows(), net = serviceHalalas(freeSampleService(), rows), total = storeMoney(net + storeVat(net), language);
  const t = pickLanguage(language, {
    ar: { title: "أول 5 فواتير مجاناً", line: "ترى فواتيرك أنت مرتبة في Excel، ثم تقرر.", after: `باقي الشهر بعدها بالسعر المعتاد: ${total} شامل الضريبة، حتى 100 صف.`, go: "اطلب العينة المجانية", terms: "شروط العينة" },
    en: { title: "Your first 5 invoices free", line: "See your own invoices set out in Excel, then decide.", after: `The rest of the month is at the normal price: ${total} with VAT, up to 100 rows.`, go: "Ask for the free sample", terms: "The sample's conditions" },
    ur: { title: "پہلی 5 انوائسز مفت", line: "اپنی ہی انوائسز Excel میں ترتیب سے دیکھیں، پھر فیصلہ کریں۔", after: `باقی مہینہ عام قیمت پر: ${total} ٹیکس سمیت، 100 قطاروں تک۔`, go: "مفت نمونہ منگوائیں", terms: "نمونے کی شرائط" },
  });
  return (
    <div className="dx-free" id="free-sample" data-section="free-sample">
      <h2>{t.title}</h2>
      <p>{t.line}</p>
      <a href="#order" className="sl-btn sl-btn-main" data-cta="free-sample" onClick={onPick}>{t.go}</a>
      <h3>{t.terms}</h3>
      <ul>{FREE_SAMPLE_TERMS[language].map(term => <li key={term}>{term}</li>)}</ul>
      <p className="dx-free-after">{t.after}</p>
    </div>
  );
}
