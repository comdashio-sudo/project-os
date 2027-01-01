import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { storeMoney } from "@/components/store/money";
import { flatById, flatsOf, SAMPLE_PATHS } from "@shared/storeServices";
import React from "react";
import { Link } from "wouter";
import { FlatPage, type FlatPageWords } from "./ServiceFlat";

// «مغناطيس» (the owner's own name for it, 2027-01-02: «خلينا ا مغناطيس»), «موظف تسويق لمتجرك» in our older posts: three packages for one month (owner, 2026-12-31: 299, 449 and 899), already in our posts with the word «موظف». The week is one made-up café's and the month one
// made-up abaya shop's (services-ai/marketing-employee/clients), both made from what such an owner would send; the phone photos were made for the sample, and the page says so.
const FROM = "/store/samples/staff";
const POST = { width: 540, height: 675 };
const WEEK = [1, 2, 3].map(at => `${FROM}/cafe-${at}.webp`), PEEK = WEEK.map(src => ({ src, ...POST }));
type Words = FlatPageWords & { way: readonly [string, string, string]; others: readonly [string, string]; week: string; made: string; posts: readonly (readonly [string, string])[]; growth: string; growthLine: string; rivals: readonly (readonly [string, string])[]; advice: string; messageTitle: string; message: string; whole: readonly [string, string, string]; other: string; otherLine: readonly [string, string]; films: string; plan: string };

export default function ServiceStaff() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "مغناطيس: موظف التسويق لمتجرك", name: "12 منشوراً بنصوصها وخطة نشر الشهر", way: ["اكتب لنا «مغناطيس» وأرسل صور متجرك", "شاهد منشورات أسبوعك ووافق عليها", "تصلك جاهزة للنشر في مواعيدها"], lead: "متجرك يحتاج مغناطيس. 3 منشورات كل أسبوع تجذب الناس إليك. خدمة شهرية نعدّها بأدوات ذكاء اصطناعي: ترسل صور منتجاتك من جوالك وأسعارها، ويصلك كل أسبوع ما تنشره ومتى ولماذا. وأنت تنشره بضغطة من حسابك.", see: "شاهد أسبوعاً كاملاً", price: "الباقات الثلاث وأسعارها", back: "خدمات الذكاء الاصطناعي", foot: "داشيو. المحلان وأسعارهما والمنافسون في هذه الصفحة مختلقون.",
      others: ["ومع متابعة 3 منافسين ورسالة عرض كل أسبوع:", "ومعها موقع من صفحة واحدة:"],
      honest: ["هذه خدمة شهرية نعدّها بأدوات ذكاء اصطناعي، وليست شخصاً يداوم في متجرك.", "لا ننشر بدلاً عنك، ولا نطلب كلمة سر حسابك.", "لا نكتب خصماً على سعر لم تبع به فعلاً، ولا رأي زبون لم يقله، ولا نغيّر شكل منتجك في الصورة.", "المنافسون: نقرأ الأسعار والعروض المنشورة للعموم في ثلاثة محلات تختارها أنت، ونكتب رابطها وتاريخ قراءتها. الأسبوع الأول للقراءة، والتغيّر يظهر من الثاني. وما لا نستطيع قراءته نكتب لك ذلك.", "رسالة العرض ترسلها أنت، لمن وافق أن تصله رسائلك.", "الموقع في باقة كامل: حتى 40 صنفاً و8 صور من صورك، على حساب استضافة تفتحه أنت باسمك. نبنيه في أول شهر، ونحدّثه مع كل شهر تدفعه.", "الفيديو إضافة على أي باقة: 4 فيديوهات قصيرة في الشهر بـ319 ريالاً شاملة الضريبة، لأول 3 عملاء، وتطلبها برسالة. ولا نعد بمبيعات ولا بمشاهدات."],
      week: "أسبوع كامل لمقهى مختلق", made: "من صنعنا، وليس شغل عميل. المقهى وأسعاره مختلقة، والصور التي بدأنا منها مولّدة للنموذج. وفي طلبك نعمل من صور منتجاتك.",
      posts: [["الأحد 12:30 ظهراً", "نعرّف الناس بالمشروب الجديد قبل عرض الثلاثاء."], ["الثلاثاء 3:00 عصراً", "قبل بداية العرض بساعة، لمن يخطط لعصريته."], ["الخميس 8:30 مساءً", "سؤال سهل ليلة الإجازة يجلب التعليقات."]],
      growth: "وفي باقتي نمو وكامل", growthLine: "ماذا تغيّر عند منافسيه هذا الأسبوع. المنافسون وأرقامهم مختلقون للنموذج.",
      rivals: [["المنافس الأول", "خفّض لاتيه الفستق من 23 إلى 19 ريالاً"], ["المنافس الثاني", "عرض جديد بعد 9 مساءً: الثاني بنصف سعره"], ["المنافس الثالث", "المنيو والعروض كما هي"]],
      advice: "نصيحتنا له: لا تخفّض سعرك. صار الأول أرخص منك بريالين في اللاتيه وحده، وعرضك العصر يبيع الكيكة معه.", messageTitle: "ورسالة العرض الجاهزة", message: "«مساء الخير، عصريتك اليوم عندنا: لاتيه فستق وكيكة فستق بـ39 ريال، بدل 45 لو طلبتهم منفصلين. من 4 إلى 7 العصر، إلى يوم الخميس.»",
      whole: ["شهر كامل لمحل عبايات مختلق", "12 منشوراً من أربع صور جوال ورسالة واحدة. ولكل منشور مقاس ثانٍ للقصة، ونصه وموعده.", "12 منشوراً لمحل عبايات مختلق"],
      other: "أيّها يناسبك؟", otherLine: ["تريد فيديوهات جاهزة؟", "تصوّر بنفسك وتريد الأفكار فقط؟"], films: "محتوى الشهر من", plan: "خطة الشهر" },
    en: { title: "Magnet: the AI marketing worker for your shop", name: "12 posts with their captions, and the month's posting plan", way: ["Write “Magnet” and send your photos", "See your week's posts and approve", "Get them ready to post, with times"], lead: "Your shop needs a magnet: 3 posts every week to draw people to you. A monthly service that we prepare with AI tools. You send phone photos of your products and their prices, and every week you receive what to post, when and why. You post it from your own account in one tap.", see: "See a complete week", price: "The three packages and their prices", back: "AI services", foot: "DASHIO. Both shops, their prices and the competitors on this page are made up.",
      others: ["With 3 competitors and a weekly offer message:", "With a website too:"],
      honest: ["This is a monthly service that we prepare with AI tools, not a person who works in your shop.", "We do not post for you, and we do not ask for your account's password.", "We write no discount on a price you never really sold at and no opinion a customer did not give, and we do not change how your product looks in the picture.", "Competitors: we read the prices and offers that three shops of your choice publish openly, and write the link and the day we read them. The first week is for reading, and changes show from the second. What we cannot read, we tell you.", "You send the offer message yourself, to people who agreed to hear from you.", "The website in the Full package: up to 40 items and 8 of your own photos, on a hosting account you open in your own name. We build it in the first month and update it with every month you pay for.", "Video is an add-on to any package: 4 short videos a month for 319 SAR with VAT, for the first 3 customers, ordered by message. We promise no sales and no views.", "The words in the posts are in Arabic."],
      week: "One made-up café's whole week", made: "Our own sample, not a customer's work. The café and its prices are made up, and the photos we began with were generated for it. In your order we work from photos of your own products. The posts are in Arabic.",
      posts: [["Sunday, 12:30 PM", "It introduces the new drink before Tuesday's offer."], ["Tuesday, 3:00 PM", "An hour before the offer begins, for anyone planning the afternoon."], ["Thursday, 8:30 PM", "An easy question on the evening before the weekend brings comments."]],
      growth: "And in the Growth and Full packages", growthLine: "What changed at its competitors this week. The competitors and their figures are made up for the sample.",
      rivals: [["The first competitor", "Lowered its pistachio latte from 23 to 19 SAR"], ["The second competitor", "A new offer after 9 PM: the second at half price"], ["The third competitor", "Menu and offers unchanged"]],
      advice: "Our advice to it: do not lower your price. The first is now two riyals cheaper on the latte alone, and your afternoon offer sells the cake with it.", messageTitle: "And the offer message, ready to send", message: "“Good evening. Your afternoon is with us today: a pistachio latte and a pistachio cake for 39 SAR, in place of 45 if you order them separately. From 4 to 7 PM, until Thursday.” (translated)",
      whole: ["One made-up abaya shop's whole month", "12 posts from four phone photos and one message. Each post also comes in a second size for stories, with its caption and its time.", "12 posts for a made-up abaya shop"],
      other: "Which one suits you?", otherLine: ["Would you like finished videos?", "Do you film yourself and only want the ideas?"], films: "A month of content from", plan: "The month's plan" },
    ur: { title: "مقناطیس: آپ کی دکان کا AI مارکیٹنگ ملازم", name: "متن کے ساتھ 12 پوسٹس اور مہینے کا پوسٹنگ پلان", way: ["ہمیں «مقناطیس» لکھیں اور دکان کی تصاویر بھیجیں", "ہفتے کی پوسٹس دیکھیں اور منظوری دیں", "وہ اپنے وقت کے ساتھ پوسٹ کے لیے تیار ملتی ہیں"], lead: "آپ کی دکان کو ایک مقناطیس چاہیے: ہر ہفتے 3 پوسٹس جو لوگوں کو آپ کی طرف کھینچیں۔ ماہانہ سروس جو ہم AI ٹولز سے تیار کرتے ہیں۔ آپ موبائل سے پروڈکٹس کی تصاویر اور قیمتیں بھیجتے ہیں، اور ہر ہفتے آپ کو ملتا ہے کہ کیا، کب اور کیوں پوسٹ کریں۔ آپ اپنے اکاؤنٹ سے ایک ٹیپ میں پوسٹ کرتے ہیں۔", see: "پورا ہفتہ دیکھیں", price: "تینوں پیکج اور قیمتیں", back: "AI خدمات", foot: "داشیو۔ اس صفحے کی دونوں دکانیں، قیمتیں اور حریف فرضی ہیں۔",
      others: ["ہر ہفتے 3 حریفوں پر نظر اور پیشکش کے پیغام کے ساتھ:", "اور ایک صفحے کی ویب سائٹ کے ساتھ:"],
      honest: ["یہ ماہانہ سروس ہے جو ہم AI ٹولز سے تیار کرتے ہیں، آپ کی دکان میں کام کرنے والا شخص نہیں۔", "ہم آپ کی جگہ پوسٹ نہیں کرتے، اور اکاؤنٹ کا پاس ورڈ نہیں مانگتے۔", "ہم اس قیمت پر رعایت نہیں لکھتے جس پر آپ نے واقعی نہیں بیچا، نہ وہ رائے جو گاہک نے نہیں دی، اور تصویر میں پروڈکٹ کی شکل نہیں بدلتے۔", "حریف: آپ کی چنی ہوئی تین دکانوں کی سب کے لیے شائع قیمتیں اور پیشکشیں پڑھتے ہیں، اور لنک اور پڑھنے کی تاریخ لکھتے ہیں۔ پہلا ہفتہ پڑھنے کا ہے، تبدیلی دوسرے سے نظر آتی ہے۔ جو نہ پڑھ سکیں، آپ کو بتا دیتے ہیں۔", "پیشکش کا پیغام آپ خود بھیجتے ہیں، انہیں جو آپ کے پیغام لینے پر راضی ہوں۔", "مکمل پیکج کی ویب سائٹ: 40 آئٹمز اور آپ کی 8 تصاویر تک، اس ہوسٹنگ اکاؤنٹ پر جو آپ اپنے نام سے کھولیں۔ پہلے مہینے میں بناتے ہیں، اور ہر ادا شدہ مہینے کے ساتھ اپ ڈیٹ کرتے ہیں۔", "ویڈیو ہر پیکج کے ساتھ الگ سے ہے: مہینے میں 4 مختصر ویڈیوز 319 ریال میں، ٹیکس سمیت، پہلے 3 گاہکوں کے لیے، پیغام سے منگوائیں۔ ہم فروخت یا ویوز کا وعدہ نہیں کرتے۔", "پوسٹس کے الفاظ عربی میں ہوتے ہیں۔"],
      week: "ایک فرضی کیفے کا پورا ہفتہ", made: "ہمارا اپنا نمونہ، کسی گاہک کا کام نہیں۔ کیفے اور قیمتیں فرضی ہیں، اور جن تصاویر سے شروع کیا وہ نمونے کے لیے بنائی گئیں۔ آپ کے آرڈر میں ہم آپ کی پروڈکٹس کی تصاویر سے کام کرتے ہیں۔ پوسٹس عربی میں ہیں۔",
      posts: [["اتوار، دوپہر 12:30", "منگل کی پیشکش سے پہلے نئے مشروب کا تعارف۔"], ["منگل، سہ پہر 3:00", "پیشکش شروع ہونے سے ایک گھنٹہ پہلے۔"], ["جمعرات، رات 8:30", "چھٹی سے پہلے کی شام آسان سوال تبصرے لاتا ہے۔"]],
      growth: "اور گروتھ اور مکمل پیکج میں", growthLine: "اس ہفتے حریفوں کے ہاں کیا بدلا۔ حریف اور ان کے اعداد نمونے کے لیے فرضی ہیں۔",
      rivals: [["پہلا حریف", "پستہ لاتے 23 سے 19 ریال کر دیا"], ["دوسرا حریف", "رات 9 بجے کے بعد نئی پیشکش: دوسرا آدھی قیمت پر"], ["تیسرا حریف", "مینو اور پیشکشیں ویسی ہی"]],
      advice: "ہمارا مشورہ: قیمت کم نہ کریں۔ پہلا صرف لاتے میں آپ سے دو ریال سستا ہے، اور آپ کی سہ پہر کی پیشکش ساتھ کیک بھی بیچتی ہے۔", messageTitle: "اور بھیجنے کے لیے تیار پیشکش کا پیغام", message: "”شام بخیر۔ آج کی سہ پہر ہمارے ساتھ: پستہ لاتے اور پستہ کیک 39 ریال میں، الگ الگ 45 کے۔ 4 سے 7 بجے تک، جمعرات تک۔“ (ترجمہ)",
      whole: ["ایک فرضی عبایا دکان کا پورا مہینہ", "موبائل کی چار تصاویر اور ایک پیغام سے 12 پوسٹس۔ ہر پوسٹ اسٹوری کے دوسرے سائز میں بھی، متن اور وقت کے ساتھ۔", "فرضی عبایا دکان کے لیے 12 پوسٹس"],
      other: "آپ کے لیے کون سا؟", otherLine: ["تیار ویڈیوز چاہییں؟", "خود فلماتے ہیں اور صرف خیالات چاہییں؟"], films: "مہینے کا مواد، قیمت", plan: "مہینے کا پلان" },
  }) as Words;
  const total = (id: string) => storeMoney(flatsOf("MARKETING_STAFF").find(flat => flat.id === id)?.totalHalalas ?? 0, language);
  const films = flatById("MONTHLY_VIDEOS_START"), plan = flatById("MONTH_PLAN_ONE"), stop = language === "ur" ? "۔" : ".";
  return (
    <FlatPage of="MARKETING_STAFF" first way={t.way} words={t} others={`${t.others[0]} ${total("MARKETING_GROWTH")}${stop} ${t.others[1]} ${total("MARKETING_FULL")}${stop}`} picture={{ src: WEEK[1], ...POST }} peek={PEEK}>
      <h2 className="sl-h2">{t.week}</h2>
      <p className="sl-h2-line">{t.made}</p>
      <div className="fl-pictures fl-stills fl-week" data-sample="week">{t.posts.map(([when, why], at) => <figure key={when}><img src={WEEK[at]} alt={when} {...POST} loading="lazy" decoding="async" /><figcaption><b>{when}</b><br />{why}</figcaption></figure>)}</div>
      <h2 className="sl-h2 fl-honest-title">{t.growth}</h2>
      <p className="sl-h2-line">{t.growthLine}</p>
      <dl className="fl-uses" data-rivals="" style={{ marginBottom: 18 }}>{t.rivals.map(([who, what]) => <div key={who}><dt>{who}</dt><dd>{what}</dd></div>)}</dl>
      <p>{t.advice}</p>
      <div className="fl-ad-sent fl-plan-sent" data-message="" style={{ marginBottom: 52 }}><h3>{t.messageTitle}</h3><blockquote>{t.message}</blockquote></div>
      <h2 className="sl-h2 fl-honest-title">{t.whole[0]}</h2>
      <p className="sl-h2-line">{t.whole[1]}</p>
      <a className="fl-menu fl-whole" href={`${FROM}/abaya-month.webp`} target="_blank" rel="noopener" data-whole-month=""><img src={`${FROM}/abaya-month.webp`} alt={t.whole[2]} width={1080} height={1775} loading="lazy" decoding="async" /></a>
      {films && plan && SAMPLE_PATHS.MONTHLY_CONTENT && SAMPLE_PATHS.MONTH_PLAN ? <>
        <h2 className="sl-h2 fl-honest-title">{t.other}</h2>
        <p className="sl-h2-line" data-other="">{t.otherLine[0]} <Link href={SAMPLE_PATHS.MONTHLY_CONTENT} data-cta="month-content">{t.films} {storeMoney(films.totalHalalas, language)}</Link>{stop}<br />{t.otherLine[1]} <Link href={SAMPLE_PATHS.MONTH_PLAN} data-cta="month-plan">{t.plan} {storeMoney(plan.totalHalalas, language)}</Link>{stop}</p>
      </> : null}
    </FlatPage>
  );
}
