import { formatDate, formatNumber, formatWeekday } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { allMornings, type AskReason } from "@shared/storeReminderSample";
import React, { useMemo, useState } from "react";

// «One repeated job, automated», tried by the visitor on the worked sample (shared/storeReminderSample.ts): pick a morning and see what left at seven, which message each
// customer got, and the summary the owner reads, with the rows the script would not guess about.

const PICKS = ["2026-12-21", "2026-12-22", "2026-11-15"] as const;

export function ReminderSample() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { picks: ["ثلاثة تذكيرات", "لا جديد اليوم", "أول الأيام المزدحمة"], pick: "اختر صباحاً، وشاهد ما أُرسل الساعة 7 صباحاً.", previous: "الصباح السابق", next: "الصباح التالي", sent: "رسائل أُرسلت", late: "فواتير متأخرة", total: "مجموعها", ask: "تحتاج نظرك", riyal: "ريال", customers: "ما وصل العميل", to: "إلى", none: "لم تُرسل رسالة هذا الصباح: لا فاتورة بلغت خطوة جديدة.", summary: "ما وصلك أنت",
      names: ["مطعم الركن", "مغسلة النجمة", "صالون لمسة", "مكتبة القلم", "مخبز السنابل", "عيادة الابتسامة", "ورشة المحرك", "محل الهدايا", "مقهى مثال", "حضانة الفراشة", "نادي اللياقة", "متجر الأقمشة"], days: (n: number) => `${n} ${n >= 3 && n <= 10 ? "أيام" : "يوماً"}`,
      letter: (no: string, amount: string, late: string) => `الفاتورة ${no} بمبلغ ${amount} ريال تأخرت ${late} عن موعدها. إن دفعتها فتجاهل هذه الرسالة، وإن كان فيها ما يحتاج توضيحاً فردّ علينا هنا.`, line: (late: string) => `متأخرة ${late}`, asked: "لم نرسل عنها شيئاً", why: { twice: "مكتوبة مرتين", due: "موعدها ليس تاريخاً", amount: "بلا مبلغ", mail: "بلا بريد" } as Record<AskReason, string>,
      caption: "جرّبنا السكربت على سجل شركة مختلقة، أمام بدائل كتبناها لبريد Google وجداوله. لم يعمل داخل Google بعد، ولم تصل رسالة إلى أحد." },
    en: { picks: ["Three reminders", "Nothing new today", "The first busy day"], pick: "Choose a morning and see what was sent at 7 am.", previous: "Previous morning", next: "Next morning", sent: "Messages sent", late: "Late invoices", total: "Their total", ask: "Need your look", riyal: "SAR", customers: "What the customer got", to: "To", none: "No message was sent this morning: no invoice reached a new step.", summary: "What you got",
      names: ["Corner Restaurant", "Star Laundry", "Touch Salon", "Pen Bookshop", "Wheat Bakery", "Smile Clinic", "Engine Workshop", "Gift Shop", "Example Café", "Butterfly Nursery", "Fitness Club", "Fabric Store"], days: (n: number) => `${n} days`,
      letter: (no: string, amount: string, late: string) => `Invoice ${no} for SAR ${amount} is ${late} past its date. If you have paid it, please ignore this message, and if anything needs explaining, reply to us here.`, line: (late: string) => `${late} late`, asked: "Nothing was sent about these", why: { twice: "written twice", due: "its due date is not a date", amount: "no amount", mail: "no e-mail" } as Record<AskReason, string>,
      caption: "We tried the script on a made-up company's register, against stand-ins we wrote for Google's mail and sheets. It has not run inside Google yet, and no message reached anyone." },
    ur: { picks: ["تین یاد دہانیاں", "آج کچھ نیا نہیں", "پہلا مصروف دن"], pick: "کوئی صبح چنیں اور دیکھیں صبح 7 بجے کیا بھیجا گیا۔", previous: "پچھلی صبح", next: "اگلی صبح", sent: "بھیجے گئے پیغام", late: "تاخیر والی انوائس", total: "ان کا مجموعہ", ask: "آپ کی نظر درکار", riyal: "ریال", customers: "گاہک کو کیا ملا", to: "بنام", none: "اس صبح کوئی پیغام نہیں گیا: کوئی انوائس نئے مرحلے تک نہیں پہنچی۔", summary: "آپ کو کیا ملا",
      names: ["کارنر ریسٹورنٹ", "اسٹار لانڈری", "ٹچ سیلون", "قلم بک شاپ", "گندم بیکری", "مسکراہٹ کلینک", "انجن ورکشاپ", "گفٹ شاپ", "مثال کیفے", "تتلی نرسری", "فٹنس کلب", "کپڑوں کی دکان"], days: (n: number) => `${n} دن`,
      letter: (no: string, amount: string, late: string) => `انوائس ${no}، رقم ${amount} ریال، اپنی تاریخ سے ${late} لیٹ ہے۔ اگر ادا کر دی ہے تو اس پیغام کو نظر انداز کریں، اور کوئی وضاحت چاہیے تو یہیں جواب دیں۔`, line: (late: string) => `${late} لیٹ`, asked: "ان کے بارے میں کچھ نہیں بھیجا", why: { twice: "دو بار لکھی گئی", due: "تاریخ درست نہیں", amount: "رقم نہیں", mail: "ای میل نہیں" } as Record<AskReason, string>,
      caption: "ہم نے اسکرپٹ ایک فرضی کمپنی کے رجسٹر پر، Google کی میل اور شیٹس کے اپنے لکھے ہوئے متبادل کے سامنے آزمایا۔ یہ ابھی Google کے اندر نہیں چلا، اور کوئی پیغام کسی کو نہیں پہنچا۔" },
  });
  const mornings = useMemo(allMornings, []);
  const [at, setAt] = useState(() => mornings.findIndex(item => item.day === PICKS[0]));
  const now = mornings[at];
  const tiles = [{ label: t.sent, value: formatNumber(now.send.length) }, { label: t.late, value: formatNumber(now.open) }, { label: t.total, value: formatNumber(now.total), unit: t.riyal }, { label: t.ask, value: formatNumber(now.ask.length), bad: now.ask.length > 0 }];
  return (
    <figure className="sv-sample dx db" data-sample="reminders">
      <p className="dx-pick">{t.pick}</p>
      <div className="dx-tabs">{PICKS.map((day, index) => <button key={day} type="button" aria-pressed={now.day === day} onClick={() => setAt(mornings.findIndex(item => item.day === day))}>{t.picks[index]}</button>)}</div>
      <div className="db-page">
        <div className="db-choose"><div className="db-month rm-day"><button type="button" aria-label={t.previous} disabled={at === 0} onClick={() => setAt(at - 1)}><i data-back="" /></button><b aria-live="polite">{formatWeekday(now.day, language)} {formatDate(now.day, language)}</b><button type="button" aria-label={t.next} disabled={at === mornings.length - 1} onClick={() => setAt(at + 1)}><i /></button></div></div>
        <dl className="db-tiles">{tiles.map(tile => <div key={tile.label} data-ask={tile.bad ? "" : undefined}><dt>{tile.label}</dt><dd><span dir="ltr">{tile.value}</span>{tile.unit ? <small> {tile.unit}</small> : null}</dd></div>)}</dl>
        <div className="rm-pair">
          <section><h3>{t.customers}</h3>
            {now.send.length ? <ul className="rm-mails">{now.send.map(item => <li key={item.no}><small>{t.to} {t.names[item.customer]}</small><p>{t.letter(item.no, formatNumber(item.amount), t.days(item.late))}</p></li>)}</ul> : <p className="rm-none">{t.none}</p>}
          </section>
          <section><h3>{t.summary}</h3>
            <div className="rm-sum">
              {now.send.length ? <ul>{now.send.map(item => <li key={item.no}><bdi>{item.no}</bdi> {t.names[item.customer]}: {formatNumber(item.amount)} {t.riyal}{language === "en" ? ", " : "، "}{t.line(t.days(item.late))}</li>)}</ul> : null}
              {now.ask.length ? <><b>{t.asked}</b><ul data-ask="">{now.ask.map(item => <li key={item.no + item.why}><bdi>{item.no}</bdi>: {t.why[item.why]}</li>)}</ul></> : null}
            </div>
          </section>
        </div>
      </div>
      <figcaption>{t.caption}</figcaption>
    </figure>
  );
}
