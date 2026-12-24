// The product pages' own words for shared/storeTryouts.ts, loaded only with a product's page (client/src/pages/ProductDetail.tsx), never with the store's list.
import type { StorePitch, Words } from "./storeMarketing";

const w = (ar: string, en: string): Words => ({ ar, en });
export type TryoutPage = { problem: Words; solution: Words; how: readonly Words[]; audience?: Words; faq?: readonly { q: Words; a: Words }[] };

export const TRYOUT_PAGES: Readonly<Record<string, TryoutPage>> = {
  FOLLOW_UP_MANAGER: {
    problem: w("ترسل عرض السعر ثم تنشغل، فيشتري العميل من غيرك وأنت لم تسأله مرة ثانية.", "You send the quote, get busy, and the customer buys elsewhere while you never asked again."),
    solution: w("يحسب متى يحين دور كل عميل حسب مرحلته وعدد رسائلك، ويقدّم من حدّد لك يوماً ثم الأكبر قيمة، ويعطيك رسالة مكتوبة لكل حالة. وبعد أربع رسائل بلا رد يطلب منك أن تتصل أو تغلق.", "It works out when each customer is due by their stage and how many messages you sent, puts whoever named a day first and then the largest amount, and gives you a written message for each case. After four messages with no answer it asks you to call or close."),
    how: [w("افتح قائمة اليوم", "Open today's list"), w("أرسل الرسالة وقل ما حدث", "Send the message and say what happened"), w("يحسب الموعد التالي وحده", "It works out the next date itself")],
    faq: [{ q: w("هل يرسل الرسائل عني؟", "Does it send the messages for me?"), a: w("لا. يجهّز الرسالة وأنت ترسلها. الرسائل نماذج مكتوبة، لا يؤلفها ذكاء اصطناعي.", "No. It prepares the message and you send it. The messages are written templates, not composed by AI.") }],
  },
  RECRUITMENT_ASSISTANT: {
    problem: w("تصلك طلبات كثيرة، فتقابل من أعجبك اسمه أو شكل سيرته، ويفوتك الأنسب.", "Many applications arrive, you meet the ones whose name or layout you liked, and the best fit slips by."),
    solution: w("تحدد شروطك وأهمية كل منها، فيقيس إجابات كل متقدم بقاعدة مكتوبة ويرتّبهم مع السبب، ويفصل من لم يجب عن سؤال عمن لا يحققه، ويخبرك إن كان الأول متقارباً مع غيره.", "You set your needs and how much each matters; it measures each applicant's answers by a written rule, ranks them with the reason, keeps an unanswered question apart from a no, and tells you when first place is close."),
    how: [w("حدد أهمية كل شرط", "Set how much each need matters"), w("اقرأ الترتيب وسببه", "Read the order and the reason"), w("خذ أسئلة المقابلة معك", "Take the interview questions with you")],
    faq: [{ q: w("هل يقرأ ملفات السير الذاتية؟", "Does it read CV files?"), a: w("ليس بعد. يعمل على إجابات نموذج تقديم منظم، لأن قراءة السير المختلفة تحتاج ذكاءً اصطناعياً لم نعتمده بعد.", "Not yet. It works on the answers of a structured application form; reading CVs of every shape needs AI we have not approved yet.") }, { q: w("هل يقرر عني؟", "Does it decide for me?"), a: w("لا. يرتّب ويشرح، والقرار والمقابلة لك.", "No. It ranks and explains; the decision and the interview are yours.") }],
  },
  CV_STUDIO: {
    problem: w("ترسل السيرة نفسها لكل وظيفة، فلا يرى صاحب العمل ما يبحث عنه في الثواني الأولى.", "You send the same CV to every job, so the employer does not see what they look for in the first seconds."),
    solution: w("يقارن سيرتك بمطالب الوظيفة، ويقدّم السطور التي تهمها، ويفرّق بين مهارة أثبتّها بعمل ومهارة ذكرتها فقط، ويقول ما ينقصك دون أن يكتبه عنك. ثم يفحص الفجوات والأرقام والطول.", "It compares your CV with the job's needs, moves up the lines that matter to it, tells a skill you proved from one you only listed, and says what is missing without writing it for you. Then it checks gaps, figures and length."),
    audience: w("للباحثين عن عمل، ولمن يغيّر مجاله أو يتقدم لأكثر من وظيفة.", "For job seekers, and for anyone changing field or applying to more than one job."),
    how: [w("اختر الوظيفة", "Pick the job"), w("شاهد ما تثبته سيرتك وما ينقصها", "See what your CV proves and what it lacks"), w("اختر الشكل واللغة", "Choose the look and the language")],
    faq: [{ q: w("هل يضمن تجاوز أنظمة الفرز؟", "Does it guarantee passing screening systems?"), a: w("لا أحد يضمن ذلك. نفحص الوضوح والمطابقة بقواعد مكتوبة، ولا نعد بقبول.", "Nobody can guarantee that. We check clarity and match by written rules and promise no acceptance.") }],
  },
  BOOKING_AGENT: {
    problem: w("الحجوزات تأتي في الرسائل، فيُحجز موعدان في وقت واحد، وتتصل بخمس عميلات حين تغيب موظفة.", "Bookings arrive in messages, two land at the same time, and you ring five customers when someone is away."),
    solution: w("يعرف مدة كل خدمة ومن يقدمها ووقت التنظيف بعدها والاستراحات، فلا يعرض إلا وقتاً يصلح. وحين يغيب موظف ينقل مواعيده ويجهّز رسالة لكل عميل، وحين يُلغى موعد يعرضه على قائمة الانتظار.", "It knows how long each service takes, who does it, the tidy-up after it and the breaks, so it offers only times that work. When someone is away it moves their bookings and prepares each customer's message; when a visit is cancelled it offers the place to the waiting list."),
    how: [w("احجز كأنك عميل", "Book as a customer"), w("غيّب موظفاً أو ألغِ موعداً", "Send someone home or cancel a visit"), w("شاهد الجدول والرسائل الجاهزة", "See the calendar and the ready messages")],
    faq: [{ q: w("هل يرد على واتساب؟", "Does it answer on WhatsApp?"), a: w("ليس بعد. التجربة تعمل باختيارات جاهزة داخل الصفحة، ولا ترسل أي رسالة ولا تفهم الكلام الحر.", "Not yet. The try-out works by ready choices inside the page, sends no message and does not understand free text.") }],
  },
  WEDDING_PLANNER: {
    problem: w("تطبع الدعوات ثم تكتشف أن العدد أكبر من الميزانية، وأن القاعة كان يجب أن تُحجز قبل شهر.", "You print the cards, then find the list is bigger than the budget and the hall should have been booked a month ago."),
    solution: w("يفصل التكاليف الثابتة عن التي تكبر مع كل ضيف فيعطيك أكثر عدد يناسبك، ويحسب من يوم الحفل إلى الوراء آخر أسبوع لكل مهمة، ويوزّع العائلات على أقل عدد طاولات بقواعدك أنت.", "It splits fixed costs from those that grow with each guest to give the most you can invite, counts back from the day to each task's last week, and seats the families at the fewest tables by your own rules."),
    audience: w("للعروسين وأهلهما، ولمن ينظم الحفل نيابة عنهم.", "For couples and their families, and for whoever arranges the day for them."),
    how: [w("ضع الميزانية وعدد المدعوين", "Set the budget and the guests"), w("شاهد المهام التي تبدأ الآن", "See which tasks start now"), w("رتّب من يجلس مع من", "Settle who sits with whom")],
    faq: [{ q: w("هل الأسعار أسعار قاعات حقيقية؟", "Are the prices from real halls?"), a: w("لا. كلها أرقام مثال، فاستبدلها بعروض الأسعار التي تصلك.", "No. They are all example figures; replace them with the quotes you get.") }],
  },
  TRAVEL_PLANNER: {
    problem: w("تكتب قائمة أماكن، ثم تقطع المدينة ذهاباً وإياباً وتصل إلى المتحف بعد أن أغلق.", "You write a list of places, then cross the city back and forth and reach the museum after it closed."),
    solution: w("يجمع القريب مع القريب في يوم واحد، ويرتّب كل يوم حسب ساعات العمل ويترك وقتاً للغداء، ويقول لك ما لا يسعه الوقت. ويعيد الترتيب فور أن تضيف مكاناً أو تحذفه.", "It puts near places on the same day, orders each day by opening hours with time for lunch, and says what does not fit. Add or drop a place and it is rearranged at once."),
    audience: w("للمسافرين أفراداً وعائلات، ولمن يرتّب رحلة لغيره.", "For people and families who travel, and for whoever plans a trip for others."),
    how: [w("اختر الأماكن وعدد الأيام", "Pick the places and the days"), w("شاهد كل يوم على الخريطة", "See each day on the map"), w("احذف أو أضف حتى يناسبك", "Drop or add until it suits you")],
    faq: [{ q: w("هل المدينة حقيقية؟", "Is the city real?"), a: w("لا. المدينة والأماكن والأسعار مختلقة للتجربة، والأوقات تقدير بلا زحام.", "No. The city, places and prices are made up for the try-out, and times are estimates with no traffic.") }],
  },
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
