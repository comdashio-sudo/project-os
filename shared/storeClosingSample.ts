// The worked sample of «every branch's closing in one report» (owner, 2026-12-26: «انهي الخدمات كلها ايضاً»): one evening of a made-up café with four branches, each closing in its own
// way. The figures and their sources are the program's own report on these four files (client/public/store/samples/branch-closing-report.xlsx); the page only lets the visitor walk it.
import type { ServicePage } from "./storeServicePages";
import type { ServiceWords } from "./storeServices";
const w = (ar: string, en: string, ur: string): ServiceWords => ({ ar, en, ur });

export type ClosingField = "cash" | "card" | "apps" | "orders" | "drawer";
export type ClosingKind = "sheet" | "csv" | "chat" | "shifts";
/** One line of a branch's file: what it says, its amount as that branch writes it, and which figure of the report it feeds. */
export type ClosingLine = { says: ServiceWords; shown?: string; feeds?: ClosingField; amount?: number; total?: true };
export type ClosingBranch = { id: string; name: ServiceWords; kind: ClosingKind; file: string; lines: readonly ClosingLine[] };

export const CLOSING_DAY = "2026-12-21";
export const CLOSING_REPORT = "/store/samples/branch-closing-report.xlsx";
/** What the held branch wrote as its total, against what its own lines add up to. */
export const HELD = { branch: "jeddah", written: 17680, adds: 17180 } as const;
/** Run on real Windows machines on 2026-12-26: past evenings, dropped in at once, that matched to the halala, and files tried on the reader, 750 clean and 1,979 changed
 *  on purpose, none accepted wrong. (The run draws 3,000; in 271 the damage changed nothing, so they are not counted.) */
export const CLOSING_RUN = { evenings: 10, tried: 2729, wrong: 0 } as const;

export const CLOSING_BRANCHES: readonly ClosingBranch[] = [
  { id: "olaya", name: w("العليا", "Olaya", "العلیا"), kind: "sheet", file: "إغلاق العليا 2026-12-21.xlsx", lines: [
    { says: w("إغلاق فرع العليا", "Olaya branch closing", "العلیا شاخ کی کلوزنگ") },
    { says: w("نقد", "Cash", "نقد"), feeds: "cash", amount: 2975, shown: "2975" },
    { says: w("شبكة", "Card", "کارڈ"), feeds: "card", amount: 5950, shown: "5950" },
    { says: w("تطبيقات التوصيل", "Delivery apps", "ڈیلیوری ایپس"), feeds: "apps", amount: 2645, shown: "2645" },
    { says: w("الإجمالي", "Total", "کل"), total: true, amount: 11570, shown: "11570" },
    { says: w("عدد الطلبات", "Orders", "آرڈرز"), feeds: "orders", amount: 255, shown: "255" },
    { says: w("النقد الموجود في الدرج", "Cash in the drawer", "دراز میں نقد"), feeds: "drawer", amount: 2975, shown: "2975" } ] },
  { id: "malaz", name: w("الملز", "Malaz", "الملز"), kind: "csv", file: "malaz_2026-12-21.csv", lines: [
    { says: w("الفرع;الملز", "Branch;Malaz", "شاخ;الملز") },
    { says: w("مبيعات نقدية;", "Cash sales;", "نقد فروخت;"), feeds: "cash", amount: 2140, shown: "2,140.00" },
    { says: w("مدى وبطاقات;", "Mada and cards;", "مدیٰ اور کارڈ;"), feeds: "card", amount: 4700, shown: "4,700.00" },
    { says: w("هنقرستيشن وجاهز;", "HungerStation and Jahez;", "HungerStation اور Jahez;"), feeds: "apps", amount: 2150, shown: "2,150.00" },
    { says: w("الطلبات;", "Orders;", "آرڈرز;"), feeds: "orders", amount: 218, shown: "218" },
    { says: w("عد الدرج;", "Drawer count;", "دراز کی گنتی;"), feeds: "drawer", amount: 1955, shown: "1,955.00" } ] },
  { id: "khobar", name: w("الخبر", "Khobar", "الخبر"), kind: "chat", file: "واتساب الخبر 2026-12-21.txt", lines: [
    { says: w("مساء الخير، إغلاق الخبر", "Good evening, Khobar closing", "شام بخیر، الخبر کی کلوزنگ") },
    { says: w("كاش", "Cash", "کیش"), feeds: "cash", amount: 2935, shown: "2,935" },
    { says: w("شبكه", "Card", "کارڈ"), feeds: "card", amount: 5375, shown: "5,375" },
    { says: w("توصيل", "Delivery", "ڈیلیوری"), feeds: "apps", amount: 2190, shown: "2,190" },
    { says: w("عدد الطلبات", "Orders", "آرڈرز"), feeds: "orders", amount: 267, shown: "267" },
    { says: w("الدرج فيه", "In the drawer", "دراز میں"), feeds: "drawer", amount: 2935, shown: "2,935" } ] },
  { id: "jeddah", name: w("جدة الكورنيش", "Jeddah Corniche", "جدہ کورنیش"), kind: "shifts", file: "Jeddah 2026-12-21.xlsx", lines: [
    { says: w("الصباح، نقد", "Morning, cash", "صبح، نقد"), feeds: "cash", amount: 1757.4, shown: "1757.40" },
    { says: w("الصباح، شبكة", "Morning, card", "صبح، کارڈ"), feeds: "card", amount: 5038.52, shown: "5038.52" },
    { says: w("تطبيقات التوصيل", "Delivery apps", "ڈیلیوری ایپس"), feeds: "apps", amount: 4460, shown: "4460" },
    { says: w("المساء، نقد", "Evening, cash", "شام، نقد"), feeds: "cash", amount: 2487.6, shown: "2487.60" },
    { says: w("المساء، شبكة", "Evening, card", "شام، کارڈ"), feeds: "card", amount: 3436.48, shown: "3436.48" },
    { says: w("الإجمالي", "Total", "کل"), total: true, amount: 17680, shown: "17680" },
    { says: w("عدد الطلبات", "Orders", "آرڈرز"), feeds: "orders", amount: 396, shown: "396" },
    { says: w("النقد في الدرج", "Cash in the drawer", "دراز میں نقد"), feeds: "drawer", amount: 4245, shown: "4245" } ] },
];

/** A figure of the report: the lines of that branch's file that feed it, added up to the halala. */
export const closingFigure = (branch: ClosingBranch, field: ClosingField) => Math.round(branch.lines.filter(line => line.feeds === field).reduce((sum, line) => sum + (line.amount ?? 0), 0) * 100) / 100;
export const closingTotal = (branch: ClosingBranch) => Math.round((closingFigure(branch, "cash") + closingFigure(branch, "card") + closingFigure(branch, "apps")) * 100) / 100;
/** The evening's total: the held branch counts only once its corrected file has come. */
export const eveningTotal = (corrected: boolean) => CLOSING_BRANCHES.filter(branch => corrected || branch.id !== HELD.branch).reduce((sum, branch) => sum + closingTotal(branch), 0);

/** What the buyer of this job receives, in place of the general words of «one workflow automated» it is sold under. */
export const CLOSING_SCOPE: ServicePage = {
  purpose: w("إغلاق فروعك كل مساء في تقرير واحد.", "Your branches' closing, in one report every evening.", "ہر شام آپ کی شاخوں کی کلوزنگ ایک رپورٹ میں۔"),
  gets: [
    w("البرنامج جاهزاً لفروعك، حتى أربعة أشكال ملفات", "The program ready for your branches, up to four file layouts", "آپ کی شاخوں کے لیے تیار پروگرام، فائلوں کی چار شکلوں تک"),
    w("مطابقة على عشرة أيام سابقة من ملفاتك", "A match against ten past days of your files", "آپ کی فائلوں کے پچھلے دس دنوں سے ملاپ"),
    w("دليل من صفحة واحدة لك ولموظفك", "A one-page guide for you and your employee", "آپ اور آپ کے ملازم کے لیے ایک صفحے کی رہنما"),
    w("أول 30 يوماً ضمن السعر: نصحّح أي رقم خاطئ من ملف بالشكل المتفق عليه", "The first 30 days in the price: we correct any wrong figure from a file in an agreed layout", "پہلے 30 دن قیمت میں شامل: طے شدہ شکل کی فائل سے آیا ہر غلط عدد ہم درست کرتے ہیں"),
  ],
  needs: [
    w("ملفات عشرة أيام سابقة من كل فرع، وتقاريرك عنها", "Ten past days of files from each branch, and your reports on them", "ہر شاخ کی پچھلے دس دنوں کی فائلیں، اور ان پر آپ کی رپورٹس"),
    w("قواعدك: ما يدخل في المجموع، وكم فرق الدرج المقبول", "Your rules: what counts in the total, and how far the drawer may differ", "آپ کے اصول: مجموعے میں کیا شامل ہو، اور دراز میں کتنا فرق قبول ہے"),
    w("كمبيوتر واحد بنظام ويندوز، مفتوح وقت الإغلاق", "One Windows computer, switched on at closing time", "ایک ونڈوز کمپیوٹر، جو کلوزنگ کے وقت چل رہا ہو"),
  ],
  outside: w("قراءة الصور والملفات الممسوحة ضوئياً، وسحب الرسائل من واتساب، والربط بنظام الكاشير أو المحاسبة.", "Reading pictures and scanned files, pulling messages out of WhatsApp, and links to a till or accounting system.", "تصاویر اور اسکین شدہ فائلیں پڑھنا، واٹس ایپ سے پیغام نکالنا، اور کیش یا اکاؤنٹنگ سسٹم سے ربط۔"),
};
