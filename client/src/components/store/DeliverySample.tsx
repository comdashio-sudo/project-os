import React from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { DELIVERIES, deliveryFile } from "@shared/storeDeliveries";

/** A sample of what the buyer receives, on the service's card: its first page as a picture that opens the whole file (shared/storeDeliveries.ts). */
export function DeliverySample({ service, name }: { service: string; name: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "عينة مما تستلمه", alt: "الصفحة الأولى من عينة", open: "افتح العينة كاملة (PDF)", excel: "نزّل ملف Excel" },
    en: { title: "A sample of what you receive", alt: "First page of the sample:", open: "Open the whole sample (PDF)", excel: "Download the Excel file" },
    ur: { title: "جو آپ کو ملے گا اس کا نمونہ", alt: "نمونے کا پہلا صفحہ:", open: "پورا نمونہ کھولیں (PDF، انگریزی)", excel: "Excel فائل ڈاؤن لوڈ کریں (انگریزی)" },
  });
  const delivery = DELIVERIES[service];
  if (!delivery) return null;
  const pdf = deliveryFile(delivery, language, "pdf");
  return (
    <figure className="sv-delivery" data-delivery={service}>
      <h4>{t.title}</h4>
      <a href={pdf} target="_blank" rel="noopener" tabIndex={-1} aria-hidden="true"><img src={deliveryFile(delivery, language, "webp")} alt={`${t.alt} ${name}`} width={delivery.size[0]} height={delivery.size[1]} loading="lazy" /></a>
      <figcaption><span>{delivery.line[language]}</span>
        <a href={pdf} target="_blank" rel="noopener" data-cta="open-delivery">{t.open}</a>{delivery.xlsx ? <a href={deliveryFile(delivery, language, "xlsx")} download data-cta="download-delivery">{t.excel}</a> : null}</figcaption>
    </figure>
  );
}
