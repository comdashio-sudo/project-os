import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React, { useState } from "react";
import { FlatPage, type FlatPageWords } from "./ServiceFlat";

// «ملف شركتك أو عرض المستثمرين» on a page of its own (owner, 2026-12-26 «نعم، افتحها بـ344»): only these two kinds. The slides are from the two sample orders on
// made-up companies (ready-solutions/deck-service), with two of the questions the figures check raised before the design.
const SLIDES = { company: ["01", "04", "05", "06", "08", "11"], investor: ["01", "04", "05", "06", "08", "09"] } as const;
type Deck = keyof typeof SLIDES;
const FILES: Record<Deck, string> = { company: "company-profile-sample", investor: "investor-deck-sample" };
const DECKS: readonly Deck[] = ["company", "investor"];

export default function ServiceDecks() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "ملف شركتك أو عرض المستثمرين، بأرقام تتفق مع بعضها", name: "ملف تعريفي أو عرض للمستثمرين، حتى 15 شريحة", lead: "أول ما يفحصه المستثمر أو العميل الكبير هو الأرقام. نراجعها مع بعضها قبل التصميم، ونسألك عمّا لا يتفق، ثم تستلم ملف PowerPoint تعدّله ونسخة PDF للجوال.", see: "شاهد العينتين", price: "ما تستلمه وسعره", back: "خدمات الذكاء الاصطناعي", foot: "داشيو. الشركتان في هذه الصفحة وأرقامهما مختلقة.",
      honestTitle: "ما نلتزم به، وما لا نعد به", honest: ["لا يظهر في العرض رقم ليس في محتواك، ولا نكتب عن شركتك شيئاً لم تقله.", "حين لا يتفق رقمان نسألك، ولا نختار عنك.", "لا نعد بتمويل ولا بعميل.", "الصور التوضيحية المرخّصة مكتوب تحتها أنها توضيحية، ولا نعرضها على أنها من أعمالك.", "نسخة PDF بخط التصميم الأصلي. وملف PowerPoint بخط Tahoma الذي يأتي مع أوفيس، فيختلف شكل الحروف قليلاً بينهما.", "نستخدم أدوات ذكاء اصطناعي في العمل. وفتحنا ملفات العينتين في LibreOffice، ولم نجربها بعد في PowerPoint نفسه."],
      sample: "عينتان على شركتين مختلقتين", made: "المحتوى والأرقام مختلقة، ونفذنا كل عينة كطلب كامل. اضغط أي شريحة لتكبيرها.", decks: { company: "ملف تعريفي لشركة مقاولات", investor: "عرض للمستثمرين لأكشاك قهوة" }, pick: "اختر العينة", slide: "شريحة",
      slides: { company: ["الغلاف", "الشركة بالأرقام", "الخدمات", "طريقة العمل", "مشروع مختار", "أسباب اختيار الشركة"], investor: ["الغلاف", "أين وصل المشروع", "المبيعات كل ربع", "اقتصاديات الفرع", "خطة الفروع الجديدة", "المبلغ المطلوب وتوزيعه"] },
      asked: "ما وجدناه في أرقام عرض المستثمرين قبل التصميم", askedLine: "الملف الذي وصلنا في هذه العينة كان فيه أرقام لا تتفق. هذان سؤالان مما أرسلناه:", found: "وجدنا", reply: "الرد، وما تغيّر",
      checks: [["21,000 طلب في الشهر الماضي بمتوسط فاتورة 24 ريالاً تعني نحو 1.5 مليون ريال في ثلاثة أشهر، ومبيعات الربع في الملف نفسه 410 آلاف. أي الرقمين نعتمد؟", "الصحيح 8,900 طلب في الشهر، والـ21,000 كانت طلبات ربع كامل تقريباً. فظهر الرقم الصحيح في العرض."], ["الخطة تفتح ثلاثة فروع في 2026، والسنة تنتهي بعد أيام. ما المواعيد الجديدة؟", "مارس ويونيو وسبتمبر 2027. فتغيّرت شريحة الخطة قبل أن يراها مستثمر."]],
      pdf: "افتح هذه العينة كاملة (PDF)", pptx: "نزّل ملف PowerPoint نفسه" },
    en: { title: "Your company profile or investor deck, with figures that agree", name: "Either one, up to 15 slides, in Arabic", lead: "We check your figures against each other before the design and ask about any that do not agree. You receive a PowerPoint you can edit, and a PDF.", see: "See the two samples", price: "What you receive, and its price", back: "AI services", foot: "DASHIO. The two companies on this page and their figures are made up.",
      honestTitle: "What we hold to, and what we do not promise", honest: ["No figure appears in the deck that is not in your content, and we write nothing about your company that you did not say.", "Where two figures disagree we ask you. We do not choose for you.", "We promise no funding and no client.", "Licensed illustrations are marked as illustrations, and never shown as your own work.", "The PDF uses the design's own typeface. The PowerPoint file uses Tahoma, which comes with Office, so the letters look slightly different between the two.", "Your content and the deck are in Arabic. An English deck is not open to order yet.", "We use AI tools in the work. We opened the sample files in LibreOffice, and have not yet tried them in PowerPoint itself."],
      sample: "Two samples, for two made-up companies", made: "The content and figures are made up, and we ran each sample as a full order. The slides are in Arabic. Press any slide to enlarge it.", decks: { company: "A contractor's company profile", investor: "An investor deck for coffee kiosks" }, pick: "Choose the sample", slide: "Slide",
      slides: { company: ["The cover", "The company in figures", "Its services", "How it works", "A selected project", "Why choose it"], investor: ["The cover", "Where the project stands", "Sales each quarter", "What one branch costs and earns", "The plan for new branches", "The amount asked for, and its uses"] },
      asked: "What we found in the investor deck's figures before the design", askedLine: "The file we received in this sample held figures that did not agree. These are two of the questions we sent:", found: "We found", reply: "The reply, and what changed",
      checks: [["21,000 orders last month at an average bill of 24 riyals make about 1.5 million riyals in three months, while the same file gives 410 thousand for the quarter. Which one do we use?", "8,900 orders a month is right. The 21,000 was close to a whole quarter. The right figure went into the deck."], ["The plan opens three branches in 2026, and the year ends in a few days. What are the new dates?", "March, June and September 2027. The plan slide changed before any investor saw it."]],
      pdf: "Open this whole sample (PDF)", pptx: "Download the PowerPoint file itself" },
    ur: { title: "کمپنی پروفائل یا سرمایہ کاروں کی پریزنٹیشن، آپس میں ملتے اعداد کے ساتھ", name: "کمپنی پروفائل یا سرمایہ کاروں کی پریزنٹیشن، 15 سلائیڈز تک", lead: "سرمایہ کار یا بڑا گاہک سب سے پہلے اعداد دیکھتا ہے۔ ہم ڈیزائن سے پہلے انہیں آپس میں ملاتے ہیں اور فرق پر آپ سے پوچھتے ہیں۔ پھر آپ کو قابلِ ترمیم PowerPoint فائل اور موبائل کے لیے PDF ملتی ہے۔", see: "دونوں نمونے دیکھیں", price: "آپ کو کیا ملتا ہے، اور قیمت", back: "AI خدمات", foot: "داشیو۔ اس صفحے کی دونوں کمپنیاں اور ان کے اعداد فرضی ہیں۔",
      honestTitle: "ہم کس بات کے پابند ہیں، اور کس کا وعدہ نہیں", honest: ["پریزنٹیشن میں کوئی ایسا عدد نہیں آتا جو آپ کے مواد میں نہ ہو، اور ہم آپ کی کمپنی کے بارے میں وہ نہیں لکھتے جو آپ نے نہیں کہا۔", "دو اعداد نہ ملیں تو ہم آپ سے پوچھتے ہیں، خود نہیں چنتے۔", "ہم سرمایہ یا گاہک ملنے کا وعدہ نہیں کرتے۔", "لائسنس یافتہ نمائشی تصاویر کے نیچے لکھا ہوتا ہے کہ وہ نمائشی ہیں، ہم انہیں آپ کا کام نہیں بتاتے۔", "PDF میں ڈیزائن کا اصل فونٹ ہے۔ PowerPoint فائل میں Tahoma ہے جو Office کے ساتھ آتا ہے، اس لیے دونوں کے حروف تھوڑے مختلف لگتے ہیں۔", "مواد اور پریزنٹیشن عربی میں ہوتے ہیں۔ دوسری زبان میں ابھی آرڈر نہیں کھلا۔", "کام میں ہم AI ٹولز استعمال کرتے ہیں۔ نمونے کی فائلیں ہم نے LibreOffice میں کھولیں، خود PowerPoint میں ابھی نہیں آزمائیں۔"],
      sample: "دو فرضی کمپنیوں کے دو نمونے", made: "مواد اور اعداد فرضی ہیں، اور ہر نمونہ پورے آرڈر کی طرح بنایا۔ سلائیڈز عربی میں ہیں۔ بڑا کرنے کے لیے کوئی سلائیڈ دبائیں۔", decks: { company: "ٹھیکیدار کمپنی کا پروفائل", investor: "کافی کیوسک کے لیے سرمایہ کاروں کی پریزنٹیشن" }, pick: "نمونہ چنیں", slide: "سلائیڈ",
      slides: { company: ["سرورق", "کمپنی اعداد میں", "خدمات", "کام کا طریقہ", "منتخب پروجیکٹ", "کمپنی چننے کی وجوہات"], investor: ["سرورق", "پروجیکٹ کہاں پہنچا", "ہر سہ ماہی کی فروخت", "ایک شاخ کی لاگت اور آمدنی", "نئی شاخوں کا منصوبہ", "مطلوبہ رقم اور اس کی تقسیم"] },
      asked: "ڈیزائن سے پہلے سرمایہ کاروں کی پریزنٹیشن کے اعداد میں ہمیں کیا ملا", askedLine: "اس نمونے کی فائل میں ایسے اعداد تھے جو آپس میں نہیں ملتے تھے۔ یہ بھیجے گئے سوالوں میں سے دو ہیں:", found: "ہمیں ملا", reply: "جواب، اور کیا بدلا",
      checks: [["پچھلے مہینے 21,000 آرڈر اور اوسط بل 24 ریال کا مطلب تین مہینوں میں تقریباً 15 لاکھ ریال ہے، جبکہ اسی فائل میں سہ ماہی کی فروخت 410 ہزار ہے۔ کون سا عدد لیں؟", "درست عدد مہینے کے 8,900 آرڈر ہے، 21,000 تقریباً پوری سہ ماہی کے تھے۔ پریزنٹیشن میں درست عدد آیا۔"], ["منصوبہ 2026 میں تین شاخیں کھولتا ہے، اور سال چند دنوں میں ختم ہو رہا ہے۔ نئی تاریخیں کیا ہیں؟", "مارچ، جون اور ستمبر 2027۔ کسی سرمایہ کار کے دیکھنے سے پہلے منصوبے کی سلائیڈ بدل گئی۔"]],
      pdf: "یہ پورا نمونہ کھولیں (PDF)", pptx: "وہی PowerPoint فائل ڈاؤن لوڈ کریں" },
  }) as FlatPageWords & { sample: string; made: string; decks: Record<Deck, string>; pick: string; slide: string; slides: Record<Deck, string[]>; asked: string; askedLine: string; found: string; reply: string; checks: string[][]; pdf: string; pptx: string };
  const [deck, setDeck] = useState<Deck>("company");
  const [at, setAt] = useState(0);
  const file = (index: number) => `/store/samples/decks/${deck}-${SLIDES[deck][index]}.webp`;
  return (
    <FlatPage of="PRESENTATIONS" words={t} picture={{ src: "/store/samples/decks/company-01.webp", width: 960, height: 540 }}>
      <h2 className="sl-h2">{t.sample}</h2>
      <p className="sl-h2-line">{t.made}</p>
      <div className="fl-deck" data-sample="decks" data-deck={deck}>
        <div className="dx-tabs fl-tabs" role="group" aria-label={t.pick}>{DECKS.map(id => <button key={id} type="button" aria-pressed={id === deck} onClick={() => { setDeck(id); setAt(0); }}>{t.decks[id]}</button>)}</div>
        <figure><img src={file(at)} alt={t.slides[deck][at]} width={960} height={540} decoding="async" /><figcaption aria-live="polite">{t.slide} {Number(SLIDES[deck][at])}: {t.slides[deck][at]}</figcaption></figure>
        <ol className="fl-strip">{SLIDES[deck].map((slide, index) => <li key={slide}><button type="button" aria-pressed={index === at} aria-label={`${t.slide} ${Number(slide)}: ${t.slides[deck][index]}`} onClick={() => setAt(index)}><img src={file(index)} alt="" width={960} height={540} loading="lazy" decoding="async" /></button></li>)}</ol>
        <div className="sl-ctas"><a href={`/store/samples/decks/${FILES[deck]}.pdf`} target="_blank" rel="noopener" className="sl-btn sl-btn-ghost" data-cta="open-sample">{t.pdf}</a><a href={`/store/samples/decks/${FILES[deck]}.pptx`} download className="sl-btn sl-btn-ghost" data-cta="open-pptx">{t.pptx}</a></div>
      </div>
      <h2 className="sl-h2 fl-honest-title">{t.asked}</h2>
      <p className="sl-h2-line">{t.askedLine}</p>
      <ol className="fl-lines" data-checks="">{t.checks.map(([found, reply]) => <li key={found}><dl><div data-old=""><dt>{t.found}</dt><dd>{found}</dd></div><div data-new=""><dt>{t.reply}</dt><dd>{reply}</dd></div></dl></li>)}</ol>
    </FlatPage>
  );
}
