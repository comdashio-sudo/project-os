import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React from "react";
import { DocsMatch } from "./DocsMatch";

// One picture of a whole order on made-up files: what the customer sends, what comes back, and the check beside it (coordinator, 2026-12-26: «phone-readable, marked as
// an example, with the check that shows no wrong figure»). The figures are those of the services trial of 2026-12-26; the picture says it is an example.
export function BeforeAfter({ id }: { id: "documents" | "dashboard" }) {
  const { language } = useLanguage();
  // documents to Excel shows its own sample, the ledger of the file above it (daily round 2026-12-27), not a picture of another one
  if (id === "documents") return <DocsMatch />;
  const t = pickLanguage(language, {
    ar: { title: "قبل وبعد", documents: "صور فواتير مختلقة بجانب الجدول الناتج: 645 خانة قورنت بالأصل بلا خطأ، وسعر تحت بقعة كُتب سؤالاً.", dashboard: "ملف بلاغات صيانة مختلق بجانب لوحته في Excel: 1,020 رقماً أُعيد حسابه بلا خطأ، و696 خانة وُحّدت." },
    en: { title: "Before and after", documents: "Photos of made-up invoices beside the table they became: 645 cells compared with the originals, none wrong, and a price under a stain written as a question.", dashboard: "A made-up maintenance file beside its Excel dashboard: 1,020 figures recalculated, none wrong, and 696 cells corrected." },
    ur: { title: "پہلے اور بعد", documents: "فرضی انوائس کی تصاویر اور ان سے بنا جدول: 645 خانے اصل سے ملائے گئے، کوئی غلطی نہیں، اور دھبے کے نیچے قیمت سوال کے طور پر لکھی گئی۔", dashboard: "دیکھ بھال کی فرضی فائل اور اس کا Excel ڈیش بورڈ: 1,020 اعداد دوبارہ گنے گئے، کوئی غلط نہیں، اور 696 خانے درست کیے گئے۔" },
  });
  return (
    <section className="sl-sec" style={{ paddingTop: 0 }} data-section="before-after"><div className="sl-wrap dx-ba">
      <div><h2 className="sl-h2">{t.title}</h2><p>{t[id]}</p></div>
      <img src={`/store/samples/before-after/${id}-${language === "ar" ? "ar" : "en"}.webp`} alt={t.title} width={1080} height={1350} loading="lazy" decoding="async" />
    </div></section>
  );
}
