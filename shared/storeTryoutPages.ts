// The product pages' own words for shared/storeTryouts.ts, loaded only with a product's page (client/src/pages/ProductDetail.tsx), never with the store's list.
import type { StorePitch, Words } from "./storeMarketing";

const w = (ar: string, en: string): Words => ({ ar, en });
export type TryoutPage = { problem: Words; solution: Words; how: readonly Words[]; audience?: Words; faq?: readonly { q: Words; a: Words }[] };

export const TRYOUT_PAGES: Readonly<Record<string, TryoutPage>> = {
  SHIFT_PLANNER: {
    problem: w("تكتب جدول الأسبوع بيدك، ثم تكتشف يوم الخميس أن موظفاً أغلق المحل ليلاً ويفتحه صباحاً، وأن وردية بلا أحد.", "You write the week by hand, then find on Thursday that someone closes at night and opens the next morning, and one shift has nobody."),
    solution: w("يعرف لكل موظف إجازته وساعاته القصوى وما يجيده، ولكل وردية كم تحتاج. يملأ الأسبوع بلا تعارض، ويشرح كل تعارض في جدولك بسببه، ويقترح من يغطي الغياب ومن يبادل من.", "It knows each person's days off, hour limit and skills, and what each shift needs. It fills the week with no clash, explains every clash in your own table by its reason, and says who can cover an absence or who can swap."),
    how: [w("انظر إلى جدول كُتب باليد وتعارضاته", "See a hand-written week and its clashes"), w("املأه في لمسة", "Fill it in one tap"), w("غيّب موظفاً وشاهد من يغطيه", "Mark someone away and see who covers")],
    faq: [{ q: w("هل يطبّق نظام العمل السعودي؟", "Does it apply Saudi labour law?"), a: w("يطبّق الحدود التي تضعها أنت: الساعات القصوى والراحة بين ورديتين والإجازات. مطابقتها للنظام تبقى مسؤوليتك.", "It applies the limits you set: maximum hours, rest between shifts and days off. Matching them to the law stays with you.") }],
  },
  LIFE_BUDGET: {
    problem: w("ينتهي الشهر بخير فتظن أن الراتب يكفي، ثم يأتي العيد والتأمين والسفر والمدارس في أشهر متقاربة.", "The month ends well and you think the salary is enough, then Eid, insurance, travel and school land within a few months."),
    solution: w("يمشي على سنتك شهراً بشهر ويضع كل مصروف كبير في شهره، فيريك الشهر الذي ينكسر فيه الرصيد، وكم توفّر من الآن، وما الذي يصلحه لو غيّرته، ومتى تنتهي ديونك بكل طريقة سداد.", "It walks your year month by month with each big cost in its own month, so you see the month your balance breaks, what to set aside from now, which change fixes it, and when your debts end under each way of paying."),
    audience: w("لكل من يعيش على راتب شهري: فرد أو أسرة عليها أقساط ومصاريف موسمية.", "Anyone living on a monthly salary: a person or a family with instalments and seasonal costs."),
    how: [w("انظر أين يذهب الراتب", "See where the salary goes"), w("المس الشهر الأحمر لترى سببه", "Tap the red month to see why"), w("جرّب تغييراً حتى تبقى السنة فوق الصفر", "Try a change until the year stays above zero")],
    faq: [{ q: w("هل تُحفظ أرقامي؟", "Are my figures kept?"), a: w("لا. الحساب يجري داخل متصفحك ولا يُرسل منه شيء.", "No. It is worked out inside your browser and nothing is sent.") }, { q: w("هل هي نصيحة مالية؟", "Is it financial advice?"), a: w("لا. هي حساب لأرقامك أنت، والقرار لك.", "No. It is arithmetic on your own figures, and the decision is yours.") }],
  },
  PROPERTY_SIMULATOR: {
    problem: w("يبدو الإيجار أكبر من القسط، ثم تأتي أشهر فارغة وصيانة ورسوم، فتدفع من جيبك كل شهر.", "The rent looks bigger than the instalment, then come empty months, upkeep and fees, and you pay out of your pocket every month."),
    solution: w("يحسب القسط والإيجار بعد الأشهر الفارغة والصيانة والرسوم، ثم البيع في نهاية المدة، فيقول لك ما يبقى كل شهر والعائد السنوي على مالك. ثم يضيف ما تخشاه ويرتّب المخاطر بحسب ما تأخذه من ربحك.", "It works out the instalment, the rent after empty months, upkeep and fees, and the sale at the end, so you know what you keep each month and the yearly return on your money. Then it adds what worries you and ranks each risk by what it takes from your gain."),
    how: [w("اختر أحد عقارين", "Pick one of two homes"), w("أضف ما تخشاه", "Add what worries you"), w("اقرأ الحكم وقارن بين العقارين", "Read the verdict and compare the two")],
    faq: [{ q: w("هل الأسعار والنسب من السوق؟", "Are the prices and rates from the market?"), a: w("لا. كلها أرقام مثال، وليست أسعار سوق ولا عرض تمويل. والحساب لا يشمل الزكاة والضرائب.", "No. They are all example figures, not market prices or a finance offer. Zakat and taxes are not included.") }],
  },
  FEASIBILITY_BUILDER: {
    problem: w("تفتح المشروع على تقدير في رأسك، ثم ينفد النقد في الأشهر الأولى قبل أن تصل المبيعات إلى طاقتها.", "You open on a guess in your head, then cash runs out in the first months before sales reach full pace."),
    solution: w("تختار نشاطاً قريباً من مشروعك وتعدّل تكاليف البدء والمصاريف والمبيعات والتمويل، فيُحسب الحكم وسببه: رأس المال، والتعادل، وأدنى رصيد وفي أي شهر، وشهر الاسترداد. وكل رقم وضعناه مثالاً مكتوب عليه أنه تقديري.", "Pick a business close to yours and adjust startup costs, running costs, sales and funding: the verdict and its reasons are worked out, with the capital, the break-even, the lowest cash and its month, and the payback month. Every example figure says it is an estimate."),
    how: [w("اختر نشاطاً من خمسة أمثلة", "Pick one of five example businesses"), w("راجع التكاليف والمبيعات والتمويل", "Go through costs, sales and funding"), w("اقرأ الحكم وأصعب شهر نقدي", "Read the verdict and the hardest cash month")],
    faq: [{ q: w("هل أرقام الأمثلة أرقام سوق؟", "Are the example figures market data?"), a: w("لا. هي أمثلة تقريبية للتوضيح، ومكتوب عليها ذلك. استبدلها بعروض أسعار حقيقية قبل أي قرار.", "No. They are rough illustrations and say so. Replace them with real quotes before any decision.") }],
  },
};

/** An offer's words with its page text joined in; any other offer as it is. */
export const withPageWords = (pitch: StorePitch): StorePitch => {
  const page = TRYOUT_PAGES[pitch.id];
  return page ? { ...pitch, ...page } : pitch;
};
