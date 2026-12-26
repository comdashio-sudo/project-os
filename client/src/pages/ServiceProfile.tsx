import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React, { useState } from "react";
import { FlatPage, type FlatPageWords } from "./ServiceFlat";

// The company profile on a page of its own (owner, 2026-12-26: 344 with the VAT in it), closed until shared/flatOpen.ts opens it. The slides and files are two sample
// orders on made-up companies (ready-solutions/deck-service), and beside each is the figure its own content got wrong and we asked about before the design.
const SLIDES = { catering: ["01", "02", "03", "05", "07", "08"], maintenance: ["01", "03", "04", "05", "06", "09"] } as const;
type Profile = keyof typeof SLIDES;
const PROFILES: readonly Profile[] = ["catering", "maintenance"];

export default function ServiceProfile() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "ملف تعريفي لشركتك، بأرقام تتفق مع بعضها", name: "ملف تعريفي لشركة، حتى 15 شريحة بالعربية", lead: "ترسل كلامك عن شركتك كما هو. نرتبه، ونراجع أرقامه قبل التصميم، ثم تستلم ملف PowerPoint تعدّله ونسخة PDF ترسلها لعملائك.", see: "شاهد العينتين", price: "ما تستلمه وسعره", back: "خدمات الذكاء الاصطناعي", foot: "داشيو. الشركتان في هذه الصفحة وأرقامهما مختلقة.",
      honestTitle: "ما نلتزم به، وما لا نعد به", honest: ["لا يظهر في الملف رقم ليس في محتواك، ولا نكتب عن شركتك شيئاً لم تقله.", "حين لا يتفق رقمان نسألك، ولا نختار عنك.", "الشهادة التي لم تصدر بعد نكتبها «قيد الإجراء»، ولا نقول إنك حاصل عليها.", "الصور التوضيحية المرخّصة مكتوب عليها أنها توضيحية، ولا نعرضها على أنها من أعمالك.", "نسخة PDF بخط التصميم الأصلي. وملف PowerPoint بخط Tahoma الذي يأتي مع أوفيس، فيختلف شكل الحروف قليلاً بينهما.", "لا نعد بعميل ولا بعقد.", "نستخدم أدوات ذكاء اصطناعي في العمل. وفتحنا ملفات العينتين في LibreOffice، ولم نجربها بعد في PowerPoint نفسه."],
      sample: "عينتان على شركتين مختلقتين", made: "المحتوى والأرقام مختلقة، ونفذنا كل عينة كطلب كامل من رسالة صاحب الشركة إلى التسليم. اضغط أي شريحة لتكبيرها.", profiles: { catering: "مطبخ تموين للشركات", maintenance: "صيانة مبانٍ" }, pick: "اختر العينة", slide: "شريحة",
      slides: { catering: ["الغلاف", "الشركة بالأرقام", "الغداء اليومي وسعره", "المطبخ والتوصيل", "كيف تبدأ", "التواصل"], maintenance: ["الغلاف", "الخدمات", "الطوارئ", "تجديد العقود", "الفريق", "التواصل"] },
      asked: "ما وجدناه في أرقام هذه العينة قبل التصميم", found: "وجدنا", reply: "الرد، وما تغيّر",
      checks: { catering: ["كتب أنه يخدم 35 شركة: 12 بعقد شهري و18 حسب الطلب، ومجموعهما 30. أي الرقمين نعتمد؟", "الصحيح 35، و23 منها حسب الطلب. فظهر الرقم الصحيح في الشريحة 2."], maintenance: ["كتب أن الموظفين 52، وتفصيلهم 46 فنياً و5 مشرفين و3 مهندسين، ومجموعهم 54. أي الرقمين نعتمد؟", "الصحيح 54. فظهر في الشريحة 6 مع تفصيله."] },
      pdf: "افتح هذه العينة كاملة (PDF)", pptx: "نزّل ملف PowerPoint نفسه" },
    en: { title: "A company profile whose figures agree with each other", name: "Company profile, up to 15 slides, in Arabic", lead: "Send your words about your company as they are. We order them, check the figures before the design, and you receive a PowerPoint you can edit and a PDF to send to clients.", see: "See the two samples", price: "What you receive, and its price", back: "AI services", foot: "DASHIO. The two companies on this page and their figures are made up.",
      honestTitle: "What we hold to, and what we do not promise", honest: ["No figure appears in the profile that is not in your content, and we write nothing about your company that you did not say.", "Where two figures disagree we ask you. We do not choose for you.", "A certificate you do not hold yet is written as in progress, never as held.", "Licensed illustrations are marked as illustrations, and never shown as your own work.", "The PDF uses the design's own typeface. The PowerPoint file uses Tahoma, which comes with Office, so the letters look slightly different between the two.", "Your content and the profile are in Arabic. An English profile is not open to order yet.", "We promise no client and no contract.", "We use AI tools in the work. We opened the sample files in LibreOffice, and have not yet tried them in PowerPoint itself."],
      sample: "Two samples, for two made-up companies", made: "The content and figures are made up, and we ran each sample as a full order, from the owner's message to the delivery. The slides are in Arabic. Press any slide to enlarge it.", profiles: { catering: "Catering for companies", maintenance: "Building maintenance" }, pick: "Choose the sample", slide: "Slide",
      slides: { catering: ["The cover", "The company in figures", "The daily lunch and its price", "The kitchen and delivery", "How to start", "Contact"], maintenance: ["The cover", "The services", "Emergencies", "Contract renewals", "The team", "Contact"] },
      asked: "What we found in this sample's figures before the design", found: "We found", reply: "The reply, and what changed",
      checks: { catering: ["The owner wrote that 35 companies are served: 12 on a monthly contract and 18 on request, which make 30. Which one do we use?", "35 is right, and 23 of them are on request. The right figure is on slide 2."], maintenance: ["The owner wrote 52 employees, made up of 46 technicians, 5 supervisors and 3 engineers, which make 54. Which one do we use?", "54 is right. It is on slide 6 with its parts."] },
      pdf: "Open this whole sample (PDF)", pptx: "Download the PowerPoint file itself" },
    ur: { title: "آپ کی کمپنی کا پروفائل، آپس میں ملتے اعداد کے ساتھ", name: "کمپنی پروفائل، عربی میں 15 سلائیڈز تک", lead: "کمپنی کے بارے میں اپنی بات جیسی ہے بھیجیں۔ ہم اسے ترتیب دیتے اور ڈیزائن سے پہلے اعداد جانچتے ہیں، پھر آپ کو قابلِ ترمیم PowerPoint فائل اور گاہکوں کے لیے PDF ملتی ہے۔", see: "دونوں نمونے دیکھیں", price: "آپ کو کیا ملتا ہے، اور قیمت", back: "AI خدمات", foot: "داشیو۔ اس صفحے کی دونوں کمپنیاں اور ان کے اعداد فرضی ہیں۔",
      honestTitle: "ہم کس بات کے پابند ہیں، اور کس کا وعدہ نہیں", honest: ["پروفائل میں کوئی ایسا عدد نہیں آتا جو آپ کے مواد میں نہ ہو، اور ہم آپ کی کمپنی کے بارے میں وہ نہیں لکھتے جو آپ نے نہیں کہا۔", "دو اعداد نہ ملیں تو ہم آپ سے پوچھتے ہیں، خود نہیں چنتے۔", "جو سرٹیفکیٹ ابھی نہیں ملا اسے ہم زیرِ کارروائی لکھتے ہیں، حاصل شدہ نہیں۔", "لائسنس یافتہ نمائشی تصاویر پر لکھا ہوتا ہے کہ وہ نمائشی ہیں، ہم انہیں آپ کا کام نہیں بتاتے۔", "PDF میں ڈیزائن کا اصل فونٹ ہے۔ PowerPoint فائل میں Tahoma ہے جو Office کے ساتھ آتا ہے، اس لیے دونوں کے حروف تھوڑے مختلف لگتے ہیں۔", "مواد اور پروفائل عربی میں ہوتے ہیں۔ دوسری زبان میں ابھی آرڈر نہیں کھلا۔", "ہم گاہک یا معاہدہ ملنے کا وعدہ نہیں کرتے۔", "کام میں ہم AI ٹولز استعمال کرتے ہیں۔ نمونے کی فائلیں ہم نے LibreOffice میں کھولیں، خود PowerPoint میں ابھی نہیں آزمائیں۔"],
      sample: "دو فرضی کمپنیوں کے دو نمونے", made: "مواد اور اعداد فرضی ہیں، اور ہر نمونہ مالک کے پیغام سے حوالگی تک پورے آرڈر کی طرح بنایا۔ سلائیڈز عربی میں ہیں۔ بڑا کرنے کے لیے کوئی سلائیڈ دبائیں۔", profiles: { catering: "کمپنیوں کے لیے کیٹرنگ", maintenance: "عمارتوں کی دیکھ بھال" }, pick: "نمونہ چنیں", slide: "سلائیڈ",
      slides: { catering: ["سرورق", "کمپنی اعداد میں", "روزانہ کا کھانا اور قیمت", "کچن اور ترسیل", "شروع کیسے کریں", "رابطہ"], maintenance: ["سرورق", "خدمات", "ہنگامی حالت", "معاہدوں کی تجدید", "ٹیم", "رابطہ"] },
      asked: "ڈیزائن سے پہلے اس نمونے کے اعداد میں ہمیں کیا ملا", found: "ہمیں ملا", reply: "جواب، اور کیا بدلا",
      checks: { catering: ["مالک نے لکھا کہ 35 کمپنیوں کو خدمت دیتے ہیں: 12 ماہانہ معاہدے پر اور 18 آرڈر پر، جن کا مجموعہ 30 ہے۔ کون سا عدد لیں؟", "35 درست ہے، اور ان میں سے 23 آرڈر پر ہیں۔ درست عدد سلائیڈ 2 پر ہے۔"], maintenance: ["مالک نے 52 ملازم لکھے، جبکہ 46 ٹیکنیشن، 5 نگران اور 3 انجینئر مل کر 54 بنتے ہیں۔ کون سا عدد لیں؟", "54 درست ہے۔ وہ سلائیڈ 6 پر اپنی تفصیل کے ساتھ ہے۔"] },
      pdf: "یہ پورا نمونہ کھولیں (PDF)", pptx: "وہی PowerPoint فائل ڈاؤن لوڈ کریں" },
  }) as FlatPageWords & { sample: string; made: string; profiles: Record<Profile, string>; pick: string; slide: string; slides: Record<Profile, string[]>; asked: string; found: string; reply: string; checks: Record<Profile, string[]>; pdf: string; pptx: string };
  const [profile, setProfile] = useState<Profile>("catering");
  const [at, setAt] = useState(0);
  const file = (index: number) => `/store/samples/profiles/${profile}-${SLIDES[profile][index]}.webp`;
  return (
    <FlatPage of="COMPANY_PROFILES" words={t} picture={{ src: "/store/samples/profiles/catering-01.webp", width: 960, height: 540 }}>
      <h2 className="sl-h2">{t.sample}</h2>
      <p className="sl-h2-line">{t.made}</p>
      <div className="fl-deck" data-sample="profiles" data-deck={profile}>
        <div className="dx-tabs fl-tabs" role="group" aria-label={t.pick}>{PROFILES.map(id => <button key={id} type="button" aria-pressed={id === profile} onClick={() => { setProfile(id); setAt(0); }}>{t.profiles[id]}</button>)}</div>
        <figure><img src={file(at)} alt={t.slides[profile][at]} width={960} height={540} decoding="async" /><figcaption aria-live="polite">{t.slide} {Number(SLIDES[profile][at])}: {t.slides[profile][at]}</figcaption></figure>
        <ol className="fl-strip">{SLIDES[profile].map((slide, index) => <li key={slide}><button type="button" aria-pressed={index === at} aria-label={`${t.slide} ${Number(slide)}: ${t.slides[profile][index]}`} onClick={() => setAt(index)}><img src={file(index)} alt="" width={960} height={540} loading="lazy" decoding="async" /></button></li>)}</ol>
        <div className="sl-ctas"><a href={`/store/samples/profiles/${profile}-profile-sample.pdf`} target="_blank" rel="noopener" className="sl-btn sl-btn-ghost" data-cta="open-sample">{t.pdf}</a><a href={`/store/samples/profiles/${profile}-profile-sample.pptx`} download className="sl-btn sl-btn-ghost" data-cta="open-pptx">{t.pptx}</a></div>
        <h3 className="fl-asked">{t.asked}</h3>
        <ol className="fl-lines" data-checks=""><li><dl><div data-old=""><dt>{t.found}</dt><dd>{t.checks[profile][0]}</dd></div><div data-new=""><dt>{t.reply}</dt><dd>{t.checks[profile][1]}</dd></div></dl></li></ol>
      </div>
    </FlatPage>
  );
}
