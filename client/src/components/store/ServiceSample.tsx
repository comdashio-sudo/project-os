import { useLanguage } from "@/contexts/LanguageContext";
import { formatNumber } from "@/components/ds/format";
import { pickLanguage } from "@/lib/language";
import type { ServiceGroupId } from "@shared/storeServices";
import { CLAIM, CONTRACTS, DASHBOARD, GANTT, REGISTER, VILLAS, claimTotals, contractFigures, dashboardTotals, percentOf, villaFigures } from "@shared/storeServiceSamples";
import React from "react";

// One drawn sample per group of services, each on a ground of its own: a schedule on blueprint paper, a light report page, a phone and the register it
// feeds, a messy sheet beside the clean one, a claim marked by hand, a night skyline over its cash line, and one morning of a digital employee. All made-up data, said under each one, and
// every figure comes from shared/storeServiceSamples.ts. Still pictures: nothing moves and nothing waits for the app.

const n = (value: number, decimals = 0) => formatNumber(value, decimals);
const million = (thousands: number) => n(thousands / 1000, thousands % 100 ? 2 : 1);

function Planning() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "الجدول الأساسي", week: "أسبوع", rows: { start: "التجهيز", dig: "الحفر", base: "الأساسات", frame: "الهيكل", block: "المباني", mep: "الكهروميكانيك", finish: "التشطيب", hand: "التسليم" }, critical: "المسار الحرج", free: "فيه سماح", check: "فحص الجودة", open: "علاقات ناقصة", constrained: "قيود تاريخ", ok: "ضمن الحد 5%", fix: "تُصحَّح" },
    en: { title: "Baseline schedule", week: "Week", rows: { start: "Mobilise", dig: "Excavation", base: "Foundations", frame: "Structure", block: "Block work", mep: "MEP", finish: "Finishes", hand: "Handover" }, critical: "Critical path", free: "Has float", check: "Quality check", open: "Missing logic", constrained: "Date constraints", ok: "within the 5% limit", fix: "to fix" },
    ur: { title: "بنیادی شیڈول", week: "ہفتہ", rows: { start: "تیاری", dig: "کھدائی", base: "بنیادیں", frame: "ڈھانچہ", block: "چنائی", mep: "الیکٹرو مکینیکل", finish: "فنشنگ", hand: "حوالگی" }, critical: "کریٹیکل پاتھ", free: "گنجائش ہے", check: "معیار کی جانچ", open: "ادھورے تعلقات", constrained: "تاریخ کی پابندیاں", ok: "5% حد کے اندر", fix: "درست ہوں گی" },
  });
  const check = [{ label: t.open, part: GANTT.check.open }, { label: t.constrained, part: GANTT.check.constrained }];
  return (
    <div className="sv-blueprint">
      <div className="sv-sample-hd"><b>{t.title}</b><span className="sv-key"><i data-critical="" />{t.critical}<i />{t.free}</span></div>
      <div className="sv-gantt">
        {GANTT.rows.map(row => (
          <div key={row.key} className="sv-gantt-row"><span>{t.rows[row.key]}</span>
            <div dir="ltr"><i data-critical={row.critical ? "" : undefined} style={{ left: `${(row.from / GANTT.weeks) * 100}%`, width: `${((row.to - row.from) / GANTT.weeks) * 100}%` }} /></div></div>
        ))}
        <div className="sv-gantt-row sv-gantt-axis"><span>{t.week}</span><div dir="ltr">{[0, 12, 24, 36, 48, 60].map(week => <small key={week} style={{ left: `${(week / GANTT.weeks) * 100}%` }}>{week}</small>)}</div></div>
      </div>
      <ul className="sv-checks" aria-label={t.check}>{check.map(item => {
        const share = percentOf(item.part, GANTT.check.activities), bad = share > GANTT.check.limit;
        return <li key={item.label} data-bad={bad ? "" : undefined}><span>{item.label}</span><b dir="ltr">{n(share, 1)}%</b><small>{bad ? t.fix : t.ok}</small></li>;
      })}</ul>
    </div>
  );
}

function Dashboards() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "لوحة المشاريع", actual: "الإنجاز الفعلي", planned: "المخطط", index: "مؤشر الجدول", late: "اعتمادات متأخرة", project: "مشروع", curve: "المخطط مقابل الفعلي" },
    en: { title: "Projects dashboard", actual: "Actual progress", planned: "Planned", index: "Schedule index", late: "Late approvals", project: "Project", curve: "Planned against actual" },
    ur: { title: "پروجیکٹس کا ڈیش بورڈ", actual: "اصل پیش رفت", planned: "منصوبہ", index: "شیڈول انڈیکس", late: "تاخیر شدہ منظوریاں", project: "پروجیکٹ", curve: "منصوبہ بمقابلہ اصل" },
  });
  const total = dashboardTotals();
  return (
    <div className="sv-report">
      <div className="sv-report-hd"><b>{t.title}</b></div>
      <div className="sv-tiles">
        <div><small>{t.actual}</small><b dir="ltr">{n(total.actual)}%</b></div><div><small>{t.planned}</small><b dir="ltr">{n(total.planned)}%</b></div>
        <div data-warn=""><small>{t.index}</small><b dir="ltr">{n(total.index, 2)}</b></div><div data-bad=""><small>{t.late}</small><b>{n(DASHBOARD.late)}</b></div>
      </div>
      <div className="sv-report-body">
        <figure><figcaption>{t.curve}</figcaption>
          <svg viewBox="0 0 240 120" role="img" aria-label={t.curve}><path className="sv-grid" d="M0 30h240M0 60h240M0 90h240" /><path className="sv-plan" d="M4 116C60 112 84 96 116 62S176 8 236 4" /><path className="sv-real" d="M4 116C64 114 92 102 122 74S142 50 148 45" /><circle cx="148" cy="45" r="5" /></svg></figure>
        <ul>{DASHBOARD.projects.map(project => (
          <li key={project.key}><span>{t.project} <bdi>{project.key.toUpperCase()}</bdi></span><b dir="ltr">{n(project.actual)}%</b><i><i style={{ width: `${project.actual}%` }} /><em style={{ insetInlineStart: `${project.planned}%` }} /></i></li>
        ))}</ul>
      </div>
    </div>
  );
}

function Automation() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { form: "طلب فحص", place: "المبنى ب، الدور 2", photo: "صورتان مرفقتان", send: "إرسال", register: "السجل يرقّم وحده", open: "بانتظار الرد", late: `متأخر ${REGISTER.lateDays} أيام`, closed: "أُغلق", mail: "تنبيه للمسؤول", mailLine: "الطلب 0139 ينتظر ردك.", report: "تقرير الأسبوع", reportLine: (all: number, closed: number, left: number) => `${all} طلباً، أُغلق ${closed}، وبقي ${left}.` },
    en: { form: "Inspection request", place: "Building B, floor 2", photo: "2 photos attached", send: "Send", register: "The register numbers itself", open: "Waiting for a reply", late: `${REGISTER.lateDays} days late`, closed: "Closed", mail: "Reminder to the owner", mailLine: "Request 0139 is waiting for you.", report: "Weekly report", reportLine: (all: number, closed: number, left: number) => `${all} requests, ${closed} closed, ${left} left.` },
    ur: { form: "معائنہ کی درخواست", place: "عمارت B، منزل 2", photo: "2 تصاویر منسلک", send: "بھیجیں", register: "رجسٹر خود نمبر دیتا ہے", open: "جواب کا انتظار", late: `${REGISTER.lateDays} دن تاخیر`, closed: "بند", mail: "ذمہ دار کو یاد دہانی", mailLine: "درخواست 0139 آپ کی منتظر ہے۔", report: "ہفتہ وار رپورٹ", reportLine: (all: number, closed: number, left: number) => `${all} درخواستیں، ${closed} بند، ${left} باقی۔` },
  });
  return (
    <div className="sv-flow">
      <div className="sv-phone"><b>{t.form}</b><span>{t.place}</span><span>{t.photo}</span><em>{t.send}</em></div>
      <div className="sv-flow-side">
        <div className="sv-register"><b>{t.register}</b><ul><li data-new=""><bdi>0142</bdi><span>{t.open}</span></li><li><bdi>0141</bdi><span>{t.closed}</span></li><li data-bad=""><bdi>0139</bdi><span>{t.late}</span></li></ul></div>
        <div className="sv-notes"><p><b>{t.mail}</b>{t.mailLine}</p><p><b>{t.report}</b>{t.reportLine(REGISTER.arrived, REGISTER.closed, REGISTER.arrived - REGISTER.closed)}</p></div>
      </div>
    </div>
  );
}

function Data() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { before: "ملفك كما هو", after: "ما تستلمه", name: "المورد", date: "التاريخ", amount: "المبلغ", raw: [["مؤسسة المثال الأولى", "14/1/27", "1,250"], ["مؤسسه المثال الاولى", "2027-01-14", "1250.00"], ["مؤسسة المثال الثانية", "15-1-2027", "980 ر.س"], ["مؤسسه المثال الثالثه", "16/1/2027", "؟"]], clean: ["مؤسسة المثال الأولى", "مؤسسة المثال الثانية", "مؤسسة المثال الثالثة"], merged: "دُمج مكرر", ask: "المبلغ غير مقروء: نسألك" },
    en: { before: "Your file as it is", after: "What you receive", name: "Supplier", date: "Date", amount: "Amount", raw: [["Example Trading One", "14/1/27", "1,250"], ["example trading 1", "2027-01-14", "1250.00"], ["Example Trading Two", "15-1-2027", "SAR 980"], ["EXAMPLE Trading three", "16/1/2027", "?"]], clean: ["Example Trading One", "Example Trading Two", "Example Trading Three"], merged: "duplicate merged", ask: "amount unreadable: we ask you" },
    ur: { before: "آپ کی فائل جیسی ہے", after: "آپ کو جو ملتا ہے", name: "سپلائر", date: "تاریخ", amount: "رقم", raw: [["مثال ٹریڈرز اول", "14/1/27", "1,250"], ["مثال ٹریڈرز 1", "2027-01-14", "1250.00"], ["مثال ٹریڈرز دوم", "15-1-2027", "980 ریال"], ["مثال  ٹریڈر سوم", "16/1/2027", "؟"]], clean: ["مثال ٹریڈرز اول", "مثال ٹریڈرز دوم", "مثال ٹریڈرز سوم"], merged: "دہرائی ملا دی گئی", ask: "رقم پڑھی نہیں جا سکی: ہم پوچھتے ہیں" },
  });
  const clean = [["14/01/2027", n(1250, 2), t.merged], ["15/01/2027", n(980, 2), ""], ["16/01/2027", "—", t.ask]];
  const head = <tr><th>{t.name}</th><th>{t.date}</th><th>{t.amount}</th></tr>;
  return (
    <div className="sv-sheets">
      <div className="sv-raw"><b>{t.before}</b><table><thead>{head}</thead><tbody>{t.raw.map(row => <tr key={row[1] + row[2]}><td>{row[0]}</td><td><bdi>{row[1]}</bdi></td><td><bdi>{row[2]}</bdi></td></tr>)}</tbody></table></div>
      <div className="sv-clean"><b>{t.after}</b><table><thead>{head}</thead><tbody>{clean.map((row, index) => (
        <tr key={row[0]}><td>{t.clean[index]}{row[2] ? <small data-ask={index === 2 ? "" : undefined}>{row[2]}</small> : null}</td><td><bdi>{row[0]}</bdi></td><td><bdi>{row[1]}</bdi></td></tr>
      ))}</tbody></table></div>
    </div>
  );
}

function Cost() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "مراجعة المستخلص رقم 4", item: "البند", claimed: "المطلوب", right: "الصحيح", diff: "الفرق", rows: { concrete: "خرسانة (م³)", rebar: "حديد (طن)", blocks: "مباني (م²)" }, notes: { concrete: "المقيس 112 لا 120", rebar: "مطابق", blocks: "سعر العقد 58 لا 62" }, total: "الإجمالي", stamp: "يُخصم قبل التوقيع", sar: "ريال" },
    en: { title: "Review of payment claim 4", item: "Item", claimed: "Claimed", right: "Correct", diff: "Difference", rows: { concrete: "Concrete (m³)", rebar: "Rebar (t)", blocks: "Block work (m²)" }, notes: { concrete: "112 measured, not 120", rebar: "Matches", blocks: "Contract rate 58, not 62" }, total: "Total", stamp: "to deduct before signing", sar: "SAR" },
    ur: { title: "بل نمبر 4 کا جائزہ", item: "مد", claimed: "مانگی گئی", right: "درست", diff: "فرق", rows: { concrete: "کنکریٹ (m³)", rebar: "سریا (ٹن)", blocks: "چنائی (m²)" }, notes: { concrete: "پیمائش 112، نہ کہ 120", rebar: "درست", blocks: "معاہدے کا نرخ 58، نہ کہ 62" }, total: "کل", stamp: "دستخط سے پہلے کٹوتی", sar: "ریال" },
  });
  const total = claimTotals();
  return (
    <div className="sv-paper">
      <b>{t.title}</b>
      <table><thead><tr><th>{t.item}</th><th>{t.claimed}</th><th>{t.right}</th><th>{t.diff}</th></tr></thead>
        <tbody>{total.lines.map((line, index) => <tr key={line.key} data-bad={line.difference ? "" : undefined}><td>{t.rows[CLAIM[index].key]}<small>{t.notes[CLAIM[index].key]}</small></td><td>{n(line.claimed)}</td><td>{n(line.right)}</td><td>{n(line.difference)}</td></tr>)}</tbody>
        <tfoot><tr><td>{t.total}</td><td>{n(total.claimed)}</td><td>{n(total.right)}</td><td>{n(total.difference)}</td></tr></tfoot></table>
      <p className="sv-stamp"><b>{n(total.difference)} {t.sar}</b> {t.stamp}</p>
    </div>
  );
}

function RealEstate() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "النقد المتراكم، بالمليون ريال", month: "شهر", back: "يعود مالك في الشهر", peak: "أعلى تمويل تحتاجه", profit: "الربح قبل التمويل", land: "أقصى ثمن للأرض", landNote: `ويبقى العائد ${VILLAS.landReturn}% سنوياً`, unit: "مليون ريال" },
    en: { title: "Cumulative cash, SAR million", month: "Month", back: "Your money is back in month", peak: "Most funding you need", profit: "Profit before finance", land: "Most to pay for the land", landNote: `and still return ${VILLAS.landReturn}% a year`, unit: "SAR million" },
    ur: { title: "مجموعی نقد، ملین ریال میں", month: "مہینہ", back: "رقم واپس آنے کا مہینہ", peak: "زیادہ سے زیادہ مالی ضرورت", profit: "فنانسنگ سے پہلے منافع", land: "زمین کی زیادہ سے زیادہ قیمت", landNote: `اور سالانہ منافع ${VILLAS.landReturn}% رہے`, unit: "ملین ریال" },
  });
  const f = villaFigures();
  const top = Math.max(...f.line) + 2400, bottom = -f.peak - 3600, at = (value: number) => Math.round(value * 10) / 10, X = (month: number) => at(14 + (month / VILLAS.months) * 372), Y = (value: number) => at(8 + ((top - value) / (top - bottom)) * 144);
  const path = f.line.map((value, month) => `${month ? "L" : "M"}${X(month)} ${Y(value)}`).join("");
  return (
    <div className="sv-skyline">
      <div className="sv-sample-hd"><b>{t.title}</b></div>
      <svg viewBox="0 0 400 180" role="img" aria-label={`${t.back} ${f.payback}`} direction="ltr">
        <path className="sv-city" d="M20 160V112h26v48M54 160V92h22v68M84 160v-40h30v40M124 160V74h24v86M156 160v-56h32v56M198 160V60h26v100M232 160v-46h28v46M268 160V84h24v76M300 160v-58h34v58M342 160V96h28v64" />
        <path className="sv-zero" d={`M14 ${Y(0)}H386`} /><path className="sv-cash" d={path} />
        <circle className="sv-low" cx={X(f.peakMonth)} cy={Y(-f.peak)} r="4.5" /><circle cx={X(f.payback)} cy={Y(f.line[f.payback])} r="6" />
        {[0, 7, 14, 21, 28].map(month => <text key={month} x={X(month)} y="176" textAnchor="middle">{month}</text>)}
      </svg>
      <p className="sv-axis">{t.month}</p>
      <dl><div data-main=""><dt>{t.back}</dt><dd>{n(f.payback)}</dd></div><div><dt>{t.peak}</dt><dd>{million(f.peak)} <small>{t.unit}</small></dd></div><div><dt>{t.profit}</dt><dd>{million(f.profit)} <small>{t.unit}</small></dd></div><div><dt>{t.land} <small>{t.landNote}</small></dt><dd>{million(f.maxLand)} <small>{t.unit}</small></dd></div></dl>
    </div>
  );
}

function DigitalEmployee() {
  const { language } = useLanguage();
  const f = contractFigures();
  const t = pickLanguage(language, {
    ar: { title: "صباح موظف رقمي يتابع العقود", steps: [["فتح جدول العقود", `${CONTRACTS.read} عقداً`], ["بحث عمّا ينتهي قريباً", `${f.ending} خلال ${CONTRACTS.within} يوماً`], ["ذكّر المسؤول بالبريد", `${f.ending} تذكيرات`], ["كتب تقرير الأسبوع", `${f.fine} عقداً لا تحتاج شيئاً`]], ending: "ينتهي قريباً", rows: { lift: ["صيانة المصاعد", "بعد 6 أيام"], cooling: ["صيانة التكييف", "بعد 19 يوماً"], cleaning: ["النظافة", "بعد 28 يوماً"] }, ask: "عقد الحراسة بلا تاريخ انتهاء", askLine: "لم يخمّنه. ينتظر أن تكتبه أنت." },
    en: { title: "A digital employee's morning, following contracts", steps: [["Opened the contracts sheet", `${CONTRACTS.read} contracts`], ["Looked for what ends soon", `${f.ending} within ${CONTRACTS.within} days`], ["Reminded the owner by e-mail", `${f.ending} reminders`], ["Wrote the weekly report", `${f.fine} contracts need nothing`]], ending: "Ending soon", rows: { lift: ["Lift maintenance", "in 6 days"], cooling: ["Air conditioning", "in 19 days"], cleaning: ["Cleaning", "in 28 days"] }, ask: "The security contract has no end date", askLine: "It did not guess. It waits for you to write it." },
    ur: { title: "معاہدوں پر نظر رکھنے والے ڈیجیٹل ملازم کی صبح", steps: [["معاہدوں کی شیٹ کھولی", `${CONTRACTS.read} معاہدے`], ["جلد ختم ہونے والے ڈھونڈے", `${CONTRACTS.within} دن میں ${f.ending}`], ["ذمہ دار کو ای میل سے یاد دلایا", `${f.ending} یاد دہانیاں`], ["ہفتہ وار رپورٹ لکھی", `${f.fine} معاہدوں کو کچھ نہیں چاہیے`]], ending: "جلد ختم", rows: { lift: ["لفٹ کی دیکھ بھال", "6 دن بعد"], cooling: ["اے سی کی دیکھ بھال", "19 دن بعد"], cleaning: ["صفائی", "28 دن بعد"] }, ask: "سیکیورٹی کے معاہدے کی آخری تاریخ نہیں", askLine: "اندازہ نہیں لگایا۔ آپ کے لکھنے کا انتظار ہے۔" },
  });
  return (
    <div className="sv-shift">
      <div className="sv-sample-hd"><b>{t.title}</b></div>
      <ol>{t.steps.map(([step, result], index) => <li key={step}><bdi>{`06:0${index}`}</bdi><span>{step}</span><b>{result}</b></li>)}</ol>
      <div className="sv-shift-out">
        <div><small>{t.ending}</small><ul>{CONTRACTS.ending.map(({ key }) => <li key={key}><span>{t.rows[key][0]}</span><b>{t.rows[key][1]}</b></li>)}</ul></div>
        <p><b>{t.ask}</b>{t.askLine}</p>
      </div>
    </div>
  );
}

const SAMPLES: Record<ServiceGroupId, () => React.ReactElement> = { planning: Planning, dashboards: Dashboards, automation: Automation, data: Data, cost: Cost, "real-estate": RealEstate, ai: DigitalEmployee };
export function ServiceSample({ group }: { group: ServiceGroupId }) {
  const { language } = useLanguage();
  return (
    <figure className="sv-sample" data-sample={group}>
      {React.createElement(SAMPLES[group])}
      <figcaption>{pickLanguage(language, { ar: "مثال مرسوم ببيانات مختلقة، وليس من عمل عميل.", en: "A drawn example on made-up data, not a client's work.", ur: "فرضی ڈیٹا پر بنی مثال، کسی گاہک کا کام نہیں۔" })}</figcaption>
    </figure>
  );
}
