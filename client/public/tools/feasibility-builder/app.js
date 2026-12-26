{
const E = window.FeasEngine, NOTE = window.DASHIO_EXPERIMENTAL, OPEN = !TRYOUT.closed || Boolean(NOTE); // open: the person's own study, and its finished files
const P = { slug: 'feasibility-builder', name: { ar: 'دراسة جدوى', en: 'Feasibility Builder' }, tagline: { ar: 'رأس المال · التعادل · الاسترداد · التدفق النقدي', en: 'Capital · break-even · payback · cash flow' }, status: 'trial',
  full: { ar: ['ملف Excel من ست أوراق كل رقم فيه معادلة: غيّر رقماً فتتغير الدراسة', 'دراسة Word قابلة للتعديل: ملخص وافتراضات وتوقعات ومخاطر ورسم', 'نسخ مسمّاة من دراستك على جهازك'],
    en: ['An Excel file of six sheets where every figure is a formula: change one and the study changes', 'An editable Word study: summary, assumptions, projections, risks and a chart', 'Named versions of your study on your own device'] } };
const fmtN = (n, d) => DK.fmt(n, d);
const nf = (v) => { const r = Math.round(v); return r < 0 ? '\u2066−' + fmtN(-r) + '\u2069' : fmtN(r); }; // negatives keep the minus on the left in RTL
const CITIES = [['الرياض', 'Riyadh'], ['جدة', 'Jeddah'], ['مكة المكرمة', 'Makkah'], ['المدينة المنورة', 'Madinah'], ['الدمام', 'Dammam'], ['الخبر', 'Khobar'], ['الأحساء', 'Al Ahsa'], ['الطائف', 'Taif'], ['بريدة', 'Buraydah'], ['أبها', 'Abha'], ['خميس مشيط', 'Khamis Mushait'], ['تبوك', 'Tabuk'], ['حائل', 'Hail'], ['جازان', 'Jazan'], ['نجران', 'Najran'], ['ينبع', 'Yanbu'], ['الجبيل', 'Jubail']];
// Arabic counts after «بعد» (genitive): سنة، سنتين، 3 سنوات؛ شهر، شهرين، 5 أشهر، 11 شهراً
const ymAr = (m) => { const y = Math.floor(m / 12), r = m % 12; const Y = y === 1 ? 'سنة' : y === 2 ? 'سنتين' : y + (y <= 10 ? ' سنوات' : ' سنة'); const Mo = r === 1 ? 'شهر' : r === 2 ? 'شهرين' : r + (r <= 10 ? ' أشهر' : ' شهراً'); return y && r ? Y + ' و' + Mo : y ? Y : Mo; };
const monthsAr = (n) => n === 1 ? 'شهر واحد' : n === 2 ? 'شهران' : fmtN(n) + (n >= 3 && n <= 10 && n % 1 === 0 ? ' أشهر' : ' شهراً');
const monthsEn = (n) => fmtN(n) + (n === 1 ? ' month' : ' months');
const ymEn = (m) => { const y = Math.floor(m / 12), r = m % 12; return [y ? y + (y === 1 ? ' year' : ' years') : '', r ? r + (r === 1 ? ' month' : ' months') : ''].filter(Boolean).join(' '); };
const D = {
  ar: {
    eyebrow: 'دراسة جدوى لمشروعك', h1: 'دراسة جدوى مبنية على <em>أرقامك أنت</em>، جاهزة في دقائق',
    lead: 'اختر نشاطك واكتب أرقامك، فتعرف فوراً كم تحتاج لتبدأ، وكم عملية بيع يومياً لتتعادل، ومتى تسترد رأس مالك، وكيف يتحرك رصيدك النقدي 36 شهراً، وماذا لو قلّت المبيعات.',
    c1: 'مبنية على أرقامك لا قالب عام', c2: 'تدفق نقدي 36 شهراً', c3: 'ماذا لو قلّت المبيعات؟', c4: '5 أنشطة جاهزة للتعديل',
    projName: 'اسم المشروع', city: 'المدينة', actLabel: 'ابدأ من نشاط قريب من مشروعك، ثم غيّر أي رقم',
    act_carwash: 'مغسلة سيارات', act_coffee: 'مقهى', act_abaya: 'مشغل عبايات وخياطة', act_sweets: 'مطبخ حلويات منزلي', act_office: 'مكتب خدمات', act_blank: 'ابدأ من الصفر',
    undo: 'تراجع', copy: 'انسخ القراءة', excel: 'صدّر Excel', print: 'احفظ الدراسة PDF من نافذة الطباعة', save: 'احفظ نسخة', versions: 'النسخ المحفوظة', restore: 'استرجع النسخة', delVer: 'احذف النسخة',
    estNoteB: 'تقديري', estNote: 'كل رقم معلّم «تقديري — استبدله بعرض سعر حقيقي» وضعناه مثالاً تقريبياً للتوضيح، وليس بيانات سوق. اكتب مكانه رقمك من عرض سعر أو عقد، وتختفي العلامة.',
    estLine: 'تقديري — استبدله بعرض سعر حقيقي',
    vTitle: 'الحكم على دراستك', v_viable: 'مجدٍ بهذه الأرقام', v_tight: 'ممكن لكن هامشه ضيّق', v_no: 'غير مجدٍ بهذه الأرقام', v_empty: 'بانتظار أرقامك', vs_viable: 'مجدٍ', vs_tight: 'ضيّق', vs_no: 'غير مجدٍ', vs_empty: '—',
    r_noMargin: 'السعر لا يغطي التكلفة المتغيرة', r_noCover: 'المبيعات لا تغطي المصاريف والقسط', r_noPayback: 'لا استرداد خلال 36 شهراً', r_slowPayback: 'الاسترداد أبطأ من سنتين', r_thinSafety: 'هامش الأمان أقل من 20%', r_reserve: 'الاحتياطي لا يكفي أصعب شهر', r_none: 'كل الشروط متحققة', r_empty: 'اكتب أرقام مشروعك في الخانات',
    rule: 'كيف نحكم؟', ruleText: '«مجدٍ»: عند اكتمال الطاقة تغطي المبيعات المصاريف الثابتة والقسط، وتسترد رأس مالك خلال 24 شهراً، وخطتك أعلى من نقطة التعادل بـ20% على الأقل، والاحتياطي يكفي أصعب شهر. «ممكن لكن هامشه ضيّق»: تتعادل وتسترد رأس مالك خلال 36 شهراً، لكن أحد هذه الشروط ناقص. «غير مجدٍ»: المبيعات لا تغطي تكاليفها، أو لا تسترد رأس مالك خلال 36 شهراً. قاعدة حسابية واضحة، وليست رأي بنك أو جهة تمويل.',
    kTotal: 'رأس المال المطلوب', kTotalSub: (r) => 'منه احتياطي تشغيل ' + r, kOp: 'الربح التشغيلي الشهري', kOpSub: (m) => 'عند اكتمال الطاقة · هامش ' + m, kOpSubNa: 'عند اكتمال الطاقة',
    kBE: 'نقطة التعادل يومياً', kBESub: (p) => 'خطتك ' + p, kBENa: 'لا تتعادل', kPay: 'استرداد رأس مالك', kPayV: (m) => 'الشهر ' + m, kPayNone: 'بعد 10 سنوات', kPayNoOwn: 'لا مال خاص', kPaySub: (m) => 'بعد ' + ymAr(m) + ' من الافتتاح', kPaySubNoOwn: 'التمويل يغطي رأس المال كله', kPayNoneSub: 'لا يعود خلال 10 سنوات',
    kMin: 'أدنى رصيد نقدي', kMinSub: (m) => m ? 'في الشهر ' + m : 'يوم الافتتاح', kMinShort: (s) => 'ينقصك ' + s, k3: 'صافي التدفق في 3 سنوات', k3Sub: (r) => 'عائد ' + r + ' على رأس مالك', k3SubNa: 'بعد الأقساط',
    inT: 'أرقام دراستك', tStart: 'تكاليف البدء', tFixed: 'المصاريف الشهرية', tSales: 'المبيعات', tFund: 'التمويل',
    startSub: 'كل ما تدفعه مرة واحدة قبل الافتتاح. عدّل الأسماء والمبالغ، أو أضف بنداً.', colItem: 'البند', colAmount: 'المبلغ', addItem: 'أضف بنداً', delItem: 'احذف البند', phItem: 'مثال: لوحة المحل', itemName: 'اسم البند', itemAmount: 'مبلغ البند',
    reserveM: 'احتياطي رأس المال العامل', reserveHint: 'بالأشهر: يغطي المصاريف الثابتة والقسط في الأشهر الأولى حتى تكتمل المبيعات',
    oItems: 'مجموع البنود', oReserve: (m) => 'احتياطي التشغيل (' + m + ')', oTotal: 'رأس المال المطلوب',
    fixedSub: 'ما تدفعه كل شهر سواء بعت أو لم تبع.', fRent: 'الإيجار الشهري', fRentHint: 'إن كان العقد سنوياً فاقسم المبلغ على 12', fSal: 'الرواتب الشهرية', fGosi: 'حصة صاحب العمل في التأمينات الاجتماعية', fGosiHint: 'تختلف للموظف السعودي وغير السعودي؛ اكتب النسبة التي تنطبق على فريقك',
    fUtil: 'الكهرباء والماء', fSubs: 'الاشتراكات والأنظمة والإنترنت', fMaint: 'الصيانة', fOther: 'مصاريف أخرى', oSal: 'الرواتب مع التأمينات', oFixed: 'المصاريف الثابتة شهرياً',
    salesSub: 'كم تبيع، وبكم، وكم يكلّفك كل بيع.', uName: 'ماذا تسمّي عملية البيع الواحدة؟', uNameHint: 'مثل: سيارة، طلب، قطعة، معاملة', uTicket: 'متوسط سعر البيع', uTicketHint: 'بدون ضريبة القيمة المضافة إن كنت مسجلاً فيها', uVar: 'التكلفة المتغيرة من السعر', uVarHint: 'مواد وتغليف ورسوم دفع تُصرف مع كل عملية بيع. مثال: إن كلّفك البيع 12 من كل 40 ريالاً فاكتب 30',
    uPerDay: 'المبيعات يومياً عند اكتمال الطاقة', uDays: 'أيام العمل في الشهر', uRamp: 'أشهر الوصول للطاقة الكاملة', uRampHint: 'تبدأ المبيعات جزءاً من الطاقة وتزيد كل شهر حتى تكتمل في هذا الشهر', uGrowth: 'النمو السنوي في عدد المبيعات', uGrowthHint: 'يُطبّق من السنة الثانية، والأسعار والتكاليف ثابتة',
    oPerMonth: 'المبيعات شهرياً', oRev: 'الإيرادات الشهرية', oContrib: 'يبقى لك من كل عملية',
    fundSub: 'كم تدفع من مالك الخاص، وكم تموّل بقرض.', lAmount: 'مبلغ القرض أو التمويل', lRate: 'نسبة الربح أو الفائدة السنوية', lRateHint: 'نحسبها على الرصيد المتبقي. إن كان العرض بنسبة ثابتة على كامل المبلغ فاسأل جهة التمويل عن النسبة الفعلية', lYears: 'مدة السداد', lHint: 'أقساط شهرية متساوية تبدأ من أول شهر', oOwner: 'من مالك الخاص', oPmt: 'القسط الشهري', oInterest: 'إجمالي تكلفة التمويل', loanOver: 'التمويل أكبر من رأس المال المطلوب؛ الفائض يبقى نقداً في حساب المشروع.',
    sar: 'ر.س', sarM: 'ر.س/شهر', pct: '%', pctY: '% سنوياً', months: 'شهر', years: 'سنوات', days: 'يوم', perDay: (u) => u + '/يوم',
    chT: 'مركزك النقدي التراكمي', chSub: 'يبدأ بسالب ما دفعته من مالك الخاص، ثم يتحرك مع صافي التدفق الشهري بعد الأقساط. الأشهر من الافتتاح.', chAria: 'رسم المركز النقدي التراكمي على 36 شهراً',
    legLine: 'مركزك التراكمي', legPay: (m) => 'يعبر الصفر في الشهر ' + m + ': استرداد رأس مالك', legPayNone: 'لا يعبر الصفر خلال 36 شهراً', legMin: (m) => 'النقطة الحمراء: أصعب شهر نقدياً (الشهر ' + m + ')',
    cosT: 'أين تذهب الأموال؟', cosStart: 'رأس المال المطلوب', cosFixed: 'المصاريف الثابتة الشهرية', reserveItem: 'احتياطي التشغيل', unnamed: 'بند بلا اسم',
    sensT: 'ماذا لو؟', sensSub: 'نفس دراستك مع صدمة واحدة في كل مرة، ثم الثلاث معاً. الأرقام عند اكتمال الطاقة.',
    sCol: 'السيناريو', sNet: 'صافي التدفق الشهري', sOp: 'الربح التشغيلي الشهري', sBE: 'التعادل يومياً', sPay: 'الاسترداد', sMin: 'أدنى رصيد', sV: 'الحكم', sPayM: (m) => 'الشهر ' + m, sPayNone: 'بعد 10 سنوات', sNa: '—',
    pnlT: 'الدخل والتدفق النقدي شهراً بشهر', pnlSub: 'بالريال، من شهر الافتتاح. اسحب الجدول جانباً لرؤية كل الأشهر.', yearB: (y) => 'السنة ' + y, colLine: 'البند', colTotal: (y) => 'مجموع السنة ' + y, mHead: (m) => 'شهر ' + m,
    rSales: (u) => 'المبيعات (' + u + ')', rRev: 'الإيرادات', rVar: 'التكلفة المتغيرة', rGross: 'مجمل الربح', rFixed: 'المصاريف الثابتة', rOp: 'الربح التشغيلي', rInt: 'تكلفة التمويل', rNet: 'صافي الربح', rPrin: 'سداد أصل القرض', rCash: 'صافي التدفق النقدي', rBal: 'الرصيد النقدي آخر الشهر',
    howT: 'كيف تعمل؟', how1t: 'اختر نشاطك أو ابدأ من الصفر', how1: 'تفتح الأداة بأرقام تقديرية لخمسة أنشطة، وكل رقم منها معلّم حتى تستبدله.',
    how2t: 'اكتب أرقامك من عروض الأسعار', how2: 'الإيجار والرواتب والمعدات وسعرك ومبيعاتك وتمويلك. كل رقم تغيّره يعيد الحساب فوراً.', how3t: 'اقرأ الحكم وماذا تفعل', how3: 'رأس المال، ونقطة التعادل، والاسترداد، وأصعب شهر نقدياً، وأثر انخفاض المبيعات، مع توصية محددة لكل نقطة.',
    honest: 'حساب آلي بقواعد واضحة يجري داخل متصفحك، وليس محادثة ذكاء اصطناعي. النتائج تقديرات مبنية على الأرقام التي تكتبها أنت، وليست دراسة معتمدة من بنك أو جهة تمويل أو مكتب استشاري. لا تشمل الزكاة والضريبة والإهلاك والتضخم، والأسعار والتكاليف ثابتة عبر الأشهر.',
    toastSaved: 'حُفظت النسخة', toastRestored: 'استُرجعت النسخة', toastDeleted: 'حُذفت النسخة', toastPreset: (n) => 'فُتحت دراسة «' + n + '» بأرقام تقديرية. تراجع إن أردت',
    gExcel: 'تصدير الدراسة إلى Excel', gPrint: 'دراسة PDF بغلاف ورسم، من نافذة الطباعة', gSave: 'حفظ نسخ مسمّاة والرجوع إليها',
    prTitle: 'دراسة جدوى مبدئية', prBy: 'أعدّها صاحب المشروع بأداة «دراسة جدوى لمشروعك» من DASHIO', prDate: 'تاريخ الإعداد', prCity: 'المدينة', prExec: 'الملخص التنفيذي', prKey: 'الأرقام الرئيسية', prReading: 'قراءة DASHIO وتوصياتها',
    prAssume: 'الافتراضات', prStartT: 'تكاليف البدء', prFixedT: 'المصاريف الثابتة الشهرية', prSalesT: 'المبيعات', prFundT: 'التمويل', prSrc: 'المصدر', srcEst: 'تقديري', srcYours: 'رقم صاحب المشروع', prValue: 'القيمة',
    prProj: 'التوقعات', prAnnual: 'التوقعات السنوية', prMonthly: 'السنة الأولى شهراً بشهر', prSens: 'تحليل الحساسية', prRisks: 'المخاطر وكيف تتعامل معها',
    risks: ['انخفاض الطلب عن الخطة: ابدأ بفريق ومخزون أصغر، وراقب المبيعات أسبوعياً في الأشهر الثلاثة الأولى.', 'منافسة على السعر: ميّز خدمتك بالجودة والسرعة والباقات بدل الخصم المفتوح.', 'ارتفاع التكاليف: ثبّت الإيجار والرواتب والموردين بعقود مكتوبة قبل الافتتاح.', 'تأخر الرخص أو التجهيز: احسب شهراً إضافياً من الإيجار قبل الافتتاح.', 'الاعتماد على شخص واحد: وثّق طريقة العمل ودرّب بديلاً.'],
    prDisc: 'إخلاء مسؤولية', prDiscText: 'هذه دراسة مبدئية أعدّها صاحب المشروع بنفسه، وكل أرقامها تقديرات من عنده أو أمثلة وافتراضات من الأداة معلّمة بمصدرها. الحساب آلي بقواعد ثابتة، وليس استشارة مالية أو قانونية، ولا يعني موافقة أي بنك أو جهة تمويل. لا تشمل الزكاة والضريبة والإهلاك والتضخم. تحقّق من كل رقم بعرض سعر أو عقد قبل أي قرار.',
    prVerdict: 'الحكم', prUnit: 'وحدة البيع', prYear: (y) => 'السنة ' + y, prTotal3: 'مجموع 3 سنوات', prItem: 'البند', prMonth: 'الشهر',
    xAssume: 'الافتراضات', xCash: 'التدفق النقدي 36 شهراً', xSens: 'الحساسية', xSum: 'الملخص', xSection: 'القسم', xItem: 'البند', xValue: 'القيمة', xUnit: 'الوحدة', xSource: 'المصدر', xMonth: 'الشهر', xPosition: 'المركز التراكمي للمالك', xInsight: 'الملاحظة', xAction: 'ماذا تفعل',
    word: 'نزّل دراسة Word', gWord: 'دراسة Word قابلة للتعديل', late: 'صحّح الخانة الحمراء أولاً. لا نخمّن رقماً غير واضح.', badNum: 'اكتب الرقم بالأرقام فقط، مثل 2,500 أو 2500.50', badRange: (a, b) => 'اكتب رقماً من ' + a + ' إلى ' + b,
    rentEvery: 'كيف تدفع الإيجار؟', re1: 'كل شهر', re3: 'كل 3 أشهر مقدماً', re6: 'كل 6 أشهر مقدماً', re12: 'كل سنة مقدماً', rentFirst: 'الدفعة الأولى مكتوبة ضمن تكاليف البدء', rentNote: 'الدفعة المقدمة تخرج من نقدك كاملة يوم دفعها، وهي من أكثر ما يفاجئ أصحاب المشاريع.',
    mixAria: 'ماذا تبيع', mixOne: 'منتج واحد', mixMany: 'عدة منتجات', mName: 'المنتج أو الخدمة', mPrice: 'السعر', mCost: 'تكلفته', mDay: 'يومياً', addMix: 'أضف منتجاً', delMix: 'احذف المنتج', phMix: 'مثال: قهوة مختصة', mixNote: 'التكلفة هي ما تصرفه على القطعة الواحدة: المواد والتغليف ورسوم الدفع.', oAvg: 'متوسط سعر البيع', newMix: (n) => 'منتج ' + n,
    openMonth: 'شهر الافتتاح', season: 'مبيعاتي تتغير مع المواسم', seaNote: '100 تعني شهراً عادياً، و130 تعني مبيعات أعلى 30%، و60 تعني أقل 40%. رمضان والصيف والمدارس تختلف من نشاط لآخر.',
    lGrace: 'أشهر السماح', lGraceHint: 'تدفع فيها الربح وحده، ثم تبدأ الأقساط', rTiming: 'فرق دفع الإيجار مقدماً',
    limT: 'إلى أي حد يتحمل مشروعك؟', limYes: 'كل سطر يغيّر رقماً واحداً ويترك الباقي كما كتبته. عند هذا الحد يبقى الحكم «مجدٍ»، وبعده لا.', limNo: 'كل سطر يغيّر رقماً واحداً ويترك الباقي كما كتبته. هذا ما يحتاجه الحكم ليصبح «مجدٍ».',
    lmPrice: 'أقل متوسط سعر', lmDay: 'أقل مبيعات يومية', lmRent: 'أعلى إيجار شهري', lmStart: 'أعلى تكاليف بدء', limNow: (v) => 'رقمك الآن ' + v, limRoom: (p, up) => up ? '، ويتحمل زيادة ' + p : '، ويتحمل نقصاً ' + p, limNeed: (p, up) => up ? '، ويحتاج زيادة ' + p : '، ويحتاج خفضاً ' + p, limNone: 'لا يكفي وحده', limFree: 'لا يوقفه', limAsIs: '، وهو عند الحد تماماً',
    own: 'ابدأ بأرقامي', ownHint: 'ستة أرقام تكفي للحكم. ما لا تعرفه نتركه معلّماً، ولا نخمّنه عنك.', asmLine: 'افتراض من الأداة: غيّره ليناسبك', noneLine: 'لم تكتبه: محسوب صفراً', needT: (n) => n === 1 ? 'بقي رقم واحد لنحكم. اضغطه لتكتبه، واكتب 0 إن كان صفراً فعلاً:' : n === 2 ? 'بقي رقمان لنحكم. اضغط أحدهما لتكتبه، واكتب 0 إن كان صفراً فعلاً:' : 'بقيت ' + n + ' أرقام لنحكم. اضغط أياً منها لتكتبه، واكتب 0 إن كان صفراً فعلاً:', filesWait: 'الملفات تنتظر الأرقام الناقصة، حتى لا تأخذ دراسة بُنيت على فراغ.', skipT: (n, l) => (n === 1 ? 'خانة واحدة لم تكتبها وحُسبت صفراً: ' : n === 2 ? 'خانتان لم تكتبهما وحُسبتا صفراً: ' : n + (n <= 10 ? ' خانات' : ' خانة') + ' لم تكتبها وحُسبت صفراً: ') + l + '. اكتب رقمها إن كانت تخصك.', allZero: 'لا تخصني، هي صفر فعلاً', r_skipped: (n) => n === 1 ? 'خانة محسوبة صفراً' : n === 2 ? 'خانتان محسوبتان صفراً' : n + (n <= 10 ? ' خانات محسوبة' : ' خانة محسوبة') + ' صفراً', nextTo: (t) => 'التالي: ' + t, seeV: 'شاهد الحكم', srcAsm: 'افتراض من الأداة', srcNone: 'لم يُكتب، حُسب صفراً', tally: (y, x, a, n) => 'من أين الأرقام: ' + [y ? y + ' من صاحب المشروع' : '', a ? a + ' افتراض من الأداة' : '', x ? x + ' مثال تقديري' : '', n ? n + ' لم يُكتب وحُسب صفراً' : ''].filter(Boolean).join('، ') + '. كل رقم معلّم بمصدره في «الافتراضات».', prWhere: 'أين يذهب رأس المال', andMore: ' وغيرها', prCond: 'شروط الحكم «مجدٍ»', cYes: 'متحقق', cNo: 'غير متحقق', cState: 'الحال', cd1: 'السعر يغطي تكلفة الواحدة', cd2: 'الشهر الكامل يغطي المصاريف والقسط', cd3: 'استرداد رأس المال خلال 24 شهراً', cd4: 'الخطة أعلى من التعادل بـ20% على الأقل', cd5: 'الاحتياطي يكفي أصعب شهر',
    prMix: 'المنتجات', prSeason: 'المواسم', prLeft: 'أرقام لم يكتبها صاحب المشروع', prLeftText: 'هذه الأرقام أمثلة أو افتراضات من الأداة، أو خانات لم تُكتب فحُسبت صفراً. ليست بيانات سوق. ضع مكان كل منها رقماً من عرض سعر أو عقد قبل عرض الدراسة على أي جهة.', prFoot: 'دراسة جدوى مبدئية أعدّها صاحب المشروع', prCashNote: 'الرصيد محسوب آخر كل شهر. قد ينزل عن ذلك في أيام من الشهر قبل أن تصل المبيعات.', prChart: 'المركز النقدي التراكمي على 36 شهراً',
    blankName: 'مشروعي'
  },
  en: {
    eyebrow: 'Feasibility study for your business', h1: 'A feasibility study built on <em>your own numbers</em>, ready in minutes',
    lead: 'Pick your activity and type your numbers. You see straight away how much you need to start, how many sales a day you need to break even, when you get your money back, how your cash moves over 36 months, and what happens if sales drop.',
    c1: 'Built on your numbers, not a template', c2: '36-month cash flow', c3: 'What if sales drop?', c4: '5 editable example activities',
    projName: 'Business name', city: 'City', actLabel: 'Start from an activity close to yours, then change any number',
    act_carwash: 'Car wash', act_coffee: 'Coffee shop', act_abaya: 'Abaya & tailoring workshop', act_sweets: 'Home sweets kitchen', act_office: 'Services office', act_blank: 'Start from scratch',
    undo: 'Undo', copy: 'Copy the reading', excel: 'Export Excel', print: 'Save the study as PDF from the print window', save: 'Save a version', versions: 'Saved versions', restore: 'Restore version', delVer: 'Delete version',
    estNoteB: 'Estimate', estNote: 'Every number marked "Estimate — replace with a real quote" is our rough illustration, not market data. Type your own figure from a quote or contract and the mark goes away.',
    estLine: 'Estimate — replace with a real quote',
    vTitle: 'Verdict on your study', v_viable: 'Viable on these numbers', v_tight: 'Possible, but tight', v_no: 'Not viable on these numbers', v_empty: 'Waiting for your numbers', vs_viable: 'Viable', vs_tight: 'Tight', vs_no: 'Not viable', vs_empty: '—',
    r_noMargin: 'Price does not cover variable cost', r_noCover: 'Sales do not cover costs and loan payment', r_noPayback: 'No payback within 36 months', r_slowPayback: 'Payback slower than two years', r_thinSafety: 'Safety margin under 20%', r_reserve: 'Reserve does not cover the hardest month', r_none: 'All conditions met', r_empty: 'Type your business\u2019s numbers in the fields',
    rule: 'How do we judge?', ruleText: '"Viable": at full volume sales cover fixed costs and the loan payment, you get your money back within 24 months, your plan is at least 20% above break-even, and the reserve covers the hardest month. "Possible, but tight": you break even and get your money back within 36 months, but one of those conditions is missing. "Not viable": sales do not cover their costs, or you do not get your money back within 36 months. A clear arithmetic rule, not the opinion of a bank or funder.',
    kTotal: 'Capital needed', kTotalSub: (r) => 'incl. operating reserve ' + r, kOp: 'Monthly operating profit', kOpSub: (m) => 'at full volume · margin ' + m, kOpSubNa: 'at full volume',
    kBE: 'Break-even per day', kBESub: (p) => 'your plan ' + p, kBENa: 'No break-even', kPay: 'Payback', kPayV: (m) => 'Month ' + m, kPayNone: 'After 10 years', kPayNoOwn: 'No own money', kPaySub: (m) => ymEn(m) + ' after opening', kPaySubNoOwn: 'Funding covers all the capital', kPayNoneSub: 'Not within 10 years',
    kMin: 'Lowest cash balance', kMinSub: (m) => m ? 'in month ' + m : 'on opening day', kMinShort: (s) => 'short by ' + s, k3: '3-year net cash flow', k3Sub: (r) => r + ' return on your money', k3SubNa: 'after loan payments',
    inT: 'Your study\u2019s numbers', tStart: 'Startup costs', tFixed: 'Monthly costs', tSales: 'Sales', tFund: 'Funding',
    startSub: 'Everything you pay once before opening. Edit names and amounts, or add a line.', colItem: 'Item', colAmount: 'Amount', addItem: 'Add a line', delItem: 'Delete line', phItem: 'e.g. Shop sign', itemName: 'Line name', itemAmount: 'Line amount',
    reserveM: 'Working-capital reserve', reserveHint: 'In months: covers fixed costs and the loan payment in the first months, until sales build up',
    oItems: 'Sum of lines', oReserve: (m) => 'Operating reserve (' + m + ')', oTotal: 'Capital needed',
    fixedSub: 'What you pay every month, whether you sell or not.', fRent: 'Monthly rent', fRentHint: 'If the lease is yearly, divide it by 12', fSal: 'Monthly salaries', fGosi: 'Employer social-insurance (GOSI) share', fGosiHint: 'Differs for Saudi and non-Saudi staff; type the rate that applies to your team',
    fUtil: 'Electricity & water', fSubs: 'Subscriptions, systems & internet', fMaint: 'Maintenance', fOther: 'Other costs', oSal: 'Salaries incl. GOSI', oFixed: 'Fixed costs per month',
    salesSub: 'How much you sell, at what price, and what each sale costs you.', uName: 'What is one sale called?', uNameHint: 'e.g. car, order, piece, transaction', uTicket: 'Average sale price', uTicketHint: 'Excluding VAT if you are VAT-registered', uVar: 'Variable cost as % of price', uVarHint: 'Materials, packaging and payment fees spent with every sale. Example: a sale of 40 that costs you 12 is 30',
    uPerDay: 'Sales per day at full volume', uDays: 'Working days per month', uRamp: 'Months to reach full volume', uRampHint: 'Sales start at part of capacity and grow each month until full in this month', uGrowth: 'Annual growth in number of sales', uGrowthHint: 'Applied from year 2; prices and costs stay constant',
    oPerMonth: 'Sales per month', oRev: 'Monthly revenue', oContrib: 'Left from each sale',
    fundSub: 'How much comes from your pocket, and how much from a loan.', lAmount: 'Loan or finance amount', lRate: 'Annual profit or interest rate', lRateHint: 'Calculated on the remaining balance. If the offer is a flat rate on the full amount, ask the funder for the effective rate', lYears: 'Repayment term', lHint: 'Equal monthly payments starting in month 1', oOwner: 'Your own money', oPmt: 'Monthly payment', oInterest: 'Total finance cost', loanOver: 'The funding is larger than the capital needed; the extra stays as cash in the business account.',
    sar: 'SAR', sarM: 'SAR/mo', pct: '%', pctY: '% a year', months: 'months', years: 'years', days: 'days', perDay: (u) => u + '/day',
    chT: 'Your cumulative cash position', chSub: 'Starts at minus the money you put in, then moves with monthly net cash flow after loan payments. Months from opening.', chAria: 'Chart of the cumulative cash position over 36 months',
    legLine: 'Your cumulative position', legPay: (m) => 'Crosses zero in month ' + m + ': payback', legPayNone: 'Does not cross zero within 36 months', legMin: (m) => 'Red dot: hardest cash month (month ' + m + ')',
    cosT: 'Where does the money go?', cosStart: 'Capital needed', cosFixed: 'Monthly fixed costs', reserveItem: 'Operating reserve', unnamed: 'Unnamed line',
    sensT: 'What if?', sensSub: 'Your study with one shock at a time, then all three together. Figures at full volume.',
    sCol: 'Scenario', sNet: 'Monthly net cash flow', sOp: 'Monthly operating profit', sBE: 'Break-even per day', sPay: 'Payback', sMin: 'Lowest cash', sV: 'Verdict', sPayM: (m) => 'Month ' + m, sPayNone: 'After 10 years', sNa: '—',
    pnlT: 'Income and cash flow, month by month', pnlSub: 'In SAR, from the opening month. Swipe the table sideways to see every month.', yearB: (y) => 'Year ' + y, colLine: 'Line', colTotal: (y) => 'Year ' + y + ' total', mHead: (m) => 'M' + m,
    rSales: (u) => 'Sales (' + u + ')', rRev: 'Revenue', rVar: 'Variable costs', rGross: 'Gross profit', rFixed: 'Fixed costs', rOp: 'Operating profit', rInt: 'Finance cost', rNet: 'Net profit', rPrin: 'Loan principal repaid', rCash: 'Net cash flow', rBal: 'Cash balance at month end',
    howT: 'How it works', how1t: 'Pick your activity or start from scratch', how1: 'The tool opens with estimated figures for five activities, every one marked until you replace it.',
    how2t: 'Type your numbers from real quotes', how2: 'Rent, salaries, equipment, your price, sales and funding. Every change recalculates at once.', how3t: 'Read the verdict and what to do', how3: 'Capital, break-even, payback, the hardest cash month and the effect of lower sales, each with a concrete recommendation.',
    honest: 'Rule-based calculation that runs in your browser, not an AI chat. The results are estimates built on the numbers you type; this is not a study certified by a bank, funder or consultancy. Zakat, tax, depreciation and inflation are not included, and prices and costs stay constant across months.',
    toastSaved: 'Version saved', toastRestored: 'Version restored', toastDeleted: 'Version deleted', toastPreset: (n) => 'Opened "' + n + '" with estimated figures. Undo if you like',
    gExcel: 'Excel export of the study', gPrint: 'A PDF study with a cover and a chart, from the print window', gSave: 'Saving named versions and going back to them',
    prTitle: 'Preliminary feasibility study', prBy: 'Prepared by the business owner with DASHIO\u2019s "Feasibility study for your business"', prDate: 'Prepared on', prCity: 'City', prExec: 'Executive summary', prKey: 'Key figures', prReading: 'DASHIO reading and recommendations',
    prAssume: 'Assumptions', prStartT: 'Startup costs', prFixedT: 'Monthly fixed costs', prSalesT: 'Sales', prFundT: 'Funding', prSrc: 'Source', srcEst: 'Estimate', srcYours: 'Owner\u2019s figure', prValue: 'Value',
    prProj: 'Projections', prAnnual: 'Annual projections', prMonthly: 'Year 1 month by month', prSens: 'Sensitivity analysis', prRisks: 'Risks and how to handle them',
    risks: ['Demand below plan: start with a smaller team and stock, and track sales weekly in the first three months.', 'Price competition: compete on quality, speed and bundles rather than open discounts.', 'Rising costs: lock rent, salaries and suppliers in written contracts before opening.', 'Licence or fit-out delays: budget one extra month of rent before opening.', 'Depending on one person: document how the work is done and train a backup.'],
    prDisc: 'Disclaimer', prDiscText: 'This is a preliminary study prepared by the business owner. All figures are the owner\u2019s estimates or the tool\u2019s examples and assumptions, each marked with its source. The calculation is automatic and rule-based; it is not financial or legal advice and does not imply approval by any bank or funder. Zakat, tax, depreciation and inflation are not included. Check every figure against a quote or contract before any decision.',
    prVerdict: 'Verdict', prUnit: 'Unit of sale', prYear: (y) => 'Year ' + y, prTotal3: '3-year total', prItem: 'Item', prMonth: 'Month',
    xAssume: 'Assumptions', xCash: 'Cash flow 36 months', xSens: 'Sensitivity', xSum: 'Summary', xSection: 'Section', xItem: 'Item', xValue: 'Value', xUnit: 'Unit', xSource: 'Source', xMonth: 'Month', xPosition: 'Owner cumulative position', xInsight: 'Insight', xAction: 'What to do',
    word: 'Download the Word study', gWord: 'An editable Word study', late: 'Put the red box right first. An unclear figure is never guessed.', badNum: 'Type figures only, such as 2,500 or 2500.50', badRange: (a, b) => 'Type a number from ' + a + ' to ' + b,
    rentEvery: 'How do you pay the rent?', re1: 'Every month', re3: 'Every 3 months, in advance', re6: 'Every 6 months, in advance', re12: 'Every year, in advance', rentFirst: 'The first payment is already among the startup costs', rentNote: 'A payment in advance leaves your cash whole on the day you pay it, and it surprises many new owners.',
    mixAria: 'What you sell', mixOne: 'One product', mixMany: 'Several products', mName: 'Product or service', mPrice: 'Price', mCost: 'Its cost', mDay: 'A day', addMix: 'Add a product', delMix: 'Delete product', phMix: 'e.g. Speciality coffee', mixNote: 'The cost is what you spend on one piece: materials, packaging and payment fees.', oAvg: 'Average sale price', newMix: (n) => 'Product ' + n,
    openMonth: 'Opening month', season: 'My sales change with the seasons', seaNote: '100 is a normal month, 130 is 30% more sales and 60 is 40% fewer. Ramadan, summer and school terms differ from one business to another.',
    lGrace: 'Grace months', lGraceHint: 'You pay only the profit in them, then the instalments start', rTiming: 'Rent paid in advance',
    limT: 'How much can your business take?', limYes: 'Each line changes one figure and leaves the rest as you typed them. Up to this limit the verdict stays “viable”; past it, it does not.', limNo: 'Each line changes one figure and leaves the rest as you typed them. This is what the verdict needs to become “viable”.',
    lmPrice: 'Lowest average price', lmDay: 'Fewest sales a day', lmRent: 'Highest monthly rent', lmStart: 'Highest startup costs', limNow: (v) => 'Yours is ' + v, limRoom: (p, up) => up ? ', so it can rise ' + p : ', so it can fall ' + p, limNeed: (p, up) => up ? ', so it must rise ' + p : ', so it must fall ' + p, limNone: 'Not enough alone', limFree: 'Does not stop it', limAsIs: ', exactly at the limit',
    own: 'Start with my figures', ownHint: 'Six figures are enough for a verdict. What you don’t know stays marked; we never guess it for you.', asmLine: 'The tool’s assumption: change it to suit you', noneLine: 'Not typed: counted as 0', needT: (n) => (n === 1 ? 'One figure is' : n + ' figures are') + ' still needed for a verdict. Tap to type it, and type 0 where it really is 0:', filesWait: 'The files wait for the missing figures, so you never take a study built on a gap.', skipT: (n, l) => (n === 1 ? '1 box you left empty counts' : n + ' boxes you left empty count') + ' as 0: ' + l + '. Type the figure if it applies to you.', allZero: 'They don’t apply: they are 0', r_skipped: (n) => n + (n === 1 ? ' box counted as 0' : ' boxes counted as 0'), nextTo: (t) => 'Next: ' + t, seeV: 'See the verdict', srcAsm: 'Tool’s assumption', srcNone: 'Not typed, counted as 0', tally: (y, x, a, n) => 'Where the figures come from: ' + [y ? y + ' from the owner' : '', a ? a + ' assumed by the tool' : '', x ? x + ' example estimates' : '', n ? n + ' not typed and counted as 0' : ''].filter(Boolean).join(', ') + '. Each carries its source under “Assumptions”.', prWhere: 'Where the capital goes', andMore: ' and others', prCond: 'What “viable” asks for', cYes: 'Met', cNo: 'Not met', cState: 'State', cd1: 'The price covers what one sale costs', cd2: 'A full month covers costs and the instalment', cd3: 'Payback within 24 months', cd4: 'The plan is at least 20% above break-even', cd5: 'The reserve covers the hardest month',
    prMix: 'Products', prSeason: 'Seasons', prLeft: 'Figures the owner did not type', prLeftText: 'These are the tool’s examples or assumptions, or boxes left empty and counted as 0. They are not market data. Put a figure from a quote or a contract in place of each before showing the study to anyone.', prFoot: 'A preliminary feasibility study by the business owner', prCashNote: 'Cash is counted at the end of each month. On some days before sales arrive it can be lower.', prChart: 'Cumulative cash position over 36 months',
    blankName: 'My business'
  }
};
DK.init(P, D);
const $ = DK.$, $$ = DK.$$, T = DK.t, esc = DK.esc, clone = (o) => JSON.parse(JSON.stringify(o));
const L = () => DK.lang, M = (n, d) => E.money(DK.lang, n, d), nm = (x) => E.name(x, DK.lang);
const U = () => { const u = S.unitName || {}; return (DK.lang === 'en' ? u.en || u.ar : u.ar || u.en) || (DK.lang === 'en' ? 'sales' : 'عملية بيع'); };

/* ---------- state ---------- */
let S = E.sample(), prev = null, tab = 'start', year = 1, R = null, RED = {}; // RED: what was typed in a box that can't be read, by its place in the study
const draft = OPEN ? DK.load('draft', null) : null;
if (draft && draft.v === 1 && draft.S && draft.S.unit) { S = draft.S; E.numericPaths(S).forEach((q) => { const v = getPath(S, q); if (typeof v === 'string' && v !== '') setPath(S, q, E.num(v)); }); }
let saveTimer; function persist() { if (!OPEN) return; clearTimeout(saveTimer); saveTimer = setTimeout(() => DK.save('draft', { v: 1, S }), 400); }
function getPath(o, p) { return p.split('.').reduce((a, k) => (a === undefined || a === null ? undefined : a[k]), o); }
function setPath(o, p, v) { const ks = p.split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) { if (a[ks[i]] === undefined || a[ks[i]] === null) a[ks[i]] = {}; a = a[ks[i]]; } a[ks[ks.length - 1]] = v; }
function clearEst(p) { const m = /^items\.(\d+)\.amount$/.exec(p); if (m) { if (S.items[+m[1]]) S.items[+m[1]].est = false; } else if (S.est) delete S.est[p]; }

/* ---------- inputs ---------- */
const FIELDS = {
  start: [['reserveMonths', 'reserveM', 'months', 'reserveHint']],
  fixed: [['fixed.rent', 'fRent', 'sarM', 'fRentHint'], ['fixed.salaries', 'fSal', 'sarM'], ['fixed.gosi', 'fGosi', 'pct', 'fGosiHint'], ['fixed.utilities', 'fUtil', 'sarM'], ['fixed.subscriptions', 'fSubs', 'sarM'], ['fixed.maintenance', 'fMaint', 'sarM'], ['fixed.other', 'fOther', 'sarM']],
  sales: [['unit.ticket', 'uTicket', 'sar', 'uTicketHint'], ['unit.varPct', 'uVar', 'pct', 'uVarHint'], ['unit.perDay', 'uPerDay', 'perDay'], ['unit.days', 'uDays', 'days'], ['rampMonths', 'uRamp', 'months', 'uRampHint'], ['growth', 'uGrowth', 'pctY', 'uGrowthHint']],
  fund: [['loan.amount', 'lAmount', 'sar', 'lHint'], ['loan.rate', 'lRate', 'pctY', 'lRateHint'], ['loan.years', 'lYears', 'years'], ['loan.grace', 'lGrace', 'months', 'lGraceHint']]
};
const fid = (p) => 'f-' + p.replace(/\./g, '-');
function unitTxt(u) { return u === 'perDay' ? T('perDay', U()) : T(u); }
// what a box may hold, when it is not simply an amount
const RANGE = { reserveMonths: [0, 36], 'fixed.gosi': [0, 100], 'unit.varPct': [0, 100], 'unit.days': [0, 31], rampMonths: [0, 60], growth: [-90, 500], 'loan.rate': [0, 100], 'loan.years': [0, 40], 'loan.grace': [0, 120] };
const rangeOf = (p) => RANGE[p] || (/^season\./.test(p) ? [0, 1000] : [0, 1e9]);
/** A typed figure: a number, '' for an empty box, or null when it can't be read or is out of range. */
function readBox(p, t) { t = String(t).trim(); if (t === '') return ''; const under = p === 'growth' && /^[-−]/.test(t), v = E.amount(under ? t.slice(1) : t), [a, b] = rangeOf(p); if (v === null) return null; const n = under ? -v : v; return n < a || n > b ? null : n; }
const shown = (p) => { if (RED[p] !== undefined) return RED[p]; const v = getPath(S, p); return v === undefined || v === null || v === '' ? '' : typeof v === 'number' ? DK.fmt(v, v % 1 ? Math.min(4, (String(v).split('.')[1] || '').length) : 0) : v; };
function box(p, unit, aria, hint) { const id = fid(p); return '<div class="field"><input id="' + id + '" inputmode="decimal" autocomplete="off" data-p="' + p + '" value="' + esc(shown(p)) + '"' + (RED[p] !== undefined ? ' aria-invalid="true"' : '') + (aria ? ' aria-label="' + esc(aria) + '"' : '') + ' aria-describedby="' + id + '-e' + (hint ? ' ' + id + '-h' : '') + '">' + (unit ? '<span data-u="' + unit + '">' + esc(unitTxt(unit)) + '</span>' : '') + '</div>'; }
const errLine = (p) => '<small class="err" id="' + fid(p) + '-e" data-err="' + p + '"' + (RED[p] === undefined ? ' hidden' : '') + '>' + esc(errText(p)) + '</small>';
function errText(p) { const t = String(RED[p] === undefined ? '' : RED[p]).trim(), n = E.amount(/^[-−]/.test(t) ? t.slice(1) : t), [a, b] = rangeOf(p); return n !== null && (b < 1e9 || n > b) ? T('badRange', fmtN(a, 0), fmtN(b, 0)) : T('badNum'); }
function field(f) {
  const [p, lab, u, hint] = f, id = fid(p);
  return '<label class="fld" for="' + id + '"><span class="lt">' + esc(T(lab)) + '</span>' + box(p, u, '', hint) + errLine(p) +
    '<small class="estl" data-est="' + p + '"' + (E.isEst(S, p) ? '' : ' hidden') + '>' + esc(T('estLine')) + '</small>' + (hint ? '<small class="hint" id="' + id + '-h">' + esc(T(hint)) + '</small>' : '') + '</label>';
}
const BIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 3h6l1 2h4v2H4V5h4l1-2zm-3 6h12l-1 12H7L6 9zm4 2v8h2v-8h-2zm4 0v8h2v-8h-2z"/></svg>';
function drawItems() {
  $('#items').innerHTML = (S.items || []).map((it, i) => {
    const p = 'items.' + i + '.amount';
    return '<div class="it" data-row="' + i + '"><input class="plain nm" data-il="' + i + '" value="' + esc(nm(it.label)) + '" placeholder="' + esc(T('phItem')) + '" aria-label="' + esc(T('itemName')) + '" autocomplete="off">' +
      box(p, 'sar', T('itemAmount') + ': ' + (nm(it.label) || T('unnamed'))) +
      '<button type="button" class="rm ghost" data-rm="' + i + '" aria-label="' + esc(T('delItem') + ': ' + (nm(it.label) || T('unnamed'))) + '">' + BIN + '</button>' +
      '<small class="estl" data-est="' + p + '"' + (it.est ? '' : ' hidden') + '>' + esc(T('estLine')) + '</small>' + errLine(p) + '</div>';
  }).join('');
}
function drawInputs() {
  $('#projName').value = nm(S.name); $('#city').value = nm(S.city);
  $('#cities').innerHTML = CITIES.map((c) => '<option value="' + esc(c[L() === 'en' ? 1 : 0]) + '"></option>').join('');
  $('#acts').innerHTML = E.ACTIVITIES.concat(['blank']).map((k) => '<button type="button" data-act="' + k + '" class="' + (k === 'blank' ? 'blank' : '') + '" aria-pressed="' + (S.activity === k) + '">' + esc(T('act_' + k)) + '</button>').join('');
  drawItems();
  $('#fStart').innerHTML = FIELDS.start.map(field).join('');
  $('#fFixed').innerHTML = FIELDS.fixed.map(field).join('');
  $('#fSales').innerHTML = '<label class="fld" for="f-unitName"><span class="lt">' + esc(T('uName')) + '</span><div class="field"><input id="f-unitName" autocomplete="off" value="' + esc(U()) + '" aria-describedby="f-unitName-h"></div><small class="hint" id="f-unitName-h">' + esc(T('uNameHint')) + '</small></label>' + FIELDS.sales.filter((f) => !S.useMix || ['unit.ticket', 'unit.varPct', 'unit.perDay'].indexOf(f[0]) < 0).map(field).join('');
  drawMix(); drawOpts();
  $('#fFund').innerHTML = FIELDS.fund.map(field).join('');
  $$('#years button').forEach((b) => { b.textContent = T('yearB', +b.dataset.y); b.setAttribute('aria-pressed', String(+b.dataset.y === year)); });
  setTab(tab, false);
}
/* several products: each its price, its cost and its day; the engine takes their weighted average */
function drawMix() {
  $$('#mixSeg button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.mix === '1') === Boolean(S.useMix))));
  $('#mixBox').innerHTML = !S.useMix ? '' : (S.mix || []).map((x, i) => { const q = (k) => 'mix.' + i + '.' + k, who = nm(x.name) || T('unnamed');
    return '<div class="mixrow"><div class="top"><input class="plain nm" data-mn="' + i + '" value="' + esc(nm(x.name)) + '" placeholder="' + esc(T('phMix')) + '" aria-label="' + esc(T('mName')) + '" autocomplete="off"><button type="button" class="rm ghost" data-mrm="' + i + '" aria-label="' + esc(T('delMix') + ': ' + who) + '">' + BIN + '</button></div>' + [['price', 'mPrice'], ['cost', 'mCost'], ['perDay', 'mDay']].map(([k, w]) => '<div><label for="' + fid(q(k)) + '">' + esc(T(w)) + '</label>' + box(q(k), '', T(w) + ': ' + who) + '</div>').join('') +
      ['price', 'cost', 'perDay'].map((k) => '<div class="errs">' + errLine(q(k)) + '</div>').join('') + '</div>'; }).join('') + '<p class="hint">' + esc(T('mixNote')) + '</p><div class="row" style="margin:10px 0 14px"><button type="button" id="addMix">' + esc(T('addMix')) + '</button></div>';
}
function drawOpts() {
  const every = R0().inputs.rentEvery, sel = (id, list, v) => '<select class="plain" id="' + id + '">' + list.map(([k, w]) => '<option value="' + k + '"' + (String(k) === String(v) ? ' selected' : '') + '>' + esc(w) + '</option>').join('') + '</select>', mon = window.FeasBook.MONTHS[L()];
  $('#oRent').innerHTML = '<label for="rentEvery">' + esc(T('rentEvery')) + '</label>' + sel('rentEvery', [1, 3, 6, 12].map((n) => [n, T('re' + n)]), every) + (every > 1 ? '<label class="chk"><input type="checkbox" id="rentFirst"' + (S.rentFirst === 'startup' ? ' checked' : '') + '><span>' + esc(T('rentFirst')) + '</span></label><small class="hint">' + esc(T('rentNote')) + '</small>' : '');
  $('#oSeason').innerHTML = '<div><label for="openMonth">' + esc(T('openMonth')) + '</label>' + sel('openMonth', mon.map((m, i) => [i + 1, m]), R0().inputs.openMonth) + '</div><label class="chk"><input type="checkbox" id="useSeason"' + (S.useSeason ? ' checked' : '') + '><span>' + esc(T('season')) + '</span></label>' +
    (S.useSeason ? '<div class="sea">' + mon.map((m, i) => '<div><label for="' + fid('season.' + i) + '">' + esc(m) + '</label>' + box('season.' + i, '', m) + errLine('season.' + i) + '</div>').join('') + '</div><small class="hint">' + esc(T('seaNote')) + '</small>' : '');
}
const R0 = () => E.compute(S);
function setTab(k, focus) {
  tab = k;
  $$('#tabs [role=tab]').forEach((b) => { const on = b.dataset.tab === k; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on) { const box = $('#tabs').getBoundingClientRect(), r = b.getBoundingClientRect(); $('#tabs').scrollLeft += r.left + r.width / 2 - box.left - box.width / 2; } if (on && focus) b.focus({ preventScroll: true }); });
  ['start', 'fixed', 'sales', 'fund'].forEach((x) => { $('#p-' + x).hidden = x !== k; });
  const nx = { start: 'tFixed', fixed: 'tSales', sales: 'tFund' }[k]; $('#btnNext').textContent = nx ? T('nextTo', T(nx)) : T('seeV');
}

/* ---------- outputs ---------- */
const VT = { viable: 'good', tight: 'warn', no: 'bad', empty: 'info' };
const up = (v) => E.ceilCount(v);
const labelOf = (p) => { const m = /^items\.(\d+)/.exec(p); if (m) return nm(S.items[+m[1]].label) || T('unnamed'); const f = Object.values(FIELDS).flat().find((x) => x[0] === p); return f ? T(f[1]) : p; };
function kpi(label, value, sub, tone) { return '<div class="kpi ' + (tone || '') + '"><span>' + esc(label) + '</span><b>' + esc(value) + '</b>' + (sub ? '<i>' + esc(sub) + '</i>' : '') + '</div>'; }
function drawVerdict() {
  const v = R.verdict, el = $('#verdict');
  el.classList.remove('good', 'warn', 'bad', 'info'); el.classList.add(VT[v]);
  $('#vText').textContent = T('v_' + v);
  $('#vWho').textContent = [nm(S.name), nm(S.city)].filter(Boolean).join(DK.lang === 'ar' ? '، ' : ', ');
  const none = v === 'empty' ? [] : E.skipped(S), miss = v === 'empty' ? R.missing : [];
  document.documentElement.classList.toggle('nv', v === 'empty'); $('#need').hidden = !miss.length; $('#filesWait').hidden = v !== 'empty';
  $('#needT').textContent = T('needT', miss.length); $('#needL').innerHTML = miss.map((p) => '<button type="button" data-go="' + p + '">' + esc(E.NEED[L()][p]) + '</button>').join('');
  $('#why').innerHTML = (none.length ? '<li class="pill warn">' + esc(T('r_skipped', none.length)) + '</li>' : '') + (R.reasons.length ? R.reasons : ['none']).map((r) => '<li class="pill ' + (r === 'none' ? 'good' : VT[v]) + '">' + esc(T('r_' + r)) + '</li>').join('');
  $('#skipNote').hidden = !none.length; $('#skipT').textContent = none.length ? T('skipT', none.length, none.slice(0, 4).map(labelOf).join(L() === 'en' ? ', ' : '، ') + (none.length > 4 ? T('andMore') : '')) : '';
  const I = R.inputs, own = R.startup.owner, be = R.be.cashPerDay;
  const pay = own <= 0 ? kpi(T('kPay'), T('kPayNoOwn'), T('kPaySubNoOwn'), 'warn') : R.payback === null ? kpi(T('kPay'), T('kPayNone'), T('kPayNoneSub'), 'bad') : kpi(T('kPay'), T('kPayV', R.payback), T('kPaySub', R.payback), R.payback > 36 ? 'bad' : R.payback > 24 ? 'warn' : 'good');
  $('#kpis').innerHTML =
    kpi(T('kTotal'), M(R.startup.total), T('kTotalSub', M(R.startup.reserve))) +
    kpi(T('kOp'), M(R.full.operating), R.full.margin !== null ? T('kOpSub', E.pct(R.full.margin)) : T('kOpSubNa'), R.full.operating < 0 ? 'bad' : '') +
    kpi(T('kBE'), be === null ? T('kBENa') : E.count(L(), up(be), S.unitName), T('kBESub', E.count(L(), I.perDay, S.unitName)), be === null || I.perDay < be ? 'bad' : R.be.safety < 0.2 ? 'warn' : 'good') +
    pay +
    kpi(T('kMin'), M(R.minCash.value), R.covered ? T('kMinSub', R.minCash.month) : T('kMinSub', R.minCash.month) + ' · ' + T('kMinShort', M(R.shortfall)), R.covered ? '' : 'bad') +
    kpi(T('k3'), M(R.totals.cash), R.totals.roi !== null ? T('k3Sub', E.pct(R.totals.roi)) : T('k3SubNa'), R.totals.cash < 0 ? 'bad' : '');
}
function drawOuts() {
  const I = R.inputs, st = R.startup;
  $('#oStart').innerHTML = '<div><span>' + esc(T('oItems')) + '</span><b>' + esc(M(st.itemsTotal)) + '</b></div><div><span>' + esc(T('oReserve', L() === 'en' ? monthsEn(st.reserveMonths) : monthsAr(st.reserveMonths))) + '</span><b>' + esc(M(st.reserve)) + '</b></div><div class="tot"><span>' + esc(T('oTotal')) + '</span><b>' + esc(M(st.total)) + '</b></div>';
  $('#oFixed').innerHTML = '<div><span>' + esc(T('oSal')) + '</span><b>' + esc(M(R.fixed.lines[1].value)) + '</b></div><div class="tot"><span>' + esc(T('oFixed')) + '</span><b>' + esc(M(R.fixed.total)) + '</b></div>';
  $('#oSales').innerHTML = (S.useMix ? '<div><span>' + esc(T('oAvg')) + '</span><b>' + esc(M(I.ticket)) + '</b></div>' : '') + '<div><span>' + esc(T('oPerMonth')) + '</span><b>' + esc(E.count(L(), I.perMonth, S.unitName)) + '</b></div><div><span>' + esc(T('oContrib')) + '</span><b>' + esc(M(I.contrib)) + '</b></div><div class="tot"><span>' + esc(T('oRev')) + '</span><b>' + esc(M(R.full.revenue)) + '</b></div>';
  $('#oFund').innerHTML = '<div><span>' + esc(T('oPmt')) + '</span><b>' + esc(M(R.loan.payment)) + '</b></div><div><span>' + esc(T('oInterest')) + '</span><b>' + esc(M(R.loan.interest)) + '</b></div><div class="tot"><span>' + esc(T('oOwner')) + '</span><b>' + esc(M(st.owner)) + '</b></div>' + (st.loanOver > 0 ? '<div class="warnl">' + esc(T('loanOver')) + '</div>' : '');
  $$('[data-u=perDay]').forEach((el) => { el.textContent = unitTxt('perDay'); });
}
function drawChart() {
  const labels = [], vals = [-R.startup.owner];
  for (let m = 0; m <= E.HORIZON; m++) labels.push(String(m));
  R.months.forEach((x) => vals.push(x.position));
  DK.lineChart($('#chart'), labels, [{ label: T('legLine'), values: vals }], { mark: [R.minCash.month], aria: T('chAria'), height: 240 });
  const pb = R.payback;
  $('#chLeg').innerHTML = '<li><i class="ln"></i>' + esc(T('legLine')) + '</li>' +
    '<li><i style="background:#2ED3C6"></i>' + esc(pb !== null && pb <= E.HORIZON ? (R.startup.owner > 0 ? T('legPay', pb) : T('kPaySubNoOwn')) : T('legPayNone')) + '</li>' +
    '<li><i style="background:#FF7A7A"></i>' + esc(T('legMin', R.minCash.month)) + '</li>';
}
function drawCosts() {
  const st = R.startup;
  const a = st.items.filter((x) => x.amount > 0).map((x) => ({ label: nm(S.items[x.i].label) || T('unnamed'), value: x.amount }));
  if (st.reserve > 0) a.push({ label: T('reserveItem'), value: st.reserve });
  a.sort((x, y) => y.value - x.value); if (a[0]) a[0].tone = 'on';
  DK.barList($('#barsStart'), a, (v) => M(v));
  $('#cosStartTot').textContent = M(st.total);
  const f = R.fixed.lines.filter((x) => x.value > 0).map((x) => ({ label: E.FIXED_NAME[L()][x.key], value: x.value })).sort((x, y) => y.value - x.value); if (f[0]) f[0].tone = 'on';
  DK.barList($('#barsFixed'), f, (v) => M(v));
  $('#cosFixedTot').textContent = M(R.fixed.total);
}
/* how far one figure can go: E.limits tries each on the whole study */
let LIM = null;
function limitRows() {
  if (!LIM) return [];
  const v = LIM.viable, C = (n) => E.count(L(), n, S.unitName), row = (key, x, show, least) => {
    const out = { key, name: T(key), value: x.limit === null ? T('limNone') : x.limit === Infinity ? T('limFree') : show(x.limit), off: x.limit === null || x.limit === Infinity, note: T('limNow', show(x.now)) };
    if (!out.off && x.now > 0) { const d = Math.abs(x.limit / x.now - 1), p = E.pct(d, d < 0.1 ? 1 : 0), up = x.limit > x.now; out.note += d < 0.0005 ? T('limAsIs') : v ? T('limRoom', p, up) : T('limNeed', p, up); } return out; };
  return [row('lmPrice', LIM.price, (n) => M(n)), row('lmDay', LIM.perDay, C), row('lmRent', LIM.rent, (n) => M(n)), row('lmStart', LIM.startup, (n) => M(n))];
}
function drawLimits() {
  LIM = E.limits(S); $('.a-lim').hidden = !LIM; if (!LIM) return;
  $('#limSub').textContent = T(LIM.viable ? 'limYes' : 'limNo');
  $('#lims').innerHTML = limitRows().map((x) => '<li data-lim="' + x.key + '"' + (x.off ? ' class="off"' : '') + '><span>' + esc(x.name) + '</span><b>' + esc(x.value) + '</b><small>' + esc(x.note) + '</small></li>').join('');
}
let SENS = [];
function drawSens() {
  SENS = E.sensitivity(S);
  $('#sens').innerHTML = '<thead><tr><th>' + esc(T('sCol')) + '</th><th class="n">' + esc(T('sNet')) + '</th><th class="n">' + esc(T('sOp')) + '</th><th class="n">' + esc(T('sBE')) + '</th><th class="n">' + esc(T('sPay')) + '</th><th class="n">' + esc(T('sMin')) + '</th><th>' + esc(T('sV')) + '</th></tr></thead><tbody>' +
    SENS.map((s) => '<tr class="' + (s.key === 'base' ? 'base' : '') + '" data-s="' + s.key + '"><td>' + esc(E.SCEN_NAME[L()][s.key]) + '</td><td class="n' + (s.netCash < 0 ? ' neg' : '') + '">' + esc(M(s.netCash)) + '</td><td class="n' + (s.operating < 0 ? ' neg' : '') + '">' + esc(M(s.operating)) + '</td>' +
      '<td class="n">' + esc(s.beDay === null ? T('sNa') : fmtN(up(s.beDay), up(s.beDay) < 10 && up(s.beDay) % 1 ? 1 : 0)) + '</td><td class="n">' + esc(R.startup.owner <= 0 ? T('sNa') : s.payback === null ? T('sPayNone') : T('sPayM', s.payback)) + '</td><td class="n' + (s.minCash < 0 ? ' neg' : '') + '">' + esc(M(s.minCash)) + '</td>' +
      '<td><span class="pill ' + VT[s.verdict] + '">' + esc(T('vs_' + s.verdict)) + '</span></td></tr>').join('') + '</tbody>';
}
const ALL = [['sales', 'rSales'], ['revenue', 'rRev'], ['variable', 'rVar'], ['gross', 'rGross'], ['fixed', 'rFixed'], ['operating', 'rOp', 'hl'], ['interest', 'rInt'], ['net', 'rNet'], ['principal', 'rPrin'], ['timing', 'rTiming'], ['cash', 'rCash', 'hl'], ['balance', 'rBal']];
const rows = () => ALL.filter(([k]) => k === 'timing' ? R.inputs.rentEvery > 1 : (k !== 'interest' && k !== 'principal') || R.loan.amount > 0); // a line that can only be nought is left out
function cellN(k, v) { return nf(v); }
function drawPnl() {
  const ms = R.months.slice((year - 1) * 12, year * 12), Y = R.years[year - 1];
  let h = '<thead><tr><th scope="col">' + esc(T('colLine')) + '</th>' + ms.map((m) => '<th class="n" scope="col">' + esc(T('mHead', m.m)) + '</th>').join('') + '<th class="n tot" scope="col">' + esc(T('colTotal', year)) + '</th></tr></thead><tbody>';
  rows().forEach(([k, lab, cls]) => {
    const total = k === 'balance' ? Y.endBalance : Y[k];
    h += '<tr class="' + (cls || '') + '" data-r="' + k + '"><td>' + esc(k === 'sales' ? T(lab, U()) : T(lab)) + '</td>' + ms.map((m) => '<td class="n' + (m[k] < -0.5 && k !== 'variable' ? ' neg' : '') + '">' + esc(cellN(k, m[k])) + '</td>').join('') + '<td class="n tot' + (total < -0.5 ? ' neg' : '') + '">' + esc(cellN(k, total)) + '</td></tr>';
  });
  $('#pnl').innerHTML = h + '</tbody>';
}
function drawEst() {
  const gaps = R.verdict === 'empty' ? [] : E.skipped(S); $$('[data-est]').forEach((el) => { const p = el.dataset.est, k = E.source(S, p), none = k === 'none' && gaps.indexOf(p) >= 0; el.hidden = !(k === 'example' || k === 'assumed' || none); el.classList.toggle('none', none); el.textContent = T(none ? 'noneLine' : k === 'assumed' ? 'asmLine' : 'estLine'); });
  const e = E.estimates(S); $('#estNote').hidden = e.est === 0 || S.activity === 'blank'; document.documentElement.classList.toggle('own', S.activity === 'blank');
  const sample = S.activity !== 'blank' && e.est > 0; $('#sampleBadge').hidden = !sample;
  const mine = Boolean(S.activity) && !E.numericPaths(S).every((p) => E.isEst(S, p)) || S.activity === 'blank'; $('.hero-own').hidden = mine; $('#btnExcel').classList.toggle('primary', mine); // the example leads to the owner's own figures, their own study to its file
}
let READ = null;
function drawOutputs() {
  const red = Object.keys(RED); $('#late').hidden = !red.length; $('#late').textContent = red.length ? T('late') : ''; document.documentElement.classList.toggle('wait', red.length > 0);
  ['#btnExcel', '#btnWord', '#btnPrint', '#btnSave', '#btnCopy'].forEach((q) => { $(q).disabled = red.length > 0; }); if (red.length) return; // the study waits for a clear figure
  R = E.compute(S); if (R.verdict === 'empty') ['#btnExcel', '#btnWord', '#btnPrint', '#btnCopy'].forEach((q) => { $(q).disabled = true; });
  READ = E.read(S, L(), R);
  DK.analyst($('#ai'), READ);
  drawVerdict(); drawOuts(); drawChart(); drawLimits(); drawCosts(); drawSens(); drawPnl(); drawEst();
}
function redrawAll() { drawInputs(); drawOutputs(); }

/* ---------- events ---------- */
let typing = 0;
function take(t) {
  const p = t.dataset.p, v = readBox(p, t.value), bad = v === null; if (bad) RED[p] = t.value; else { delete RED[p]; setPath(S, p, v); clearEst(p); }
  if (bad) t.setAttribute('aria-invalid', 'true'); else t.removeAttribute('aria-invalid');
  const e = $('[data-err="' + p + '"]'); if (e) { e.hidden = !bad; e.textContent = bad ? errText(p) : ''; } drawOutputs(); persist();
}
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.p) { clearTimeout(typing); take(t); if (RED[t.dataset.p] === undefined) t.value = shown(t.dataset.p); return; }
  if (t.id === 'rentEvery') S.rentEvery = +t.value; else if (t.id === 'rentFirst') S.rentFirst = t.checked ? 'startup' : 'month1'; else if (t.id === 'openMonth') S.openMonth = +t.value;
  else if (t.id === 'useSeason') { S.useSeason = t.checked; if (t.checked && !(S.season && S.season.length === 12)) S.season = Array(12).fill(100); dropRed('season.'); } else return;
  drawOpts(); drawOutputs(); persist(); const n = document.getElementById(t.id); if (n) n.focus();
});
const dropRed = (start) => Object.keys(RED).forEach((k) => { if (k.indexOf(start) === 0) delete RED[k]; });
$('#mixSeg').addEventListener('click', (e) => { const b = e.target.closest('[data-mix]'); if (!b) return; const many = b.dataset.mix === '1'; if (many === Boolean(S.useMix)) return; S.useMix = many;
  if (many && !(S.mix && S.mix.length)) { const I = E.compute(Object.assign(clone(S), { useMix: false })).inputs; S.mix = [{ name: T('newMix', 1), price: I.ticket || '', cost: I.unitCost ? DK.r2(I.unitCost) : '', perDay: I.perDay || '' }]; }
  dropRed(many ? 'unit.' : 'mix.'); drawInputs(); drawOutputs(); persist(); $('#mixSeg [data-mix="' + b.dataset.mix + '"]').focus(); });
$('#mixBox').addEventListener('click', (e) => {
  if (e.target.closest('#addMix')) { if (S.mix.length >= 12) return; S.mix.push({ name: T('newMix', S.mix.length + 1), price: '', cost: '', perDay: '' }); drawMix(); drawOutputs(); persist(); const n = $$('#mixBox [data-mn]'); n[n.length - 1].focus(); n[n.length - 1].select(); return; }
  const b = e.target.closest('[data-mrm]'); if (!b) return; S.mix.splice(+b.dataset.mrm, 1); dropRed('mix.'); drawMix(); drawOutputs(); persist(); $('#addMix').focus();
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.p) { clearTimeout(typing); typing = setTimeout(() => { if (t.isConnected && readBox(t.dataset.p, t.value) !== null) take(t); }, 300); return; } // the study follows a clear figure while it is typed; an unclear one waits until the box is left
  if (t.dataset.mn !== undefined) { const x = S.mix[+t.dataset.mn]; if (x) x.name = t.value; persist(); return; }
  if (t.dataset.il !== undefined) { const it = S.items[+t.dataset.il]; if (it) it.label = t.value; drawCosts(); persist(); return; }
  if (t.id === 'projName') { S.name = t.value; drawOutputs(); persist(); return; }
  if (t.id === 'city') { S.city = t.value; S.cityMine = true; drawOutputs(); persist(); return; }
  if (t.id === 'f-unitName') { const v = t.value.trim(); S.unitName = { ar: v, arPl: v, arAcc: v, en: v }; drawOutputs(); persist(); }
});
$('#acts').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  prev = clone(S);
  const city = b.dataset.act === 'blank' && !S.cityMine ? { ar: '', en: '' } : S.city, mineCity = S.cityMine;
  S = b.dataset.act === 'blank' ? E.blank(L()) : E.preset(b.dataset.act); S.city = city; if (mineCity) S.cityMine = true;
  if (b.dataset.act === 'blank') S.name = T('blankName');
  RED = {}; redrawAll(); persist();
  $('#undoRow').hidden = false;
  if (b.dataset.act !== 'blank') DK.toast(T('toastPreset', nm(S.name)));
  const nb = $('#acts [data-act="' + b.dataset.act + '"]'); if (nb) nb.focus();
});
$('#btnOwn').addEventListener('click', () => { if (!OPEN) return; $('#acts [data-act=blank]').click(); setTab('start', false); $('.a-inp').scrollIntoView({ behavior: 'smooth', block: 'start' }); $('#projName').focus({ preventScroll: true }); $('#projName').select(); });
$('#btnUndo').addEventListener('click', () => { if (!prev) return; S = prev; prev = null; RED = {}; $('#undoRow').hidden = true; redrawAll(); persist(); });
$('#addItem').addEventListener('click', () => { S.items.push({ label: '', amount: '', est: false }); drawItems(); drawOutputs(); persist(); const n = $$('#items [data-il]'); if (n.length) n[n.length - 1].focus(); });
$('#items').addEventListener('click', (e) => {
  const b = e.target.closest('[data-rm]'); if (!b) return;
  const i = +b.dataset.rm; S.items.splice(i, 1); dropRed('items.'); drawItems(); drawOutputs(); persist();
  const r = $$('#items [data-rm]'); if (r.length) r[Math.min(i, r.length - 1)].focus(); else $('#addItem').focus();
});
$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab, false); });
$('#tabs').addEventListener('keydown', (e) => {
  const ks = ['start', 'fixed', 'sales', 'fund'], i = ks.indexOf(tab), rtl = L() === 'ar';
  let j = null; if (e.key === 'ArrowRight') j = rtl ? i - 1 : i + 1; if (e.key === 'ArrowLeft') j = rtl ? i + 1 : i - 1; if (e.key === 'Home') j = 0; if (e.key === 'End') j = ks.length - 1;
  if (j === null) return; e.preventDefault(); setTab(ks[(j + ks.length) % ks.length], true);
});
const TABS = ['start', 'fixed', 'sales', 'fund'];
const show = (q) => $(q).scrollIntoView({ behavior: 'smooth', block: 'start' });
$('#btnNext').addEventListener('click', () => { const i = TABS.indexOf(tab); if (i < 3) { setTab(TABS[i + 1], false); show('#tabs'); const n = $('#p-' + tab + ' [data-p]'); if (n) n.focus({ preventScroll: true }); } else show('#verdict'); });
$('#needL').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (!b) return; const p = b.dataset.go; setTab(p === 'items' ? 'start' : { fixed: 'fixed', loan: 'fund', reserveMonths: 'start' }[p.split('.')[0]] || 'sales', false);
  const n = p === 'items' ? $('#items [data-p]') : p === 'season' ? $$('#oSeason [data-p]').find((x) => x.value === '') : p === 'mix' ? $$('#mixBox [data-p]').find((x) => x.value === '') || $('#addMix') : document.getElementById(fid(p)); if (n) { n.scrollIntoView({ behavior: 'smooth', block: 'center' }); n.focus({ preventScroll: true }); } });
$('#btnZero').addEventListener('click', () => { E.skipped(S).forEach((p) => setPath(S, p, 0)); drawInputs(); drawOutputs(); persist(); });
$('#years').addEventListener('click', (e) => { const b = e.target.closest('[data-y]'); if (!b) return; year = +b.dataset.y; $$('#years button').forEach((x) => x.setAttribute('aria-pressed', String(+x.dataset.y === year))); drawPnl(); });
$('#btnCopy').addEventListener('click', () => DK.copy(READ.summary + '\n\n' + READ.insights.map((i) => '• ' + i.title + '\n' + (i.body || '') + (i.action ? '\n→ ' + i.action : '')).join('\n\n')));
document.addEventListener('dk:lang', redrawAll);
document.addEventListener('dk:entitled', drawVersions);

/* ---------- the finished files ---------- */
function srcOf(p) { return T({ example: 'srcEst', assumed: 'srcAsm', none: 'srcNone', yours: 'srcYours' }[E.source(S, p)]); }
function assumptionRows() {
  const out = [];
  S.items.forEach((it, i) => { if (E.num(it.amount) || nm(it.label)) out.push([T('prStartT'), nm(it.label) || T('unnamed'), E.num(it.amount), srcOf('items.' + i + '.amount'), 'sar', 'items.' + i + '.amount']); });
  FIELDS.start.concat(FIELDS.fixed, FIELDS.sales, FIELDS.fund).forEach(([p, lab, u]) => {
    if (S.useMix && ['unit.ticket', 'unit.varPct', 'unit.perDay'].indexOf(p) >= 0) return; if (/^loan\./.test(p) && !(R.loan.amount > 0)) return; // no loan: nothing about it to trace
    const sec = FIELDS.start.some((f) => f[0] === p) ? T('prStartT') : FIELDS.fixed.some((f) => f[0] === p) ? T('prFixedT') : FIELDS.sales.some((f) => f[0] === p) ? T('prSalesT') : T('prFundT');
    out.push([sec, T(lab), E.num(getPath(S, p)), srcOf(p), u, p]);
  });
  return out;
}
const fileName = () => (nm(S.name) || T('blankName')).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 50) || T('blankName');
const TYPES = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
const give = (bytes, kind, word) => DK.downloadBlob((NOTE ? 'EXPERIMENTAL-' : '') + fileName() + ' - ' + word + '.' + kind, new Blob([bytes], { type: TYPES[kind] }));
const note = () => NOTE ? NOTE[L()] || NOTE.ar || '' : '';
$('#btnExcel').addEventListener('click', () => { if (OPEN) give(window.FeasBook.book({ S, lang: L(), note: note(), name: nm(S.name), city: nm(S.city), unit: U() }), 'xlsx', L() === 'en' ? 'figures' : 'الأرقام'); });
$('#btnWord').addEventListener('click', () => { if (OPEN) give(window.FeasStudy.word({ lang: L(), note: note(), foot: T('prFoot'), blocks: studyBlocks() }), 'docx', L() === 'en' ? 'study' : 'الدراسة'); });
function qty(v, u) {
  const en = L() === 'en';
  if (u === 'sar' || u === 'sarM') return M(v) + (u === 'sarM' ? (en ? ' a month' : ' شهرياً') : '');
  if (u === 'months') return en ? monthsEn(v) : monthsAr(v);
  if (u === 'years') return en ? fmtN(v) + (v === 1 ? ' year' : ' years') : (v === 1 ? 'سنة واحدة' : v === 2 ? 'سنتان' : fmtN(v) + (v >= 3 && v <= 10 && v % 1 === 0 ? ' سنوات' : ' سنة'));
  if (u === 'days') return en ? fmtN(v) + ' days' : fmtN(v) + (v >= 3 && v <= 10 ? ' أيام' : ' يوماً');
  if (u === 'pct') return fmtN(v) + '%';
  if (u === 'pctY') return fmtN(v) + (en ? '% a year' : '% سنوياً');
  if (u === 'perDay') return E.count(L(), v, S.unitName) + (en ? ' a day' : ' يومياً');
  return fmtN(v);
}
/** The study once, as blocks of words and figures: the Word file and the printed page are both made of these, so they can't differ. */
function studyBlocks() {
  const V = R.verdict, act = S.activity && S.activity !== 'blank' ? T('act_' + S.activity) : '', B = [], add = (t, more) => B.push(Object.assign({ t }, more)), I = R.inputs, mon = window.FeasBook.MONTHS[L()], now = new Date(), bdi = (x) => x;
  const when = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');
  add('sub', { v: T('prTitle') }); add('title', { v: nm(S.name) || T('blankName') }); add('small', { v: [act, nm(S.city), T('prDate') + ': ' + when].filter(Boolean).join(' · ') }); add('box', { v: T('prVerdict') + ': ' + T('v_' + V), tone: VT[V] === 'info' ? 'warn' : VT[V] });
  const ass = assumptionRows(), from = (k) => ass.filter((r) => E.source(S, r[5]) === k).length;
  add('small', { v: T('tally', from('yours'), from('example'), from('assumed'), from('none')) });
  add('p', { v: READ.summary }); add('h2', { v: T('prKey') });
  add('table', { tiles: true, head: [T('prItem'), T('prValue')], rows: [[T('kTotal'), M(R.startup.total)], [T('oOwner'), M(R.startup.owner)]].concat(R.loan.amount > 0 ? [[T('lAmount'), M(R.loan.amount)], [T('oPmt'), M(R.loan.payment)]] : [], [[T('kOp') + ' · ' + T('kOpSubNa'), M(R.full.operating)], [T('kBE'), R.be.cashPerDay === null ? T('kBENa') : E.count(L(), up(R.be.cashPerDay), S.unitName)], [T('uPerDay'), E.count(L(), I.perDay, S.unitName)], [T('kPay'), R.startup.owner <= 0 ? T('kPayNoOwn') : R.payback === null ? T('kPayNone') : T('kPayV', R.payback)], [T('kMin') + ' · ' + T('kMinSub', R.minCash.month), M(R.minCash.value)], [T('k3'), M(R.totals.cash)]]) });
  add('chart', { words: T('prChart'), xml: window.FeasOffice.chart({ title: T('prChart'), name: T('legLine'), cats: [0].concat(R.months.map((m) => m.m)), vals: [-R.startup.owner].concat(R.months.map((m) => m.position)), ar: L() === 'ar' }) });
  add('small', { v: T('chSub') });
  const spend = S.items.map((it) => [nm(it.label) || T('unnamed'), E.num(it.amount)]).concat([[T('reserveItem'), R.startup.reserve]]).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]); add('bars', { v: T('prWhere'), rows: spend.slice(0, 8).map((x) => [x[0], M(x[1]), x[1] / spend[0][1]]) });
  const cond = [R.inputs.contrib > 0, R.full.netCash > 0, R.payback !== null && R.payback <= 24, R.reasons.indexOf('thinSafety') < 0 && R.inputs.contrib > 0 && (R.be.safety === null || R.be.safety >= 0.2), R.covered];
  add('h1', { v: T('prReading'), page: true }); add('table', { head: [T('prCond'), T('cState')], widths: [3, 1], rows: cond.map((ok, i) => [T('cd' + (i + 1)), { v: T(ok ? 'cYes' : 'cNo'), tone: ok ? 'good' : 'bad' }]) });
  READ.insights.forEach((i) => add('li', { lead: i.title + '.', v: [i.body, i.action].filter(Boolean).join(' ') }));
  if (LIM) { add('h2', { v: T('limT') }); add('p', { v: T(LIM.viable ? 'limYes' : 'limNo') }); add('table', { head: [T('prItem'), T('prValue'), ''], widths: [3, 2, 4], words: [2], rows: limitRows().map((x) => [x.name, x.value, x.note]) }); }
  add('h1', { v: T('prAssume'), page: true });
  [T('prStartT'), T('prFixedT'), T('prSalesT'), T('prFundT')].forEach((sec) => { const list = ass.filter((r) => r[0] === sec); if (sec === T('prFundT') && !(R.loan.amount > 0)) return; add('h2', { v: sec });
    if (sec === T('prSalesT') && S.useMix) add('table', { head: [T('mName'), T('mPrice'), T('mCost'), T('mDay')], rows: S.mix.map((x) => [nm(x.name) || T('unnamed'), M(E.num(x.price)), M(E.num(x.cost)), fmtN(E.num(x.perDay))]) });
    add('table', { head: [T('prItem'), T('prValue'), T('prSrc')], widths: [4, 3, 2], rows: list.map((r) => [r[1], qty(r[2], r[4]), r[3]]).concat(sec === T('prFixedT') && I.rentEvery > 1 ? [[T('rentEvery'), T('re' + I.rentEvery), I.rentFirst === 'startup' ? T('rentFirst') : '']] : [], sec === T('prSalesT') ? [[T('openMonth'), mon[I.openMonth - 1], srcOf('openMonth')]] : []) });
    if (sec === T('prSalesT') && I.season && I.season.some((x) => Math.round(x * 100) !== 100)) add('p', { lead: T('prSeason') + ':', v: mon.map((m, i) => [m, Math.round(I.season[i] * 100)]).filter((x) => x[1] !== 100).map((x) => x[0] + ' ' + fmtN(x[1], 0) + '%').join(L() === 'en' ? ', ' : '، ') }); });
  add('h1', { v: T('prProj'), page: true }); add('h2', { v: T('prAnnual') });
  const line = rows(), strong = line.map((r, i) => r[2] ? i : -1).filter((i) => i >= 0), name = ([k, lab]) => k === 'sales' ? T(lab, U()) : T(lab);
  add('table', { head: [T('prItem'), T('prYear', 1), T('prYear', 2), T('prYear', 3), T('prTotal3')], strong, rows: line.map((r) => [name(r)].concat(R.years.map((y) => nf(r[0] === 'balance' ? y.endBalance : y[r[0]])), [nf(r[0] === 'balance' ? R.totals.endBalance : R.totals[r[0]])])) });
  add('h2', { v: T('prMonthly') }); add('table', { head: [T('prMonth')].concat(R.months.slice(0, 12).map((m) => String(m.m))), small: true, strong, widths: [2.6].concat(Array(12).fill(1)), rows: line.map((r) => [name(r)].concat(R.months.slice(0, 12).map((m) => nf(m[r[0]])))) }); add('small', { v: T('prCashNote') });
  add('h2', { v: T('prSens') }); add('p', { v: T('sensSub') }); add('table', { head: [T('sCol'), T('sNet'), T('sBE'), T('sPay'), T('sMin'), T('sV')], widths: [3.4, 2, 1.5, 1.6, 2, 1.5], rows: SENS.map((x) => [E.SCEN_NAME[L()][x.key], M(x.netCash), x.beDay === null ? T('sNa') : String(up(x.beDay)), R.startup.owner <= 0 ? T('sNa') : x.payback === null ? T('sPayNone') : T('sPayM', x.payback), M(x.minCash), { v: T('vs_' + x.verdict), tone: VT[x.verdict] === 'info' ? 'warn' : VT[x.verdict] }]) });
  add('h1', { v: T('prRisks') }); T('risks').forEach((x) => { const k = x.indexOf(':'); add('li', { lead: x.slice(0, k + 1), v: x.slice(k + 1).trim() }); });
  const est = ass.filter((r) => E.source(S, r[5]) !== 'yours'); if (est.length) { add('h1', { v: T('prLeft') }); add('p', { v: T('prLeftText') }); add('table', { head: [T('prItem'), T('prValue'), T('prSrc')], widths: [4, 3, 3], rows: est.map((r) => [r[1], qty(r[2], r[4]), r[3]]) }); }
  add('h2', { v: T('prDisc') }); add('small', { v: T('prDiscText') }); add('small', { v: T('prBy') });
  return B;
}
/** The cumulative line for the printed page: drawn at a fixed size, so a phone prints the same chart as a computer. */
function printChart() {
  const vals = [-R.startup.owner].concat(R.months.map((m) => m.position)), W = 700, H = 220, l = 62, r = 12, t = 12, b = 26, rtl = L() === 'ar';
  const span = Math.max(1, Math.max(0, ...vals) - Math.min(0, ...vals)), raw = span / 4, p10 = Math.pow(10, Math.floor(Math.log10(raw))), step = [1, 2, 2.5, 5, 10].map((k) => k * p10).find((k) => k >= raw), lo = Math.floor(Math.min(0, ...vals) / step) * step, hi = Math.max(lo + step, Math.ceil(Math.max(0, ...vals) / step) * step);
  const X = (i) => { const x = l + i * (W - l - r) / (vals.length - 1); return rtl ? W - x : x; }, Y = (v) => t + (hi - v) * (H - t - b) / (hi - lo); let g = '';
  for (let v = lo; v <= hi + step / 2; v += step) g += '<line x1="' + (rtl ? r : l) + '" x2="' + (rtl ? W - l : W - r) + '" y1="' + Y(v).toFixed(1) + '" y2="' + Y(v).toFixed(1) + '" stroke="' + (Math.abs(v) < step / 2 ? '#0B1A2E' : '#D9E1EB') + '" stroke-width="1"/><text x="' + (rtl ? W - l + 8 : l - 8) + '" y="' + (Y(v) + 4).toFixed(1) + '" text-anchor="' + (rtl ? 'start' : 'end') + '">' + (v < -step / 2 ? '−' : '') + fmtN(Math.abs(Math.round(v))) + '</text>';
  for (let i = 0; i <= 36; i += 6) g += '<text x="' + X(i).toFixed(1) + '" y="' + (H - 7) + '" text-anchor="middle">' + i + '</text>';
  const d = vals.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(''), low = vals.indexOf(Math.min(...vals)), dot = (i, c) => '<circle cx="' + X(i).toFixed(1) + '" cy="' + Y(vals[i]).toFixed(1) + '" r="4.5" fill="' + c + '"/>';
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" direction="ltr" role="img" aria-label="' + esc(T('chAria')) + '">' + g + '<path d="' + d + '" fill="none" stroke="#0E9F92" stroke-width="2.5" stroke-linejoin="round"/>' + dot(low, '#C2274B') + (R.payback !== null && R.payback <= 36 ? dot(R.payback, '#0E9F92') : '') + '</svg>';
}
function buildPrint() {
  // two Latin words with an Arabic comma between them («POS، iPad») would print the second first: each keeps its own place in a <bdi>
  const line = (x) => L() === 'ar' && /[0-9A-Za-z%)][ ]*[،؛•|·][ ]*[(0-9A-Za-z]/.test(x) ? String(x).split(/([ ]*[،؛•|·][ ]*)/).map((z, i) => i % 2 ? esc(z) : '<bdi dir="rtl">' + esc(z) + '</bdi>').join('') : esc(x);
  const cellOf = (c) => line(c && c.v !== undefined ? c.v : c), neg = (c) => /^[\u2066]?−/.test(String(c && c.v !== undefined ? c.v : c)), tag = { title: 'h1', sub: 'p', h1: 'h2', h2: 'h3', p: 'p', small: 'p' }; let list = false, h = '<div class="cov">', cov = true;
  studyBlocks().forEach((b) => {
    if (cov && ['sub', 'title', 'small', 'box'].indexOf(b.t) < 0) { h += '</div>'; cov = false; }
    if (list && b.t !== 'li') { h += '</ul>'; list = false; }
    if (b.t === 'li') { h += (list ? '' : '<ul>') + '<li><b>' + line(b.lead) + '</b> ' + line(b.v) + '</li>'; list = true; }
    else if (b.tiles) h += '<div class="tiles">' + b.rows.map((r) => '<div><span>' + line(r[0]) + '</span><b class="' + (neg(r[1]) ? 'neg' : '') + '">' + line(r[1]) + '</b></div>').join('') + '</div>';
    else if (b.t === 'bars') h += '<h3>' + line(b.v) + '</h3><div class="pb">' + b.rows.map((r) => '<div><span>' + line(r[0]) + '</span><i><u style="width:' + Math.max(1, r[2] * 100).toFixed(1) + '%"></u></i><b>' + line(r[1]) + '</b></div>').join('') + '</div>';
    else if (b.t === 'table') h += '<table class="' + (b.small ? 'wide' : '') + '"><thead><tr>' + b.head.map((x, i) => '<th' + (i && !(b.words && b.words.indexOf(i) >= 0) ? ' class="n"' : '') + '>' + esc(x) + '</th>').join('') + '</tr></thead><tbody>' + b.rows.map((r, k) => '<tr' + (b.strong && b.strong.indexOf(k) >= 0 ? ' class="st"' : '') + '>' + r.map((c, i) => '<td class="' + (i && !(b.words && b.words.indexOf(i) >= 0) ? 'n' : '') + (c && c.tone ? ' t-' + c.tone : i && neg(c) ? ' neg' : '') + '">' + cellOf(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table>';
    else if (b.t === 'box') h += '<p class="bx t-' + b.tone + '">' + line(b.v) + '</p>';
    else if (b.t === 'chart') h += '<h3>' + esc(b.words) + '</h3><div class="ch">' + printChart() + '</div>';
    else h += '<' + tag[b.t] + (b.t === 'small' ? ' class="note"' : '') + (b.page ? ' style="break-before:page"' : '') + '>' + (b.lead ? '<b>' + line(b.lead) + '</b> ' : '') + line(b.v) + '</' + tag[b.t] + '>';
  });
  $('#printArea').innerHTML = h + (list ? '</ul>' : '');
}
$('#btnPrint').addEventListener('click', () => { if (!OPEN) return; buildPrint(); window.print(); });
function drawVersions() {
  const list = OPEN ? DK.load('versions', []) : [];
  $('#vers').hidden = !list.length;
  $('#verSel').innerHTML = list.map((v, i) => '<option value="' + i + '">' + esc(v.name) + '</option>').join('');
}
$('#btnSave').addEventListener('click', () => {
  if (!OPEN) return;
  const list = DK.load('versions', []), d = new Date();
  list.push({ name: (nm(S.name) || T('blankName')) + ' — ' + d.toISOString().slice(0, 10) + ' ' + d.toTimeString().slice(0, 5), at: d.toISOString(), S: clone(S) });
  DK.save('versions', list); drawVersions(); $('#verSel').value = String(list.length - 1); DK.toast(T('toastSaved'));
});
$('#btnRestore').addEventListener('click', () => { if (!OPEN) return; const v = DK.load('versions', [])[+$('#verSel').value]; if (!v) return; S = clone(v.S); RED = {}; redrawAll(); persist(); DK.toast(T('toastRestored')); });
$('#btnDelVer').addEventListener('click', () => { if (!OPEN) return; const list = DK.load('versions', []); list.splice(+$('#verSel').value, 1); DK.save('versions', list); drawVersions(); DK.toast(T('toastDeleted')); });

if (OPEN) $$('.tools .lock, .hero-own .lock').forEach((b) => b.classList.remove('lock'));
if (!TRYOUT.closed) document.documentElement.setAttribute('data-free', ''); // nothing is held back in the free try, so no «full version» button
redrawAll(); drawVersions();
}
