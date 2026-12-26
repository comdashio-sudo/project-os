  // the delay of an option in words (0 is «on time», never «0 days late»)
  const dAr = (d) => !d || d <= 0 ? 'وينتهي في الموعد' : d === 1 ? 'والتأخر يوم واحد' : d === 2 ? 'والتأخر يومان' : d <= 10 ? 'والتأخر ' + d + ' أيام' : 'والتأخر ' + d + ' يوماً';
  const dEn = (d) => !d || d <= 0 ? 'on time' : d === 1 ? '1 day late' : d + ' days late';

{
const P = { slug: 'deck-builder', name: { ar: 'منشئ العروض التقديمية', en: 'Deck Builder' }, tagline: { ar: 'من ملاحظاتك إلى PowerPoint', en: 'From your notes to PowerPoint' }, status: 'trial',
  full: { ar: ['تنزيل العرض كاملاً بكل شرائحه', 'بدون علامة مائية', 'التصاميم الأربعة: النهاري والليلي وكوارتز ورمال'],
    en: ['Download the whole deck, every slide', 'No watermark', 'All four designs: Day, Night, Quartz and Dune'] } };
const D = {
  ar: { eyebrow: 'منشئ العروض التقديمية', h1a: 'من ملاحظات متفرقة إلى عرض PowerPoint', h1b: 'مرتب في ثوانٍ', lead: 'الصق ملاحظاتك أو مخطط العرض بالعربي أو الإنجليزي، واختر نوع العرض وتصميمه، فتحصل على ملف ‎.pptx‎ قابل للتعديل: شرائح مرتبة، ومؤشرات ورسم أعمدة من أرقامك، وجدول زمني من تواريخك، وعربية من اليمين لليسار.',
    c1: 'تقرير حالة مشروع', c2: 'عرض مقترح', c3: 'ملف تعريفي', c4: 'تدريب وإحاطة داخلية',
    inTitle: 'ملاحظاتك', type: 'نوع العرض', tStatus: 'تقرير حالة', tProposal: 'عرض مقترح', tProfile: 'ملف شركة', tBriefing: 'إحاطة داخلية',
    notes: 'الملاحظات أو المخطط', notesPh: 'السطر الأول: عنوان العرض\n\nعنوان الشريحة:\n- نقطة\n- نقطة\n- نسبة الإنجاز: 64%\n- مارس 2026: اكتمال المرحلة الأولى',
    notesHint: 'سطر لكل نقطة. العنوان ينتهي بنقطتين (:) أو يبدأ بـ ##. «العنوان: الرقم» يصير مؤشراً، و«التاريخ: الحدث» يصير جدولاً زمنياً.',
    samples: 'أمثلة جاهزة', sStatus: 'تقرير حالة مشروع', sProposal: 'عرض خدمات', sProfile: 'ملف شركة (English)', sBriefing: 'إحاطة داخلية', clear: 'ابدأ من الصفر',
    company: 'اسم الشركة', date: 'التاريخ (اختياري)', datePh: 'ديسمبر 2026', deckLang: 'لغة العرض', lAuto: 'تلقائي من الملاحظات', lAr: 'العربية (من اليمين)', lEn: 'English (left to right)',
    logo: 'الشعار (اختياري)', logoBtn: 'ارفع الشعار', logoDel: 'احذف', theme: 'التصميم', fullTag: 'النسخة الكاملة',
    preview: 'المعاينة', prev: 'السابقة', next: 'التالية', slideOf: (a, b) => 'شريحة ' + a + ' من ' + b, inFull: 'في النسخة الكاملة',
    kinds: { title: 'غلاف', agenda: 'جدول أعمال', section: 'فاصل قسم', bullets: 'نقاط', cards: 'بطاقات', kpi: 'مؤشرات', chart: 'رسم بياني', nchart: 'رسم بياني', timeline: 'جدول زمني', gap: 'تفسير الفجوة', table: 'جدول', photos: 'صور', steps: 'خطوات تالية', closing: 'ختام', decision: 'القرار المطلوب', dash: 'لوحة المؤشرات', scurve: 'رسم بياني', disc: 'التقدم حسب الأعمال', miles: 'المراحل', causes: 'أسباب التأخر', cos: 'جدول أوامر التغيير', risk: 'مصفوفة المخاطر', trace: 'مصدر كل رقم' },
    picsT: 'صور (اختياري)', picBtn: 'أضف صوراً', picLim: 'JPG أو PNG، حتى 5 ميجابايت للصورة، وحتى 12 صورة. الأولى تظهر على الغلاف، و«قبل/بعد» تظهران متجاورتين.', capPh: 'تعليق الصورة', roleNone: 'صورة', roleBefore: 'قبل', roleAfter: 'بعد', picBad: 'تجاوزت حد الصور: JPG أو PNG حتى 5 ميجابايت، و12 صورة كحد أقصى.',
    dataT: 'ملف المتابعة من قالب DASHIO (اختياري)', dataBtn: 'ارفع ملف القالب', tplAr: 'نزّل القالب بالعربية', tplEn: 'نزّل القالب بالإنجليزية', tplLim: 'الأداة تبني من قالب DASHIO وحده، فكل رقم في العرض فُحص في خليته. املأ القالب ثم ارفعه.',
    tplNo: 'هذا الملف ليس قالب DASHIO، فلم أستخدمه في العرض. نزّل القالب واملأه ثم ارفعه، حتى لا يدخل العرض رقم غير مؤكد.', tplNoM: (n) => 'في ملفك أوراق تطابق أعمدة القالب تماماً (' + n + '): نقلتها إلى القالب، فراجعها وأكمل الباقي.', tplPre: 'نزّل القالب وفيه أوراقك المطابقة',
    cfBasisQ: (adv, ret) => !ret ? 'مبالغ الأشهر في ملفك: قبل استرداد الدفعة المقدمة أم بعده؟' : adv ? 'مبالغ الأشهر في ملفك: قبل خصم المحتجز والدفعة المقدمة أم بعده؟' : 'مبالغ الأشهر في ملفك: قبل خصم المحتجز أم بعده؟', cfBasisWhy: 'لا تذكر شريحة النقد أساساً قبل أن تؤكده، لأن الأرقام وحدها لا تكشفه.', cfBasisSug: (b, why) => why === 'months' ? 'ترجيح الأداة: «' + b + '»، لأن مبلغ كل شهر يطابق القيمة المكتسبة بسعر العقد على هذا الأساس.' : why === 'total' ? 'ترجيح ضعيف: «' + b + '»، لأن مجموع الأشهر يقاربه بينما لا تطابقه الأشهر واحداً واحداً.' : why === 'none' ? 'لا ترجيح لدى الأداة: مجموع المستخلصات لا يطابق القيمة المكتسبة بسعر العقد قبل الخصم ولا بعده، فقد يكون فيها مستخلص زائد أو ناقص.' : 'لا ترجيح لدى الأداة: لا قيمة مكتسبة في الملف تُقارن بها المبالغ.', cfBasisPre: (b) => 'ملفك يقول «' + b + '»، فاخترناه لك؛ أكّده أو غيّره.', cfBasisNeed: 'أجب عن سؤال مبالغ الأشهر أولاً', bGross: (adv, ret) => !ret ? 'قبل استرداد الدفعة المقدمة' : adv ? 'قبل خصم المحتجز والدفعة المقدمة' : 'قبل خصم المحتجز', bNet: (adv) => adv ? 'بعد خصم المحتجز، وقبل استرداد الدفعة المقدمة' : 'بعد خصم المحتجز', bNetAll: (adv, ret) => ret ? 'بعد خصم المحتجز واسترداد الدفعة المقدمة' : 'بعد استرداد الدفعة المقدمة', bUnknown: 'لا أعرف', 
    cfDecLabel: 'الخيار الذي يطلبه العرض', cfDecReqs: 'الطلبات في ملفك كما كتبتها:', cfDecKeep: 'أبقِ هذا الطلب أيضاً', cfDecMine: 'يُكتب من الخيار الذي تختاره', cfDecOthers: 'في رسالة ملفك طلبات. ما يخص الخيارات أكتبه من الخيار الذي تختاره، وغيره لا يظهر في العرض إلا إذا أشّرت «أبقِ هذا الطلب أيضاً». أي خيار يطلبه العرض؟', cfDecUnsure: 'لم أتأكد أي خيار تقصده رسالة ملفك. هذا ما كتبتَه، فأي خيار يطلبه العرض؟', cfDecApart: (a, b) => 'رسالة ملفك تطلب «' + a + '»، والأوفر في ورقة الخيارات «' + b + '». أي خيار يطلبه العرض؟', cfDecMT: (a, b) => 'الأوفر «' + a + '» والأسرع «' + b + '»، وليسا خياراً واحداً. أي خيار يطلبه العرض؟', cfDecAny: 'أي خيار يطلبه العرض؟', cfDecCheap: 'الأوفر', cfDecFast: 'الأسرع', cfDecAsked: 'ما يطلبه ملفك', cfDecNone: 'لا شيء', cfDecFig: (t, c, d) => 'أثره المالي ' + t + '، تكلفته ' + c + '، ' + (d > 0 ? 'والتأخر ' + (d === 1 ? 'يوم واحد' : d === 2 ? 'يومان' : d <= 10 ? d + ' أيام' : d + ' يوماً') : 'وينتهي في الموعد'), tplAccRec: 'أؤكد أن الخيار المذكور في رسالة العرض هو اختياري', tplPctAllQ: (n) => n + ' أعمدة نسب قيمها كلها 1 أو أقل. أجب عنها كلها مرة واحدة، أو عن كل عمود أدناه:', tplPctAllPct: 'كلها نسب (0.654 تعني 65.4%)', tplPctAllFrac: 'كلها كما كُتبت (0.654 تعني 0.654%)', cfRecQ: (a, b) => 'رسالة العرض في ملفك تطلب «' + a + '»، والمقارنة في ورقة الخيارات ترجّح «' + b + '». اختر ما يطلبه العرض في كل شرائحه:', cfRecFile: (n, t, c, d) => 'أبقِ طلب الملف: «' + n + '»، أثره المالي ' + t + '، تكلفته ' + c + '، ' + dAr(d) + ' (سيذكر العرض أن المقارنة ترجّح الخيار الآخر)', cfRecBest: (n, t, c, d) => 'اطلب الخيار الموصى به: «' + n + '»، أثره المالي ' + t + '، تكلفته ' + c + '، ' + dAr(d), cfRecNeed: 'اختر أولاً ما يطلبه العرض: طلب ملفك أو الخيار الموصى به', tplPctMeans: (v) => 'تعني ' + v, tplBad: (n) => 'ملفك من القالب، وفيه ما يحتاج تصحيحاً قبل أن يدخل العرض: ' + n, tplOk: 'ملفك من القالب ونجح في كل فحوصه، والعرض مبني منه.', tplNeed: 'صحّح ما في ملف القالب أولاً، ثم نزّل العرض',
    tplCfT: 'تأكّد مما قرأناه من ملفك قبل بناء العرض', tplCfSub: 'إن كان شيء من هذا خطأً فصحّحه في الملف وارفعه مرة أخرى، وإلا فاضغط الزر لبناء العرض.', tplCfBtn: 'الأرقام صحيحة، ابنِ العرض', tplNeedC: 'تأكّد مما قرأناه من ملفك أولاً، ثم نزّل العرض',
    cfProject: 'المشروع', cfUnit: 'الوحدة', cfContract: 'قيمة العقد', cfProgress: 'الإنجاز', cfProgV: (a, p) => 'الفعلي ' + a + '% مقابل المخطط ' + p + '%', cfDataDate: 'تاريخ البيانات', cfHandover: 'التسليم المتوقع', cfContractEnd: 'التسليم التعاقدي',
    cfPrev: 'الملف السابق', cfPrevV: (m, p) => 'حتى ' + m + (p ? '، مشروع «' + p + '»' : ''), cfPrevLater: 'تاريخه ليس قبل تاريخ ملفك الحالي.', cfPrevOther: 'اسم المشروع فيه غير اسم مشروعك الحالي.', cfPrevAcc: 'قارِن به رغم ذلك', cfPrevOff: 'لن نقارن به ما لم تختر ذلك.',
    cfAttT: (n) => n === 1 ? 'نقطة في ملفك تستحق مراجعة قبل العرض' : n === 2 ? 'نقطتان في ملفك تستحقان مراجعة قبل العرض' : n + ' نقاط في ملفك تستحق مراجعة قبل العرض', cfAttSub: 'تظهر أيضاً في شريحة «قبل العرض». لم نغيّر أي رقم؛ إن كان في الملف خطأ فصحّحه وارفعه من جديد.',
    cfExample: (sh) => 'قرأنا الصف 2 في ورقة «' + sh + '» لأنه يختلف عن المثال الرمادي، فهو من بياناتك.',
    tplErrT: 'ما يحتاج تصحيحاً', tplErrSub: 'اكتب القيمة الصحيحة هنا، بالوحدة التي اخترتها في القالب، أو صحّحها في الملف وارفعه مرة أخرى. ما تكتبه يُستخدم كما هو.', tplFigT: 'ما قرأناه من القالب', tplPrevNo: 'ملف الشهر الماضي ليس من القالب أو فيه أخطاء، فلم أستخدمه.', tplAcc: 'الرقم صحيح كما كتبته', tplApply: 'طبّق التصحيح وابنِ العرض', tplDone: 'حسناً',
    dataBtnOld: 'ارفع ملف البيانات', dataSample: 'جرّب ملف التقدم التجريبي', dataLim: 'xlsx أو csv حتى 2 ميجابايت. كل ورقة بأرقام تصير رسماً بيانياً حقيقياً قابلاً للتعديل في PowerPoint، والأوراق النصية تصير جدولاً.', dataBad: 'ارفع ملف xlsx أو csv أصغر من 2 ميجابايت.', dataOk: (n, k) => n + ': ' + (k === 1 ? 'ورقة واحدة' : k === 2 ? 'ورقتان' : k + (k <= 10 ? ' أوراق' : ' ورقة')), sampleCleared: 'مسحت ملاحظات المثال: العرض الآن من ملفك. أضف ملاحظاتك للقرار والأسباب.',
    rdOpen: 'ما قرأناه من ملفك', rdT: 'ما قرأناه من ملفك', rdSub: 'راجع كل رقم ومن أين أخذته. لن يصير أي رقم عنواناً في العرض قبل أن تؤكده، وما فيه شك يبقى معلَّماً.',
    rdSum: (a, b, k) => (a ? 'ملاحظات تحتاج نظرك: ' + a + '. ' + (a > k ? 'أول ' + k + ' منها هنا، والباقي مطوي في الأسفل' : 'كلها هنا') : 'لم أجد ما يحتاج نظرك') + (b ? '، والأرقام السليمة (' + b + ') مطوية في الأسفل.' : '.'), rdStart: 'ابدأ بهذه', rdDoubt: 'أرقام رئيسية فيها شك', rdMore: (n) => 'عرض باقي الملاحظات (' + n + ')', rdOkFold: (n) => 'الأرقام السليمة (' + n + ')', rdNotesFold: (n) => 'ما فعلته بالملف (' + n + ')',
    rdOk: 'الأرقام صحيحة، ابنِ العرض', rdClose: 'لاحقاً', rdFig: 'الأرقام', rdProb: 'ما يحتاج نظرك', rdNotes: 'ما فعلته بالملف', rdSheets: 'أوراق لم أتعرف عليها',
    rdSt: { ok: 'سليم', flag: 'راجِعه', unknown: 'غير معروف' }, rdSrc: (sh, c) => 'من ورقة ' + sh + (c ? '، الخلية ' + c : ''), rdFixL: 'صحّح القيمة إن لزم', rdAcc: 'قراءتي صحيحة',
    rdRole: 'ما هذه الورقة؟', rdRoles: { none: 'لا تستخدمها', info: 'بيانات المشروع', disc: 'الأعمال بأوزانها', curve: 'منحنى التقدم', evm: 'القيمة المكتسبة', cash: 'التدفق النقدي', miles: 'المراحل', risks: 'المخاطر', cos: 'أوامر التغيير', options: 'خيارات المعالجة' },
    rdDone: 'أكّدت الأرقام: العناوين الآن من ملفك', rdNeed: 'أكّد ما قرأناه من ملفك أولاً، ثم نزّل العرض', rdStateC: 'أكّدتَ الأرقام', rdStateU: 'لم تؤكد الأرقام بعد', dataSampleName: 'ملف التقدم التجريبي', dataFaulty: 'جرّب ملفاً فيه خطأ', dataFaultyName: 'الملف التجريبي وفيه رقم خاطئ', prevBtn: 'أضف ملف الشهر الماضي', prevLim: 'اختياري: نفس الملف بأرقام الشهر الماضي، فيضيف العرض شريحة «ما تغيّر منذ التقرير السابق».', prevOk: (n) => 'الشهر الماضي: ' + n,
    privacy: 'الشعار والصور والملف تبقى في متصفحك ولا تُرفع إلى أي خادم.',
    fixesT: 'أضف إلى ملاحظاتك:', fixAdd: (n) => 'قسم ' + n, fixDone: 'أضفت القالب في آخر ملاحظاتك، عدّل أرقامه ونصه',
    dlTitle: 'نزّل العرض', kSlides: 'شرائح', kVisual: 'شرائح مرئية', kVisualSub: 'مؤشرات ورسوم وجدول زمني', kTrial: 'في التجربة', kTrialSub: 'بعلامة مائية',
    dlTrial: (n) => 'نزّل التجربة: أول ' + n + ' شرائح بعلامة مائية', dlFull: 'نزّل العرض كاملاً بدون علامة مائية',
    w1: 'ملف PowerPoint ‎(.pptx)‎ بنص حقيقي قابل للتعديل، وعنوان كل شريحة في مكانه.', w2: 'الرسوم البيانية والجداول حقيقية: «تحرير البيانات» في PowerPoint يفتح أرقامك.', w3: 'الشرائح الجديدة التي تضيفها في PowerPoint تأخذ التصميم نفسه.',
    honest: 'الترتيب آلي بقواعد داخل متصفحك، وليس نموذج ذكاء اصطناعي، ولا تُرسل ملاحظاتك إلى أي جهة. راجع النص والأرقام قبل العرض.',
    trialDone: 'نُزّلت نسخة التجربة: أول 5 شرائح بعلامة مائية', fullDone: 'نُزّل العرض كاملاً', gFull: 'العرض كاملاً بدون علامة مائية', gTheme: 'هذا التصميم', gLogo: 'الشعار داخل الملف',
    themeNote: 'تجربة التصميم في المعاينة مجانية، وتنزيله من مزايا النسخة الكاملة.', logoNote: 'أخذت لون التمييز من شعارك وتحققت من وضوح النص عليه.', logoNoColor: 'شعارك بلا لون واضح، فأبقيت لون التصميم.', logoBad: 'ارفع صورة PNG أو JPG أصغر من 2 ميجابايت.', building: 'يجهّز الملف…',
    howT: 'كيف يعمل', h1t: 'الصق ملاحظاتك', h1d: 'كما هي: عناوين ونقاط وأرقام وتواريخ، بالعربي أو الإنجليزي أو الاثنين.', h2t: 'راجع القراءة والمعاينة', h2d: 'تقول لك القراءة ما رتّبته وما ينقص العرض، وكل تعديل في الملاحظات يظهر فوراً.', h3t: 'نزّل وعدّل', h3d: 'ملف PowerPoint جاهز للعرض والتعديل، بتصميم موحد وهوامش ثابتة.' },
  en: { eyebrow: 'Deck Builder', h1a: 'From scattered notes to a PowerPoint deck,', h1b: 'arranged in seconds', lead: 'Paste your notes or outline in Arabic or English, pick the kind of deck and a design, and get an editable .pptx: ordered slides, KPI cards and a bar chart from your figures, a timeline from your dates, and Arabic set right to left.',
    c1: 'Project status report', c2: 'Proposal / pitch', c3: 'Company profile', c4: 'Training and internal briefing',
    inTitle: 'Your notes', type: 'Kind of deck', tStatus: 'Status report', tProposal: 'Proposal', tProfile: 'Company profile', tBriefing: 'Briefing',
    notes: 'Notes or outline', notesPh: 'First line: the deck title\n\nSlide heading:\n- A point\n- A point\n- Progress: 64%\n- Mar 2026: Phase one complete',
    notesHint: 'One line per point. A heading ends with a colon (:) or starts with ##. “Label: value” becomes a KPI and “Date: event” becomes a timeline.',
    samples: 'Samples', sStatus: 'Status report', sProposal: 'Proposal (Arabic)', sProfile: 'Company profile', sBriefing: 'Briefing (Arabic)', clear: 'Start from scratch',
    company: 'Company name', date: 'Date (optional)', datePh: 'December 2026', deckLang: 'Deck language', lAuto: 'Automatic', lAr: 'Arabic (right to left)', lEn: 'English (left to right)',
    logo: 'Logo (optional)', logoBtn: 'Upload logo', logoDel: 'Remove', theme: 'Design', fullTag: 'Full version',
    preview: 'Preview', prev: 'Previous', next: 'Next', slideOf: (a, b) => 'Slide ' + a + ' of ' + b, inFull: 'Full version',
    kinds: { title: 'Cover', agenda: 'Agenda', section: 'Section', bullets: 'Bullets', cards: 'Cards', kpi: 'KPIs', chart: 'Chart', nchart: 'Chart', timeline: 'Timeline', gap: 'Gap explained', table: 'Table', photos: 'Pictures', steps: 'Next steps', closing: 'Closing', decision: 'Decision', dash: 'Dashboard', scurve: 'Chart', disc: 'By discipline', miles: 'Milestones', causes: 'Causes of delay', cos: 'Change orders table', risk: 'Risk matrix', trace: 'Source of every figure' },
    picsT: 'Pictures (optional)', picBtn: 'Add pictures', picLim: 'JPG or PNG, up to 5 MB each and up to 12. The first goes on the cover; a before/after pair is shown side by side.', capPh: 'Caption', roleNone: 'Picture', roleBefore: 'Before', roleAfter: 'After', picBad: 'Over the picture limits: JPG or PNG up to 5 MB, 12 pictures at most.',
    dataT: 'Tracking file from the DASHIO template (optional)', dataBtn: 'Upload your template file', tplAr: 'Download the Arabic template', tplEn: 'Download the English template', tplLim: 'The tool builds from the DASHIO template only, so every figure in the deck was checked in its cell. Fill in the template, then upload it.',
    tplNo: 'This file is not the DASHIO template, so I did not use it in the deck. Download the template, fill it in and upload it, so no unchecked figure reaches the deck.', tplNoM: (n) => 'Your file has sheets whose columns match the template exactly (' + n + '): I copied them into the template, so check them and fill in the rest.', tplPre: 'Download the template with your matching sheets',
    cfBasisQ: (adv, ret) => !ret ? 'The monthly amounts in your file: before the advance is recovered, or after?' : adv ? 'The monthly amounts in your file: before retention and the advance are taken off, or after?' : 'The monthly amounts in your file: before retention is taken off, or after?', cfBasisWhy: 'The cash slide names no basis until you confirm it, because the figures alone cannot show it.', cfBasisSug: (b, why) => why === 'months' ? 'The tool suggests “' + b + '”, because every month matches earned value at contract prices on that basis.' : why === 'total' ? 'A weak suggestion: “' + b + '”, because the months add up close to it but do not match it one by one.' : why === 'none' ? 'No suggestion: the certified total matches earned value at contract prices neither before nor after the deduction, so a month may be over- or under-certified.' : 'No suggestion: the file has no earned value to compare the amounts with.', cfBasisPre: (b) => 'Your file says “' + b + '”, so it is ticked for you; confirm it or change it.', cfBasisNeed: 'Answer the question on the monthly amounts first', bGross: (adv, ret) => !ret ? 'Before the advance is recovered' : adv ? 'Before retention and the advance are taken off' : 'Before retention is taken off', bNet: (adv) => adv ? 'After retention, before the advance is recovered' : 'After retention is taken off', bNetAll: (adv, ret) => ret ? 'After retention and the advance are taken off' : 'After the advance is recovered', bUnknown: 'I don’t know', 
    cfDecLabel: 'The option the deck asks for', cfDecReqs: 'The requests in your file, as you wrote them:', cfDecKeep: 'Keep this request too', cfDecMine: 'Written from the option you choose', cfDecOthers: 'Your file’s message has requests. The ones about the options are written from the option you choose; any other appears in the deck only if you tick “Keep this request too”. Which option does the deck ask for?', cfDecUnsure: 'I could not tell which option your file’s message means. This is what you wrote; which option does the deck ask for?', cfDecApart: (a, b) => 'Your file asks for “' + a + '”, and the cheapest on the options sheet is “' + b + '”. Which option does the deck ask for?', cfDecMT: (a, b) => 'The cheapest is “' + a + '” and the fastest is “' + b + '”, two different options. Which option does the deck ask for?', cfDecAny: 'Which option does the deck ask for?', cfDecCheap: 'Cheapest', cfDecFast: 'Fastest', cfDecAsked: 'What your file asks', cfDecNone: 'None', cfDecFig: (t, c, d) => 'total cost ' + t + ', plan cost ' + c + ', ' + (d > 0 ? (d === 1 ? '1 day late' : d + ' days late') : 'on time'), tplAccRec: 'I confirm the option in the deck message is my choice', tplPctAllQ: (n) => n + ' percent columns have every value at 1 or below. Answer them all at once, or each column below:', tplPctAllPct: 'All are percents (0.654 means 65.4%)', tplPctAllFrac: 'All as typed (0.654 means 0.654%)', cfRecQ: (a, b) => 'The deck message in your file asks for “' + a + '”, while the options sheet favours “' + b + '”. Choose what the deck asks for on every slide:', cfRecFile: (n, t, c, d) => 'Keep the file’s request: “' + n + '”, total cost ' + t + ', extra cost ' + c + ', ' + dEn(d) + ' (the deck will say the comparison favours the other option)', cfRecBest: (n, t, c, d) => 'Ask for the recommended option: “' + n + '”, total cost ' + t + ', extra cost ' + c + ', ' + dEn(d), cfRecNeed: 'First choose what the deck asks for: your file’s request or the recommended option', tplPctMeans: (v) => 'It means ' + v, tplBad: (n) => 'Your file is the template, and it has points to fix before it goes into the deck: ' + n, tplOk: 'Your file is the template and passed every check; the deck is built from it.', tplNeed: 'Fix the template file first, then download the deck',
    tplCfT: 'Check what we read from your file before the deck is built', tplCfSub: 'If any of this is wrong, fix it in the file and upload it again; otherwise press the button to build the deck.', tplCfBtn: 'These are right, build the deck', tplNeedC: 'Check what we read from your file first, then download',
    cfProject: 'Project', cfUnit: 'Unit', cfContract: 'Contract value', cfProgress: 'Progress', cfProgV: (a, p) => 'actual ' + a + '% against ' + p + '% planned', cfDataDate: 'Data date', cfHandover: 'Forecast handover', cfContractEnd: 'Contract handover',
    cfPrev: 'Earlier file', cfPrevV: (m, p) => 'to ' + m + (p ? ', project “' + p + '”' : ''), cfPrevLater: 'Its date is not before your current file’s date.', cfPrevOther: 'Its project name is not your current project’s name.', cfPrevAcc: 'Compare with it anyway', cfPrevOff: 'We will not compare with it unless you choose to.',
    cfAttT: (n) => n === 1 ? '1 point in your file to check before you present' : n + ' points in your file to check before you present', cfAttSub: 'They also appear on the «Before the deck is shown» slide. No figure was changed; if the file is wrong, fix it and upload it again.',
    cfExample: (sh) => 'We read row 2 on the “' + sh + '” sheet because it differs from the grey example, so it is your data.',
    tplErrT: 'What needs fixing', tplErrSub: 'Type the right value here, in the unit you chose in the template, or fix it in the file and upload it again. What you type is used as it is.', tplFigT: 'What we read from the template', tplPrevNo: 'Last month’s file is not the template or has errors, so I did not use it.', tplAcc: 'The figure is right as I typed it', tplApply: 'Apply my corrections and build', tplDone: 'OK',
    dataBtnOld: 'Upload a data file', dataSample: 'Try the sample progress file', dataLim: 'xlsx or csv up to 2 MB. Each sheet of figures becomes a real chart you can edit in PowerPoint; text sheets become a table.', dataBad: 'Upload an xlsx or csv file under 2 MB.', dataOk: (n, k) => n + ': ' + (k === 1 ? 'one sheet' : k + ' sheets'), sampleCleared: 'I cleared the sample notes: the deck now comes from your file. Add your own notes for the decision and causes.',
    rdOpen: 'What we read from your file', rdT: 'What we read from your file', rdSub: 'Check each figure and where it came from. No figure becomes a headline until you confirm it, and anything in doubt stays marked.',
    rdSum: (a, b, k) => (a ? 'Points that need your eye: ' + a + '. ' + (a > k ? 'The first ' + k + ' are here and the rest are folded below' : 'All of them are here') : 'Nothing needs your eye') + (b ? '; the ' + b + ' figures that look fine are folded below.' : '.'), rdStart: 'Start with these', rdDoubt: 'Main figures in doubt', rdMore: (n) => 'Show the other ' + n + ' points', rdOkFold: (n) => 'Figures that look fine (' + n + ')', rdNotesFold: (n) => 'What I did with the file (' + n + ')',
    rdOk: 'The figures are right, build the deck', rdClose: 'Later', rdFig: 'Figures', rdProb: 'Needs your eye', rdNotes: 'What I did with the file', rdSheets: 'Sheets I did not recognise',
    rdSt: { ok: 'Fine', flag: 'Check it', unknown: 'Unknown' }, rdSrc: (sh, c) => 'From the ' + sh + ' sheet' + (c ? ', cell ' + c : ''), rdFixL: 'Correct the value if needed', rdAcc: 'My reading is right',
    rdRole: 'What is this sheet?', rdRoles: { none: 'Do not use it', info: 'Project data', disc: 'Disciplines with weights', curve: 'S-curve', evm: 'Earned value', cash: 'Cash flow', miles: 'Milestones', risks: 'Risks', cos: 'Change orders', options: 'Recovery options' },
    rdDone: 'Figures confirmed: the titles now come from your file', rdNeed: 'Confirm what we read from your file first, then download', rdStateC: 'Figures confirmed', rdStateU: 'Figures not confirmed yet', dataSampleName: 'Sample progress file', dataFaulty: 'Try a file with a mistake', dataFaultyName: 'Sample file with one wrong figure', prevBtn: 'Add last month’s file', prevLim: 'Optional: the same file with last month’s figures, so the deck adds a “What changed since the last report” slide.', prevOk: (n) => 'Last month: ' + n,
    privacy: 'Your logo, pictures and file stay in your browser and are not uploaded anywhere.',
    fixesT: 'Add to your notes:', fixAdd: (n) => n.charAt(0).toUpperCase() + n.slice(1), fixDone: 'Outline added at the end of your notes; edit its text and figures',
    dlTitle: 'Download the deck', kSlides: 'slides', kVisual: 'visual slides', kVisualSub: 'KPIs, charts, timeline', kTrial: 'in the trial', kTrialSub: 'watermarked',
    dlTrial: (n) => 'Download the trial: first ' + n + ' slides, watermarked', dlFull: 'Download the whole deck, no watermark',
    w1: 'A PowerPoint file (.pptx) with real, editable text and a proper title on every slide.', w2: 'Charts and tables are real: “Edit Data” in PowerPoint opens your numbers.', w3: 'New slides you add in PowerPoint take the same design.',
    honest: 'The arranging is automatic, rule-based and runs in your browser; it is not an AI model and your notes are not sent anywhere. Check the text and figures before you present.',
    trialDone: 'Trial downloaded: the first 5 slides, watermarked', fullDone: 'Whole deck downloaded', gFull: 'The whole deck without a watermark', gTheme: 'This design', gLogo: 'The logo inside the file',
    themeNote: 'Trying a design in the preview is free; downloading it is part of the full version.', logoNote: 'I took the accent colour from your logo and checked that text on it stays readable.', logoNoColor: 'Your logo has no clear colour, so the design colour stays.', logoBad: 'Upload a PNG or JPG under 2 MB.', building: 'Preparing the file…',
    howT: 'How it works', h1t: 'Paste your notes', h1d: 'As they are: headings, points, figures and dates, in Arabic, English or both.', h2t: 'Check the reading and preview', h2d: 'The reading says what was arranged and what the deck is missing; every edit to the notes shows at once.', h3t: 'Download and edit', h3d: 'A PowerPoint file ready to present and edit, with one design and fixed margins.' },
  ur: {
    cfDecReqs: 'آپ کی فائل کی درخواستیں، جیسے آپ نے لکھیں:', cfDecKeep: 'یہ درخواست بھی رکھیں', cfDecMine: 'آپ کے منتخب کردہ آپشن سے لکھی جاتی ہے', cfDecOthers: 'آپ کی فائل کے پیغام میں درخواستیں ہیں۔ آپشنز سے متعلق درخواستیں آپ کے منتخب کردہ آپشن سے لکھی جاتی ہیں؛ کوئی اور درخواست پریزنٹیشن میں صرف تب آتی ہے جب آپ «یہ درخواست بھی رکھیں» پر نشان لگائیں۔ پریزنٹیشن کون سا آپشن مانگتی ہے؟',
    cfBasisQ: (adv, ret) => !ret ? 'آپ کی فائل میں مہینوں کی رقمیں: ایڈوانس کی وصولی سے پہلے کی ہیں یا بعد کی؟' : adv ? 'آپ کی فائل میں مہینوں کی رقمیں: ریٹینشن اور ایڈوانس منہا کرنے سے پہلے کی ہیں یا بعد کی؟' : 'آپ کی فائل میں مہینوں کی رقمیں: ریٹینشن منہا کرنے سے پہلے کی ہیں یا بعد کی؟', cfBasisWhy: 'جب تک آپ تصدیق نہ کریں، کیش سلائیڈ کوئی بنیاد نہیں لکھتی، کیونکہ صرف اعداد سے یہ معلوم نہیں ہوتا۔', cfBasisSug: (b, why) => why === 'months' ? 'ٹول کی تجویز: «' + b + '»، کیونکہ ہر مہینے کی رقم اسی بنیاد پر معاہدے کی قیمت پر حاصل شدہ قدر سے ملتی ہے۔' : why === 'total' ? 'کمزور تجویز: «' + b + '»، کیونکہ مہینوں کا مجموعہ اس کے قریب ہے مگر ہر مہینہ الگ سے اس سے نہیں ملتا۔' : why === 'none' ? 'ٹول کی کوئی تجویز نہیں: سرٹیفائیڈ رقموں کا مجموعہ معاہدے کی قیمت پر حاصل شدہ قدر سے نہ کٹوتی سے پہلے ملتا ہے نہ بعد میں۔' : 'ٹول کی کوئی تجویز نہیں: فائل میں حاصل شدہ قدر نہیں جس سے رقموں کا موازنہ ہو۔', cfBasisPre: (b) => 'آپ کی فائل «' + b + '» کہتی ہے، اس لیے یہ پہلے سے منتخب ہے؛ اس کی تصدیق کریں یا بدلیں۔', cfBasisNeed: 'پہلے مہینوں کی رقموں کے سوال کا جواب دیں',
    bGross: (adv, ret) => !ret ? 'ایڈوانس کی وصولی سے پہلے' : adv ? 'ریٹینشن اور ایڈوانس منہا کرنے سے پہلے' : 'ریٹینشن منہا کرنے سے پہلے', bNet: (adv) => adv ? 'ریٹینشن منہا کرنے کے بعد، ایڈوانس کی وصولی سے پہلے' : 'ریٹینشن منہا کرنے کے بعد', bNetAll: (adv, ret) => ret ? 'ریٹینشن اور ایڈوانس منہا کرنے کے بعد' : 'ایڈوانس کی وصولی کے بعد', bUnknown: 'مجھے معلوم نہیں',
    eyebrow: 'پریزنٹیشن بنانے والا', h1a: 'بکھرے نوٹس سے PowerPoint پریزنٹیشن تک،', h1b: 'چند سیکنڈ میں ترتیب', lead: 'اپنے نوٹس یا خاکہ عربی یا انگریزی میں چسپاں کریں، پریزنٹیشن کی قسم اور ڈیزائن چنیں، اور قابلِ ترمیم ‎.pptx‎ فائل لیں: ترتیب وار سلائیڈیں، آپ کے اعداد سے KPI کارڈ اور بار چارٹ، آپ کی تاریخوں سے ٹائم لائن، اور عربی دائیں سے بائیں درست۔',
    c1: 'پروجیکٹ کی صورتِ حال کی رپورٹ', c2: 'تجویز / پِچ', c3: 'کمپنی کا تعارف', c4: 'تربیت اور اندرونی بریفنگ',
    inTitle: 'آپ کے نوٹس', type: 'پریزنٹیشن کی قسم', tStatus: 'صورتِ حال کی رپورٹ', tProposal: 'تجویز', tProfile: 'کمپنی کا تعارف', tBriefing: 'بریفنگ',
    notes: 'نوٹس یا خاکہ', notesPh: 'First line: the deck title\n\nSlide heading:\n- A point\n- A point\n- Progress: 64%\n- Mar 2026: Phase one complete',
    notesHint: 'ہر نکتہ ایک سطر میں۔ سرخی کے آخر میں کولن (:) ہو یا شروع میں ##۔ «عنوان: قدر» KPI بنتا ہے اور «تاریخ: واقعہ» ٹائم لائن بنتا ہے۔ پریزنٹیشن عربی یا انگریزی میں بنتی ہے۔',
    samples: 'نمونے', sStatus: 'صورتِ حال کی رپورٹ', sProposal: 'تجویز (عربی)', sProfile: 'کمپنی کا تعارف', sBriefing: 'بریفنگ (عربی)', clear: 'نئے سرے سے شروع کریں',
    company: 'کمپنی کا نام', date: 'تاریخ (اختیاری)', datePh: 'December 2026', deckLang: 'پریزنٹیشن کی زبان', lAuto: 'خودکار', lAr: 'عربی (دائیں سے بائیں)', lEn: 'انگریزی (بائیں سے دائیں)',
    logo: 'لوگو (اختیاری)', logoBtn: 'لوگو اپ لوڈ کریں', logoDel: 'ہٹائیں', theme: 'ڈیزائن', fullTag: 'مکمل ورژن',
    preview: 'جھلک', prev: 'پچھلی', next: 'اگلی', slideOf: (a, b) => 'سلائیڈ ' + a + ' از ' + b, inFull: 'مکمل ورژن',
    kinds: { title: 'سرورق', agenda: 'ایجنڈا', section: 'حصہ', bullets: 'نکات', cards: 'کارڈ', kpi: 'KPI', chart: 'چارٹ', nchart: 'چارٹ', timeline: 'ٹائم لائن', gap: 'فرق کی وضاحت', table: 'جدول', photos: 'تصاویر', steps: 'اگلے اقدامات', closing: 'اختتام', decision: 'فیصلہ', dash: 'ڈیش بورڈ', scurve: 'چارٹ', disc: 'شعبہ وار', miles: 'سنگِ میل', causes: 'تاخیر کی وجوہات', cos: 'تبدیلی کے احکامات کا جدول', risk: 'خطرات کا میٹرکس', trace: 'ہر عدد کا ماخذ' },
    picsT: 'تصاویر (اختیاری)', picBtn: 'تصاویر شامل کریں', picLim: 'JPG یا PNG، ہر ایک 5 MB تک اور زیادہ سے زیادہ 12۔ پہلی تصویر سرورق پر جاتی ہے؛ پہلے/بعد کا جوڑا ساتھ ساتھ دکھایا جاتا ہے۔', capPh: 'کیپشن', roleNone: 'تصویر', roleBefore: 'پہلے', roleAfter: 'بعد', picBad: 'تصاویر کی حد سے زیادہ: JPG یا PNG، 5 MB تک، زیادہ سے زیادہ 12 تصاویر۔',
    dataT: 'DASHIO ٹیمپلیٹ سے فالو اپ فائل (اختیاری)', dataBtn: 'اپنی ٹیمپلیٹ فائل اپ لوڈ کریں', tplAr: 'عربی ٹیمپلیٹ ڈاؤن لوڈ کریں', tplEn: 'انگریزی ٹیمپلیٹ ڈاؤن لوڈ کریں', tplLim: 'یہ ٹول صرف DASHIO ٹیمپلیٹ سے بناتا ہے، اس لیے پریزنٹیشن کا ہر عدد اپنے خانے میں جانچا جاتا ہے۔ ٹیمپلیٹ بھریں، پھر اپ لوڈ کریں۔',
    tplNo: 'یہ فائل DASHIO ٹیمپلیٹ نہیں، اس لیے میں نے اسے پریزنٹیشن میں استعمال نہیں کیا۔ ٹیمپلیٹ ڈاؤن لوڈ کریں، بھریں اور اپ لوڈ کریں، تاکہ کوئی غیر جانچا ہوا عدد پریزنٹیشن تک نہ پہنچے۔', tplNoM: (n) => 'آپ کی فائل میں ایسی شیٹس ہیں جن کے کالم ٹیمپلیٹ سے بالکل ملتے ہیں (' + n + '): میں نے انہیں ٹیمپلیٹ میں نقل کر دیا ہے، انہیں جانچیں اور باقی بھریں۔', tplPre: 'ملتی ہوئی شیٹس کے ساتھ ٹیمپلیٹ ڈاؤن لوڈ کریں',
    cfDecLabel: 'وہ آپشن جو پریزنٹیشن مانگتی ہے', cfDecUnsure: 'مجھے یقین نہیں ہو سکا کہ آپ کی فائل کا پیغام کون سا آپشن مراد لیتا ہے۔ آپ نے یہ لکھا ہے؛ پریزنٹیشن کون سا آپشن مانگے؟', cfDecApart: (a, b) => 'آپ کی فائل «' + a + '» مانگتی ہے، اور آپشنز کی شیٹ میں سب سے کم خرچ «' + b + '» ہے۔ پریزنٹیشن کون سا آپشن مانگے؟', cfDecMT: (a, b) => 'سب سے کم خرچ «' + a + '» ہے اور سب سے تیز «' + b + '»، یہ دو الگ آپشن ہیں۔ پریزنٹیشن کون سا آپشن مانگے؟', cfDecAny: 'پریزنٹیشن کون سا آپشن مانگے؟', cfDecCheap: 'سب سے کم خرچ', cfDecFast: 'سب سے تیز', cfDecAsked: 'جو آپ کی فائل مانگتی ہے', cfDecNone: 'کچھ نہیں', cfDecFig: (t, c, d) => 'کل مالی اثر ' + t + '، منصوبے کی لاگت ' + c + '، ' + (d > 0 ? (d === 1 ? 'ایک دن تاخیر' : d + ' دن تاخیر') : 'وقت پر'), tplAccRec: 'میں تصدیق کرتا ہوں کہ پیغام میں لکھا آپشن میرا انتخاب ہے', tplPctAllQ: (n) => n + ' فیصد کالموں کی ہر قدر 1 یا اس سے کم ہے۔ سب کا جواب ایک ساتھ دیں، یا نیچے ہر کالم کا:', tplPctAllPct: 'سب فیصد ہیں (0.654 کا مطلب 65.4%)', tplPctAllFrac: 'سب جیسے لکھے ہیں (0.654 کا مطلب 0.654%)', cfRecQ: (a, b) => 'آپ کی فائل کا پیغام «' + a + '» مانگتا ہے، جبکہ آپشنز کی شیٹ «' + b + '» کو ترجیح دیتی ہے۔ چنیں کہ پریزنٹیشن ہر سلائیڈ پر کیا مانگے:', cfRecFile: (n, t, c, d) => 'فائل کی درخواست رکھیں: «' + n + '»، کل مالی اثر ' + t + '، اضافی لاگت ' + c + '، ' + dEn(d), cfRecBest: (n, t, c, d) => 'تجویز کردہ آپشن مانگیں: «' + n + '»، کل مالی اثر ' + t + '، اضافی لاگت ' + c + '، ' + dEn(d), cfRecNeed: 'پہلے چنیں کہ پریزنٹیشن کون سا آپشن مانگے', tplPctMeans: (v) => 'اس کا مطلب ' + v, tplBad: (n) => 'آپ کی فائل ٹیمپلیٹ ہے، اور پریزنٹیشن میں جانے سے پہلے اس میں درست کرنے کے نکات ہیں: ' + n, tplOk: 'آپ کی فائل ٹیمپلیٹ ہے اور ہر جانچ میں کامیاب رہی؛ پریزنٹیشن اسی سے بنی ہے۔', tplNeed: 'پہلے ٹیمپلیٹ فائل درست کریں، پھر پریزنٹیشن ڈاؤن لوڈ کریں',
    tplCfT: 'پریزنٹیشن بننے سے پہلے دیکھیں کہ ہم نے آپ کی فائل سے کیا پڑھا', tplCfSub: 'اگر اس میں کچھ غلط ہے تو فائل میں درست کر کے دوبارہ اپ لوڈ کریں؛ ورنہ بٹن دبا کر پریزنٹیشن بنائیں۔', tplCfBtn: 'یہ درست ہیں، پریزنٹیشن بنائیں', tplNeedC: 'پہلے دیکھیں کہ ہم نے آپ کی فائل سے کیا پڑھا، پھر ڈاؤن لوڈ کریں',
    cfProject: 'پروجیکٹ', cfUnit: 'اکائی', cfContract: 'معاہدے کی قدر', cfProgress: 'پیش رفت', cfProgV: (a, p) => 'اصل ' + a + '% بمقابلہ منصوبہ ' + p + '%', cfDataDate: 'ڈیٹا کی تاریخ', cfHandover: 'متوقع حوالگی', cfContractEnd: 'معاہدے کی حوالگی',
    cfPrev: 'پچھلی فائل', cfPrevV: (m, p) => m + ' تک' + (p ? '، پروجیکٹ «' + p + '»' : ''), cfPrevLater: 'اس کی تاریخ آپ کی موجودہ فائل کی تاریخ سے پہلے نہیں۔', cfPrevOther: 'اس کے پروجیکٹ کا نام آپ کے موجودہ پروجیکٹ کا نام نہیں۔', cfPrevAcc: 'پھر بھی اس سے موازنہ کریں', cfPrevOff: 'جب تک آپ نہ چنیں، ہم اس سے موازنہ نہیں کریں گے۔',
    cfAttT: (n) => n === 1 ? 'آپ کی فائل میں ایک بات جو پیش کرنے سے پہلے دیکھ لیں' : 'آپ کی فائل میں ' + n + ' باتیں جو پیش کرنے سے پہلے دیکھ لیں', cfAttSub: 'یہ «پیش کرنے سے پہلے» والی سلائیڈ پر بھی ہیں۔ ہم نے کوئی عدد نہیں بدلا؛ اگر فائل میں غلطی ہے تو درست کر کے دوبارہ اپ لوڈ کریں۔',
    cfExample: (sh) => 'ہم نے «' + sh + '» شیٹ کی دوسری سطر پڑھی کیونکہ یہ سرمئی مثال سے مختلف ہے، اس لیے یہ آپ کا ڈیٹا ہے۔',
    tplErrT: 'کیا درست کرنا ہے', tplErrSub: 'درست قدر یہاں اسی اکائی میں لکھیں جو آپ نے ٹیمپلیٹ میں چنی، یا فائل میں درست کر کے دوبارہ اپ لوڈ کریں۔ جو آپ لکھیں گے وہی استعمال ہوگا۔', tplFigT: 'ہم نے ٹیمپلیٹ سے کیا پڑھا', tplPrevNo: 'پچھلے مہینے کی فائل ٹیمپلیٹ نہیں یا اس میں غلطیاں ہیں، اس لیے میں نے اسے استعمال نہیں کیا۔', tplAcc: 'عدد ویسا ہی درست ہے جیسا میں نے لکھا', tplApply: 'میری اصلاحات لگائیں اور بنائیں', tplDone: 'ٹھیک ہے',
    dataBtnOld: 'ڈیٹا فائل اپ لوڈ کریں', dataSample: 'نمونہ پیش رفت فائل آزمائیں', dataLim: 'xlsx یا csv، 2 MB تک۔ اعداد کی ہر شیٹ ایک حقیقی چارٹ بنتی ہے جسے آپ PowerPoint میں بدل سکتے ہیں؛ متن کی شیٹیں جدول بنتی ہیں۔', dataBad: '2 MB سے کم xlsx یا csv فائل اپ لوڈ کریں۔', dataOk: (n, k) => n + ': ' + (k === 1 ? 'ایک شیٹ' : k + ' شیٹیں'), sampleCleared: 'میں نے نمونے کے نوٹس ہٹا دیے: پریزنٹیشن اب آپ کی فائل سے بنتی ہے۔ فیصلے اور وجوہات کے لیے اپنے نوٹس شامل کریں۔',
    rdOpen: 'ہم نے آپ کی فائل سے کیا پڑھا', rdT: 'ہم نے آپ کی فائل سے کیا پڑھا', rdSub: 'ہر عدد اور اس کا ماخذ جانچیں۔ آپ کی تصدیق کے بغیر کوئی عدد سرخی نہیں بنتا، اور جو مشکوک ہو وہ نشان زدہ رہتا ہے۔',
    rdSum: (a, b, k) => (a ? 'آپ کی توجہ کے نکات: ' + a + '۔ ' + (a > k ? 'پہلے ' + k + ' یہاں ہیں اور باقی نیچے بند ہیں' : 'سب یہاں ہیں') : 'کسی چیز پر توجہ کی ضرورت نہیں') + (b ? '؛ درست نظر آنے والے ' + b + ' اعداد نیچے بند ہیں۔' : '۔'), rdStart: 'ان سے شروع کریں', rdDoubt: 'مشکوک اہم اعداد', rdMore: (n) => 'باقی ' + n + ' نکات دکھائیں', rdOkFold: (n) => 'درست نظر آنے والے اعداد (' + n + ')', rdNotesFold: (n) => 'میں نے فائل کے ساتھ کیا کیا (' + n + ')',
    rdOk: 'اعداد درست ہیں، پریزنٹیشن بنائیں', rdClose: 'بعد میں', rdFig: 'اعداد', rdProb: 'توجہ طلب', rdNotes: 'میں نے فائل کے ساتھ کیا کیا', rdSheets: 'شیٹیں جنہیں میں نہیں پہچان سکا',
    rdSt: { ok: 'درست', flag: 'جانچیں', unknown: 'نامعلوم' }, rdSrc: (sh, c) => sh + ' شیٹ سے' + (c ? '، خانہ ' + c : ''), rdFixL: 'ضرورت ہو تو قدر درست کریں', rdAcc: 'میرا پڑھنا درست ہے',
    rdRole: 'یہ شیٹ کیا ہے؟', rdRoles: { none: 'استعمال نہ کریں', info: 'پروجیکٹ کا ڈیٹا', disc: 'شعبے اور ان کے وزن', curve: 'S کرو', evm: 'حاصل شدہ قدر', cash: 'کیش فلو', miles: 'سنگِ میل', risks: 'خطرات', cos: 'تبدیلی کے احکامات', options: 'تلافی کے آپشن' },
    rdDone: 'اعداد کی تصدیق ہو گئی: اب سرخیاں آپ کی فائل سے آتی ہیں', rdNeed: 'پہلے تصدیق کریں کہ ہم نے آپ کی فائل سے کیا پڑھا، پھر ڈاؤن لوڈ کریں', rdStateC: 'اعداد کی تصدیق ہو گئی', rdStateU: 'اعداد کی ابھی تصدیق نہیں ہوئی', dataSampleName: 'نمونہ پیش رفت فائل', dataFaulty: 'ایک غلطی والی فائل آزمائیں', dataFaultyName: 'ایک غلط عدد والی نمونہ فائل', prevBtn: 'پچھلے مہینے کی فائل شامل کریں', prevLim: 'اختیاری: وہی فائل پچھلے مہینے کے اعداد کے ساتھ، تاکہ پریزنٹیشن میں «پچھلی رپورٹ سے کیا بدلا» کی سلائیڈ شامل ہو۔', prevOk: (n) => 'پچھلا مہینہ: ' + n,
    privacy: 'آپ کا لوگو، تصاویر اور فائل آپ کے براؤزر میں رہتے ہیں اور کہیں اپ لوڈ نہیں ہوتے۔',
    fixesT: 'اپنے نوٹس میں شامل کریں:', fixAdd: (n) => n, fixDone: 'خاکہ آپ کے نوٹس کے آخر میں شامل ہو گیا؛ اس کا متن اور اعداد بدلیں',
    dlTitle: 'پریزنٹیشن ڈاؤن لوڈ کریں', kSlides: 'سلائیڈیں', kVisual: 'بصری سلائیڈیں', kVisualSub: 'KPI، چارٹ، ٹائم لائن', kTrial: 'آزمائش میں', kTrialSub: 'واٹر مارک کے ساتھ',
    dlTrial: (n) => 'آزمائش ڈاؤن لوڈ کریں: پہلی ' + n + ' سلائیڈیں، واٹر مارک کے ساتھ', dlFull: 'پوری پریزنٹیشن ڈاؤن لوڈ کریں، بغیر واٹر مارک',
    w1: 'PowerPoint فائل (‎.pptx‎) جس میں حقیقی، قابلِ ترمیم متن اور ہر سلائیڈ پر درست عنوان ہے۔', w2: 'چارٹ اور جدول حقیقی ہیں: PowerPoint میں «Edit Data» آپ کے اعداد کھولتا ہے۔', w3: 'PowerPoint میں آپ جو نئی سلائیڈیں جوڑیں گے وہ اسی ڈیزائن میں ہوں گی۔',
    honest: 'ترتیب خودکار ہے، اصولوں پر مبنی ہے اور آپ کے براؤزر میں چلتی ہے؛ یہ AI ماڈل نہیں اور آپ کے نوٹس کہیں نہیں بھیجے جاتے۔ پیش کرنے سے پہلے متن اور اعداد جانچ لیں۔',
    trialDone: 'آزمائش ڈاؤن لوڈ ہو گئی: پہلی 5 سلائیڈیں، واٹر مارک کے ساتھ', fullDone: 'پوری پریزنٹیشن ڈاؤن لوڈ ہو گئی', gFull: 'پوری پریزنٹیشن بغیر واٹر مارک', gTheme: 'یہ ڈیزائن', gLogo: 'فائل کے اندر لوگو',
    themeNote: 'جھلک میں ڈیزائن آزمانا مفت ہے؛ اسے ڈاؤن لوڈ کرنا مکمل ورژن کا حصہ ہے۔', logoNote: 'میں نے آپ کے لوگو سے نمایاں رنگ لیا اور جانچا کہ اس پر متن پڑھا جا سکے۔', logoNoColor: 'آپ کے لوگو میں کوئی واضح رنگ نہیں، اس لیے ڈیزائن کا رنگ برقرار ہے۔', logoBad: '2 MB سے کم PNG یا JPG اپ لوڈ کریں۔', building: 'فائل تیار ہو رہی ہے…',
    howT: 'یہ کیسے کام کرتا ہے', h1t: 'اپنے نوٹس چسپاں کریں', h1d: 'جیسے ہیں ویسے: سرخیاں، نکات، اعداد اور تاریخیں، عربی، انگریزی یا دونوں میں۔', h2t: 'پڑھائی اور جھلک دیکھیں', h2d: 'پڑھائی بتاتی ہے کہ کیا ترتیب دیا گیا اور پریزنٹیشن میں کیا کمی ہے؛ نوٹس کی ہر تبدیلی فوراً نظر آتی ہے۔', h3t: 'ڈاؤن لوڈ کریں اور بدلیں', h3d: 'پیش کرنے اور بدلنے کے لیے تیار PowerPoint فائل، ایک ڈیزائن اور مقررہ حاشیوں کے ساتھ۔' }
};
DK.init(P, D);
const E = window.DeckEngine, X = window.DeckPptx, TRIAL = 5;
// the page draws the slides with the browser's own fonts, which can run wider than the deck's: a text that overflows its box is
// shrunk in steps (down to 70%), as PowerPoint shrinks it on overflow, so the preview never cuts a word the file shows
function fitText(root) {
  root.querySelectorAll('.tx').forEach((d) => {
    if (d.scrollHeight <= d.clientHeight + 1 && d.scrollWidth <= d.clientWidth + 1) return;
    const els = [...d.querySelectorAll('[style*="font-size"]')], o = els.map((e) => parseFloat(e.style.fontSize) || 0);
    for (let s = 0.95; s >= 0.7 - 1e-9; s -= 0.05) {
      els.forEach((e, i) => { if (o[i]) e.style.fontSize = (o[i] * s).toFixed(2) + 'px'; });
      if (d.scrollHeight <= d.clientHeight + 1 && d.scrollWidth <= d.clientWidth + 1) break;
    }
  });
}
const S = { pctAs: {}, decision: null, basis: null, keep: [], tplConfirmed: false, prevAccepted: false, sampleCompany: '', type: 'status', theme: 'light', lang: 'auto', logo: null, pics: [], data: null, dataName: '', cur: 0, sample: 'status', deck: null, model: null, fixes: [], accepted: [], roleFor: {}, confirmed: false };
const FREE = ['light', 'dashio'], MB = 1024 * 1024;
const $ = DK.$, notes = $('#notes'), company = $('#company'), date = $('#date');

// like DK.readFile, but blank rows are kept so a row index is the Excel row minus one, and the template's errors can name their cell
function readBook(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('none'));
    if (!window.XLSX && DK.needXlsx) { DK.needXlsx().then(() => readBook(file)).then(resolve, reject); return; }
    if (!window.XLSX) return reject(new Error('none'));
    const fr = new FileReader(), text = /\.(csv|txt|tsv)$/i.test(file.name);
    fr.onerror = () => reject(new Error('read'));
    fr.onload = () => { try {
      const wb = text ? XLSX.read(String(fr.result).replace(/^\uFEFF/, ''), { type: 'string', raw: false }) : XLSX.read(new Uint8Array(fr.result), { type: 'array', cellNF: true, cellDates: false });
      resolve({ name: file.name, sheets: text ? wb.SheetNames.map((n) => ({ name: n, rows: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null, blankrows: true }) })) : window.DeckTemplate.sheets(wb, XLSX) });
    } catch (e) { reject(e); } };
    text ? fr.readAsText(file, 'utf-8') : fr.readAsArrayBuffer(file);
  });
}
function loadSample(k) {
  const s = E.SAMPLES[k], en = DK.lang !== 'ar' && s.notesEn; S.sample = k; S.type = k; notes.value = en ? s.notesEn : s.notes; notes.scrollTop = 0; company.value = en ? (s.companyEn || 'Al-Rawasi Contracting Co.') : s.company; S.sampleCompany = company.value; date.value = en || s.lang === 'en' ? 'December 2026' : 'ديسمبر 2026'; S.cur = 0;
  if (s.data) { S.data = s.data; S.dataName = 'sample'; } else if (S.dataName === 'sample') { S.data = null; S.dataName = ''; } build();
}
function build() {
  S.deck = E.build(notes.value, { notesSample: !!S.sample, companySample: !!S.sampleCompany && company.value === S.sampleCompany, type: S.type, lang: S.lang, company: company.value, date: date.value, uiLang: DK.lang, data: S.dataName === 'sample' ? 'sample' : (S.data || []), prevAccepted: S.prevAccepted, prevData: S.prev || undefined, fixes: S.fixes, accepted: S.accepted, pctAs: S.pctAs, decision: S.decision === null ? undefined : S.decision, basis: S.basis === null ? undefined : S.basis, keep: S.keep, roleFor: S.roleFor, confirmed: S.confirmed, images: S.pics.map((p) => ({ id: p.id, caption: p.caption, role: p.role })) });
  S.model = X.layout(S.deck, layoutOpts());
  S.deck.reading = E.read(S.deck, DK.lang, S.model.report);
  if (S.cur >= S.model.slides.length) S.cur = S.model.slides.length - 1;
  draw();
  DK.save('draft', { notes: notes.value, company: company.value, date: date.value, type: S.type, lang: S.lang, theme: S.theme, sample: S.sample });
}
function layoutOpts(extra) { const images = {}; S.pics.forEach((p) => { images[p.id] = p; }); return Object.assign({ theme: S.theme, logo: S.logo, images }, extra || {}); }
function drawAssets() {
  $('#pics').innerHTML = S.pics.map((p, i) => '<li><img alt="" src="' + p.dataUrl + '"><input data-cap="' + i + '" value="' + DK.esc(p.caption) + '" aria-label="' + DK.esc(DK.t('capPh') + ' ' + (i + 1)) + '" placeholder="' + DK.esc(DK.t('capPh')) + '">' +
    '<select data-role="' + i + '" aria-label="' + DK.esc(DK.t('roleNone') + ' ' + (i + 1)) + '">' + [['', 'roleNone'], ['before', 'roleBefore'], ['after', 'roleAfter']].map((o) => '<option value="' + o[0] + '"' + (p.role === o[0] ? ' selected' : '') + '>' + DK.esc(DK.t(o[1])) + '</option>').join('') + '</select>' +
    '<button type="button" class="ghost sm" data-del="' + i + '">' + DK.esc(DK.t('logoDel')) + '</button></li>').join('');
  $('#dataName').textContent = S.data ? DK.t('dataOk', S.dataName === 'sample' ? DK.t('dataSampleName') : S.dataName === 'faulty' ? DK.t('dataFaultyName') : S.dataName, S.data.filter((x) => !/^_/.test(x.name)).length) : '';
  $('#dataDel').hidden = !S.data;
  const ro = S.deck && S.deck.stats && S.deck.stats.readout;
  const tp = S.deck && S.deck.stats && S.deck.stats.template, nt = S.deck && S.deck.stats && S.deck.stats.notTemplate;
  $('#rdRow').hidden = !ro && !tp; if (tp) $('#rdState').textContent = tp.ok ? DK.t('tplOk') : DK.t('tplBad', tp.errors.length); else if (ro) $('#rdState').textContent = DK.t(S.deck.stats.confirmed ? 'rdStateC' : 'rdStateU');
  const msg = $('#tplMsg'); msg.hidden = !nt && !(tp && !tp.ok) && !(S.deck && S.deck.stats && S.deck.stats.prevIgnored); msg.className = 'tpl-msg' + (nt || (tp && !tp.ok) ? ' bad' : '');
  $('#tplMsgT').textContent = nt ? DK.t('tplNo') + (nt.matches.length ? ' ' + DK.t('tplNoM', nt.matches.length) : '') : tp && !tp.ok ? DK.t('tplBad', tp.errors.length) : S.deck && S.deck.stats && S.deck.stats.prevIgnored ? DK.t('tplPrevNo') : '';
  $('#tplPreBtn').hidden = !(nt && nt.matches.length);
  $('#prevName').textContent = S.prev ? DK.t('prevOk', S.prevName) : ''; $('#prevDel').hidden = !S.prev;
}
function stage() {
  const el = $('#stage'), w = Math.max(240, Math.floor(el.clientWidth || 640)), sl = S.model.slides[S.cur];
  el.innerHTML = X.toHtml(S.model, S.cur, w); fitText(el);
  el.setAttribute('aria-label', DK.t('slideOf', S.cur + 1, S.model.slides.length) + ': ' + sl.title);
  $('#count').textContent = DK.t('slideOf', S.cur + 1, S.model.slides.length);
  $('#kind').textContent = DK.t('kinds')[sl.kind] + (S.cur >= TRIAL && !DK.entitled() ? ' · ' + DK.t('inFull') : '');
  $('#prev').disabled = S.cur === 0; $('#next').disabled = S.cur === S.model.slides.length - 1;
  DK.$$('#thumbs button').forEach((b, i) => b.setAttribute('aria-current', i === S.cur ? 'true' : 'false'));
}
function draw() {
  const m = S.model, full = DK.entitled();
  DK.$$('#types button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.type === S.type ? 'true' : 'false'));
  $('#sampleBadge').hidden = !S.sample;
  $('#chars').textContent = notes.value.length.toLocaleString('en-US');
  $('#thumbs').innerHTML = m.slides.map((s, i) => '<li class="' + (i >= TRIAL && !full ? 'locked' : '') + '"><button type="button" data-i="' + i + '" aria-label="' + DK.esc(DK.t('slideOf', i + 1, m.slides.length) + ': ' + s.title) + '"><div class="tw"></div>' + (i >= TRIAL && !full ? '<span class="lk">' + DK.esc(DK.t('fullTag')) + '</span>' : '') + '<span class="meta"><b>' + (i + 1) + '</b>' + DK.esc(DK.t('kinds')[s.kind]) + '</span></button></li>').join('');
  const tw = Math.floor(($('#thumbs .tw') || {}).clientWidth || 168);
  DK.$$('#thumbs .tw').forEach((el, i) => { el.innerHTML = X.toHtml(m, i, tw); fitText(el); });
  stage();
  DK.analyst($('#ai'), S.deck.reading);
  const fx = $('#fixes');
  fx.hidden = !S.deck.fixes.length;
  fx.innerHTML = '<b>' + DK.esc(DK.t('fixesT')) + '</b>' + S.deck.fixes.map((f) => '<button type="button" data-fix="' + f.id + '">+ ' + DK.esc(DK.t('fixAdd', f.name[DK.lang])) + '</button>').join('');
  const vis = m.slides.filter((s) => s.kind === 'kpi' || s.kind === 'chart' || s.kind === 'timeline' || s.kind === 'cards').length;
  $('#kpis').innerHTML = '<div class="kpi"><span>' + DK.esc(DK.t('kSlides')) + '</span><b>' + m.slides.length + '</b></div><div class="kpi"><span>' + DK.esc(DK.t('kVisual')) + '</span><b>' + vis + '</b><i>' + DK.esc(DK.t('kVisualSub')) + '</i></div>' +
    (full ? '' : '<div class="kpi"><span>' + DK.esc(DK.t('kTrial')) + '</span><b>' + Math.min(TRIAL, m.slides.length) + '</b><i>' + DK.esc(DK.t('kTrialSub')) + '</i></div>');
  $('#dlTrial').textContent = DK.t('dlTrial', Math.min(TRIAL, m.slides.length));
  $('#dlTrial').hidden = full;
  themes();
  drawAssets();
}
function themes() {
  const box = $('#themes'), full = DK.entitled();
  box.innerHTML = Object.values(X.THEMES).map((th) => {
    return '<button type="button" data-theme="' + th.id + '" aria-pressed="' + (S.theme === th.id) + '"><div class="mini" data-th="' + th.id + '"></div><span class="tn">' + DK.esc(th.name[DK.lang]) + (FREE.indexOf(th.id) < 0 && !full ? '<small>' + DK.esc(DK.t('fullTag')) + '</small>' : '') + '</span></button>';
  }).join('');
  const mw = Math.floor(($('#themes .mini') || {}).clientWidth || 140);
  DK.$$('#themes .mini').forEach((el) => { el.innerHTML = X.toHtml(X.layout({ ...S.deck, slides: [S.deck.slides[0]] }, layoutOpts({ theme: el.dataset.th })), 0, mw); });
}
function fileName(trial) { return (S.deck.title || 'deck').replace(/[\\/:*?"<>|\u200E]+/g, '').trim().slice(0, 60) + (trial ? (S.deck.lang === 'ar' ? ' - تجربة' : ' - trial') : '') + '.pptx'; }
function download(trial) {
  const m = X.layout(S.deck, layoutOpts(trial ? { theme: FREE.indexOf(S.theme) >= 0 ? S.theme : 'light', watermark: true, maxSlides: TRIAL } : {}));
  DK.toast(DK.t('building'));
  X.toZip(m, window.JSZip).generateAsync({ type: 'blob', mimeType: X.MIME, compression: 'DEFLATE' }).then((blob) => { DK.downloadBlob(fileName(trial), blob); DK.toast(DK.t(trial ? 'trialDone' : 'fullDone')); });
}

let timer;
const later = () => { clearTimeout(timer); timer = setTimeout(build, 180); };
notes.addEventListener('input', () => { S.sample = null; later(); });
[company, date].forEach((el) => el.addEventListener('input', later));
$('#deckLang').addEventListener('change', (e) => { S.lang = e.target.value; build(); });
$('#types').addEventListener('click', (e) => { const b = e.target.closest('[data-type]'); if (b) { S.type = b.dataset.type; build(); } });
DK.$$('[data-sample-load]').forEach((b) => b.addEventListener('click', () => loadSample(b.dataset.sampleLoad)));
$('#clear').addEventListener('click', () => { notes.value = ''; S.sample = null; S.cur = 0; build(); notes.focus(); });
$('#themes').addEventListener('click', (e) => { const b = e.target.closest('[data-theme]'); if (!b) return; S.theme = b.dataset.theme; build(); if (FREE.indexOf(S.theme) < 0 && !DK.entitled()) DK.toast(DK.t('themeNote')); });
$('#thumbs').addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) { S.cur = +b.dataset.i; stage(); } });
$('#prev').addEventListener('click', () => { if (S.cur > 0) { S.cur--; stage(); } });
$('#next').addEventListener('click', () => { if (S.cur < S.model.slides.length - 1) { S.cur++; stage(); } });
$('#stage').addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const fwd = (e.key === 'ArrowLeft') === DK.rtl(); S.cur = Math.max(0, Math.min(S.model.slides.length - 1, S.cur + (fwd ? 1 : -1))); stage(); } });
$('#stage').tabIndex = 0;
$('#fixes').addEventListener('click', (e) => { const b = e.target.closest('[data-fix]'); if (!b) return; const f = S.deck.fixes.find((x) => x.id === b.dataset.fix); if (!f) return; notes.value = notes.value.replace(/\s*$/, '') + '\n\n' + f.insert + '\n'; S.sample = null; build(); DK.toast(DK.t('fixDone')); });
const needConfirm = () => { const st = S.deck && S.deck.stats; if (st && st.template && !st.template.ok) { DK.toast(DK.t('tplNeed')); openReadout(); return true; } if (st && st.template && st.template.ok && st.template.confirm && !S.tplConfirmed) { DK.toast(DK.t('tplNeedC')); openReadout(); return true; } if (st && st.readout && !st.confirmed) { DK.toast(DK.t('rdNeed')); openReadout(); return true; } return false; };
$('#dlTrial').addEventListener('click', () => { if (!needConfirm()) download(true); });
$('#dlFull').addEventListener('click', () => { if (needConfirm()) return; if (DK.gate(FREE.indexOf(S.theme) < 0 ? 'gTheme' : 'gFull')) download(false); });
// «what we read from your file»: every figure with its sheet and cell, the problems to fix or accept, and the sheets with no role
function openReadout() {
  const tp = S.deck && S.deck.stats && S.deck.stats.template;
  if (tp) return openTemplateReadout(tp);
  const ro = S.deck && S.deck.stats && S.deck.stats.readout; if (!ro) return;
  $('#rd .rd-sub').hidden = false; $('#rdOk').textContent = DK.t('rdOk');
  // a figure with % or a minus inside Arabic text keeps its order: isolated, as on the slides
  const st = DK.t('rdSt'), E2 = (t) => DK.esc(String(t === undefined || t === null ? '' : t).replace(/([A-Z]{1,2}\d+(?::[A-Z]{1,2}\d+)?|[-−]\d[\d.,]*%?|\d[\d.,]*%)/g, '\u2066$1\u2069'));
  const figLi = (f, i) => '<li><span class="lab">' + E2(f.label) + '</span><span class="val">' + E2(f.value) + '</span><span class="rd-st ' + f.status + '">' + E2(st[f.status]) + '</span>' +
    '<span class="src">' + E2(DK.t('rdSrc', f.sheet, f.cell)) + '</span>' + (f.why ? '<span class="why">' + E2(f.why) + '</span>' : '') +
    (f.edit ? '<div class="fix"><label for="rdF' + i + '">' + E2(DK.t('rdFixL')) + '</label><div class="field"><input id="rdF' + i + '" data-fx="' + i + '" inputmode="' + (f.edit.kind === 'date' ? 'text' : 'decimal') + '" autocomplete="off"></div></div>' : '') + '</li>';
  const doubt = ro.figures.map((f, i) => f.status === 'ok' ? '' : figLi(f, i)).join(''), fine = ro.figures.map((f, i) => f.status === 'ok' ? figLi(f, i) : '').join(''), nFine = ro.figures.filter((f) => f.status === 'ok').length;
  const probLi = ro.problems.map((p, i) => '<li><span class="lab" style="grid-column:1/-1;font-weight:500">' + E2(p.text) + '</span>' +
    (p.kind === 'interp' ? '<label class="rd-acc" style="grid-column:1/-1"><input type="checkbox" data-acc="' + E2(p.id) + '"' + (S.accepted.indexOf(p.id) >= 0 ? ' checked' : '') + '>' + E2(DK.t('rdAcc')) + '</label>' : '') +
    (p.edit && p.kind !== 'interp' ? '<div class="fix"><label for="rdP' + i + '">' + E2(DK.t('rdFixL')) + '</label><div class="field"><input id="rdP' + i + '" data-px="' + i + '" autocomplete="off"></div></div>' : '') + '</li>');
  const SHOW = 5, probs = probLi.slice(0, SHOW).join(''), probsMore = probLi.slice(SHOW).join('');
  const roles = DK.t('rdRoles');
  const sheets = ro.unknownSheets.map((n) => '<li><span class="lab">' + E2(n) + '</span><select data-sheet="' + E2(n) + '" aria-label="' + E2(DK.t('rdRole') + ' ' + n) + '" style="grid-column:2/-1">' + Object.keys(roles).map((k) => '<option value="' + k + '"' + ((S.roleFor[n] || 'none') === k ? ' selected' : '') + '>' + E2(roles[k]) + '</option>').join('') + '</select></li>').join('');
  // what is in doubt comes first, so a buyer can check the file in a minute; what looks fine is folded
  $('#rdBody').innerHTML = '<p class="rd-sum">' + E2(DK.t('rdSum', ro.problems.length + ro.unknownSheets.length, nFine, SHOW)) + '</p>' +
    (sheets ? '<h3>' + E2(DK.t('rdSheets')) + '</h3><ul class="rd-list">' + sheets + '</ul>' : '') +
    (probs ? '<h3>' + E2(DK.t(probsMore ? 'rdStart' : 'rdProb')) + '</h3><ul class="rd-list">' + probs + '</ul>' + (probsMore ? '<details class="rd-fold"><summary>' + E2(DK.t('rdMore', ro.problems.length - SHOW)) + '</summary><ul class="rd-list">' + probsMore + '</ul></details>' : '') : '') +
    (doubt ? '<h3>' + E2(DK.t('rdDoubt')) + '</h3><ul class="rd-list">' + doubt + '</ul>' : '') +
    (fine ? '<details class="rd-fold"><summary>' + E2(DK.t('rdOkFold', nFine)) + '</summary><ul class="rd-list">' + fine + '</ul></details>' : '') +
    (ro.notes.length ? '<details class="rd-fold"><summary>' + E2(DK.t('rdNotesFold', ro.notes.length)) + '</summary><ul class="rd-notes">' + ro.notes.map((n) => '<li>' + E2(n) + '</li>').join('') + '</ul></details>' : '');
  const d = $('#rd'); if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
}
// DASHIO's template: what needs fixing first, with a box for each cell (what the buyer types is used as typed, in their unit), then what was read
function openTemplateReadout(tp) {
  const E2 = (t) => DK.esc(String(t === undefined || t === null ? '' : t).replace(/([A-Z]{1,2}\d+(?::[A-Z]{1,2}\d+)?|[-−]\d[\d.,]*%?|\d[\d.,]*%)/g, '\u2066$1\u2069'));
  const where = (e) => e.sheet ? DK.t('rdSrc', e.sheet, e.cell) : '';
  const errs = tp.errors.map((e, i) => '<li><span class="lab" style="grid-column:1/-1;font-weight:500">' + E2(e[DK.lang === 'ar' ? 'ar' : 'en']) + '</span>' + (where(e) ? '<span class="src">' + E2(where(e)) + '</span>' : '') +
    (e.sense ? '<label class="rd-acc" style="grid-column:1/-1"><input type="checkbox" data-tacc="' + E2(e.key) + '">' + E2(DK.t(e.key === 'recNamed' ? 'tplAccRec' : 'tplAcc')) + '</label>' : '') +
    // a percent column that may be a fraction: the buyer picks what it means, once for the column
    (e.choices ? '<div class="rd-choice" style="grid-column:1/-1" role="radiogroup">' + e.choices.map((ch, j) => '<label class="rd-acc"><input type="radio" name="pq' + i + '" data-pq="' + E2(e.key) + '" value="' + ch.v + '">' + E2(DK.t('tplPctMeans', ch.label)) + '</label>').join('') + '</div>' : '') +
    (e.r !== null && e.r !== undefined && !e.check && e.sheet ? '<div class="fix"><label for="tpF' + i + '">' + E2(DK.t('rdFixL')) + '</label><div class="field"><input id="tpF' + i + '" data-tx="' + i + '" autocomplete="off"></div></div>' : '') + '</li>');
  const figs = (tp.figures || []).map((f) => '<li><span class="lab">' + E2(f.label) + '</span><span class="val">' + E2(f.value) + '</span><span class="rd-st ok">' + E2(DK.t('rdSt').ok) + '</span><span class="src">' + E2(DK.t('rdSrc', f.sheet, f.cell)) + '</span></li>').join('');
  const SHOW = 5;
  // several percent columns in doubt: one answer for them all, then each column can still be set on its own
  const nPq = tp.errors.filter((e) => e.choices).length;
  const pqAll = nPq > 1 ? '<div class="rd-choice" role="group"><p class="rd-sub2">' + E2(DK.t('tplPctAllQ', nPq)) + '</p><button type="button" class="rd-pqall" data-pqall="pct">' + E2(DK.t('tplPctAllPct')) + '</button> <button type="button" class="rd-pqall" data-pqall="frac">' + E2(DK.t('tplPctAllFrac')) + '</button></div>' : '';
  $('#rdBody').innerHTML = '<p class="rd-sum">' + E2(tp.ok ? DK.t('tplOk') : DK.t('tplBad', tp.errors.length)) + '</p>' + pqAll +
    (errs.length ? '<p class="rd-sub">' + E2(DK.t('tplErrSub')) + '</p><h3>' + E2(DK.t('tplErrT')) + '</h3><ul class="rd-list">' + errs.slice(0, SHOW).join('') + '</ul>' +
      (errs.length > SHOW ? '<details class="rd-fold"><summary>' + E2(DK.t('rdMore', errs.length - SHOW)) + '</summary><ul class="rd-list">' + errs.slice(SHOW).join('') + '</ul></details>' : '') : '') +
    (figs ? (tp.ok ? '<h3>' + E2(DK.t('tplFigT')) + '</h3><ul class="rd-list">' + figs + '</ul>' : '<details class="rd-fold"><summary>' + E2(DK.t('tplFigT')) + '</summary><ul class="rd-list">' + figs + '</ul></details>') : '');
  S.tplErrs = tp.errors;
  DK.$$('#rdBody [data-pqall]').forEach((bt) => bt.addEventListener('click', () => { DK.$$('#rdBody [data-pq]').forEach((el) => { if (el.value === bt.dataset.pqall) el.checked = true; }); }));
  // a file that passed every check is still confirmed before the deck: the figures a wrong unit or a wrong row would change most
  const cf = tp.ok && tp.confirm, pv = S.deck.stats.prevInfo, f1 = (v) => (Math.round(v * 10) / 10).toLocaleString('en-US');
  const mon = (v) => (v !== null && v !== undefined && Math.abs(v) > 0 && Math.abs(v) < 1 ? Math.round(v * 1000).toLocaleString('en-US') + (DK.lang === 'ar' ? ' ألف ر.س' : 'k') : f1(v || 0) + (DK.lang === 'ar' ? ' مليون ر.س' : ' m'));
  if (cf) {
    const row = (l, v, warn) => '<li><span class="lab">' + E2(DK.t(l)) + '</span><span class="val">' + E2(v) + '</span>' + (warn ? '<span class="rd-st warn">!</span>' : '') + '</li>';
    const pvWarn = pv && (pv.later || pv.other);
    $('#rdBody').innerHTML = '<p class="rd-sum">' + E2(DK.t('tplCfT')) + '</p><p class="rd-sub2">' + E2(DK.t('tplCfSub')) + '</p><ul class="rd-list" id="cfList">' +
      row('cfProject', cf.project) + row('cfUnit', cf.unit) + row('cfContract', cf.contract + (cf.contractM ? ' = ' + cf.contractM : '')) +
      (cf.actual !== undefined ? row('cfProgress', DK.t('cfProgV', f1(cf.actual), f1(cf.planned))) : '') + row('cfDataDate', cf.dataDate) + row('cfHandover', cf.handover) + row('cfContractEnd', cf.contractEnd) +
      (pv ? row('cfPrev', DK.t('cfPrevV', pv.month, pv.project), pvWarn) : '') + '</ul>' +
      (pvWarn ? '<p class="rd-warn">' + E2((pv.later ? DK.t('cfPrevLater') + ' ' : '') + (pv.other ? DK.t('cfPrevOther') + ' ' : '') + DK.t('cfPrevOff')) + '</p><label class="rd-acc"><input type="checkbox" id="cfPrevAcc"' + (S.prevAccepted ? ' checked' : '') + '>' + E2(DK.t('cfPrevAcc')) + '</label>' : '') +
      // the deck's «before the deck is shown» points, here too, so the buyer can fix the file before building
      (() => { const at = (S.deck.slides || []).find((x) => x.id === 'attention'); if (!at || !(at.rows || []).length) return ''; const cl = (t) => String(t || '').replace(/[\u200e\u200f\u2066-\u2069]/g, '');
        return '<h3>' + E2(DK.t('cfAttT', at.rows.length)) + '</h3><p class="rd-sub2">' + E2(DK.t('cfAttSub')) + '</p><ul class="rd-list rd-att" dir="' + (S.deck.lang === 'en' ? 'ltr' : 'rtl') + '">' +
          at.rows.map((r) => '<li><span class="lab" style="grid-column:1/-1;font-weight:500">' + E2(cl(r[0])) + '</span><span class="src" style="grid-column:1/-1">' + E2(cl(r[1]) + ' · ' + cl(r[2])) + '</span></li>').join('') + '</ul>'; })() +
      (cf.exampleRows || []).map((x) => '<p class="rd-sub2">' + E2(DK.t('cfExample', x.sheet)) + '</p>').join('') +
      (cf.decision ? (() => { const D = cf.decision, O = D.options, nm = (k) => k === null || k === undefined ? '' : O[k].name;
        const q = D.ask === 'others' ? DK.t('cfDecOthers') : D.ask === 'unsure' ? DK.t('cfDecUnsure') : D.ask === 'apart' ? DK.t('cfDecApart', nm(D.request), nm(D.money)) : D.ask === 'moneyTime' ? DK.t('cfDecMT', nm(D.money), nm(D.time)) : DK.t('cfDecAny');
        return '<div class="rd-dec" role="radiogroup" aria-label="' + E2(DK.t('cfDecLabel')) + '"><p class="rd-warn">' + E2(q) + '</p>' +
          // every request sentence of the file, whole; one about something else reaches a slide only when it is ticked here
          ((D.requests || []).length ? '<p class="rd-sub2">' + E2(DK.t('cfDecReqs')) + '</p><div class="rd-q">' + D.requests.map((r) => '<p>' + E2(r.text) + (r.about === 'other' ? '<label class="rd-keep"><input type="checkbox" data-keep="' + E2(r.text) + '"' + (S.keep.indexOf(r.text) >= 0 ? ' checked' : '') + '>' + E2(DK.t('cfDecKeep')) + '</label>' : '<small>' + E2(DK.t('cfDecMine')) + '</small>') + '</p>').join('') + '</div>' : '') +
          O.map((o) => { const tags = [o.money ? DK.t('cfDecCheap') : '', o.time ? DK.t('cfDecFast') : '', o.k === D.request ? DK.t('cfDecAsked') : ''].filter(Boolean);
            return '<label class="rd-opt"><input type="radio" name="cfDec" value="' + o.k + '"' + (S.decision === o.k || (S.decision === null && D.tick === o.k) ? ' checked' : '') + '><span><b>' + E2(o.name) + '</b>' + (tags.length ? '<em>' + E2(tags.join(' · ')) + '</em>' : '') + '<small>' + E2(DK.t('cfDecFig', mon(o.total), o.cost ? mon(o.cost) : DK.t('cfDecNone'), o.delay)) + '</small></span></label>'; }).join('') + '</div>'; })() : '') +
      (cf.basis ? (() => { const B = cf.basis, lab = (k) => k === 'gross' ? DK.t('bGross', B.adv, B.ret) : k === 'net' ? DK.t('bNet', B.adv) : k === 'netAll' ? DK.t('bNetAll', B.adv, B.ret) : DK.t('bUnknown');
        return '<div class="rd-dec rd-basis" role="radiogroup" aria-label="' + E2(DK.t('cfBasisQ', B.adv, B.ret)) + '"><p class="rd-warn">' + E2(DK.t('cfBasisQ', B.adv, B.ret)) + '</p><p class="rd-sub2">' + E2(DK.t('cfBasisWhy')) + ' ' + E2(B.pre ? DK.t('cfBasisPre', lab(B.pre)) : DK.t('cfBasisSug', B.hint ? lab(B.hint) : '', B.hint ? B.hintWhy : B.hintWhy)) + '</p>' +
          B.keys.map((k) => '<label class="rd-opt"><input type="radio" name="cfBasis" value="' + k + '"' + (S.basis === k || (S.basis === null && B.pre === k) ? ' checked' : '') + '><span><b>' + E2(lab(k)) + '</b></span></label>').join('') + '</div>'; })() : '') +
      (figs ? '<details class="rd-fold"><summary>' + E2(DK.t('tplFigT')) + '</summary><ul class="rd-list">' + figs + '</ul></details>' : '');
  }
  $('#rd .rd-sub').hidden = true; $('#rdOk').textContent = DK.t(cf ? 'tplCfBtn' : tp.ok ? 'tplDone' : 'tplApply');
  const d = $('#rd'); if (!d.open) { if (d.showModal) d.showModal(); else d.setAttribute('open', ''); }
}
// a file that is not the template: the sheets whose header row is exactly the template's are typed into a copy of the template, cell by cell, for the buyer to check and finish
async function prefilledTemplate() {
  const DT = window.DeckTemplate, mt = DT.match(S.data || []); if (!mt.length) return;
  const lang = mt.filter((x) => x.lang === 'en').length > mt.length / 2 ? 'en' : 'ar', use = mt.filter((x) => x.lang === lang);
  const zip = await JSZip.loadAsync(await (await fetch('templates/dashio-deck-template-' + lang + '.xlsx')).arrayBuffer());
  const wbx = await zip.file('xl/workbook.xml').async('string'), rels = await zip.file('xl/_rels/workbook.xml.rels').async('string');
  const xesc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  for (const m of use) {
    const name = DT.SHEETS[m.key][lang], sm = new RegExp('<sheet [^>]*name="' + xesc(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*r:id="([^"]+)"').exec(wbx); if (!sm) continue;
    const tm = new RegExp('Id="' + sm[1] + '"[^>]*Target="([^"]+)"').exec(rels) || new RegExp('Target="([^"]+)"[^>]*Id="' + sm[1] + '"').exec(rels); if (!tm) continue;
    const file = 'xl/' + tm[1].replace(/^\/?xl\//, ''); let x = await zip.file(file).async('string');
    m.rows.forEach((row, i) => (row || []).slice(0, DT.COLS[m.key].length).forEach((v, j) => {
      if (v === null || v === undefined || String(v).trim() === '') return;
      const ref = 'ABCDEFGHIJ'[j] + (i + 3), re = new RegExp('<c r="' + ref + '"( s="\\d+")?( t="\\w+")?\\s*(?:/>|></c>)');
      const cell = typeof v === 'number' ? '<c r="' + ref + '"$1 t="n"><v>' + v + '</v></c>' : '<c r="' + ref + '"$1 t="inlineStr"><is><t>' + xesc(v) + '</t></is></c>';
      x = x.replace(re, cell);
    }));
    zip.file(file, x);
  }
  const blob = await zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  DK.downloadBlob('dashio-template-' + lang + '-' + (S.dataName || 'file').replace(/\.[a-z]+$/i, '') + '.xlsx', blob);
}
$('#tplPreBtn').addEventListener('click', () => { prefilledTemplate().catch(() => DK.toast(DK.t('dataBad'))); });
const cellValue = (v, kind) => { const t = String(v).trim().replace(/[٠-٩]/g, (c) => '٠١٢٣٤٥٦٧٨٩'.indexOf(c)); if (kind !== 'date' && /^[-−]?[\d,]*\.?\d+%?$/.test(t)) return parseFloat(t.replace(/[,%]/g, '').replace('−', '-')); return t; };
$('#rdOk').addEventListener('click', () => {
  if (S.deck.stats.template && S.deck.stats.template.ok && S.deck.stats.template.confirm) {
    const pa = $('#cfPrevAcc'); const was = S.prevAccepted; S.prevAccepted = !!(pa && pa.checked);
    // the request in the file and the recommended option differ: the buyer's one choice is needed before the deck is final
    const rc = document.querySelector('#rdBody input[name="cfDec"]:checked'), recWas = S.decision;
    if (S.deck.stats.template.confirm.decision && !rc) { DK.toast(DK.t('cfRecNeed')); const g = $('#rdBody .rd-dec'); if (g) g.scrollIntoView({ block: 'center' }); return; }
    if (rc) S.decision = +rc.value;
    // the basis of the monthly amounts: asked once, never guessed
    const rb = document.querySelector('#rdBody input[name="cfBasis"]:checked'), basisWas = S.basis;
    if (S.deck.stats.template.confirm.basis && !rb) { DK.toast(DK.t('cfBasisNeed')); const g = $('#rdBody .rd-basis'); if (g) g.scrollIntoView({ block: 'center' }); return; }
    if (rb) S.basis = rb.value;
    const keepWas = S.keep.join('\n'); S.keep = DK.$$('#rdBody [data-keep]').filter((el) => el.checked).map((el) => el.dataset.keep);
    S.tplConfirmed = true;
    $('#rd').close(); if (was !== S.prevAccepted || recWas !== S.decision || basisWas !== S.basis || keepWas !== S.keep.join('\n')) build(); else draw(); DK.toast(DK.t('tplOk')); return;
  }
  if (S.deck.stats.template) {
    DK.$$('#rdBody [data-tacc]').forEach((el) => { if (el.checked && S.accepted.indexOf(el.dataset.tacc) < 0) S.accepted.push(el.dataset.tacc); });
    DK.$$('#rdBody [data-pq]').forEach((el) => { if (el.checked) S.pctAs[el.dataset.pq.replace(/^pct:/, '')] = el.value; });
    DK.$$('#rdBody [data-tx]').forEach((el) => { const e = S.tplErrs[+el.dataset.tx]; if (el.value.trim() && e) S.fixes.push({ sheet: e.sheet, r: e.r, c: e.c, v: cellValue(el.value) }); });
    $('#rd').close(); build(); const t2 = S.deck.stats.template; if (t2 && t2.ok && !S.tplConfirmed) { openReadout(); return; } DK.toast(t2 && t2.ok ? DK.t('tplOk') : DK.t('tplBad', t2 ? t2.errors.length : 0)); if (t2 && !t2.ok) openReadout(); return;
  }
  const ro = S.deck.stats.readout;
  DK.$$('#rdBody [data-fx]').forEach((el) => { const f = ro.figures[+el.dataset.fx]; if (el.value.trim() && f.edit) S.fixes.push({ sheet: f.edit.sheet, r: f.edit.r, c: f.edit.c, v: cellValue(el.value, f.edit.kind) }); });
  DK.$$('#rdBody [data-px]').forEach((el) => { const p = ro.problems[+el.dataset.px]; if (el.value.trim() && p.edit) S.fixes.push({ sheet: p.edit.sheet, r: p.edit.r, c: p.edit.c, v: cellValue(el.value) }); });
  S.accepted = DK.$$('#rdBody [data-acc]').filter((el) => el.checked).map((el) => el.dataset.acc);
  DK.$$('#rdBody [data-sheet]').forEach((el) => { S.roleFor[el.dataset.sheet] = el.value; });
  S.confirmed = true; $('#rd').close(); build(); DK.toast(DK.t('rdDone'));
});
$('#rdClose').addEventListener('click', () => $('#rd').close());
$('#rdOpen').addEventListener('click', openReadout);
$('#logoBtn').addEventListener('click', () => $('#logoFile').click());
$('#logoFile').addEventListener('change', (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  if (!/^image\/(png|jpeg)$/.test(f.type) || f.size > 2 * 1024 * 1024) { DK.toast(DK.t('logoBad')); return; }
  const r1 = new FileReader();
  r1.onload = () => { const url = r1.result, img = new Image(); img.onload = () => { f.arrayBuffer().then((buf) => { S.logo = { dataUrl: url, bytes: new Uint8Array(buf), ext: f.type === 'image/png' ? 'png' : 'jpeg', w: img.naturalWidth, h: img.naturalHeight, info: logoInfo(img) }; $('#logoImg').src = url; $('#logoImg').hidden = false; $('#logoDel').hidden = false; build(); DK.toast(DK.t(S.logo.info && S.logo.info.color ? 'logoNote' : 'logoNoColor')); }); }; img.onerror = () => DK.toast(DK.t('logoBad')); img.src = url; };
  r1.readAsDataURL(f);
});
function logoInfo(img) {
  try { const k = Math.min(1, 96 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h); return X.analyzeLogo(g.getImageData(0, 0, w, h).data, w, h); } catch (e) { return null; }
}
function readImage(f) {
  return new Promise((ok, bad) => { const r = new FileReader(); r.onerror = bad; r.onload = () => { const img = new Image(); img.onload = () => f.arrayBuffer().then((buf) => ok({ dataUrl: r.result, bytes: new Uint8Array(buf), ext: f.type === 'image/png' ? 'png' : 'jpeg', w: img.naturalWidth, h: img.naturalHeight })); img.onerror = bad; img.src = r.result; }; r.readAsDataURL(f); });
}
let picN = 0;
$('#picBtn').addEventListener('click', () => $('#picFile').click());
$('#picFile').addEventListener('change', (e) => {
  const fs = Array.from(e.target.files); e.target.value = '';
  const okF = fs.filter((f) => /^image\/(png|jpeg)$/.test(f.type) && f.size <= 5 * MB).slice(0, 12 - S.pics.length);
  if (okF.length < fs.length) DK.toast(DK.t('picBad'));
  Promise.all(okF.map(readImage)).then((list) => { list.forEach((m, i) => { S.pics.push(Object.assign(m, { id: 'pic' + (++picN), caption: okF[i].name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), role: '' })); }); build(); }).catch(() => DK.toast(DK.t('picBad')));
});
$('#pics').addEventListener('change', (e) => { const r = e.target.closest('[data-role]'); if (r) { S.pics[+r.dataset.role].role = r.value; build(); } });
$('#pics').addEventListener('input', (e) => { const c = e.target.closest('[data-cap]'); if (c) { S.pics[+c.dataset.cap].caption = c.value; later(); } });
$('#pics').addEventListener('click', (e) => { const d = e.target.closest('[data-del]'); if (d) { S.pics.splice(+d.dataset.del, 1); build(); } });
$('#dataBtn').addEventListener('click', () => $('#dataFile').click());
$('#dataFile').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; useFile(f); });
function useFile(f) {
  if (!f) return;
  if (!/\.(xlsx|xls|csv)$/i.test(f.name) || f.size > 2 * MB) { DK.toast(DK.t('dataBad')); return; }
  readBook(f).then((wb) => {
    S.data = wb.sheets; S.dataName = f.name; S.fixes = []; S.accepted = []; S.pctAs = {}; S.decision = null; S.basis = null; S.keep = []; S.roleFor = {}; S.confirmed = false; S.tplConfirmed = false; S.prevAccepted = false;
    // the buyer's own file: the sample's notes and company go (the page knows it put them there), so nothing of the sample project reaches their deck
    const DT = window.DeckTemplate, mk = DT && DT.mark(wb.sheets);
    if (!(mk && mk.sample) && S.sample) { notes.value = ''; if (company.value === S.sampleCompany) company.value = ''; S.sample = null; S.sampleCompany = ''; S.cur = 0; DK.toast(DK.t('sampleCleared')); }
    build();
    const st = S.deck.stats;
    if (st.template || (st.readout && !st.confirmed)) openReadout();
  }).catch(() => DK.toast(DK.t('dataBad')));
}
$('#dataSample').addEventListener('click', () => { S.data = E.SAMPLES.status.data; S.dataName = 'sample'; build(); });
// the example with a mistake is DASHIO's template filled in with one wrong cell: the buyer sees the cell named, types the right value, and the deck is built
$('#dataFaulty').addEventListener('click', () => { const l = DK.lang === 'en' ? 'en' : 'ar'; S.prev = null; S.prevName = ''; // the example is embedded (templates/examples.js, loaded on the first press) so the button also works on a page opened from disk
  const go = () => { const bin = atob(window.DeckExamples[l]), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    useFile(new File([u], (l === 'ar' ? 'مثال-فيه-خطأ' : 'example-with-a-mistake') + '.xlsx')); };
  if (window.DeckExamples) return go();
  const sc = document.createElement('script'); sc.src = 'templates/examples.js'; sc.onload = go; sc.onerror = () => DK.toast(DK.t('dataBad')); document.head.appendChild(sc); });
$('#dataDel').addEventListener('click', () => { S.data = null; S.dataName = ''; build(); });
$('#prevBtn').addEventListener('click', () => $('#prevFile').click());
$('#prevFile').addEventListener('change', (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  if (!/\.(xlsx|xls|csv)$/i.test(f.name) || f.size > 2 * MB) { DK.toast(DK.t('dataBad')); return; }
  readBook(f).then((wb) => { S.prev = wb.sheets; S.prevName = f.name; S.prevAccepted = false; build(); const st = S.deck.stats; if (st.template && st.template.ok && st.prevInfo) { S.tplConfirmed = false; openReadout(); } }).catch(() => DK.toast(DK.t('dataBad')));
});
$('#prevDel').addEventListener('click', () => { S.prev = null; S.prevName = ''; build(); });
$('#logoDel').addEventListener('click', () => { S.logo = null; $('#logoImg').hidden = true; $('#logoDel').hidden = true; build(); });
// an untouched sample follows the page language, so an English or Urdu reader never opens on Arabic notes
document.addEventListener('dk:lang', () => { if (S.sample && E.SAMPLES[S.sample] && E.SAMPLES[S.sample].notesEn) loadSample(S.sample); else build(); });
document.addEventListener('dk:entitled', build);
// an Urdu reader is told plainly why the page is in English, rather than switched without a word
const wantedLang = (() => { try { const q = new URLSearchParams(location.search).get('lang'); return q || localStorage.getItem('dk-lang') || localStorage.getItem('project-os-language') || ''; } catch (e) { return ''; } })();
const urNote = () => { $('#urNote').hidden = !(wantedLang === 'ur' && DK.lang !== 'ur'); };
urNote(); document.addEventListener('dk:lang', () => { $('#urNote').hidden = true; });
if (window.ResizeObserver) { let w0 = 0; new ResizeObserver(() => { const w = $('#stage').clientWidth; if (Math.abs(w - w0) > 4 && S.model) { w0 = w; stage(); } }).observe($('#stage')); }

const saved = DK.load('draft', null);
if (saved && saved.notes && !saved.sample) { notes.value = saved.notes; company.value = saved.company || ''; date.value = saved.date || ''; S.type = saved.type || 'status'; S.lang = saved.lang || 'auto'; S.theme = saved.theme || 'light'; S.sample = null; $('#deckLang').value = S.lang; build(); }
else loadSample('status');
}
