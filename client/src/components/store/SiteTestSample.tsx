import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { SITE_FAULTS, siteFaultPicture } from "@shared/storeSiteTestSample";
import React from "react";
import { FaultSample } from "./FaultSample";

// «Your website or app tested», tried by the visitor on the worked sample (shared/storeSiteTestSample.ts): five faults of the report on our own store. A press opens a
// fault with its marked picture; the two buttons under the names turn the picture between the day we found it and the day we fixed it.
export function SiteTestSample() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { pick: "اضغط عيباً، ثم بدّل بين قبل وبعد.", views: ["قبل", "بعد الإصلاح"], saw: "ما رأيناه", cost: "ما يكلفه", fix: "الإصلاح", caption: "متجرنا نحن على مقاس شاشة الجوال، وليس من عمل عميل." },
    en: { pick: "Press a fault, then switch between before and after.", views: ["Before", "After the fix"], saw: "What we saw", cost: "What it costs", fix: "The fix", caption: "Our own store at phone size, in Arabic. Not a customer's work." },
    ur: { pick: "کوئی خرابی دبائیں، پھر پہلے اور بعد میں بدلیں۔", views: ["پہلے", "مرمت کے بعد"], saw: "ہم نے کیا دیکھا", cost: "اس کا نقصان", fix: "حل", caption: "ہمارا اپنا اسٹور موبائل اسکرین کے سائز پر، عربی میں۔ کسی گاہک کا کام نہیں۔" },
  });
  return <FaultSample sample="site-test" faults={SITE_FAULTS} picture={(index, fixed) => siteFaultPicture(SITE_FAULTS[index].id, fixed)} t={t} />;
}
