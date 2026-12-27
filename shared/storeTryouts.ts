// Owner, 2026-12-24 («علي بكل المنتجات اللذي رشحها تكون بالمتجر»): the products of his list of thirty that are neither a server tool (shared/storeCatalog.ts
// DASHIO_TOOLS) nor a platform. Each is a page that runs in the visitor's browser on made-up data (client/public/tools/<slug>). None is on sale: no price
// row, no server tool code, no migration; each opens to a buyer's own data and gets a price only after its quality card and the owner's word.
//
// Size rule (coordinator, 2026-12-24): this file is in the store's first load, so an entry holds only what its card shows. The page's own words (problem,
// solution, steps, questions) are in shared/storeTryoutPages.ts, which only the product page loads.
import type { Words, StoreNeed, StoreRole, StoreSector } from "./storeMarketing";

export type Tryout = {
  id: string;
  need: StoreNeed;
  roles: readonly StoreRole[];
  sectors: readonly StoreSector[];
  name: { ar: string; en: string };
  /** the one line of its card: what the buyer gets */
  outcome: Words;
  outputs: readonly Words[];
  /** its real job needs a language model that is not approved yet: until then it works with choices written beforehand, and its card says so */
  choices?: true;
  /** its frozen version passed the quality thread's hidden check: open to use, free, with no price and refused by the server for sale (SALE_HELD) */
  open?: true;
  /** on sale at the price the store's database holds for its own id. Only together with its code in TOOL_CODES (server/productTrials.ts), its line in TOOL_SKU and the
   *  migration that lets the database name it and gives its price: the store then sells it, and its page asks for the purchase before the finished file (data-sale) */
  sold?: true;
};

const w = (ar: string, en: string): Words => ({ ar, en });

export const TRYOUTS: readonly Tryout[] = [
  // in the order of the owner's list
  {
    id: "BOOKING_AGENT", need: "agents", roles: ["owner", "operations"], sectors: ["small_business"], open: true,
    name: { ar: "Booking Agent — وكيل الحجوزات", en: "Booking Agent" },
    outcome: w("يحجز لعملائك في الوقت الذي يصلح فعلاً، ويعيد ترتيب اليوم حين يغيب موظف أو يُلغى موعد", "Books your customers at a time that really works, and rearranges the day when someone is away or cancels"),
    outputs: [w("مواعيد بلا تعارض", "Bookings that never clash"), w("بديل قريب حين يمتلئ اليوم", "A near alternative when the day is full"), w("رسالة جاهزة لكل من تغيّر موعده", "A ready message for each moved customer")],
  },
  {
    id: "SUPPORT_AGENT", choices: true, need: "agents", roles: ["owner", "operations", "sales"], sectors: ["retail", "small_business"],
    name: { ar: "Customer Support Agent — وكيل خدمة العملاء", en: "Customer Support Agent" },
    outcome: w("يرد على أسئلة عملائك من سياستك المكتوبة، ويحوّل إلى موظفك ما لا يحق له أن يقرره", "Answers customers from your written rules, and passes to your staff what it has no right to decide"),
    outputs: [w("رد مع القاعدة التي بُني عليها", "An answer with the rule behind it"), w("بدء الاسترجاع والاستبدال", "Returns and exchanges started"), w("ملخص لكل سؤال يصل إلى موظف", "A summary of each question a person gets")],
  },
  {
    id: "FOLLOW_UP_MANAGER", need: "agents", roles: ["sales", "owner"], sectors: ["small_business", "contracting"], open: true,
    name: { ar: "Follow-up Manager — مدير المتابعة", en: "Follow-up Manager" },
    outcome: w("سألوا ولم يشتروا: من تراسل اليوم، ولماذا، ومتى تتوقف", "They asked and did not buy: who to write to today, why, and when to stop"),
    outputs: [w("قائمة اليوم وسبب كل اسم فيها", "Today's list, with the reason for each name"), w("رسالة جاهزة بكلامك", "A message ready in your own words"), w("شهر يُغلق بلا فرق: سألوا واشتروا وانتهوا وبقوا", "A month that closes: asked, bought, ended, still open")],
  },
  {
    id: "RECRUITMENT_ASSISTANT", need: "agents", roles: ["owner", "operations"], sectors: ["small_business", "retail"],
    name: { ar: "Recruitment Assistant — مساعد التوظيف", en: "Recruitment Assistant" },
    outcome: w("المتقدمون مرتبون بحسب شروطك أنت، ومع كل ترتيب سببه وأسئلة مقابلته", "Applicants ranked by your own needs, each with the reason and the questions to ask"),
    outputs: [w("ترتيب بسبب مكتوب", "A ranking with a written reason"), w("من ينقصه شرط لازم", "Who lacks a must"), w("أسئلة مقابلة لكل متقدم", "Interview questions for each one")],
  },
  {
    id: "SHIFT_PLANNER", need: "agents", roles: ["owner", "operations"], sectors: ["restaurants", "retail", "small_business"], open: true,
    name: { ar: "Shift Planner — جدول الورديات", en: "Shift Planner" },
    outcome: w("جدول الأسبوع بلا تعارض: يغطي أكثر ما يمكن من الورديات، وكل موظف يأخذ إجازته وراحته", "The week's shifts with no clash: as many covered as can be, every person with their day off and their rest"),
    outputs: [w("جدول أسبوع كامل في لمسة", "A full week in one tap"), w("كل تعارض باسمه وسببه", "Every clash with its name and reason"), w("من يغطي حين يغيب أحدهم", "Who covers when someone is away")],
  },
  {
    id: "MEETING_TO_ACTION", choices: true, need: "agents", roles: ["operations", "owner"], sectors: ["consulting", "contracting", "small_business"],
    name: { ar: "Meeting to Action — من الاجتماع إلى المهام", en: "Meeting to Action" },
    outcome: w("من نص الاجتماع إلى محضر ومهام، لكل منها صاحب وموعد أكدتهما أنت", "From the meeting's text to minutes and tasks, each with an owner and a day you confirmed"),
    outputs: [w("مهام مرتبة بالموعد", "Tasks in order of day"), w("القرارات والأسئلة المفتوحة", "Decisions and open questions"), w("تنبيه لما ينقصه صاحب أو موعد", "A flag on what lacks an owner or a day")],
  },
  {
    id: "CV_STUDIO", need: "careers", roles: [], sectors: [], open: true,
    name: { ar: "CV Studio — استوديو السيرة", en: "CV Studio" },
    outcome: w("سيرتك مرتبة للوظيفة التي تريدها، بالعربية والإنجليزية، دون كلمة مخترعة عنك", "Your CV ordered for the job you want, in Arabic and English, with no word invented about you"),
    outputs: [w("سيرة Word وPDF: ثلاثة أشكال وخمسة ألوان ولغتان", "A CV in Word and PDF: three looks, five colours, two languages"), w("ما تثبته سيرتك وما ينقصها", "What your CV proves and what it lacks"), w("خطاب تقديم من سطورك للوظيفة نفسها", "A cover letter from your own lines, for the same job")],
  },
  {
    id: "INTERVIEW_SIMULATOR", choices: true, need: "careers", roles: [], sectors: [],
    name: { ar: "Interview Simulator — محاكي المقابلات", en: "Interview Simulator" },
    outcome: w("تدرّب على أسئلة المقابلة والوقت يعمل، وقيّم إجابتك بنفسك، ثم أكمل كل جزء نسيته", "Practise interview questions against the clock, judge your own answer, then complete every part you forgot"),
    outputs: [w("أسئلة لثلاث وظائف", "Questions for three jobs"), w("وقت كل إجابة", "The time of each answer"), w("تقرير بما تبدأ به", "A report on where to start")],
  },
  {
    id: "ENGLISH_COACH", choices: true, need: "careers", roles: [], sectors: [],
    name: { ar: "English Coach — مدرب الإنجليزية", en: "English Coach" },
    outcome: w("تمارين على الأخطاء التي يقع فيها المتحدث بالعربية، تعيد لك ما أخطأت فيه", "Practice on the slips Arabic speakers make, bringing back what you missed"),
    outputs: [w("شرح في سطر بعد كل إجابة", "One line of why after each answer"), w("مستواك في خمس مهارات", "Your level in five skills"), w("مراجعة في وقتها", "Review at the right time")],
  },
  {
    // frozen version 2026-12-25c: 3,156 figures, balances and follow-ups worked out again by the quality thread, none wrong (coordinator, 2026-12-25)
    id: "LIFE_BUDGET", need: "careers", roles: [], sectors: [], open: true,
    name: { ar: "Life Budget — ميزانية حياتك", en: "Life Budget" },
    outcome: w("راتبك على سنة كاملة: في أي شهر ينكسر رصيدك، وأصغر تغيير يمنعه", "Your salary over a full year: the month your balance breaks, and the smallest change that stops it"),
    outputs: [w("رصيدك شهراً بشهر", "Your balance month by month"), w("كم تصرف يومياً بأمان", "What is safe to spend a day"), w("ملف Excel بمعادلات تكمل عليه كل شهر", "An Excel file of live formulas to carry on with each month")],
  },
  {
    id: "WEDDING_PLANNER", need: "careers", roles: [], sectors: [],
    name: { ar: "Wedding Planner — مخطط الزواج", en: "Wedding Planner" },
    outcome: w("كم ضيفاً تتحمل ميزانيتك، ومتى تبدأ كل مهمة، ومن يجلس مع من", "How many guests your budget can take, when to start each task, and who sits with whom"),
    outputs: [w("أكثر عدد ضيوف تتحمله الميزانية", "The most guests the budget can take"), w("آخر أسبوع لكل مهمة", "The last week for each task"), w("توزيع الطاولات بقواعدك", "Tables seated by your rules")],
  },
  {
    id: "TRAVEL_PLANNER", need: "careers", roles: [], sectors: [],
    name: { ar: "Travel Planner — مخطط الرحلات", en: "Travel Planner" },
    outcome: w("أيام رحلتك مرتبة بأقل تنقل، وكل مكان في ساعات عمله", "Your trip's days in order with the least travel, every place inside its opening hours"),
    outputs: [w("خط سير كل يوم بالساعة", "Each day's route by the hour"), w("خريطة لكل يوم", "A map for each day"), w("تكلفة التذاكر والتنقل", "Tickets and rides added up")],
  },
  {
    // the whole book, version b: 2026-12-25a passed on accuracy but most of its percentage questions were not in the sixth-grade book (coordinator, 2026-12-25)
    id: "EXAM_BUILDER", need: "education", roles: [], sectors: [], open: true,
    name: { ar: "Exam Builder — منشئ الاختبارات", en: "Exam Builder" },
    outcome: w("اختبار رياضيات للصف السادس بنماذج مختلفة، ومفتاح إجابة محسوب", "A sixth-grade maths exam in different versions, with a worked-out answer key"),
    outputs: [w("ورقة Word لكل طالب بأرقام مختلفة", "A Word paper for each pupil, with different numbers"), w("ملف للمعلم فيه المفتاح ومعنى كل خطأ", "A teacher's file with the key and what each mistake means"), w("الدرجات والوقت المتوقع", "Marks and expected time")],
  },
  {
    id: "TEACHER_KIT", need: "education", roles: [], sectors: [],
    name: { ar: "Teacher Kit — حقيبة المعلم", en: "Teacher Kit" },
    outcome: w("من درجات الاختبار إلى حصة الغد: ماذا تعيد شرحه، ولمن، وفي كم دقيقة", "From test marks to tomorrow's lesson: what to teach again, to whom, and for how many minutes"),
    outputs: [w("المهارة الأضعف ومن يحتاجها", "The weakest skill and who needs it"), w("خطة الحصة بالدقيقة", "The lesson by the minute"), w("مجموعات متوازنة", "Balanced groups")],
  },
  {
    id: "PROPERTY_SIMULATOR", need: "education", roles: ["owner", "finance"], sectors: ["real_estate"],
    name: { ar: "Property Simulator — محاكي العقار", en: "Property Simulator" },
    outcome: w("قبل أن تشتري للتأجير: ماذا يبقى لك كل شهر، وماذا لو فرغ العقار أو نزل السعر", "Before you buy to let: what you keep each month, and what if it stands empty or the price falls"),
    outputs: [w("العائد السنوي على ما دفعته حتى يوم البيع", "The yearly return on your own money, up to the sale"), w("أقل إيجار لا تدفع معه من جيبك", "The lowest rent that covers itself"), w("مقارنة عقارين تحت الظرف نفسه", "Two homes under the same conditions")],
  },
  {
    id: "FEASIBILITY_BUILDER", need: "education", roles: ["owner", "finance"], sectors: ["small_business", "restaurants", "retail"], open: true,
    name: { ar: "Feasibility Builder — دراسة جدوى لمشروعك", en: "Feasibility Builder" },
    outcome: w("اعرف قبل أن تفتح مشروعك: كم تحتاج، ومتى تتعادل، ومتى تسترد مالك", "Know before you open: what you need, when you break even and when you get your money back"),
    outputs: [w("رأس المال ونقطة التعادل وشهر الاسترداد", "Capital, break-even and payback month"), w("تدفق نقدي 36 شهراً وأصعب شهر فيه", "A 36-month cash flow and its hardest month"), w("دراسة PDF وWord، وملف Excel يعيد الحساب", "A study in PDF and Word, and an Excel file that recalculates")],
  },
  {
    id: "VIEWER_3D", need: "education", roles: ["owner", "sales"], sectors: ["real_estate", "consulting"],
    name: { ar: "Interactive 3D Viewer — العارض ثلاثي الأبعاد", en: "Interactive 3D Viewer" },
    outcome: w("مجسم يدور حوله المشتري داخل موقعك، ويفتح أدواره ويعرف مساحة كل غرفة", "A model the buyer turns inside your site, opens floor by floor and reads each room's area"),
    outputs: [w("مجسم حي على الجوال والكمبيوتر", "A live model on phone and computer"), w("أدوار مفصولة ومخطط مقطوع", "Floors lifted apart and a cut plan"), w("مساحة كل غرفة", "Each room's area")],
  },
  {
    // the first try-out open to the buyer's own file (its frozen version v1m passed quality's hidden files with no wrong figure, coordinator 2026-12-25); not sold yet (SALE_HELD)
    id: "DECK_BUILDER", open: true, need: "automation", roles: ["operations", "owner"], sectors: ["contracting", "consulting"],
    name: { ar: "Deck Builder — منشئ عروض المشاريع", en: "Deck Builder" },
    outcome: w("املأ قالب المتابعة الشهري فتنزّل عرض PowerPoint لإدارتك، بأرقام فُحصت بين الأوراق قبل أن تُعرض", "Fill in the monthly tracking template and download a PowerPoint for your management, its figures checked across sheets before they are shown"),
    outputs: [w("فحص الملف أولاً بالورقة والخلية", "The file checked first, by sheet and cell"), w("عرض PowerPoint برسوم تُعدَّل بياناتها من داخله", "A PowerPoint whose charts you edit inside it"), w("القرار المطلوب وأثر كل خيار", "The decision asked for and what each option does")],
  },
];
export const TRYOUT_IDS: readonly string[] = TRYOUTS.map(item => item.id);
export const isTryout = (id: string) => TRYOUT_IDS.includes(id);
