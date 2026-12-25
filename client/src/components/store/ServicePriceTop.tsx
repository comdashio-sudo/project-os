import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { SERVICE_SPEEDS, serviceHalalas, type StoreService } from "@shared/storeServices";
import React from "react";
import { SpeedFigures, useServiceRows } from "./ServicesSection";

// The independent critic's walk on a phone (26 Dec 2026, critique.md row 4): the first price stood four screens down, and nothing said when the days start or how the
// buyer sends the files. So every page a service is ordered from says it right under its title: both speeds with the total to pay as the large figure, when the clock
// starts, and how the files reach us today (we answer on WhatsApp or by phone on the number in the order, server/storeLeads.ts; there is no upload on the site).
// A page of several services shows the one with the lowest price, by its name. A service on quote says so instead of a price.
export function ServicePriceTop({ services }: { services: readonly StoreService[] }) {
  const { language } = useLanguage();
  const rows = useServiceRows();
  const t = pickLanguage(language, {
    ar: { from: "تبدأ الأسعار من:", clock: "المدة من وصول دفعك وملفاتك كاملة، لا من لحظة الطلب.", files: "نرد على طلبك خلال يوم عمل، وترسل ملفاتك على واتساب بعد أن توافق على النطاق.", quote: "السعر والمدة نكتبهما لك بعد أن نفهم عملك، وقبل أن تدفع شيئاً. نرد على طلبك خلال يوم عمل." },
    en: { from: "Prices start at:", clock: "The days count from when your payment and all your files have arrived, not from the order.", files: "We answer your order within one business day, and you send your files on WhatsApp once you agree to the scope.", quote: "We write you the price and the time once we understand your work, before you pay anything. We answer your order within one business day." },
    ur: { from: "قیمتیں شروع:", clock: "مدت آپ کی ادائیگی اور تمام فائلیں پہنچنے سے شروع ہوتی ہے، آرڈر کے وقت سے نہیں۔", files: "ہم ایک کاروباری دن میں جواب دیتے ہیں، اور دائرہ منظور کرنے کے بعد آپ فائلیں واٹس ایپ پر بھیجتے ہیں۔", quote: "قیمت اور مدت ہم آپ کا کام سمجھ کر لکھتے ہیں، آپ کی کسی بھی ادائیگی سے پہلے۔ ہم ایک کاروباری دن میں جواب دیتے ہیں۔" },
  });
  if (!services.length) return <p className="sv-top sv-top-note" data-price-top="quote">{t.quote}</p>;
  const service = services.reduce((low, item) => (serviceHalalas(item, rows) < serviceHalalas(low, rows) ? item : low));
  return (
    <div className="sv-top" data-price-top={service.id}>
      <p className="sv-top-name">{services.length > 1 ? `${t.from} ` : ""}<b>{service.name[language]}</b></p>
      <div className="sv-speeds">{SERVICE_SPEEDS.map(speed => <span key={speed} data-speed={speed}><SpeedFigures service={service} speed={speed} rows={rows} /></span>)}</div>
      <p className="sv-top-note">{t.clock} {t.files}</p>
    </div>
  );
}
