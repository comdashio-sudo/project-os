import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage, type Language } from "@/lib/language";
import { launchOf, totalNow } from "@shared/launchOffers";
import { AI_PAGES } from "@shared/storeServicePages";
import { AI_SERVICES, SERVICE_SPEEDS, aiServiceById, flatBefore, flatsNow, offersOf, serviceById, serviceHalalas, workingDays, type FlatService, type ServiceGroupId, type StoreService } from "@shared/storeServices";
import React from "react";
import { storeMoney, storeVat, withVatAndBefore } from "./money";
import { CheckBadge, SpeedFigures, pricedNow, useServiceRows } from "./ServicesSection";
import { flatWords } from "./flatWords";

// The independent critic's walk on a phone (26 Dec 2026, critique.md rows 4, 13 and 16): the first price stood four screens down on the pages a service is ordered from,
// and nothing said when the days start or how the buyer sends the files. So the first phone screen now holds the total to pay with VAT, the days of both speeds and when
// they start, and the order button; a service on quote says so and what decides its price. Under the button: when we answer and how the files reach us today (we answer
// by e-mail to the address in the order, server/storeLeads.ts; there is no upload on the site).
function useTopWords() {
  const { language } = useLanguage();
  return pickLanguage(language, {
    ar: { from: "تبدأ الأسعار من:", today: "المتاح اليوم يبدأ من:", less: (name: string, total: string) => `أقل سعر في الصفحة: ${name}، ${total} شامل الضريبة.`, clock: "المدة من وصول دفعك وملفاتك كاملة، لا من لحظة الطلب.", others: (n: number) => (n === 1 ? "وخدمة أخرى بعرض سعر مكتوب." : n === 2 ? "وخدمتان أخريان بعرض سعر مكتوب." : `و${n} خدمات أخرى بعرض سعر مكتوب.`), quote: "بعرض سعر مكتوب، نرسله قبل أن تدفع شيئاً.", answer: "نرد على طلبك بالبريد خلال يوم عمل.", files: "وترسل ملفاتك رداً على رسالتنا بعد أن توافق على النطاق." },
    en: { from: "Prices start at:", today: "Available today, starting at:", less: (name: string, total: string) => `The lowest price on this page: ${name}, ${total} with VAT.`, clock: "The days count from when your payment and all your files have arrived, not from the order.", others: (n: number) => (n === 1 ? "One more service is on a written quote." : `${n} more services are on a written quote.`), quote: "On a written quote, sent before you pay anything.", answer: "We answer your order by e-mail within one business day.", files: "You send your files as a reply once you agree to the scope." },
    ur: { from: "قیمتیں شروع:", today: "آج دستیاب، شروع:", less: (name: string, total: string) => `اس صفحے کی کم ترین قیمت: ${name}، ${total} ٹیکس سمیت۔`, clock: "مدت آپ کی ادائیگی اور تمام فائلیں پہنچنے سے شروع ہوتی ہے، آرڈر کے وقت سے نہیں۔", others: (n: number) => (n === 1 ? "ایک اور سروس کی قیمت لکھ کر دی جاتی ہے۔" : `${n} اور خدمات کی قیمت لکھ کر دی جاتی ہے۔`), quote: "قیمت لکھ کر دیتے ہیں، آپ کی کسی بھی ادائیگی سے پہلے۔", answer: "ہم ایک کاروباری دن میں ای میل پر جواب دیتے ہیں۔", files: "دائرہ منظور کرنے کے بعد آپ جواب میں فائلیں بھیجتے ہیں۔" },
  });
}

/** The priced services that do the AI services open today, each once. */
export const AI_TODAY: readonly StoreService[] = Array.from(new Set(AI_SERVICES.flatMap(service => (service.state === "open" ? service.by ?? [] : [])))).map(id => serviceById(id)!);

/** How many AI services are on a written quote today. */
const ON_QUOTE = AI_SERVICES.filter(service => service.state === "quote").length;

const lowestOf = (services: readonly StoreService[], rows: ReturnType<typeof useServiceRows>) => services.reduce((low, item) => (serviceHalalas(item, rows) < serviceHalalas(low, rows) ? item : low));

/** Under the title; a service under its final check gives no price here (quality, 2026-12-27), and a page of only such services says they are on quote. `own`: the first of `services` is what this page sells (OrderHow then names a cheaper one on it); else the lowest of them by name. */
export function ServicePriceTop({ services: all, own = false, ai = false, group }: { services: readonly StoreService[]; own?: boolean; ai?: boolean; /** The group whose page this is: a launch service of it that costs less leads. */ group?: ServiceGroupId }) {
  const { language } = useLanguage();
  const rows = useServiceRows();
  const t = useTopWords();
  const services = pricedNow(all);
  if (!services.length) return <p className="sv-top sv-top-quote" data-price-top="quote"><CheckBadge id={all[0].id} /> <b>{t.quote}</b></p>;
  const lowest = lowestOf(services, rows);
  const service = own ? services[0] : lowest, cost = serviceHalalas(service, rows);
  // on the AI services' page the lowest price of today may be one that already holds the VAT (the CV)
  const aiFlats = (ai ? AI_SERVICES : group ? offersOf(group) : []).flatMap(item => flatsNow(item.id, rows)), least = Math.min(...aiFlats.map(item => totalNow(item, rows)));
  const flat = least < cost + storeVat(cost) ? aiFlats.find(item => totalNow(item, rows) === least) : undefined;
  if (flat) return <div className="sv-top" data-price-top={flat.id}><p className="sv-top-name">{ai ? t.today : t.from} <b>{flat.name[language]}</b></p><div className="sv-speeds" data-one=""><FlatBox service={flat} label={null} /></div><p className="sv-top-note">{flatWords(flat.of, language).clock}{ai ? ` ${t.others(ON_QUOTE)}` : null}</p></div>;
  return (
    <div className="sv-top" data-price-top={service.id}>
      <p className="sv-top-name">{ai ? `${t.today} ` : !own && services.length > 1 ? `${t.from} ` : ""}<b>{service.name[language]}</b></p>
      <div className="sv-speeds">{SERVICE_SPEEDS.map(speed => <span key={speed} data-speed={speed}><SpeedFigures service={service} speed={speed} rows={rows} /></span>)}</div>
      <p className="sv-top-note">{t.clock}{ai ? ` ${t.others(ON_QUOTE)}` : null}</p>
    </div>
  );
}

/** A price that already holds the VAT: the total the buyer pays now as the large figure, the part before the VAT beside it, and the days. While a launch price stands
 *  (shared/launchOffers.ts) it says for how many paid orders, and what the price is after them; no count of places left is shown. */
export function FlatBox({ service, label }: { service: FlatService; label: string | null }) {
  const { language } = useLanguage();
  const rows = useServiceRows();
  const launch = launchOf(service.id, rows), totalHalalas = totalNow(service, rows);
  return <span data-flat={service.id}>{label ? <i>{label}</i> : null}<b>{storeMoney(totalHalalas, language)}</b><small>{withVatAndBefore(flatBefore({ totalHalalas }), language)}</small><em>{workingDays(service.days, language)}</em>{service.terms ? <small data-terms="">{service.terms[language]}</small> : null}{launch ? <small className="sv-launch" data-launch={launch.first}>{launchLine(launch.first, storeMoney(service.totalHalalas, language), language)}</small> : null}</span>;
}
/** «سعر البداية لأول 50 طلباً مدفوعاً، ثم 49 ريالاً» */
export const launchLine = (first: number, after: string, language: Language) => pickLanguage(language, {
  ar: `سعر البداية لأول ${first} ${first <= 10 ? "طلبات مدفوعة" : first % 100 === 0 ? "طلب مدفوع" : "طلباً مدفوعاً"}، ثم ${after}.`,
  en: `Launch price for the first ${first} paid orders, then ${after}.`,
  ur: `پہلے ${first} ادا شدہ آرڈرز کے لیے ابتدائی قیمت، پھر ${after}۔`,
});

/** Under the title of a service on quote: that it is, and what decides its price. */
export function ServiceQuoteTop({ service }: { service: string }) {
  const { language } = useLanguage();
  const t = useTopWords();
  return <p className="sv-top sv-top-quote" data-price-top={aiServiceById(service)?.id}><b>{t.quote}</b> {AI_PAGES[service].decides?.[language]}</p>;
}

/** Under the title's buttons: when we answer, how the files reach us, and a cheaper service on the same page. */
export function OrderHow({ files = true, services = [] }: { files?: boolean; services?: readonly StoreService[] }) {
  const { language } = useLanguage();
  const rows = useServiceRows();
  const t = useTopWords();
  const priced = pricedNow(services), lowest = priced.length ? lowestOf(priced, rows) : null, cost = lowest ? serviceHalalas(lowest, rows) : 0;
  return <p className="sv-top-note" data-order-how="">{t.answer}{files ? ` ${t.files}` : null}{lowest && lowest !== services[0] ? ` ${t.less(lowest.name[language], storeMoney(cost + storeVat(cost), language))}` : null}</p>;
}
