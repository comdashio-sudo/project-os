import { TextInput } from "@/components/ds";
import { useDropFirstPaint } from "@/components/store/firstPaint";
import { useFreeSample } from "@/components/store/FreeSample";
import { LeadForm } from "@/components/store/LeadForm";
import { StoreTitle } from "@/components/store/LiveStage";
import { usePageSeo } from "@/components/store/pageSeo";
import { storeMoney } from "@/components/store/money";
import { PoliciesLink } from "@/components/store/PoliciesLink";
import { ServiceOrderForm } from "@/components/store/ServiceOrderForm";
import { serviceWords } from "@/components/store/serviceWords";
import { FlatBox } from "@/components/store/ServicePriceTop";
import { CheckBadge, SpeedFigures, StateBadge, useServiceRows } from "@/components/store/ServicesSection";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { ASSISTANT_PATH, FIRST, INSTEAD, NEEDS, NEW_TALK, aim, describe, freeSampleFits, nextQuestion, noteOf, numberFor, outcome, pick, understand, type AnswerId, type Measure, type NeedId, type Talk, type Target } from "@shared/salesAssistant";
import { ASSISTANT_OPEN } from "@shared/assistantSwitch";
import { FREE_SAMPLE, FREE_SAMPLE_TERMS, isFreeSample } from "@shared/freeSample";
import { salesLine, type SalesLine } from "@shared/salesCatalog";
import { flatsNow, SERVICE_SPEEDS, serviceById, type ServiceSpeed } from "@shared/storeServices";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import Services, { Frame } from "./Services";
import "@/components/store/assistant.css";

// Owner's order 2026-12-26 («DASHIO AI Sales Agent», then «مسؤول عن تحويل الاستفسارات إلى طلبات مدفوعة، وليس مجرد الرد عليها»): the store's sales assistant.
// The visitor taps an answer, or writes in their own words and picks the nearest from what they could mean: a word list never decides for them (17 of 54 fresh
// messages went wrong when it did, release test 2026-12-27). Common questions are answered on a tap. Two or three questions later they have the one service that
// fits, with its approved price, days and
// sample, and its order form already filled in. A request we have no service for goes to us as one clear message. It says at the top that it is automatic and
// not a language model, keeps nothing and sends nothing until the visitor sends the order (shared/salesAssistant.ts holds the rules).

function useWords() {
  const { language } = useLanguage();
  return pickLanguage(language, {
    ar: {
      title: "قل لنا ماذا تحتاج", lead: "نريك الخدمة المناسبة وسعرها ونموذجها، ثم تطلبها إن أردت.", badge: "مساعد آلي", about: "يجيب من خدماتنا وأسعارنا المكتوبة، وليس شخصاً. لا يصلنا ما تكتبه حتى ترسل طلبك. لا تدفع شيئاً هنا، ولا نعطي رقم حساب في هذه الصفحة.",
      box: "اكتب ما تحتاجه", hint: "مثلاً: فيديو لمحلي، أو سيرة ذاتية", send: "أرسل", log: "المحادثة", again: "ابدأ من جديد", you: "أنت", me: "المساعد الآلي",
      mean: "اختر الأقرب لما كتبته", none: "لا، شيء آخر", lost: "اختر الأقرب، أو أرسل لنا ما كتبته كما هو.", asWritten: "أرسلوا لي رداً على ما كتبته", faq: "أسئلة شائعة",
      asks: { time: "كم تأخذون من الوقت؟", pay: "كيف أدفع؟", refund: "متى يعود مبلغي؟", revisions: "هل التعديل مشمول؟", files: "كيف أرسل ملفاتي؟", samples: "أريد أن أرى نموذجاً", privacy: "من يرى ملفاتي؟", discount: "هل يوجد خصم؟", price: "كيف أعرف السعر؟", free: "العينة المجانية", human: "أريد رداً من شخص", order: "أين طلبي؟", bot: "من يجيبني هنا؟" },
      yours: "هذه تناسبك", from: "ما تستلمه", needs: "ما نحتاجه منك", outside: "خارج السعر:", clock: "المدة من وصول الدفع وملفاتك كاملة.", sample: "شاهد نموذجاً", page: "كل التفاصيل", order: "اطلبها الآن", under: (name: string) => `تطلبها باسم «${name}».`, free: "اطلب العينة المجانية",
      quote: "بعرض سعر مكتوب، نرسله قبل أن تدفع شيئاً.", soon: "هذه الخدمة لم نفتح بيعها بعد.", waits: "ماذا تنتظر:", tell: "أخبرني حين تُفتح",
      tryIt: "أداة تعمل بها بنفسك. تجربتها مجانية اليوم على بياناتك، وبيعها لم يُفتح بعد.", example: "أداة نفحص دقتها، فتعمل اليوم على مثال جاهز فقط، ولا تُباع بعد.", openTool: "افتح الأداة", seeExample: "شاهد المثال", instead: "ومتاح لك اليوم بدلاً منها:", weDo: "أو نبنيها لك نحن:",
      beyond: (why: string) => `سعرنا المكتوب لا يغطي طلبك (${why}). نكتب لك سعره قبل أن تلتزم بشيء.`, near: (name: string, price: string) => `للمقارنة: «${name}» بـ${price} شامل الضريبة.`, beyondNote: (why: string) => `خارج حدود السعر المكتوب (${why}): يريد عرض سعر`, cannot: "لا نقدم هذا.",
      why: { pages: "عدد الصفحات", rows: "عدد الصفوف", columns: "عدد الأعمدة", layouts: "أكثر من شكل للأوراق", handwritten: "فيها خط يد", recurring: "عمل يتكرر", activities: "عدد الأنشطة", loaded: "الموارد والتكلفة", extension: "مطالبة بتمديد المدة", views: "عدد صفحات اللوحة", files: "أكثر من ملف", systems: "الربط بنظام", forms: "عدد الاستمارات", jobs: "أكثر من عمل", stamped: "ترجمة معتمدة بختم", pictures: "صور أو أوراق ممسوحة" } as Record<Measure, string>, wants: (name: string) => `الخدمة: ${name}`,
      custom: "نقرأ طلبك ونرد عليك خلال يوم عمل واحد: هل ننجزه، وبكم، ومتى.", company: "منصة لإدارة مشاريع شركتك", companyLine: "لدينا منصتان للشركات: داشيو وتسليم. سعرهما بعرض مكتوب حسب حجم فريقك ومشاريعك.", companyGo: "اطلب عرضاً لشركتك", foot: "داشيو. كل النماذج ببيانات مختلقة.", comma: "، ",
      say: {
        hello: "أهلاً بك. ماذا تريد أن ننجز لك؟", thanks: "على الرحب. إن احتجت شيئاً آخر فاكتبه هنا.",
        price: "لكل خدمة سعر مكتوب شامل الضريبة، تراه قبل أن تطلب. قل لي ماذا تحتاج لأريك سعره.",
        pay: "لا تدفع شيئاً الآن. الخدمة الصغيرة نطاقها وسعرها مكتوبان قبل أن ترسل طلبها، والأكبر نكتب لك نطاقها وتوافق عليه. ثم نؤكد طلبك ونرسل بيانات التحويل البنكي. لا نعطي رقم حساب في هذه المحادثة.",
        refund: "يعود المبلغ كاملاً قبل بدء التنفيذ، ولا استرداد بعده إلا إن كان الخلل منا.", time: "من يوم عمل واحد إلى عشرة حسب الخدمة والسرعة، تُحسب من وصول الدفع وملفاتك كاملة.",
        privacy: "نأخذ ما يلزم لتنفيذ طلبك فقط، ولا نبيع بياناتك. وتكفينا عينة بلا أسماء حساسة لنبدأ.", free: "لا تدفع شيئاً حتى توافق على سعر مكتوب، وتجربة أدواتنا المفتوحة مجانية. قل لي ماذا تحتاج.", discount: "الأسعار المكتوبة هي المعتمدة، ولا أستطيع تغييرها ولا الوعد بخصم.",
        human: "اترك اسمك وبريدك هنا، ونرد عليك خلال يوم عمل واحد.", bot: "أنا مساعد آلي، ولست شخصاً. أختار لك من خدماتنا المكتوبة، وطلبك نقرؤه نحن.",
        samples: "لكل خدمة نموذج ببيانات مختلقة. قل لي ماذا تحتاج لأفتح لك نموذجه.", revisions: "جولة أو جولتان بحسب الخدمة، والعدد مكتوب في صفحتها. وخطؤنا نصلحه ولا يُحسب منها.", files: "لا ترفع شيئاً الآن. ترسل ملفاتك رداً على رسالتنا بعد أن نتفق على النطاق.",
        order: "لا أرى الطلبات من هنا. اترك بريدك واكتب متى أرسلت طلبك، ونرد عليك خلال يوم عمل واحد.",
      } as Record<AnswerId, string>,
    },
    en: {
      title: "Tell us what you need", lead: "We show you the service that fits, its price and a sample. Then you order it if you like.", badge: "Automatic assistant", about: "It answers from our written services and prices, and is not a person. Nothing you write reaches us until you send your order. Pay nothing here; we never give an account number on this page.",
      box: "Write what you need", hint: "For example: a video for my shop, or a CV", send: "Send", log: "Conversation", again: "Start again", you: "You", me: "Automatic assistant",
      mean: "Pick the nearest to what you wrote", none: "No, something else", lost: "Pick the nearest, or send us what you wrote as it is.", asWritten: "Answer me on what I wrote", faq: "Common questions",
      asks: { time: "How long does it take?", pay: "How do I pay?", refund: "When do I get my money back?", revisions: "Are changes included?", files: "How do I send my files?", samples: "I want to see a sample", privacy: "Who sees my files?", discount: "Is there a discount?", price: "How do I know the price?", free: "The free sample", human: "I want a person to answer", order: "Where is my order?", bot: "Who answers me here?" },
      yours: "This one fits", from: "What you receive", needs: "What we need from you", outside: "Not in the price:", clock: "Counted from when your payment and all your files have arrived.", sample: "See a sample", page: "Every detail", order: "Order it now", under: (name: string) => `You order it under the name “${name}”.`, free: "Ask for the free sample",
      quote: "On a written quote, sent before you pay anything.", soon: "This service is not open for sale yet.", waits: "What it waits for:", tell: "Tell me when it opens",
      tryIt: "A tool you use yourself. It is free to try today on your own data, and not on sale yet.", example: "A tool whose accuracy we are still checking, so today it runs on a ready example only and is not on sale.", openTool: "Open the tool", seeExample: "See the example", instead: "Open to you today instead:", weDo: "Or we build it for you:",
      beyond: (why: string) => `Our written price does not cover your request (${why}). We write you its price before you commit to anything.`, near: (name: string, price: string) => `For comparison: “${name}” is ${price} with VAT.`, beyondNote: (why: string) => `Outside the written price (${why}): wants a quote`, cannot: "We do not offer this.",
      why: { pages: "number of pages", rows: "number of rows", columns: "number of columns", layouts: "several layouts", handwritten: "handwriting", recurring: "repeated work", activities: "number of activities", loaded: "resources and cost", extension: "a claim for more time", views: "number of dashboard pages", files: "several files", systems: "a link to a system", forms: "number of forms", jobs: "more than one job", stamped: "a certified, stamped translation", pictures: "pictures or scanned papers" } as Record<Measure, string>, wants: (name: string) => `Service: ${name}`,
      custom: "We read your request and answer within one business day: whether we can do it, for how much and by when.", company: "A platform to run your company's projects", companyLine: "We have two platforms for companies, DASHIO and TASLEEM, on a written quote by the size of your team and projects.", companyGo: "Ask for a quote for your company", foot: "DASHIO. Every sample is made-up data.", comma: ", ",
      say: {
        hello: "Welcome. What do you want done?", thanks: "You are welcome. If you need anything else, write it here.",
        price: "Every service has a written price with VAT, which you see before you order. Tell me what you need and I show you its price.",
        pay: "You pay nothing now. A small service shows its scope and price before you send the order; for a larger one we write you the scope and you agree to it. Then we confirm your order and send the bank transfer details. We never give an account number in this chat.",
        refund: "The full amount comes back before the work starts, and none after it unless the fault is ours.", time: "One to ten working days, by service and speed, counted from when your payment and all your files have arrived.",
        privacy: "We take only what your order needs, and we do not sell your data. A sample without sensitive names is enough to start.", free: "You pay nothing until you agree to a written price, and our open tools are free to try. Tell me what you need.", discount: "The written prices are the approved ones. I cannot change them or promise a discount.",
        human: "Leave your name and e-mail here, and we answer within one business day.", bot: "I am an automatic assistant, not a person. I pick from our written services, and we read your order ourselves.",
        samples: "Every service has a sample on made-up data. Tell me what you need and I open its sample.", revisions: "One or two rounds, by service, and its page says how many. Our own mistakes are corrected and never counted.", files: "Nothing to upload now. You send your files as a reply to our e-mail once we agree on the scope.",
        order: "I cannot see orders from here. Leave your e-mail and write when you sent your order, and we answer within one business day.",
      } as Record<AnswerId, string>,
    },
    ur: {
      title: "بتائیں آپ کو کیا چاہیے", lead: "ہم مناسب سروس، اس کی قیمت اور نمونہ دکھاتے ہیں، پھر چاہیں تو منگوا لیں۔", badge: "خودکار معاون", about: "یہ ہماری لکھی ہوئی خدمات اور قیمتوں سے جواب دیتا ہے، کوئی شخص نہیں۔ آرڈر بھیجنے تک آپ کی لکھی بات ہم تک نہیں پہنچتی۔ یہاں کچھ ادا نہ کریں، ہم اس صفحے پر اکاؤنٹ نمبر نہیں دیتے۔",
      box: "لکھیں آپ کو کیا چاہیے", hint: "مثلاً: میری دکان کی ویڈیو، یا سی وی", send: "بھیجیں", log: "گفتگو", again: "دوبارہ شروع کریں", you: "آپ", me: "خودکار معاون",
      mean: "جو آپ نے لکھا، اس کے قریب ترین چنیں", none: "نہیں، کچھ اور", lost: "قریب ترین چنیں، یا جو لکھا ہے ویسے ہی ہمیں بھیج دیں۔", asWritten: "میری لکھی بات کا جواب بھیجیں", faq: "عام سوالات",
      asks: { time: "کتنا وقت لگتا ہے؟", pay: "ادائیگی کیسے کروں؟", refund: "میری رقم کب واپس ملتی ہے؟", revisions: "کیا ترمیم شامل ہے؟", files: "فائلیں کیسے بھیجوں؟", samples: "میں نمونہ دیکھنا چاہتا ہوں", privacy: "میری فائلیں کون دیکھتا ہے؟", discount: "کیا رعایت ہے؟", price: "قیمت کیسے معلوم ہو؟", free: "مفت نمونہ", human: "مجھے کسی شخص کا جواب چاہیے", order: "میرا آرڈر کہاں ہے؟", bot: "یہاں کون جواب دیتا ہے؟" },
      yours: "یہ آپ کے لیے مناسب ہے", from: "آپ کو کیا ملتا ہے", needs: "ہمیں آپ سے کیا چاہیے", outside: "قیمت میں شامل نہیں:", clock: "مدت ادائیگی اور تمام فائلیں پہنچنے سے گنی جاتی ہے۔", sample: "نمونہ دیکھیں", page: "تمام تفصیل", order: "ابھی منگوائیں", under: (name: string) => `یہ «${name}» کے نام سے منگوائی جاتی ہے۔`, free: "مفت نمونہ منگوائیں",
      quote: "قیمت لکھ کر دیتے ہیں، آپ کی کسی بھی ادائیگی سے پہلے۔", soon: "اس سروس کی فروخت ابھی نہیں کھلی۔", waits: "کس چیز کا انتظار ہے:", tell: "کھلنے پر مجھے بتائیں",
      tryIt: "یہ ٹول آپ خود استعمال کرتے ہیں۔ آج اپنے ڈیٹا پر مفت آزمائیں، فروخت ابھی نہیں کھلی۔", example: "ہم اس ٹول کی درستگی جانچ رہے ہیں، اس لیے آج یہ صرف تیار مثال پر چلتا ہے اور فروخت نہیں ہوتا۔", openTool: "ٹول کھولیں", seeExample: "مثال دیکھیں", instead: "اس کی جگہ آج دستیاب ہے:", weDo: "یا ہم آپ کے لیے بنائیں:",
      beyond: (why: string) => `ہماری لکھی ہوئی قیمت آپ کے کام پر پوری نہیں آتی (${why})۔ کسی پابندی سے پہلے ہم قیمت لکھ کر دیتے ہیں۔`, near: (name: string, price: string) => `موازنے کے لیے: «${name}» ${price} ٹیکس سمیت۔`, beyondNote: (why: string) => `لکھی ہوئی قیمت کی حد سے باہر (${why}): قیمت چاہیے`, cannot: "ہم یہ کام نہیں کرتے۔",
      why: { pages: "صفحات کی تعداد", rows: "قطاروں کی تعداد", columns: "کالموں کی تعداد", layouts: "کئی شکلیں", handwritten: "ہاتھ کی لکھائی", recurring: "بار بار کا کام", activities: "سرگرمیوں کی تعداد", loaded: "وسائل اور لاگت", extension: "مدت بڑھانے کا دعویٰ", views: "ڈیش بورڈ کے صفحات", files: "کئی فائلیں", systems: "سسٹم سے ربط", forms: "فارموں کی تعداد", jobs: "ایک سے زیادہ کام", stamped: "مہر والی مصدقہ ترجمہ", pictures: "تصاویر یا اسکین شدہ کاغذ" } as Record<Measure, string>, wants: (name: string) => `سروس: ${name}`,
      custom: "ہم آپ کی درخواست پڑھ کر ایک کاروباری دن میں جواب دیتے ہیں: کر سکتے ہیں یا نہیں، کتنے میں، اور کب تک۔", company: "آپ کی کمپنی کے منصوبوں کا پلیٹ فارم", companyLine: "کمپنیوں کے لیے ہمارے دو پلیٹ فارم ہیں، DASHIO اور TASLEEM۔ قیمت ٹیم اور منصوبوں کے حجم کے مطابق لکھ کر دی جاتی ہے۔", companyGo: "اپنی کمپنی کے لیے قیمت منگوائیں", foot: "داشیو۔ تمام نمونے فرضی ڈیٹا ہیں۔", comma: "، ",
      say: {
        hello: "خوش آمدید۔ آپ کیا کروانا چاہتے ہیں؟", thanks: "خوشی ہوئی۔ کچھ اور چاہیے تو یہاں لکھیں۔",
        price: "ہر سروس کی قیمت ٹیکس سمیت لکھی ہے، جو آپ آرڈر سے پہلے دیکھتے ہیں۔ بتائیں کیا چاہیے، میں قیمت دکھاتا ہوں۔",
        pay: "ابھی کچھ ادا نہ کریں۔ چھوٹی سروس کا دائرہ اور قیمت آرڈر بھیجنے سے پہلے لکھی ہوتی ہے، بڑی سروس کا دائرہ ہم لکھ کر دیتے ہیں اور آپ منظور کرتے ہیں۔ پھر ہم آرڈر کی تصدیق کرتے اور بینک ٹرانسفر کی تفصیل بھیجتے ہیں۔ اس چیٹ میں ہم اکاؤنٹ نمبر نہیں دیتے۔",
        refund: "کام شروع ہونے سے پہلے پوری رقم واپس، اس کے بعد نہیں سوائے اس کے کہ غلطی ہماری ہو۔", time: "سروس اور رفتار کے مطابق ایک سے دس کاروباری دن، ادائیگی اور تمام فائلیں پہنچنے سے۔",
        privacy: "ہم صرف وہی لیتے ہیں جو آپ کے آرڈر کو چاہیے، اور آپ کا ڈیٹا نہیں بیچتے۔ شروع کے لیے حساس ناموں کے بغیر نمونہ کافی ہے۔", free: "لکھی ہوئی قیمت منظور کرنے تک کچھ ادا نہیں کرنا، اور ہمارے کھلے ٹولز آزمانا مفت ہے۔ بتائیں کیا چاہیے۔", discount: "لکھی ہوئی قیمتیں ہی منظور شدہ ہیں۔ میں انہیں بدل نہیں سکتا اور نہ رعایت کا وعدہ کر سکتا ہوں۔",
        human: "اپنا نام اور ای میل یہاں چھوڑیں، ہم ایک کاروباری دن میں جواب دیتے ہیں۔", bot: "میں خودکار معاون ہوں، کوئی شخص نہیں۔ میں ہماری لکھی خدمات میں سے چنتا ہوں، اور آپ کا آرڈر ہم خود پڑھتے ہیں۔",
        samples: "ہر سروس کا فرضی ڈیٹا پر نمونہ ہے۔ بتائیں کیا چاہیے، میں اس کا نمونہ کھولتا ہوں۔", revisions: "سروس کے مطابق ایک یا دو بار، اور تعداد اس کے صفحے پر لکھی ہے۔ ہماری اپنی غلطی ہمیشہ درست ہوتی ہے اور شمار نہیں ہوتی۔", files: "ابھی کچھ اپ لوڈ نہ کریں۔ دائرہ طے ہونے کے بعد فائلیں ہماری ای میل کے جواب میں بھیجتے ہیں۔",
        order: "میں یہاں سے آرڈر نہیں دیکھ سکتا۔ اپنی ای میل چھوڑیں اور لکھیں آرڈر کب بھیجا تھا، ہم ایک کاروباری دن میں جواب دیتے ہیں۔",
      } as Record<AnswerId, string>,
    },
  });
}

type Turn = { who: "me" | "you"; text: string };
/** The questions whose answer is a person's: the visitor leaves an e-mail instead of being asked what they need. */
const TO_US: readonly AnswerId[] = ["human", "order"];

type FaqId = Exclude<AnswerId, "hello" | "thanks">;

/** Off (shared/assistantSwitch.ts), its address shows the services page. */
export default function StoreAssistant() {
  return ASSISTANT_OPEN ? <Assistant /> : <Services />;
}

function Assistant() {
  const { language } = useLanguage();
  const t = useWords();
  const rows = useServiceRows();
  const [talk, setTalk] = useState<Talk>(NEW_TALK);
  const [turns, setTurns] = useState<readonly Turn[]>([]);
  const [maybe, setMaybe] = useState<readonly Target[]>([]);
  const [guess, setGuess] = useState<AnswerId | null>(null); // the common question their words sound like, offered first
  const [text, setText] = useState("");
  const [ordering, setOrdering] = useState(false);
  const [chosen, setChosen] = useState<Target | null>(null); // another service picked in the order form itself
  const freeOpen = useFreeSample();
  const [free, setFree] = useState(false); // the order form stands on the free sample
  const [speed, setSpeed] = useState<ServiceSpeed>("normal");
  const [round, setRound] = useState(0); // a new talk starts its forms empty
  const step = useRef<HTMLDivElement>(null), order = useRef<HTMLDivElement>(null), answered = useRef(false);
  useDropFirstPaint();
  useEffect(() => { const before = document.title; document.title = `${t.title} | DASHIO`; return () => { document.title = before; }; }, [t.title]);
  usePageSeo(language, ASSISTANT_PATH);
  // the next question comes to the middle of the screen, where the visitor's thumb already is, and a result opens at its name and price; never on the first draw
  // an answer to a common question comes to the middle itself: it stands above the card, and would stay out of sight (seen live 2026-12-27)
  useEffect(() => {
    if (!turns.length) return;
    if (answered.current) step.current?.parentElement?.querySelector(".sa-turn:last-child")?.scrollIntoView?.({ block: "center" });
    else step.current?.scrollIntoView?.({ block: step.current.querySelector("[data-result]") ? "start" : "center" });
    answered.current = false;
  }, [turns.length]);
  useEffect(() => { if (ordering || free) order.current?.scrollIntoView?.({ block: "start" }); }, [ordering, free]);

  const nameOf = (target: Target): string => target.kind === "company" ? t.company
    : target.kind === "need" ? [...FIRST.choices, ...Object.values(NEEDS).flatMap(one => one.choices)].find(one => one.to?.kind === "need" && one.to.id === target.id)!.say[language]
    : salesLine(target.kind, target.id, rows, target.kind === "service" ? target.page : undefined)?.name[language] ?? "";
  const question = maybe.length ? null : nextQuestion(talk);
  const asks = (Object.keys(t.asks) as FaqId[]).filter(id => id !== "free" || freeOpen);
  /** The name of what they would get for the size their own words give («خمس صفحات»), never the smaller one. */
  const sizedName = (target: Target): string => { const sized = target.kind === "service" ? outcome(aim(talk, target)) : null; return nameOf(sized && !sized.over.length ? sized.target : target); };
  const go = (next: Talk, said: readonly Turn[]) => { setGuess(null); setTalk(next); setTurns([...turns, ...said]); setMaybe([]); setText(""); setOrdering(false); setChosen(null); setFree(false); };
  const ask = (choiceId: string) => {
    if (!question) return;
    const choice = question.choices.find(one => one.id === choiceId);
    if (choice) go(pick(talk, question, choiceId), [{ who: "me", text: question.ask[language] }, { who: "you", text: choice.say[language] }]);
  };
  const take = (target: Target) => go(aim(talk, target), [{ who: "me", text: t.mean }, { who: "you", text: sizedName(target) }]);
  // an answer is only added to the talk, so a list of choices, a card or a half-filled order stays where it was
  const answer = (id: FaqId) => {
    const said: Turn[] = [{ who: "you", text: t.asks[id] }, { who: "me", text: id === "free" && freeOpen ? [FREE_SAMPLE.name[language], ...FREE_SAMPLE_TERMS[language]].join("\n") : t.say[id] }];
    if (TO_US.includes(id)) go(describe(talk), said);
    else { answered.current = true; setGuess(null); setTurns([...turns, ...said]); }
  };
  const hear = (raw: string) => {
    const words = raw.trim().slice(0, 300);
    if (!words) return;
    const said: Turn = { who: "you", text: words };
    // a plain number answers the question on the screen («200» rows)
    const tapped = question ? numberFor(question, words) : null;
    if (question && tapped) { go(pick(talk, question, tapped), [{ who: "me", text: question.ask[language] }, said]); return; }
    const heard = understand(words);
    if (heard.urgent) setSpeed("urgent");
    // their words are kept for the order, and only sort what they are offered: the pick is theirs
    go({ ...talk, target: null, words: [...talk.words, words] }, heard.near.length ? [said] : [said, { who: "me", text: heard.answer === "hello" || heard.answer === "thanks" ? t.say[heard.answer] : t.lost }]);
    setMaybe(heard.near); setGuess(heard.answer);
  };
  // a link may open the talk on one need (/assistant?need=docs, from an automatic reply) or on the visitor's words (?q=)
  const linked = useRef(false);
  useEffect(() => {
    if (linked.current) return;
    linked.current = true;
    const query = new URLSearchParams(window.location.search), wanted = query.get("need"), words = query.get("q");
    const choice = FIRST.choices.find(one => one.id === wanted);
    if (choice) ask(choice.id);
    else if (wanted && Object.hasOwn(NEEDS, wanted)) setTalk(aim(NEW_TALK, { kind: "need", id: wanted as NeedId }));
    else if (words) hear(words);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const restart = () => { setTalk(NEW_TALK); setTurns([]); setMaybe([]); setText(""); setOrdering(false); setChosen(null); setFree(false); setSpeed("normal"); setRound(round + 1); };

  const reached = question ? null : outcome(talk), why = (reached?.over ?? []).map(measure => t.why[measure]).join(t.comma);
  const target = chosen ?? reached?.target ?? null;
  const job = target?.kind === "service" ? target.page : undefined;
  const line = useMemo(() => (target && target.kind !== "company" && target.kind !== "need" ? salesLine(target.kind, target.id, rows, job) : null), [target?.kind, target && "id" in target ? target.id : "", job, rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const beyond = Boolean(why), note = noteOf(talk, language, beyond ? t.beyondNote(why) : ""), custom = !chosen && (talk.custom || beyond);
  // a job ordered under a wider service is named in the order's own words, so the owner reads which one it is
  const need = [job && line ? line.name[language] : "", note].filter(Boolean).join("\n").slice(0, 500);
  const sample = !question && freeOpen && freeSampleFits(talk) && !free ? <div className="sa-instead" data-free-sample=""><p><b>{FREE_SAMPLE.name[language]}</b></p><button type="button" className="sa-chip" data-cta="assistant-free-sample" onClick={() => setFree(true)}>{t.free}</button></div> : null;
  const chip = (key: string, label: string, press: () => void, href?: string) => href
    // before the app has started, the first question's answers are plain links to the same talk
    ? <li key={key}><a className="sa-chip" href={href} data-choice={key} onClick={event => { event.preventDefault(); press(); }}>{label}</a></li>
    : <li key={key}><button type="button" className="sa-chip" data-choice={key} onClick={press}>{label}</button></li>;

  const asWritten = talk.words.length ? chip("as-written", t.asWritten, () => go(describe(talk), [{ who: "you", text: t.asWritten }])) : null;
  const asked = guess && guess in t.asks && (guess !== "free" || freeOpen) ? chip(`ask-${guess}`, t.asks[guess as FaqId], () => answer(guess as FaqId)) : null;

  return (
    <Frame id={null}>
      <section className="sl-sec sa-page" data-section="assistant"><div className="sl-wrap sa-wrap">
        <StoreTitle className="sl-h1">{t.title}</StoreTitle>
        <p className="sl-lead">{t.lead}</p>
        <p className="sa-about"><b>{t.badge}</b> {t.about}</p>
        <div className="sa-talk" data-talk="">
          <div role="log" aria-label={t.log} aria-live="polite" className="sa-log">{turns.map((turn, index) => <p key={index} className="sa-turn" data-who={turn.who}><span className="sr-only">{turn.who === "me" ? t.me : t.you}: </span>{turn.text}</p>)}</div>
          <div ref={step} className="sa-step">
            {maybe.length ? <><h2 className="sa-ask">{t.mean}</h2><ul className="sa-chips" data-near="">{maybe.map(target => chip(`${target.kind}-${"id" in target ? target.id : ""}`, sizedName(target), () => take(target)))}{asked}{asWritten}{chip("none", t.none, () => go({ ...talk, target: null }, [{ who: "me", text: t.mean }, { who: "you", text: t.none }]))}</ul></>
              : question ? <><h2 className="sa-ask">{question.ask[language]}</h2><ul className="sa-chips" data-question={question.id}>{asked}{question.choices.map(choice => chip(choice.id, choice.say[language], () => ask(choice.id), question === FIRST && !turns.length ? `${ASSISTANT_PATH}?need=${choice.id}` : undefined))}{asWritten}</ul></>
              : reached?.cannot && line ? <article className="sa-card" data-result="cannot"><h2>{line.name[language]}</h2><p><b>{t.cannot}</b> {line.outside?.[language]}</p></article>
              : custom ? <Custom key={round} note={[beyond && line ? t.wants(line.name[language]) : "", note].filter(Boolean).join("\n").slice(0, 500)} lead={beyond ? `${t.beyond(why)}${line?.prices[0] && !line.checking ? ` ${t.near(line.name[language], storeMoney(line.prices[0].total, language))}` : ""}` : t.custom}>{sample}</Custom>
              : talk.target?.kind === "company" ? <article className="sa-card" data-result="company"><h2>{t.company}</h2><p>{t.companyLine}</p><div className="sl-ctas"><Link href="/for-companies" className="sl-btn sl-btn-main" data-cta="assistant-company">{t.companyGo}</Link></div></article>
              : line ? <Result line={line} rows={rows} job={job} sample={sample} onOrder={() => { setFree(false); setOrdering(true); }} ordering={ordering && !free} onInstead={target => go(aim(talk, target), [{ who: "you", text: nameOf(target) }])} /> : null}
          </div>
          {free || (ordering && line && !custom) ? <div ref={order} className="sv-order sa-order" data-section="order"><ServiceOrderForm key={`${round}-${free ? FREE_SAMPLE.id : line!.id}`} sample={freeOpen && freeSampleFits(talk)} service={free ? FREE_SAMPLE.id : line!.id} onService={id => { if (isFreeSample(id)) { setFree(true); return; } setFree(false); setOrdering(true); if (free || id !== line?.id) setChosen(serviceById(id) ? { kind: "service", id } : { kind: "ai", id }); }} speed={speed} onSpeed={setSpeed} initialNeed={free ? noteOf(talk, language) : need} /></div> : null}
          <form noValidate className="sa-box" data-lead-form="ASSISTANT" onSubmit={event => { event.preventDefault(); hear(text); }}>
            <TextInput aria-label={t.box} placeholder={turns.length ? t.box : t.hint} maxLength={300} value={text} onChange={event => setText(event.target.value)} enterKeyHint="send" autoComplete="off" />
            <button type="submit" className="sl-btn sl-btn-ghost" data-cta="assistant-send">{t.send}</button>
          </form>
          <details className="sa-faq" open={turns.at(-1)?.text === t.lost}><summary>{t.faq}</summary><ul className="sa-chips">{asks.map(id => chip(`faq-${id}`, t.asks[id], () => answer(id)))}</ul></details>
          {turns.length ? <button type="button" className="sa-again" data-cta="assistant-again" onClick={restart}>{t.again}</button> : null}
        </div>
      </div></section>
      <footer className="sl-foot"><div className="sl-wrap">{t.foot} <PoliciesLink /></div></footer>
    </Frame>
  );
}

/** What no written price covers: one message to us with everything the visitor said, and a number to answer on. */
function Custom({ note, lead, children }: { note: string; lead: string; children?: React.ReactNode }) {
  return <article className="sa-card" data-result="custom"><LeadForm product="STORE" bare forTool heading="h3" initialMessage={note} says={lead} />{children}</article>;
}

function Result({ line, rows, job, sample, ordering, onOrder, onInstead }: { job?: string; sample: React.ReactNode; line: SalesLine; rows: ReturnType<typeof useServiceRows>; ordering: boolean; onOrder: () => void; onInstead: (target: Target) => void }) {
  const { language } = useLanguage();
  const t = useWords();
  const service = line.kind === "service" ? serviceById(line.id) : null, checks = serviceWords(language);
  const other = INSTEAD[line.id], instead = other && other.kind !== "need" && other.kind !== "company" ? salesLine(other.kind, other.id, rows) : null;
  const list = (title: string, points: SalesLine["gets"]) => (points.length ? <div><h3>{title}</h3><ul>{points.map(point => <li key={point.en}>{point[language]}</li>)}</ul></div> : null);
  return (
    <article className="sa-card" data-result={line.state} data-item={line.id}>
      <p className="sa-fits">{line.state === "order" || line.state === "quote" ? t.yours : null}{line.kind === "ai" && line.state !== "order" ? <StateBadge state={line.state === "quote" ? "quote" : "soon"} /> : null}<CheckBadge id={line.id} /></p>
      <h2>{line.name[language]}</h2>
      {/* a service under its final check: its price and days are written to them, as in its mail and after sending */}
      {service && !line.checking ? <><div className="sv-speeds" data-price="">{SERVICE_SPEEDS.map(speed => <span key={speed} data-speed={speed}><SpeedFigures service={service} speed={speed} rows={rows} /></span>)}</div><p className="sl-fine">{t.clock}{job ? ` ${t.under(service.name[language])}` : null}</p></> : null}
      {line.kind === "ai" && line.state === "order" ? <div className="sv-speeds" data-price="">{flatsNow(line.id, rows).map(flat => <FlatBox key={flat.id} service={flat} label={flat.kind[language]} />)}</div> : null}
      {line.checking ? <p data-under-check="">{checks.checkLine}</p> : null}
      {line.state === "quote" ? <p><b>{t.quote}</b> {line.because?.[language]}</p> : null}
      {line.state === "soon" ? <p>{t.soon} {line.because ? <><b>{t.waits}</b> {line.because[language]}</> : null}</p> : null}
      {line.kind === "tool" ? <p>{line.state === "example" ? t.example : t.tryIt}</p> : null}
      {line.condition ? <p className="sv-condition">{line.condition[language]}</p> : null}
      <div className="sl-ctas">
        {line.kind === "tool" ? <Link href={line.path} className="sl-btn sl-btn-main" data-cta="assistant-tool">{line.state === "example" ? t.seeExample : t.openTool}</Link>
          : line.kind === "ai" && line.state === "order" ? <a href={`${line.path}?from=assistant#order`} className="sl-btn sl-btn-main" data-cta="assistant-flat">{t.order}</a> /* its own page holds its form, with the two choices */
          : ordering ? null : <button type="button" className={`sl-btn ${line.state === "soon" && instead ? "sl-btn-ghost" : "sl-btn-main"}`} data-cta="assistant-order" onClick={onOrder}>{line.state === "soon" ? t.tell : line.checking ? checks.checkAsk : t.order}</button>}
        {line.kind === "tool" || line.state === "soon" ? null : <a href={line.sample ?? line.path} target="_blank" rel="noopener" className="sl-btn sl-btn-ghost" data-cta="assistant-sample">{line.sample ? t.sample : t.page}</a>}
      </div>
      {sample}
      {line.state === "soon" ? null : <div className="sa-scope">{list(t.from, line.gets)}{list(t.needs, line.needs)}</div>}
      {line.outside && line.state !== "soon" ? <p className="sl-fine"><b>{t.outside}</b> {line.outside[language]}</p> : null}
      {instead && line.state !== "order" ? <div className="sa-instead"><p>{line.kind === "tool" ? t.weDo : t.instead}</p><button type="button" className="sa-chip" data-cta="assistant-instead" onClick={() => onInstead(other)}>{instead.name[language]}</button></div> : null}
    </article>
  );
}
