import { formatDate, formatNumber } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { CLOSING_BRANCHES, CLOSING_DAY, closingFigure, closingTotal, eveningTotal, HELD, type ClosingField } from "@shared/storeClosingSample";
import React, { useState } from "react";
import "./dashboardSample.css";
import "./closingSample.css";

// «Every branch's closing in one report», tried by the visitor (shared/storeClosingSample.ts): press a figure and the branch's own file opens at the line it came from; the branch
// whose file contradicts itself stays out of the total until its corrected file comes.

const FIELDS: readonly ClosingField[] = ["cash", "card", "apps"];

export function ClosingSample() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { pick: "اضغط أي رقم في التقرير، وشاهد من أي سطر جاء.", report: "التقرير الذي يصلك", branch: "الفرع", fields: ["نقد", "شبكة", "تطبيقات"], total: "الإجمالي", all: "المجموع", riyal: "ريال", arrived: (n: number) => `${n} من 4 فروع`, held: "موقوف للمراجعة",
      why: `جدة الكورنيش غير محسوب بعد: الإجمالي المكتوب في ملفه ${formatNumber(HELD.written)}، ومجموع سطوره ${formatNumber(HELD.adds)}. الفرق ${formatNumber(HELD.written - HELD.adds)} ريال، فيبقى خارج المجموع حتى يصحّح ملفه. المجموع الآن للفروع الثلاثة الأخرى.`, fix: "أرسل الفرع ملفاً مصحَّحاً", back: "أعد الملف الأول", drawer: "الملز محسوب في المجموع، وفي درجه نقص في النقد: 185 ريالاً.", look: "يحتاج نظرك", kinds: { sheet: "ملف Excel", csv: "ملف CSV", chat: "رسالة واتساب", shifts: "ملف Excel بورديتين" }, from: "كما أرسله فرع", caption: "مساء مقهى مختلق بأربعة فروع. الأرقام من تقرير البرنامج نفسه على هذه الملفات." },
    en: { pick: "Press any figure in the report and see which line it came from.", report: "The report you get", branch: "Branch", fields: ["Cash", "Card", "Apps"], total: "Total", all: "All", riyal: "SAR", arrived: (n: number) => `${n} of 4 branches`, held: "Held for review",
      why: `Jeddah Corniche is not counted yet: the total written in its file is ${formatNumber(HELD.written)}, and its lines add up to ${formatNumber(HELD.adds)}. That is SAR ${formatNumber(HELD.written - HELD.adds)} apart, so it stays out of the total until the branch corrects its file. The total now is the other three branches.`, fix: "The branch sends a corrected file", back: "Put the first file back", drawer: "Malaz is counted in the total, and its drawer is SAR 185 short of cash.", look: "Needs your look", kinds: { sheet: "Excel file", csv: "CSV file", chat: "WhatsApp message", shifts: "Excel file with two shifts" }, from: "As sent by", caption: "One evening of a made-up café with four branches, shown here in English. The figures are the program's own report on these files." },
    ur: { pick: "رپورٹ کا کوئی بھی عدد دبائیں اور دیکھیں وہ کس سطر سے آیا۔", report: "آپ کو ملنے والی رپورٹ", branch: "شاخ", fields: ["نقد", "کارڈ", "ایپس"], total: "کل", all: "مجموعہ", riyal: "ریال", arrived: (n: number) => `4 میں سے ${n} شاخیں`, held: "جانچ کے لیے روکی گئی",
      why: `جدہ کورنیش ابھی شامل نہیں: اس کی فائل میں لکھا کل ${formatNumber(HELD.written)} ہے اور سطروں کا مجموعہ ${formatNumber(HELD.adds)}۔ فرق ${formatNumber(HELD.written - HELD.adds)} ریال ہے، اس لیے فائل درست ہونے تک یہ مجموعے سے باہر ہے۔ ابھی کا مجموعہ باقی تین شاخوں کا ہے۔`, fix: "شاخ درست فائل بھیجتی ہے", back: "پہلی فائل واپس لائیں", drawer: "الملز مجموعے میں شامل ہے، اور اس کی دراز میں نقد 185 ریال کم ہے۔", look: "آپ کی نظر درکار", kinds: { sheet: "Excel فائل", csv: "CSV فائل", chat: "واٹس ایپ پیغام", shifts: "دو شفٹوں والی Excel فائل" }, from: "جیسا شاخ نے بھیجا:", caption: "چار شاخوں والے ایک فرضی کیفے کی ایک شام۔ اعداد انہی فائلوں پر پروگرام کی اپنی رپورٹ کے ہیں۔" },
  });
  const [corrected, setCorrected] = useState(false);
  const [at, setAt] = useState<{ branch: string; field: ClosingField | "total" }>({ branch: "khobar", field: "card" });
  const open = CLOSING_BRANCHES.find(branch => branch.id === at.branch)!, name = (branch: typeof open) => pickLanguage(language, branch.name);
  const wrong = open.id === HELD.branch && !corrected;
  const lit = (line: (typeof open)["lines"][number]) => (at.field === "total" ? Boolean(line.total) || (!open.lines.some(item => item.total) && FIELDS.includes(line.feeds as ClosingField)) : line.feeds === at.field);
  const press = (branch: string, field: ClosingField | "total", value: number) => <button type="button" aria-pressed={at.branch === branch && at.field === field} onClick={() => setAt({ branch, field })}><bdi>{formatNumber(value)}</bdi></button>;
  return (
    <figure className="sv-sample dx db bc" data-sample="branch-closing">
      <p className="dx-pick">{t.pick}</p>
      <div className="db-page bc-page">
        <section className="bc-report">
          <header className="bc-head"><h3>{t.report}</h3><span>{formatDate(CLOSING_DAY, language)}</span></header>
          <p className="bc-sum" aria-live="polite"><b><bdi>{formatNumber(eveningTotal(corrected))}</bdi> {t.riyal}</b><span>{t.arrived(corrected ? 4 : 3)}</span></p>
          <table>
            <thead><tr><th scope="col">{t.branch}</th>{t.fields.map(field => <th key={field} scope="col">{field}</th>)}<th scope="col">{t.total}</th></tr></thead>
            <tbody>{CLOSING_BRANCHES.map(branch => {
              const held = branch.id === HELD.branch && !corrected;
              return <tr key={branch.id} data-held={held ? "" : undefined}><th scope="row">{name(branch)}</th>{held
                ? <td colSpan={4}><button type="button" aria-pressed={at.branch === branch.id} onClick={() => setAt({ branch: branch.id, field: "total" })}>{t.held}</button></td>
                : <>{FIELDS.map(field => <td key={field}>{press(branch.id, field, closingFigure(branch, field))}</td>)}<td>{press(branch.id, "total", closingTotal(branch))}</td></>}</tr>;
            })}</tbody>
          </table>
        </section>
        <section className="bc-file" data-kind={open.kind} aria-live="polite">
          <h3>{t.from} {name(open)}<small>{t.kinds[open.kind]}</small></h3>
          <ol>{open.lines.map((line, index) => {
            const shown = line.total && open.id === HELD.branch && corrected ? String(HELD.adds) : line.shown;
            return <li key={index} data-on={lit(line) ? "" : undefined} data-wrong={line.total && wrong ? "" : undefined}><span>{pickLanguage(language, line.says)}</span>{shown ? <bdi>{shown}</bdi> : null}</li>;
          })}</ol>
        </section>
        <div className="bc-look"><b>{t.look}</b><ul>{corrected ? null : <li>{t.why}</li>}<li>{t.drawer}</li></ul>
          <button type="button" className="bc-fix" onClick={() => { setCorrected(!corrected); setAt({ branch: HELD.branch, field: "total" }); }}>{corrected ? t.back : t.fix}</button></div>
      </div>
      <figcaption>{t.caption}</figcaption>
    </figure>
  );
}
