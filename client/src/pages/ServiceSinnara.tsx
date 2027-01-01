import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React from "react";
import { FlatPage, type FlatPageWords } from "./ServiceFlat";

// صنّارة (owner, 2027-01-02: both agents on the site, with an easy way of working): every day the freelance requests that fit one person, each with its price and its offer.
// The text is dashio/sayyad/service/4-PAGE.md. CLOSED by shared/flatOpen.ts: its blind test is not won and its price has no yes. The sample is one real day's mail to a made-up
// subscriber (page-example/mail.txt): the requests were open on Mostaql that evening, in our own words, with no link and nothing that points to a client.
type Offer = { title: string; ask: string; why: string; careful: string; offer: readonly string[] };
type Words = FlatPageWords & { way: readonly [string, string, string]; day: string; made: string; offerTitle: string; checked: string; small: readonly [string, string]; first: Offer; moreTitle: string; also: readonly (readonly [string, string])[]; leftTitle: string; left: readonly (readonly [string, string])[]; tip: readonly [string, string]; fields: readonly [string, string] };

export default function ServiceSinnara() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "صنّارة: الطلبات المناسبة لتخصصك، مع السعر والعرض", name: "شهر كامل، ومعه أسبوع إضافي مجاناً", lead: "حسابك المجاني في مستقل يعطيك 10 عروض في الشهر فقط. صنّارة تقول لك أين تضعها.", see: "شاهد رسالة يوم كامل", price: "ما يصلك وسعره", back: "خدمات الذكاء الاصطناعي", foot: "صنّارة خدمة من داشيو، وليست تابعة لمستقل ولا لأي موقع آخر مذكور هنا.",
      way: ["اختر تخصصك ووقتك", "تصلك الطلبات مع السعر ونص العرض", "انسخ وأرسل"],
      honest: ["لا نعدك بالفوز. ندلّك على الطلب ونكتب العرض، والعميل يختار.", "لا نرسل العرض عنك، ولا ندخل حسابك، ولا نطلب كلمة سره.", "في يوم لا طلب فيه يستحق، نقول لك ذلك ولا نملأ الرسالة بطلبات ضعيفة.", "لا نحضر روابط من Freelancer وUpwork وخمسات وContra وPeoplePerHour، لأن شروطها لا تسمح لنا بذلك اليوم. أنت تفتحها وترسل لنا ما يعجبك.", "لا ننفذ العمل مكانك على مستقل وخمسات، فهما يوقفان من يسلّم عملاً مولّداً آلياً.", "وإن طلب منا موقع أن نتوقف عن قراءة طلباته، نعيد لك ثمن الأيام الباقية.", "نعدّ الرسائل بأدوات ذكاء اصطناعي، والدرجة من 10 تقديرنا لما يستحقه الطلب من عروضك، وليست نسبة فوز."],
      day: "رسالة يوم كامل", made: "المشتركة وأعمالها مختلقة، والطلبات حقيقية، كانت مفتوحة على مستقل مساء 1 يناير 2027. حذفنا منها الروابط وكل ما يدل على أصحابها.", offerTitle: "نص العرض، تنسخه وترسله بنفسك", checked: "فحصنا أنه مفتوح الساعة 11:55 مساءً", small: ["شعار لشركة تطوير عقاري: 8 من 10", "اطلب 50 دولاراً في يومين، ونص عرضك جاهز"],
      first: { title: "1. شعار لشركة تطوير عقاري", ask: "درجة الطلب 8 من 10. اطلبي 50 دولاراً، والمدة يومان.", why: "لماذا: عمره ساعة واحدة، والعميل وظّف من قبل، ولم يبدأ الحديث مع أحد بعد. وعندك عمل قريب: شعار ولوحة المقهى.", careful: "انتبهي: أرفق صورة لا تظهر إلا بعد الدخول إلى حسابك. افتحيها قبل الإرسال. وارسمي الشعار بنفسك، فمستقل يوقف من يسلّم شعارات مولّدة آلياً.",
        offer: ["أول فكرة تخطر لأي شركة عقارية هي مبنى أو سقف، فيشبه الشعار عشرات غيره. لذلك أبدأ من الاسم نفسه: رمز واحد بسيط يُعرف باللغتين، ويبقى واضحاً بلون واحد على لوحة مبنى أو في صورة حساب صغيرة.", "ترى أولاً فكرتين مرسومتين بالأبيض والأسود، تختار واحدة فأكملها. تستلم خلال يومين بسعر 50 دولاراً الرمز مع الاسم بالعربية والإنجليزية، بملفات AI وSVG وPNG شفاف، وجولة تعديل واحدة. ولا يشمل السعر دليل الهوية.", "أقرب عمل لي شعار مقهى في الرياض مع لوحة واجهته، وصورته في المرفقات.", "أين سيظهر الرمز أولاً: على لوحة المبنى أم على حسابات التواصل؟"] },
      moreTitle: "وفي الرسالة نفسها", also: [["بنرات وصور لمتجر إلكتروني: 7 من 10", "50 دولاراً ويومان، ومعه نص عرضه. العميل لم يحدد عدد البنرات، فالعرض الذي يحدده يريحه."], ["صور منتجات لمتجر على سلة: 6 من 10", "عينة بـ50 دولاراً، ثم كمية كبيرة. احسبيها قبل أن تعدي: 5 دقائق للتصميم تعني 25 يوماً من العمل."]],
      leftTitle: "ما تركناه لها اليوم", left: [["أوراق عمل للصف الأول", "100 عرض قبلها، ويوم واحد للتسليم."], ["29 رسماً بالحبر لرواية", "رسم يدوي ليس في أعمالها."], ["محتوى شهر مع موشن جرافيك", "نصفه تحريك، وأعمالها ثابتة."]],
      tip: ["نصيحة اليوم", "ضعي عرض اليوم على شعار الشركة العقارية قبل أن يكثر المتقدمون، وعرض الغد على البنرات إن بقي الطلب مفتوحاً."],
      fields: ["التخصصات التي نغطيها الآن", "تصميم جرافيك، ومونتاج وموشن جرافيك، ومواقع ومتاجر وتطبيقات. تخصصك غير موجود؟ اكتب لنا، ونجيبك بصدق قبل أن تدفع."] },
    en: { title: "Sinnara: the requests that fit your work, with the price and the offer", name: "One full month, with one extra week free", lead: "A free account on Mostaql, the Arabic freelance site, gives you only 10 offers a month. Sinnara shows you where to spend them.", see: "See a full day's mail", price: "What you receive, and its price", back: "AI services", foot: "Sinnara is a DASHIO service and is not part of Mostaql or any other site named here.",
      way: ["Choose your speciality and your hour", "Requests reach you with the price and the offer's text", "Copy and send"],
      honest: ["We do not promise that you will win. We show you the request and write the offer; the client chooses.", "We do not send offers for you, enter your account or ask for its password.", "On a day when nothing deserves an offer, we say so and do not fill the mail with weak requests.", "We do not bring links from Freelancer, Upwork, Khamsat, Contra or PeoplePerHour, because their terms do not let us today. You open them and send us what you like.", "We do not do the work for you on Mostaql and Khamsat: both stop anyone who delivers machine-made work.", "If a site asks us to stop reading its requests, we give back the price of the days left.", "We prepare the mails with AI tools. The score out of 10 is our estimate of what a request deserves from your offers, not a chance of winning."],
      day: "One full day's mail", made: "The subscriber and her work are made up. The requests are real and were open on Mostaql on the evening of 1 January 2027; we took out the links and all that points to their owners. Translated from Arabic.", offerTitle: "The offer's text, to copy and send yourself", checked: "We checked that it was open at 11:55 PM", small: ["Logo for a property developer: 8 out of 10", "Ask for $50 in two days; your offer is written"],
      first: { title: "1. Logo for a property developer", ask: "Score 8 out of 10. Ask for $50, in two days.", why: "Why: it is one hour old, the client has hired before, and is not talking to anyone yet. And you have work close to it: the café's logo and sign.", careful: "Watch out: a picture is attached that shows only after you sign in. Open it before you send. And draw the logo yourself, because Mostaql stops anyone who delivers machine-made logos.",
        offer: ["The first idea for any property company is a building or a roof, so its logo looks like dozens of others. I start from the name itself: one simple mark that is known in both languages and stays clear in one colour, on a building's sign or in a small profile picture.", "First you see two ideas drawn in black and white; you choose one and I finish it. In two days, for $50, you receive the mark with the name in Arabic and English, as AI, SVG and transparent PNG files, with one revision round. A brand guide is not in this price.", "My closest work is a café's logo in Riyadh with its shop sign; its picture is attached.", "Where will the mark appear first: on the building's sign or on social media?"] },
      moreTitle: "In the same mail", also: [["Banners and pictures for an online shop: 7 out of 10", "$50 and two days, with its offer written. The client did not say how many banners, so an offer that says it helps."], ["Product pictures for a shop on Salla: 6 out of 10", "A sample for $50, then a large quantity. Work it out before you promise: 5 minutes a design means 25 days of work."]],
      leftTitle: "What we left out for her that day", left: [["Worksheets for first grade", "100 offers before hers, and one day to deliver."], ["29 ink drawings for a novel", "Hand drawing is not among her work."], ["A month of content with motion graphics", "Half of it is animation, and her work is still pictures."]],
      tip: ["The day's tip", "Spend today's offer on the property company's logo before more people apply, and tomorrow's on the banners if they are still open."],
      fields: ["Specialities we cover now", "Graphic design, video editing and motion graphics, and websites, stores and apps. Yours is not here? Write to us, and we answer honestly before you pay."] },
    ur: { title: "صنّارہ: آپ کے شعبے کے مناسب کام، قیمت اور پیشکش کے ساتھ", name: "پورا مہینہ، اور ایک اضافی ہفتہ مفت", lead: "عربی فری لانس سائٹ Mostaql کا مفت اکاؤنٹ مہینے میں صرف 10 پیشکشیں دیتا ہے۔ صنّارہ بتاتی ہے کہ انہیں کہاں لگائیں۔", see: "پورے دن کی ای میل دیکھیں", price: "کیا ملے گا اور قیمت", back: "AI خدمات", foot: "صنّارہ داشیو کی سروس ہے، اور Mostaql یا یہاں مذکور کسی اور سائٹ کا حصہ نہیں۔",
      way: ["اپنا شعبہ اور وقت چنیں", "کام قیمت اور پیشکش کے متن کے ساتھ آپ تک", "کاپی کریں اور بھیجیں"],
      honest: ["ہم کام ملنے کا وعدہ نہیں کرتے۔ ہم کام دکھاتے اور پیشکش لکھتے ہیں، انتخاب کلائنٹ کا ہے۔", "ہم آپ کی جگہ پیشکش نہیں بھیجتے، اکاؤنٹ میں داخل نہیں ہوتے، اور پاس ورڈ نہیں مانگتے۔", "جس دن کوئی کام پیشکش کے لائق نہ ہو، ہم یہی بتاتے ہیں اور ای میل کو کمزور کاموں سے نہیں بھرتے۔", "ہم Freelancer، Upwork، Khamsat، Contra اور PeoplePerHour کے لنکس نہیں لاتے، کیونکہ ان کی شرائط آج اس کی اجازت نہیں دیتیں۔ آپ خود کھولیں اور جو پسند آئے ہمیں بھیجیں۔", "Mostaql اور Khamsat پر ہم آپ کی جگہ کام نہیں کرتے: دونوں مشین سے بنا کام دینے والے کو روک دیتی ہیں۔", "اگر کوئی سائٹ ہمیں اپنے کام پڑھنے سے روکے تو باقی دنوں کی رقم واپس کرتے ہیں۔", "ای میلز ہم AI ٹولز سے تیار کرتے ہیں۔ 10 میں سے درجہ ہمارا اندازہ ہے کہ کام آپ کی پیشکش کے کتنا لائق ہے، کامیابی کا امکان نہیں۔"],
      day: "پورے دن کی ای میل", made: "سبسکرائبر اور اس کا کام فرضی ہے۔ کام حقیقی ہیں اور 1 جنوری 2027 کی شام Mostaql پر کھلے تھے؛ ہم نے لنکس اور مالکان کی ہر نشانی نکال دی۔ عربی سے ترجمہ۔", offerTitle: "پیشکش کا متن، خود کاپی کر کے بھیجیں", checked: "ہم نے رات 11:55 پر دیکھا کہ کھلا ہے", small: ["رئیل اسٹیٹ کمپنی کا لوگو: 10 میں سے 8", "دو دن میں 50 ڈالر مانگیں، پیشکش تیار ہے"],
      first: { title: "1. رئیل اسٹیٹ کمپنی کا لوگو", ask: "درجہ 10 میں سے 8۔ 50 ڈالر مانگیں، مدت دو دن۔", why: "کیوں: ایک گھنٹہ پرانا ہے، کلائنٹ پہلے بھی کام دے چکا ہے، اور ابھی کسی سے بات شروع نہیں کی۔ اور آپ کے پاس قریب کا کام ہے: کیفے کا لوگو اور بورڈ۔", careful: "خیال رکھیں: ایک تصویر منسلک ہے جو سائن اِن کے بعد ہی نظر آتی ہے، بھیجنے سے پہلے کھولیں۔ اور لوگو خود بنائیں، کیونکہ Mostaql مشین سے بنے لوگو دینے والے کو روک دیتی ہے۔",
        offer: ["کسی بھی رئیل اسٹیٹ کمپنی کے لیے پہلا خیال عمارت یا چھت ہوتا ہے، اس لیے لوگو درجنوں جیسا لگتا ہے۔ میں نام سے شروع کرتی ہوں: ایک سادہ نشان جو دونوں زبانوں میں پہچانا جائے اور ایک رنگ میں بھی صاف رہے۔", "پہلے آپ دو سیاہ سفید خاکے دیکھتے ہیں، ایک چنتے ہیں اور میں مکمل کرتی ہوں۔ دو دن میں 50 ڈالر پر نشان اور نام عربی اور انگریزی میں، AI، SVG اور شفاف PNG فائلوں میں، ایک بار ترمیم کے ساتھ۔ برانڈ گائیڈ اس میں شامل نہیں۔", "میرا قریب ترین کام ریاض کے ایک کیفے کا لوگو اور بورڈ ہے، تصویر منسلک ہے۔", "نشان پہلے کہاں آئے گا: عمارت کے بورڈ پر یا سوشل اکاؤنٹس پر؟"] },
      moreTitle: "اسی ای میل میں", also: [["آن لائن اسٹور کے بینر اور تصاویر: 10 میں سے 7", "50 ڈالر اور دو دن، پیشکش کے ساتھ۔ کلائنٹ نے بینرز کی تعداد نہیں بتائی، اس لیے تعداد بتانے والی پیشکش مدد دیتی ہے۔"], ["سلّہ اسٹور کے لیے پروڈکٹ تصاویر: 10 میں سے 6", "50 ڈالر میں نمونہ، پھر بڑی تعداد۔ وعدے سے پہلے حساب کریں: فی ڈیزائن 5 منٹ کا مطلب 25 دن کا کام۔"]],
      leftTitle: "اس دن ہم نے کیا چھوڑا", left: [["پہلی جماعت کی ورک شیٹس", "پہلے سے 100 پیشکشیں، اور حوالگی کے لیے ایک دن۔"], ["ناول کے لیے 29 خاکے", "ہاتھ کی ڈرائنگ اس کے کام میں نہیں۔"], ["موشن گرافکس کے ساتھ مہینے کا مواد", "آدھا اینیمیشن ہے، اور اس کا کام ساکن ہے۔"]],
      tip: ["آج کا مشورہ", "آج کی پیشکش رئیل اسٹیٹ کے لوگو پر لگائیں اس سے پہلے کہ امیدوار بڑھیں، اور کل کی بینرز پر اگر کام کھلا ہو۔"],
      fields: ["جن شعبوں میں ہم ابھی ہیں", "گرافک ڈیزائن، ویڈیو ایڈیٹنگ اور موشن گرافکس، اور ویب سائٹس، اسٹور اور ایپس۔ آپ کا شعبہ نہیں؟ ہمیں لکھیں، ادائیگی سے پہلے سچ بتائیں گے۔"] },
  }) as Words;
  const list = (rows: readonly (readonly [string, string])[]) => <dl className="fl-uses">{rows.map(([what, line]) => <div key={what}><dt>{what}</dt><dd>{line}</dd></div>)}</dl>;
  const request = <div className="fl-chat">
    <div data-who="customer"><p><b>{t.first.title}</b></p><p>{t.first.ask}</p><p>{t.first.why}</p><p>{t.first.careful}</p></div>
    <div data-who="agent"><small>{t.offerTitle}</small>{t.first.offer.map(line => <p key={line} className="fl-message">{line}</p>)}</div>
    <div data-who="owner"><p>{t.checked}</p></div>
  </div>;
  return (
    <FlatPage of="SINNARA" words={t} way={t.way} talk={[
      <span key="small" className="fl-chat"><span data-who="customer">{t.small[0]}</span><span data-who="agent"><b>{t.small[1]}</b></span></span>,
      <React.Fragment key="large">{request}</React.Fragment>,
    ]}>
      <h2 className="sl-h2">{t.day}</h2>
      <p className="sl-h2-line">{t.made}</p>
      <div data-sample="day" style={{ maxWidth: 760, margin: "20px 0 44px" }}>{request}</div>
      <h2 className="sl-h2">{t.moreTitle}</h2>
      {list(t.also)}
      <p className="fl-message"><b>{t.tip[0]}</b><br />{t.tip[1]}</p>
      <h2 className="sl-h2 fl-honest-title" style={{ marginTop: 44 }}>{t.leftTitle}</h2>
      {list(t.left)}
      <h2 className="sl-h2 fl-honest-title">{t.fields[0]}</h2>
      <p className="sl-h2-line" data-fields="">{t.fields[1]}</p>
    </FlatPage>
  );
}
