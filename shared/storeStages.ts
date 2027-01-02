// Owner's order 2026-12-23 («شكل احترافي لكل خدمة كما في موظف المستندات، ولا أقبل إلا بأعلى من هذا المستوى»): every offer's page opens on a moving picture
// of its own work, as Zero Data Entry's does (LiveStage). Each picture is the same idea drawn for that offer: the paper the customer has today (behind, on
// the right) and the checked result the offer gives (in front). Every figure is made up and the picture says so; nothing here is read from a file or a
// server. Honesty rule: a picture shows only what the offer's own words (shared/storeMarketing.ts) say it does today, and never an amount of money with a
// currency (a package is priced on quote). Zero Data Entry keeps its own LiveStage.
import type { StorePitch, Words } from "./storeMarketing";

export type Tone = "ok" | "bad" | "warn";
export type StageRow = { label: Words; value: string; tone?: Tone };
// Owner 2026-12-23 10:03 «كل المنتجات تشبه بعضها فقط فرق كتابه»: no two neighbours share a picture. week (days as approved tiles), ring (one gauge of
// approved against planned), tiles (the modules of one platform), heat (projects placed on a risk grid by their tone) and columns (a dashboard's monthly
// columns) draw from the same fields as bars, so every figure stays the one the offer's words support.
export type StageKind = "ledger" | "bars" | "gantt" | "flow" | "invest" | "chat" | "week" | "ring" | "tiles" | "heat" | "columns" | "quiz";
export type StageSpec = {
  kind: StageKind;
  /** the paper behind: what the customer starts from today */
  paper?: { title: Words; meta: Words; lines: readonly StageRow[] };
  /** the window in front: what the offer gives */
  title: Words;
  /** three states the window's chip walks through: working, still working, done */
  status: readonly [Words, Words, Words];
  rows?: readonly StageRow[];
  bars?: readonly { label: Words; value: number; tone?: Tone }[];
  tasks?: readonly { label: Words; start: number; len: number; critical?: boolean }[];
  nodes?: readonly Words[];
  kpis?: readonly StageRow[];
  chat?: readonly { from: "bot" | "team"; text: Words }[];
  /** one exercise: the sentence (in English in every language), what was picked, what is right and why */
  quiz?: { sentence: string; choices: readonly string[]; picked: string; answer: string; why: Words };
  verdict: { tone: Tone; text: Words };
  /** how a ledger is drawn, so lists of rows do not look alike: checklist (ticks and photo marks), alerts (one card per exception), stamp (an approval stamp
   *  lands when done), aging (each debtor as a card coloured by how late it is), figures (each row a large figure over its words) */
  look?: "checklist" | "alerts" | "stamp" | "aging" | "figures";
  /** a checklist whose ticked rows carry a photo as proof */
  photos?: true;
  /** an accessible name for the whole picture */
  label: Words;
};

const w = (ar: string, en: string): Words => ({ ar, en });
const MADE_UP = w("بيانات اصطناعية", "synthetic data");

const P6_PAPER = { title: w("قائمة الأنشطة من الموقع", "Activity list from site"), meta: MADE_UP, lines: [{ label: w("أعمال الحفر", "Excavation"), value: "12d" }, { label: w("القواعد", "Footings"), value: "18d" }, { label: w("الهيكل الخرساني", "Concrete frame"), value: "60d" }, { label: w("التشطيبات", "Finishes"), value: "45d" }] };
const P6_TASKS = [
  { label: w("أعمال الحفر", "Excavation"), start: 0, len: 14, critical: true },
  { label: w("القواعد", "Footings"), start: 14, len: 18, critical: true },
  { label: w("الهيكل الخرساني", "Concrete frame"), start: 32, len: 40, critical: true },
  { label: w("التمديدات", "MEP rough-in"), start: 44, len: 30 },
  { label: w("التشطيبات", "Finishes"), start: 72, len: 28, critical: true },
];
const DASH_KPIS = (a: StageRow, b: StageRow, c: StageRow) => [a, b, c];

export const STAGES: Readonly<Record<string, StageSpec>> = {
  // drawn on the store's cards; the ZDE page itself keeps LiveStage. The reader checks the amount before VAT, the 15% VAT and the stated total (not item lines).
  ZERO_DATA_ENTRY: {
    kind: "ledger", label: w("مثال متحرك: فاتورة ضريبية تُقرأ ويُراجع إجماليها", "Moving example: a tax invoice read and its total checked"),
    paper: { title: w("فاتورة ضريبية", "Tax invoice"), meta: MADE_UP, lines: [{ label: w("المبلغ قبل الضريبة", "Amount before VAT"), value: "1,200" }, { label: w("ضريبة القيمة المضافة 15%", "VAT 15%"), value: "180" }, { label: w("الإجمالي المكتوب", "Stated total"), value: "1,400" }] },
    title: w("الجدول المستخرج", "Extracted table"), status: [w("يقرأ الملف", "Reading the file"), w("يراجع الضريبة", "Checking VAT"), w("فرق واحد", "1 mismatch")],
    rows: [{ label: w("المبلغ قبل الضريبة", "Amount before VAT"), value: "1,200" }, { label: w("الضريبة 15%", "VAT 15%"), value: "180", tone: "ok" }, { label: w("الإجمالي المحسوب", "Calculated total"), value: "1,380", tone: "bad" }],
    verdict: { tone: "bad", text: w("لا يطابق: المحسوب 1,380 والفاتورة تقول 1,400.", "Doesn't match: we count 1,380, the invoice says 1,400.") },
  },
  // the figures of the open try-out's own example (client/public/tools/invest/engine.js sample()), held to it by shared/storeTryouts.test.ts
  INVEST: {
    kind: "invest", label: w("مثال متحرك: مشروع يُختبر بسعر أقل وبناء أغلى", "Moving example: a project tested with a lower price and a dearer build"),
    paper: { title: w("دراسة مشروع شقق", "A study for an apartment project"), meta: MADE_UP, lines: [{ label: w("المساحة المبيعة (م²)", "Area sold (m²)"), value: "8,900" }, { label: w("سعر بيع المتر", "Sale price per m²"), value: "6,000" }, { label: w("تكلفة بناء المتر", "Build cost per m²"), value: "2,300" }, { label: w("مدة المشروع (شهر)", "Duration (months)"), value: "24" }] },
    title: w("المحاكي", "The simulator"), status: [w("يحسب شهراً بشهر", "Working month by month"), w("يختبر عشرين حالة", "Testing twenty cases"), w("جاهز للتفاوض", "Ready to negotiate")],
    kpis: [{ label: w("الربح كما هو", "Profit as planned"), value: "7.5M" }, { label: w("لو ساءت الأمور", "If things go wrong"), value: "−1.3M", tone: "bad" }, { label: w("أقصى ثمن للأرض", "Most for the land"), value: "16.0M" }],
    verdict: { tone: "warn", text: w("بهامش 15%، لا تدفع أكثر من 16.0 مليون للأرض.", "At a 15% margin, pay no more than 16.0 million for the land.") },
  },
  // the open example's own product (client/public/tools/profit-lens), worked out by its engine and held to it by shared/storeTryouts.test.ts: 100 less the
  // product 44, shipping 20, packaging 3 and ads 17 is 16; less the payment fees with their VAT, 12.32; averaged over all orders with 5% returned, 9.15
  PROFIT_LENS: {
    kind: "ledger", label: w("مثال متحرك: كم يبقى من سعر البيع بعد كل التكاليف", "Moving example: what is left of the selling price after every cost"),
    paper: { title: w("منتج في متجر مثال", "A product in a sample store"), meta: MADE_UP, lines: [{ label: w("سعر البيع", "Selling price"), value: "100" }, { label: w("تكلفة المنتج", "Product cost"), value: "44" }, { label: w("الشحن والتغليف", "Shipping and packaging"), value: "23" }, { label: w("الإعلان لكل طلب", "Ads per order"), value: "17" }] },
    title: w("ما يبقى لك من الطلب", "What you keep per order"), status: [w("يطرح التكاليف", "Taking off the costs"), w("يحسب الرسوم والمرتجعات", "Working out fees and returns"), w("نتيجة المثال", "The example's result")],
    rows: [{ label: w("قبل رسوم الدفع والمرتجعات", "Before payment fees and returns"), value: "16" }, { label: w("بعد رسوم الدفع", "After payment fees"), value: "12.32", tone: "warn" }, { label: w("بعد مرتجعات 5%", "After 5% returns"), value: "9.15", tone: "bad" }],
    verdict: { tone: "warn", text: w("من كل 100 يبقى لك 9.15، أي نحو 2,744 في الشهر من 300 طلب.", "Of every 100 you keep 9.15, which is about 2,744 a month from 300 orders.") },
  },
  // the figures of each tool's own ready example (client/public/tools/<slug>/engine.js sample()), held to it by shared/storeTryouts.test.ts
  SHIFT_PLANNER: {
    kind: "ledger", look: "alerts", label: w("مثال متحرك: تعارضات جدول مكتوب باليد تُحل", "Moving example: a hand-written week's clashes get solved"),
    paper: { title: w("جدول المقهى بخط اليد", "The café's week by hand"), meta: MADE_UP, lines: [{ label: w("أماكن مطلوبة في الأسبوع", "Places to fill in the week"), value: "37" }, { label: w("موظفون", "Staff"), value: "8" }, { label: w("هل يغطي الجدول كل وردية؟", "Is every shift covered?"), value: "?" }] },
    title: w("جدول الأسبوع", "The week's shifts"), status: [w("يقرأ الإجازات والراحة", "Reading days off and rest"), w("يملأ الورديات", "Filling the shifts"), w("بلا تعارض", "No clash")],
    rows: [{ label: w("عمر: 8 ساعات راحة فقط بين ورديتين", "Omar: only 8 hours between two shifts"), value: "✕", tone: "bad" }, { label: w("تعارضات الجدول المكتوب", "Clashes in the written week"), value: "4", tone: "bad" }, { label: w("أماكن مغطاة بعد الملء", "Places covered after filling"), value: "37", tone: "ok" }],
    verdict: { tone: "ok", text: w("37 مكاناً من 37 مغطاة، وكل موظف ضمن ساعاته.", "37 of 37 places covered, everyone within their hours.") },
  },
  LIFE_BUDGET: {
    kind: "ledger", look: "aging", label: w("مثال متحرك: سنة راتب تكشف الشهر الذي ينكسر فيه الرصيد", "Moving example: a year of one salary shows the month the balance breaks"),
    paper: { title: w("أرقام أسرة مثال", "An example family's figures"), meta: MADE_UP, lines: [{ label: w("الدخل الشهري", "Monthly income"), value: "11,500" }, { label: w("الثابت والأقساط", "Fixed bills and instalments"), value: "6,480" }, { label: w("هل تكفي السنة؟", "Does the year add up?"), value: "?" }] },
    title: w("السنة شهراً بشهر", "The year, month by month"), status: [w("يوزّع الراتب", "Splitting the salary"), w("يمشي على 12 شهراً", "Walking 12 months"), w("وجد الشهر الصعب", "Found the hard month")],
    rows: [{ label: w("أدنى رصيد، في أغسطس", "Lowest balance, in August"), value: "−6,940", tone: "bad" }, { label: w("لو أُلغي سفر الصيف", "If the summer trip is skipped"), value: "−440", tone: "warn" }, { label: w("ومعه المطاعم أقل 30%", "And 30% less eating out"), value: "2,200", tone: "ok" }],
    verdict: { tone: "ok", text: w("تغييران اثنان يبقيان كل شهر فوق الصفر.", "Two changes keep every month above zero.") },
  },
  PROPERTY_SIMULATOR: {
    kind: "ledger", look: "figures", label: w("مثال متحرك: عائد شقة للتأجير يتغير مع المخاطر", "Moving example: a rental flat's return moves with the risks"),
    paper: { title: w("شقة معروضة للبيع", "A flat for sale"), meta: MADE_UP, lines: [{ label: w("السعر", "Price"), value: "640,000" }, { label: w("الإيجار الشهري", "Monthly rent"), value: "3,900" }, { label: w("هل تربح بعد القسط؟", "Does it pay after the instalment?"), value: "?" }] },
    title: w("محاكي العقار", "The property simulator"), status: [w("يحسب القسط", "Working out the instalment"), w("يضيف المخاطر", "Adding the risks"), w("الحكم جاهز", "The verdict is ready")],
    rows: [{ label: w("العائد السنوي على ما دفعته، مع البيع بعد 10 سنوات", "Yearly return on your money, sold after 10 years"), value: "9.9%", tone: "ok" }, { label: w("مع شهرين فارغين وسعر ثابت", "With two empty months and a flat price"), value: "3.9%", tone: "warn" }, { label: w("ما يبقى كل شهر عندها", "What is left each month then"), value: "−393", tone: "bad" }],
    verdict: { tone: "warn", text: w("يبقى رابحاً، لكنك تدفع 393 من جيبك كل شهر.", "It still gains, but you add 393 of your own each month.") },
  },
  BOOKING_AGENT: {
    kind: "chat", label: w("مثال متحرك: عميلة تحجز في الوقت الذي يصلح", "Moving example: a customer books at a time that works"),
    title: w("حجوزات الصالون", "The salon's bookings"), status: [w("يقرأ جدول الخميس", "Reading Thursday's calendar"), w("يبحث عن وقت يصلح", "Finding a time that works"), w("تم الحجز بلا تعارض", "Booked with no clash")],
    chat: [{ from: "team", text: w("أريد قص وتصفيف الخميس مساءً", "A cut and style on Thursday evening") }, { from: "bot", text: w("عندي الخميس 8:30 مساءً مع رنا. أحجزه لك؟", "I have Thursday 8:30 PM with Rana. Shall I book it?") }, { from: "team", text: w("نعم، احجزه", "Yes, book it") }],
    verdict: { tone: "ok", text: w("وإن غابت موظفة ذلك اليوم، نُقلت مواعيدها وجُهّزت الرسائل.", "And if someone is away that day, her bookings move and the messages are ready.") },
  },
  WEDDING_PLANNER: {
    kind: "ledger", look: "figures", label: w("مثال متحرك: ميزانية زواج تتحول إلى عدد ضيوف ومواعيد", "Moving example: a wedding budget becomes a guest count and dates"),
    paper: { title: w("قائمة الزواج", "The wedding list"), meta: MADE_UP, lines: [{ label: w("الميزانية", "Budget"), value: "120,000" }, { label: w("المدعوون", "Invited"), value: "180" }, { label: w("هل تكفي؟", "Is it enough?"), value: "?" }] },
    title: w("خطة الحفل", "The wedding plan"), status: [w("يفصل الثابت عن المتغيّر", "Splitting fixed from per guest"), w("يحسب المواعيد", "Working out the dates"), w("الخطة جاهزة", "The plan is ready")],
    rows: [{ label: w("التكلفة بهذا العدد", "Cost at this count"), value: "123,560", tone: "bad" }, { label: w("أكثر عدد تتحمله الميزانية", "The most the budget can take"), value: "168", tone: "ok" }, { label: w("طاولات الأهل والأصدقاء", "Tables for family and friends"), value: "8" }],
    verdict: { tone: "warn", text: w("12 ضيفاً أقل تعيدك إلى الميزانية.", "12 fewer guests bring you back inside the budget.") },
  },
  TRAVEL_PLANNER: {
    kind: "ledger", look: "aging", label: w("مثال متحرك: قائمة أماكن تتحول إلى رحلة مرتبة", "Moving example: a list of places becomes an ordered trip"),
    paper: { title: w("قائمة الأماكن", "The list of places"), meta: MADE_UP, lines: [{ label: w("أماكن نريد زيارتها", "Places to visit"), value: "12" }, { label: w("أيام", "Days"), value: "3" }, { label: w("بأي ترتيب؟", "In what order?"), value: "?" }] },
    title: w("الرحلة مرتبة", "The trip in order"), status: [w("يقرأ ساعات العمل", "Reading opening hours"), w("يجمع القريب مع القريب", "Putting near with near"), w("كل يوم جاهز", "Every day is ready")],
    rows: [{ label: w("أماكن بترتيب القائمة", "Places down the list"), value: "10", tone: "bad" }, { label: w("أماكن بعد الترتيب", "Places after ordering"), value: "12", tone: "ok" }, { label: w("دقائق أقل في الطريق", "Fewer minutes on the road"), value: "38", tone: "ok" }],
    verdict: { tone: "ok", text: w("الأماكن الاثنا عشر كلها في ثلاثة أيام، ومع ذلك وقت أقل في الطريق.", "All twelve places in three days, and still less time on the road.") },
  },
  FOLLOW_UP_MANAGER: {
    kind: "ledger", look: "alerts", label: w("مثال متحرك: قائمة عملاء تتحول إلى متابعات اليوم", "Moving example: a customer list becomes today's follow-ups"),
    paper: { title: w("من سألوا ولم يشتروا", "They asked and did not buy"), meta: MADE_UP, lines: [{ label: w("عملاء مفتوحون", "Open customers"), value: "11" }, { label: w("قيمتهم", "What they are worth"), value: "258,600" }, { label: w("من أراسل اليوم؟", "Who do I write to today?"), value: "?" }] },
    title: w("متابعات اليوم", "Today's follow-ups"), status: [w("يحسب دور كل عميل", "Working out who is due"), w("يقدّم من ينتظر ردك", "Putting first who waits for you"), w("القائمة جاهزة", "The list is ready")],
    rows: [{ label: w("على قائمة اليوم", "On today's list"), value: "8", tone: "ok" }, { label: w("ينتظرون ردك أنت", "Waiting for your answer"), value: "3", tone: "warn" }, { label: w("بلغ حدّ الرسائل: توقف", "At the message limit: stop"), value: "1", tone: "bad" }],
    verdict: { tone: "ok", text: w("ابدأ بمن ينتظر ردك، ثم بمن طال انتظاره.", "Start with whoever waits for your answer, then whoever has waited longest.") },
  },
  RECRUITMENT_ASSISTANT: {
    kind: "bars", label: w("مثال متحرك: متقدمون يُرتبون بحسب الشروط", "Moving example: applicants ranked by the needs"),
    paper: { title: w("ثمانية طلبات توظيف", "Eight applications"), meta: MADE_UP, lines: [{ label: w("خبرة المبيعات", "Sales experience"), value: "5" }, { label: w("قيادة فريق", "Leading a team"), value: "3" }, { label: w("من أقابل أولاً؟", "Who do I meet first?"), value: "?" }] },
    title: w("ترتيب المتقدمين", "The applicants, ranked"), status: [w("يقيس كل شرط", "Measuring each need"), w("يستبعد من ينقصه شرط لازم", "Setting aside who lacks a must"), w("الترتيب وسببه", "The order and why")],
    bars: [{ label: w("متقدم 4", "Applicant 4"), value: 95 }, { label: w("متقدم 1", "Applicant 1"), value: 84 }, { label: w("متقدم 2", "Applicant 2"), value: 70, tone: "warn" }],
    verdict: { tone: "ok", text: w("ابدأ بمتقدم 4، واسأله عن الإنجليزية: هي أضعف ما عنده.", "Start with applicant 4 and ask about English: it is their weakest need.") },
  },
  CV_STUDIO: {
    kind: "ledger", look: "figures", label: w("مثال متحرك: سيرة تُقارن بوظيفة", "Moving example: a CV compared with a job"),
    paper: { title: w("سيرة محاسب", "An accountant's CV"), meta: MADE_UP, lines: [{ label: w("وظائف سابقة", "Past jobs"), value: "3" }, { label: w("إنجازات مكتوبة", "Achievements written"), value: "7" }, { label: w("هل تناسب «محلل مالي»؟", "Does it suit “financial analyst”?"), value: "?" }] },
    title: w("السيرة أمام الوظيفة", "The CV against the job"), status: [w("يقرأ المطالب", "Reading the needs"), w("يرتّب السطور", "Ordering the lines"), w("النتيجة جاهزة", "The result is ready")],
    rows: [{ label: w("مطالب أكّد أن سيرته تثبتها", "Needs they confirmed their CV proves"), value: "2", tone: "ok" }, { label: w("مذكورة بلا دليل", "Listed with no proof"), value: "2", tone: "warn" }, { label: w("ليست في السيرة", "Not in the CV"), value: "1", tone: "bad" }],
    verdict: { tone: "warn", text: w("ينقصها مطلب أساسي واحد: لا نكتبه عنك، بل نخبرك به.", "One main need is missing: we do not write it for you, we tell you.") },
  },
  EXAM_BUILDER: {
    kind: "ledger", look: "stamp", label: w("مثال متحرك: خطة اختبار تتحول إلى ثلاثة نماذج", "Moving example: an exam plan becomes three versions"),
    paper: { title: w("خطة الاختبار", "The exam plan"), meta: MADE_UP, lines: [{ label: w("أسئلة", "Questions"), value: "12" }, { label: w("دروس الكتاب", "Lessons in the book"), value: "66" }, { label: w("نماذج مختلفة؟", "Different versions?"), value: "?" }] },
    title: w("النماذج الثلاثة", "The three versions"), status: [w("يكتب الأسئلة", "Writing the questions"), w("يحسب الإجابات", "Working out the answers"), w("النماذج جاهزة", "The versions are ready")],
    rows: [{ label: w("أسئلة مختلفة في النماذج", "Different questions in all"), value: "36", tone: "ok" }, { label: w("درجة كل نموذج", "Marks in each version"), value: "21", tone: "ok" }, { label: w("أسئلة مكررة", "Repeated questions"), value: "0", tone: "ok" }],
    verdict: { tone: "ok", text: w("الدرجات والوقت نفسها في كل نموذج، والأرقام مختلفة.", "The same marks and time in each version, with different numbers.") },
  },
  TEACHER_KIT: {
    kind: "columns", label: w("مثال متحرك: درجات فصل تتحول إلى حصة الغد", "Moving example: a class's marks become tomorrow's lesson"),
    paper: { title: w("كشف الدرجات", "The mark sheet"), meta: MADE_UP, lines: [{ label: w("طلاب", "Pupils"), value: "20" }, { label: w("مهارات", "Skills"), value: "5" }, { label: w("ماذا أعيد شرحه؟", "What do I teach again?"), value: "?" }] },
    title: w("إتقان كل مهارة", "Mastery of each skill"), status: [w("يقرأ الدرجات", "Reading the marks"), w("يبحث عن الأضعف", "Finding the weakest"), w("خطة الغد جاهزة", "Tomorrow's plan is ready")],
    bars: [{ label: w("لفظية", "Word problems"), value: 45, tone: "bad" }, { label: w("نسبة", "Percent"), value: 47, tone: "bad" }, { label: w("كسور", "Fractions"), value: 60, tone: "warn" }, { label: w("جمع", "Addition"), value: 79 }, { label: w("أشكال", "Shapes"), value: 88 }],
    kpis: DASH_KPIS({ label: w("يحتاجون شرح النسبة", "Need percent taught"), value: "12", tone: "bad" }, { label: w("دقائق الشرح", "Teaching minutes"), value: "20" }, { label: w("مجموعات", "Groups"), value: "5" }),
    verdict: { tone: "warn", text: w("اشرح النسبة للجميع، واجلس مع تسعة طلاب في المسائل اللفظية.", "Teach percent to everyone, and sit with nine pupils on word problems.") },
  },
  VIEWER_3D: {
    kind: "tiles", label: w("مثال متحرك: فيلا تُفتح غرفة غرفة", "Moving example: a villa opened room by room"),
    paper: { title: w("مخطط الفيلا", "The villa's plan"), meta: MADE_UP, lines: [{ label: w("أدوار", "Floors"), value: "2" }, { label: w("مساحة الدور", "One floor's area"), value: "140" }, { label: w("كيف تبدو؟", "What will it look like?"), value: "?" }] },
    title: w("المجسم الحي", "The live model"), status: [w("يبني الجدران", "Raising the walls"), w("يفصل الأدوار", "Lifting the floors apart"), w("المس أي غرفة", "Tap any room")],
    bars: [{ label: w("المجلس: 33 م²", "Majlis: 33 m²"), value: 100 }, { label: w("المطبخ: 28 م²", "Kitchen: 28 m²"), value: 100 }, { label: w("المدخل: 27 م²", "Entrance: 27 m²"), value: 100 }, { label: w("الطعام: 24 م²", "Dining: 24 m²"), value: 100 }],
    verdict: { tone: "ok", text: w("كل مساحة محسوبة من أبعاد المجسم نفسه.", "Every area is worked out from the model's own dimensions.") },
  },
  SUPPORT_AGENT: {
    kind: "chat", label: w("مثال متحرك: عميلة تطلب استرجاعاً فيُجاب من السياسة", "Moving example: a customer asks for a return and is answered from the rules"),
    title: w("خدمة العملاء", "Customer support"), status: [w("يقرأ الطلب 1041", "Reading order 1041"), w("يطبّق سياسة 7 أيام", "Applying the 7-day rule"), w("بدأ الاسترجاع", "Return started")],
    chat: [{ from: "team", text: w("أريد استرجاع الفستان", "I want to return the dress") }, { from: "bot", text: w("نعم، بقي لك يومان. بدأت الطلب.", "Yes, you have 2 days left. I started it.") }, { from: "team", text: w("والعطر المفتوح؟", "And the opened perfume?") }, { from: "bot", text: w("لا، المفتوح لا يُسترجع حسب السياسة.", "No, opened items are not returned under the rules.") }],
    verdict: { tone: "ok", text: w("36 من 49 سؤالاً تنتهي وحدها، و13 تذهب إلى موظفك.", "36 of 49 questions settle alone, and 13 go to your staff.") },
  },
  MEETING_TO_ACTION: {
    kind: "ledger", look: "checklist", label: w("مثال متحرك: نص اجتماع يتحول إلى مهام", "Moving example: a meeting's text becomes tasks"),
    paper: { title: w("نص الاجتماع", "The meeting's text"), meta: MADE_UP, lines: [{ label: w("سطور قيلت", "Lines said"), value: "12" }, { label: w("حضور", "People"), value: "4" }, { label: w("من يفعل ماذا؟", "Who does what?"), value: "?" }] },
    title: w("المحضر", "The minutes"), status: [w("يبحث عن الوعود", "Looking for promises"), w("أنت تؤكد", "You confirm"), w("المهام جاهزة", "The tasks are ready")],
    rows: [{ label: w("مهام", "Tasks"), value: "4", tone: "ok" }, { label: w("قرارات", "Decisions"), value: "2", tone: "ok" }, { label: w("مهام ينقصها موعد", "Tasks with no day"), value: "1", tone: "warn" }],
    verdict: { tone: "warn", text: w("طلبية المورد بلا موعد: حدده قبل أن تنسى.", "The supplier order has no day: set one before it is forgotten.") },
  },
  // four made-up answers, counted by the tool's own report (held to it by shared/storeTryouts.test.ts)
  INTERVIEW_SIMULATOR: {
    kind: "bars", label: w("مثال متحرك: مقابلة تكشف أي جزء تنساه من إجابتك", "Moving example: an interview shows which part of your answer you forget"),
    paper: { title: w("أربع إجابات قلتها", "Four answers you gave"), meta: MADE_UP, lines: [{ label: w("أسئلة", "Interview questions"), value: "4" }, { label: w("درجتك", "Your score"), value: "65" }, { label: w("ماذا أنسى دائماً؟", "What do I keep forgetting?"), value: "?" }] },
    title: w("ما ذكرته في إجاباتك", "What your answers held"), status: [w("يسمع إجابتك", "Listening to your answer"), w("يسأل عن الناقص", "Asking for what is missing"), w("التقرير جاهز", "The report is ready")],
    bars: [{ label: w("الموقف", "The situation"), value: 100 }, { label: w("ما فعلته أنت", "What you did"), value: 75 }, { label: w("النتيجة", "The result"), value: 50, tone: "warn" }, { label: w("رقم يثبتها", "A figure to prove it"), value: 25, tone: "bad" }],
    verdict: { tone: "warn", text: w("ابدأ بالنتيجة: نصف إجاباتك لا تقول كيف انتهى الأمر.", "Start with the result: half your answers never say how it ended.") },
  },
  ENGLISH_COACH: {
    kind: "quiz", label: w("مثال متحرك: تمرين إنجليزي يشرح السبب", "Moving example: an English exercise that explains why"),
    title: w("تمرين اليوم", "Today's practice"), status: [w("سؤال من مستواك", "A question at your level"), w("إجابتك", "Your answer"), w("السبب في سطر", "Why, in one line")],
    quiz: { sentence: "She is ___ engineer.", choices: ["a", "an", "the"], picked: "a", answer: "an", why: w("an: لأن engineer تبدأ بصوت متحرك.", "an: “engineer” starts with a vowel sound.") },
    verdict: { tone: "ok", text: w("يعود إليك السؤال بعد قليل حتى تتقنه.", "The question comes back shortly until you have it.") },
  },
  // the figures of the tool's own ready example (client/public/tools/feasibility-builder, the car wash)
  FEASIBILITY_BUILDER: {
    kind: "ledger", look: "checklist", label: w("مثال متحرك: أرقام مشروع تتحول إلى حكم وسببه", "Moving example: a business's figures become a verdict and its reason"),
    paper: { title: w("تقدير مغسلة سيارات", "A car wash on paper"), meta: MADE_UP, lines: [{ label: w("سيارات يومياً", "Cars a day"), value: "45" }, { label: w("المصاريف الثابتة شهرياً", "Fixed costs a month"), value: "36,770" }, { label: w("متى أسترد مالي؟", "When do I get my money back?"), value: "?" }] },
    title: w("دراسة الجدوى", "The feasibility study"), status: [w("يحسب التعادل", "Working out break-even"), w("يمشي على 36 شهراً", "Walking 36 months"), w("الحكم وسببه", "The verdict and why")],
    rows: [{ label: w("التعادل: سيارة يومياً", "Break-even: cars a day"), value: "37", tone: "ok" }, { label: w("شهر استرداد رأس المال", "Payback month"), value: "29", tone: "warn" }, { label: w("أدنى رصيد، في الشهر 5", "Lowest cash, in month 5"), value: "−14,622", tone: "bad" }],
    verdict: { tone: "warn", text: w("ممكن لكن هامشه ضيّق: الاحتياطي لا يكفي أصعب شهر.", "Possible, but tight: the reserve does not cover the hardest month.") },
  },
  // the tool's own «file with a mistake» example (client/public/tools/deck-builder/templates/examples.js): the contract value typed as words in B6
  DECK_BUILDER: {
    kind: "ledger", look: "stamp", label: w("مثال متحرك: قالب المتابعة يُفحص قبل العرض، وتُسمّى الخلية التي فيها مشكلة", "Moving example: the tracking template checked before the deck, and the cell with a problem named"),
    paper: { title: w("بيانات المشروع", "Project data"), meta: MADE_UP, lines: [{ label: w("ميزانية التكلفة", "Cost budget"), value: "192.6" }, { label: w("تاريخ البيانات", "Data date"), value: "2026-11-30" }, { label: w("قيمة العقد: كُتبت بالحروف", "Contract value: typed as words"), value: "B6", tone: "bad" }] },
    title: w("فحص الملف قبل العرض", "File check before the deck"), status: [w("يقرأ أوراق القالب", "Reading the template's sheets"), w("يفحص كل خلية", "Checking every cell"), w("مشكلة واحدة", "1 problem")],
    rows: [{ label: w("ميزانية التكلفة", "Cost budget"), value: "192.6", tone: "ok" }, { label: w("تاريخ البيانات", "Data date"), value: "2026-11-30", tone: "ok" }, { label: w("قيمة العقد ليست رقماً", "Contract value is not a number"), value: "B6", tone: "bad" }],
    verdict: { tone: "bad", text: w("«قيمة العقد» في الخلية B6 يجب أن تكون رقماً. صحّحها ثم ارفع الملف، فيُبنى العرض.", "“Contract value” in cell B6 must be a number. Fix it and upload the file again, and the deck is built.") },
  },
  // the figures of the open try-out's own example (client/public/tools/collections/example.js), held to it by shared/collectionsPlan.test.ts
  COLLECTIONS: {
    kind: "ledger", look: "aging", label: w("مثال متحرك: كشف ذمم يتحول إلى قائمة اليوم ورسائلها", "Moving example: a receivables sheet becomes today's list, with its messages"),
    paper: { title: w("كشف الذمم", "The receivables sheet"), meta: MADE_UP, lines: [{ label: w("إجمالي ما لم يُسدَّد", "Unpaid in all"), value: "158,062.50" }, { label: w("05/11/2026: مايو أم نوفمبر؟", "05/11/2026: May or November?"), value: "?" }, { label: w("من يُذكَّر اليوم؟", "Who gets a reminder today?"), value: "?" }] },
    title: w("قائمة اليوم", "Today's list"), status: [w("يسأل عما لا يتضح", "Asking what isn't clear"), w("تؤكد ما قرأه", "You confirm what it read"), w("الرسائل جاهزة", "Messages ready")],
    rows: [{ label: w("مثال الأفق: متأخر 52 يوماً", "Example Horizon: 52 days late"), value: "57,160", tone: "warn" }, { label: w("مثال القمة: متأخر 146 يوماً", "Example Summit: 146 days late"), value: "30,000", tone: "bad" }, { label: w("مثال النخبة: وعد ولم يسدد", "Example Elite: promised, not paid"), value: "10,125", tone: "bad" }],
    verdict: { tone: "ok", text: w("4 رسائل جاهزة اليوم، وأنت من يرسلها.", "4 messages are ready today, and you send them yourself.") },
  },
  AUTOPILOT: {
    kind: "flow", label: w("مثال متحرك: مرفق بريد يُحفظ ويُرتّب في جدول", "Moving example: a mail attachment filed and laid out in a sheet"),
    paper: { title: w("صندوق البريد", "The inbox"), meta: MADE_UP, lines: [{ label: w("تقرير يومي — 22 ديسمبر", "Daily report — 22 Dec"), value: "PDF" }, { label: w("طلب فحص 118", "Inspection request 118"), value: "DOCX" }, { label: w("تقرير يومي — 21 ديسمبر", "Daily report — 21 Dec"), value: "PDF" }] },
    title: w("من البريد إلى الجدول", "From mail to sheet"), status: [w("يلتقط المرفق", "Picking the attachment"), w("يحفظه في Drive", "Filing it in Drive"), w("صف جديد في Sheets", "New row in Sheets")],
    nodes: [w("Gmail", "Gmail"), w("Drive", "Drive"), w("Sheets", "Sheets")],
    rows: [{ label: w("تقرير يومي — 22 ديسمبر", "Daily report — 22 Dec"), value: "✓" }, { label: w("طلب فحص 118", "Inspection request 118"), value: "✓" }],
    verdict: { tone: "warn", text: w("معاينة: التشغيل المجدول على المحرك الحي لم يُثبت بعد.", "Preview: the scheduled run on the live engine is not proven yet.") },
  },
  "TSL-MONEY": {
    kind: "ledger", label: w("مثال متحرك: مراجعة بنود مستخلص أمام العقد", "Moving example: a valuation's lines checked against the contract"),
    paper: { title: w("المستخلص رقم 7", "Valuation no. 7"), meta: MADE_UP, lines: [{ label: w("بند 2.4 خرسانة — كمية", "Item 2.4 concrete — qty"), value: "1,240" }, { label: w("بند 3.1 حديد — سعر", "Item 3.1 rebar — rate"), value: "4,150" }, { label: w("بند 5.2 لياسة — كمية", "Item 5.2 plaster — qty"), value: "860" }] },
    title: w("تقرير المراجعة", "Review report"), status: [w("يطابق مع العقد", "Matching the contract"), w("تعمل 13 قاعدة", "13 rules running"), w("بندان معلّمان", "2 lines flagged")],
    rows: [{ label: w("2.4 — الكمية فوق العقد", "2.4 — quantity over contract"), value: "+140", tone: "bad" }, { label: w("3.1 — سعر يختلف عن العقد", "3.1 — rate differs from contract"), value: "+150", tone: "bad" }, { label: w("5.2 — مطابق", "5.2 — matches"), value: "✓", tone: "ok" }],
    verdict: { tone: "bad", text: w("المبلغ الموصى باعتماده أقل من المُطالَب به: راجع البندين قبل الاعتماد.", "The amount recommended is below the amount claimed: check the two lines before approving.") },
  },
  "TSL-VALUATIONS": {
    kind: "ledger", look: "stamp", label: w("مثال متحرك: مستخلص يُبنى من الأعمال المعتمدة", "Moving example: a valuation built from approved work"),
    paper: { title: w("الأعمال المعتمدة هذا الشهر", "Work approved this month"), meta: MADE_UP, lines: [{ label: w("طلب فحص 204 — معتمد", "Inspection 204 — approved"), value: "✓" }, { label: w("طلب فحص 211 — معتمد", "Inspection 211 — approved"), value: "✓" }, { label: w("طلب فحص 219 — معتمد", "Inspection 219 — approved"), value: "✓" }] },
    title: w("المستخلص", "The valuation"), status: [w("يجمع المعتمد", "Gathering approved work"), w("يحسب الكميات", "Working out quantities"), w("عند الاستشاري", "With the consultant")],
    rows: [{ label: w("خرسانة القواعد", "Footing concrete"), value: "320 m³" }, { label: w("حديد التسليح", "Reinforcement"), value: "41 t" }, { label: w("أعمال العزل", "Waterproofing"), value: "1,150 m²" }],
    verdict: { tone: "ok", text: w("كل كمية من عمل معتمد، فيُراجع ويُختم بلا ذهاب وإياب.", "Every quantity comes from approved work, so it is reviewed and stamped without back and forth.") },
  },
  "TSL-DAILY": {
    kind: "week", label: w("مثال متحرك: تقارير يومية معتمدة تُجمع أسبوعياً", "Moving example: approved daily reports rolling up into the week"),
    paper: { title: w("التقرير اليومي للموقع", "Site daily report"), meta: MADE_UP, lines: [{ label: w("العمالة", "Labour"), value: "86" }, { label: w("المعدات", "Equipment"), value: "11" }, { label: w("الأنشطة المنفذة", "Activities done"), value: "14" }] },
    title: w("ملخص الأسبوع", "The week's summary"), status: [w("يعتمد التقارير", "Approving the reports"), w("يجمّع الأيام", "Rolling up the days"), w("الملخص جاهز", "Summary ready")],
    bars: [{ label: w("السبت", "Sat"), value: 72 }, { label: w("الأحد", "Sun"), value: 84 }, { label: w("الاثنين", "Mon"), value: 66, tone: "warn" }, { label: w("الثلاثاء", "Tue"), value: 90 }, { label: w("الأربعاء", "Wed"), value: 88 }],
    verdict: { tone: "ok", text: w("خمسة تقارير معتمدة ومجمّدة، والملخص الأسبوعي بلا يوم جمع.", "Five reports approved and frozen, and the weekly summary with no day of collecting.") },
  },
  "TSL-CONTROL": {
    kind: "ring", label: w("مثال متحرك: إنجاز المشروع من الاعتمادات", "Moving example: project progress from the approvals"),
    paper: { title: w("أرقام الإنجاز من كل طرف", "Progress figures from each party"), meta: MADE_UP, lines: [{ label: w("المقاول", "Contractor"), value: "64%" }, { label: w("الاستشاري", "Consultant"), value: "51%" }, { label: w("المالك", "Owner"), value: "?" }] },
    title: w("لوحة الإنجاز", "Progress board"), status: [w("يقرأ الاعتمادات", "Reading the approvals"), w("يحسب الإنجاز", "Working out progress"), w("رقم واحد", "One figure")],
    bars: [{ label: w("الهيكل", "Structure"), value: 78 }, { label: w("التمديدات", "MEP"), value: 46 }, { label: w("التشطيبات", "Finishes"), value: 22, tone: "warn" }, { label: w("الأعمال الخارجية", "External works"), value: 9 }],
    kpis: DASH_KPIS({ label: w("الإنجاز المعتمد", "Approved progress"), value: "53%" }, { label: w("المخطط", "Planned"), value: "58%" }, { label: w("الفرق", "Variance"), value: "−5%", tone: "bad" }),
    verdict: { tone: "ok", text: w("رقم واحد يتفق عليه الجميع، لأنه من الاعتمادات التي وقّعوها.", "One figure everyone accepts, because it comes from the approvals they signed.") },
  },
  "TSL-ITP": {
    kind: "bars", label: w("مثال متحرك: نسبة إنجاز موزونة من الفحوص المعتمدة", "Moving example: weighted progress from approved inspections"),
    paper: { title: w("خطة الفحص والأوزان", "Inspection plan and weights"), meta: MADE_UP, lines: [{ label: w("القواعد", "Footings"), value: "15%" }, { label: w("الأعمدة والأسقف", "Columns and slabs"), value: "35%" }, { label: w("المباني", "Blockwork"), value: "20%" }, { label: w("التشطيب", "Finishing"), value: "30%" }] },
    title: w("الوحدة A-12", "Unit A-12"), status: [w("يستورد الأوزان", "Importing the weights"), w("يقرأ الفحوص المعتمدة", "Reading approved inspections"), w("النسبة محدّثة", "Figure updated")],
    bars: [{ label: w("القواعد", "Footings"), value: 100 }, { label: w("الأعمدة والأسقف", "Columns and slabs"), value: 80 }, { label: w("المباني", "Blockwork"), value: 40 }, { label: w("التشطيب", "Finishing"), value: 0 }],
    kpis: DASH_KPIS({ label: w("الإنجاز الموزون", "Weighted progress"), value: "51%" }, { label: w("فحوص معتمدة", "Approved inspections"), value: "23" }, { label: w("بانتظار الاعتماد", "Awaiting approval"), value: "4", tone: "warn" }),
    verdict: { tone: "ok", text: w("15 + 28 + 8 = 51%: كل نقطة من فحص معتمد فعلاً.", "15 + 28 + 8 = 51%: every point from an inspection actually approved.") },
  },
  "TSL-DOCS": {
    kind: "flow", label: w("مثال متحرك: طلب فحص يمر بين الأطراف", "Moving example: an inspection request moving between parties"),
    paper: { title: w("طلبات على البريد والورق", "Requests on mail and paper"), meta: MADE_UP, lines: [{ label: w("طلب فحص 118", "Inspection request 118"), value: "?" }, { label: w("اعتماد مواد 42", "Material approval 42"), value: "?" }, { label: w("عدم مطابقة 7", "Non-conformance 7"), value: "?" }] },
    title: w("مسار الطلبات", "Request flow"), status: [w("المقاول يرفع", "Contractor raises"), w("الاستشاري يراجع", "Consultant reviews"), w("معتمد ومحفوظ", "Approved and kept")],
    nodes: [w("المقاول", "Contractor"), w("الاستشاري", "Consultant"), w("معتمد", "Approved")],
    rows: [{ label: w("طلب فحص 118 — عند الاستشاري", "Inspection 118 — with the consultant"), value: "2d" }, { label: w("اعتماد مواد 42 — متأخر", "Material approval 42 — overdue"), value: "6d", tone: "bad" }],
    verdict: { tone: "warn", text: w("تعرف عند من كل طلب الآن، ويُنبَّه على المتأخر.", "You know who holds each request now, and what is overdue is flagged.") },
  },
  "TSL-CLOSEOUT": {
    kind: "ledger", look: "checklist", photos: true, label: w("مثال متحرك: ملاحظات تُقفل بصورة قبل التسليم", "Moving example: snags closed with a photo before handover"),
    paper: { title: w("قائمة الملاحظات", "Snag list"), meta: MADE_UP, lines: [{ label: w("تشقق دهان — غرفة 2", "Paint crack — room 2"), value: "!" }, { label: w("باب لا يُغلق — المدخل", "Door won't close — entrance"), value: "!" }, { label: w("بلاط مكسور — المطبخ", "Broken tile — kitchen"), value: "!" }] },
    title: w("سجل الإقفال", "Close-out record"), status: [w("يجمع الملاحظات", "Gathering snags"), w("يقفل بالصور", "Closing with photos"), w("جاهز للتسليم", "Ready for handover")],
    rows: [{ label: w("تشقق دهان — مقفل بصورة", "Paint crack — closed with photo"), value: "✓", tone: "ok" }, { label: w("باب المدخل — مقفل بصورة", "Entrance door — closed with photo"), value: "✓", tone: "ok" }, { label: w("بلاط المطبخ — مفتوح", "Kitchen tile — open"), value: "1", tone: "bad" }],
    verdict: { tone: "warn", text: w("ملاحظة واحدة مفتوحة تظهر الآن، لا يوم التسليم.", "One open snag shows now, not on handover day.") },
  },
  PROJECT: {
    kind: "tiles", label: w("مثال متحرك: الموقع والجودة والتوريد والعقود في لوحة واحدة", "Moving example: site, quality, supply and contracts on one board"),
    paper: { title: w("أربعة ملفات منفصلة", "Four separate files"), meta: MADE_UP, lines: [{ label: w("تقدّم الموقع.xlsx", "site-progress.xlsx"), value: "v14" }, { label: w("سجل الجودة.xlsx", "quality-log.xlsx"), value: "v9" }, { label: w("التوريد.xlsx", "supply.xlsx"), value: "v22" }, { label: w("العقود.xlsx", "contracts.xlsx"), value: "v5" }] },
    title: w("لوحة المشروع", "Project board"), status: [w("يجمع الوحدات", "Bringing modules together"), w("يحسب الأسبوع", "Working out the week"), w("التقرير جاهز", "Report ready")],
    bars: [{ label: w("الموقع", "Site"), value: 62 }, { label: w("الجودة", "Quality"), value: 74 }, { label: w("التوريد", "Supply"), value: 48, tone: "warn" }, { label: w("العقود", "Contracts"), value: 81 }],
    verdict: { tone: "ok", text: w("تقرير الأسبوع من مكان واحد، لا من أربعة ملفات.", "The week's report from one place, not four files.") },
  },
  PMO: {
    kind: "heat", label: w("مثال متحرك: تأخر ومخاطر المحفظة في لوحة واحدة", "Moving example: the portfolio's delay and risk on one board"),
    paper: { title: w("تقارير المشاريع المتفرقة", "Separate project reports"), meta: MADE_UP, lines: [{ label: w("مشروع الشمال", "North project"), value: "?" }, { label: w("مشروع الواحة", "Oasis project"), value: "?" }, { label: w("مشروع البوابة", "Gate project"), value: "?" }] },
    title: w("لوحة المحفظة", "Portfolio board"), status: [w("يقرأ المشاريع", "Reading the projects"), w("يقيس التأخر", "Measuring delay"), w("المخاطر مرتّبة", "Risks ranked")],
    bars: [{ label: w("مشروع الشمال", "North project"), value: 92 }, { label: w("مشروع الواحة", "Oasis project"), value: 61, tone: "bad" }, { label: w("مشروع البوابة", "Gate project"), value: 78, tone: "warn" }],
    kpis: DASH_KPIS({ label: w("مشاريع", "Projects"), value: "3" }, { label: w("متأخر", "Late"), value: "1", tone: "bad" }, { label: w("مخاطر مفتوحة", "Open risks"), value: "7", tone: "warn" }),
    verdict: { tone: "bad", text: w("مشروع الواحة متأخر وأعلى مخاطرة: ابدأ به.", "The Oasis project is late and riskiest: start there.") },
  },
  EXECUTIVE: {
    kind: "ledger", look: "alerts", label: w("مثال متحرك: لوحة الاستثناءات للإدارة العليا", "Moving example: the exceptions board for senior management"),
    paper: { title: w("عشرات التقارير الشهرية", "Dozens of monthly reports"), meta: MADE_UP, lines: [{ label: w("تقرير المشاريع", "Projects report"), value: "42p" }, { label: w("تقرير المالية", "Finance report"), value: "18p" }, { label: w("تقرير الموارد", "Resources report"), value: "11p" }] },
    title: w("الاستثناءات فقط", "Exceptions only"), status: [w("يقرأ المشاريع", "Reading the projects"), w("يفرز الاستثناءات", "Sorting exceptions"), w("3 قرارات تنتظرك", "3 decisions wait for you")],
    rows: [{ label: w("مشروع متأخر عن خط الأساس", "A project behind its baseline"), value: "−6%", tone: "bad" }, { label: w("افتراض سعر البيع تغيّر", "The sale-price assumption changed"), value: "!", tone: "warn" }, { label: w("بقية المشاريع ضمن الخطة", "The other projects are on plan"), value: "✓", tone: "ok" }],
    verdict: { tone: "warn", text: w("لا تقرأ كل شيء: ثلاثة استثناءات تحتاج قرارك.", "No need to read it all: three exceptions need your decision.") },
  },
  P6_MONTHLY_UPDATE: {
    kind: "gantt", label: w("مثال متحرك: تحديث شهري لجدول P6 بالتقدم الفعلي", "Moving example: a monthly P6 update with actual progress"), paper: P6_PAPER,
    title: w("التحديث الشهري", "Monthly update"), status: [w("يُدخل التقدم الفعلي", "Entering actual progress"), w("يعيد الحساب", "Rescheduling"), w("تقرير التأخير جاهز", "Delay report ready")], tasks: P6_TASKS,
    verdict: { tone: "warn", text: w("الهيكل الخرساني على المسار الحرج: تقرير التأخير يبيّن الأثر.", "The concrete frame is on the critical path: the delay report shows the effect.") },
  },
  P6_SMALL: {
    kind: "gantt", label: w("مثال متحرك: جدول P6 بخط أساس ومسار حرج", "Moving example: a P6 schedule with a baseline and critical path"), paper: P6_PAPER,
    title: w("جدول P6", "P6 schedule"), status: [w("يربط الأنشطة", "Linking activities"), w("يحسب المسار الحرج", "Finding the critical path"), w("جاهز للتقديم", "Ready to submit")], tasks: P6_TASKS,
    verdict: { tone: "ok", text: w("خط أساس بعلاقات ومسار حرج، جاهز للتقديم.", "A baseline with logic and a critical path, ready to submit.") },
  },
  P6_MEDIUM: {
    kind: "gantt", label: w("مثال متحرك: جدول P6 محمّل بالموارد والتكلفة", "Moving example: a resource- and cost-loaded P6 schedule"), paper: P6_PAPER,
    title: w("جدول P6 محمّل", "Loaded P6 schedule"), status: [w("يحمّل الموارد", "Loading resources"), w("يحمّل التكلفة", "Loading cost"), w("جاهز للعرض", "Ready for the tender")], tasks: P6_TASKS,
    verdict: { tone: "ok", text: w("كل نشاط بموارده وتكلفته، جاهز لطلب العرض أو المالك.", "Every activity with its resources and cost, ready for a tender or the owner.") },
  },
  POWER_BI: {
    kind: "columns", label: w("مثال متحرك: لوحة Power BI من مصدر بيانات واحد", "Moving example: a Power BI dashboard from one data source"),
    paper: { title: w("ملف Excel للإدارة", "Management Excel file"), meta: MADE_UP, lines: [{ label: w("المبيعات الشهرية", "Monthly sales"), value: "12 tabs" }, { label: w("المصاريف", "Expenses"), value: "8 tabs" }, { label: w("المشاريع", "Projects"), value: "5 tabs" }] },
    title: w("لوحة الإدارة", "Management dashboard"), status: [w("يربط المصدر", "Connecting the source"), w("يبني الصفحات", "Building the pages"), w("اللوحة جاهزة", "Dashboard ready")],
    bars: [{ label: w("أكتوبر", "Oct"), value: 58 }, { label: w("نوفمبر", "Nov"), value: 71 }, { label: w("ديسمبر", "Dec"), value: 86 }],
    kpis: DASH_KPIS({ label: w("الصفحات", "Pages"), value: "5" }, { label: w("مصدر البيانات", "Data source"), value: "1" }, { label: w("النمو", "Growth"), value: "+21%", tone: "ok" }),
    verdict: { tone: "ok", text: w("حتى 5 صفحات تُحدَّث من مصدر واحد، بدل 25 ورقة Excel.", "Up to 5 pages refreshed from one source, in place of 25 Excel tabs.") },
  },
  FEASIBILITY_STUDY: {
    kind: "invest", label: w("مثال متحرك: دراسة جدوى بالتدفق النقدي والحساسية", "Moving example: a feasibility study with cash flow and sensitivity"),
    paper: { title: w("ما تعطينا إياه", "What you give us"), meta: MADE_UP, lines: [{ label: w("الأرض والموقع", "Land and location"), value: "✓" }, { label: w("فكرة المشروع", "Project idea"), value: "✓" }, { label: w("الأسعار المتوقعة", "Expected prices"), value: "✓" }] },
    title: w("الدراسة المنفذة", "The study, done"), status: [w("يبني التدفق النقدي", "Building the cash flow"), w("يختبر الحساسية", "Testing sensitivity"), w("الدراسة جاهزة", "Study ready")],
    kpis: [{ label: w("IRR", "IRR"), value: "17.9%" }, { label: w("NPV", "NPV"), value: "5.4M" }, { label: w("فترة الاسترداد", "Payback"), value: "38m" }],
    verdict: { tone: "ok", text: w("دراسة كاملة بالتدفق النقدي والحساسية، تستلمها ملفاً.", "A full study with cash flow and sensitivity, delivered as a file.") },
  },
  SMALL_AUTOMATION: {
    kind: "flow", label: w("مثال متحرك: عمل أسبوعي متكرر يُؤتمت", "Moving example: a weekly job automated"),
    paper: { title: w("ما يتكرر كل أسبوع", "What repeats every week"), meta: MADE_UP, lines: [{ label: w("نسخ الأرقام من 6 ملفات", "Copy figures from 6 files"), value: "2h" }, { label: w("تنسيق الجدول", "Format the table"), value: "1h" }, { label: w("إرسال الملخص", "Send the summary"), value: "30m" }] },
    title: w("بعد الأتمتة", "After automation"), status: [w("يقرأ الملفات", "Reading the files"), w("يبني الجدول", "Building the table"), w("الملخص جاهز", "Summary ready")],
    nodes: [w("الملفات", "Files"), w("Apps Script", "Apps Script"), w("الجدول", "Sheet")],
    rows: [{ label: w("الأرقام مجمّعة من 6 ملفات", "Figures gathered from 6 files"), value: "✓", tone: "ok" }, { label: w("الجدول منسّق", "Table formatted"), value: "✓", tone: "ok" }],
    verdict: { tone: "ok", text: w("ثلاث ساعات ونصف كل أسبوع تعود لفريقك.", "Three and a half hours a week back for your team.") },
  },
  FOLLOW_UP_WHATSAPP: {
    kind: "chat", label: w("مثال متحرك لمنتج قيد البناء: متابعة على واتساب", "Moving example of a product being built: a WhatsApp follow-up"),
    title: w("مدير المتابعة", "Follow-up manager"), status: [w("محاكاة", "Simulation"), w("محاكاة", "Simulation"), w("قيد البناء", "Being built")],
    chat: [{ from: "bot", text: w("صباح الخير، هل اكتمل صب سقف الدور الثاني؟", "Good morning, is the second-floor slab poured?") }, { from: "team", text: w("باقي ساعتان، ننتظر المضخة.", "Two hours left, waiting for the pump.") }, { from: "bot", text: w("تم. سأذكّرك الساعة 2 ظهراً.", "Noted. I'll remind you at 2 pm.") }],
    verdict: { tone: "warn", text: w("قيد البناء: هذه محاكاة ولا يُباع بعد.", "Being built: this is a simulation and not on sale yet.") },
  },
};

/** An offer with no picture of its own yet (a new one arrives with its pull request) gets one drawn from its own words: its steps as stations, what comes
 * out as the result's lines, and its outcome as the verdict. It says only what its page already says. */
export const fallbackStage = (pitch: StorePitch): StageSpec => ({
  kind: "flow", label: pitch.outcome, title: pitch.outcome,
  // coordinator, 2026-12-23: no «جاهز» on a picture of a tool that has not passed its quality card; the picture is an example and says so. Its rows
  // are what comes out, with no figure, so it never calls them a result (site check, 2026-12-25)
  status: [w("يقرأ المثال", "Reading the example"), w("يحسب", "Working it out"), w("ما تستلمه", "What you get")],
  nodes: pitch.how.slice(0, 3), rows: pitch.outputs.slice(0, 3).map(output => ({ label: output, value: "✓", tone: "ok" as const })),
  verdict: { tone: pitch.readiness === "live" ? "ok" : "warn", text: pitch.limits && pitch.readiness !== "live" ? pitch.limits : pitch.solution },
});
