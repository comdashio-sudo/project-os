{
const E = window.FeasEngine;
const P = { slug: 'feasibility-builder', name: { ar: 'دراسة جدوى لمشروعك', en: 'Feasibility study for your business' }, tagline: { ar: 'رأس المال · التعادل · الاسترداد · التدفق النقدي', en: 'Capital · break-even · payback · cash flow' }, status: 'trial',
  full: { ar: ['تصدير الدراسة إلى Excel: الافتراضات، والتدفق النقدي 36 شهراً، والحساسية، والملخص', 'دراسة مرتبة للطباعة أو الحفظ PDF: غلاف، وملخص تنفيذي، وافتراضات، وتوقعات، ومخاطر، وإخلاء مسؤولية', 'حفظ نسخ مسمّاة من دراستك والرجوع لأي نسخة'],
    en: ['Excel export: assumptions, 36-month cash flow, sensitivity and summary', 'A clean printable study (or PDF): cover, executive summary, assumptions, projections, risks and disclaimer', 'Save named versions of your study and go back to any of them'] } };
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
    eyebrow: 'دراسة جدوى لمشروعك', h1: 'دراسة جدوى مبنية على <em>أرقامك أنت ومدينتك</em>، جاهزة في دقائق',
    lead: 'اختر نشاطك واكتب أرقامك، فتعرف فوراً كم تحتاج لتبدأ، وكم عملية بيع يومياً لتتعادل، ومتى تسترد رأس مالك، وكيف يتحرك رصيدك النقدي 36 شهراً، وماذا لو قلّت المبيعات.',
    c1: 'مبنية على أرقامك لا قالب عام', c2: 'تدفق نقدي 36 شهراً', c3: 'ماذا لو قلّت المبيعات؟', c4: '5 أنشطة جاهزة للتعديل',
    projName: 'اسم المشروع', city: 'المدينة', actLabel: 'ابدأ من نشاط قريب من مشروعك، ثم غيّر أي رقم',
    act_carwash: 'مغسلة سيارات', act_coffee: 'مقهى', act_abaya: 'مشغل عبايات وخياطة', act_sweets: 'مطبخ حلويات منزلي', act_office: 'مكتب خدمات', act_blank: 'ابدأ من الصفر',
    undo: 'تراجع', copy: 'انسخ القراءة', excel: 'صدّر Excel', print: 'اطبع الدراسة', save: 'احفظ نسخة', versions: 'النسخ المحفوظة', restore: 'استرجع النسخة', delVer: 'احذف النسخة',
    estNoteB: 'تقديري', estNote: 'كل رقم معلّم «تقديري — استبدله بعرض سعر حقيقي» وضعناه مثالاً تقريبياً للتوضيح، وليس بيانات سوق. اكتب مكانه رقمك من عرض سعر أو عقد، وتختفي العلامة.',
    estLine: 'تقديري — استبدله بعرض سعر حقيقي',
    vTitle: 'الحكم على دراستك', v_viable: 'مجدٍ بهذه الأرقام', v_tight: 'ممكن لكن هامشه ضيّق', v_no: 'غير مجدٍ بهذه الأرقام', v_empty: 'بانتظار أرقامك', vs_viable: 'مجدٍ', vs_tight: 'ضيّق', vs_no: 'غير مجدٍ', vs_empty: '—',
    r_noMargin: 'السعر لا يغطي التكلفة المتغيرة', r_noCover: 'المبيعات لا تغطي المصاريف والقسط', r_noPayback: 'لا استرداد خلال 36 شهراً', r_slowPayback: 'الاسترداد بعد الشهر 24', r_thinSafety: 'هامش الأمان أقل من 20%', r_reserve: 'الاحتياطي لا يكفي أصعب شهر', r_none: 'كل الشروط متحققة', r_empty: 'اكتب أرقام مشروعك في الخانات',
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
    salesSub: 'كم تبيع، وبكم، وكم يكلّفك كل بيع.', uName: 'ماذا تسمّي عملية البيع الواحدة؟', uNameHint: 'مثل: سيارة، طلب، قطعة، معاملة', uTicket: 'متوسط سعر البيع', uTicketHint: 'بدون ضريبة القيمة المضافة إن كنت مسجلاً فيها', uVar: 'التكلفة المتغيرة من السعر', uVarHint: 'مواد وتغليف ورسوم دفع تُصرف مع كل عملية بيع',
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
    gExcel: 'تصدير الدراسة إلى Excel', gPrint: 'طباعة الدراسة أو حفظها PDF', gSave: 'حفظ نسخ مسمّاة والرجوع إليها',
    prTitle: 'دراسة جدوى مبدئية', prBy: 'أعدّها صاحب المشروع بأداة «دراسة جدوى لمشروعك» من DASHIO', prDate: 'تاريخ الإعداد', prCity: 'المدينة', prExec: 'الملخص التنفيذي', prKey: 'الأرقام الرئيسية', prReading: 'قراءة DASHIO وتوصياتها',
    prAssume: 'الافتراضات', prStartT: 'تكاليف البدء', prFixedT: 'المصاريف الثابتة الشهرية', prSalesT: 'المبيعات', prFundT: 'التمويل', prSrc: 'المصدر', srcEst: 'تقديري', srcYours: 'رقم صاحب المشروع', prValue: 'القيمة',
    prProj: 'التوقعات', prAnnual: 'التوقعات السنوية', prMonthly: 'السنة الأولى شهراً بشهر', prSens: 'تحليل الحساسية', prRisks: 'المخاطر وكيف تتعامل معها',
    risks: ['انخفاض الطلب عن الخطة: ابدأ بفريق ومخزون أصغر، وراقب المبيعات أسبوعياً في الأشهر الثلاثة الأولى.', 'منافسة على السعر: ميّز خدمتك بالجودة والسرعة والباقات بدل الخصم المفتوح.', 'ارتفاع التكاليف: ثبّت الإيجار والرواتب والموردين بعقود مكتوبة قبل الافتتاح.', 'تأخر الرخص أو التجهيز: احسب شهراً إضافياً من الإيجار قبل الافتتاح.', 'الاعتماد على شخص واحد: وثّق طريقة العمل ودرّب بديلاً.'],
    prDisc: 'إخلاء مسؤولية', prDiscText: 'هذه دراسة مبدئية أعدّها صاحب المشروع بنفسه، وكل أرقامها تقديرات من عنده أو أرقام مثال من الأداة معلّمة «تقديري». الحساب آلي بقواعد ثابتة، وليس استشارة مالية أو قانونية، ولا يعني موافقة أي بنك أو جهة تمويل. لا تشمل الزكاة والضريبة والإهلاك والتضخم. تحقّق من كل رقم بعرض سعر أو عقد قبل أي قرار.',
    prVerdict: 'الحكم', prUnit: 'وحدة البيع', prYear: (y) => 'السنة ' + y, prTotal3: 'مجموع 3 سنوات', prItem: 'البند', prMonth: 'الشهر',
    xAssume: 'الافتراضات', xCash: 'التدفق النقدي 36 شهراً', xSens: 'الحساسية', xSum: 'الملخص', xSection: 'القسم', xItem: 'البند', xValue: 'القيمة', xUnit: 'الوحدة', xSource: 'المصدر', xMonth: 'الشهر', xPosition: 'المركز التراكمي للمالك', xInsight: 'الملاحظة', xAction: 'ماذا تفعل',
    blankName: 'مشروعي'
  },
  en: {
    eyebrow: 'Feasibility study for your business', h1: 'A feasibility study built on <em>your own numbers and city</em>, ready in minutes',
    lead: 'Pick your activity and type your numbers. You see straight away how much you need to start, how many sales a day you need to break even, when you get your money back, how your cash moves over 36 months, and what happens if sales drop.',
    c1: 'Built on your numbers, not a template', c2: '36-month cash flow', c3: 'What if sales drop?', c4: '5 editable example activities',
    projName: 'Business name', city: 'City', actLabel: 'Start from an activity close to yours, then change any number',
    act_carwash: 'Car wash', act_coffee: 'Coffee shop', act_abaya: 'Abaya & tailoring workshop', act_sweets: 'Home sweets kitchen', act_office: 'Services office', act_blank: 'Start from scratch',
    undo: 'Undo', copy: 'Copy the reading', excel: 'Export Excel', print: 'Print the study', save: 'Save a version', versions: 'Saved versions', restore: 'Restore version', delVer: 'Delete version',
    estNoteB: 'Estimate', estNote: 'Every number marked "Estimate — replace with a real quote" is our rough illustration, not market data. Type your own figure from a quote or contract and the mark goes away.',
    estLine: 'Estimate — replace with a real quote',
    vTitle: 'Verdict on your study', v_viable: 'Viable on these numbers', v_tight: 'Possible, but tight', v_no: 'Not viable on these numbers', v_empty: 'Waiting for your numbers', vs_viable: 'Viable', vs_tight: 'Tight', vs_no: 'Not viable', vs_empty: '—',
    r_noMargin: 'Price does not cover variable cost', r_noCover: 'Sales do not cover costs and loan payment', r_noPayback: 'No payback within 36 months', r_slowPayback: 'Payback after month 24', r_thinSafety: 'Safety margin under 20%', r_reserve: 'Reserve does not cover the hardest month', r_none: 'All conditions met', r_empty: 'Type your business\u2019s numbers in the fields',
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
    salesSub: 'How much you sell, at what price, and what each sale costs you.', uName: 'What is one sale called?', uNameHint: 'e.g. car, order, piece, transaction', uTicket: 'Average sale price', uTicketHint: 'Excluding VAT if you are VAT-registered', uVar: 'Variable cost as % of price', uVarHint: 'Materials, packaging and payment fees spent with every sale',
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
    gExcel: 'Excel export of the study', gPrint: 'Printing the study or saving it as PDF', gSave: 'Saving named versions and going back to them',
    prTitle: 'Preliminary feasibility study', prBy: 'Prepared by the business owner with DASHIO\u2019s "Feasibility study for your business"', prDate: 'Prepared on', prCity: 'City', prExec: 'Executive summary', prKey: 'Key figures', prReading: 'DASHIO reading and recommendations',
    prAssume: 'Assumptions', prStartT: 'Startup costs', prFixedT: 'Monthly fixed costs', prSalesT: 'Sales', prFundT: 'Funding', prSrc: 'Source', srcEst: 'Estimate', srcYours: 'Owner\u2019s figure', prValue: 'Value',
    prProj: 'Projections', prAnnual: 'Annual projections', prMonthly: 'Year 1 month by month', prSens: 'Sensitivity analysis', prRisks: 'Risks and how to handle them',
    risks: ['Demand below plan: start with a smaller team and stock, and track sales weekly in the first three months.', 'Price competition: compete on quality, speed and bundles rather than open discounts.', 'Rising costs: lock rent, salaries and suppliers in written contracts before opening.', 'Licence or fit-out delays: budget one extra month of rent before opening.', 'Depending on one person: document how the work is done and train a backup.'],
    prDisc: 'Disclaimer', prDiscText: 'This is a preliminary study prepared by the business owner. All figures are the owner\u2019s estimates or the tool\u2019s example figures marked "Estimate". The calculation is automatic and rule-based; it is not financial or legal advice and does not imply approval by any bank or funder. Zakat, tax, depreciation and inflation are not included. Check every figure against a quote or contract before any decision.',
    prVerdict: 'Verdict', prUnit: 'Unit of sale', prYear: (y) => 'Year ' + y, prTotal3: '3-year total', prItem: 'Item', prMonth: 'Month',
    xAssume: 'Assumptions', xCash: 'Cash flow 36 months', xSens: 'Sensitivity', xSum: 'Summary', xSection: 'Section', xItem: 'Item', xValue: 'Value', xUnit: 'Unit', xSource: 'Source', xMonth: 'Month', xPosition: 'Owner cumulative position', xInsight: 'Insight', xAction: 'What to do',
    blankName: 'My business'
  }
};
DK.init(P, D);
const $ = DK.$, $$ = DK.$$, T = DK.t, esc = DK.esc, clone = (o) => JSON.parse(JSON.stringify(o));
const L = () => DK.lang, M = (n, d) => E.money(DK.lang, n, d), nm = (x) => E.name(x, DK.lang);
const U = () => { const u = S.unitName || {}; return (DK.lang === 'en' ? u.en || u.ar : u.ar || u.en) || (DK.lang === 'en' ? 'sales' : 'عملية بيع'); };

/* ---------- state ---------- */
let S = E.sample(), prev = null, tab = 'start', year = 1, R = null;
const draft = DK.load('draft', null);
if (draft && draft.v === 1 && draft.S && draft.S.unit) S = draft.S;
let saveTimer; function persist() { clearTimeout(saveTimer); saveTimer = setTimeout(() => DK.save('draft', { v: 1, S }), 400); }
function getPath(o, p) { return p.split('.').reduce((a, k) => (a === undefined || a === null ? undefined : a[k]), o); }
function setPath(o, p, v) { const ks = p.split('.'); let a = o; for (let i = 0; i < ks.length - 1; i++) { if (a[ks[i]] === undefined || a[ks[i]] === null) a[ks[i]] = {}; a = a[ks[i]]; } a[ks[ks.length - 1]] = v; }
function clearEst(p) { const m = /^items\.(\d+)\.amount$/.exec(p); if (m) { if (S.items[+m[1]]) S.items[+m[1]].est = false; } else if (S.est) delete S.est[p]; }

/* ---------- inputs ---------- */
const FIELDS = {
  start: [['reserveMonths', 'reserveM', 'months', 'reserveHint']],
  fixed: [['fixed.rent', 'fRent', 'sarM', 'fRentHint'], ['fixed.salaries', 'fSal', 'sarM'], ['fixed.gosi', 'fGosi', 'pct', 'fGosiHint'], ['fixed.utilities', 'fUtil', 'sarM'], ['fixed.subscriptions', 'fSubs', 'sarM'], ['fixed.maintenance', 'fMaint', 'sarM'], ['fixed.other', 'fOther', 'sarM']],
  sales: [['unit.ticket', 'uTicket', 'sar', 'uTicketHint'], ['unit.varPct', 'uVar', 'pct', 'uVarHint'], ['unit.perDay', 'uPerDay', 'perDay'], ['unit.days', 'uDays', 'days'], ['rampMonths', 'uRamp', 'months', 'uRampHint'], ['growth', 'uGrowth', 'pctY', 'uGrowthHint']],
  fund: [['loan.amount', 'lAmount', 'sar', 'lHint'], ['loan.rate', 'lRate', 'pctY', 'lRateHint'], ['loan.years', 'lYears', 'years']]
};
const fid = (p) => 'f-' + p.replace(/\./g, '-');
function unitTxt(u) { return u === 'perDay' ? T('perDay', U()) : T(u); }
function field(f) {
  const [p, lab, u, hint] = f, v = getPath(S, p), id = fid(p);
  return '<label class="fld" for="' + id + '"><span class="lt">' + esc(T(lab)) + '</span><div class="field"><input id="' + id + '" inputmode="decimal" autocomplete="off" data-p="' + p + '" value="' + esc(v === undefined || v === null ? '' : v) + '"' + (hint ? ' aria-describedby="' + id + '-h"' : '') + '><span data-u="' + u + '">' + esc(unitTxt(u)) + '</span></div>' +
    '<small class="estl" data-est="' + p + '"' + (E.isEst(S, p) ? '' : ' hidden') + '>' + esc(T('estLine')) + '</small>' + (hint ? '<small class="hint" id="' + id + '-h">' + esc(T(hint)) + '</small>' : '') + '</label>';
}
const BIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M9 3h6l1 2h4v2H4V5h4l1-2zm-3 6h12l-1 12H7L6 9zm4 2v8h2v-8h-2zm4 0v8h2v-8h-2z"/></svg>';
function drawItems() {
  $('#items').innerHTML = (S.items || []).map((it, i) => {
    const p = 'items.' + i + '.amount', id = fid(p);
    return '<div class="it" data-row="' + i + '"><input class="plain nm" data-il="' + i + '" value="' + esc(nm(it.label)) + '" placeholder="' + esc(T('phItem')) + '" aria-label="' + esc(T('itemName')) + '" autocomplete="off">' +
      '<div class="field"><input id="' + id + '" inputmode="decimal" autocomplete="off" data-p="' + p + '" value="' + esc(it.amount === undefined || it.amount === null ? '' : it.amount) + '" aria-label="' + esc(T('itemAmount') + ': ' + (nm(it.label) || T('unnamed'))) + '"><span>' + esc(T('sar')) + '</span></div>' +
      '<button type="button" class="rm ghost" data-rm="' + i + '" aria-label="' + esc(T('delItem') + ': ' + (nm(it.label) || T('unnamed'))) + '">' + BIN + '</button>' +
      '<small class="estl" data-est="' + p + '"' + (it.est ? '' : ' hidden') + '>' + esc(T('estLine')) + '</small></div>';
  }).join('');
}
function drawInputs() {
  $('#projName').value = nm(S.name); $('#city').value = nm(S.city);
  $('#cities').innerHTML = CITIES.map((c) => '<option value="' + esc(c[L() === 'en' ? 1 : 0]) + '"></option>').join('');
  $('#acts').innerHTML = E.ACTIVITIES.concat(['blank']).map((k) => '<button type="button" data-act="' + k + '" class="' + (k === 'blank' ? 'blank' : '') + '" aria-pressed="' + (S.activity === k) + '">' + esc(T('act_' + k)) + '</button>').join('');
  drawItems();
  $('#fStart').innerHTML = FIELDS.start.map(field).join('');
  $('#fFixed').innerHTML = FIELDS.fixed.map(field).join('');
  $('#fSales').innerHTML = '<label class="fld" for="f-unitName"><span class="lt">' + esc(T('uName')) + '</span><div class="field"><input id="f-unitName" autocomplete="off" value="' + esc(U()) + '" aria-describedby="f-unitName-h"></div><small class="hint" id="f-unitName-h">' + esc(T('uNameHint')) + '</small></label>' + FIELDS.sales.map(field).join('');
  $('#fFund').innerHTML = FIELDS.fund.map(field).join('');
  $$('#years button').forEach((b) => { b.textContent = T('yearB', +b.dataset.y); b.setAttribute('aria-pressed', String(+b.dataset.y === year)); });
  setTab(tab, false);
}
function setTab(k, focus) {
  tab = k;
  $$('#tabs [role=tab]').forEach((b) => { const on = b.dataset.tab === k; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
  ['start', 'fixed', 'sales', 'fund'].forEach((x) => { $('#p-' + x).hidden = x !== k; });
}

/* ---------- outputs ---------- */
const VT = { viable: 'good', tight: 'warn', no: 'bad', empty: 'info' };
const up = (v) => E.ceilCount(v);
function kpi(label, value, sub, tone) { return '<div class="kpi ' + (tone || '') + '"><span>' + esc(label) + '</span><b>' + esc(value) + '</b>' + (sub ? '<i>' + esc(sub) + '</i>' : '') + '</div>'; }
function drawVerdict() {
  const v = R.verdict, el = $('#verdict');
  el.classList.remove('good', 'warn', 'bad', 'info'); el.classList.add(VT[v]);
  $('#vText').textContent = T('v_' + v);
  $('#vWho').textContent = [nm(S.name), nm(S.city)].filter(Boolean).join(DK.lang === 'ar' ? '، ' : ', ');
  $('#why').innerHTML = (R.reasons.length ? R.reasons : ['none']).map((r) => '<li class="pill ' + (r === 'none' ? 'good' : VT[v]) + '">' + esc(T('r_' + r)) + '</li>').join('');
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
  $('#oSales').innerHTML = '<div><span>' + esc(T('oPerMonth')) + '</span><b>' + esc(E.count(L(), I.perMonth, S.unitName)) + '</b></div><div><span>' + esc(T('oContrib')) + '</span><b>' + esc(M(I.contrib)) + '</b></div><div class="tot"><span>' + esc(T('oRev')) + '</span><b>' + esc(M(R.full.revenue)) + '</b></div>';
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
let SENS = [];
function drawSens() {
  SENS = E.sensitivity(S);
  $('#sens').innerHTML = '<thead><tr><th>' + esc(T('sCol')) + '</th><th class="n">' + esc(T('sNet')) + '</th><th class="n">' + esc(T('sOp')) + '</th><th class="n">' + esc(T('sBE')) + '</th><th class="n">' + esc(T('sPay')) + '</th><th class="n">' + esc(T('sMin')) + '</th><th>' + esc(T('sV')) + '</th></tr></thead><tbody>' +
    SENS.map((s) => '<tr class="' + (s.key === 'base' ? 'base' : '') + '" data-s="' + s.key + '"><td>' + esc(E.SCEN_NAME[L()][s.key]) + '</td><td class="n' + (s.netCash < 0 ? ' neg' : '') + '">' + esc(M(s.netCash)) + '</td><td class="n' + (s.operating < 0 ? ' neg' : '') + '">' + esc(M(s.operating)) + '</td>' +
      '<td class="n">' + esc(s.beDay === null ? T('sNa') : fmtN(up(s.beDay), up(s.beDay) < 10 && up(s.beDay) % 1 ? 1 : 0)) + '</td><td class="n">' + esc(R.startup.owner <= 0 ? T('sNa') : s.payback === null ? T('sPayNone') : T('sPayM', s.payback)) + '</td><td class="n' + (s.minCash < 0 ? ' neg' : '') + '">' + esc(M(s.minCash)) + '</td>' +
      '<td><span class="pill ' + VT[s.verdict] + '">' + esc(T('vs_' + s.verdict)) + '</span></td></tr>').join('') + '</tbody>';
}
const ROWS = [['sales', 'rSales'], ['revenue', 'rRev'], ['variable', 'rVar'], ['gross', 'rGross'], ['fixed', 'rFixed'], ['operating', 'rOp', 'hl'], ['interest', 'rInt'], ['net', 'rNet'], ['principal', 'rPrin'], ['cash', 'rCash', 'hl'], ['balance', 'rBal']];
function cellN(k, v) { return nf(v); }
function drawPnl() {
  const ms = R.months.slice((year - 1) * 12, year * 12), Y = R.years[year - 1];
  let h = '<thead><tr><th scope="col">' + esc(T('colLine')) + '</th>' + ms.map((m) => '<th class="n" scope="col">' + esc(T('mHead', m.m)) + '</th>').join('') + '<th class="n tot" scope="col">' + esc(T('colTotal', year)) + '</th></tr></thead><tbody>';
  ROWS.forEach(([k, lab, cls]) => {
    const total = k === 'balance' ? Y.endBalance : Y[k];
    h += '<tr class="' + (cls || '') + '" data-r="' + k + '"><td>' + esc(k === 'sales' ? T(lab, U()) : T(lab)) + '</td>' + ms.map((m) => '<td class="n' + (m[k] < -0.5 && k !== 'variable' ? ' neg' : '') + '">' + esc(cellN(k, m[k])) + '</td>').join('') + '<td class="n tot' + (total < -0.5 ? ' neg' : '') + '">' + esc(cellN(k, total)) + '</td></tr>';
  });
  $('#pnl').innerHTML = h + '</tbody>';
}
function drawEst() {
  $$('[data-est]').forEach((el) => { el.hidden = !E.isEst(S, el.dataset.est); });
  const e = E.estimates(S); $('#estNote').hidden = e.est === 0;
  const sample = S.activity !== 'blank' && e.est > 0; $('#sampleBadge').hidden = !sample;
}
let READ = null;
function drawOutputs() {
  R = E.compute(S);
  READ = E.read(S, L(), R);
  DK.analyst($('#ai'), READ);
  drawVerdict(); drawOuts(); drawChart(); drawCosts(); drawSens(); drawPnl(); drawEst();
}
function redrawAll() { drawInputs(); drawOutputs(); }

/* ---------- events ---------- */
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.p) { setPath(S, t.dataset.p, t.value); clearEst(t.dataset.p); drawOutputs(); persist(); return; }
  if (t.dataset.il !== undefined) { const it = S.items[+t.dataset.il]; if (it) it.label = t.value; drawCosts(); persist(); return; }
  if (t.id === 'projName') { S.name = t.value; drawOutputs(); persist(); return; }
  if (t.id === 'city') { S.city = t.value; drawOutputs(); persist(); return; }
  if (t.id === 'f-unitName') { const v = t.value.trim(); S.unitName = { ar: v, arPl: v, arAcc: v, en: v }; drawOutputs(); persist(); }
});
$('#acts').addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  prev = clone(S);
  const city = S.city;
  S = b.dataset.act === 'blank' ? E.blank(L()) : E.preset(b.dataset.act); S.city = city;
  if (b.dataset.act === 'blank') S.name = T('blankName');
  redrawAll(); persist();
  $('#undoRow').hidden = false;
  DK.toast(T('toastPreset', nm(S.name)));
  const nb = $('#acts [data-act="' + b.dataset.act + '"]'); if (nb) nb.focus();
});
$('#btnUndo').addEventListener('click', () => { if (!prev) return; S = prev; prev = null; $('#undoRow').hidden = true; redrawAll(); persist(); });
$('#addItem').addEventListener('click', () => { S.items.push({ label: '', amount: '', est: false }); drawItems(); drawOutputs(); persist(); const n = $$('#items [data-il]'); if (n.length) n[n.length - 1].focus(); });
$('#items').addEventListener('click', (e) => {
  const b = e.target.closest('[data-rm]'); if (!b) return;
  const i = +b.dataset.rm; S.items.splice(i, 1); drawItems(); drawOutputs(); persist();
  const r = $$('#items [data-rm]'); if (r.length) r[Math.min(i, r.length - 1)].focus(); else $('#addItem').focus();
});
$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab, false); });
$('#tabs').addEventListener('keydown', (e) => {
  const ks = ['start', 'fixed', 'sales', 'fund'], i = ks.indexOf(tab), rtl = L() === 'ar';
  let j = null; if (e.key === 'ArrowRight') j = rtl ? i - 1 : i + 1; if (e.key === 'ArrowLeft') j = rtl ? i + 1 : i - 1; if (e.key === 'Home') j = 0; if (e.key === 'End') j = ks.length - 1;
  if (j === null) return; e.preventDefault(); setTab(ks[(j + ks.length) % ks.length], true);
});
$('#years').addEventListener('click', (e) => { const b = e.target.closest('[data-y]'); if (!b) return; year = +b.dataset.y; $$('#years button').forEach((x) => x.setAttribute('aria-pressed', String(+x.dataset.y === year))); drawPnl(); });
$('#btnCopy').addEventListener('click', () => DK.copy(READ.summary + '\n\n' + READ.insights.map((i) => '• ' + i.title + '\n' + (i.body || '') + (i.action ? '\n→ ' + i.action : '')).join('\n\n')));
document.addEventListener('dk:lang', redrawAll);
document.addEventListener('dk:entitled', drawVersions);

/* ---------- full version: Excel, print, named versions (DK.gate) ---------- */
function srcOf(p) { return E.isEst(S, p) ? T('srcEst') : T('srcYours'); }
function assumptionRows() {
  const rows = [];
  S.items.forEach((it, i) => rows.push([T('prStartT'), nm(it.label) || T('unnamed'), E.num(it.amount), T('sar'), srcOf('items.' + i + '.amount'), 'sar']));
  FIELDS.start.concat(FIELDS.fixed, FIELDS.sales, FIELDS.fund).forEach(([p, lab, u]) => {
    const sec = FIELDS.start.some((f) => f[0] === p) ? T('prStartT') : FIELDS.fixed.some((f) => f[0] === p) ? T('prFixedT') : FIELDS.sales.some((f) => f[0] === p) ? T('prSalesT') : T('prFundT');
    rows.push([sec, T(lab), E.num(getPath(S, p)), unitTxt(u), srcOf(p), u]);
  });
  return rows;
}
const r2 = (x) => Math.round(x * 100) / 100;
$('#btnExcel').addEventListener('click', () => {
  if (!DK.gate('gExcel')) return;
  const sum = [[T('prTitle'), nm(S.name)], [T('prCity'), nm(S.city)], [T('prVerdict'), T('v_' + R.verdict)], [], [T('kTotal'), r2(R.startup.total)], [T('oOwner'), r2(R.startup.owner)], [T('lAmount'), r2(R.startup.loan)], [T('kOp'), r2(R.full.operating)],
    [T('kBE'), R.be.cashPerDay === null ? '' : up(R.be.cashPerDay)], [T('kPay'), R.payback === null ? T('kPayNone') : R.payback], [T('kMin'), r2(R.minCash.value)], [T('k3'), r2(R.totals.cash)], [], [READ.summary], [], [T('xInsight'), '', T('xAction')]]
    .concat(READ.insights.map((i) => [i.title, i.body || '', i.action || '']));
  const cash = [[T('xMonth')].concat(ROWS.map(([k, lab]) => k === 'sales' ? T(lab, U()) : T(lab)), [T('xPosition')])].concat(R.months.map((m) => [m.m].concat(ROWS.map(([k]) => r2(m[k])), [r2(m.position)])));
  R.years.forEach((y) => cash.push([T('prYear', y.year)].concat(ROWS.map(([k]) => r2(k === 'balance' ? y.endBalance : y[k])), [r2(y.endPosition)])));
  const sens = [[T('sCol'), T('sNet'), T('sOp'), T('sBE'), T('sPay'), T('sMin'), T('sV')]].concat(SENS.map((s) => [E.SCEN_NAME[L()][s.key], r2(s.netCash), r2(s.operating), s.beDay === null ? '' : up(s.beDay), s.payback === null ? T('sPayNone') : s.payback, r2(s.minCash), T('vs_' + s.verdict)]));
  const ass = [[T('xSection'), T('xItem'), T('xValue'), T('xUnit'), T('xSource')]].concat(assumptionRows().map((r) => r.slice(0, 5)));
  DK.exportXlsx('feasibility-study-' + new Date().toISOString().slice(0, 10) + '.xlsx', [{ name: T('xSum'), rows: sum }, { name: T('xAssume'), rows: ass }, { name: T('xCash'), rows: cash }, { name: T('xSens'), rows: sens }]);
});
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
function tbl(head, rows, cls) { return '<table class="' + (cls || '') + '"><thead><tr>' + head.map((h, i) => '<th' + (i ? ' class="n"' : '') + '>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' + rows.map((r) => '<tr>' + r.map((c, i) => '<td' + (i ? ' class="n"' : '') + '>' + esc(c) + '</td>').join('') + '</tr>').join('') + '</tbody></table>'; }
function buildPrint() {
  const date = new Date().toISOString().slice(0, 10), V = T('v_' + R.verdict);
  const actName = S.activity && S.activity !== 'blank' ? T('act_' + S.activity) : '';
  let h = '<section class="pg cover"><p class="k">' + esc(T('prTitle')) + '</p><h1>' + esc(nm(S.name)) + '</h1><p class="k">' + esc([actName, nm(S.city)].filter(Boolean).join(' · ')) + '</p>' +
    '<p class="k">' + esc(T('prDate')) + ': ' + esc(date) + '</p><span class="vd">' + esc(T('prVerdict')) + ': ' + esc(V) + '</span><p class="note" style="margin-top:24px">' + esc(T('prBy')) + '</p></section>';
  h += '<section class="pg"><h2>' + esc(T('prExec')) + '</h2><p>' + esc(READ.summary) + '</p><h3>' + esc(T('prKey')) + '</h3>' +
    tbl([T('prItem'), T('prValue')], [[T('kTotal'), M(R.startup.total)], [T('oOwner'), M(R.startup.owner)], [T('lAmount'), M(R.startup.loan)], [T('kOp'), M(R.full.operating)], [T('kBE'), R.be.cashPerDay === null ? T('kBENa') : E.count(L(), up(R.be.cashPerDay), S.unitName)], [T('uPerDay'), E.count(L(), R.inputs.perDay, S.unitName)], [T('kPay'), R.startup.owner <= 0 ? T('kPayNoOwn') : R.payback === null ? T('kPayNone') : T('kPayV', R.payback)], [T('kMin'), M(R.minCash.value) + ' · ' + T('kMinSub', R.minCash.month)], [T('k3'), M(R.totals.cash)]]) +
    '<h3>' + esc(T('prReading')) + '</h3><ul>' + READ.insights.map((i) => '<li><b>' + esc(i.title) + '.</b> ' + esc(i.body || '') + (i.action ? ' <i>' + esc(i.action) + '</i>' : '') + '</li>').join('') + '</ul></section>';
  const ass = assumptionRows();
  h += '<section class="pg"><h2>' + esc(T('prAssume')) + '</h2>' + [T('prStartT'), T('prFixedT'), T('prSalesT'), T('prFundT')].map((sec) => '<h3>' + esc(sec) + '</h3>' +
    tbl([T('prItem'), T('prValue'), T('prSrc')], ass.filter((r) => r[0] === sec).map((r) => [r[1], qty(r[2], r[5]), r[4]]))).join('') +
    '<p class="note">' + esc(T('prUnit')) + ': ' + esc(U()) + '</p></section>';
  const annual = ROWS.map(([k, lab]) => [k === 'sales' ? T(lab, U()) : T(lab)].concat(R.years.map((y) => nf(k === 'balance' ? y.endBalance : y[k])), [k === 'balance' ? nf(R.totals.endBalance) : nf(R.totals[k])]));
  const monthly = ROWS.map(([k, lab]) => [k === 'sales' ? T(lab, U()) : T(lab)].concat(R.months.slice(0, 12).map((m) => nf(m[k]))));
  h += '<section class="pg"><h2>' + esc(T('prProj')) + '</h2><h3>' + esc(T('prAnnual')) + '</h3>' + tbl([T('prItem'), T('prYear', 1), T('prYear', 2), T('prYear', 3), T('prTotal3')], annual) +
    '<h3>' + esc(T('prMonthly')) + '</h3>' + tbl([T('prMonth')].concat(R.months.slice(0, 12).map((m) => String(m.m))), monthly, 'wide') +
    '<h3>' + esc(T('prSens')) + '</h3>' + tbl([T('sCol'), T('sNet'), T('sBE'), T('sPay'), T('sV')], SENS.map((s) => [E.SCEN_NAME[L()][s.key], M(s.netCash), s.beDay === null ? T('sNa') : String(up(s.beDay)), s.payback === null ? T('sPayNone') : T('sPayM', s.payback), T('vs_' + s.verdict)])) + '</section>';
  const own = READ.insights.filter((i) => i.tone === 'bad' || i.tone === 'warn').map((i) => i.title + (i.action ? ': ' + i.action : ''));
  h += '<section><h2>' + esc(T('prRisks')) + '</h2><ul>' + own.concat(T('risks')).map((x) => '<li>' + esc(x) + '</li>').join('') + '</ul><h2>' + esc(T('prDisc')) + '</h2><p>' + esc(T('prDiscText')) + '</p></section>';
  $('#printArea').innerHTML = h;
}
$('#btnPrint').addEventListener('click', () => { if (!DK.gate('gPrint')) return; buildPrint(); window.print(); });
function drawVersions() {
  const list = DK.entitled() ? DK.load('versions', []) : [];
  $('#vers').hidden = !list.length;
  $('#verSel').innerHTML = list.map((v, i) => '<option value="' + i + '">' + esc(v.name) + '</option>').join('');
}
$('#btnSave').addEventListener('click', () => {
  if (!DK.gate('gSave')) return;
  const list = DK.load('versions', []), d = new Date();
  list.push({ name: (nm(S.name) || T('blankName')) + ' — ' + d.toISOString().slice(0, 10) + ' ' + d.toTimeString().slice(0, 5), at: d.toISOString(), S: clone(S) });
  DK.save('versions', list); drawVersions(); $('#verSel').value = String(list.length - 1); DK.toast(T('toastSaved'));
});
$('#btnRestore').addEventListener('click', () => { if (!DK.gate('gSave')) return; const v = DK.load('versions', [])[+$('#verSel').value]; if (!v) return; S = clone(v.S); redrawAll(); persist(); DK.toast(T('toastRestored')); });
$('#btnDelVer').addEventListener('click', () => { if (!DK.gate('gSave')) return; const list = DK.load('versions', []); list.splice(+$('#verSel').value, 1); DK.save('versions', list); drawVersions(); DK.toast(T('toastDeleted')); });

redrawAll(); drawVersions();
}
