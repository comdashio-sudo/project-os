import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { SERVICE_SPEEDS, type ServiceSpeed, type StoreService } from "@shared/storeServices";
import React from "react";
import { serviceWords } from "./serviceWords";
import { SpeedFigures, useServiceRows } from "./ServicesSection";

// Owner, 2026-12-24 («عادي ومستعجل», approved with its prices): the two speeds of a service to choose from, on its own card and in the order form. Where the
// price is written for each buyer (a quote), or no service is chosen yet, each speed says what it means instead of a price.
export function SpeedChoice({ name, service, speed, onSpeed }: { name: string; service: StoreService | null; speed: ServiceSpeed; onSpeed: (speed: ServiceSpeed) => void }) {
  const { language } = useLanguage();
  const rows = useServiceRows();
  const t = serviceWords(language);
  const means = pickLanguage(language, {
    ar: { normal: "بالمدة المعتادة", urgent: "نخبرك إن كان ممكناً وبأي سعر" },
    en: { normal: "In the usual time", urgent: "We tell you if it is possible and at what price" },
    ur: { normal: "معمول کی مدت میں", urgent: "ہم بتائیں گے ممکن ہے یا نہیں اور کس قیمت پر" },
  });
  return (
    <fieldset className="sv-speed-pick">
      <legend>{t.speed}</legend>
      <div className="sv-speeds">{SERVICE_SPEEDS.map(option => (
        <label key={option} data-speed={option}>
          <input type="radio" name={name} value={option} checked={speed === option} onChange={() => onSpeed(option)} />
          <span>{service ? <SpeedFigures service={service} speed={option} rows={rows} /> : <><i>{t.speeds[option]}</i><small>{means[option]}</small></>}</span>
        </label>
      ))}</div>
    </fieldset>
  );
}
