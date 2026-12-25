import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { APP_FAULTS, appFaultPicture } from "@shared/storeAppRepairSample";
import React from "react";
import { FaultSample } from "./FaultSample";

// «An AI-built app repaired», seen by the visitor on two worked samples (shared/storeAppRepairSample.ts): four complaints of shop owners, each before and after.
export function AppRepairSample() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { pick: "اضغط شكوى، ثم بدّل بين قبل وبعد.", views: ["قبل", "بعد الإصلاح"], saw: "الشكوى", cost: "السبب", fix: "الإصلاح", caption: "نموذجان لمحلين غير حقيقيين، ببيانات مخترعة. بناهما مساعد ذكاء اصطناعي من طلب عادي، ولم نزرع فيهما أعطالاً." },
    en: { pick: "Press a complaint, then switch between before and after.", views: ["Before", "After the fix"], saw: "The complaint", cost: "The cause", fix: "The fix", caption: "Two samples for shops that are not real, with made-up data and screens in Arabic. An AI assistant built both from an ordinary request; we planted no faults." },
    ur: { pick: "کوئی شکایت دبائیں، پھر پہلے اور بعد میں بدلیں۔", views: ["پہلے", "مرمت کے بعد"], saw: "شکایت", cost: "وجہ", fix: "حل", caption: "دو فرضی دکانوں کے نمونے، فرضی ڈیٹا کے ساتھ، اسکرینیں عربی میں۔ دونوں AI اسسٹنٹ نے عام درخواست سے بنائے، ہم نے کوئی خرابی خود نہیں ڈالی۔" },
  });
  return <FaultSample sample="app-repair" faults={APP_FAULTS} picture={(index, fixed) => appFaultPicture(APP_FAULTS[index].id, fixed)} t={t} />;
}
