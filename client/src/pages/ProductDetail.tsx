import { LanguageToggle } from "@/components/LanguageToggle";
import { Button, Card, DirectionProvider, TableScroll } from "@/components/ds";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { CHOSEN_PRODUCT_KEY, PRODUCTS, PRODUCT_PAGES, modulesOf, productCodeFromSlug, productPath, type CatalogLanguage } from "@shared/productCatalog";
import { forBuyers, ownFileOpen, PAGE_GATE, SALE_HELD, XML_FACTS, XML_TRY_CTA, XML_TRY_LINE, STORE_LISTED, storeListed, toolFromSlug, toolSlug, toolStaticPath, tryoutOpen, WEEK_TRIAL_TOOLS } from "@shared/storeCatalog";
import { StoreAccountButton } from "@/components/store/StoreAccountButton";
import { OwnFileClosed } from "@/components/store/OwnFileClosed";
import { serviceById, serviceOrderPath, servicePath, underCheck } from "@shared/storeServices";
import { withPageWords } from "@shared/storeTryoutPages";
import { PAYMENT, STORE_ROLES, STORE_SECTORS, say } from "@shared/storeMarketing";
import { priceName } from "@shared/storeUrdu";
import React, { useEffect, useMemo, useState } from "react";
import { ZeroDataEntryExample } from "./ZeroDataEntryExample";
import { ZeroDataEntryScope } from "@/components/store/ZeroDataEntryScope";
import { ContactToBuy } from "@/components/store/ContactToBuy";
import { LeadForm } from "@/components/store/LeadForm";
import { FREE_TRY_WORDS } from "@/components/store/freeTryWords";
import { HELD_TRIAL_WORDS, heldTrial } from "@shared/storeHeldTrial";
import { STORE_CONTACT } from "@/components/store/contact";
import { trpc } from "@/lib/trpc";
import { storeMoney, unitLabel, withVat } from "@/components/store/money";
import { availableToday, buildOffers, forSale, offerFromSlug, offerPath, tasleemPricing, type Offer } from "@/components/store/offers";
import { AfterPayment, BeforeOrder, SimilarOffers } from "@/components/store/AfterPurchase";
import { BrandMark, OfferActions, OfferPrice, ReadinessBadge, appLink, tryHref, type StoreActions } from "@/components/store/StoreOffers";
import type { Language } from "@/lib/language";
import { Link, useLocation, useParams } from "wouter";
import { PoliciesLink, ServiceRefundNote, ToolRefundNote } from "@/components/store/PoliciesLink";
import "./Products.store.css";
import "@/components/store/liveShift.css";
import { StoreTitle, TrialClock } from "@/components/store/LiveStage";
import { ProductStage, hasStage } from "@/components/store/ProductStage";
// products whose page holds a working scene drawn from the tool's own ready example: each scene in its own file, so a page loads only its own
import { hasScene, useScene } from "@/components/store/scenes/registry";
import { ProductGlyph } from "@/components/store/ProductGlyph";
import "./productPage.css";
import { useDropFirstPaint } from "@/components/store/firstPaint";
import { SectionWalk, StoreNav } from "@/components/store/StoreNav";
import { sectionOf } from "@/components/store/storeSections";
import { familyOf } from "@/components/store/storeNav";
import { pageSeo } from "@/components/store/pageSeo";
import { serviceWords } from "@/components/store/serviceWords";
import { ONCE_BY_TRANSFER, ONCE_WORDS } from "@/components/store/onceSale";

// V4.0 §02, and P0 of 2026-12-22 (the store from the customer's side): one page per offer. The business result first, then the product's name and brand,
// the one action, the problem, the solution, what comes out, how it is used, a real preview where the product has been tested, the price, and how buying
// works today said plainly. A DASHIO package shows no amount of money (on quote); a tool and a service show the owner's approved prices from the server;
// a TASLEEM product points to TASLEEM's own prices.
export default function ProductDetail() {
  const { code: slug } = useParams<{ code: string }>();
  const code = productCodeFromSlug(slug);
  const { language } = useLanguage();
  const { isAuthenticated } = useAuth();
  const [, navigate] = useLocation();
  const lang: CatalogLanguage = language === "en" ? "en" : language === "ur" ? "ur" : "ar";
  const t = pickLanguage(language, {
    ar: { scope: "ما تستلمه بالتفصيل", howPay: "الطلب والدفع", haveCode: "لديك كود اشتراك مجاني؟ أدخله هنا", testing: "هذه الأداة قيد الاختبار، ولا تُباع قبل أن تجتاز مراجعة الدقة.", testingPlatform: "هذا المنتج تجريبي: لم يكتمل فحص جودته بعد. تبدأ شركتك بتجربة قبل أي اشتراك.", testingNow: "المتاح الآن للتجربة على مثال جاهز", testingCustom: "أو اطلب أداتك", leaveNumber: "اترك بريدك ونخبرك", myWorkspace: "مساحة عملي", soonSale: "قريباً. المعاينة مجانية الآن، ولا يُباع ولا يُطلب قبل أن يُثبت تشغيله المجدول.", all: "كل الحلول", buyer: "لمن", problem: "المشكلة", solution: "الحل", outputs: "ما تحصل عليه", how: "كيف يعمل", inside: "ما بداخله", sample: "مثال على النتيجة", sampleLabel: "مثال توضيحي ببيانات مختلقة، وليس من مشروع حقيقي.", preview: "معاينة حقيقية من المنتج", previewMoney: "شاشة تقرير المراجعة من TASLEEM Money، ببيانات اصطناعية.", previewInvest: "تقرير جدوى أصدره Dashio Invest لمشروع اصطناعي.", openSample: "افتح التقرير PDF", video: "فيديو قصير", price: "السعر", priceOpen: "السعر عند الفتح", pendingOpen: "نعلن السعر حين تُفتح الأداة.", pendingHeld: "نعلن السعر حين يُفتح البيع.", quote: "باقات الشركات بعرض سعر حسب حجم الشركة ومشاريعها، ولا تُعرض بمبلغ ثابت.", moneyPrice: "TASLEEM Money قيد الاختبار ولا يُباع بعد. سعره عند فتحه: 99 ريالاً شهرياً لكل مشروع، أو 45 ريالاً لكل مستخلص، قبل الضريبة (113.85 أو 51.75 شامل الضريبة). أسعار باقات تسليم على موقعه.", tasleemPrice: "هذا الحل جزء من اشتراك منصة تسليم، وأسعاره المعتمدة على موقع تسليم.", tasleemPriceLink: "أسعار تسليم", buying: "الاشتراك", buyingLine: "يعمل هذا المنتج وحده باشتراك مستقل، ويمكن جمعه مع منتج آخر في اشتراك واحد. تبدأ الشركة بتجربة، ويفعّل فريق داشيو الاشتراك بعد الاتفاق.", payNow: "الدفع والتفعيل", requestSub: "اطلب الاشتراك", payLine: PAYMENT.online ? "ادفع إلكترونياً بعد التجربة، ويُفعَّل اشتراكك فور تأكيد الخادم للدفع." : "الشراء الإلكتروني الفوري لم يُفتح بعد. اطلب الاشتراك برسالة على TikTok ‎@dashio.sa أو من «الدعم» داخل حسابك بعد التجربة، ويتواصل معك فريق داشيو لإتمامه.", start: "ابدأ تجربة هذا المنتج", tryNow: "جرّب على ملفك 30 دقيقة", tryExample: "جرّبه الآن على مثال جاهز", tryOwn: "جرّبه الآن على أرقامك", trialLineHeld: "تفتح الأداة في متصفحك فوراً على أرقام مثال، بلا تسجيل ولا بطاقة ولا مدة محددة. اكتب أرقامك مكانها وترى نتيجتك، وتبقى أرقامك على جهازك. الحفظ والتصدير يُفتحان حين يُفتح البيع، والبيع لم يُفتح بعد. التحليل قواعد وإحصاءات واضحة، وليس نموذج ذكاء اصطناعي لغوياً.", trialLineBrowser: "تفتح الأداة في متصفحك فوراً على بيانات مثال جاهزة، بلا تسجيل ولا بطاقة ولا مدة محددة، وتعدّل الأرقام لترى أثرها. النسخة الكاملة، أي الحفظ والتصدير والعمل على ملفاتك أنت، تُفتح بعد الشراء حين تسجّل الدخول بالبريد الذي اشتريت به. التحليل قواعد وإحصاءات واضحة تجري في متصفحك، وليس نموذج ذكاء اصطناعي لغوياً.", tryWeek: "جرّب أسبوعاً على ملفاتك", trialLineWeek: "تجربة واحدة لكل شخص لهذه الأداة: أسبوع متصل من أول نتيجة ناجحة لبياناتك، بوقت الخادم، وحتى 25 ملفاً. معاينة فقط؛ التصدير والتنزيل والمشاركة مقفلة حتى دفع يؤكده الخادم. لا بطاقة ولا خصم تلقائي، ولا تبدأ مدة جديدة بتغيير البريد أو الجهاز.", seePreview: "شاهد المعاينة", service: "اطلب خدمة مخصصة", serviceLine: "طلب التهيئة أو الخدمة المخصصة يُرسل برسالة على TikTok ‎@dashio.sa، أو من «الدعم» داخل حسابك بعد تسجيل الدخول.", upgrade: "أضف منتجاً آخر", upgradeLine: "الترقية تجمع منتجاً آخر مع هذا في اشتراك واحد.", missing: "هذا المنتج غير موجود.", trialTitle: "التجربة", trialLine: "تجربة واحدة لكل شخص لهذه الأداة: 30 دقيقة متصلة من أول نتيجة ناجحة لبياناتك، بوقت الخادم. معاينة فقط؛ التصدير والتنزيل والمشاركة مقفلة حتى دفع يؤكده الخادم. لا بطاقة ولا خصم تلقائي، ولا تبدأ مدة جديدة بتغيير البريد أو الجهاز.", pending: "سعر هذا المنتج بانتظار الاعتماد، ولا يُعرض قبل ذلك.", vat: "قبل ضريبة القيمة المضافة 15%، والضريبة", priceError: "تعذّر تحميل السعر الآن. تجده في صفحة المتجر.", limits: "ما ليس جاهزاً بعد", related: "حلول أخرى للمشكلة نفسها", audience: "لمن هذا", faq: "أسئلة قبل أن تبدأ", home: "الصفحة الرئيسية", signIn: "تسجيل الدخول" },
    en: { scope: "What you receive in detail", howPay: "Ordering and payment", haveCode: "Have a free access code? Enter it here", testing: "This tool is under test, and it is not sold before it passes its accuracy check.", testingPlatform: "This product is on trial: its quality check is not finished yet. Your company starts with a trial before any subscription.", testingNow: "Available now to try on a ready example", testingCustom: "Or ask for your tool", leaveNumber: "Leave your e-mail", myWorkspace: "My workspace", soonSale: "Coming soon. The preview is free now, and it is not sold or ordered before its scheduled run is proven.", all: "All solutions", buyer: "For", problem: "The problem", solution: "The solution", outputs: "What you get", how: "How it works", inside: "What is inside", sample: "Sample result", sampleLabel: "Illustrative example with made-up data, not from a real project.", preview: "A real preview from the product", previewMoney: "TASLEEM Money screens (the import check, and the review report on a phone), on synthetic data.", previewInvest: "A feasibility report issued by Dashio Invest for a made-up project.", openSample: "Open the report (PDF)", video: "Short video", price: "Price", priceOpen: "Price when it opens", pendingOpen: "We announce the price when the tool opens.", pendingHeld: "We announce the price when sale opens.", quote: "Company packages are priced on quote, by the size of the company and its projects, not at a fixed amount.", moneyPrice: "TASLEEM Money is under test and not on sale yet. Its price when it opens: SAR 99 a month per project, or SAR 45 per valuation, before VAT (113.85 or 51.75 with VAT). TASLEEM's plan prices are on its site.", tasleemPrice: "This solution is part of a TASLEEM platform subscription; its approved prices are on TASLEEM's site.", tasleemPriceLink: "TASLEEM prices", buying: "Subscription", buyingLine: "This product works on its own with its own subscription, and it can be combined with another product in one subscription. A company starts with a trial, and the DASHIO team activates the subscription once agreed.", payNow: "Payment and activation", requestSub: "Ask for the subscription", payLine: PAYMENT.online ? "Pay online after the trial, and your subscription opens as soon as the server confirms the payment." : "Instant online buying is not open yet. After the trial, ask for the subscription by messaging @dashio.sa on TikTok or from Support inside your account, and the DASHIO team contacts you to complete it.", start: "Start a trial of this product", tryNow: "Try it on your file for 30 minutes", tryExample: "Try it now on a ready example", tryOwn: "Try it now on your own figures", trialLineHeld: "The tool opens in your browser straight away on example figures, with no sign-up, no card and no time limit. Type your own figures in their place and see your result; they stay on your device. Saving and exporting open when sale opens, and it has not opened yet. The analysis is clear rules and statistics, not a language AI model.", trialLineBrowser: "The tool opens in your browser straight away on ready example data, with no sign-up, no card and no time limit, and you can change the numbers to see their effect. The full version, saving, exporting and working on your own files, opens after you buy, once you sign in with the e-mail you bought with. The analysis is clear rules and statistics run in your browser, not a language AI model.", tryWeek: "Try it on your files for a week", trialLineWeek: "One trial per person for this tool: one continuous week from the first successful result on your own data, by the server's clock, for up to 25 files. Preview only; export, download and sharing stay locked until a payment the server confirms. No card and no automatic charge, and changing e-mail or device starts no new period.", seePreview: "See the preview", service: "Request a custom service", serviceLine: "A setup or custom service request goes by message to @dashio.sa on TikTok, or from Support inside your account after you sign in.", upgrade: "Add another product", upgradeLine: "Upgrading combines another product with this one in one subscription.", missing: "This product does not exist.", trialTitle: "Trial", trialLine: "One trial per person for this tool: 30 continuous minutes from the first successful result on your own data, by the server's clock. Preview only; export, download and sharing stay locked until a payment the server confirms. No card and no automatic charge, and changing e-mail or device starts no new period.", pending: "The price of this product is awaiting approval and is not shown before then.", vat: "before the 15% VAT; VAT", priceError: "The price could not be loaded just now. The store page shows it.", limits: "Not ready yet", related: "Other solutions to the same problem", audience: "Who it is for", faq: "Questions before you start", home: "Home", signIn: "Sign in" },
    ur: { scope: "آپ کو کیا ملتا ہے، تفصیل سے", howPay: "آرڈر اور ادائیگی", haveCode: "مفت رسائی کا کوڈ ہے؟ یہاں درج کریں", testing: "یہ ٹول جانچ میں ہے، اور درستگی کی جانچ پاس کرنے سے پہلے فروخت نہیں ہوتا۔", testingPlatform: "یہ پروڈکٹ آزمائشی ہے: اس کے معیار کی جانچ ابھی مکمل نہیں ہوئی۔ آپ کی کمپنی کسی بھی سبسکرپشن سے پہلے ٹرائل سے شروع کرتی ہے۔", testingNow: "ابھی تیار مثال پر آزمانے کے لیے دستیاب", testingCustom: "یا اپنا ٹول منگوائیں", leaveNumber: "اپنی ای میل چھوڑیں", myWorkspace: "میرا ورک اسپیس", soonSale: "جلد۔ جھلک ابھی مفت ہے، اور شیڈول پر چلنا ثابت ہونے سے پہلے نہ یہ فروخت ہوتا ہے نہ آرڈر۔", all: "تمام حل", buyer: "کس کے لیے", problem: "مسئلہ", solution: "حل", outputs: "آپ کو کیا ملتا ہے", how: "یہ کیسے کام کرتا ہے", inside: "اس کے اندر کیا ہے", sample: "نتیجے کی مثال", sampleLabel: "فرضی ڈیٹا کے ساتھ وضاحتی مثال، کسی حقیقی پروجیکٹ سے نہیں۔", preview: "پروڈکٹ سے حقیقی جھلک", previewMoney: "TASLEEM Money کی جائزہ رپورٹ کی اسکرین، فرضی ڈیٹا پر۔", previewInvest: "Dashio Invest کی ایک فرضی منصوبے کی فزیبلٹی رپورٹ۔", openSample: "رپورٹ کھولیں (PDF)", video: "مختصر ویڈیو", price: "قیمت", priceOpen: "کھلنے پر قیمت", pendingOpen: "ٹول کھلنے پر ہم قیمت بتائیں گے۔", pendingHeld: "فروخت شروع ہونے پر ہم قیمت بتائیں گے۔", quote: "کمپنی پیکجز کی قیمت کمپنی کے حجم کے مطابق طے ہوتی ہے۔", moneyPrice: "TASLEEM Money جانچ میں ہے اور ابھی فروخت نہیں۔ کھلنے پر قیمت: فی پروجیکٹ 99 ریال ماہانہ، یا فی بل 45 ریال، ٹیکس سے پہلے (ٹیکس سمیت 113.85 یا 51.75)۔ تسلیم کے پلان کی قیمتیں اس کی سائٹ پر ہیں۔", tasleemPrice: "یہ حل تسلیم پلیٹ فارم کی سبسکرپشن کا حصہ ہے؛ قیمتیں تسلیم کی سائٹ پر ہیں۔", tasleemPriceLink: "تسلیم کی قیمتیں", buying: "سبسکرپشن", buyingLine: "یہ پروڈکٹ اپنی الگ سبسکرپشن کے ساتھ اکیلے کام کرتی ہے، اور اسے کسی اور پروڈکٹ کے ساتھ ایک سبسکرپشن میں جمع کیا جا سکتا ہے۔ کمپنی ٹرائل سے شروع کرتی ہے، اور معاہدے کے بعد داشیو ٹیم سبسکرپشن فعال کرتی ہے۔", payNow: "ادائیگی اور فعالیت", requestSub: "سبسکرپشن مانگیں", payLine: PAYMENT.online ? "ٹرائل کے بعد آن لائن ادائیگی کریں، تصدیق ہوتے ہی سبسکرپشن کھلتی ہے۔" : "فوری آن لائن خریداری ابھی نہیں کھلی۔ ٹرائل کے بعد TikTok پر ‎@dashio.sa کو پیغام بھیج کر یا اپنے اکاؤنٹ میں سپورٹ سے سبسکرپشن مانگیں، داشیو ٹیم رابطہ کرے گی۔", start: "اس پروڈکٹ کا ٹرائل شروع کریں", tryNow: "اپنی فائل پر 30 منٹ آزمائیں", tryExample: "ابھی تیار مثال پر آزمائیں", tryOwn: "ابھی اپنے اعداد پر آزمائیں", trialLineHeld: "ٹول فوراً آپ کے براؤزر میں مثالی اعداد پر کھلتا ہے، بغیر سائن اپ، کارڈ یا وقت کی حد کے۔ ان کی جگہ اپنے اعداد لکھیں اور اپنا نتیجہ دیکھیں؛ آپ کے اعداد آپ کے آلے پر رہتے ہیں۔ محفوظ کرنا اور ایکسپورٹ فروخت شروع ہونے پر کھلتے ہیں، اور فروخت ابھی شروع نہیں ہوئی۔ تجزیہ واضح اصولوں اور شماریات سے ہوتا ہے، یہ لسانی AI ماڈل نہیں۔", trialLineBrowser: "ٹول فوراً آپ کے براؤزر میں تیار مثالی ڈیٹا پر کھلتا ہے، بغیر سائن اپ، کارڈ یا وقت کی حد کے، اور آپ نمبر بدل کر ان کا اثر دیکھ سکتے ہیں۔ مکمل ورژن، یعنی محفوظ کرنا، ایکسپورٹ اور اپنی فائلوں پر کام، خریداری کے بعد کھلتا ہے جب آپ اسی ای میل سے سائن ان کریں جس سے خریدا۔ تجزیہ واضح اصولوں اور شماریات سے آپ کے براؤزر میں ہوتا ہے، یہ لسانی AI ماڈل نہیں۔", tryWeek: "اپنی فائلوں پر ایک ہفتہ آزمائیں", trialLineWeek: "اس ٹول کا ہر شخص کے لیے ایک ٹرائل: آپ کے اپنے ڈیٹا کے پہلے کامیاب نتیجے سے مسلسل ایک ہفتہ، سرور کے وقت سے، 25 فائلوں تک۔ صرف جھلک؛ ایکسپورٹ، ڈاؤن لوڈ اور شیئرنگ سرور کی تصدیق شدہ ادائیگی تک بند۔ کوئی کارڈ یا خودکار کٹوتی نہیں۔", seePreview: "جھلک دیکھیں", service: "حسب ضرورت سروس کی درخواست", serviceLine: "سیٹ اپ یا حسب ضرورت سروس کی درخواست TikTok پر ‎@dashio.sa کو پیغام سے، یا سائن ان کے بعد اکاؤنٹ میں سپورٹ سے بھیجی جاتی ہے۔", upgrade: "ایک اور پروڈکٹ شامل کریں", upgradeLine: "اپ گریڈ اس پروڈکٹ کے ساتھ ایک اور پروڈکٹ کو ایک سبسکرپشن میں جمع کرتا ہے۔", missing: "یہ پروڈکٹ موجود نہیں۔", trialTitle: "ٹرائل", trialLine: "اس ٹول کا ہر شخص کے لیے ایک ٹرائل: آپ کے اپنے ڈیٹا کے پہلے کامیاب نتیجے سے مسلسل 30 منٹ، سرور کے وقت سے۔ صرف جھلک؛ ایکسپورٹ، ڈاؤن لوڈ اور شیئرنگ سرور کی تصدیق شدہ ادائیگی تک بند۔ کوئی کارڈ یا خودکار کٹوتی نہیں۔", pending: "اس پروڈکٹ کی قیمت منظوری کی منتظر ہے اور اس سے پہلے نہیں دکھائی جاتی۔", vat: "15% VAT سے پہلے؛ ٹیکس", priceError: "قیمت ابھی لوڈ نہیں ہو سکی۔ یہ اسٹور کے صفحے پر موجود ہے۔", limits: "ابھی تیار نہیں", related: "اسی مسئلے کے دوسرے حل", audience: "یہ کس کے لیے ہے", faq: "شروع کرنے سے پہلے سوالات", home: "ہوم", signIn: "سائن ان" },
  });
  const u = pickLanguage(language, PAGE_WORDS);
  const product = code ? PRODUCTS.find(item => item.code === code) : undefined;
  const page = code ? PRODUCT_PAGES[code] : undefined;
  const tool = code ? null : toolFromSlug(slug);
  useDropFirstPaint();
  // the other store page's code is fetched while the browser is idle, so opening an offer (or going back to the list) does not wait for it
  useEffect(() => {
    const fetchOther = () => { void import("./Products"); };
    const idle = (window as Window & { requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number }).requestIdleCallback;
    const handle = idle ? idle(fetchOther, { timeout: 3000 }) : window.setTimeout(fetchOther, 1500);
    return () => { if (!idle) window.clearTimeout(handle); };
  }, []);
  // the eight ready solutions open in the browser on example data: no server clock, no sign-in (toolStaticPath), so the page says that and not the 30-minute trial
  const inBrowser = Boolean(tool && toolStaticPath(tool.id));
  // owner, 2026-12-23: a tool in OWN_FILE_CLOSED takes no buyer's own file or figures yet; its page shows the ready example and the form, and promises no result on the buyer's file
  // a page whose try is another gate's (PAGE_GATE: Zero Data Entry offers its e-invoice checker) goes by that gate, and has no timed trial
  const gate = tool ? (PAGE_GATE[tool.id]?.gate ?? tool.id) : "";
  const weekTrial = Boolean(tool && WEEK_TRIAL_TOOLS.includes(tool.id) && !PAGE_GATE[tool.id]);
  const closed = Boolean(tool && !ownFileOpen(gate));
  // open to the buyer's own figures but not on sale yet (SALE_HELD): a free try, the price as the opening price, no payment panel, the form to leave a number;
  // a tool tried for a week (heldTrial) has its own panel below, so it is left out here, or it would show two forms
  const held = Boolean(tool && !closed && SALE_HELD.includes(gate) && !heldTrial(tool.id));
  // open to the buyer's own file for its trial week, and not sold yet (shared/storeHeldTrial.ts): the week and the ready example, no payment panel, and a number to be told
  const trying = Boolean(tool && heldTrial(tool.id));
  // one of the newer try-outs, open and free with its files, with no price yet (Tryout.open)
  const free = Boolean(tool && tryoutOpen(tool.id));
  // on sale, paid once by bank transfer (components/store/onceSale.ts): how to get the full version in three lines, and the same free try beside it
  const once = Boolean(tool && !closed && !held && !trying && ONCE_BY_TRANSFER.includes(tool.id)), O = ONCE_WORDS[lang];
  const W = HELD_TRIAL_WORDS;
  const offers = useMemo(() => buildOffers(), []);
  // every offer has its page here: a DASHIO package or tool, a TASLEEM product, a done-for-you service, or what is coming
  const offer: Offer | null = product ? offers.find(candidate => candidate.id === product.code) ?? null : tool ? offers.find(candidate => candidate.id === tool.id) ?? null : offerFromSlug(slug);
  // a newer try-out's problem, solution, steps and questions come with this page only, not with the store's first load (shared/storeTryoutPages.ts)
  const pitch = useMemo(() => (offer ? withPageWords(offer.pitch) : null), [offer]);
  // the offer's working scene (its own file): the page waits for it (the copy drawn at build time stays over it meanwhile), so it never shows without it
  const Scene = useScene(offer?.id);
  const name = product?.name[lang] ?? tool?.name[lang] ?? (offer?.name ? say(offer.name, lang) : "");

  useEffect(() => {
    // the page's own words for search, written into its HTML at build time in the three languages (scripts/build-vercel.mjs, shared/storeSeo.ts), win
    const own = pageSeo(lang);
    const description = own?.description ?? (pitch?.seo ? say(pitch.seo.description, lang) : product?.problem[lang] ?? tool?.benefit[lang] ?? (pitch ? say(pitch.outcome, lang) : undefined));
    if (!name || !description) return;
    const previous = document.title;
    document.title = own?.title ?? (pitch?.seo ? say(pitch.seo.title, lang) : `${name} · DASHIO`);
    let meta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const created = !meta;
    if (!meta) { meta = document.createElement("meta"); meta.name = "description"; document.head.appendChild(meta); }
    const previousDescription = meta.content;
    meta.content = description;
    return () => { document.title = previous; if (created) meta?.remove(); else if (meta) meta.content = previousDescription; };
  }, [product, tool, pitch, name, lang]);

  // the mobile bar appears once the hero's buttons have scrolled away, so the first screen never shows the same button twice (as on the store's front page)
  const [barShown, setBarShown] = useState(false);
  useEffect(() => {
    const onScroll = () => setBarShown(window.scrollY > 640);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const keep = (id: string) => { try { sessionStorage.setItem(CHOSEN_PRODUCT_KEY, id); } catch { /* no storage: the choice is only a convenience */ } };
  const toAccount = () => { if (isAuthenticated) navigate("/workspace"); else startLogin(); };
  const actions: StoreActions = {
    tryTool: id => { keep(id); const page = PAGE_GATE[id]?.path; if (page) { navigate(page); return; } /* the e-invoice checker runs on the visitor's device, with no account */ const open = toolStaticPath(id); if (open) { window.location.assign(open); return; } if (isAuthenticated) navigate(`/try/${toolSlug(id)}`); else startLogin(`/try/${toolSlug(id)}`); },
    choosePackage: id => { keep(id); toAccount(); },
    // a done-for-you service is ordered from its own form, with no account (coordinator, 2026-12-25: a service we carry out must not look closed)
    requestService: id => { const service = serviceById(id); if (service) navigate(serviceOrderPath(service)); else toAccount(); },
  };
  const prices = trpc.storeCommerce.storefront.useQuery(undefined, { staleTime: 60_000 });
  // while card payment is not live, a tool's «Payment and activation» panel says how to subscribe now: contact us (ContactToBuy; owner's order V6, no bank transfer)
  const payMode = trpc.storeCommerce.paymentMode.useQuery(undefined, { staleTime: 300_000 });
  // a failed read shows no price line at all here; the price section below says it could not be loaded (ToolPrice)
  const rows = forBuyers({ items: (prices.isError ? [] : prices.data?.items ?? []) as unknown as Parameters<typeof OfferPrice>[0]["rows"] }).items;
  const panel = (title: string, children: React.ReactNode, extra?: Record<string, string>) => <section className="sl-panel" aria-label={title} {...extra}><h2 className="sl-h2 pd-h2">{title}</h2>{children}</section>;
  const PRIMARY = "sl-btn sl-btn-main";
  const SECONDARY = "sl-btn sl-btn-ghost";
  // the same list as the store (availableToday: STORE_LISTED and what works), so a hidden tool is never offered as «another solution»
  const related = offer ? offers.filter(other => other.id !== offer.id && availableToday(other) && other.pitch.needs.some(need => offer.pitch.needs.includes(need))).slice(0, 3) : [];
  const check = <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>;

  const service = offer ? serviceById(offer.id) : null;
  const unlisted = Boolean(offer && !service && !storeListed(offer.id));
  // the one action that moves the buyer forward, and the second one beside it; the closing band and the phone's bar repeat the first
  const primary = !offer || !pitch ? null : product
    ? <button type="button" className={PRIMARY} data-cta="product-trial" onClick={() => { keep(product.code); toAccount(); }}>{t.start}</button>
    : tool && closed && !inBrowser ? <a className={PRIMARY} href="#lead" data-cta="own-file-lead">{t.leaveNumber}</a>
    : tool ? (tryHref(tool.id) ? <a href={tryHref(tool.id)!} className={PRIMARY} data-cta="try-tool" onClick={appLink(() => actions.tryTool(tool.id))}>{PAGE_GATE[tool.id] ? XML_TRY_CTA[lang] : inBrowser ? (free ? FREE_TRY_WORDS.button[lang] : held || once ? t.tryOwn : t.tryExample) : pitch.readiness === "live" ? (weekTrial ? t.tryWeek : t.tryNow) : t.seePreview}</a> : <button type="button" className={PRIMARY} data-cta="try-tool" onClick={() => actions.tryTool(tool.id)}>{PAGE_GATE[tool.id] ? XML_TRY_CTA[lang] : inBrowser ? (free ? FREE_TRY_WORDS.button[lang] : held || once ? t.tryOwn : t.tryExample) : pitch.readiness === "live" ? (weekTrial ? t.tryWeek : t.tryNow) : t.seePreview}</button>)
    : offer.kind !== "soon" ? <OfferActions offer={offer} language={language} actions={actions} primaryClass={PRIMARY} secondaryClass={SECONDARY} bare /> : null;
  const secondary = !offer || !pitch ? null : product
    ? <button type="button" className={SECONDARY} data-cta="custom-service" onClick={toAccount}>{t.service}</button>
    : tool && closed && inBrowser ? <a className={SECONDARY} href="#lead" data-cta="own-file-lead">{t.leaveNumber}</a>
    : tool && trying ? <a className={SECONDARY} href={tool.examplePath ?? "#lead"} data-cta="see-example">{t.tryExample}</a>
    : tool && held ? <a className={SECONDARY} href="#lead" data-cta="sale-held-lead">{t.leaveNumber}</a>
    : tool && !closed && pitch.readiness !== "preview" ? <a className={SECONDARY} href="#buy" data-cta={once ? "buy-once" : "subscribe"}>{once ? O.buy : t.payNow}</a>
    : service ? <Link href={servicePath(service)} className={SECONDARY} data-cta="service-page">{t.scope}</Link> : null;
  const ctas = primary ? <div className="sl-ctas">{primary}{secondary}</div> : null;

  // three short facts under the price, each one a line the page itself proves further down (the trial, the price, how buying works)
  const f = u.facts;
  const facts: string[] = !offer || !pitch ? [] : offer.kind === "soon" ? [f.building, f.notSold]
    : tool && closed ? (inBrowser ? [f.example, f.inBrowser, f.closedSoon] : [f.exampleOnly, f.noCard, f.closedSoon])
    : tool && trying ? [W.week[lang], f.noCard, W.device[lang]]
    : tool && PAGE_GATE[tool.id] ? [...XML_FACTS[lang]]
    : tool ? (weekTrial ? [f.week, f.noCard, tool.id === "ZERO_DATA_ENTRY" ? f.bilingual : f.export] : inBrowser ? (held ? [free ? FREE_TRY_WORDS.fact[lang] : f.ownFigures, f.inBrowser, f.notSold] : once ? [f.ownFigures, f.inBrowser, O.fact] : [f.example, f.inBrowser, f.fullAfter]) : pitch.readiness === "live" ? [f.minutes, f.noCard, f.export] : [f.preview, f.noCard, f.export])
    : product ? [f.companyTrial, f.onQuote, f.activated]
    : offer.brand === "TASLEEM" ? pitch.preview === "money-screens" ? [f.onTasleem, f.notSold, f.synthetic] : [f.onTasleem, f.tasleemSub]
    : offer.kind === "service" ? [underCheck(offer.id) ? serviceWords(lang).check : f.expert, f.scope, f.approved] : [];
  const faq: { q: string; a: string }[] = !offer || !pitch ? [] : pitch.faq?.length ? pitch.faq.map(item => ({ q: say(item.q, lang), a: say(item.a, lang) }))
    : (offer.kind === "soon" ? u.faqSoon : closed ? u.faqClosed : inBrowser ? u.faqBrowser.map(([q, a], index) => [q, index === 2 ? u.faqTool[2][1] : a] as [string, string]) : tool ? u.faqTool : product ? u.faqPackage : offer.brand === "TASLEEM" ? u.faqTasleem : u.faqService).map(([q, a], index) => ({ q, a: held && inBrowser && index === 1 ? u.exportHeld : trying && index === 1 ? W.faq.export[lang] : held && index === 2 ? u.payHeld : trying && index === 2 ? W.faq.pay[lang] : once && index === 2 ? O.pay : tool && index === 2 && !closed && !(payMode.isError || payMode.data?.mode === "contact") ? t.payLine : a }));
  const roles = pitch ? STORE_ROLES.filter(role => pitch.roles.includes(role.id)) : [];
  const sectors = pitch ? STORE_SECTORS.filter(sector => pitch.sectors.includes(sector.id)) : [];
  const steps = !pitch ? [] : page ? page.steps[lang] : pitch.how.map(step => say(step, lang));

  // «الوردية الحية» (owner's choice, 2026-12-22, liveShift.css), the same navy night as the store; the page template of 2026-12-23 in productPage.css.
  return (
    <DirectionProvider direction="a">
      <main className="store-live pd-page min-h-screen" data-family={offer ? familyOf(offer.id) : undefined}>
        <header className="sl-top"><div className="sl-wrap">
          <Link href="/" aria-label={t.home} className="sl-brand"><img src="/brand/icon-primary.svg" alt="" width={36} height={36} /><span dir="ltr">Dashio</span></Link>
          <div className="sl-actions"><LanguageToggle dark /><StoreAccountButton myWorkspace={t.myWorkspace} signIn={t.signIn} /></div>
        </div><StoreNav section={offer ? sectionOf(offer.id) : null} /></header>
        {!offer || !pitch ? <div className="sl-wrap sl-sec"><Link href="/products" className="sl-crumb">{t.all}</Link><p role="alert" className="sl-h2-line">{t.missing}</p><Link href="/products" className="sl-btn sl-btn-main" style={{ marginTop: 20 }} data-cta="back-to-store">{t.all}</Link></div> : (
          <>
            {/* the result first, then the product's name and brand, its price, the one action and its proof: a moving picture of its own work */}
            {/* owner, 2026-12-23 22:05: an offer not listed (STORE_LISTED) keeps its page for a direct link, says it is being tested, and leads to what is listed */}
            {/* a done-for-you service is not a tool under test: it is ordered from its form on the services pages, one press from here (owner, 2026-12-24) */}
            {unlisted ? (
              <section className="sl-wrap" data-section="testing" style={{ paddingTop: 16 }}>
                <div className="sl-panel"><p className="sl-h2-line" style={{ marginTop: 0 }}><b>{offer.kind === "soon" ? `${u.soonReady}. ${u.soonLine}` : tool ? t.testing : t.testingPlatform}</b></p>
                </div>
              </section>
            ) : null}
            <section className="sl-hero pd-hero" data-section="offer-hero" data-product={offer.id} data-family={familyOf(offer.id)} data-stage={hasScene(offer.id) || hasStage(offer.id) ? "" : undefined}><div className="sl-wrap">
              <div className="pd-hero-text">
                <div className="sl-kicker"><ProductGlyph id={offer.id} size="lg" /><BrandMark brand={offer.brand} language={language} /><ReadinessBadge offer={offer} language={language} /></div>
                <StoreTitle className="sl-h1">{say(pitch.outcome, lang)}</StoreTitle>
                {pitch.covers ? <p className="sl-lead" data-covers>{say(pitch.covers, lang)}</p> : null}
                <p className="sl-lead" data-name>{name}{product ? ` · ${t.buyer}: ${product.buyer[lang]}` : ""}</p>
                <div className="pd-price"><OfferPrice offer={offer} rows={rows} language={language} prices={prices.isError ? "failed" : prices.isPending ? "loading" : "ready"} /></div>
                {/* coordinator, 2026-12-25: what starting the week takes is said before the button, not after the press */}
                {trying ? <p className="sl-fine" data-needs-account>{W.account[lang]}</p> : null}
                {ctas}
                {facts.length ? <ul className="pd-facts" data-section="hero-facts">{facts.map(fact => <li key={fact}>{check}<span>{fact}</span></li>)}</ul> : null}
                {/* coordinator 2026-12-25: near the start, exactly what it takes, what it doesn't check, and where the files go (server/zatcaTry.ts) */}
                {tool && PAGE_GATE[tool.id] ? <p className="sl-fine" data-try-line>{XML_TRY_LINE[lang]}</p> : null}
                {pitch.limits && pitch.readiness !== "live" ? <p className="sl-fine" data-limits><b>{t.limits}: </b>{say(pitch.limits, lang)}</p> : null}
              </div>
              {hasScene(offer.id) ? (Scene ? <Scene /> : null) : hasStage(offer.id) ? <ProductStage id={offer.id} /> : null}
            </div></section>
            <div className="sl-wrap pd-body">
              {/* today against tomorrow: the problem the buyer lives with, then what the offer does about it */}
              <div className="pd-ba">
                <section className="sl-panel pd-before" aria-label={t.problem}><span className="pd-eyebrow">{u.before}</span><h2 className="sl-h2 pd-h2">{t.problem}</h2><p className="sl-h2-line">{product ? product.problem[lang] : say(pitch.problem, lang)}</p></section>
                <span className="pd-arrow" aria-hidden="true"><svg width="28" height="28" viewBox="0 0 28 28"><path d="M6 14h16M15 7l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
                <section className="sl-panel pd-after" aria-label={t.solution}><span className="pd-eyebrow">{u.after}</span><h2 className="sl-h2 pd-h2">{t.solution}</h2><p className="sl-h2-line">{page ? page.solution[lang] : say(pitch.solution, lang)}</p></section>
              </div>
              {panel(t.outputs, <ul className="pd-outputs">{pitch.outputs.map((output, index) => <li key={output.en}><span className="pd-out-head">{check}<span className="pd-num" dir="ltr">{String(index + 1).padStart(2, "0")}</span></span><span>{say(output, lang)}</span></li>)}</ul>, { "data-section": "outputs" })}
              {panel(t.how, <ol className="pd-how">{steps.map((step, index) => <li key={step}><span className="pd-step-n" aria-hidden="true">{index + 1}</span><small>{u.step} {index + 1}</small><span>{step}</span></li>)}</ol>)}
              {/* a real preview only where the product was tested; a package keeps its labelled made-up sample */}
              {pitch.preview === "zero-data-entry-example" ? <><ZeroDataEntryExample /><ZeroDataEntryScope /></> : null}
              {pitch.preview === "money-screens" ? panel(t.preview, (
                <figure className="mt-4 flex flex-col gap-2" data-preview="money-screens">
                  {lang === "ar"
                    ? <picture><source media="(max-width: 640px)" srcSet="/store/previews/money-report-mobile.webp" /><img src="/store/previews/money-report-desktop.webp" alt={t.previewMoney} width={1200} height={750} loading="lazy" className="pd-shot h-auto w-full" /></picture>
                    : <picture><source media="(max-width: 640px)" srcSet="/store/previews/money-report-mobile-en.webp" /><img src="/store/previews/money-import-desktop-en.webp" alt={t.previewMoney} width={1200} height={750} loading="lazy" className="pd-shot h-auto w-full" /></picture>}
                  <figcaption className="sl-fine">{t.previewMoney}</figcaption>
                </figure>
              )) : null}
              {pitch.preview === "invest-report" ? panel(t.preview, (
                <div className="mt-3 flex flex-col items-start gap-3" data-preview="invest-report"><p className="sl-h2-line">{t.previewInvest}</p><a className={SECONDARY} href={`/store/samples/dashio-invest-sample-${lang === "ar" ? "ar" : "en"}.pdf`} target="_blank" rel="noopener" data-cta="sample-report">{t.openSample}</a></div>
              )) : null}
              {product && page ? (
                <Card as="section" className="sl-panel" aria-label={t.sample} data-sample="illustrative">
                  <h2 className="sl-h2 pd-h2">{t.sample}: {page.sample.title[lang]}</h2>
                  <p role="note" className="mt-2 rounded-lg bg-warning-soft p-2 text-xs font-semibold text-warning-soft-foreground">{t.sampleLabel}</p>
                  <TableScroll label={page.sample.title[lang]} className="mt-3"><table className="pd-table w-full text-sm"><thead><tr>{page.sample.columns[lang].map(column => <th key={column} className="p-2 text-start">{column}</th>)}</tr></thead><tbody>{page.sample.rows.map(row => <tr key={row.join("|")}>{row.map((cell, index) => <td key={index} className="p-2" dir="ltr">{cell}</td>)}</tr>)}</tbody></table></TableScroll>
                </Card>
              ) : null}
              {page?.videoUrl ? panel(t.video, <video className="mt-2 w-full rounded-lg" src={page.videoUrl} controls preload="none" />) : null}
              {/* who it is for: the page's own words where it has them, and always the roles and sectors the store files it under */}
              {panel(t.audience, <>
                {pitch.audience ? <p className="sl-h2-line">{say(pitch.audience, lang)}</p> : null}
                {roles.length || sectors.length ? <div className="pd-who">
                  <div><h3>{u.forRoles}</h3><ul className="sl-facts">{roles.map(role => <li key={role.id}>{say(role.title, lang)}</li>)}</ul></div>
                  <div><h3>{u.forSectors}</h3><ul className="sl-facts">{sectors.map(sector => <li key={sector.id}>{say(sector.title, lang)}</li>)}</ul></div>
                </div> : null}
              </>, { "data-section": "audience" })}
              {product ? panel(t.inside, <ul className="sl-facts" style={{ marginTop: 16 }}>{modulesOf(product.code).map(module => <li key={module.id}>{module.name[lang]}</li>)}</ul>) : null}
              {tool ? (
                <section className={`sl-panel pd-trial${inBrowser || closed ? " pd-trial-solo" : ""}`} aria-label={t.trialTitle} data-section="trial">
                  {inBrowser || closed || PAGE_GATE[tool.id] ? null : <TrialClock caption={weekTrial ? u.trialClock : u.trialMinutes} {...(weekTrial ? { daysLeft: 7 } : { minutesLeft: 30 })} />}
                  <div><h2 className="sl-h2 pd-h2">{t.trialTitle}</h2>{closed ? <OwnFileClosed tool={tool.id} example={false} framed={false} /> : <><p className="sl-h2-line">{PAGE_GATE[tool.id] ? XML_FACTS[lang][0] : trying ? W.rules[lang] : free ? FREE_TRY_WORDS.line[lang] : held && inBrowser ? t.trialLineHeld : once ? O.trial : inBrowser ? t.trialLineBrowser : weekTrial ? t.trialLineWeek : t.trialLine}</p>{primary ? <div className="sl-ctas">{primary}</div> : null}</>}</div>
                </section>
              ) : offer.kind === "service" ? <BeforeOrder action={primary} /> : null}
              {/* the price, and how buying works today, said plainly */}
              {tool && pitch?.readiness === "preview" ? <section className="sl-buy" aria-label={t.price} data-price="soon"><div><h2 className="sl-h2">{t.price}</h2><p style={{ marginTop: 10 }}>{t.soonSale}</p></div></section>
                : tool ? <ToolPrice tool={tool.id} language={language} title={closed || held || trying ? t.priceOpen : t.price} pending={held || trying ? t.pendingHeld : closed ? t.pendingOpen : t.pending} failed={t.priceError} vat={t.vat} lang={lang} />
                : product ? (
                  <section className="sl-buy" aria-label={t.price} data-price="quote">
                    <div><h2 className="sl-h2">{t.price}</h2><p style={{ marginTop: 10 }}>{t.quote}</p><h3 style={{ marginTop: 18, fontWeight: 700 }}>{t.buying}</h3><p style={{ marginTop: 4 }}>{t.buyingLine}</p></div>
                    <div className="sl-ctas" style={{ marginTop: 0, flexDirection: "column" }}><button type="button" className={PRIMARY} onClick={() => { keep(product.code); toAccount(); }}>{t.start}</button></div>
                  </section>
                ) : offer.brand === "TASLEEM" ? (
                  <section className="sl-buy" aria-label={t.price} data-price="tasleem">
                    <div><h2 className="sl-h2">{t.price}</h2><p style={{ marginTop: 10 }} data-money-price={offer.id === "TSL-MONEY" ? "" : undefined}>{offer.id === "TSL-MONEY" ? t.moneyPrice : t.tasleemPrice}</p></div>
                    <div className="sl-ctas" style={{ marginTop: 0, flexDirection: "column" }}><a className={SECONDARY} href={tasleemPricing(lang)} rel="noopener" data-cta="tasleem-pricing">{t.tasleemPriceLink}</a></div>
                  </section>
                ) : offer.kind === "service" ? <ToolPrice sku={offer.id} language={language} title={t.price} pending={t.pending} failed={t.priceError} vat={t.vat} lang={lang} /> : null}
              {tool && trying ? <section className="sl-panel" id="lead" data-sale="not-open" aria-label={W.title[lang]}><h2 className="sl-h2 pd-h2">{W.title[lang]}</h2><p className="sl-h2-line">{W.line[lang]}</p><LeadForm product={tool.id} compact heading="h3" saleClosed bare /></section> : null}
              {/* a tool closed to the buyer's own file (OWN_FILE_CLOSED) is not sold: no payment panel, only its example and the contact form above; the server refuses too */}
              {held && tool ? <OwnFileClosed tool={tool.id} held price={<OfferPrice vatFirst offer={offer} rows={rows} language={language} prices={prices.isError ? "failed" : prices.isPending ? "loading" : "ready"} />} /> : null}
              {once && tool ? panel(O.title, <><ol className="pd-how" data-payment="transfer-once">{O.steps.map((step, index) => <li key={step}><span className="pd-step-n" aria-hidden="true">{index + 1}</span><small>{u.step} {index + 1}</small><span>{step}</span></li>)}</ol><div className="mt-3"><LeadForm product={tool.id} compact heading="h3" says={O.form} /></div><ToolRefundNote /></>, { id: "buy" }) : null}
              {offer.brand === "DASHIO" && ((offer.kind === "tool" && pitch?.readiness !== "preview" && !closed && !held && !trying && !once)) ? panel(t.payNow, offer.kind === "tool" && (payMode.isError || payMode.data?.mode === "contact") ? <div className="mt-3"><ContactToBuy product={offer.id} /></div> : <><p className="sl-h2-line" data-payment={PAYMENT.online ? "online" : "on_request"}>{t.payLine}</p>{PAYMENT.online ? null : <><div className="mt-3"><LeadForm product={offer.id} heading="h3" /></div><div className="sl-ctas"><button type="button" className={SECONDARY} data-cta="request-subscription" onClick={toAccount}>{t.requestSub}</button></div></>}<ToolRefundNote /></>, { id: "buy" }) : null}
              {offer.kind === "service" ? panel(t.howPay, <><p className="sl-h2-line" data-payment="after-agreement">{u.faqService[2][1]}</p><div className="sl-ctas">{primary}</div><ServiceRefundNote /></>, { id: "buy" }) : null}
              {/* the owner's free-access codes (/redeem) open DASHIO tools only, never one closed to buyers' own files */}
              {offer.brand === "DASHIO" && offer.kind === "tool" && pitch?.readiness !== "preview" && !closed && !held ? <p className="sl-fine"><Link href="/redeem" data-cta="have-code" className="inline-flex min-h-11 items-center underline">{t.haveCode}</Link></p> : null}
              {/* owner's order V6 (2026-12-23): what happens after paying, on every offer for sale; never on a tool closed to the buyer's own data, which nobody can buy today */}
              {forSale(offer) && !closed && !held && !trying ? <AfterPayment offer={offer} /> : null}
              {offer.brand === "DASHIO" && (offer.kind === "tool" || offer.kind === "service") ? null : <section className="sl-panel" id="lead" data-section="lead"><LeadForm product={offer.id} /></section>}
              {product ? <p className="sl-fine">{t.serviceLine}</p> : null}
              {product ? panel(t.upgrade, <><p className="sl-h2-line">{t.upgradeLine}</p><ul className="sl-facts" style={{ marginTop: 16 }}>{PRODUCTS.filter(other => other.code !== product.code).map(other => <li key={other.code}><Link href={productPath(other.code)} data-cta="upgrade">{other.name[lang]}</Link></li>)}</ul></>) : null}
              {faq.length ? panel(t.faq, <dl className="pd-faq">{faq.map(item => <div key={item.q}><dt>{item.q}</dt><dd>{item.a}</dd></div>)}</dl>, { "data-section": "faq" }) : null}
              <SimilarOffers offer={offer} offers={offers} rows={rows} prices={prices.isError ? "failed" : prices.isPending ? "loading" : "ready"} />
              {/* the closing band: the same one action, once the buyer has read the page */}
              {/* what can be tried today, for the offers whose check is not finished: below the page's own words, because on a phone this list alone filled two
                  screens before the product's name, and its longest names ran past the edge */}
              {unlisted ? <section className="sl-panel pd-elsewhere" data-section="elsewhere"><h2 className="sl-h2 pd-h2">{t.testingNow}</h2>
                <div className="sl-ctas">{STORE_LISTED.map(id => { const listed = offers.find(other => other.id === id); return listed?.kind === "tool" ? <Link key={id} href={offerPath(listed, lang)} className="sl-btn sl-btn-ghost" data-cta="listed-tool">{listed.name ? (listed.name[lang] ?? say(listed.name, lang)) : id}</Link> : null; })}<Link href="/products#store-custom" className="sl-btn sl-btn-main" data-cta="custom-tool">{t.testingCustom}</Link></div>
              </section> : null}
              <section className="pd-close" aria-label={offer.kind === "soon" ? u.soonReady : u.ready} data-section="close">
                <div><h2 className="sl-h2 pd-h2">{offer.kind === "soon" ? u.soonReady : u.ready}</h2><p>{offer.kind === "soon" ? u.soonLine : u.readyLine}</p></div>
                {offer.kind === "soon" ? <div className="sl-ctas"><Link href="/products" className={PRIMARY} data-cta="back-to-store">{t.all}</Link></div> : ctas}
              </section>
              <SectionWalk offer={offer} offers={offers} />
            </div>
            {primary ? <div className="sl-mbar" data-shown={barShown ? "" : undefined}>{primary}</div> : null}
          </>
        )}
        <footer className="sl-foot"><div className="sl-wrap">DASHIO · <PoliciesLink /></div></footer>
      </main>
    </DirectionProvider>
  );
}

// 2026-12-23 (owner: «شكل احترافي لكل خدمة كما في موظف المستندات، ولا أقبل إلا بأعلى من هذا المستوى»): the words the page template adds for every offer.
// One template for every offer: Arabic, English and Urdu.
const PAGE_WORDS = { ar: { before: "اليوم", after: "مع المنتج", forRoles: "الأدوار", forSectors: "القطاعات", ready: "جاهز للبدء؟", readyLine: "ابدأ من هنا، وكل خطوة بعدها مكتوبة في هذه الصفحة.", soonReady: "هذا المنتج قيد البناء", soonLine: "لا يُجرّب ولا يُباع حتى يكتمل. تصفّح الحلول الجاهزة اليوم.", step: "الخطوة", trialClock: "أيام تجربة", trialMinutes: "دقيقة تجربة",
      exportHeld: "حين يُفتح البيع. التجربة على أرقامك مفتوحة الآن مجاناً.", payHeld: "لا تدفع شيئاً اليوم. البيع لم يُفتح بعد، فاترك بريدك ونخبرك حين يُفتح.", facts: { ownFigures: "تجربة مجانية على أرقامك", exampleOnly: "مثال جاهز على بيانات اصطناعية", closedSoon: "التجربة على ملفك بعد مراجعة الدقة", week: "تجربة أسبوع حتى 25 ملفاً", minutes: "تجربة 30 دقيقة على ملفك", preview: "معاينة قبل الإطلاق", noCard: "بلا بطاقة ولا خصم تلقائي", export: "التصدير بعد الاشتراك", expert: "ننجزها لك ونسلّمك الملف", scope: "نتفق على النطاق والموعد أولاً", approved: "سعر معتمد قبل الضريبة", onTasleem: "يعمل على منصة تسليم", tasleemSub: "ضمن اشتراك تسليم", synthetic: "معاينة ببيانات اصطناعية", companyTrial: "تجربة للشركة", onQuote: "عرض سعر حسب حجم شركتك", activated: "يفعّله فريق داشيو بعد الاتفاق", building: "قيد البناء", notSold: "لا يُباع بعد", example: "تجربة فورية على مثال جاهز", inBrowser: "الحساب يجري في متصفحك", fullAfter: "الحفظ والتصدير بعد الشراء", bilingual: "يقرأ العربية والإنجليزية" },
      faqBrowser: [["هل أحتاج حساباً أو بطاقة لأجرّب؟", "لا. تفتح الأداة مباشرة على بيانات مثال، بلا تسجيل ولا بطاقة ولا مدة محددة."], ["متى أستطيع الحفظ والتصدير؟", "بعد الشراء. سجّل الدخول بالبريد الذي اشتريت به، فتُفتح النسخة الكاملة داخل الأداة."], ["كيف أدفع اليوم؟", ""], ["هل يستخدم ذكاءً اصطناعياً؟", "يحلل بقواعد وإحصاءات واضحة داخل متصفحك، وليس نموذج ذكاء اصطناعي لغوياً، ولا تُرسل بياناتك إلى أي جهة."]],
      faqClosed: [["هل أستطيع تجربة الأداة على ملفي الآن؟", "ليس بعد. نراجع دقة الأداة على ملفات أكثر، ونفتح التجربة على ملفك قريباً. اترك بريدك في النموذج ونخبرك."], ["هل أحتاج حساباً أو بطاقة لأرى المثال؟", "لا. المثال مفتوح للجميع، على بيانات اصطناعية، بلا تسجيل ولا بطاقة."]] as [string, string][],
      faqTool: [["هل أحتاج بطاقة لأجرّب؟", "لا. التجربة بلا بطاقة ولا خصم تلقائي، وهي تجربة واحدة لكل شخص لهذه الأداة."], ["متى أستطيع التصدير؟", "في التجربة تشاهد النتيجة فقط. التصدير والتنزيل يُفتحان بعد دفع يؤكده الخادم."], ["كيف أدفع اليوم؟", `الدفع بالبطاقة لم يُفتح بعد، فراسلنا على TikTok ${STORE_CONTACT.inText} أو من «الدعم» أو اترك بريدك في «اطلب تواصلاً الآن»، ونرتّب اشتراكك معك. لا يُفتح التصدير قبل تأكيد الدفع.`]],
      faqService: [["كيف أطلب الخدمة؟", "اضغط «اطلب الخدمة» واملأ بضع خانات. لا تحتاج حساباً ولا تدفع شيئاً الآن."], ["متى أستلم؟", "نتفق معك على النطاق والموعد قبل أن نبدأ، ثم تستلم الملف."], ["كيف أدفع؟", "بتحويل بنكي بعد أن نتفق كتابةً على النطاق والموعد، ثم نبدأ العمل. لا تحوّل شيئاً قبل هذا الاتفاق."]],
      faqTasleem: [["أين أستخدمه؟", "على منصة تسليم، بحساب شركتك هناك. هذه الصفحة تعرّفك به."], ["كيف أبدأ؟", "من زر البدء في أعلى الصفحة، وهو يفتح صفحة تسليم المناسبة."], ["أين الأسعار؟", "على موقع تسليم، في صفحة الأسعار."]],
      faqPackage: [["كم السعر؟", "باقات الشركات بعرض سعر حسب حجم الشركة ومشاريعها، ولا تُعرض بمبلغ ثابت."], ["كيف أبدأ؟", "تبدأ الشركة بتجربة، ويفعّل فريق داشيو الاشتراك بعد الاتفاق."], ["هل أجمعه مع منتج آخر؟", "نعم، في اشتراك واحد."]],
      faqSoon: [["متى يتوفر؟", "لم يُحدَّد موعد بعد. لا يُجرّب ولا يُباع حتى يكتمل."]],
    }, en: { before: "Today", after: "With the product", forRoles: "Roles", forSectors: "Sectors", ready: "Ready to start?", readyLine: "Start here; every step after it is written on this page.", soonReady: "This product is being built", soonLine: "It can't be tried or bought until it is ready. Browse what is ready today.", step: "Step", trialClock: "trial days", trialMinutes: "trial minutes",
      exportHeld: "When sale opens. The try-out on your own figures is open now, free.", payHeld: "There is nothing to pay today. Sale has not opened yet; leave your e-mail and we will tell you when it does.", facts: { ownFigures: "Free to try on your own figures", exampleOnly: "A ready example on made-up data", closedSoon: "Trial on your file after the accuracy check", week: "One-week trial, up to 25 files", minutes: "30-minute trial on your file", preview: "Preview before launch", noCard: "No card, no automatic charge", export: "Export once subscribed", expert: "Done for you, delivered as a file", scope: "Scope and date agreed first", approved: "Approved price before VAT", onTasleem: "Runs on the TASLEEM platform", tasleemSub: "Part of a TASLEEM subscription", synthetic: "Preview on synthetic data", companyTrial: "Company trial", onQuote: "Priced on quote for your size", activated: "Activated by the DASHIO team once agreed", building: "Being built", notSold: "Not on sale yet", example: "Try it at once on a ready example", inBrowser: "Runs in your browser", fullAfter: "Save and export after you buy", bilingual: "Reads Arabic and English" },
      faqBrowser: [["Do I need an account or a card to try it?", "No. The tool opens straight away on example data, with no sign-up, no card and no time limit."], ["When can I save and export?", "After you buy. Sign in with the e-mail you bought with, and the full version opens inside the tool."], ["How do I pay today?", ""], ["Does it use AI?", "It analyses with clear rules and statistics inside your browser, not a language AI model, and your data is sent nowhere."]],
      faqClosed: [["Can I try the tool on my own file now?", "Not yet. We are checking its accuracy on more files, and will open the trial on your own file soon. Leave your e-mail in the form and we will tell you."], ["Do I need an account or a card to see the example?", "No. The example is open to everyone, on made-up data, with no sign-up and no card."]] as [string, string][],
      faqTool: [["Do I need a card to try it?", "No. The trial takes no card and makes no automatic charge, and it is one trial per person for this tool."], ["When can I export?", "During the trial you see the result only. Export and download open after a payment the server confirms."], ["How do I pay today?", `Card payment is not open yet, so message us on TikTok ${STORE_CONTACT.inText} or through Support, or leave your e-mail under «Ask us to contact you», and we arrange your subscription with you. Export stays closed until the payment is confirmed.`]],
      faqService: [["How do I order it?", "Press the order button and fill in a few fields. No account, and nothing to pay now."], ["When do I receive it?", "We agree the scope and the date with you before we start, then you receive the file."], ["How do I pay?", "By bank transfer, after we agree the scope and the date in writing, and then the work starts. Transfer nothing before that agreement."]],
      faqTasleem: [["Where do I use it?", "On the TASLEEM platform, with your company's account there. This page introduces it."], ["How do I start?", "From the start button at the top of this page; it opens the right TASLEEM page."], ["Where are the prices?", "On TASLEEM's site, on its pricing page."]],
      faqPackage: [["What does it cost?", "Company packages are priced on quote, by the size of the company and its projects, not at a fixed amount."], ["How do I start?", "A company starts with a trial, and the DASHIO team activates the subscription once agreed."], ["Can I combine it with another product?", "Yes, in one subscription."]],
      faqSoon: [["When will it be available?", "No date is set yet. It can't be tried or bought until it is ready."]],
    }, ur: { before: "آج", after: "پروڈکٹ کے ساتھ", forRoles: "کردار", forSectors: "شعبے", ready: "شروع کرنے کو تیار؟", readyLine: "یہاں سے شروع کریں؛ اس کے بعد کا ہر قدم اسی صفحے پر لکھا ہے۔", soonReady: "یہ پروڈکٹ زیر تعمیر ہے", soonLine: "تیار ہونے تک نہ اسے آزمایا جا سکتا ہے نہ خریدا جا سکتا ہے۔ آج تیار حل دیکھیں۔", step: "قدم", trialClock: "ٹرائل کے دن", trialMinutes: "ٹرائل کے منٹ",
      exportHeld: "فروخت شروع ہونے پر۔ اپنے اعداد پر ٹرائل ابھی مفت کھلا ہے۔", payHeld: "آج کچھ ادا نہیں کرنا۔ فروخت ابھی شروع نہیں ہوئی؛ اپنی ای میل چھوڑیں، شروع ہونے پر ہم بتائیں گے۔", facts: { ownFigures: "اپنے اعداد پر مفت آزمائیں", exampleOnly: "فرضی ڈیٹا پر تیار مثال", closedSoon: "درستگی کی جانچ کے بعد آپ کی فائل پر ٹرائل", week: "ایک ہفتے کا ٹرائل، 25 فائلوں تک", minutes: "آپ کی فائل پر 30 منٹ کا ٹرائل", preview: "لانچ سے پہلے جھلک", noCard: "کوئی کارڈ نہیں، کوئی خودکار کٹوتی نہیں", export: "سبسکرپشن کے بعد ایکسپورٹ", expert: "ہم کرتے ہیں اور فائل دیتے ہیں", scope: "دائرہ اور تاریخ پہلے طے", approved: "VAT سے پہلے منظور شدہ قیمت", onTasleem: "تسلیم پلیٹ فارم پر چلتا ہے", tasleemSub: "تسلیم سبسکرپشن کا حصہ", synthetic: "فرضی ڈیٹا پر جھلک", companyTrial: "کمپنی کا ٹرائل", onQuote: "آپ کے حجم کے مطابق قیمت", activated: "معاہدے کے بعد داشیو ٹیم فعال کرتی ہے", building: "زیر تعمیر", notSold: "ابھی فروخت نہیں", example: "تیار مثال پر فوری ٹرائل", inBrowser: "حساب آپ کے براؤزر میں", fullAfter: "خریداری کے بعد محفوظ اور ایکسپورٹ", bilingual: "عربی اور انگریزی پڑھتا ہے" },
      faqBrowser: [["کیا آزمانے کے لیے اکاؤنٹ یا کارڈ چاہیے؟", "نہیں۔ ٹول سیدھا مثالی ڈیٹا پر کھلتا ہے، بغیر سائن اپ، کارڈ یا وقت کی حد کے۔"], ["میں محفوظ اور ایکسپورٹ کب کر سکتا ہوں؟", "خریداری کے بعد۔ اسی ای میل سے سائن ان کریں جس سے خریدا، تو ٹول میں مکمل ورژن کھل جاتا ہے۔"], ["آج ادائیگی کیسے کروں؟", ""], ["کیا یہ AI استعمال کرتا ہے؟", "یہ آپ کے براؤزر میں واضح اصولوں اور شماریات سے تجزیہ کرتا ہے، لسانی AI ماڈل نہیں، اور آپ کا ڈیٹا کہیں نہیں بھیجا جاتا۔"]],
      faqClosed: [["کیا میں ابھی اپنی فائل پر ٹول آزما سکتا ہوں؟", "ابھی نہیں۔ ہم مزید فائلوں پر اس کی درستگی جانچ رہے ہیں، اور جلد آپ کی اپنی فائل پر ٹرائل کھولیں گے۔ فارم میں اپنی ای میل چھوڑیں، ہم آپ کو بتائیں گے۔"], ["کیا مثال دیکھنے کے لیے اکاؤنٹ یا کارڈ چاہیے؟", "نہیں۔ مثال سب کے لیے کھلی ہے، فرضی ڈیٹا پر، بغیر سائن اپ اور کارڈ کے۔"]] as [string, string][],
      faqTool: [["کیا آزمانے کے لیے کارڈ چاہیے؟", "نہیں۔ ٹرائل میں نہ کارڈ ہے نہ خودکار کٹوتی، اور اس ٹول کا ہر شخص کے لیے ایک ٹرائل ہے۔"], ["میں ایکسپورٹ کب کر سکتا ہوں؟", "ٹرائل میں آپ صرف نتیجہ دیکھتے ہیں۔ ایکسپورٹ اور ڈاؤن لوڈ سرور کی تصدیق شدہ ادائیگی کے بعد کھلتے ہیں۔"], ["آج ادائیگی کیسے کروں؟", `کارڈ سے ادائیگی ابھی نہیں کھلی، اس لیے TikTok ${STORE_CONTACT.inText} پر یا سپورٹ سے پیغام بھیجیں، یا «رابطے کی درخواست کریں» میں اپنی ای میل چھوڑیں، اور ہم آپ کے ساتھ آپ کی سبسکرپشن طے کر دیں گے۔ ادائیگی کی تصدیق تک ایکسپورٹ بند رہتا ہے۔`]],
      faqService: [["سروس کیسے مانگوں؟", "آرڈر کا بٹن دبائیں اور چند خانے پُر کریں۔ اکاؤنٹ کی ضرورت نہیں، اور ابھی کوئی ادائیگی نہیں۔"], ["مجھے کب ملے گی؟", "شروع کرنے سے پہلے ہم آپ کے ساتھ دائرہ اور تاریخ طے کرتے ہیں، پھر آپ کو فائل ملتی ہے۔"], ["ادائیگی کیسے کروں؟", "بینک ٹرانسفر سے، جب دائرہ اور تاریخ تحریری طور پر طے ہو جائے، پھر کام شروع ہوتا ہے۔ اس سے پہلے کچھ ٹرانسفر نہ کریں۔"]],
      faqTasleem: [["میں اسے کہاں استعمال کروں؟", "تسلیم پلیٹ فارم پر، وہاں اپنی کمپنی کے اکاؤنٹ سے۔ یہ صفحہ اس کا تعارف ہے۔"], ["میں کیسے شروع کروں؟", "صفحے کے اوپر شروع کرنے کے بٹن سے؛ یہ تسلیم کا متعلقہ صفحہ کھولتا ہے۔"], ["قیمتیں کہاں ہیں؟", "تسلیم کی سائٹ پر، اس کے قیمتوں کے صفحے پر۔"]],
      faqPackage: [["اس کی قیمت کیا ہے؟", "کمپنی پیکجز کی قیمت کمپنی اور اس کے منصوبوں کے حجم کے مطابق طے ہوتی ہے، مقررہ رقم پر نہیں۔"], ["میں کیسے شروع کروں؟", "کمپنی ٹرائل سے شروع کرتی ہے، اور معاہدے کے بعد داشیو ٹیم سبسکرپشن فعال کرتی ہے۔"], ["کیا اسے کسی اور پروڈکٹ کے ساتھ جمع کر سکتا ہوں؟", "ہاں، ایک سبسکرپشن میں۔"]],
      faqSoon: [["یہ کب دستیاب ہوگا؟", "ابھی کوئی تاریخ طے نہیں۔ تیار ہونے تک نہ اسے آزمایا جا سکتا ہے نہ خریدا جا سکتا ہے۔"]],
    } };

// Live check 2026-12-22: the store showed the owner's approved prices (store_prices, «اعتمد الأسعار» 21-12) while this page still said «awaiting approval».
// A tool's page reads the same server prices as the store (storeCommerce.storefront) and shows every price that covers this tool (or the one service SKU);
// with none, it keeps the pending line. A checkout still never takes a number from a page: the server computes it again.
function ToolPrice({ tool, sku, language, title, pending, failed, vat, lang }: { tool?: string; sku?: string; language: Language; title: string; pending: string; failed: string; vat: string; lang: CatalogLanguage }) {
  const query = trpc.storeCommerce.storefront.useQuery(undefined, { staleTime: 60_000 });
  const items = forBuyers({ items: query.data?.items ?? [] }).items.filter(item => item.amountHalalas !== null && (sku ? item.sku === sku : item.tools.includes(tool as string)));
  // a failed read is never shown as «awaiting approval»: the visitor is told it could not be loaded and where the price is
  // and a price still on its way is never «awaiting approval» either (the buyer check, 2026-12-23: that line showed for a second before every price)
  const state = query.isError ? "error" : items.length ? "live" : query.isPending ? "loading" : "pending";
  return (
    <section className="sl-buy" aria-label={title} data-price={state} data-section="price">
      <div>
        <h2 className="sl-h2">{title}</h2>
        {state === "error" ? <p role="status" style={{ marginTop: 10 }}>{failed}</p> : state === "loading" ? <p aria-busy="true" style={{ marginTop: 10, minHeight: 28 }} /> : state === "pending" ? <p style={{ marginTop: 10 }}>{pending}</p> : (
          <ul className="sl-prices">
            {items.map(item => {
              const net = item.offer ? (item.offer.netHalalas as number) : (item.amountHalalas as number);
              const tax = item.offer ? item.offer.netVatHalalas : (item.vatHalalas as number);
              return <li key={item.sku} data-price={item.sku}><span>{priceName(item.name, lang)}</span><span><b>{storeMoney(net, language)}</b> <small>{unitLabel(item.unit, language)} · {vat} {storeMoney(tax, language)}</small> <span data-with-vat>{withVat(net, language, tax)}</span></span></li>;
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
