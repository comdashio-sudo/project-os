// The product pages' own words for shared/storeTryouts.ts, loaded only with a product's page (client/src/pages/ProductDetail.tsx), never with the store's list.
import type { StorePitch, Words } from "./storeMarketing";

const w = (ar: string, en: string): Words => ({ ar, en });
export type TryoutPage = { problem: Words; solution: Words; how: readonly Words[]; audience?: Words; faq?: readonly { q: Words; a: Words }[]; /** what the tool covers today, said by the title */ covers?: Words };

export const TRYOUT_PAGES: Readonly<Record<string, TryoutPage>> = {
  DECK_BUILDER: {
    problem: w("تقرير الحالة الشهري يأخذ يوماً من النسخ إلى PowerPoint، ورقم لا يتفق بين ورقتين يصل إلى الإدارة دون أن يلاحظه أحد.", "The monthly status report takes a day of copying into PowerPoint, and a figure that disagrees between two sheets reaches management unnoticed."),
    solution: w("نزّل قالب Excel واملأه ببيانات مشروعك، ثم ارفعه. تقرأ الأداة القالب وحده، وتسمّي الخلية التي فيها مشكلة، وتسألك عما لا يتضح من ملفك، ثم تبني عرضاً فيه القرار المطلوب والنقد والمخاطر والخطوات التالية. يُقرأ الملف ويُبنى العرض داخل متصفحك.", "Download the Excel template, fill it with your project's data, then upload it. The tool reads that template only, names the cell with a problem, asks what your file leaves unclear, then builds a deck with the decision asked for, cash, risks and next steps. The file is read and the deck built inside your browser."),
    audience: w("لمديري المشاريع ومكاتب إدارة المشاريع ومهندسي التخطيط، ومن يقدّم تقرير حالة شهرياً.", "For project managers, PMOs and planning engineers, and anyone who presents a monthly status report."),
    how: [w("نزّل القالب أو جرّب المثال", "Download the template or try the example"), w("ارفع ملفك وأكّد ما قرأته الأداة", "Upload your file and confirm what the tool read"), w("نزّل أول 5 شرائح مجاناً", "Download the first 5 slides free")],
    faq: [
      { q: w("هل يُرفع ملفي إلى خادم؟", "Is my file uploaded to a server?"), a: w("لا. يُقرأ الملف ويُبنى العرض داخل متصفحك، ولا يُرسل ملفك إلى أي مكان.", "No. The file is read and the deck built inside your browser, and your file is not sent anywhere.") },
      { q: w("هل يقرأ أي ملف Excel؟", "Does it read any Excel file?"), a: w("لا. يقرأ قالبنا وحده. ملف آخر يُرفض مع السبب، ولا يُخمَّن منه رقم.", "No. It reads our template only. Any other file is refused with the reason, and no figure is guessed from it.") },
      { q: w("ماذا تعطيني التجربة المجانية؟", "What does the free try give me?"), a: w("العرض كاملاً على الشاشة، وتنزيل أول 5 شرائح بعلامة مائية. البيع لم يُفتح بعد.", "The whole deck on screen, and the first 5 slides to download, watermarked. Sale is not open yet.") },
    ],
  },
  SUPPORT_AGENT: {
    problem: w("السؤال نفسه يصلك عشرين مرة، وموظف يعد باسترجاع لا تسمح به سياستك.", "The same question reaches you twenty times, and someone promises a return your rules do not allow."),
    solution: w("يقرأ حالة الطلب وسياستك، فيجيب أو يبدأ الاسترجاع أو يعتذر مع السبب. وتحت كل رد القاعدة التي بُني عليها. والمنتج المعيب والمبلغ الكبير والسؤال الغريب يذهب إلى موظفك مع ملخص جاهز.", "It reads the order's state and your rules, then answers, starts the return or declines with the reason. Under each answer is the rule it used. A faulty item, a large amount or an unusual question goes to your staff with a summary ready."),
    how: [w("اسأل كأنك عميل", "Ask as a customer"), w("غيّر السياسة وشاهد الرد", "Change the rules and watch the answer"), w("شاهد ما يصل إلى موظفك", "See what reaches your staff")],
    faq: [{ q: w("هل يفهم أي سؤال يكتبه العميل؟", "Does it understand anything a customer writes?"), a: w("ليس بعد. يعمل بأسئلة جاهزة. فهم الكلام الحر يحتاج ذكاءً اصطناعياً لم نعتمده بعد، ولن نفتحه قبل أن يجتاز اختبار الدقة.", "Not yet. It works with ready questions. Understanding free text needs AI we have not approved yet, and it will not open before it passes the accuracy test.") }],
  },
  MEETING_TO_ACTION: {
    problem: w("ينتهي الاجتماع ويظن كل واحد أن غيره سيقوم بالمهمة.", "The meeting ends and everyone thinks someone else will do it."),
    solution: w("يشير في نص الاجتماع إلى الوعود والقرارات والأسئلة المفتوحة، وأنت تؤكد كل سطر. ثم يرتّب المهام بالموعد، ويلوّن ما ينقصه صاحب أو موعد حتى تكمله.", "It points in the meeting's text at promises, decisions and open questions, and you confirm each line. Then it orders the tasks by day and colours whatever lacks an owner or a day until you complete it."),
    how: [w("اقرأ السطور المعلّمة", "Read the marked lines"), w("أكّد أو غيّر", "Confirm or change"), w("أكمل ما ينقص المهام", "Complete what the tasks lack")],
    faq: [{ q: w("هل يستمع إلى التسجيل؟", "Does it listen to a recording?"), a: w("ليس بعد. يعمل على نص مكتوب. تحويل الصوت إلى نص وتلخيصه يحتاجان ذكاءً اصطناعياً لم نعتمده بعد.", "Not yet. It works on written text. Turning sound into text and summing it up needs AI we have not approved yet.") }],
  },
  INTERVIEW_SIMULATOR: {
    problem: w("تعرف الإجابة في رأسك، ثم تقولها لأول مرة أمام المدير فتطول أو تنسى النتيجة.", "You know the answer in your head, then say it for the first time in front of the manager, run long and forget the result."),
    solution: w("يسألك ويشغّل الوقت، فتجيب بصوت مسموع، ثم تؤشر على ما قلته فعلاً: الموقف ودورك وما فعلته والنتيجة ورقم يثبتها. فيسألك عن الناقص، ويعطيك تقريراً بما تبدأ به.", "It asks and starts the clock, you answer out loud, then tick what you really said: the situation, your part, what you did, the result and a figure that proves it. It asks about what was missing and reports where to start."),
    audience: w("للخريجين ومن يستعد لمقابلة قريبة.", "For graduates and anyone with an interview coming up."),
    how: [w("اختر الوظيفة", "Pick the job"), w("أجب بصوتك والوقت يعمل", "Answer aloud against the clock"), w("أكمل ما نسيته واقرأ التقرير", "Complete what you forgot and read the report")],
    faq: [{ q: w("هل يسجّل صوتي؟", "Does it record my voice?"), a: w("لا. لا يستخدم الميكروفون أصلاً، وأنت من يقيّم إجابته.", "No. It never uses the microphone, and you judge your own answer.") }],
  },
  ENGLISH_COACH: {
    problem: w("تدرس قواعد كثيرة وتكرر الخطأ نفسه، لأن الدرس لا يعرف أن لغتك العربية هي السبب.", "You study many rules and repeat the same slip, because the lesson does not know your Arabic is behind it."),
    solution: w("يبدأ بما لا مقابل له في العربية: أدوات التعريف وفعل الكون وحروف الجر. يشرح كل إجابة في سطر، ويعيد ما أخطأت فيه بعد قليل، ويبعد ما أتقنته.", "It starts with what has no match in Arabic: articles, the verb “to be” and prepositions. It explains each answer in one line, brings back what you missed shortly, and moves away what you know."),
    audience: w("لمن يقرأ الإنجليزية ويتردد حين يكتبها أو يتكلمها.", "For those who read English but hesitate when they write or speak it."),
    how: [w("أجب عن السؤال", "Answer the question"), w("اقرأ السبب", "Read why"), w("شاهد مهاراتك تتحرك", "Watch your skills move")],
    faq: [{ q: w("هل أتحدث معه؟", "Can I talk with it?"), a: w("ليس بعد. المحادثة وتصحيح النطق يحتاجان ذكاءً اصطناعياً لم نعتمده بعد.", "Not yet. Conversation and pronunciation need AI we have not approved yet.") }],
  },
  EXAM_BUILDER: {
    covers: w("رياضيات الصف السادس في المنهج السعودي: دروس الكتاب الـ66 في فصوله العشرة، كما يسردها موقع sahl.io التعليمي، لا الوزارة مباشرة. كل الأسئلة اختيار من متعدد.", "Sixth-grade maths of the Saudi curriculum: the book's 66 lessons in ten chapters, as the teaching site sahl.io lists them, not the ministry directly. All questions are multiple choice."),
    problem: w("تكتب نموذجاً ثانياً بتغيير الأرقام باليد، ثم تكتشف أثناء التصحيح أن سؤالاً فيه إجابتان أو لا إجابة له.", "You write a second version by changing numbers by hand, then find while marking that a question has two answers or none."),
    solution: w("تختار فصلاً أو فصلاً دراسياً أو دروساً بعينها وعدد الأسئلة، فيكتب النماذج من أنماط مدروسة: الأرقام تختلف، والمستوى والدرجات تبقى، والإجابة تُحسب. وكل خيار خاطئ هو نتيجة غلطة محددة، فتعرف من الإجابات أين الخلل.", "You pick a chapter, a semester or lessons and how many questions, and it writes the versions from studied patterns: the numbers differ, the level and marks stay, and the answer is worked out. Each wrong choice is what one particular mistake gives, so the answers show you where the trouble is."),
    audience: w("لمعلمي الرياضيات والمراكز التعليمية ومن يدرّس أبناءه.", "For maths teachers, learning centres and parents who teach their children."),
    how: [w("اختر الفصل وعدد الأسئلة", "Pick the chapter and how many questions"), w("الصق أسماء طلابك لتخرج ورقة باسم كل طالب", "Paste your pupils' names for a paper with each name"), w("اطبع الأوراق، واحتفظ بملف المعلم للتصحيح", "Print the papers, and keep the teacher's file for marking")],
    faq: [{ q: w("ماذا آخذ في النهاية؟", "What do I get in the end?"), a: w("ملفان بصيغة Word تعدّلهما كما تشاء: أوراق الطلاب جاهزة للطباعة برسومها، ورقة لكل نموذج أو لكل اسم، وملف المعلم فيه إجابات كل ورقة ومعنى كل خيار خاطئ. وعلى كل اختبار رقم يعيده كما هو متى احتجته.", "Two Word files you can edit: the pupils' papers ready to print with their drawings, one for each version or each name, and the teacher's file with every paper's answers and what each wrong choice means. Every exam carries a number that brings it back as it was.") }, { q: w("هل يكتب أسئلة من كتابي؟", "Does it write questions from my book?"), a: w("ليس من نص الكتاب. فيه أكثر من 150 نوعاً من الأسئلة موزعة على دروس الصف السادس، تتغير أرقامها كل مرة. وتوليد أسئلة من نص كتاب يحتاج ذكاءً اصطناعياً لم نعتمده بعد.", "Not from its text. It has more than 150 kinds of question over the sixth-grade lessons, with new numbers each time; writing questions from a book's text needs AI we have not approved yet.") }],
  },
  TEACHER_KIT: {
    problem: w("تسجّل الدرجات ثم تنتقل إلى الدرس التالي، ولا وقت لتعرف من تعثّر في ماذا.", "You record the marks and move to the next lesson, with no time to see who stumbled on what."),
    solution: w("يقرأ الدرجات حسب المهارة لا المجموع فقط، فيقول ما يُشرح للفصل كله وما تكفيه مجموعة صغيرة، ويقسم الحصة بالدقائق، ويوزّع الطلاب على مجموعات متقاربة المستوى مع مراعاة من لا يعملان معاً.", "It reads marks by skill, not only by total, so it says what to teach to everyone and what a small group can cover, splits the lesson into minutes, and puts pupils in even groups while keeping apart those who do not work well together."),
    audience: w("للمعلمين والمعلمات ومشرفي المراحل في أي مادة لها مهارات تُقاس.", "For teachers and stage supervisors in any subject with skills you can measure."),
    how: [w("شاهد خريطة المهارات", "See the skills map"), w("اقرأ خطة الحصة", "Read the lesson plan"), w("وزّع المجموعات", "Set the groups")],
    faq: [{ q: w("هل يكتب محتوى الدرس؟", "Does it write the lesson's content?"), a: w("لا. يرتّب ما تعيد شرحه ولمن وكم دقيقة، والمحتوى منك.", "No. It arranges what to teach again, to whom and for how long; the content is yours.") }],
  },
  VIEWER_3D: {
    problem: w("ترسل صوراً ومخططات، ولا يتخيل المشتري المكان، فيسأل أسئلة يجيب عنها مجسم واحد.", "You send pictures and plans, the buyer cannot picture the place, and asks what one model would answer."),
    solution: w("مجسم حي داخل صفحتك: يدور المشتري حوله، ويفصل الأدوار، ويقطعها كما في المخطط، ويلمس أي غرفة فيعرف مساحتها، ويغيّر لون الواجهة. بلا برنامج ولا تحميل.", "A live model inside your page: the buyer turns it, lifts the floors apart, cuts them like a plan, taps any room for its area and changes the façade colour. Nothing to install."),
    how: [w("أدر الفيلا", "Turn the villa"), w("افصل الأدوار أو اقطعها", "Lift or cut the floors"), w("المس غرفة لتعرف مساحتها", "Tap a room for its area")],
    faq: [{ q: w("هل يقرأ ملفات المخططات؟", "Does it read plan files?"), a: w("ليس بعد. نبني المجسم من أبعاد مشروعك ونجهّزه لك، والعارض يعرضه.", "Not yet. We build the model from your project's dimensions and prepare it for you; the viewer shows it.") }],
  },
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
    covers: w("سيرتك أنت بالعربية أو الإنجليزية أو كلتيهما: ملف Word وملف PDF، ومعها خطاب تقديم للوظيفة نفسها. ولا كلمة عنك لم تكتبها أو توافق عليها.", "Your own CV in Arabic, English or both: a Word file and a PDF, and a cover letter for the same job. No word about you that you did not write or accept."),
    problem: w("ترسل السيرة نفسها لكل وظيفة، فلا يرى صاحب العمل ما يبحث عنه في الثواني الأولى.", "You send the same CV to every job, so the employer does not see what they look for in the first seconds."),
    solution: w("يقارن سيرتك بمطالب الوظيفة، ويقدّم السطور التي تهمها، ويسألك أمام كل مطلب: هل يثبته هذا السطر؟ ولا يُعد مثبتاً قبل أن تقول نعم، ويقول ما ينقصك دون أن يكتبه عنك. ثم يفحص الفجوات والأرقام والطول.", "It compares your CV with the job's needs, moves up the lines that matter to it, asks beside each need whether your line proves it and counts nothing before you say yes, and says what is missing without writing it for you. Then it checks gaps, figures and length."),
    audience: w("للباحثين عن عمل ولحديثي التخرج ولو بلا خبرة بعد، ولمن يتقدم لأكثر من وظيفة.", "For job seekers and new graduates, even with no experience yet, and for anyone applying to more than one job."),
    how: [w("اكتب سيرتك والصق إعلان الوظيفة", "Write your CV and paste the job advert"), w("أجب: هل يثبت سطرك المطلب؟", "Answer: does your line prove the need?"), w("اختر الشكل واللون ونزّل السيرة والخطاب", "Choose the look and the colour, and download your CV and the letter")],
    faq: [{ q: w("ماذا آخذ في النهاية؟", "What do I get in the end?"), a: w("سيرتك في ملف Word تعدّله متى شئت، ونسخة PDF من نافذة الطباعة، بثلاثة أشكال وخمسة ألوان، وخطاب تقديم من سطورك أنت. وتبقى بياناتك على جهازك، فتغيّر الإعلان لكل وظيفة جديدة ولا تكتب سيرتك من جديد.", "Your CV as a Word file you can edit any time, and a PDF from the print window, in three looks and five colours, with a cover letter made of your own lines. Your details stay on your device, so for each new job you change the advert and never retype your CV.") }, { q: w("هل يكتب عني أو يترجم سيرتي؟", "Does it write for me, or translate my CV?"), a: w("لا. الكلمات كلماتك، وقد يقترح بداية أقوى للسطر فلا تدخل الملف إلا إذا وافقت. وتكتب كل لغة بنفسك، والأداة تنبهك إلى ما ينقص إحداهما.", "No. The words are yours; it may offer a stronger opening for a line, which enters the file only if you accept. You write each language yourself, and it tells you what one of them lacks.") }, { q: w("هل تصل سيرتي إليكم؟", "Does my CV reach you?"), a: w("لا. تبقى على جهازك وفي متصفحك، ولا تُرسل إلى أي جهة.", "No. It stays on your device, in your browser, and is sent nowhere.") }, { q: w("هل يضمن تجاوز أنظمة الفرز؟", "Does it guarantee passing screening systems?"), a: w("لا أحد يضمن ذلك. نفحص الوضوح والمطابقة بقواعد مكتوبة، ولا نعد بقبول.", "Nobody can guarantee that. We check clarity and match by written rules and promise no acceptance.") }],
  },
  BOOKING_AGENT: {
    covers: w("دفتر مواعيد لمحل واحد على جهاز واحد، حتى 15 شخصاً. أنت تحجز لعملائك.", "A diary for one place on one device, up to 15 staff. You book for your customers."),
    problem: w("الحجوزات تأتي في الرسائل، فيُحجز موعدان في وقت واحد، وتتصل بخمس عميلات حين تغيب موظفة.", "Bookings arrive in messages, two land at the same time, and you ring five customers when someone is away."),
    solution: w("يعرف مدة كل خدمة ومن يقدمها ووقت التنظيف بعدها والاستراحات، فلا يعرض إلا وقتاً يصلح. وحين يغيب موظف ينقل مواعيده ويجهّز رسالة لكل عميل، وحين يُلغى موعد يعرضه على قائمة الانتظار، أو يقترح من يناسبهم من المحجوزين لاحقاً في الأسبوع نفسه لتختار من تسأل.", "It knows how long each service takes, who does it, the tidy-up after it and the breaks, so it offers only times that work. When someone is away it moves their bookings and prepares each customer's message; when a visit is cancelled it offers the place to the waiting list, or suggests who booked later that week would suit it, for you to choose whom to ask."),
    how: [w("اكتب أوقاتك وخدماتك وفريقك", "Write your hours, services and team"), w("احجز لمن يتصل: يعرض عليك ما يصلح فقط", "Book whoever calls: it offers only what works"), w("عند الإلغاء أو الغياب انقل المواعيد، والرسائل جاهزة", "When someone cancels or is away, move the visits; the messages are ready")],
    faq: [
      { q: w("هل يحجز العميل بنفسه؟", "Can customers book by themselves?"), a: w("ليس بعد. أنت تحجز لمن يتصل بك أو يراسلك، ولا يوجد رابط حجز للعملاء.", "Not yet. You book for whoever calls or writes, and there is no booking link for customers.") },
      { q: w("هل يرد على واتساب؟", "Does it answer on WhatsApp?"), a: w("لا. يجهّز لك الرسالة ويفتحها في واتسابك، وأنت تضغط إرسال. لا يرسل شيئاً وحده.", "No. It writes the message and opens it in your WhatsApp, and you press send. It sends nothing by itself.") },
      { q: w("أين تُحفظ مواعيدي؟", "Where are my bookings kept?"), a: w("على جهازك وحده، ولا تصل إلينا. نزّل نسخة من الدفتر كل فترة، لأن مسح بيانات المتصفح يمسحه.", "On your own device only; they never reach us. Download a copy now and then, because clearing the browser's data clears them.") },
    ],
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
    covers: w("أسبوع واحد في كل مرة، هذا الأسبوع أو القادم، لفريق حتى 60 شخصاً، ومعه ملف Excel.", "One week at a time, this week or the next, for a team of up to 60, with an Excel file."),
    problem: w("تكتب جدول الأسبوع بيدك، ثم تكتشف يوم الخميس أن موظفاً أغلق المحل ليلاً ويفتحه صباحاً، وأن وردية بلا أحد.", "You write the week by hand, then find on Thursday that someone closes at night and opens the next morning, and one shift has nobody."),
    solution: w("يعرف لكل موظف إجازته وساعاته القصوى وما يجيده، ولكل وردية كم تحتاج. يملأ الأسبوع بلا تعارض، ويشرح كل تعارض بسببه، ويقترح من يغطي الغياب، ويقول أي موظف جديد يغطي أكثر حين لا يكفي فريقك.", "It knows each person's days off, hour limit and skills, and what each shift needs. It fills the week with no clash, explains every clash by its reason, says who can cover an absence, and which new person would cover more when your team is not enough."),
    how: [w("اكتب ورديّاتك وفريقك مرة واحدة", "Write your shifts and your team once"), w("وزّع الأسبوع في لمسة", "Fill the week in one tap"), w("عدّل بيدك أو غيّب موظفاً، ويُعاد الفحص فوراً", "Change it by hand or mark someone away; it is checked again at once")],
    faq: [{ q: w("أين تُحفظ أسماء فريقي؟", "Where are my team's names kept?"), a: w("على جهازك وحده، ولا تصل إلينا.", "On your own device only; they never reach us.") }, { q: w("هل يطبّق نظام العمل السعودي؟", "Does it apply Saudi labour law?"), a: w("يطبّق الحدود التي تضعها أنت: الساعات القصوى والراحة بين ورديتين والإجازات. مطابقتها للنظام تبقى مسؤوليتك.", "It applies the limits you set: maximum hours, rest between shifts and days off. Matching them to the law stays with you.") }],
  },
  LIFE_BUDGET: {
    covers: w("اثنا عشر شهراً بالريال، من بنودك أنت، ومعها ملف Excel للسنة كلها.", "Twelve months in riyals, from your own lines, with an Excel file of the whole year."),
    problem: w("ينتهي الشهر بخير فتظن أن الراتب يكفي، ثم يأتي العيد والتأمين والسفر والمدارس في أشهر متقاربة.", "The month ends well and you think the salary is enough, then Eid, insurance, travel and school land within a few months."),
    solution: w("يمشي على سنتك شهراً بشهر ويضع كل مصروف كبير في شهره، فيريك الشهر الذي ينكسر فيه الرصيد، وكم توفّر من الآن، وما الذي يصلحه لو غيّرته، ومتى تنتهي ديونك بكل طريقة سداد.", "It walks your year month by month with each big cost in its own month, so you see the month your balance breaks, what to set aside from now, which change fixes it, and when your debts end under each way of paying."),
    audience: w("لكل من يعيش على راتب شهري: فرد أو أسرة عليها أقساط ومصاريف موسمية.", "Anyone living on a monthly salary: a person or a family with instalments and seasonal costs."),
    how: [w("انظر أين يذهب الراتب", "See where the salary goes"), w("المس الشهر الأحمر لترى سببه", "Tap the red month to see why"), w("جرّب تغييراً حتى تبقى السنة فوق الصفر", "Try a change until the year stays above zero")],
    faq: [{ q: w("هل تُحفظ أرقامي؟", "Are my figures kept?"), a: w("على جهازك وحده، لتجدها حين تعود. الحساب يجري داخل متصفحك ولا تصل أرقامك إلينا.", "On your own device only, so you find them when you come back. It is worked out inside your browser and your figures never reach us.") }, { q: w("هل تطابق ديوني كشف البنك؟", "Will my debts match the bank's statement?"), a: w("إن كانت الفائدة على الباقي من الدين فنعم تقريباً. وإن كان قرضك بفائدة ثابتة على أصل المبلغ فسيختلف الرقم، والأداة والملف يذكران ذلك بجانب القروض.", "Closely, when interest is on what is still owed. If your loan charges a flat rate on the original amount the figure will differ, and the tool and the file say so beside the loans.") }, { q: w("هل هي نصيحة مالية؟", "Is it financial advice?"), a: w("لا. هي حساب لأرقامك أنت، والقرار لك.", "No. It is arithmetic on your own figures, and the decision is yours.") }],
  },
  PROPERTY_SIMULATOR: {
    problem: w("يبدو الإيجار أكبر من القسط، ثم تأتي أشهر فارغة وصيانة ورسوم، فتدفع من جيبك كل شهر.", "The rent looks bigger than the instalment, then come empty months, upkeep and fees, and you pay out of your pocket every month."),
    solution: w("يحسب القسط والإيجار بعد الأشهر الفارغة والصيانة والرسوم، ثم البيع في نهاية المدة، فيقول لك ما يبقى كل شهر، والعائد السنوي على ما دفعته أنت حتى يوم البيع. ثم يضيف ما تخشاه ويرتّب المخاطر بحسب ما تأخذه من ربحك.", "It works out the instalment, the rent after empty months, upkeep and fees, and the sale at the end, so you know what you keep each month, and the yearly return on your own money up to the sale. Then it adds what worries you and ranks each risk by what it takes from your gain."),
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
