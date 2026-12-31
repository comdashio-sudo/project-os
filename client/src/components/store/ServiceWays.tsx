import React from "react";
import { Link } from "wouter";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { AUTO_SERVICE, SERVICE_WAYS, wayTool } from "@shared/storeServiceWays";
import { serviceById, servicePath, underCheck } from "@shared/storeServices";

/** The ways to get a service's result, on its card, where a tool of ours does the same job (shared/storeServiceWays.ts). A service under its final check has no price on its card, so its line speaks of the quote. */
export function ServiceWays({ service }: { service: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "اختر طريقتك", self: "بنفسك", us: "ننفذها لك", auto: "تعمل وحدها",
      own: "استعمل الأداة على أرقامك مباشرة.", example: "جرّب الأداة على مثالها الجاهز. تُفتح لملفك بعد أن تجتاز فحص الدقة.", xml: "الأداة تفحص الآن فواتير شهرك الإلكترونية (ملفات XML) مجاناً، ولا تقرأ الورق الممسوح.",
      usLine: "هذه الخدمة: ترسل ملفاتك بالبريد بعد الاتفاق، وتستلم النتيجة جاهزة بالسعر الذي في هذه البطاقة.", usQuote: "هذه الخدمة: ترسل ملفاتك بالبريد بعد الاتفاق، وتستلم النتيجة جاهزة بالسعر الذي نكتبه لك في العرض." },
    en: { title: "Choose your way", self: "Do it yourself", us: "We do it for you", auto: "It runs by itself",
      own: "Use the tool on your own figures now.", example: "Try the tool on its ready example. It opens to your file once it passes its accuracy check.", xml: "The tool now checks your month's e-invoices (XML files) for free. It does not read scanned paper.",
      usLine: "This service: you send your files by e-mail once we agree, and receive the finished result, at the price on this card.", usQuote: "This service: you send your files by e-mail once we agree, and receive the finished result, at the price we write you in the quote." },
    ur: { title: "اپنا طریقہ چنیں", self: "خود کریں", us: "ہم آپ کے لیے کریں", auto: "خود بخود چلے",
      own: "ٹول ابھی اپنے اعداد پر استعمال کریں۔", example: "ٹول اس کی تیار مثال پر آزمائیں۔ درستگی کی جانچ پاس ہونے پر یہ آپ کی فائل کے لیے کھلے گا۔", xml: "ٹول ابھی آپ کے مہینے کی ای انوائسز (XML فائلیں) مفت جانچتا ہے۔ یہ اسکین شدہ کاغذ نہیں پڑھتا۔",
      usLine: "یہی سروس: اتفاق کے بعد آپ فائلیں ای میل سے بھیجتے ہیں اور تیار نتیجہ پاتے ہیں، اسی کارڈ کی قیمت پر۔", usQuote: "یہی سروس: اتفاق کے بعد آپ فائلیں ای میل سے بھیجتے ہیں اور تیار نتیجہ پاتے ہیں، اس قیمت پر جو ہم پیشکش میں لکھتے ہیں۔" },
  });
  const way = SERVICE_WAYS[service];
  if (!way) return null;
  const tool = way.tool ? wayTool(way.tool) : null, auto = serviceById(AUTO_SERVICE)!;
  return (
    <div className="sv-ways" data-ways={service}>
      <h4>{t.title}</h4>
      <ul>
        {tool ? <li data-way="self"><b>{t.self}</b><span>{tool.own ? t.own : tool.xml ? t.xml : t.example}</span><Link href={tool.path} data-cta="way-tool">{tool.name[language]}</Link></li> : null}
        <li data-way="us"><b>{t.us}</b><span>{underCheck(service) ? t.usQuote : t.usLine}</span></li>
        {way.auto ? <li data-way="auto"><b>{t.auto}</b><span>{way.auto[language]}</span><Link href={servicePath(auto)} data-cta="way-auto">{auto.name[language]}</Link></li> : null}
      </ul>
    </div>
  );
}
