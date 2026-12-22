import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React from "react";

// D126 journey (owner's order 2026-12-22, «حدّد بدقة ما يمكن تسليمه فعلياً»): what Zero Data Entry delivers TODAY, said plainly on its own page before a
// visitor tries or buys it. Every line is what server/zeroDataEntry.ts and its tests do now (Word and text PDF up to 3 MB; four document kinds; fields with a
// confidence; the arithmetic checks; Excel after payment; nothing kept), and every limit is one the tests and the live checks found. When a limit is lifted
// in the code, this card changes in the same pull request.
export function ZeroDataEntryScope() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: {
      title: "ما يُسلَّم اليوم بالضبط",
      readyTitle: "جاهز ويعمل الآن",
      ready: [
        "يقرأ ملف Word (.docx) أو PDF نصياً حتى 3 ميجابايت، بالعربية أو الإنجليزية.",
        "يتعرّف على أربعة أنواع: التقرير اليومي للموقع، وطلب الفحص، والفاتورة الضريبية، والمستخلص مع أسطر بنوده.",
        "يعرض كل حقل مقروء بدرجة ثقة (عالية، متوسطة، منخفضة)، ويعلّم ما يحتاج مراجعتك.",
        "يراجع الحساب قبل أن يُكتب: المجاميع، وضريبة 15%، والرقم الضريبي، و«هذه الفترة = حتى تاريخه − السابق»، والمحتجزات والصافي.",
        "بعد الدفع: تصدير Excel بالعربية أو الإنجليزية، والمستخلص بقالب استيراد TASLEEM Money.",
        "لا يحفظ ملفك: يُقرأ في الذاكرة ويُحذف بعد العرض.",
      ],
      limitsTitle: "حدود اليوم",
      limits: [
        "الملف الممسوح ضوئياً أو الصورة يُرفض برسالة واضحة: القراءة الضوئية (OCR) لم تُبنَ بعد.",
        "في PDF عربي بجداول مرسومة من اليسار قد تندمج بعض الأسطر أو تنعكس حروف في الأسماء، ويظهر تنبيه بذلك.",
        "Excel وCSV لا يُقرآن في هذه الأداة (يقرؤهما Autopilot في معاينته).",
        "لا قوالب خاصة بشركتك بعد، ولا ربط تلقائي ببريدك.",
      ],
    },
    en: {
      title: "Exactly what it delivers today",
      readyTitle: "Ready and working now",
      ready: [
        "Reads a Word file (.docx) or a text PDF up to 3 MB, in Arabic or English.",
        "Recognises four kinds: the site daily report, the inspection request, the tax invoice, and the payment claim with its item lines.",
        "Shows every field it read with a confidence (high, medium, low) and marks what needs your look.",
        "Checks the arithmetic before anything is written: totals, the 15% VAT, the VAT number, «this period = to date − previous», retention and net.",
        "After payment: an Excel export in Arabic or English, and the payment claim in TASLEEM Money's import template.",
        "Keeps no file: it is read in memory and discarded after the preview.",
      ],
      limitsTitle: "Today's limits",
      limits: [
        "A scanned file or a picture is refused with a clear message: reading scans (OCR) is not built yet.",
        "In an Arabic PDF whose tables were drawn left to right, some rows can merge or letters in names can come out swapped; a warning says so.",
        "Excel and CSV are not read by this tool (Autopilot's preview reads them).",
        "No templates of your own company yet, and no automatic link to your mailbox.",
      ],
    },
    ur: {
      title: "آج بالکل کیا ملتا ہے",
      readyTitle: "ابھی تیار اور کام کر رہا ہے",
      ready: [
        "Word (.docx) یا متنی PDF، 3 MB تک، عربی یا انگریزی میں پڑھتا ہے۔",
        "چار اقسام پہچانتا ہے: روزانہ سائٹ رپورٹ، معائنہ کی درخواست، ٹیکس انوائس، اور بل اس کی سطروں کے ساتھ۔",
        "ہر پڑھا گیا خانہ اعتماد کے درجے (زیادہ، درمیانہ، کم) کے ساتھ دکھاتا ہے اور جو آپ کے دیکھنے کا ہے اس پر نشان لگاتا ہے۔",
        "لکھنے سے پہلے حساب جانچتا ہے: مجموعے، 15% ٹیکس، ٹیکس نمبر، «یہ مدت = آج تک − پچھلا»، روکی رقم اور خالص۔",
        "ادائیگی کے بعد: عربی یا انگریزی میں Excel، اور بل TASLEEM Money کے سانچے میں۔",
        "آپ کی فائل نہیں رکھتا: میموری میں پڑھ کر پیش منظر کے بعد ہٹا دیتا ہے۔",
      ],
      limitsTitle: "آج کی حدود",
      limits: [
        "اسکین شدہ فائل یا تصویر واضح پیغام کے ساتھ رد ہوتی ہے: OCR ابھی نہیں بنا۔",
        "بائیں سے بنی جدولوں والے عربی PDF میں کچھ سطریں مل سکتی ہیں یا ناموں کے حروف الٹ سکتے ہیں؛ انتباہ دکھایا جاتا ہے۔",
        "یہ ٹول Excel اور CSV نہیں پڑھتا (Autopilot کا پیش منظر پڑھتا ہے)۔",
        "ابھی آپ کی کمپنی کے اپنے سانچے نہیں، اور میل سے خودکار ربط نہیں۔",
      ],
    },
  });
  return (
    // drawn on the tool page's «live shift» panel (liveShift.css, #900), like the trial panel beside it
    <section className="sl-panel flex flex-col gap-3" aria-label={t.title} data-section="zde-scope">
      <h2 className="sl-h2" style={{ fontSize: 26 }}>{t.title}</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold">{t.readyTitle}</h3>
          <ul className="sl-h2-line mt-2 flex list-disc flex-col gap-1.5 ps-5 text-sm leading-6" data-scope="ready">{t.ready.map(line => <li key={line}>{line}</li>)}</ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold">{t.limitsTitle}</h3>
          <ul className="sl-fine mt-2 flex list-disc flex-col gap-1.5 ps-5 text-sm leading-6" data-scope="limits">{t.limits.map(line => <li key={line}>{line}</li>)}</ul>
        </div>
      </div>
    </section>
  );
}
