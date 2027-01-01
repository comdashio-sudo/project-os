import { useLanguage } from "@/contexts/LanguageContext";
import { formatNumber } from "@/components/ds/format";
import { pickLanguage } from "@/lib/language";
import { FLAT_PAGES } from "@shared/storeServices";
import React from "react";
import { Link, useLocation } from "wouter";
import { FlatPage, type FlatPageWords } from "./ServiceFlat";
import { ClaimCheck } from "@/components/store/ClaimCheck";

// The small services of the launch, one page each (owner, 2026-12-28 «أوافق على اعتماد الأسعار التسعة»; shared/storeServices.ts OFFER_SERVICES): invoices in one table up to 30
// rows, one sales file answered on a page, and a contractor's bill of up to 30 items checked. Each shows one made-up example, what was sent beside what came back; every
// figure is from a sample file we keep, and each page says what was not tried yet.
const LTR = ({ children }: { children: React.ReactNode }) => <bdi dir="ltr">{children}</bdi>;
type Words = FlatPageWords & { sample: string; made: string; sent: string; done: string; before: string; after: string; alt: string; open: string; rest?: string };

// the rows' names in the page's own language; the sample files themselves are in Arabic
const PERFUME = { ar: "عطر 50 مل", en: "Perfume, 50 ml", ur: "عطر 50 ملی لیٹر" };
const SALES_ROWS = [["2026-01-01", PERFUME, 2, 380], ["2026-01-01", { ar: "علبة هدايا", en: "Gift box", ur: "تحفہ باکس" }, 1, 126], ["2026-01-01", PERFUME, 1, 190], ["2026-01-01", { ar: "معطر سيارة", en: "Car freshener", ur: "کار فریشنر" }, 1, 35]] as const;
const CLAIM_ROWS = [["3.3", { ar: "خرسانة الأعمدة", en: "Column concrete", ur: "ستونوں کا کنکریٹ" }, "64 × 465", 29760], ["4.3", { ar: "مباني بلوك 10 سم", en: "Block walls, 10 cm", ur: "10 سینٹی میٹر بلاک دیوار" }, "150 × 48", 7200], ["3.5", { ar: "حديد التسليح", en: "Reinforcing steel", ur: "سریا" }, "52 × 3,480", 180960], ["4.1", { ar: "عزل القواعد", en: "Footing waterproofing", ur: "بنیادوں کی واٹر پروفنگ" }, "612 × 28", 17136]] as const;

export default function ServiceOffer() {
  const { language } = useLanguage();
  const [location] = useLocation();
  const of = FLAT_PAGES.find(page => location.replace(/\/+$/, "") === page.path)?.of ?? "SMALL_TABLE";
  const all = pickLanguage(language, {
    ar: {
      SMALL_TABLE: { title: "فواتيرك في جدول واحد مرتب", name: "ملف Excel حتى 30 سطراً، كل صنف في سطر", lead: "ترسل حتى 5 صفحات: صوراً واضحة أو مسحاً لفواتير مطبوعة، أو PDF. وتستلم جدولاً واحداً مجموعه مطابق للورقة، ومعه أسئلة عما لم يُقرأ.", see: "شاهد المثال", price: "ما تستلمه وسعره", back: "البيانات والمستندات", foot: "داشيو. الفواتير والشركات في هذه الصفحة مختلقة.",
      honest: ["نقرأ النص المطبوع فقط، لا خط اليد.", "ما لا يُقرأ نكتبه في ورقة الأسئلة، ولا نخمّنه.", "كل صنف في الفاتورة سطر. ثلاث فواتير في كل منها عشرة أصناف تساوي 30 سطراً.", "إن كانت أوراقك أكثر، فحجم 100 سطر وحجم 500 سطر في صفحة البيانات بسعرهما.", "فتحنا ملفاتنا في LibreOffice، لا في Excel نفسه، ولم نجرّب إدخالها في برنامج محاسبة.", "العينة من صنعنا."],
        sample: "قبل وبعد", made: "هذه عينة أكبر من هذا العرض: 10 صفحات و100 سطر، صنعناها بأيدينا وليست عمل عميل.", sent: "قبل", done: "بعد", before: "10 صفحات فواتير: صور جوال، ومسح ضوئي، وملفات Word. وعلى سعر منها بقعة.", after: "جدول واحد من 100 سطر. قارنّا 645 خانة بالورق ولم نجد خطأ في النقل، والخانة معلومة واحدة في الجدول، مثل كمية أو سعر. والسعر الذي تحت البقعة سألنا عنه ولم نخمّنه.", alt: "فواتير مصورة، وتحتها الجدول الذي صارت إليه", open: "جرّب المثال وافتح الملف نفسه" },
      SALES_ANSWER: { title: "ماذا تقول مبيعاتك؟ الجواب في صفحة", name: "صفحة واحدة: كم بعت، وماذا تغيّر، وأين تخسر إن أرسلت التكلفة", lead: "ترسل ملف مبيعاتك كما يخرج من جهازك، وتستلم صفحة تُقرأ في دقيقة: الأكثر مبيعاً والأضعف، وما الذي تغيّر، وثلاث ملاحظات، ومعها جدول الأرقام.", see: "شاهد المثال", price: "ما تستلمه وسعره", back: "اللوحات والتقارير", foot: "داشيو. المتجر والأسماء والأرقام في هذه الصفحة مختلقة.",
      honest: ["كل رقم في الصفحة من ملفك، ونطابق مجموعها مع مجموع الملف.", "الربح يظهر فقط إن أرسلت تكلفة كل منتج. بدونها نقول ما يزيد وما ينقص، لا كم ربحت.", "الملاحظات اقتراح منا، والقرار لك. ليست استشارة مالية ولا ضريبية.", "إن كان في ملفك أخطاء كثيرة تحتاج تنظيفاً، نخبرك بسعره قبل أن تدفع.", "صفحة ثابتة لملف واحد. اللوحة التي تختار فيها الشهر والفرع خدمة أخرى في صفحة اللوحات.", "لا نعد بزيادة في المبيعات. والعينة من صنعنا."],
        sample: "قبل وبعد", made: "مثال لمتجر عطور مختلق. الأسماء والأرقام من صنعنا، وليس عمل عميل.", sent: "قبل", done: "بعد", before: "ملف فيه 4,351 سطر مبيعات لا يقرؤه أحد:", rest: "و4,347 سطراً غيرها", after: "صفحة واحدة تقول إن علبة الهدايا، ثاني أكثر منتج مبيعاً، خسّرت المتجر 3,498 ريالاً، لأن متوسط سعر بيعها 117 وتكلفتها 121.", alt: "صفحة التحليل: ربح الشهر، والمنتج الذي يخسر، وثلاث خطوات", open: "افتح الصفحة كاملة" },
      SMALL_CLAIM: { title: "تدقيق فاتورة المقاول قبل الدفع، حتى 30 بنداً", name: "قائمة بكل بند فيه زيادة، وكم ريالاً، وماذا تطلب", lead: "ترسل فاتورة المقاول (المستخلص) الحالية والسابقة وجدول أسعار العقد وما يثبت الإنجاز، ونقارنها بنداً بنداً قبل أن تعتمد الدفعة.", see: "شاهد المثال", price: "ما تستلمه وسعره", back: "التكلفة والمستخلصات", foot: "داشيو. المشروع والمقاول والأرقام في هذه الصفحة مختلقة.",
      honest: ["نقارن الأوراق التي ترسلها. لا نزور الموقع ولا نقيس فيه.", "نكتب لكل فرق سببه والورقة التي أخذناه منها، والقرار لك.", "قد تكون الفاتورة صحيحة، فنكتب لك ذلك. لا نعد بأن نجد فرقاً.", "ليس رأياً قانونياً في العقد.", "أكثر من 30 بنداً؟ المراجعة الكاملة في صفحة التكلفة بسعرها.", "العينة من صنعنا."],
        sample: "قبل وبعد", made: "مثال لمشروع ومقاول مختلقين، من 12 بنداً. وليس عمل عميل.", sent: "قبل", done: "بعد", before: "يطالب المقاول بـ537,956 ريالاً في 12 بنداً، منها:", after: "القيمة الصحيحة 515,100. الفرق 22,856 ريالاً في 4 بنود، منها أعمال بلا فحص معتمد، وسعر أعلى من العقد.", alt: "الصفحة الأولى من المراجعة: قيمة كل فرق وسببه", open: "افتح العينة كاملة (PDF)" },
    },
    en: {
      SMALL_TABLE: { title: "Your invoices in one tidy table", name: "An Excel file of up to 30 rows, a row for every item", lead: "Send up to 5 pages: clear photos or scans of printed invoices, or PDF. You receive one table whose total matches the paper, with questions on whatever could not be read.", see: "See the example", price: "What you receive, and its price", back: "Data and documents", foot: "DASHIO. The invoices and companies on this page are made up.",
      honest: ["We read printed text only, not handwriting.", "What cannot be read goes on the sheet of questions; we do not guess it.", "Every item on an invoice is a row. Three invoices of ten items each make 30 rows.", "More papers? The 100-row and 500-row sizes are on the data page at their own prices.", "We opened our files in LibreOffice, not in Excel itself, and have not tried importing them into accounting software.", "The sample is our own."],
        sample: "Before and after", made: "This sample is larger than this offer: 10 pages and 100 rows. We made it ourselves; it is not a customer's work.", sent: "Before", done: "After", before: "10 pages of invoices: phone photos, scans and Word files, with a stain over one price.", after: "One table of 100 rows. We compared 645 cells with the paper and found no copying mistake; a cell is one entry in the table, such as a quantity or a price. The price under the stain we asked about and did not guess.", alt: "Photographed invoices, and under them the table they became", open: "Try the example and open the file itself" },
      SALES_ANSWER: { title: "What do your sales say? The answer on one page", name: "One page: what you sold, what changed, and where you lose if you send the costs", lead: "Send your sales file as it leaves your system, and get a page you read in a minute: the best and weakest sellers, what changed, and three notes, with the table of figures.", see: "See the example", price: "What you receive, and its price", back: "Dashboards and reports", foot: "DASHIO. The shop, names and figures on this page are made up.",
      honest: ["Every figure on the page is from your file, and its total is matched with the file's total.", "Profit shows only if you send each product's cost. Without it we say what grows and what drops, not what you earned.", "The notes are our suggestions and the decision is yours. This is not financial or tax advice.", "If your file has many mistakes to clean first, we tell you that price before you pay.", "It is a fixed page for one file. A dashboard where you pick the month and branch is another service, on the dashboards page.", "We promise no rise in sales. The sample is our own."],
        sample: "Before and after", made: "An example for a made-up perfume shop. The names and figures are ours, not a customer's. The sample is in Arabic.", sent: "Before", done: "After", before: "A file of 4,351 sales rows that nobody reads:", rest: "and 4,347 more rows", after: "One page that says the gift box, the second best seller, lost the shop 3,498 riyals, because it sells at 117 on average and costs 121.", alt: "The analysis page, in Arabic: the month's profit, the product that loses, and three steps", open: "Open the whole page" },
      SMALL_CLAIM: { title: "A contractor's bill checked before you pay, up to 30 items", name: "A list of every overcharged item, by how much, and what to ask for", lead: "Send the contractor's current and previous payment claim, the contract's rates and the proof of progress. We compare them item by item before you approve the payment.", see: "See the example", price: "What you receive, and its price", back: "Cost and payment claims", foot: "DASHIO. The project, contractor and figures on this page are made up.",
      honest: ["We compare the papers you send. We do not visit the site or measure on it.", "For every difference we write its reason and the paper it comes from. The decision is yours.", "The bill may be right, and then we tell you so. We do not promise to find a difference.", "It is not a legal opinion on the contract.", "More than 30 items? The full review is on the cost page at its own price.", "The sample is our own."],
        sample: "Before and after", made: "An example of a made-up project and contractor, with 12 items. Not a customer's work.", sent: "Before", done: "After", before: "The contractor claims 537,956 riyals in 12 items, among them:", after: "The right value is 515,100. The difference is 22,856 riyals in 4 items, among them work with no approved inspection and a rate above the contract.", alt: "The first page of the review: each difference, its value and its reason", open: "Open the whole sample (PDF)" },
    },
    ur: {
      SMALL_TABLE: { title: "آپ کی انوائس ایک مرتب جدول میں", name: "30 سطروں تک کی Excel فائل، ہر چیز کی الگ سطر", lead: "5 صفحات تک بھیجیں: چھپی ہوئی انوائس کی صاف تصاویر یا اسکین، یا PDF۔ آپ کو ایک جدول ملتا ہے جس کا مجموعہ کاغذ سے ملتا ہے، اور جو پڑھا نہ گیا اس کے سوالات۔", see: "مثال دیکھیں", price: "آپ کو کیا ملتا ہے، اور قیمت", back: "ڈیٹا اور دستاویزات", foot: "داشیو۔ اس صفحے کی انوائس اور کمپنیاں فرضی ہیں۔",
      honest: ["ہم صرف چھپا ہوا متن پڑھتے ہیں، ہاتھ کی لکھائی نہیں۔", "جو پڑھا نہ جائے وہ سوالات کی شیٹ میں لکھتے ہیں، اندازہ نہیں لگاتے۔", "انوائس کی ہر چیز ایک سطر ہے۔ دس دس چیزوں والی تین انوائس 30 سطریں بنتی ہیں۔", "زیادہ کاغذات ہوں تو 100 اور 500 سطروں کے سائز ڈیٹا کے صفحے پر اپنی قیمت کے ساتھ ہیں۔", "ہم نے اپنی فائلیں LibreOffice میں کھولیں، خود Excel میں نہیں، اور اکاؤنٹنگ سافٹ ویئر میں ڈال کر نہیں آزمائیں۔", "نمونہ ہمارا اپنا ہے۔"],
        sample: "پہلے اور بعد", made: "یہ نمونہ اس پیشکش سے بڑا ہے: 10 صفحات اور 100 سطریں۔ یہ ہم نے خود بنایا، کسی گاہک کا کام نہیں۔", sent: "پہلے", done: "بعد", before: "انوائس کے 10 صفحات: موبائل کی تصاویر، اسکین اور Word فائلیں، اور ایک قیمت پر داغ۔", after: "100 سطروں کا ایک جدول۔ ہم نے 645 خانے کاغذ سے ملائے اور نقل کی کوئی غلطی نہ ملی؛ خانہ جدول کی ایک معلومات ہے، جیسے مقدار یا قیمت۔ داغ کے نیچے والی قیمت ہم نے پوچھی، اندازہ نہیں لگایا۔", alt: "انوائس کی تصاویر، اور نیچے وہ جدول جو ان سے بنا (انگریزی)", open: "مثال آزمائیں اور فائل کھولیں" },
      SALES_ANSWER: { title: "آپ کی فروخت کیا کہتی ہے؟ جواب ایک صفحے پر", name: "ایک صفحہ: کتنا بیچا، کیا بدلا، اور لاگت بھیجیں تو کہاں نقصان ہے", lead: "فروخت کی فائل جیسی سسٹم سے نکلتی ہے بھیجیں، اور ایک منٹ میں پڑھا جانے والا صفحہ لیں: زیادہ اور کم بکنے والی چیزیں، کیا بدلا، اور تین نکات، اعداد کے جدول کے ساتھ۔", see: "مثال دیکھیں", price: "آپ کو کیا ملتا ہے، اور قیمت", back: "ڈیش بورڈز اور رپورٹس", foot: "داشیو۔ اس صفحے کا اسٹور، نام اور اعداد فرضی ہیں۔",
      honest: ["صفحے کا ہر عدد آپ کی فائل سے ہے، اور مجموعہ فائل کے مجموعے سے ملایا جاتا ہے۔", "منافع تبھی نظر آتا ہے جب آپ ہر پروڈکٹ کی لاگت بھیجیں۔ ورنہ ہم بتاتے ہیں کیا بڑھا اور کیا گھٹا، منافع نہیں۔", "نکات ہماری تجویز ہیں، فیصلہ آپ کا۔ یہ مالی یا ٹیکس کا مشورہ نہیں۔", "فائل میں بہت غلطیاں ہوں جنہیں پہلے صاف کرنا پڑے تو اس کی قیمت ادائیگی سے پہلے بتاتے ہیں۔", "یہ ایک فائل کا ایک ساکن صفحہ ہے۔ مہینہ اور شاخ چننے والا ڈیش بورڈ الگ سروس ہے، ڈیش بورڈز کے صفحے پر۔", "ہم فروخت بڑھنے کا وعدہ نہیں کرتے۔ نمونہ ہمارا اپنا ہے۔"],
        sample: "پہلے اور بعد", made: "عطر کے ایک فرضی اسٹور کی مثال۔ نام اور اعداد ہمارے بنائے ہوئے ہیں۔ نمونہ عربی میں ہے۔", sent: "پہلے", done: "بعد", before: "فروخت کی 4,351 سطروں کی فائل جسے کوئی نہیں پڑھتا:", rest: "اور 4,347 مزید سطریں", after: "ایک صفحہ جو بتاتا ہے کہ گفٹ باکس، دوسری سب سے زیادہ بکنے والی چیز، نے اسٹور کو 3,498 ریال نقصان دیا، کیونکہ وہ اوسطاً 117 میں بکتا ہے اور لاگت 121 ہے۔", alt: "تجزیے کا صفحہ، عربی میں: مہینے کا منافع، نقصان والی پروڈکٹ، اور تین قدم", open: "پورا صفحہ کھولیں" },
      SMALL_CLAIM: { title: "ادائیگی سے پہلے ٹھیکیدار کے بل کی جانچ، 30 مدوں تک", name: "ہر زائد مد کی فہرست، کتنے ریال، اور کیا مانگیں", lead: "ٹھیکیدار کا موجودہ اور پچھلا بل، معاہدے کے نرخ اور پیش رفت کا ثبوت بھیجیں۔ ادائیگی منظور کرنے سے پہلے ہم مد بہ مد موازنہ کرتے ہیں۔", see: "مثال دیکھیں", price: "آپ کو کیا ملتا ہے، اور قیمت", back: "لاگت اور ادائیگی کے بل", foot: "داشیو۔ اس صفحے کا پروجیکٹ، ٹھیکیدار اور اعداد فرضی ہیں۔",
      honest: ["ہم آپ کے بھیجے کاغذات کا موازنہ کرتے ہیں۔ سائٹ پر جا کر پیمائش نہیں کرتے۔", "ہر فرق کی وجہ اور وہ کاغذ لکھتے ہیں جہاں سے وہ آیا۔ فیصلہ آپ کا ہے۔", "بل درست بھی ہو سکتا ہے، تب ہم یہی لکھتے ہیں۔ فرق ملنے کا وعدہ نہیں۔", "یہ معاہدے پر قانونی رائے نہیں۔", "30 سے زیادہ مدیں؟ مکمل جائزہ لاگت کے صفحے پر اپنی قیمت کے ساتھ ہے۔", "نمونہ ہمارا اپنا ہے۔"],
        sample: "پہلے اور بعد", made: "ایک فرضی پروجیکٹ اور ٹھیکیدار کی مثال، 12 مدوں کے ساتھ۔ کسی گاہک کا کام نہیں۔", sent: "پہلے", done: "بعد", before: "ٹھیکیدار 12 مدوں میں 537,956 ریال مانگتا ہے، ان میں سے:", after: "درست رقم 515,100 ہے۔ 4 مدوں میں 22,856 ریال کا فرق ہے، جن میں منظور شدہ معائنے کے بغیر کام اور معاہدے سے زیادہ نرخ شامل ہیں۔", alt: "جائزے کا پہلا صفحہ: ہر فرق، اس کی رقم اور وجہ (انگریزی)", open: "پورا نمونہ کھولیں (PDF، انگریزی)" },
    },
  }) as Record<"SMALL_TABLE" | "SALES_ANSWER" | "SMALL_CLAIM", Words>;
  const id = of as keyof typeof all, t = all[id], tongue = language === "ar" ? "ar" : "en";
  const picture = {
    SMALL_TABLE: { src: `/store/samples/before-after/documents-${tongue}.webp`, width: 1080, height: 1350, href: "/services/documents-to-excel" },
    SALES_ANSWER: { src: "/store/samples/sales-answer.webp", width: 720, height: 1501, href: "/store/samples/sales-answer.webp" },
    SMALL_CLAIM: { src: `/store/samples/delivery/claim-review-${tongue}.webp`, width: 1200, height: 800, href: `/store/samples/delivery/claim-review-${tongue}.pdf` },
  }[id];
  const money = (value: number) => <LTR>{formatNumber(value)}</LTR>;
  return (
    <FlatPage of={of} words={t} picture={picture}>
      <h2 className="sl-h2">{t.sample}</h2>
      <p className="sl-h2-line">{t.made}</p>
      {id === "SMALL_CLAIM" ? <><p className="cc-lead">{t.after}</p><ClaimCheck open={t.open} href={picture.href} /></> : <div className="fl-ad fl-pair" data-sample={of}>
        <div className="fl-ad-pair">
          <div><h3>{t.sent}</h3><div className="fl-ad-sent"><p>{t.before}</p>
            {id === "SMALL_TABLE" ? <div className="fl-pair-papers">{[1, 8].map(n => <img key={n} src={`/store/samples/documents-scan-${n}.webp`} alt="" width={900} height={994} loading="lazy" decoding="async" />)}</div>
              : <table><tbody>{id === "SALES_ANSWER" ? SALES_ROWS.map((row, index) => <tr key={index}><td><LTR>{row[0]}</LTR></td><td>{row[1][language]}</td><td>{row[2]}</td><td>{money(row[3])}</td></tr>) : CLAIM_ROWS.map(row => <tr key={row[0]}><td>{row[0]}</td><td>{row[1][language]}</td><td data-nowrap=""><LTR>{row[2]}</LTR></td><td>{money(row[3])}</td></tr>)}</tbody></table>}
            {t.rest ? <small>{t.rest}</small> : null}
          </div></div>
          <div className="fl-pair-done"><h3>{t.done}</h3><p>{t.after}</p>
            <img src={picture.src} alt={t.alt} width={picture.width} height={picture.height} loading="lazy" decoding="async" />
            {id === "SMALL_TABLE" ? <Link href={picture.href} data-cta="open-sample">{t.open}</Link> : <a href={picture.href} target="_blank" rel="noopener" data-cta="open-sample">{t.open}</a>}
          </div>
        </div>
      </div>}
    </FlatPage>
  );
}
