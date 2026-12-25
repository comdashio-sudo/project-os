import type { ServiceWords } from "./storeServices";

// The worked sample of «your website or app tested» (owner's order GPT-V8-AI-SERVICES): our own store, walked as a buyer on 25 December 2026. Five faults of that
// report, each with its picture before and after we fixed it (client/public/store/samples/website-test/). The figures are the report's own. No customer's site.
const w = (ar: string, en: string, ur: string): ServiceWords => ({ ar, en, ur });

export const SITE_TEST_REPORT = { path: "/store/samples/website-test-report.pdf", pages: 54, faults: 16, conflicts: 17 } as const;
export type SiteFault = { id: "button" | "result" | "comma" | "error" | "edge"; name: ServiceWords; saw: ServiceWords; cost: ServiceWords; fix: ServiceWords };
export const siteFaultPicture = (id: SiteFault["id"], fixed: boolean) => `/store/samples/website-test/${id}-${fixed ? "after" : "before"}.webp`;
export const SITE_FAULTS: readonly SiteFault[] = [
  { id: "button", name: w("لا زر في أول شاشة", "No button on the first screen", "پہلی اسکرین پر کوئی بٹن نہیں"),
    saw: w("على الجوال أخذ الرسم مكان الزر. يقرأ الزائر العنوان والسعر، ولا يجد ما يضغطه.", "On a phone the picture took the button's place. The visitor reads the title and the price and finds nothing to press.", "موبائل پر تصویر نے بٹن کی جگہ لے لی۔ وزیٹر عنوان اور قیمت پڑھتا ہے مگر دبانے کو کچھ نہیں ملتا۔"),
    cost: w("زائر الإعلان يقرر من أول شاشة، وما تحتها يراه عدد أقل.", "A visitor from an ad decides on the first screen. Fewer people see what is below it.", "اشتہار سے آنے والا پہلی اسکرین پر فیصلہ کرتا ہے۔ نیچے کا حصہ کم لوگ دیکھتے ہیں۔"),
    fix: w("الزر تحت السعر مباشرة، والرسم بعده.", "The button right under the price, and the picture after it.", "بٹن قیمت کے فوراً نیچے، اور تصویر اس کے بعد۔") },
  { id: "result", name: w("وعد برقم، ومكانه فارغ", "A figure promised, its place empty", "عدد کا وعدہ، جگہ خالی"),
    saw: w("تبويب الربح يعد بأن ترى كم يبقى لك، وتحته مساحة فارغة.", "The profit tab promises to show what you keep. Below it there is an empty space.", "منافع کا ٹیب وعدہ کرتا ہے کہ آپ دیکھیں گے کیا بچتا ہے، اور نیچے خالی جگہ ہے۔"),
    cost: w("الأداة تبيع رقماً واحداً، والزائر لا يراه قبل ضغطة أخرى.", "The tool sells one figure, and the visitor does not see it without another press.", "ٹول ایک ہی عدد بیچتا ہے، اور وزیٹر اسے ایک اور بار دبائے بغیر نہیں دیکھتا۔"),
    fix: w("الحساب ظاهر في مكانه: من كل 100 يبقى 9.15.", "The sum shown in its place: of every 100, 9.15 is left.", "حساب اپنی جگہ پر نظر آتا ہے: ہر 100 میں سے 9.15 بچتے ہیں۔") },
  { id: "comma", name: w("الحاسبة ترفض 1,380", "The calculator refuses 1,380", "کیلکولیٹر 1,380 قبول نہیں کرتا"),
    saw: w("كتبنا الرقم بفاصلة كما يكتبه الناس، فجاء الرد «اكتب أرقاماً».", "We typed the figure with a comma, as people do, and the answer was \"type numbers\".", "ہم نے عدد کوما کے ساتھ لکھا جیسے لوگ لکھتے ہیں، جواب آیا کہ اعداد لکھیں۔"),
    cost: w("أول ما يجرّبه الزائر بيده يقول له إنه أخطأ، وهو لم يخطئ.", "The first thing a visitor tries tells them they are wrong, and they are not.", "وزیٹر جو پہلی چیز آزماتا ہے وہ اسے غلط کہتی ہے، حالانکہ وہ غلط نہیں۔"),
    fix: w("تقرأ الخانة الفواصل والأرقام العربية، وتسأل حين يحتمل الرقم معنيين.", "The box reads commas and Arabic digits, and asks when a figure could mean two things.", "خانہ کوما اور عربی ہندسے پڑھتا ہے، اور جب عدد کے دو مطلب ہوں تو پوچھتا ہے۔") },
  { id: "error", name: w("رسالة خطأ بالكاد تُقرأ", "An error message you can hardly read", "غلطی کا پیغام جو مشکل سے پڑھا جائے"),
    saw: w("أحمر داكن على كحلي: تباينه 3.25 إلى 1، والحد المعروف لوضوح النص 4.5.", "Dark red on navy: a contrast of 3.25 to 1, where the known limit for readable text is 4.5.", "گہرے نیلے پر گہرا سرخ: کنٹراسٹ 3.25 بمقابلہ 1، جبکہ پڑھنے کے قابل متن کی معروف حد 4.5 ہے۔"),
    cost: w("من أخطأ في رقمه ولم يرَ السبب يظن أنه أرسل، ويضيع طلبه.", "Someone who mistyped their number and missed the reason thinks it was sent, and the order is lost.", "جس نے نمبر غلط لکھا اور وجہ نہ دیکھی، سمجھتا ہے بھیج دیا، اور آرڈر ضائع ہو جاتا ہے۔"),
    fix: w("لون فاتح يُقرأ من أول نظرة، تحت الخانة نفسها.", "A light colour read at a glance, under the box itself.", "ہلکا رنگ جو ایک نظر میں پڑھا جائے، اسی خانے کے نیچے۔") },
  { id: "edge", name: w("أزرار يقصّها طرف الشاشة", "Buttons cut by the screen's edge", "اسکرین کے کنارے پر کٹے بٹن"),
    saw: w("على مقاس 360 يخرج 11 زراً من الحافة، وقائمة طويلة تسبق اسم المنتج.", "At a width of 360, 11 buttons ran past the edge, and a long list came before the product's name.", "360 چوڑائی پر 11 بٹن کنارے سے باہر تھے، اور پروڈکٹ کے نام سے پہلے لمبی فہرست تھی۔"),
    cost: w("مدير شركة يفتح الصفحة فيرى أدوات لا تخصه، وقد يظن أنه أخطأ العنوان.", "A company manager opens the page, sees tools that are not theirs, and may think it is the wrong address.", "کمپنی مینیجر صفحہ کھول کر غیر متعلق ٹول دیکھتا ہے، اور سمجھ سکتا ہے کہ پتہ غلط ہے۔"),
    fix: w("الصفحة تبدأ بالمنتج، والقائمة في آخرها، والاسم الطويل ينزل سطراً.", "The page opens on the product, the list stands at its end, and a long name wraps.", "صفحہ پروڈکٹ سے شروع ہوتا ہے، فہرست آخر میں ہے، اور لمبا نام اگلی سطر پر آتا ہے۔") },
];
