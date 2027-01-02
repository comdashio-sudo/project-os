import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React, { useState } from "react";
import { FlatPage, type FlatPageWords } from "./ServiceFlat";

// The company profile on a page of its own (owner, 2026-12-26: 344 with the VAT in it), closed until shared/flatOpen.ts opens it. The slides and files are two sample
// orders on made-up companies: the two that independent judges compared blind with a general tool's file (2026-12-28), and beside each is what its own content left unclear.
const SLIDES = { laundry: ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10"], rental: ["01", "02", "03", "04", "05", "06", "07", "08", "09"] } as const;
type Profile = keyof typeof SLIDES;
const PROFILES: readonly Profile[] = ["laundry", "rental"];

export default function ServiceProfile() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "نحوّل كلامك عن شركتك إلى ملف تعريفي مرتب", name: "ملف تعريفي لشركة، حتى 15 شريحة بالعربية", lead: "ترسل كلامك عن شركتك كما هو. نرتبه، ونراجع أرقامه قبل التصميم، ثم تستلم ملف PowerPoint تعدّله ونسخة PDF ترسلها لعملائك.", see: "شاهد العينتين", price: "ما تستلمه وسعره", back: "خدمات الذكاء الاصطناعي", foot: "داشيو. الشركتان في هذه الصفحة وأرقامهما مختلقة.",
      honest: ["لا يظهر في الملف رقم ليس في محتواك، ولا نكتب عن شركتك شيئاً لم تقله.", "حين لا يتفق رقمان نسألك، ولا نختار عنك.", "الشهادة التي لم تصدر بعد نكتبها «قيد الإجراء»، ولا نقول إنك حاصل عليها.", "الصور التوضيحية المرخّصة مكتوب عليها أنها توضيحية، ولا نعرضها على أنها من أعمالك.", "خط التصميم مضمّن داخل ملف PowerPoint. وإن لم يعرضه جهازك ظهر خط بديل ويختلف شكل الحروف، أما نسخة PDF فشكلها ثابت.", "لا نعد بعميل ولا بعقد.", "نستخدم أدوات ذكاء اصطناعي في العمل. وفتحنا ملفات العينتين في LibreOffice، ولم نجربها بعد في PowerPoint نفسه."],
      sample: "عينتان على شركتين مختلقتين", made: "المحتوى والأرقام مختلقة، ونفذنا كل عينة كطلب كامل من رسالة صاحب الشركة إلى التسليم. اضغط أي شريحة لتكبيرها.", profiles: { laundry: "مغسلة للفنادق والشركات", rental: "تأجير سيارات للشركات" }, pick: "اختر العينة", slide: "شريحة",
      slides: { laundry: ["الغلاف", "ماذا نغسل", "كيف نعمل", "العدّ والتعويض", "الأسعار", "مثال بالأرقام", "شروط العقد", "طاقة المصنع", "من نحن", "الخطوة التالية"], rental: ["الغلاف", "الأسطول", "من يدفع ماذا", "السيارة البديلة", "الأسعار", "مثال بالأرقام", "شروط العقد", "من يعمل معنا", "الخطوة التالية"] },
      asked: "ما لم يكن واضحاً في كلام هذه العينة، قبل التصميم", found: "وجدنا", reply: "الرد، وما تغيّر",
      checks: { laundry: ["ذكر شهادة الدفاع المدني، ولم يقل هل هي سارية للمصنع ولكل الفروع.", "سألناه، فقال: سارية للمصنع، وفرع الدلم تحت التجديد. وهذا ما تقوله الشريحة 9 كما هو."], rental: ["كتب أن عقد السنة فيه «أول شهر تأمين مقدم». هل هو مبلغ يُعاد، أم أجرة الشهر الأول؟", "مبلغ يُعاد آخر العقد إذا لم توجد ملاحظات. فظهر ذلك في جدول الشروط، الشريحة 7."] },
      pdf: "افتح هذه العينة كاملة (PDF)", pptx: "نزّل ملف PowerPoint نفسه" },
    en: { title: "We turn your words about your company into an orderly profile", name: "Company profile, up to 15 slides, in Arabic", lead: "Send your words about your company as they are. We arrange them, check the figures before the design, and you receive an editable PowerPoint and a PDF for clients.", see: "See the two samples", price: "What you receive, and its price", back: "AI services", foot: "DASHIO. The two companies on this page and their figures are made up.",
      honest: ["No figure appears in the profile that is not in your content, and we write nothing about your company that you did not say.", "Where two figures disagree we ask you. We do not choose for you.", "A certificate you do not hold yet is written as in progress, never as held.", "Licensed illustrations are marked as illustrations, and never shown as your own work.", "The design's typeface is inside the PowerPoint file. If your device does not show it, another one takes its place and the letters look different. The PDF always looks the same.", "Your content and the profile are in Arabic. An English profile is not open to order yet.", "We promise no client and no contract.", "We use AI tools in the work. We opened the sample files in LibreOffice, and have not yet tried them in PowerPoint itself."],
      sample: "Two samples, for two made-up companies", made: "The content and figures are made up, and we ran each sample as a full order, from the owner's message to the delivery. The slides are in Arabic. Press any slide to enlarge it.", profiles: { laundry: "Laundry for hotels and companies", rental: "Car rental for companies" }, pick: "Choose the sample", slide: "Slide",
      slides: { laundry: ["The cover", "What we wash", "How the work goes", "Counting and compensation", "The prices", "An example in figures", "The contract terms", "The plant's capacity", "Who we are", "The next step"], rental: ["The cover", "The fleet", "Who pays for what", "The replacement car", "The prices", "An example in figures", "The contract terms", "Who works with us", "The next step"] },
      asked: "What was unclear in this sample's content, before the design", found: "We found", reply: "The reply, and what changed",
      checks: { laundry: ["He mentioned the civil defence certificate, and did not say whether it is valid for the plant and every branch.", "We asked him, and he said: valid for the plant, and under renewal for the Al-Dilam branch. Slide 9 says exactly that."], rental: ["He wrote that a yearly contract has \"a first month paid ahead as insurance\". Is it returned, or is it the first month's rent?", "It is a deposit, returned at the end of the contract if there are no remarks. It stands so in the table of terms, slide 7."] },
      pdf: "Open this whole sample (PDF)", pptx: "Download the PowerPoint file itself" },
    ur: { title: "کمپنی کے بارے میں آپ کی بات کو ہم ایک مرتب پروفائل بناتے ہیں", name: "کمپنی پروفائل، عربی میں 15 سلائیڈز تک", lead: "کمپنی کے بارے میں اپنی بات جیسی ہے بھیجیں۔ ہم اسے ترتیب دیتے اور ڈیزائن سے پہلے اعداد جانچتے ہیں، پھر آپ کو قابلِ ترمیم PowerPoint فائل اور گاہکوں کے لیے PDF ملتی ہے۔", see: "دونوں نمونے دیکھیں", price: "آپ کو کیا ملتا ہے، اور قیمت", back: "AI خدمات", foot: "داشیو۔ اس صفحے کی دونوں کمپنیاں اور ان کے اعداد فرضی ہیں۔",
      honest: ["پروفائل میں کوئی ایسا عدد نہیں آتا جو آپ کے مواد میں نہ ہو، اور ہم آپ کی کمپنی کے بارے میں وہ نہیں لکھتے جو آپ نے نہیں کہا۔", "دو اعداد نہ ملیں تو ہم آپ سے پوچھتے ہیں، خود نہیں چنتے۔", "جو سرٹیفکیٹ ابھی نہیں ملا اسے ہم زیرِ کارروائی لکھتے ہیں، حاصل شدہ نہیں۔", "لائسنس یافتہ نمائشی تصاویر پر لکھا ہوتا ہے کہ وہ نمائشی ہیں، ہم انہیں آپ کا کام نہیں بتاتے۔", "ڈیزائن کا فونٹ PowerPoint فائل کے اندر شامل ہے۔ آپ کا آلہ اسے نہ دکھائے تو دوسرا فونٹ آتا ہے اور حروف مختلف لگتے ہیں۔ PDF ہر جگہ ایک جیسی رہتی ہے۔", "مواد اور پروفائل عربی میں ہوتے ہیں۔ دوسری زبان میں ابھی آرڈر نہیں کھلا۔", "ہم گاہک یا معاہدہ ملنے کا وعدہ نہیں کرتے۔", "کام میں ہم AI ٹولز استعمال کرتے ہیں۔ نمونے کی فائلیں ہم نے LibreOffice میں کھولیں، خود PowerPoint میں ابھی نہیں آزمائیں۔"],
      sample: "دو فرضی کمپنیوں کے دو نمونے", made: "مواد اور اعداد فرضی ہیں، اور ہر نمونہ مالک کے پیغام سے حوالگی تک پورے آرڈر کی طرح بنایا۔ سلائیڈز عربی میں ہیں۔ بڑا کرنے کے لیے کوئی سلائیڈ دبائیں۔", profiles: { laundry: "ہوٹلوں اور کمپنیوں کے لیے لانڈری", rental: "کمپنیوں کے لیے گاڑیاں کرائے پر" }, pick: "نمونہ چنیں", slide: "سلائیڈ",
      slides: { laundry: ["سرورق", "ہم کیا دھوتے ہیں", "کام کیسے ہوتا ہے", "گنتی اور معاوضہ", "قیمتیں", "اعداد کے ساتھ مثال", "معاہدے کی شرائط", "پلانٹ کی گنجائش", "ہم کون ہیں", "اگلا قدم"], rental: ["سرورق", "گاڑیاں", "کون کیا ادا کرتا ہے", "متبادل گاڑی", "قیمتیں", "اعداد کے ساتھ مثال", "معاہدے کی شرائط", "ہمارے ساتھ کون ہے", "اگلا قدم"] },
      asked: "ڈیزائن سے پہلے اس نمونے کے مواد میں کیا واضح نہیں تھا", found: "ہمیں ملا", reply: "جواب، اور کیا بدلا",
      checks: { laundry: ["انہوں نے سول ڈیفنس کے سرٹیفکیٹ کا ذکر کیا، مگر یہ نہیں بتایا کہ وہ فیکٹری اور ہر شاخ کے لیے کارآمد ہے یا نہیں۔", "ہم نے پوچھا، جواب ملا: فیکٹری کے لیے کارآمد ہے، اور الدلم کی شاخ کا زیرِ تجدید ہے۔ سلائیڈ 9 میں بالکل یہی لکھا ہے۔"], rental: ["لکھا تھا کہ سالانہ معاہدے میں «پہلا مہینہ پیشگی ضمانت» ہے۔ کیا یہ واپس ہوتا ہے، یا پہلے مہینے کا کرایہ ہے؟", "یہ ضمانت ہے، جو معاہدے کے آخر میں کوئی اعتراض نہ ہو تو واپس ہوتی ہے۔ شرائط کے جدول میں سلائیڈ 7 پر یہی لکھا ہے۔"] },
      pdf: "یہ پورا نمونہ کھولیں (PDF)", pptx: "وہی PowerPoint فائل ڈاؤن لوڈ کریں" },
  }) as FlatPageWords & { sample: string; made: string; profiles: Record<Profile, string>; pick: string; slide: string; slides: Record<Profile, string[]>; asked: string; found: string; reply: string; checks: Record<Profile, string[]>; pdf: string; pptx: string };
  const [profile, setProfile] = useState<Profile>("laundry");
  const [at, setAt] = useState(0);
  const file = (index: number) => `/store/samples/profiles/${profile}-${SLIDES[profile][index]}.webp`;
  return (
    <FlatPage of="COMPANY_PROFILES" words={t} picture={{ src: "/store/samples/profiles/laundry-01.webp", width: 960, height: 540 }}>
      <h2 className="sl-h2">{t.sample}</h2>
      <p className="sl-h2-line">{t.made}</p>
      <div className="fl-deck" data-sample="profiles" data-deck={profile}>
        <div className="dx-tabs fl-tabs" role="group" aria-label={t.pick}>{PROFILES.map(id => <button key={id} type="button" aria-pressed={id === profile} onClick={() => { setProfile(id); setAt(0); }}>{t.profiles[id]}</button>)}</div>
        <figure><img src={file(at)} alt={t.slides[profile][at]} width={960} height={540} decoding="async" /><figcaption aria-live="polite">{t.slide} {Number(SLIDES[profile][at])}: {t.slides[profile][at]}</figcaption></figure>
        <ol className="fl-strip" data-ten="">{SLIDES[profile].map((slide, index) => <li key={slide}><button type="button" aria-pressed={index === at} aria-label={`${t.slide} ${Number(slide)}: ${t.slides[profile][index]}`} onClick={() => setAt(index)}><img src={file(index)} alt="" width={960} height={540} loading="lazy" decoding="async" /></button></li>)}</ol>
        <div className="sl-ctas"><a href={`/store/samples/profiles/${profile}-profile-sample.pdf`} target="_blank" rel="noopener" className="sl-btn sl-btn-ghost" data-cta="open-sample">{t.pdf}</a><a href={`/store/samples/profiles/${profile}-profile-sample.pptx`} download className="sl-btn sl-btn-ghost" data-cta="open-pptx">{t.pptx}</a></div>
        <h3 className="fl-asked">{t.asked}</h3>
        <ol className="fl-lines" data-checks=""><li><dl><div data-old=""><dt>{t.found}</dt><dd>{t.checks[profile][0]}</dd></div><div data-new=""><dt>{t.reply}</dt><dd>{t.checks[profile][1]}</dd></div></dl></li></ol>
      </div>
    </FlatPage>
  );
}
