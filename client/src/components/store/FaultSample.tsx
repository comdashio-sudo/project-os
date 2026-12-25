import { useLanguage } from "@/contexts/LanguageContext";
import type { ServiceWords } from "@shared/storeServices";
import React, { useState } from "react";

// Faults the visitor opens one by one, each with a phone picture that turns between before and after. The worked samples of «your website or app tested»
// (SiteTestSample.tsx) and «an AI-built app repaired» (AppRepairSample.tsx) are both this figure with their own words and pictures.
export type SampleFault = { id: string; name: ServiceWords; saw: ServiceWords; cost: ServiceWords; fix: ServiceWords };
export type FaultWords = { pick: string; views: readonly string[]; saw: string; cost: string; fix: string; caption: string };

export function FaultSample({ sample, faults, picture, t }: { sample: string; faults: readonly SampleFault[]; picture: (index: number, fixed: boolean) => string; t: FaultWords }) {
  const { language } = useLanguage();
  const [open, setOpen] = useState(0);
  const [fixed, setFixed] = useState(false);
  const fault = faults[open];
  return (
    <figure className="sv-sample dx st" data-sample={sample}>
      <div className="st-grid">
        <div className="st-words">
          <p className="dx-pick">{t.pick}</p>
          <ol className="st-faults" style={{ "--st-count": faults.length } as React.CSSProperties}>{faults.map((item, index) => <li key={item.id}><button type="button" aria-pressed={index === open} onClick={() => { setOpen(index); setFixed(false); }}><i>{index + 1}</i><span>{item.name[language]}</span></button></li>)}</ol>
          <p className="st-name" aria-hidden="true">{fault.name[language]}</p>
          <dl className="st-says" aria-live="polite"><div><dt>{t.saw}</dt><dd>{fault.saw[language]}</dd></div><div><dt>{t.cost}</dt><dd>{fault.cost[language]}</dd></div><div data-fix=""><dt>{t.fix}</dt><dd>{fault.fix[language]}</dd></div></dl>
        </div>
        <div className="st-shot">
          <div className="dx-tabs" role="group" aria-label={fault.name[language]}>{t.views.map((label, index) => <button key={label} type="button" aria-pressed={fixed === (index === 1)} onClick={() => setFixed(index === 1)}>{label}</button>)}</div>
          <img src={picture(open, fixed)} alt={`${t.views[fixed ? 1 : 0]}: ${fixed ? fault.fix[language] : fault.saw[language]}`} width={660} height={1015} decoding="async" />
        </div>
      </div>
      <figcaption>{t.caption}</figcaption>
    </figure>
  );
}
