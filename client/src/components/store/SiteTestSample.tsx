import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { SITE_FAULTS, siteFaultPicture } from "@shared/storeSiteTestSample";
import React, { useState } from "react";

// «Your website or app tested», tried by the visitor on the worked sample (shared/storeSiteTestSample.ts): five faults of the report on our own store. A press opens a
// fault with its marked picture; the two buttons under the names turn the picture between the day we found it and the day we fixed it.
export function SiteTestSample() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { pick: "اضغط عيباً، ثم بدّل بين قبل وبعد.", views: ["قبل", "بعد الإصلاح"], saw: "ما رأيناه", cost: "ما يكلفه", fix: "الإصلاح", caption: "متجرنا نحن على مقاس شاشة الجوال، وليس من عمل عميل." },
    en: { pick: "Press a fault, then switch between before and after.", views: ["Before", "After the fix"], saw: "What we saw", cost: "What it costs", fix: "The fix", caption: "Our own store at phone size, in Arabic. Not a customer's work." },
    ur: { pick: "کوئی خرابی دبائیں، پھر پہلے اور بعد میں بدلیں۔", views: ["پہلے", "مرمت کے بعد"], saw: "ہم نے کیا دیکھا", cost: "اس کا نقصان", fix: "حل", caption: "ہمارا اپنا اسٹور موبائل اسکرین کے سائز پر، عربی میں۔ کسی گاہک کا کام نہیں۔" },
  });
  const [open, setOpen] = useState(0);
  const [fixed, setFixed] = useState(false);
  const fault = SITE_FAULTS[open];
  return (
    <figure className="sv-sample dx st" data-sample="site-test">
      <div className="st-grid">
        <div className="st-words">
          <p className="dx-pick">{t.pick}</p>
          <ol className="st-faults">{SITE_FAULTS.map((item, index) => <li key={item.id}><button type="button" aria-pressed={index === open} onClick={() => { setOpen(index); setFixed(false); }}><i>{index + 1}</i><span>{item.name[language]}</span></button></li>)}</ol>
          <p className="st-name" aria-hidden="true">{fault.name[language]}</p>
          <dl className="st-says" aria-live="polite"><div><dt>{t.saw}</dt><dd>{fault.saw[language]}</dd></div><div><dt>{t.cost}</dt><dd>{fault.cost[language]}</dd></div><div data-fix=""><dt>{t.fix}</dt><dd>{fault.fix[language]}</dd></div></dl>
        </div>
        <div className="st-shot">
          <div className="dx-tabs" role="group" aria-label={fault.name[language]}>{t.views.map((label, index) => <button key={label} type="button" aria-pressed={fixed === (index === 1)} onClick={() => setFixed(index === 1)}>{label}</button>)}</div>
          <img src={siteFaultPicture(fault.id, fixed)} alt={`${t.views[fixed ? 1 : 0]}: ${fixed ? fault.fix[language] : fault.saw[language]}`} width={660} height={1015} decoding="async" />
        </div>
      </div>
      <figcaption>{t.caption}</figcaption>
    </figure>
  );
}
