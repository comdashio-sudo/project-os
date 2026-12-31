// owner, 2026-12-23: a closed page (<html data-own="closed">) runs only with its lock (../kit/own-lock.js); without it the tool stays shut, not open
if (document.documentElement.getAttribute('data-own') === 'closed' && typeof DashioOwnLock !== 'function') throw new Error('DASHIO own-data lock missing');
{
const E = window.MenuEngine;
const P = { slug: 'menu-profit', name: { ar: 'ربح المنيو', en: 'Menu Profit', ur: 'مینو کا منافع' }, tagline: { ar: 'تكلفة الوجبة وتسعير المنيو', en: 'Recipe costing & menu pricing', ur: 'ترکیب کی لاگت اور مینو کی قیمتیں' }, status: 'trial',
  full: { ar: ['تصدير بطاقات التكلفة والربح حسب القناة إلى Excel', 'أطباق غير محدودة لمنيو مطعمك', 'حفظ أكثر من منيو والرجوع لأي نسخة', 'طباعة بطاقات الوصفات للمطبخ'],
    en: ['Excel export of costing cards and profit by channel', 'Unlimited dishes for your own menu', 'Save several menus and go back to any version', 'Print recipe cards for the kitchen'],
    ur: ['لاگت کارڈز اور چینل کے حساب سے منافع کی Excel ایکسپورٹ', 'اپنے مینو کے لیے لامحدود ڈشیں', 'کئی مینو محفوظ کریں اور کسی بھی ورژن پر واپس جائیں', 'کچن کے لیے ترکیب کارڈز پرنٹ کریں'] } };
const OWN_MAX = 5, SAMPLE_MAX = 10;
// which channels the month's losses are on: delivery only, the dining room only, or both (critic 2026-12-26: a dine-in-only place read «lost on delivery»)
const lossHead = (ls) => ({ delivery: 'kLoss', dine: 'kLossDine', both: 'kLossAll' })[E.lossWhere(ls)];
const D = {
  ar: {
    eyebrow: 'تكلفة الوجبة وتسعير المنيو', h1: 'كم يربح البرجر فعلاً… <em>في الصالة وعلى كل تطبيق توصيل؟</em>',
    lead: 'اكتب مكوّنات الطبق بأسعار شرائك وعمولة كل تطبيق من عقدك، فتعرف تكلفة الطعام وربح الطبق في كل قناة، والأطباق التي تخسر مع كل طلب، والسعر الصحيح، وأفضل 3 خطوات ترفع ربحك الشهري.',
    c1: 'تكلفة الطعام ونسبتها لكل طبق', c2: 'الصالة والتوصيل والتطبيقات جنباً إلى جنب', c3: 'هندسة المنيو: نجوم وألغاز', c4: 'سعر مقترح تطبّقه بضغطة',
    modeSample: 'منيو تجريبي لمطعم وهمي · عدّل أي رقم', modeOwn: (n) => 'منيو مطعمك · التجربة: ' + n + ' من ' + OWN_MAX + ' أطباق', ownName: 'منيو مطعمي',
    btnOwn: 'ابدأ منيو مطعمي', btnSample: 'ارجع للمنيو التجريبي', apply: 'طبّق أفضل 3 خطوات', undo: 'تراجع', export: 'بطاقات التكلفة Excel', save: 'احفظ المنيو', print: 'اطبع بطاقات الوصفات',
    kMonth: 'ربح المنيو الشهري', kMonthSub: 'بعد العمولات والتكاليف المدخلة', kLoss: 'تخسره على التوصيل شهرياً', kLossDine: 'تخسره في الصالة شهرياً', kLossAll: 'تخسره الأطباق الخاسرة شهرياً', kLossSub: (n) => n ? 'في ' + n + ' من تركيبات طبق × قناة' : 'لا خسارة على أي قناة',
    kFc: 'متوسط تكلفة الطعام', kFcSub: (t) => 'هدفك ' + t, kTop: 'أفضل 3 خطوات', kTopSub: (x) => 'ربح المنيو بعدها ' + x,
    mTitle: 'ربح الطبق الواحد في كل قناة', mSub: 'بعد الطعام والتغليف والعمولة والخصومات والدفع، بالريال لكل طبق. اضغط اسم الطبق لفتح وصفته.',
    colDish: 'الطبق', colPrice: 'سعر الصالة', colFc: 'تكلفة الطعام', colMonth: 'الربح الشهري', colClass: 'التصنيف', total: 'الربح الشهري للقناة',
    legNeg: 'يخسر', legLow: 'ربح ضعيف', legMid: 'مقبول', legHi: 'ربح قوي', perMonthQty: (q) => q + ' طبق شهرياً',
    star: 'نجم', workhorse: 'حصان عمل', puzzle: 'لغز', dead: 'عبء',
    starL: 'نجوم', workhorseL: 'أحصنة عمل', puzzleL: 'ألغاز', deadL: 'عبء على المنيو',
    starD: 'مبيعات عالية وربح عالٍ. حافظ على جودتها ومكانها البارز ولا تخفّض سعرها.', workhorseD: 'محبوبة لكن ربحها أقل من المتوسط. ارفع السعر قليلاً أو خفّض الحصة أو التكلفة.',
    puzzleD: 'ربحها جيد ومبيعاتها قليلة. أبرزها في المنيو والتطبيق أو اجعلها في عرض.', deadD: 'مبيعات قليلة وربح ضعيف. أعد صياغتها أو احذفها لتبسيط المطبخ.',
    tRecipe: 'الوصفة والتكلفة', tChannels: 'القنوات والعمولات', tEng: 'هندسة المنيو', tPrice: 'التسعير',
    dishName: 'اسم الطبق', price: 'سعر البيع في الصالة', qty: 'المبيعات الشهرية (كل القنوات)', pack: 'التغليف للتوصيل', labour: 'عمالة ومصاريف لكل طبق (اختياري)',
    sar: 'ر.س', perMonth: 'طبق/شهر', ingTitle: 'المكوّنات', ingCount: (n) => n + ' مكوّن', iName: 'المكوّن', iPackPrice: 'سعر العبوة', iPackSize: 'حجم العبوة', iUnit: 'وحدة العبوة',
    iQty: 'الكمية في الطبق', iUseUnit: 'وحدتها', iWaste: 'هدر %', iCost: 'تكلفته في الطبق', addIng: 'أضف مكوّناً', del: 'احذف المكوّن', delDish: 'احذف الطبق',
    addDish: (n, m) => 'أضف طبقاً (' + n + ' من ' + m + ')', phIng: 'مثال: لحم مفروم', phDish: 'مثال: برجر كلاسيك',
    foodCost: 'تكلفة الطعام للطبق', fcPct: 'من سعر الصالة', driver: 'أكبر بند في التكلفة', unitErr: 'وحدة الاستخدام لا تتوافق مع وحدة العبوة (وزن، حجم، أو حبة)، فالتكلفة محسوبة صفراً.',
    side: 'الطبق نفسه في كل قناة', sideSub: 'نفس الوصفة، وربح مختلف حسب القناة', perDish: 'ربح الطبق', margin: (m) => 'هامش ' + m, loses: 'يخسر', breakeven: (p) => 'سعر التعادل على هذه القناة ' + p,
    sold: (q) => q + ' طبق/شهر', monthP: 'ربحه الشهري', priceOn: 'السعر', cutVat: 'الضريبة', cutFood: 'الطعام', cutPack: 'التغليف', cutLab: 'العمالة', cutComm: 'العمولة والرسوم', cutPromo: 'خصومات تتحملها', cutPay: 'رسوم الدفع', cutDel: 'التوصيل', cutVatL: 'ضريبة القيمة المضافة', exVat: ' قبل الضريبة', incVat: ' مع ضريبتها', rnd: (h) => h === 1 ? 'فرق هللة من التقريب: كل بند مقرّب إلى الهللة.' : h === 2 ? 'فرق هللتين من التقريب: كل بند مقرّب إلى الهللة.' : 'فرق ' + h + ' هللات من التقريب: كل بند مقرّب إلى الهللة.', cutProfit: 'ربحك', priceMark: 'الخط الأبيض = سعر البيع',
    units: { kg: 'كغ', g: 'غ', l: 'لتر', ml: 'مل', pc: 'حبة' },
    chNote: 'نسب مثال، اكتب نسبة عقدك', chLead: 'أرقام العمولات والرسوم الحالية مثال توضيحي فقط، وليست نسب أي تطبيق حقيقي. سمِّ القناة باسم تطبيقك واكتب العمولة والرسوم والخصومات من عقدك.',
    vat: 'منشأتي مسجلة في ضريبة القيمة المضافة (15%)', chName: 'اسم القناة', commission: 'العمولة %', fixedFee: 'رسم ثابت لكل طلب', promo: 'خصومات تتحملها %', payment: 'رسوم الدفع %',
    delivery: 'التوصيل لكل طلب', items: 'أطباق في الطلب', share: 'حصتها من المبيعات %', uplift: 'زيادة السعر عن الصالة %', packOn: 'تُغلَّف الأطباق في هذه القناة', addApp: 'أضف تطبيق توصيل', delCh: 'احذف القناة',
    kind_dine: 'صالة', kind_own: 'توصيل ذاتي', kind_app: 'تطبيق توصيل', chRes: (p, u) => 'ربح القناة الشهري ' + p + ' · ربح الطبق ' + u, newApp: (n) => 'تطبيق توصيل (' + n + ')',
    sharesNote: 'تُوزَّع المبيعات الشهرية لكل طبق على القنوات بهذه الحصص، وتُضبط تلقائياً إن لم يكن مجموعها 100%. الأسعار والتكاليف تُكتب كما تدفعها (شاملة الضريبة إن وُجدت).',
    eLead: 'كل نقطة طبق: موقعها أفقياً حسب حصته من المبيعات، وارتفاعها حسب ربحه للطبق. الخطان المتقطعان هما 70% من الحصة العادلة ومتوسط الربح المرجّح.',
    mTrue: 'الربح الحقيقي بعد القنوات', mKitchen: 'هامش المطبخ (السعر − الطعام)', axisX: 'حصة المبيعات ←', axisY: 'الربح للطبق', none: 'لا يوجد',
    qtyTitle: 'الكميات الشهرية', qtySub: 'غيّر الكمية وشاهد التصنيف يتحرك', mix: 'حصة المبيعات', unitP: 'الربح للطبق', cls: 'التصنيف',
    pDish: 'الطبق', tFc: 'هدف تكلفة الطعام', tMargin: 'هدف هامش الربح',
    pFcT: (t) => 'سعر الصالة الذي يجعل الطعام ' + t + ' من السعر', pNow: (p, f) => 'الحالي ' + p + ' · تكلفة الطعام ' + f, applyPrice: 'اجعله سعر الصالة', applied: 'طُبّق السعر، وتغيّرت القراءة',
    colCh: 'القناة', colNowP: 'السعر الآن', colProfit: 'ربح الطبق', colBE: 'سعر التعادل', colMargin: (t) => 'سعر لهامش ' + t, colMatch: 'سعر يربح مثل الصالة', applyBtn: 'طبّق', impossible: 'لا يوجد سعر يغطي هذه النسب', same: 'هي القناة المرجعية',
    upTitle: 'كم يرتفع منيو كل قناة توصيل عن الصالة؟', upMargin: (t) => 'لهامش ' + t, upHall: 'لربح الصالة نفسه', upNa: 'غير ممكن بهذه النسب', upNone: 'لا تحتاج زيادة', upApply: (u) => 'طبّق +' + u + '% على هذه القناة',
    pNote: 'الأسعار مقرّبة لأعلى ريال. زر «طبّق» يكتب السعر في منيو تلك القناة لهذا الطبق فقط، وتتحدّث القراءة فوراً. تفترض الحسابات ثبات الكميات بعد تغيير السعر.',
    howT: 'كيف يعمل', how1t: '1 · اكتب الوصفة', how1: 'مكوّنات الطبق بسعر العبوة التي تشتريها وحجمها والكمية في الطبق ونسبة الهدر.',
    how2t: '2 · اكتب نسب قنواتك', how2: 'عمولة كل تطبيق ورسومه والخصومات التي تتحملها وتكلفة توصيلك، من عقدك وفواتيرك.',
    how3t: '3 · طبّق ما تقترحه القراءة', how3: 'الأطباق الخاسرة وسعر إصلاحها، والبند الذي يرفع التكلفة، وأثر كل خطوة على ربحك الشهري.',
    honest: 'تحليل آلي بقواعد واضحة يجري في متصفحك، وليس نموذج ذكاء اصطناعي لغوياً ولا استشارة محاسبية أو ضريبية. الأرقام التجريبية لمطعم وهمي.',
    tApplied: (g) => 'طُبّقت الخطوات: +' + g + ' شهرياً. يمكنك التراجع.', tUndone: 'رجع المنيو كما كان قبل الخطوات', tOwn: 'بدأ منيو مطعمك. اكتب أول طبق ومكوّناته.', tSample: 'رجعت للمنيو التجريبي', tNoAct: 'لا توجد خطوات بربح واضح الآن', tUplift: 'طُبّقت الزيادة على منيو القناة',
    confirmOwn: 'سيُستبدل المنيو التجريبي في هذه الصفحة بمنيو فارغ لمطعمك. متابعة؟',
    saved: 'حُفظ المنيو', gExport: 'تصدير بطاقات التكلفة إلى Excel', gSave: 'حفظ المنيو وإصداراته', gPrint: 'طباعة بطاقات الوصفات', gUnlimited: 'أطباق غير محدودة',
    xDish: 'الطبق', xIng: 'المكوّن', xPackPrice: 'سعر العبوة', xPackSize: 'حجم العبوة', xUnit: 'الوحدة', xQty: 'الكمية', xWaste: 'الهدر %', xCost: 'التكلفة', xShare: 'الحصة من تكلفة الطعام', xTotal: 'تكلفة الطعام', xPrice: 'سعر الصالة', xFc: 'نسبة تكلفة الطعام',
    xSheet1: 'بطاقات التكلفة', xSheet2: 'الربح حسب القناة', xSheet3: 'هندسة المنيو', xMonthly: 'شهرياً'
  },
  en: {
    eyebrow: 'Recipe costing & menu pricing', h1: 'What does that burger really earn… <em>in the hall and on every delivery app?</em>',
    lead: 'Type each dish’s ingredients at your purchase prices and each app’s commission from your contract. See the food cost and profit per dish on every channel, the dishes that lose money on each order, the right price, and the 3 moves that lift your monthly profit most.',
    c1: 'Food cost and food-cost % per dish', c2: 'Hall, own delivery and apps side by side', c3: 'Menu engineering: stars and puzzles', c4: 'Suggested prices, applied in one click',
    modeSample: 'Sample menu of a fictional place · edit any number', modeOwn: (n) => 'Your menu · trial: ' + n + ' of ' + OWN_MAX + ' dishes', ownName: 'My restaurant menu',
    btnOwn: 'Start my own menu', btnSample: 'Back to the sample menu', apply: 'Apply the top 3 actions', undo: 'Undo', export: 'Costing cards to Excel', save: 'Save menu', print: 'Print recipe cards',
    kMonth: 'Monthly menu profit', kMonthSub: 'After commissions and the costs entered', kLoss: 'Lost on delivery each month', kLossDine: 'Lost in the dining room each month', kLossAll: 'Lost on losing dishes each month', kLossSub: (n) => n ? 'in ' + n + ' dish × channel pairs' : 'No loss on any channel',
    kFc: 'Average food cost', kFcSub: (t) => 'Target ' + t, kTop: 'Top 3 actions', kTopSub: (x) => 'Menu profit after them ' + x,
    mTitle: 'Profit per dish on every channel', mSub: 'After food, packaging, commission, discounts and payment fees, in SAR per dish. Tap a dish to open its recipe.',
    colDish: 'Dish', colPrice: 'Hall price', colFc: 'Food cost', colMonth: 'Monthly profit', colClass: 'Class', total: 'Channel profit per month',
    legNeg: 'Loses money', legLow: 'Thin', legMid: 'Fair', legHi: 'Strong', perMonthQty: (q) => q + ' sold a month',
    star: 'Star', workhorse: 'Workhorse', puzzle: 'Puzzle', dead: 'Dead weight',
    starL: 'Stars', workhorseL: 'Workhorses', puzzleL: 'Puzzles', deadL: 'Dead weight',
    starD: 'Popular and profitable. Keep the quality and the prime spot; do not discount.', workhorseD: 'Popular but below-average profit. Nudge the price, trim the portion or the cost.',
    puzzleD: 'Good profit, few sales. Feature them on the menu and the app, or bundle them.', deadD: 'Few sales and thin profit. Rework them or drop them to simplify the kitchen.',
    tRecipe: 'Recipe & cost', tChannels: 'Channels & fees', tEng: 'Menu engineering', tPrice: 'Pricing',
    dishName: 'Dish name', price: 'Hall selling price', qty: 'Sold per month (all channels)', pack: 'Delivery packaging', labour: 'Labour & overhead per dish (optional)',
    sar: 'SAR', perMonth: 'per month', ingTitle: 'Ingredients', ingCount: (n) => n + ' ingredients', iName: 'Ingredient', iPackPrice: 'Pack price', iPackSize: 'Pack size', iUnit: 'Pack unit',
    iQty: 'Used per dish', iUseUnit: 'Unit', iWaste: 'Waste %', iCost: 'Cost in the dish', addIng: 'Add an ingredient', del: 'Remove ingredient', delDish: 'Delete dish',
    addDish: (n, m) => 'Add a dish (' + n + ' of ' + m + ')', phIng: 'e.g. ground beef', phDish: 'e.g. classic burger',
    foodCost: 'Food cost per dish', fcPct: 'of the hall price', driver: 'Biggest cost item', unitErr: 'The unit used does not match the pack unit (weight, volume or piece), so it counts as zero.',
    side: 'The same dish on every channel', sideSub: 'Same recipe, different profit per channel', perDish: 'Profit per dish', margin: (m) => 'margin ' + m, loses: 'Loses money', breakeven: (p) => 'Break-even price on this channel ' + p,
    sold: (q) => q + ' a month', monthP: 'Monthly profit', priceOn: 'Price', cutVat: 'VAT', cutFood: 'Food', cutPack: 'Packaging', cutLab: 'Labour', cutComm: 'Commission & fees', cutPromo: 'Discounts you fund', cutPay: 'Payment fees', cutDel: 'Delivery', cutVatL: 'VAT', exVat: ' before VAT', incVat: ' incl. its VAT', rnd: (h) => (h === 1 ? '1 halala' : h + ' halalas') + ' off from rounding: each line is rounded to the halala.', cutProfit: 'Your profit', priceMark: 'White line = selling price',
    units: { kg: 'kg', g: 'g', l: 'L', ml: 'ml', pc: 'pc' },
    chNote: 'Example rates, type your contract’s', chLead: 'The commissions and fees shown are an illustration only, not the rates of any real app. Rename each channel to your app and type the commission, fees and discounts from your contract.',
    vat: 'My business is VAT-registered (15%)', chName: 'Channel name', commission: 'Commission %', fixedFee: 'Fixed fee per order', promo: 'Discounts you fund %', payment: 'Payment fee %',
    delivery: 'Delivery per order', items: 'Dishes per order', share: 'Share of sales %', uplift: 'Price above hall %', packOn: 'Dishes are packed on this channel', addApp: 'Add a delivery app', delCh: 'Remove channel',
    kind_dine: 'Hall', kind_own: 'Own delivery', kind_app: 'Delivery app', chRes: (p, u) => 'Channel profit per month ' + p + ' · per dish ' + u, newApp: (n) => 'Delivery app (' + n + ')',
    sharesNote: 'Each dish’s monthly sales are split across channels by these shares, rescaled automatically if they do not add up to 100%. Prices and costs are entered as you pay them (VAT included where charged).',
    eLead: 'Each dot is a dish: across by its share of sales, up by its profit per dish. The dashed lines are 70% of a fair share and the sales-weighted average profit.',
    mTrue: 'True profit after channels', mKitchen: 'Kitchen margin (price − food)', axisX: 'Share of sales →', axisY: 'Profit per dish', none: 'None',
    qtyTitle: 'Monthly quantities', qtySub: 'Change a quantity and watch the class move', mix: 'Share of sales', unitP: 'Profit per dish', cls: 'Class',
    pDish: 'Dish', tFc: 'Target food cost', tMargin: 'Target profit margin',
    pFcT: (t) => 'Hall price that makes food ' + t + ' of the price', pNow: (p, f) => 'Now ' + p + ' · food cost ' + f, applyPrice: 'Make it the hall price', applied: 'Price applied; the reading updated',
    colCh: 'Channel', colNowP: 'Price now', colProfit: 'Profit per dish', colBE: 'Break-even price', colMargin: (t) => 'Price for ' + t + ' margin', colMatch: 'Price to earn what the hall earns', applyBtn: 'Apply', impossible: 'No price covers these rates', same: 'Reference channel',
    upTitle: 'How much above the hall should each delivery menu be?', upMargin: (t) => 'For a ' + t + ' margin', upHall: 'To earn what the hall earns', upNa: 'Not possible at these rates', upNone: 'No uplift needed', upApply: (u) => 'Apply +' + u + '% to this channel',
    pNote: 'Prices are rounded up to the next riyal. “Apply” writes the price on that channel’s menu for this dish only, and the reading updates at once. The maths assumes quantities stay the same after a price change.',
    howT: 'How it works', how1t: '1 · Type the recipe', how1: 'Each ingredient with the pack you buy, its size, the amount in the dish and the prep waste.',
    how2t: '2 · Type your channel rates', how2: 'Each app’s commission and fees, the discounts you fund and your delivery cost, from your contract and invoices.',
    how3t: '3 · Act on the reading', how3: 'Losing dishes and the price that fixes them, the item that drives the cost, and the monthly effect of every move.',
    honest: 'Rule-based automatic analysis that runs in your browser; it is not a language model, nor accounting or tax advice. The sample figures belong to a fictional restaurant.',
    tApplied: (g) => 'Actions applied: +' + g + ' a month. You can undo.', tUndone: 'Menu restored to before the actions', tOwn: 'Your menu has started. Type your first dish and its ingredients.', tSample: 'Back to the sample menu', tNoAct: 'No action with a clear gain right now', tUplift: 'Uplift applied to the channel menu',
    confirmOwn: 'The sample menu on this page will be replaced by an empty menu for your restaurant. Continue?',
    saved: 'Menu saved', gExport: 'Excel export of costing cards', gSave: 'Saving menus and versions', gPrint: 'Printing recipe cards', gUnlimited: 'Unlimited dishes',
    xDish: 'Dish', xIng: 'Ingredient', xPackPrice: 'Pack price', xPackSize: 'Pack size', xUnit: 'Unit', xQty: 'Quantity', xWaste: 'Waste %', xCost: 'Cost', xShare: 'Share of food cost', xTotal: 'Food cost', xPrice: 'Hall price', xFc: 'Food-cost %',
    xSheet1: 'Costing cards', xSheet2: 'Profit by channel', xSheet3: 'Menu engineering', xMonthly: 'per month'
  },
  ur: {
    eyebrow: 'ترکیب کی لاگت اور مینو کی قیمتیں', h1: 'وہ برگر اصل میں کتنا کماتا ہے… <em>ہال میں اور ہر ڈیلیوری ایپ پر؟</em>',
    lead: 'ہر ڈش کے اجزاء اپنی خریداری کی قیمت پر اور ہر ایپ کا کمیشن اپنے معاہدے سے لکھیں۔ ہر چینل پر فوڈ کاسٹ اور فی ڈش منافع، ہر آرڈر پر نقصان دینے والی ڈشیں، درست قیمت، اور وہ 3 اقدامات دیکھیں جو آپ کا ماہانہ منافع سب سے زیادہ بڑھاتے ہیں۔',
    c1: 'ہر ڈش کی فوڈ کاسٹ اور اس کا فیصد', c2: 'ہال، اپنی ڈیلیوری اور ایپس ساتھ ساتھ', c3: 'مینو انجینئرنگ: اسٹار اور پزل', c4: 'تجویز کردہ قیمت، ایک کلک میں لاگو',
    modeSample: 'ایک فرضی ریسٹورنٹ کا نمونہ مینو · کوئی بھی عدد بدلیں', modeOwn: (n) => 'آپ کا مینو · ٹرائل: ' + OWN_MAX + ' میں سے ' + n + ' ڈشیں', ownName: 'میرے ریسٹورنٹ کا مینو',
    btnOwn: 'اپنا مینو شروع کریں', btnSample: 'نمونہ مینو پر واپس جائیں', apply: 'بہترین 3 اقدامات لاگو کریں', undo: 'واپس کریں', export: 'لاگت کارڈز Excel میں', save: 'مینو محفوظ کریں', print: 'ترکیب کارڈز پرنٹ کریں',
    kMonth: 'مینو کا ماہانہ منافع', kMonthSub: 'کمیشن اور درج کردہ لاگت کے بعد', kLoss: 'ڈیلیوری پر ماہانہ نقصان', kLossDine: 'ہال میں ماہانہ نقصان', kLossAll: 'نقصان والی ڈشز پر ماہانہ نقصان', kLossSub: (n) => n ? 'ڈش × چینل کے ' + n + ' جوڑوں میں' : 'کسی چینل پر نقصان نہیں',
    kFc: 'اوسط فوڈ کاسٹ', kFcSub: (t) => 'ہدف ' + t, kTop: 'بہترین 3 اقدامات', kTopSub: (x) => 'ان کے بعد مینو کا منافع ' + x,
    mTitle: 'ہر چینل پر فی ڈش منافع', mSub: 'کھانے، پیکنگ، کمیشن، ڈسکاؤنٹ اور ادائیگی کی فیس کے بعد، فی ڈش SAR میں۔ ترکیب کھولنے کے لیے ڈش کے نام پر ٹیپ کریں۔',
    colDish: 'ڈش', colPrice: 'ہال کی قیمت', colFc: 'فوڈ کاسٹ', colMonth: 'ماہانہ منافع', colClass: 'درجہ', total: 'چینل کا ماہانہ منافع',
    legNeg: 'نقصان', legLow: 'کم منافع', legMid: 'مناسب', legHi: 'اچھا منافع', perMonthQty: (q) => q + ' ماہانہ فروخت',
    star: 'اسٹار', workhorse: 'ورک ہارس', puzzle: 'پزل', dead: 'بوجھ',
    starL: 'اسٹار', workhorseL: 'ورک ہارس', puzzleL: 'پزل', deadL: 'مینو پر بوجھ',
    starD: 'زیادہ فروخت اور زیادہ منافع۔ معیار اور نمایاں جگہ برقرار رکھیں؛ قیمت کم نہ کریں۔', workhorseD: 'مقبول، مگر منافع اوسط سے کم۔ قیمت تھوڑی بڑھائیں یا مقدار یا لاگت کم کریں۔',
    puzzleD: 'منافع اچھا، فروخت کم۔ مینو اور ایپ پر نمایاں کریں یا کسی ڈیل میں شامل کریں۔', deadD: 'فروخت کم اور منافع کمزور۔ نئے انداز سے پیش کریں یا ہٹا کر کچن آسان بنائیں۔',
    tRecipe: 'ترکیب اور لاگت', tChannels: 'چینلز اور فیس', tEng: 'مینو انجینئرنگ', tPrice: 'قیمتیں',
    dishName: 'ڈش کا نام', price: 'ہال میں فروخت کی قیمت', qty: 'ماہانہ فروخت (تمام چینلز)', pack: 'ڈیلیوری کی پیکنگ', labour: 'فی ڈش مزدوری اور اخراجات (اختیاری)',
    sar: 'SAR', perMonth: 'ماہانہ', ingTitle: 'اجزاء', ingCount: (n) => n + ' اجزاء', iName: 'جزو', iPackPrice: 'پیک کی قیمت', iPackSize: 'پیک کا سائز', iUnit: 'پیک کی اکائی',
    iQty: 'ڈش میں مقدار', iUseUnit: 'اکائی', iWaste: 'ضیاع %', iCost: 'ڈش میں لاگت', addIng: 'جزو شامل کریں', del: 'جزو ہٹائیں', delDish: 'ڈش ہٹائیں',
    addDish: (n, m) => 'ڈش شامل کریں (' + m + ' میں سے ' + n + ')', phIng: 'مثلاً: بیف قیمہ', phDish: 'مثلاً: کلاسک برگر',
    foodCost: 'فی ڈش فوڈ کاسٹ', fcPct: 'ہال کی قیمت کا', driver: 'لاگت کی سب سے بڑی مد', unitErr: 'استعمال کی اکائی پیک کی اکائی (وزن، حجم یا عدد) سے میل نہیں کھاتی، اس لیے لاگت صفر گنی گئی ہے۔',
    side: 'ایک ہی ڈش ہر چینل پر', sideSub: 'ترکیب وہی، چینل کے حساب سے منافع مختلف', perDish: 'فی ڈش منافع', margin: (m) => 'مارجن ' + m, loses: 'نقصان', breakeven: (p) => 'اس چینل پر بریک ایون قیمت ' + p,
    sold: (q) => q + ' ماہانہ', monthP: 'ماہانہ منافع', priceOn: 'قیمت', cutVat: 'VAT', cutFood: 'کھانا', cutPack: 'پیکنگ', cutLab: 'مزدوری', cutComm: 'کمیشن اور فیس', cutPromo: 'آپ کے دیے ڈسکاؤنٹ', cutPay: 'ادائیگی کی فیس', cutDel: 'ڈیلیوری', cutVatL: 'VAT', exVat: ' (VAT سے پہلے)', incVat: ' (VAT سمیت)', rnd: (h) => 'راؤنڈنگ سے ' + h + ' ہللہ کا فرق: ہر مد ہللہ تک راؤنڈ کی گئی ہے۔', cutProfit: 'آپ کا منافع', priceMark: 'سفید لکیر = فروخت کی قیمت',
    units: { kg: 'کلو', g: 'گرام', l: 'لیٹر', ml: 'ملی لیٹر', pc: 'عدد' },
    chNote: 'مثالی شرحیں، اپنے معاہدے کی شرح لکھیں', chLead: 'دکھائے گئے کمیشن اور فیس صرف مثال ہیں، کسی حقیقی ایپ کی شرحیں نہیں۔ ہر چینل کا نام اپنی ایپ کے نام پر رکھیں اور کمیشن، فیس اور ڈسکاؤنٹ اپنے معاہدے سے لکھیں۔',
    vat: 'میرا کاروبار VAT میں رجسٹرڈ ہے (15%)', chName: 'چینل کا نام', commission: 'کمیشن %', fixedFee: 'فی آرڈر مقررہ فیس', promo: 'آپ کے دیے ڈسکاؤنٹ %', payment: 'ادائیگی کی فیس %',
    delivery: 'فی آرڈر ڈیلیوری', items: 'فی آرڈر ڈشیں', share: 'فروخت میں حصہ %', uplift: 'ہال سے زیادہ قیمت %', packOn: 'اس چینل پر ڈشیں پیک ہوتی ہیں', addApp: 'ڈیلیوری ایپ شامل کریں', delCh: 'چینل ہٹائیں',
    kind_dine: 'ہال', kind_own: 'اپنی ڈیلیوری', kind_app: 'ڈیلیوری ایپ', chRes: (p, u) => 'چینل کا ماہانہ منافع ' + p + ' · فی ڈش ' + u, newApp: (n) => 'ڈیلیوری ایپ (' + n + ')',
    sharesNote: 'ہر ڈش کی ماہانہ فروخت ان حصوں کے مطابق چینلز میں بانٹی جاتی ہے، اور اگر مجموعہ 100% نہ ہو تو خود بخود برابر کر دی جاتی ہے۔ قیمتیں اور لاگت ویسے لکھیں جیسے آپ ادا کرتے ہیں (جہاں لگے VAT سمیت)۔',
    eLead: 'ہر نقطہ ایک ڈش ہے: افقی طور پر فروخت میں اس کا حصہ، عمودی طور پر فی ڈش منافع۔ ٹوٹی لکیریں منصفانہ حصے کا 70% اور فروخت کے حساب سے اوسط منافع ہیں۔',
    mTrue: 'چینلز کے بعد اصل منافع', mKitchen: 'کچن مارجن (قیمت − کھانا)', axisX: 'فروخت میں حصہ ←', axisY: 'فی ڈش منافع', none: 'کوئی نہیں',
    qtyTitle: 'ماہانہ مقداریں', qtySub: 'مقدار بدلیں اور درجہ بدلتا دیکھیں', mix: 'فروخت میں حصہ', unitP: 'فی ڈش منافع', cls: 'درجہ',
    pDish: 'ڈش', tFc: 'فوڈ کاسٹ کا ہدف', tMargin: 'منافع کے مارجن کا ہدف',
    pFcT: (t) => 'ہال کی وہ قیمت جس پر کھانا قیمت کا ' + t + ' ہو', pNow: (p, f) => 'ابھی ' + p + ' · فوڈ کاسٹ ' + f, applyPrice: 'اسے ہال کی قیمت بنائیں', applied: 'قیمت لاگو ہو گئی اور تجزیہ بدل گیا',
    colCh: 'چینل', colNowP: 'موجودہ قیمت', colProfit: 'فی ڈش منافع', colBE: 'بریک ایون قیمت', colMargin: (t) => t + ' مارجن کی قیمت', colMatch: 'ہال جتنا منافع دینے والی قیمت', applyBtn: 'لاگو کریں', impossible: 'کوئی قیمت یہ شرحیں پوری نہیں کرتی', same: 'حوالے کا چینل',
    upTitle: 'ہر ڈیلیوری مینو ہال سے کتنا مہنگا ہونا چاہیے؟', upMargin: (t) => t + ' مارجن کے لیے', upHall: 'ہال جتنا کمانے کے لیے', upNa: 'ان شرحوں پر ممکن نہیں', upNone: 'اضافے کی ضرورت نہیں', upApply: (u) => 'اس چینل پر ' + E.plus('ur', u + '%') + ' لاگو کریں',
    pNote: 'قیمتیں اگلے پورے ریال تک بڑھا کر دکھائی گئی ہیں۔ “لاگو کریں” صرف اسی ڈش کے لیے اس چینل کے مینو پر قیمت لکھتا ہے، اور تجزیہ فوراً بدل جاتا ہے۔ حساب یہ مانتا ہے کہ قیمت بدلنے کے بعد مقداریں وہی رہتی ہیں۔',
    howT: 'یہ کیسے کام کرتا ہے', how1t: '1 · ترکیب لکھیں', how1: 'ہر جزو: جو پیک آپ خریدتے ہیں، اس کا سائز، ڈش میں مقدار اور تیاری کا ضیاع۔',
    how2t: '2 · اپنے چینلز کی شرحیں لکھیں', how2: 'ہر ایپ کا کمیشن اور فیس، آپ کے دیے ڈسکاؤنٹ اور آپ کی ڈیلیوری کی لاگت، اپنے معاہدے اور بلوں سے۔',
    how3t: '3 · تجزیے پر عمل کریں', how3: 'نقصان والی ڈشیں اور انہیں ٹھیک کرنے والی قیمت، لاگت بڑھانے والی مد، اور ہر قدم کا ماہانہ اثر۔',
    honest: 'واضح اصولوں پر خودکار تجزیہ جو آپ کے براؤزر میں چلتا ہے؛ یہ کوئی لسانی AI ماڈل نہیں، نہ ہی اکاؤنٹنگ یا ٹیکس کا مشورہ۔ نمونے کے اعداد ایک فرضی ریسٹورنٹ کے ہیں۔',
    tApplied: (g) => 'اقدامات لاگو ہو گئے: ' + E.plus('ur', g) + ' ماہانہ۔ آپ واپس جا سکتے ہیں۔', tUndone: 'مینو اقدامات سے پہلے والی حالت پر واپس آ گیا', tOwn: 'آپ کا مینو شروع ہو گیا۔ پہلی ڈش اور اس کے اجزاء لکھیں۔', tSample: 'نمونہ مینو پر واپس آ گئے', tNoAct: 'ابھی کوئی واضح فائدے والا قدم نہیں', tUplift: 'چینل کے مینو پر اضافہ لاگو ہو گیا',
    confirmOwn: 'اس صفحے کا نمونہ مینو آپ کے ریسٹورنٹ کے خالی مینو سے بدل دیا جائے گا۔ جاری رکھیں؟',
    saved: 'مینو محفوظ ہو گیا', gExport: 'لاگت کارڈز کی Excel ایکسپورٹ', gSave: 'مینو اور ان کے ورژن محفوظ کرنا', gPrint: 'ترکیب کارڈز پرنٹ کرنا', gUnlimited: 'لامحدود ڈشیں',
    xDish: 'ڈش', xIng: 'جزو', xPackPrice: 'پیک کی قیمت', xPackSize: 'پیک کا سائز', xUnit: 'اکائی', xQty: 'مقدار', xWaste: 'ضیاع %', xCost: 'لاگت', xShare: 'فوڈ کاسٹ میں حصہ', xTotal: 'فوڈ کاسٹ', xPrice: 'ہال کی قیمت', xFc: 'فوڈ کاسٹ %',
    xSheet1: 'لاگت کارڈز', xSheet2: 'چینل کے حساب سے منافع', xSheet3: 'مینو انجینئرنگ', xMonthly: 'ماہانہ'
  }
};
// added 2026-12-24: every typed value shown as understood, questions before figures, gaps named, import, supplier prices, price list
const X = {
  ar: {
    und: 'فهمتُ: ', undPick: ' (اختيارك)', change: 'غيّر', zeroed: 'فارغ: يُحسب 0', required: 'مطلوب',
    askQ: (raw, a, b) => '«' + raw + '» تُقرأ بطريقتين: ' + a + ' أو ' + b + '. أيهما تقصد؟', askWait: 'الأرقام التي تعتمد على هذا الحقل تظهر «—» حتى تختار.',
    perUnit: (p, u) => p + ' لكل ' + u, zeroYes: 'نعم، بلا تكلفة', susKeep: 'الأرقام صحيحة', susFix: (u) => 'قصدتُ ' + u,
    kWait: 'بانتظار بياناتك', kWaitSub: (n) => n === 1 ? 'بيان واحد يحتاج إكمالاً أو تأكيداً' : n === 2 ? 'بيانان يحتاجان إكمالاً أو تأكيداً' : n + (n <= 10 ? ' بيانات تحتاج' : ' بياناً يحتاج') + ' إكمالاً أو تأكيداً', kNoLoss: 'لا خسارة على أي قناة', kTopNone: 'بعد كتابة الأهداف',
    incomplete: 'ناقص: أكمل الوصفة', dishWait: 'أكمل بيانات هذا الطبق المعلَّمة بالأحمر لتظهر أرقامه.', allWait: 'يظهر هذا بعد إكمال البيانات المعلَّمة بالأحمر.',
    soldOn: 'يُباع على', bag: 'تغليف لكل طلب', notSold: 'غير معروض',
    sharesBad: (s) => 'مجموع حصص القنوات ' + s + '، ويجب أن يكون 100%. لا أوزّع المبيعات قبل تصحيحه.', sharesFix: 'اجعل المجموع 100% بنفس النسب',
    sharesNote: 'تُوزَّع المبيعات الشهرية لكل طبق على القنوات التي يُباع عليها بهذه الحصص. الأسعار والتكاليف تُكتب كما تدفعها (شاملة الضريبة إن وُجدت). الحقل الفارغ من الرسوم يُحسب صفراً ويُكتب ذلك تحته.',
    pNote: 'الأسعار المقترحة مقرّبة لأعلى ريال، وسعر التعادل لأعلى هللة. زر «طبّق» يكتب السعر في منيو تلك القناة لهذا الطبق فقط، وتتحدّث القراءة فوراً. تفترض الحسابات ثبات الكميات بعد تغيير السعر.',
    upFrom: 'زيادة عن أسعاره اليوم', upNow: (m) => 'هامشه اليوم ' + m, upApplyR: (u) => 'ارفع أسعاره ' + u + '%', upDone: 'عند الهدف أو فوقه',
    tBook: 'أسعار الموردين', bookLead: 'كل مكوّن مرة واحدة بسعر عبوته. غيّر السعر هنا فيتغيّر في كل الأطباق التي تستخدمه، فيصبح الشهر القادم تحديث أسعار فقط.',
    bookIng: 'المكوّن', bookPack: 'العبوة', bookPrice: 'سعر العبوة الآن', bookUses: 'يُستخدم في', bookPrev: 'السعر السابق', bookChg: 'التغيّر', bookTwo: 'سعران مختلفان، اكتب السعر الصحيح ليُطبّق على الكل',
    bookNew: 'احفظ الأسعار الحالية كأسعار الشهر السابق', bookSaved: (d) => 'الأسعار السابقة محفوظة من ' + d, bookNewDone: 'حُفظت الأسعار الحالية للمقارنة الشهر القادم',
    device: 'وصفاتك وأسعار مورديك وعقود التطبيقات محفوظة على هذا الجهاز فقط (هذا المتصفح)، ولا تُرسل لأي جهة.', forget: 'امسح بيانات مطعمي من هذا الجهاز', forgetQ: 'سيُمسح منيو مطعمك وأسعارك من هذا المتصفح. متابعة؟', forgot: 'مُسحت بياناتك من هذا الجهاز',
    impFill: (l, more) => 'أسطر بلا اسم طبق أعطيتها اسم الطبق الذي فوقها: ' + l.map((x) => '«' + x.dish + '» ' + x.rows.join('، ')).join('؛ ') + (more ? '؛ و' + more + ' غيرها' : '') + '. إن كان سطر منها لطبق آخر، فاكتب اسمه في الجدول واقرأه من جديد.',
    impSkip: (r, x) => 'السطر ' + r + ' «' + x + '» مجموع وليس طبقاً، فتركته.',
    btnImport: 'الصق منيو كاملاً', impT: 'الصق جدول الوصفات أو ملف CSV', impLead: 'صف لكل مكوّن: الطبق، سعر الصالة، المبيعات الشهرية، التغليف، المكوّن، سعر العبوة، حجمها، وحدتها، الكمية في الطبق، وحدتها، الهدر. انسخه من Excel كما هو.',
    impRead: 'اقرأ الجدول', impGo: 'استبدل المنيو بالجدول', impTpl: 'نموذج CSV', impDone: (n, g) => 'استُورد ' + n + ' طبق و' + g + ' مكوّن. راجع ما هو معلَّم بالأحمر.', impCap: (n) => 'التجربة تستورد أول ' + n + ' أطباق؛ النسخة الكاملة تستورد المنيو كله.', impClose: 'أغلق',
    impWait: 'أجب عن الأسئلة أعلاه وأكّد المجموع قبل الاستيراد.', impCols: { dish: 'الطبق', price: 'سعر الصالة', qty: 'المبيعات الشهرية', packaging: 'التغليف', labour: 'العمالة', ingredient: 'المكوّن', packPrice: 'سعر العبوة', packSize: 'حجم العبوة', packUnit: 'وحدة العبوة', use: 'الكمية في الطبق', unit: 'الوحدة', waste: 'الهدر' },
    impP: { empty: () => 'الصق الجدول أولاً.', width: (o) => 'السطر ' + o.row + ' فيه ' + o.cells + ' خانات والعناوين ' + o.width + (o.delim === ',' ? '؛ يبدو أن الفاصلة تفصل الأعمدة وتظهر داخل الأرقام. انسخ من Excel مباشرة أو احفظ الملف بفاصلة منقوطة.' : '.'),
      noCol: (o, c) => 'لا أجد عمود «' + c + '».', text: (o, c) => 'السطر ' + o.row + '، «' + c + '»: «' + o.raw + '» ليس رقماً.', neg: (o, c) => 'السطر ' + o.row + '، «' + c + '»: رقم سالب.', pct: (o, c) => 'السطر ' + o.row + '، «' + c + '»: نسبة في عمود مبلغ.',
      unit: (o, c) => 'السطر ' + o.row + '، «' + c + '»: ' + (o.raw ? '«' + o.raw + '» وحدة لا أعرفها' : 'الوحدة فارغة') + ' (كغ، غ، لتر، مل، حبة).', noDish: (o) => 'السطر ' + o.row + ': مكوّن بلا طبق قبله.', twice: (o, c) => 'السطر ' + o.row + ': «' + o.dish + '» له قيمتان في «' + c + '»: ' + o.a + ' و' + o.b + '.' },
    btnPL: 'قائمة الأسعار لكل قناة', gPL: 'تصدير قائمة الأسعار لكل قناة', xSheetPL: 'قائمة الأسعار', xPLNote: 'الأسعار شاملة الضريبة كما يدفعها العميل',
    ownOff: 'إدخال أرقام مطعمك متوقف مؤقتاً في هذه الصفحة. يمكنك تصفح المنيو التجريبي وكل الحسابات عليه.',
    xBE: 'سعر التعادل', xNA: '—'
  },
  en: {
    und: 'Understood as ', undPick: ' (your choice)', change: 'Change', zeroed: 'Empty: counts as 0', required: 'Required',
    askQ: (raw, a, b) => '“' + raw + '” can be read two ways: ' + a + ' or ' + b + '. Which do you mean?', askWait: 'Figures that rest on this box show “—” until you choose.',
    perUnit: (p, u) => p + ' per ' + u, zeroYes: 'Yes, it costs nothing', susKeep: 'The numbers are right', susFix: (u) => 'I meant ' + u,
    kWait: 'Waiting for your data', kWaitSub: (n) => n === 1 ? 'One entry to fill in or confirm' : n + ' entries to fill in or confirm', kNoLoss: 'No loss on any channel', kTopNone: 'After the targets',
    incomplete: 'Incomplete: finish the recipe', dishWait: 'Finish this dish’s entries marked in red to see its figures.', allWait: 'This appears once the entries marked in red are done.',
    soldOn: 'Sold on', bag: 'Packaging per order', notSold: 'Not sold',
    sharesBad: (s) => 'Channel shares add up to ' + s + ', not 100%. Sales are not split until this is fixed.', sharesFix: 'Make it 100% at the same proportions',
    sharesNote: 'Each dish’s monthly sales are split across the channels it is sold on by these shares. Prices and costs are entered as you pay them (VAT included where charged). An empty fee box counts as zero, and says so under it.',
    pNote: 'Suggested prices are rounded up to the next riyal, break-even prices to the next halala. “Apply” writes the price on that channel’s menu for this dish only, and the reading updates at once. The maths assumes quantities stay the same after a price change.',
    upFrom: 'above today’s prices', upNow: (m) => 'Margin today ' + m, upApplyR: (u) => 'Raise its prices ' + u + '%', upDone: 'At or above target',
    tBook: 'Supplier prices', bookLead: 'Each ingredient once, at its pack price. Change a price here and every dish that uses it changes, so next month is a price update, not a re-type.',
    bookIng: 'Ingredient', bookPack: 'Pack', bookPrice: 'Pack price now', bookUses: 'Used in', bookPrev: 'Previous price', bookChg: 'Change', bookTwo: 'Two different prices: type the right one to apply it everywhere',
    bookNew: 'Keep today’s prices as last month’s', bookSaved: (d) => 'Previous prices kept from ' + d, bookNewDone: 'Today’s prices kept for next month’s comparison',
    device: 'Your recipes, supplier prices and app contracts are stored only on this device (this browser) and sent nowhere.', forget: 'Erase my restaurant’s data from this device', forgetQ: 'Your menu and prices will be erased from this browser. Continue?', forgot: 'Your data was erased from this device',
    impFill: (l, more) => 'Rows with no dish name were given the dish above them: ' + l.map((x) => '“' + x.dish + '” ' + x.rows.join(', ')).join('; ') + (more ? '; and ' + more + ' more' : '') + '. If one belongs to another dish, write its name in the table and read it again.',
    impSkip: (r, x) => 'Row ' + r + ' “' + x + '” is a total, not a dish, so it was left out.',
    btnImport: 'Paste a whole menu', impT: 'Paste a recipe table or a CSV file', impLead: 'One row per ingredient: dish, hall price, monthly sales, packaging, ingredient, pack price, pack size, pack unit, amount per dish, unit, waste. Copy it from Excel as it is.',
    impRead: 'Read the table', impGo: 'Replace the menu with the table', impTpl: 'CSV template', impDone: (n, g) => n + ' dishes and ' + g + ' ingredients imported. Check anything marked in red.', impCap: (n) => 'The trial imports the first ' + n + ' dishes; the full version imports the whole menu.', impClose: 'Close',
    impWait: 'Answer the questions above and confirm the total before importing.', impCols: { dish: 'Dish', price: 'Hall price', qty: 'Monthly sales', packaging: 'Packaging', labour: 'Labour', ingredient: 'Ingredient', packPrice: 'Pack price', packSize: 'Pack size', packUnit: 'Pack unit', use: 'Amount per dish', unit: 'Unit', waste: 'Waste' },
    impP: { empty: () => 'Paste the table first.', width: (o) => 'Row ' + o.row + ' has ' + o.cells + ' cells and the headings ' + o.width + (o.delim === ',' ? '; commas seem to separate the columns and appear inside numbers too. Copy straight from Excel, or save the file with semicolons.' : '.'),
      noCol: (o, c) => 'No “' + c + '” column found.', text: (o, c) => 'Row ' + o.row + ', “' + c + '”: “' + o.raw + '” is not a number.', neg: (o, c) => 'Row ' + o.row + ', “' + c + '”: a negative number.', pct: (o, c) => 'Row ' + o.row + ', “' + c + '”: a percentage in an amount column.',
      unit: (o, c) => 'Row ' + o.row + ', “' + c + '”: ' + (o.raw ? '“' + o.raw + '” is not a unit I know' : 'the unit is empty') + ' (kg, g, L, ml, pc).', noDish: (o) => 'Row ' + o.row + ': an ingredient with no dish before it.', twice: (o, c) => 'Row ' + o.row + ': “' + o.dish + '” has two values for “' + c + '”: ' + o.a + ' and ' + o.b + '.' },
    btnPL: 'Price list per channel', gPL: 'Export the price list per channel', xSheetPL: 'Price list', xPLNote: 'Prices include VAT, as the guest pays them',
    ownOff: 'Entering your restaurant’s numbers is paused on this page. You can browse the sample menu and every calculation on it.',
    xBE: 'Break-even price', xNA: '—'
  },
  ur: {
    und: 'سمجھا گیا: ', undPick: ' (آپ کا انتخاب)', change: 'بدلیں', zeroed: 'خالی: 0 گنا جاتا ہے', required: 'ضروری',
    askQ: (raw, a, b) => '“' + raw + '” کو دو طرح پڑھا جا سکتا ہے: ' + a + ' یا ' + b + '۔ آپ کا مطلب کون سا ہے؟', askWait: 'اس خانے پر منحصر اعداد آپ کے انتخاب تک “—” دکھائیں گے۔',
    perUnit: (p, u) => p + ' فی ' + u, zeroYes: 'ہاں، اس کی کوئی لاگت نہیں', susKeep: 'اعداد درست ہیں', susFix: (u) => 'میرا مطلب ' + u + ' تھا',
    kWait: 'آپ کے اعداد کا انتظار', kWaitSub: (n) => n === 1 ? 'ایک اندراج مکمل یا تصدیق کرنا ہے' : n + ' اندراجات مکمل یا تصدیق کرنے ہیں', kNoLoss: 'کسی چینل پر نقصان نہیں', kTopNone: 'ہدف لکھنے کے بعد',
    incomplete: 'نامکمل: ترکیب مکمل کریں', dishWait: 'اس ڈش کے سرخ نشان والے اندراجات مکمل کریں تاکہ اس کے اعداد نظر آئیں۔', allWait: 'یہ سرخ نشان والے اندراجات مکمل ہونے کے بعد نظر آئے گا۔',
    soldOn: 'فروخت ہوتی ہے', bag: 'فی آرڈر پیکنگ', notSold: 'فروخت نہیں',
    sharesBad: (s) => 'چینلز کے حصوں کا مجموعہ ' + s + ' ہے، 100% ہونا چاہیے۔ اسے درست کرنے تک فروخت تقسیم نہیں ہوتی۔', sharesFix: 'انہی تناسبوں سے مجموعہ 100% کریں',
    sharesNote: 'ہر ڈش کی ماہانہ فروخت ان چینلز میں جہاں وہ بکتی ہے، ان حصوں کے مطابق بانٹی جاتی ہے۔ قیمتیں اور لاگت ویسے لکھیں جیسے آپ ادا کرتے ہیں (جہاں لگے VAT سمیت)۔ فیس کا خالی خانہ صفر گنا جاتا ہے، اور اس کے نیچے یہ لکھا ہوتا ہے۔',
    pNote: 'تجویز کردہ قیمتیں اگلے پورے ریال تک اور بریک ایون قیمتیں اگلے ہللے تک بڑھا کر دکھائی گئی ہیں۔ “لاگو کریں” صرف اسی ڈش کے لیے اس چینل کے مینو پر قیمت لکھتا ہے، اور تجزیہ فوراً بدل جاتا ہے۔ حساب یہ مانتا ہے کہ قیمت بدلنے کے بعد مقداریں وہی رہتی ہیں۔',
    upFrom: 'آج کی قیمتوں سے زیادہ', upNow: (m) => 'آج کا مارجن ' + m, upApplyR: (u) => 'قیمتیں ' + u + '% بڑھائیں', upDone: 'ہدف پر یا اس سے اوپر',
    tBook: 'سپلائر کی قیمتیں', bookLead: 'ہر جزو ایک بار، اپنے پیک کی قیمت کے ساتھ۔ یہاں قیمت بدلیں تو اسے استعمال کرنے والی ہر ڈش بدل جاتی ہے، یوں اگلا مہینہ صرف قیمتوں کی تازہ کاری ہے۔',
    bookIng: 'جزو', bookPack: 'پیک', bookPrice: 'پیک کی موجودہ قیمت', bookUses: 'استعمال', bookPrev: 'پچھلی قیمت', bookChg: 'تبدیلی', bookTwo: 'دو مختلف قیمتیں: درست قیمت لکھیں تاکہ ہر جگہ لاگو ہو',
    bookNew: 'آج کی قیمتیں پچھلے مہینے کی قیمتوں کے طور پر رکھیں', bookSaved: (d) => 'پچھلی قیمتیں ' + d + ' سے محفوظ ہیں', bookNewDone: 'آج کی قیمتیں اگلے مہینے کے موازنے کے لیے محفوظ ہو گئیں',
    device: 'آپ کی ترکیبیں، سپلائر کی قیمتیں اور ایپس کے معاہدے صرف اسی ڈیوائس (اس براؤزر) میں محفوظ ہیں اور کہیں نہیں بھیجے جاتے۔', forget: 'میرے ریسٹورنٹ کا ڈیٹا اس ڈیوائس سے مٹا دیں', forgetQ: 'آپ کا مینو اور قیمتیں اس براؤزر سے مٹ جائیں گی۔ جاری رکھیں؟', forgot: 'آپ کا ڈیٹا اس ڈیوائس سے مٹ گیا',
    impFill: (l, more) => 'جن قطاروں میں ڈش کا نام نہیں تھا انہیں اوپر والی ڈش کا نام دیا گیا: ' + l.map((x) => '«' + x.dish + '» ' + x.rows.join('، ')).join('؛ ') + (more ? '؛ اور ' + more + ' مزید' : '') + '۔ اگر کوئی قطار کسی اور ڈش کی ہو تو جدول میں اس کا نام لکھ کر دوبارہ پڑھیں۔',
    impSkip: (r, x) => 'قطار ' + r + ' «' + x + '» مجموعہ ہے، ڈش نہیں، اس لیے چھوڑ دی گئی۔',
    btnImport: 'پورا مینو پیسٹ کریں', impT: 'ترکیبوں کی جدول یا CSV فائل پیسٹ کریں', impLead: 'ہر جزو کی ایک قطار: ڈش، ہال کی قیمت، ماہانہ فروخت، پیکنگ، جزو، پیک کی قیمت، پیک کا سائز، پیک کی اکائی، ڈش میں مقدار، اکائی، ضیاع۔ Excel سے جوں کا توں کاپی کریں۔',
    impRead: 'جدول پڑھیں', impGo: 'مینو کو جدول سے بدل دیں', impTpl: 'CSV نمونہ', impDone: (n, g) => n + ' ڈشیں اور ' + g + ' اجزاء درآمد ہو گئے۔ سرخ نشان والی چیزیں دیکھیں۔', impCap: (n) => 'ٹرائل پہلی ' + n + ' ڈشیں درآمد کرتا ہے؛ مکمل ورژن پورا مینو۔', impClose: 'بند کریں',
    impWait: 'درآمد سے پہلے اوپر کے سوالوں کا جواب دیں اور مجموعے کی تصدیق کریں۔', impCols: { dish: 'ڈش', price: 'ہال کی قیمت', qty: 'ماہانہ فروخت', packaging: 'پیکنگ', labour: 'مزدوری', ingredient: 'جزو', packPrice: 'پیک کی قیمت', packSize: 'پیک کا سائز', packUnit: 'پیک کی اکائی', use: 'ڈش میں مقدار', unit: 'اکائی', waste: 'ضیاع' },
    impP: { empty: () => 'پہلے جدول پیسٹ کریں۔', width: (o) => 'قطار ' + o.row + ' میں ' + o.cells + ' خانے ہیں اور عنوانات ' + o.width + (o.delim === ',' ? '؛ لگتا ہے کوما کالم بھی الگ کر رہا ہے اور اعداد میں بھی ہے۔ سیدھا Excel سے کاپی کریں یا فائل سیمی کولن کے ساتھ محفوظ کریں۔' : '۔'),
      noCol: (o, c) => '“' + c + '” کا کالم نہیں ملا۔', text: (o, c) => 'قطار ' + o.row + '، “' + c + '”: “' + o.raw + '” عدد نہیں۔', neg: (o, c) => 'قطار ' + o.row + '، “' + c + '”: منفی عدد۔', pct: (o, c) => 'قطار ' + o.row + '، “' + c + '”: رقم کے کالم میں فیصد۔',
      unit: (o, c) => 'قطار ' + o.row + '، “' + c + '”: ' + (o.raw ? '“' + o.raw + '” نامعلوم اکائی ہے' : 'اکائی خالی ہے') + ' (کلو، گرام، لیٹر، ملی لیٹر، عدد)۔', noDish: (o) => 'قطار ' + o.row + ': جزو جس سے پہلے کوئی ڈش نہیں۔', twice: (o, c) => 'قطار ' + o.row + ': “' + o.dish + '” کی “' + c + '” میں دو قیمتیں ہیں: ' + o.a + ' اور ' + o.b + '۔' },
    btnPL: 'ہر چینل کی قیمتوں کی فہرست', gPL: 'ہر چینل کی قیمتوں کی فہرست ایکسپورٹ کرنا', xSheetPL: 'قیمتوں کی فہرست', xPLNote: 'قیمتیں VAT سمیت، جیسے گاہک ادا کرتا ہے',
    ownOff: 'اس صفحے پر اپنے ریسٹورنٹ کے اعداد لکھنا عارضی طور پر بند ہے۔ آپ نمونہ مینو اور اس کے تمام حساب دیکھ سکتے ہیں۔',
    xBE: 'بریک ایون قیمت', xNA: '—'
  }
};
// v3 page (2026-12-24): empty own menu, every channel can be removed but one, the profit table as cards when it doesn't fit
const X3 = {
  ar: { tOwn: 'بدأ منيو فارغ لمطعمك: الصالة فقط وطبق واحد فارغ، بلا ضريبة ولا أهداف. اكتب أول طبق، وأضف قنواتك من «القنوات والعمولات».',
    addOwn: 'أضف توصيلك الذاتي', addDine: 'أضف الصالة', lastCh: 'تبقى قناة واحدة على الأقل', mxPrice: 'سعر الصالة' },
  en: { tOwn: 'An empty menu for your restaurant: the hall only and one blank dish, no VAT and no targets. Type your first dish, and add your channels under “Channels & fees”.',
    addOwn: 'Add own delivery', addDine: 'Add the hall', lastCh: 'At least one channel stays', mxPrice: 'Hall price' },
  ur: { tOwn: 'آپ کے ریسٹورنٹ کا خالی مینو: صرف ہال اور ایک خالی ڈش، نہ VAT نہ ہدف۔ پہلی ڈش لکھیں، اور اپنے چینلز “چینلز اور فیس” میں شامل کریں۔',
    addOwn: 'اپنی ڈیلیوری شامل کریں', addDine: 'ہال شامل کریں', lastCh: 'کم از کم ایک چینل رہتا ہے', mxPrice: 'ہال کی قیمت' }
};
// v6 (coordinator 2026-12-25, quality's café month): sales pasted, weeks into a month, dated supplier prices, what to change
const X6 = {
  ar: { tSales: 'المبيعات والشهر', tMoves: 'ماذا أغيّر',
    sLead: 'الصق قائمة المبيعات كما هي من Excel أو من تقرير الكاشير أو التطبيق: اسم الطبق وكميته في كل سطر. كل اسم يُربط بطبق من المنيو مرة واحدة، ونتذكره في المرات القادمة.',
    sRead: 'اقرأ القائمة', sPh: 'برجر كلاسيك\t210\nدبل تشيز\t96', sCount: (n, ok, need) => n + ' سطراً: ' + ok + ' مطابقة، ' + need + ' تحتاجك',
    sMatched: 'مطابق', sSaved: 'اسم ربطته سابقاً', sPick: 'اختر الطبق…', sNot: 'ليس في المنيو', sAsk: (raw) => '«' + raw + '» تعني:',
    eNoQty: 'لا كمية فيه', eBadQty: 'الكمية ليست عدداً صحيحاً', eNoName: 'لا اسم فيه', eTotal: 'سطر إجمالي، لا يُضاف',
    sZero: (n) => n === 1 ? 'طبق واحد من المنيو ليس في القائمة: كميته صفر.' : n + ' أطباق من المنيو ليست في القائمة: كميتها صفر.',
    sApplyM: 'طبّق كمبيعات هذا الشهر', sApplyW: 'احفظها كأسبوع يبدأ في', sDone: 'طُبّقت الكميات. يمكنك التراجع.', sWait: 'أجب عن الأسطر التي تحتاجك أولاً.',
    sPeriod: 'فترة الكميات تختارها بجانب خانة المبيعات في الوصفة (طبق/شهر أو طبق/أسبوع).',
    moTitle: 'الشهر من أسابيعه', moLead: 'كل فترة محفوظة تبقى بالمنيو كما كان يوم حفظها: الأسعار والوصفات والقنوات والضريبة، وبأسعار الموردين يوم بدايتها. تعديلك اللاحق لا يغيّرها، وتُعدّ في الشهر الذي تبدأ فيه.', mPick: 'الشهر',
    mWeek: (a, b) => a + ' إلى ' + b, mTotal: 'ربح الشهر من أسابيعه', mDays: (d, m) => 'الأسابيع تغطي ' + d + ' يوماً من ' + m + '.', mGap: (a, b) => 'لا أسبوع محفوظ بين ' + a + ' و' + b + '.',
    mNone: 'لا أسابيع محفوظة بعد. الصق مبيعات أسبوع واحفظها.', mExact: (v) => 'بالضبط ' + v, mDel: 'احذف الأسبوع', mPrices: (list) => list ? 'بسعر يوم بدايته: ' + list : 'بأسعار اليوم',
    vLead: 'ما تستطيع تغييره، مرتباً بالريال على مبيعاتك المكتوبة الآن. الأرقام لا تعد بربح: حين يرتفع السعر قد تقل الطلبات. ولا تُجمع: رفع السعر وإيقاف الطبق جوابان للخسارة نفسها، وارتفاع سعر المكوّن داخل أكثر من طبق.',
    vEnd: (d, ch, a, b) => 'ارفع ' + d + ' على ' + ch + ' من ' + a + ' إلى ' + b, vEndN: (p) => 'تنتهي خسارته، ويربح بعدها ' + p + ' للطبق. قد تقل الطلبات حين يرتفع السعر.',
    vOff: (d, ch) => 'أوقف ' + d + ' على ' + ch, vOffN: (p, q) => 'يخسر ' + p + ' مع كل طبق، على نحو ' + q + ' طبق بحصة القناة. الرقم إن لم يطلبه هؤلاء من قناة أخرى.', vAlt: (g) => 'أو أوقفه على هذه القناة: ' + g + '. الرفع يبقيه على التطبيق، والإيقاف لا يعطي هذا إلا إن لم يطلبه أحد من قناة أخرى.',
    vRise: (g) => 'ارتفاع سعر ' + g, vCost: (v) => 'يكلّفك ' + v, vRiseN: (a, b, u, d) => 'من ' + a + ' إلى ' + b + ' ' + u + (d ? ' منذ ' + d : '') + '. هذا ما تدفعه الآن على الكميات الحالية: فاوض المورد أو بدّله أو راجع الكمية في الطبق.', vPack: (n, u) => 'للعبوة ' + n + '\u00a0' + u,
    vNone: 'لا خطوة تزيد ربحك على هذه الأرقام: لا طبق يخسر، ولا سعر مورد ارتفع منذ آخر تاريخ.', vWait: 'أكمل الأرقام الناقصة أولاً، ثم تظهر الخطوات.', vPer: ' شهرياً', vOr: 'أو',
    bChg: 'تغيّر السعر', bFrom: 'من تاريخ', bNew: 'السعر الجديد', bSave: 'احفظ', bLogged: (d, a) => 'منذ ' + d + ' (كان ' + a + ')' },
  en: { tSales: 'Sales & month', tMoves: 'What to change',
    sLead: 'Paste your sales list as it is, from Excel, your till report or an app: a dish and its quantity on each line. Each name is placed on a dish of your menu once, and remembered next time.',
    sRead: 'Read the list', sPh: 'Classic burger\t210\nDouble cheese\t96', sCount: (n, ok, need) => n + ' lines: ' + ok + ' matched, ' + need + ' need you',
    sMatched: 'matched', sSaved: 'a name you placed before', sPick: 'Pick the dish…', sNot: 'Not on the menu', sAsk: (raw) => '“' + raw + '” means:',
    eNoQty: 'no quantity', eBadQty: 'not a whole number', eNoName: 'no name', eTotal: 'a total line, not added',
    sZero: (n) => n === 1 ? 'One dish of the menu is not on the list: its quantity is zero.' : n + ' dishes of the menu are not on the list: their quantity is zero.',
    sApplyM: 'Use as this month’s sales', sApplyW: 'Save as the week starting', sDone: 'Quantities applied. You can undo.', sWait: 'Answer the lines that need you first.',
    sPeriod: 'You choose the period beside the sales box in the recipe (per month or per week).',
    moTitle: 'The month from its weeks', moLead: 'Each saved period keeps the menu as it was the day you saved it: prices, recipes, channels and VAT, with the supplier prices of its first day. Later edits never change it, and it counts in the month it starts in.', mPick: 'Month',
    mWeek: (a, b) => a + ' to ' + b, mTotal: 'Month’s profit from its weeks', mDays: (d, m) => 'The weeks cover ' + d + ' days of ' + m + '.', mGap: (a, b) => 'No saved week between ' + a + ' and ' + b + '.',
    mNone: 'No saved weeks yet. Paste a week’s sales and save it.', mExact: (v) => 'exactly ' + v, mDel: 'Delete the week', mPrices: (list) => list ? 'at its first day’s price: ' + list : 'with today’s prices',
    vLead: 'What you can change, ranked in riyals on the sales you have typed now. The figures promise nothing: when a price rises, orders can fall. They do not add up: raising a price and stopping a dish are two answers to the same loss, and an ingredient’s rise sits inside several dishes.',
    vEnd: (d, ch, a, b) => 'Raise ' + d + ' on ' + ch + ' from ' + a + ' to ' + b, vEndN: (p) => 'The loss ends; it makes ' + p + ' a dish after. Orders can fall when a price rises.',
    vOff: (d, ch) => 'Take ' + d + ' off ' + ch, vOffN: (p, q) => 'It loses ' + p + ' a dish, on about ' + q + ' dishes by the channel’s share. The figure holds if those customers do not order it elsewhere.', vAlt: (g) => 'Or take it off this channel: ' + g + '. Raising keeps it on the app; stopping gives this only if nobody orders it elsewhere.',
    vRise: (g) => 'The rise in ' + g, vCost: (v) => 'Costs you ' + v, vRiseN: (a, b, u, d) => 'From ' + a + ' to ' + b + ' ' + u + (d ? ' since ' + d : '') + '. This is what you pay now at today’s quantities: negotiate, switch supplier, or check the amount per dish.', vPack: (n, u) => 'for a pack of ' + n + '\u00a0' + u,
    vNone: 'No step raises your profit on these figures: no dish loses money, and no supplier price rose since the last date.', vWait: 'Fill in the missing figures first; then the steps appear.', vPer: ' a month', vOr: 'or',
    bChg: 'Price changed', bFrom: 'From', bNew: 'New price', bSave: 'Save', bLogged: (d, a) => 'since ' + d + ' (was ' + a + ')' },
  ur: { tSales: 'فروخت اور مہینہ', tMoves: 'کیا بدلوں',
    sLead: 'اپنی فروخت کی فہرست جوں کی توں پیسٹ کریں، Excel، کیشیئر رپورٹ یا ایپ سے: ہر سطر میں ڈش اور اس کی مقدار۔ ہر نام ایک بار مینو کی ڈش سے جوڑا جاتا ہے، اور اگلی بار یاد رہتا ہے۔',
    sRead: 'فہرست پڑھیں', sPh: 'کلاسک برگر\t210', sCount: (n, ok, need) => n + ' سطریں: ' + ok + ' ملتی ہیں، ' + need + ' کو آپ کی ضرورت',
    sMatched: 'ملتی ہے', sSaved: 'پہلے جوڑا گیا نام', sPick: 'ڈش چنیں…', sNot: 'مینو میں نہیں', sAsk: (raw) => '«' + raw + '» کا مطلب:',
    eNoQty: 'مقدار نہیں', eBadQty: 'پورا عدد نہیں', eNoName: 'نام نہیں', eTotal: 'کل کی سطر، شامل نہیں',
    sZero: (n) => n + ' ڈشیں فہرست میں نہیں: ان کی مقدار صفر۔',
    sApplyM: 'اس مہینے کی فروخت کے طور پر لگائیں', sApplyW: 'ہفتے کے طور پر محفوظ کریں جو شروع ہوتا ہے', sDone: 'مقداریں لگ گئیں۔ واپس کر سکتے ہیں۔', sWait: 'پہلے ان سطروں کا جواب دیں جنہیں آپ کی ضرورت ہے۔',
    sPeriod: 'مدت آپ ترکیب میں فروخت کے خانے کے ساتھ چنتے ہیں (ماہانہ یا ہفتہ وار)۔',
    moTitle: 'ہفتوں سے مہینہ', moLead: 'ہر محفوظ مدت اسی مینو پر رہتی ہے جو محفوظ کرنے کے دن تھا: قیمتیں، ترکیبیں، چینلز اور VAT، اور اپنے پہلے دن کی سپلائر قیمتیں۔ بعد کی تبدیلی اسے نہیں بدلتی، اور یہ اسی مہینے میں گنی جاتی ہے جس میں شروع ہو۔', mPick: 'مہینہ',
    mWeek: (a, b) => a + ' سے ' + b, mTotal: 'ہفتوں سے مہینے کا منافع', mDays: (d, m) => 'ہفتے ' + m + ' میں سے ' + d + ' دن کا احاطہ کرتے ہیں۔', mGap: (a, b) => a + ' اور ' + b + ' کے درمیان کوئی ہفتہ محفوظ نہیں۔',
    mNone: 'ابھی کوئی ہفتہ محفوظ نہیں۔ ایک ہفتے کی فروخت پیسٹ کر کے محفوظ کریں۔', mExact: (v) => 'ٹھیک ' + v, mDel: 'ہفتہ حذف کریں', mPrices: (list) => list ? 'پہلے دن کی قیمت پر: ' + list : 'آج کی قیمتوں پر',
    vLead: 'جو آپ بدل سکتے ہیں، ابھی لکھی فروخت پر ریال کے حساب سے ترتیب میں۔ یہ اعداد منافع کا وعدہ نہیں: قیمت بڑھے تو آرڈر کم ہو سکتے ہیں۔ اور انہیں جوڑا نہیں جاتا: قیمت بڑھانا اور ڈش روکنا ایک ہی نقصان کے دو جواب ہیں، اور جزو کی قیمت کئی ڈشوں میں ہے۔',
    vEnd: (d, ch, a, b) => ch + ' پر ' + d + ' کی قیمت ' + a + ' سے ' + b + ' کریں', vEndN: (p) => 'نقصان ختم، اس کے بعد فی ڈش ' + p + ' منافع۔ قیمت بڑھے تو آرڈر کم ہو سکتے ہیں۔',
    vOff: (d, ch) => ch + ' سے ' + d + ' ہٹائیں', vOffN: (p, q) => 'فی ڈش ' + p + ' نقصان، چینل کے حصے سے تقریباً ' + q + ' ڈشوں پر۔ یہ عدد تب ہے جب یہ گاہک کہیں اور سے نہ منگوائیں۔', vAlt: (g) => 'یا اسے اس چینل سے ہٹائیں: ' + g + '۔ قیمت بڑھانے سے ڈش ایپ پر رہتی ہے؛ ہٹانے سے یہ تبھی ملتا ہے جب کوئی کہیں اور سے نہ منگوائے۔',
    vRise: (g) => g + ' کی قیمت میں اضافہ', vCost: (v) => 'آپ کو پڑتا ہے ' + v, vRiseN: (a, b, u, d) => a + ' سے ' + b + ' ' + u + (d ? '، ' + d + ' سے' : '') + '۔ موجودہ مقداروں پر یہ آپ ابھی ادا کر رہے ہیں: سپلائر سے بات کریں، بدلیں، یا ڈش میں مقدار دیکھیں۔', vPack: (n, u) => n + '\u00a0' + u + ' کے پیک کی',
    vNone: 'ان اعداد پر کوئی قدم منافع نہیں بڑھاتا: کوئی ڈش نقصان میں نہیں، اور آخری تاریخ سے کوئی قیمت نہیں بڑھی۔', vWait: 'پہلے کمی والے اعداد پورے کریں؛ پھر قدم دکھیں گے۔', vPer: ' ماہانہ', vOr: 'یا',
    bChg: 'قیمت بدلی', bFrom: 'تاریخ سے', bNew: 'نئی قیمت', bSave: 'محفوظ کریں', bLogged: (d, a) => d + ' سے (پہلے ' + a + ')' }
};

// v7 (quality's café month, 2026-12-25): periods with the owner's own dates, and more kinds of move
const dayW = { ar: (n) => n === 1 ? 'يوم واحد' : n === 2 ? 'يومان' : n <= 10 ? n + ' أيام' : n + ' يوماً', en: (n) => n + (n === 1 ? ' day' : ' days'), ur: (n) => n + ' دن' };
const X7 = {
  ar: { sDates: 'تاريخ القائمة، لتُحفظ في الشهر', sFrom: 'من', sTo: 'إلى', bSaveP: 'احفظ الفترة', sApplyOnly: 'طبّق على الوصفة فقط، بلا تاريخ',
    sOverlap: (list) => 'هذه الأيام محفوظة من قبل: ' + list + '. غيّر التاريخين أو احذف تلك الفترة من الشهر.', sBadRange: 'تاريخ النهاية قبل البداية.',
    sKept: (n, per) => 'حُفظت الفترة (' + dayW.ar(n) + '). كميات الوصفة بقيت كما هي لأنها كميات ' + per + '.', sDoneP: (n) => 'حُفظت الفترة (' + dayW.ar(n) + ') وطُبّقت كمياتها على الوصفة. يمكنك التراجع.', perM: 'شهر', perW: 'أسبوع',
    moTitle: 'الشهر من فتراته', moLead: 'كل فترة محفوظة تُحسب بأسعار الموردين يوم بدايتها، وتُعدّ في الشهر الذي تبدأ فيه. لا تُحفظ فترتان على اليوم نفسه.',
    mWeek: (a, b, n) => a + ' إلى ' + b + ' (' + dayW.ar(n) + ')', mTotal: 'ربح الشهر من فتراته', mDays: (d, m) => 'الفترات تغطي ' + dayW.ar(d) + ' من ' + m + '.', mGap: (a, b) => 'لا فترة محفوظة بين ' + a + ' و' + b + '.',
    mNone: 'لا فترات محفوظة بعد. الصق مبيعات فترة واكتب تاريخيها.', mDel: 'احذف الفترة',
    mInside: (g, a, b, d) => 'تغيّر سعر ' + g + ' من ' + a + ' إلى ' + b + ' في ' + d + ' داخل هذه الفترة، وحُسبت كلها بسعر ' + a + '. لتحسب كل جزء بسعره، احذفها واحفظ قائمة كل جزء وحدها: إلى ما قبل ' + d + '، ومن ' + d + '.',
    mHeld: (d) => 'محفوظة كما كانت يوم ' + d + '، ولا يغيّرها تعديلك اللاحق.', mLegacy: 'حُفظت قبل أن يحفظ الأداة المنيو مع الفترة، فلا سجل لأسعارها يومها: تُحسب بمنيو اليوم، وقد تختلف عما رأيته حين حفظتها. احذفها واحفظها من جديد إن أردت تثبيتها.', mOverlap: (a, b, c, d) => 'الفترة ' + a + ' إلى ' + b + ' تشترك في أيام مع الفترة ' + c + ' إلى ' + d + '. لا أجمع الشهر حتى تحذف إحداهما، كي لا يُحسب يوم مرتين.',
    mSpill: (n, m) => 'فترة تمتد ' + dayW.ar(n) + ' بعد نهاية الشهر، وربحها كله محسوب في ' + m + '.',
    vLead: 'ما تستطيع تغييره، مرتباً بالريال على مبيعاتك المكتوبة الآن. الأرقام لا تعد بربح: حين يرتفع السعر قد تقل الطلبات. ولا تُجمع: رفع السعر وإيقاف الطبق جوابان للخسارة نفسها، ورفع كل أسعار تطبيق يشمل رفع أطباقه وحدها، وارتفاع سعر المكوّن داخل أكثر من طبق.',
    vPromo: (ch) => 'الخصومات التي تموّلها على ' + ch, vPromoN: (p) => 'تموّل ' + p + ' من سعر كل طلب. هذا ما تأخذه من ربحك على الطلبات الحالية: قلّلها أو أوقفها إن لم تجلب طلبات جديدة. قد تقل الطلبات بدونها.',
    vPackT: (ch) => 'التغليف على ' + ch, vPackN: (r, o) => 'على نحو ' + o + (+String(o).replace(/\D/g, '') <= 10 ? ' طلبات' : ' طلباً') + '. كل ريال أقل في تغليف الطلب يبقي لك ' + r + '.',
    vAppRise: (ch, p) => 'ارفع كل أسعار ' + ch + ' ' + p, vAppRiseN: (n) => 'أصغر نسبة واحدة تنهي الخسارة في ' + n + (n <= 10 ? ' أطباق' : ' طبقاً') + ' تخسر عليه. قد تقل الطلبات حين يرتفع السعر.',
    vHall: (d, a, b) => 'ارفع سعر ' + d + ' في الصالة من ' + a + ' إلى ' + b, vHallN: (f, t) => 'تكلفة طعامه ' + f + ' من سعره، وهدفك ' + t + '. بهذا السعر يصل إلى الهدف، وأسعار التطبيقات كما هي. قد تقل الطلبات حين يرتفع السعر.',
    vPush: (d) => 'روّج ' + d, vPlate: (v) => v + ' للطبق', vPushN: (g) => 'من أكثر أطباقك ربحاً للطبق، في المتوسط على قنواته. كل 10 أطباق إضافية منه تضيف ' + g + '.',
    vMore: (n) => 'اعرض الباقي (' + n + ')', vLess: 'اعرض أقل', vPushH: 'أطباق تستحق الترويج',
    stMonth: (v) => 'ربح المنيو شهرياً ' + v, stDish: (d, v) => d + ': يبقى ' + v + ' للطبق في المتوسط', stWait: 'أكمل الأرقام الناقصة ليظهر الربح', stLoss: (d, v) => d + ': يخسر ' + v + ' للطبق في المتوسط',
    fNote: 'أشهرك المحفوظة ومنيوك باقية في هذا المتصفح فقط حتى تحفظها في ملف. احفظ الملف لتفتحها على جهاز آخر أو بعد مسح المتصفح.', fSave: 'احفظ في ملف', fLoad: 'افتح ملفاً محفوظاً',
    fSaved: (n) => 'حُفظ الملف: المنيو وفترات تغطي ' + dayW.ar(n) + '.', fLoaded: (n) => 'فُتح الملف: المنيو و' + n + ' فترة محفوظة. يمكنك التراجع.', fBad: 'هذا ليس ملفاً محفوظاً من ربح المنيو، ولم يتغير شيء.', fOverlap: 'في الملف فترتان تشتركان في أيام، فلم أفتحه كي لا يُحسب يوم مرتين. لم يتغير شيء.' },
  en: { sDates: 'Dates of the list, to keep it in the month', sFrom: 'From', sTo: 'To', bSaveP: 'Save the period', sApplyOnly: 'Use in the recipe only, with no dates',
    sOverlap: (list) => 'These days are already saved: ' + list + '. Change the dates or delete that period from the month.', sBadRange: 'The end is before the start.',
    sKept: (n, per) => 'Period saved (' + dayW.en(n) + '). The recipe’s quantities stay as they are, since they are per ' + per + '.', sDoneP: (n) => 'Period saved (' + dayW.en(n) + ') and its quantities used in the recipe. You can undo.', perM: 'month', perW: 'week',
    moTitle: 'The month from its periods', moLead: 'Each saved period is priced with the supplier prices of its first day, and counts in the month it starts in. No two periods are saved on the same day.',
    mWeek: (a, b, n) => a + ' to ' + b + ' (' + dayW.en(n) + ')', mTotal: 'Month’s profit from its periods', mDays: (d, m) => 'The periods cover ' + dayW.en(d) + ' of ' + m + '.', mGap: (a, b) => 'No saved period between ' + a + ' and ' + b + '.',
    mNone: 'No saved periods yet. Paste a period’s sales and type its dates.', mDel: 'Delete the period',
    mInside: (g, a, b, d) => g + ' went from ' + a + ' to ' + b + ' on ' + d + ', inside this period; all of it is priced at ' + a + '. To price each part at its own price, delete it and save each part’s list on its own: up to the day before ' + d + ', and from ' + d + '.',
    mHeld: (d) => 'Kept as it was on ' + d + '; later edits do not change it.', mLegacy: 'Saved before the tool kept the menu with each period, so there is no record of its prices that day: it is counted with today’s menu and may differ from what you saw when you saved it. Delete it and save it again to fix it.', mOverlap: (a, b, c, d) => 'The period ' + a + ' to ' + b + ' shares days with ' + c + ' to ' + d + '. The month has no total until you delete one, so no day counts twice.',
    mSpill: (n, m) => 'A period runs ' + dayW.en(n) + ' past the month’s end; all its profit counts in ' + m + '.',
    vLead: 'What you can change, ranked in riyals on the sales you have typed now. The figures promise nothing: when a price rises, orders can fall. They do not add up: raising a price and stopping a dish are two answers to the same loss, raising a whole app includes raising its single dishes, and an ingredient’s rise sits inside several dishes.',
    vPromo: (ch) => 'The discounts you fund on ' + ch, vPromoN: (p) => 'You fund ' + p + ' of each order’s price. This is what they take from your profit on today’s orders: cut or stop them if they bring no new orders. Orders can fall without them.',
    vPackT: (ch) => 'Packaging on ' + ch, vPackN: (r, o) => 'On about ' + o + ' orders. Each riyal less per order’s packaging keeps ' + r + '.',
    vAppRise: (ch, p) => 'Raise every price on ' + ch + ' by ' + p, vAppRiseN: (n) => 'The smallest single rise that ends the loss on its ' + n + ' losing dishes. Orders can fall when a price rises.',
    vHall: (d, a, b) => 'Raise ' + d + ' in the hall from ' + a + ' to ' + b, vHallN: (f, t) => 'Its food cost is ' + f + ' of its price; your target is ' + t + '. This price reaches the target; app prices stay as they are. Orders can fall when a price rises.',
    vPush: (d) => 'Push ' + d, vPlate: (v) => v + ' a dish', vPushN: (g) => 'One of your most profitable dishes per plate, on average over its channels. Each 10 more sold adds ' + g + '.',
    vMore: (n) => 'Show the rest (' + n + ')', vLess: 'Show fewer', vPushH: 'Dishes worth pushing',
    stMonth: (v) => 'Menu profit a month ' + v, stDish: (d, v) => d + ': keeps ' + v + ' a dish on average', stWait: 'Fill in the missing figures to see the profit', stLoss: (d, v) => d + ': loses ' + v + ' a dish on average',
    fNote: 'Your saved months and your menu stay in this browser only until you save them to a file. Save the file to open them on another device or after clearing the browser.', fSave: 'Save to a file', fLoad: 'Open a saved file',
    fSaved: (n) => 'File saved: the menu and ' + dayW.en(n) + ' of periods.', fLoaded: (n) => 'File opened: the menu and ' + n + (n === 1 ? ' saved period' : ' saved periods') + '. You can undo.', fBad: 'This is not a file saved from Menu Profit; nothing changed.', fOverlap: 'Two periods in the file share days, so it was not opened: no day may count twice. Nothing changed.' },
  ur: { sDates: 'فہرست کی تاریخیں، تاکہ مہینے میں محفوظ ہو', sFrom: 'سے', sTo: 'تک', bSaveP: 'مدت محفوظ کریں', sApplyOnly: 'صرف ترکیب میں لگائیں، بغیر تاریخ',
    sOverlap: (list) => 'یہ دن پہلے سے محفوظ ہیں: ' + list + '۔ تاریخیں بدلیں یا وہ مدت مہینے سے حذف کریں۔', sBadRange: 'اختتام کی تاریخ آغاز سے پہلے ہے۔',
    sKept: (n, per) => 'مدت محفوظ ہو گئی (' + dayW.ur(n) + ')۔ ترکیب کی مقداریں ویسی ہی رہیں کیونکہ وہ فی ' + per + ' ہیں۔', sDoneP: (n) => 'مدت محفوظ ہو گئی (' + dayW.ur(n) + ') اور اس کی مقداریں ترکیب میں لگ گئیں۔ واپس کر سکتے ہیں۔', perM: 'مہینہ', perW: 'ہفتہ',
    moTitle: 'مدتوں سے مہینہ', moLead: 'ہر محفوظ مدت اپنے پہلے دن کی سپلائر قیمتوں پر گنی جاتی ہے، اور اسی مہینے میں جس میں شروع ہو۔ ایک ہی دن پر دو مدتیں محفوظ نہیں ہوتیں۔',
    mWeek: (a, b, n) => a + ' سے ' + b + ' (' + dayW.ur(n) + ')', mTotal: 'مدتوں سے مہینے کا منافع', mDays: (d, m) => 'مدتیں ' + m + ' میں سے ' + dayW.ur(d) + ' کا احاطہ کرتی ہیں۔', mGap: (a, b) => a + ' اور ' + b + ' کے درمیان کوئی مدت محفوظ نہیں۔',
    mNone: 'ابھی کوئی مدت محفوظ نہیں۔ ایک مدت کی فروخت پیسٹ کریں اور تاریخیں لکھیں۔', mDel: 'مدت حذف کریں',
    mInside: (g, a, b, d) => g + ' کی قیمت ' + d + ' کو ' + a + ' سے ' + b + ' ہوئی، اسی مدت کے اندر؛ پوری مدت ' + a + ' پر گنی گئی۔ ہر حصہ اپنی قیمت پر گننے کے لیے اسے حذف کریں اور ہر حصے کی فہرست الگ محفوظ کریں: ' + d + ' سے پہلے تک، اور ' + d + ' سے۔',
    mHeld: (d) => d + ' کو جیسی تھی ویسی محفوظ؛ بعد کی تبدیلی اسے نہیں بدلتی۔', mLegacy: 'یہ اس سے پہلے محفوظ ہوئی جب ٹول ہر مدت کے ساتھ مینو رکھتا تھا، اس لیے اس دن کی قیمتوں کا ریکارڈ نہیں: یہ آج کے مینو سے گنی جاتی ہے اور محفوظ کرتے وقت دیکھے گئے سے مختلف ہو سکتی ہے۔ ٹھیک کرنے کے لیے اسے حذف کر کے دوبارہ محفوظ کریں۔', mOverlap: (a, b, c, d) => 'مدت ' + a + ' سے ' + b + ' کے کچھ دن ' + c + ' سے ' + d + ' والی مدت میں بھی ہیں۔ ایک حذف کرنے تک مہینے کا کل نہیں، تاکہ کوئی دن دو بار نہ گنا جائے۔',
    mSpill: (n, m) => 'ایک مدت مہینے کے بعد ' + dayW.ur(n) + ' چلتی ہے؛ اس کا پورا منافع ' + m + ' میں گنا گیا۔',
    vLead: 'جو آپ بدل سکتے ہیں، ابھی لکھی فروخت پر ریال کے حساب سے ترتیب میں۔ یہ اعداد منافع کا وعدہ نہیں: قیمت بڑھے تو آرڈر کم ہو سکتے ہیں۔ اور انہیں جوڑا نہیں جاتا: قیمت بڑھانا اور ڈش روکنا ایک ہی نقصان کے دو جواب ہیں، پوری ایپ کی قیمتیں بڑھانے میں اس کی الگ ڈشیں شامل ہیں، اور جزو کی قیمت کئی ڈشوں میں ہے۔',
    vPromo: (ch) => ch + ' پر آپ کے دیے ڈسکاؤنٹ', vPromoN: (p) => 'آپ ہر آرڈر کی قیمت کا ' + p + ' دیتے ہیں۔ موجودہ آرڈروں پر یہ آپ کے منافع سے اتنا لیتے ہیں: نئے آرڈر نہ لائیں تو کم یا بند کریں۔ ان کے بغیر آرڈر کم ہو سکتے ہیں۔',
    vPackT: (ch) => ch + ' پر پیکنگ', vPackN: (r, o) => 'تقریباً ' + o + ' آرڈروں پر۔ فی آرڈر پیکنگ میں ہر ریال کمی ' + r + ' بچاتی ہے۔',
    vAppRise: (ch, p) => ch + ' کی ہر قیمت ' + p + ' بڑھائیں', vAppRiseN: (n) => 'سب سے چھوٹا ایک اضافہ جو اس کی ' + n + ' نقصان والی ڈشوں کا نقصان ختم کرے۔ قیمت بڑھے تو آرڈر کم ہو سکتے ہیں۔',
    vHall: (d, a, b) => 'ہال میں ' + d + ' کی قیمت ' + a + ' سے ' + b + ' کریں', vHallN: (f, t) => 'اس کی فوڈ کاسٹ قیمت کا ' + f + ' ہے؛ آپ کا ہدف ' + t + '۔ اس قیمت پر ہدف پورا ہوتا ہے، ایپ کی قیمتیں ویسی ہی۔ قیمت بڑھے تو آرڈر کم ہو سکتے ہیں۔',
    vPush: (d) => d + ' کو آگے بڑھائیں', vPlate: (v) => 'فی ڈش ' + v, vPushN: (g) => 'فی ڈش سب سے زیادہ منافع والی ڈشوں میں، اپنے چینلز پر اوسطاً۔ ہر 10 مزید ڈشیں ' + g + ' جوڑتی ہیں۔',
    vMore: (n) => 'باقی دکھائیں (' + n + ')', vLess: 'کم دکھائیں', vPushH: 'آگے بڑھانے کے لائق ڈشیں',
    stMonth: (v) => 'مینو کا ماہانہ منافع ' + v, stDish: (d, v) => d + ': اوسطاً فی ڈش ' + v + ' بچتا ہے', stWait: 'منافع دیکھنے کے لیے کمی والے اعداد پورے کریں', stLoss: (d, v) => d + ': اوسطاً فی ڈش ' + v + ' نقصان',
    fNote: 'آپ کے محفوظ مہینے اور مینو صرف اسی براؤزر میں ہیں جب تک آپ انہیں فائل میں محفوظ نہ کریں۔ دوسرے آلے پر یا براؤزر صاف کرنے کے بعد کھولنے کے لیے فائل محفوظ کریں۔', fSave: 'فائل میں محفوظ کریں', fLoad: 'محفوظ فائل کھولیں',
    fSaved: (n) => 'فائل محفوظ ہو گئی: مینو اور ' + dayW.ur(n) + ' کی مدتیں۔', fLoaded: (n) => 'فائل کھل گئی: مینو اور ' + n + ' محفوظ مدتیں۔ واپس کر سکتے ہیں۔', fBad: 'یہ مینو کا منافع سے محفوظ فائل نہیں؛ کچھ نہیں بدلا۔', fOverlap: 'فائل میں دو مدتوں کے کچھ دن ایک ہی ہیں، اس لیے نہیں کھولی گئی: کوئی دن دو بار نہیں گنا جا سکتا۔ کچھ نہیں بدلا۔' }
};
Object.keys(X).forEach((l) => Object.assign(D[l], X[l], X3[l], X6[l], X7[l]));
D.ar.perAria = 'المبيعات المكتوبة عن شهر أم أسبوع'; D.en.perAria = 'Sales typed for a month or a week'; D.ur.perAria = 'لکھی گئی فروخت مہینے کی ہے یا ہفتے کی';
DK.init(P, D);

/* ---------- state (kept only in this browser) ---------- */
const clone = (o) => JSON.parse(JSON.stringify(o));
function fresh() { const m = E.sample(); m.mode = 'sample'; return m; }
const isClosed = () => document.documentElement.getAttribute('data-own') === 'closed';
let S = fresh(), prev = null, sel = 0, tab = 'recipe', measure = 'true', closed = isClosed();
let imp = { text: '', picks: {}, confirmed: null, res: null };
{
  const saved = closed ? null : DK.load('draft', null);
  if (saved && (saved.v === 1 || saved.v === 2) && saved.S && Array.isArray(saved.S.dishes) && Array.isArray(saved.S.channels)) { S = E.withIds(saved.S); sel = Math.min(saved.sel || 0, Math.max(S.dishes.length - 1, 0)); }
}
let saveTimer; function persist() { if (closed) return; clearTimeout(saveTimer); saveTimer = setTimeout(() => DK.save('draft', { v: 2, S: S, sel: sel }), 300); }

/* ---------- helpers ---------- */
const NOT_PERIOD = new Set(['bookLead', 'bookNew', 'bookNewDone', 'moTitle', 'moLead', 'mPick', 'mTotal', 'mDays', 'mGap', 'mNone', 'mWeek', 'sPeriod', 'bLogged', 'bChg', 'bFrom', 'sKept', 'sDoneP', 'mInside', 'mSpill', 'mDays', 'sDates', 'sOverlap', 'fNote', 'fSaved', 'fLoaded']); // the price book's «last month» is a real month
const $ = DK.$, esc = DK.esc, L = () => DK.lang, T = (k, ...a) => { const t = DK.t(k, ...a); return S && S.period === 'week' && !NOT_PERIOD.has(k) ? E.weekly(L(), t) : t; };
const nm = (x) => E.name(x, L());
const M = (n, d) => E.money(L(), n, d);
const pc = (x, d) => E.pct(x, d);
const val = (v) => v === null || v === undefined ? '' : String(v);
const ET = () => E.txtFor(L(), S);
const CLS_COLOR = { star: '#2ED3C6', workhorse: '#7FB2FF', puzzle: '#FFC857', dead: '#FF7A7A' };
// Lines the engine shows net of VAT when the restaurant is VAT-registered (the input VAT is reclaimed), and the fee lines it shows with VAT added
// on top when it is not (a rate typed before VAT). The card names each, so the printed lines add up to the profit for a reader with a calculator.
const EXVAT = ['food', 'packaging', 'commission', 'payment'], INCVAT = ['commission', 'payment'];
const cutName = (key, label) => T(label) + (N.vatRegistered ? (EXVAT.includes(key) ? T('exVat') : '') : (INCVAT.includes(key) ? T('incVat') : ''));
const CUTS = [['vat', 'cutVat', '#28507A'], ['food', 'cutFood', '#7FB2FF'], ['packaging', 'cutPack', '#9DB3C8'], ['labour', 'cutLab', '#4E7BA6'], ['commission', 'cutComm', '#FF9F7A'], ['promo', 'cutPromo', '#FFC857'], ['payment', 'cutPay', '#B8E986'], ['delivery', 'cutDel', '#5AE0A8']];
const ICON_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
function chById(id) { return S.channels.find((c) => c.id === id); }
const dkey = (i) => S.dishes[i].id || '#' + i;
const pDish = (i, f) => dkey(i) + '.' + f;
const pIng = (i, j, f) => dkey(i) + '.' + (S.dishes[i].ingredients[j].id || '#' + j) + '.' + f;
const pCh = (id, f) => 'c:' + id + '.' + f;
let O = null, A = null, R = null, N = null, byPath = {};
function compute() {
  O = E.evaluate(S, L()); A = O.A; R = O.R; N = R.N; byPath = {};
  R.issues.forEach((it) => { (byPath[it.path] = byPath[it.path] || []).push(it); });
}
const ready = () => R.ready.total;
function tone(p, price) { if (p === null) return ''; if (E.halala(p) <= -0.01) return 'neg'; const m = price > 0 ? p / price : 0; return m < 0.08 ? 'low' : m < 0.25 ? 'mid' : 'hi'; }
function fcTone(fc) { if (fc === null || fc === undefined || !R.ready.fc) return ''; const t = N.targetFc / 100; return fc > t + 0.05 ? 'bad' : fc > t + 0.01 ? 'warn' : 'good'; }
const isPctKind = (k) => k === 'pct' || k === 'waste' || k === 'uplift' || k === 'target';

/* ---------- every box: the number as understood, a question when it reads two ways, the reason when it can't be used ---------- */
function box(path, value, attrs) { return '<input data-path="' + esc(path) + '" inputmode="decimal" value="' + esc(val(value)) + '"' + (attrs || '') + '>'; }
const after = (path) => '<small class="und" data-und="' + esc(path) + '" hidden></small><div class="ask" data-askp="' + esc(path) + '" role="group" hidden></div>';
let bookPaths = {};
const realPath = (path) => path.indexOf('book:') === 0 ? (bookPaths[path] || [])[0] : path;
function paintField(path, u, a, inp) {
  if (u === undefined) { u = document.querySelector('[data-und="' + CSS.escape(path) + '"]'); a = document.querySelector('[data-askp="' + CSS.escape(path) + '"]'); inp = document.querySelector('input[data-path="' + CSS.escape(path) + '"]'); }
  if (!u || !a) return;
  const fp = realPath(path), f = R.fields[fp], iss = byPath[fp] || [], sx = f && isPctKind(f.kind) ? '%' : '';
  const bad = iss.some((x) => x.type === 'missing' || x.type === 'err' || x.type === 'ask');
  if (inp) inp.setAttribute('aria-invalid', bad ? 'true' : 'false');
  if (f && f.ask) {
    u.hidden = true; a.hidden = false;
    const da = E.plain(f.ask.dot) + sx, ca = E.plain(f.ask.comma) + sx, k = L() + '|' + f.raw;
    if (a.dataset.k !== k) { a.dataset.k = k; a.innerHTML = '<p>' + esc(T('askQ', String(f.raw).trim(), da, ca)) + '</p><div class="opts"><button type="button" class="sm" data-pick="dot" data-pp="' + esc(path) + '">' + esc(da) + '</button><button type="button" class="sm" data-pick="comma" data-pp="' + esc(path) + '">' + esc(ca) + '</button></div><p class="w">' + esc(T('askWait')) + '</p>'; }
    return;
  }
  a.hidden = true; a.dataset.k = '';
  let txt = '', cls = '';
  if (f && f.err) { txt = ET().E[f.err] || f.err; cls = 'bad'; }
  else if (iss.some((x) => x.type === 'missing')) { txt = T('required'); cls = 'bad'; }
  else if (f && f.value !== undefined && !f.empty) {
    const typed = String(f.raw).replace(/[%٪]/g, '').trim(), shown = E.plain(f.value);
    if (typeof f.raw !== 'number' && typed !== shown && typed !== String(f.value)) txt = T('und') + shown + sx;
    if (f.picked) txt = T('und') + shown + sx + T('undPick');
  } else if (f && f.zeroed) txt = T('zeroed');
  if (u.dataset.k !== L() + '|' + txt + '|' + cls) {
    u.dataset.k = L() + '|' + txt + '|' + cls; u.className = 'und' + (cls ? ' ' + cls : ''); u.textContent = txt;
    if (f && f.picked) { const b = document.createElement('button'); b.type = 'button'; b.className = 'lnk'; b.dataset.unpick = path; b.textContent = T('change'); u.append(' ', b); }
  }
  u.hidden = !txt;
}
function paintFields() {
  const asks = {}, inps = {};
  DK.$$('[data-askp]').forEach((a) => { asks[a.dataset.askp] = a; }); DK.$$('input[data-path]').forEach((i) => { inps[i.dataset.path] = i; });
  DK.$$('[data-und]').forEach((u) => paintField(u.dataset.und, u, asks[u.dataset.und] || null, inps[u.dataset.und] || null));
}

/* ---------- top: KPIs, matrix, reading ---------- */
// critic 2026-12-25: the answer stays in view at the foot of the screen, filled from the example and moving with every figure (the recipe is far below the figures)
function drawStick() {
  const a = $('#stickA'), b = $('#stickB'); if (!a) return;
  if (!ready()) { a.textContent = T('stMonth', '—'); a.classList.remove('neg'); b.textContent = T('stWait'); return; }
  a.textContent = T('stMonth', M(A.total.monthly, 0)); a.classList.toggle('neg', E.halala(A.total.monthly) <= -0.01);
  const x = A.dishes[sel], d = S.dishes[sel];
  b.textContent = x && x.ok && x.qty > 0 && d ? T(E.halala(x.unitProfit) < 0 ? 'stLoss' : 'stDish', '«' + nm(d.name) + '»', M(Math.abs(x.unitProfit))) : '';
}
function drawKpis() {
  drawStick();
  const gaps = R.issues.filter((x) => x.scope !== 'targets').length;
  if (!ready()) {
    const w = { c: 'warn', v: '—', s: T('kWaitSub', gaps) };
    $('#kpis').innerHTML = [['kMonth'], ['kLoss'], ['kFc'], ['kTop']].map((k) => '<div class="kpi ' + w.c + '"><span>' + esc(T(k[0])) + '</span><b data-fig="' + k[0] + '">—</b><i>' + esc(w.s) + '</i></div>').join('');
    return;
  }
  const lossM = A.losses.reduce((s, l) => s + l.monthly, 0), t = O.top, noLoss = DK.allClear([{ label: 'menu', read: ready() }], T('kNoLoss'));
  const k = [
    { f: 'kMonth', c: E.halala(A.total.monthly) <= -0.01 ? 'bad' : 'good', l: T('kMonth'), v: M(A.total.monthly, 0), s: T('kMonthSub') },
    { f: 'kLoss', c: A.losses.length ? 'bad' : 'good', l: T(lossHead(A.losses)), v: M(-lossM, 0), s: A.losses.length ? T('kLossSub', A.losses.length) : noLoss.text },
    { f: 'kFc', c: fcTone(A.fcAvg) === 'bad' ? 'warn' : '', l: T('kFc'), v: pc(A.fcAvg), s: R.ready.fc ? T('kFcSub', pc(N.targetFc / 100)) : T('kTopNone') },
    { f: 'kTop', c: 'good', l: T('kTop'), v: R.ready.targets && t.gain > 0.5 ? E.plus(L(), M(t.gain, 0)) : '—', s: R.ready.targets ? T('kTopSub', M(t.after, 0)) : T('kTopNone') }
  ];
  $('#kpis').innerHTML = k.map((x) => '<div class="kpi ' + x.c + '"><span>' + esc(x.l) + '</span><b data-fig="' + x.f + '">' + esc(x.v) + '</b><i>' + esc(x.s) + '</i></div>').join('');
}
function drawMatrix() {
  // One row per dish: name, monthly quantity, hall price, food cost and class in the dish cell (not three more columns), the profit per
  // dish on every channel, the dish's monthly profit; the foot holds each channel's monthly profit and the menu's. fitAll() shows the
  // same rows as cards when the table is wider than its box. data-* hooks are what tests/buyer/run.mjs reads.
  const cls = {}; O.eng.points.forEach((p) => { cls[p.i] = p.cls; });
  let h = '<thead><tr><th class="dish">' + esc(T('colDish')) + '</th>' +
    A.channels.map((c) => '<th class="chh">' + esc(nm(c.name)) + '</th>').join('') + '<th class="n mon">' + esc(T('colMonth')) + '</th></tr></thead><tbody>';
  A.dishes.forEach((x) => {
    const c = cls[x.i], sub = x.ok ? T('perMonthQty', E.fmt(x.qty, 0)) : T('incomplete');
    const price = '<span data-price>' + esc(T('mxPrice')) + ' <b>' + esc(x.price ? M(x.price) : '—') + '</b></span>';
    const meta = '<span class="meta"><span class="pill ' + (fcTone(x.cost.fc) || 'mut') + '" data-fc>' + esc(T('colFc')) + ' ' + esc(pc(x.cost.fc)) + '</span>' + (c ? '<span class="pill" style="color:' + CLS_COLOR[c] + '">' + esc(T(c)) + '</span>' : '') + '</span>';
    h += '<tr' + (x.i === sel ? ' class="sel"' : '') + '><td class="dish"><button type="button" class="dbtn" data-open="' + x.i + '">' + esc(nm(x.name) || ET().dishN(x.i + 1)) + '<small><span' + (x.ok ? '' : ' class="badt"') + '>' + esc(sub) + '</span> · ' + price + '</small></button>' + meta + '</td>' +
      A.channels.map((ch, ci) => { const cell = x.ok ? x.cells[ci] : null; return '<td class="cellp ' + (cell && !cell.off ? tone(cell.profit, cell.price) : '') + '" data-l="' + esc(nm(ch.name)) + '">' + (!cell ? '—' : cell.off ? '<span class="sub">' + esc(T('notSold')) + '</span>' : '<span class="ltr">' + esc(E.fmt(E.halala(cell.profit), 2)) + '</span>') + '</td>'; }).join('') +
      '<td class="n mon" data-l="' + esc(T('colMonth')) + '" data-monthly><b>' + esc(x.ok ? M(x.monthly, 0) : '—') + '</b></td></tr>';
  });
  h += '</tbody><tfoot><tr><td class="dish">' + esc(T('total')) + '</td>' + A.channels.map((c) => '<td class="n" style="text-align:center" data-l="' + esc(nm(c.name)) + '" data-chtotal="' + esc(c.id) + '" data-fig="ch-' + esc(c.id) + '">' + esc(ready() ? M(A.perCh[c.id].monthly, 0) : '—') + '</td>').join('') +
    '<td class="n mon" data-l="' + esc(T('kMonth')) + '" data-menutotal data-fig="menu-total">' + esc(ready() ? M(A.total.monthly, 0) : '—') + '</td></tr></tfoot>';
  $('#matrix').innerHTML = h; fit($('#mxBox'));
  $('#mxLeg').innerHTML = [['neg', 'rgba(255,122,122,.5)', 'legNeg'], ['low', 'rgba(255,200,87,.4)', 'legLow'], ['mid', 'rgba(46,211,198,.25)', 'legMid'], ['hi', 'rgba(46,211,198,.6)', 'legHi']].map((l) => '<li><i style="background:' + l[1] + '"></i>' + esc(T(l[2])) + '</li>').join('');
}
function drawReading() { DK.analyst($('#ai'), { summary: O.summary, insights: O.insights }); }
function drawBar() {
  const own = S.mode === 'own';
  $('#menuName').textContent = own ? (nm(S.name) || T('ownName')) : nm(S.name);
  $('#menuMode').textContent = own ? T('modeOwn', S.dishes.length) : T('modeSample');
  $('#btnMode').textContent = own ? T('btnSample') : T('btnOwn');
  $('#btnApply').textContent = T('apply');
  $('#btnApply').disabled = closed || !(O.top && O.top.actions.length);
  $('#btnUndo').hidden = !prev;
  $('#sampleBadge').hidden = own;
  $('#deviceNote').hidden = closed;
}

/* ---------- recipe tab ---------- */
function curDish() { return S.dishes[sel]; }
function drawDishbar() {
  const own = S.mode === 'own';
  let h = A.dishes.map((x) => '<button type="button" data-sel="' + x.i + '" aria-pressed="' + (x.i === sel) + '">' + esc(nm(x.name) || ET().dishN(x.i + 1)) + '<span class="fcd ' + (x.ok ? fcTone(x.cost.fc) : 'bad') + '">' + esc(x.ok ? pc(x.cost.fc) : '!') + '</span></button>').join('');
  h += own ? '<button type="button" id="addDish" class="' + (S.dishes.length >= OWN_MAX && !DK.entitled() ? 'lock' : '') + '">' + esc(T('addDish', S.dishes.length, OWN_MAX)) + '</button>' : '';
  $('#dishbar').innerHTML = h;
}
function drawDishForm() {
  const d = curDish(); if (!d) { $('#dishForm').innerHTML = ''; return; }
  const f = (key, label, unit) => '<label' + (key === 'name' ? ' class="wide"' : '') + '><span>' + esc(T(label)) + '</span><div class="field">' + (key === 'name' ? '<input data-d="name" type="text" placeholder="' + esc(T('phDish')) + '" value="' + esc(nm(d.name)) + '">' : box(pDish(sel, key), d[key], ' data-d="' + key + '"')) + (key === 'qty' ? '<select id="perSel" class="per" aria-label="' + esc(T('perAria')) + '"><option value="month"' + (S.period === 'week' ? '' : ' selected') + '>' + esc(DK.t('perMonth')) + '</option><option value="week"' + (S.period === 'week' ? ' selected' : '') + '>' + esc(E.weekly(L(), DK.t('perMonth'))) + '</option></select>' : unit ? '<span>' + esc(T(unit)) + '</span>' : '') + '</div>' + (key === 'name' ? '' : after(pDish(sel, key))) + '</label>';
  const sold = '<fieldset class="soldon"><legend>' + esc(T('soldOn')) + '</legend>' + S.channels.map((c) => '<label class="toggle"><input type="checkbox" data-off="' + esc(c.id) + '"' + (d.off && d.off[c.id] ? '' : ' checked') + '><span>' + esc(nm(c.name)) + '</span></label>').join('') + '</fieldset>';
  $('#dishForm').innerHTML = '<div class="dishform">' + f('name', 'dishName') + f('price', 'price', 'sar') + f('qty', 'qty', 'perMonth') + f('packaging', 'pack', 'sar') + f('labour', 'labour', 'sar') + '</div>' + sold +
    '<p class="dmsg" id="dishMsg" hidden></p>' + (S.dishes.length > 1 ? '<div class="row" style="margin-top:10px"><button type="button" class="sm ghost" id="delDish">' + esc(T('delDish')) + '</button></div>' : '');
}
function unitOpts(v) { const U = T('units'); return Object.keys(E.UNITS).map((u) => '<option value="' + u + '"' + (u === v ? ' selected' : '') + '>' + esc(U[u]) + '</option>').join(''); }
function drawIngs() {
  const d = curDish(); if (!d) { $('#ings').innerHTML = ''; return; }
  const bx = (j, key, label) => '<label' + (key === 'name' ? ' class="nm"' : '') + '><span>' + esc(T(label)) + '</span>' + (key === 'name' ? '<input class="plain" data-i="' + j + '" data-k="name" type="text" placeholder="' + esc(T('phIng')) + '" value="' + esc(nm(d.ingredients[j].name)) + '">' : box(pIng(sel, j, key), d.ingredients[j][key], ' class="plain" data-i="' + j + '" data-k="' + key + '"') + after(pIng(sel, j, key))) + '</label>';
  const sel2 = (j, key, label) => '<label><span>' + esc(T(label)) + '</span><select class="plain" data-i="' + j + '" data-k="' + key + '">' + unitOpts(d.ingredients[j][key]) + '</select></label>';
  $('#ings').innerHTML = d.ingredients.map((g, j) => '<div class="ing" id="ing-' + j + '">' + bx(j, 'name', 'iName') + bx(j, 'packPrice', 'iPackPrice') + bx(j, 'packSize', 'iPackSize') + sel2(j, 'packUnit', 'iUnit') +
    bx(j, 'qty', 'iQty') + sel2(j, 'unit', 'iUseUnit') + bx(j, 'waste', 'iWaste') + '<div class="cost"><span class="sub" style="font-size:12px">' + esc(T('iCost')) + '</span><b data-cost="' + j + '"></b><span class="sh"><i data-sh="' + j + '"></i></span><small class="pu" data-pu="' + j + '"></small></div>' +
    '<button type="button" class="rm" data-rm="' + j + '" aria-label="' + esc(T('del')) + '" title="' + esc(T('del')) + '">' + ICON_X + '</button><div class="msg" data-msg="' + j + '" hidden></div></div>').join('');
  updateIngOutputs();
}
function ingIssues(j) { const d = curDish(), pre = dkey(sel) + '.' + (d.ingredients[j].id || '#' + j) + '.'; return R.issues.filter((x) => x.dish === sel && x.ing === j && ['unit', 'zero', 'suspect'].includes(x.type) && x.path.indexOf(pre) === 0); }
function updateIngOutputs() {
  const x = A.dishes[sel], d = curDish(), n = N.dishes[sel]; if (!x || !d) return;
  $('#ingCount').textContent = T('ingCount', x.cost.lines.length);
  const U = T('units');
  d.ingredients.forEach((g, j) => {
    const b = document.querySelector('[data-cost="' + j + '"]'); if (!b) return;
    const l = x.cost.lines.filter((y) => y.j === j)[0], gn = n.ingredients.filter((y) => y.j === j)[0];
    b.textContent = l && l.cost !== null ? M(l.cost) : '—';
    document.querySelector('[data-sh="' + j + '"]').style.width = l && l.share ? (l.share * 100).toFixed(1) + '%' : '0';
    const pu = document.querySelector('[data-pu="' + j + '"]'); pu.textContent = gn && gn.ok !== undefined && gn.packPrice !== null && gn.packSize > 0 ? T('perUnit', M(gn.packPrice / gn.packSize), U[g.packUnit] || g.packUnit) : '';
    const iss = ingIssues(j), row = $('#ing-' + j), msg = document.querySelector('[data-msg="' + j + '"]');
    row.classList.toggle('top', !!(x.cost.top && x.cost.top.j === j)); row.classList.toggle('err', iss.length > 0);
    msg.hidden = !iss.length;
    const k = L() + '|' + iss.map((it) => it.type + it.why + it.sig).join(',');
    if (msg.dataset.k !== k) {
      msg.dataset.k = k;
      msg.innerHTML = iss.map((it) => '<div>' + esc(E.issueText(S, it, L()).split(': ').slice(1).join(': ') || E.issueText(S, it, L())) + (it.type === 'zero' ? ' <button type="button" class="sm" data-ok="' + esc(it.path) + '" data-sig="' + esc(it.sig) + '">' + esc(T('zeroYes')) + '</button>' : '') +
        (it.type === 'suspect' ? ' <button type="button" class="sm" data-ok="' + esc(it.path) + '" data-sig="' + esc(it.sig) + '">' + esc(T('susKeep')) + '</button>' + (it.fix ? ' <button type="button" class="sm" data-fixu="' + j + '" data-fk="' + it.fix.k + '" data-fto="' + it.fix.to + '">' + esc(T('susFix', E.plain(it.fix.k === 'unit' ? +R.fields[pIng(sel, j, 'qty')].value : +R.fields[pIng(sel, j, 'packSize')].value) + ' ' + U[it.fix.to])) + '</button>' : '') : '') + '</div>').join('');
    }
  });
  const dm = $('#dishMsg'); if (dm) { const di = R.issues.filter((it) => it.dish === sel && ['noIng', 'noChannel', 'noShare'].includes(it.type)); dm.hidden = !di.length; dm.textContent = di.map((it) => E.issueText(S, it, L())).join(' · '); }
  const fc = x.cost.fc, col = fcTone(fc) === 'bad' ? 'var(--bad)' : fcTone(fc) === 'warn' ? 'var(--warn)' : 'var(--tq)', C = 2 * Math.PI * 26;
  $('#costsum').innerHTML = '<div class="kpi"><span>' + esc(T('foodCost')) + '</span><b>' + esc(M(x.cost.food)) + '</b><i>' + esc(R.ready.fc ? T('kFcSub', pc(N.targetFc / 100)) : '') + '</i></div>' +
    '<div class="kpi gaugew"><svg class="gauge" viewBox="0 0 64 64" aria-hidden="true"><circle class="bgc" cx="32" cy="32" r="26"/><circle class="fg" cx="32" cy="32" r="26" stroke="' + col + '" stroke-dasharray="' + (C * Math.min(fc || 0, 1)).toFixed(1) + ' ' + C.toFixed(1) + '"/></svg><div><span>' + esc(T('fcPct')) + '</span><b style="color:' + col + '">' + esc(pc(fc)) + '</b></div></div>' +
    '<div class="kpi"><span>' + esc(T('driver')) + '</span><b style="font-size:18px">' + esc(x.cost.top ? nm(x.cost.top.name) || '—' : '—') + '</b><i>' + esc(x.cost.top ? pc(x.cost.top.share) + ' · ' + M(x.cost.top.cost) : '') + '</i></div>';
}
function drawSide() {
  const x = A.dishes[sel]; if (!x) { $('#chs').innerHTML = ''; return; }
  if (!x.ok) { $('#chs').innerHTML = '<p class="note bad">' + esc(T('dishWait')) + '</p>'; $('#chLeg').innerHTML = ''; return; }
  const n = N.dishes[sel];
  $('#chs').innerHTML = x.cells.map((c, ci) => {
    const ch = A.channels[ci];
    if (c.off) return '<div class="chc"><div class="t"><b>' + esc(nm(ch.name)) + '</b><span class="pill mut">' + esc(T('notSold')) + '</span></div></div>';
    const neg = E.halala(c.profit) <= -0.01, costs = CUTS.map((k) => [k, Math.max(c.parts[k[0]] || 0, 0) + (k[0] === 'commission' ? Math.max(c.parts.appFee || 0, 0) : 0) + (k[0] === 'packaging' ? Math.max(c.parts.bag || 0, 0) : 0)]);
    const sumCost = costs.reduce((s, k) => s + k[1], 0), scale = Math.max(c.price, sumCost, 0.01);
    const segs = costs.map((k) => k[1] > 0 ? '<i style="width:' + (k[1] / scale * 100).toFixed(2) + '%;background:' + k[0][2] + '" title="' + esc(k[0][0] === 'vat' ? T('cutVatL') : cutName(k[0][0], k[0][1])) + '"></i>' : '').join('') + (c.profit > 0 ? '<i style="width:' + (c.profit / scale * 100).toFixed(2) + '%;background:#2ED3C6"></i>' : '');
    const mark = '<span class="pm" style="inset-inline-start:calc(' + (c.price / scale * 100).toFixed(2) + '% - 1px)"></span>';
        const be = neg ? E.breakEven(N, n, ch, x.cost.food) : null;
    // the printed lines, each rounded to the halala, can miss the printed profit by a halala or two: the card says so, only when they do (coordinator, 2026-12-25)
    const shown = costs.filter((k) => k[1] > 0.004), gap = Math.abs(Math.round((E.halala(c.price) - shown.reduce((s, k) => s + E.halala(k[1]), 0) - E.halala(c.profit)) * 100));
    return '<div class="chc' + (neg ? ' neg' : '') + '"><div class="t"><b>' + esc(nm(ch.name)) + '</b>' + (neg ? '<span class="pill bad">' + esc(T('loses')) + '</span>' : '<span class="pill mut">' + esc(T('kind_' + ch.kind)) + '</span>') + '</div>' +
      '<div class="pr"><strong>' + esc(M(c.profit)) + '</strong><span>' + esc(T('perDish')) + ' · ' + esc(T('margin', pc(c.margin))) + '</span></div>' +
      '<div class="stk" role="img" aria-label="' + esc(T('priceMark')) + '">' + segs + mark + '</div>' +
      '<dl><dt>' + esc(T('priceOn')) + '</dt><dd>' + esc(M(c.price)) + '</dd>' + shown.map((k) => '<dt>' + esc(k[0][0] === 'vat' ? T('cutVatL') : cutName(k[0][0], k[0][1])) + '</dt><dd>−' + esc(M(k[1])) + '</dd>').join('') +
      '<dt class="sum">' + esc(T('cutProfit')) + '</dt><dd class="sum"><b>' + esc(M(c.profit)) + '</b></dd>' +
      (gap ? '<dd class="rnd" data-rnd="' + gap + '">' + esc(T('rnd', gap)) + '</dd>' : '') +
      '<dt>' + esc(T('monthP')) + '</dt><dd><b>' + esc(M(c.monthly, 0)) + '</b> · ' + esc(T('sold', E.fmt(E.clean12(c.qty), Number.isInteger(E.clean12(c.qty)) ? 0 : 1))) + '</dd></dl>' +
      (be !== null && neg ? '<div class="fix">' + esc(T('breakeven', M(be))) + '</div>' : '') + '</div>';
  }).join('');
  $('#chLeg').innerHTML = CUTS.filter((k) => k[0] !== 'vat' || N.vatRegistered).map((k) => '<li><i style="background:' + k[2] + '"></i>' + esc(k[0] === 'vat' ? T('cutVatL') : cutName(k[0], k[1])) + '</li>').join('') + '<li><i style="background:#2ED3C6"></i>' + esc(T('cutProfit')) + '</li><li><i style="background:#fff;width:3px"></i>' + esc(T('priceMark')) + '</li>';
}

/* ---------- channels tab ---------- */
function drawChannels() {
  $('#vatReg').checked = !!S.vatRegistered;
  const fld = (c, key, label, unit) => '<label><span>' + esc(T(label)) + '</span><div class="field">' + box(pCh(c.id, key), c[key], ' data-c="' + esc(c.id) + '" data-k="' + key + '"') + (unit ? '<span>' + esc(unit) + '</span>' : '') + '</div>' + after(pCh(c.id, key)) + '</label>';
  $('#cheds').innerHTML = S.channels.map((c) => {
    const app = c.kind === 'app', own = c.kind === 'own';
    return '<div class="ched"><div class="hd"><span class="pill ' + (app ? 'warn' : 'info') + '">' + esc(T('kind_' + c.kind)) + '</span>' + (S.channels.length > 1 ? '<button type="button" class="sm ghost grow" data-delch="' + esc(c.id) + '">' + esc(T('delCh')) + '</button>' : '<span class="sub grow">' + esc(T('lastCh')) + '</span>') + '</div>' +
      '<label><span>' + esc(T('chName')) + '</span><div class="field"><input data-c="' + c.id + '" data-k="name" type="text" value="' + esc(nm(c.name)) + '"></div></label>' +
      '<div class="grid2">' + (app ? fld(c, 'commission', 'commission', '%') + fld(c, 'fixedFee', 'fixedFee', T('sar')) + fld(c, 'promo', 'promo', '%') : '') +
      fld(c, 'payment', 'payment', '%') + (own ? fld(c, 'delivery', 'delivery', T('sar')) : '') + fld(c, 'items', 'items', '') + fld(c, 'share', 'share', '%') + (c.kind !== 'dine' ? fld(c, 'uplift', 'uplift', '%') : '') + (c.packaging ? fld(c, 'bag', 'bag', T('sar')) : '') + '</div>' +
      '<label class="toggle"><input type="checkbox" data-c="' + c.id + '" data-k="packaging"' + (c.packaging ? ' checked' : '') + '><span>' + esc(T('packOn')) + '</span></label>' +
      '<div class="res" data-res="' + c.id + '"></div></div>';
  }).join('');
  $('#addOwn').hidden = S.channels.some((c) => c.kind === 'own'); $('#addDine').hidden = S.channels.some((c) => c.kind === 'dine');
  updateChannelOutputs();
}
function updateChannelOutputs() {
  S.channels.forEach((c) => { const el = document.querySelector('[data-res="' + c.id + '"]'); if (!el) return; if (!ready()) { el.textContent = T('allWait'); return; } const p = A.perCh[c.id]; el.innerHTML = T('chRes', '<b>' + esc(M(p.monthly, 0)) + '</b>', '<b>' + esc(p.qty > 0 ? M(p.monthly / p.qty) : '—') + '</b>'); }); // template is a fixed dictionary string
  const sh = R.issues.filter((x) => x.type === 'shares')[0], el = $('#shareMsg');
  el.hidden = !sh; if (sh) el.innerHTML = '<span>' + esc(T('sharesBad', E.fmt(E.clean12(sh.sum), Number.isInteger(E.clean12(sh.sum)) ? 0 : 2) + '%')) + '</span> <button type="button" class="sm" id="shareFix">' + esc(T('sharesFix')) + '</button>';
}

/* ---------- menu engineering tab ---------- */
function drawEngineering() {
  DK.$$('#measure button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === measure)));
  const en = E.engineering(A, measure), holder = $('#scatter'), W = Math.max(holder.clientWidth || 600, 280), H = W < 500 ? 280 : 340, rtl = DK.rtl();
  const pad = { l: 56, r: 14, t: 16, b: 34 };
  const pts = en.points; if (!pts.length) { holder.innerHTML = en.ready ? '' : '<p class="note bad">' + esc(T('allWait')) + '</p>'; $('#quads').innerHTML = ''; drawQty(en); return; }
  const xMax = Math.max(...pts.map((p) => p.mix), en.popT) * 1.15, ys = pts.map((p) => p.margin).concat([en.marT]);
  let yMin = Math.min(0, ...ys), yMax = Math.max(...ys); const span = (yMax - yMin) || 1; yMax += span * 0.12; yMin -= yMin < 0 ? span * 0.08 : 0;
  const X = (v) => { const x = pad.l + v / xMax * (W - pad.l - pad.r); return rtl ? W - x : x; }, Y = (v) => pad.t + (yMax - v) / (yMax - yMin) * (H - pad.t - pad.b);
  const x0 = rtl ? W - pad.l : pad.l, x1 = rtl ? pad.r : W - pad.r, xp = X(en.popT), yp = Y(en.marT);
  const rect = (xa, xb, ya, yb, col) => '<rect x="' + Math.min(xa, xb) + '" y="' + Math.min(ya, yb) + '" width="' + Math.abs(xb - xa) + '" height="' + Math.abs(yb - ya) + '" fill="' + col + '" opacity=".07"/>';
  let s = '<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-label="' + esc(T('tEng')) + '">';
  s += rect(xp, x1, pad.t, yp, CLS_COLOR.star) + rect(xp, x1, yp, H - pad.b, CLS_COLOR.workhorse) + rect(x0, xp, pad.t, yp, CLS_COLOR.puzzle) + rect(x0, xp, yp, H - pad.b, CLS_COLOR.dead);
  for (let k = 0; k <= 4; k++) { const v = yMin + (yMax - yMin) * k / 4, y = Y(v); s += '<line x1="' + x0 + '" x2="' + x1 + '" y1="' + y + '" y2="' + y + '" stroke="#1E3A5C"/><text x="' + (rtl ? W - 6 : 6) + '" y="' + (y + 4) + '" text-anchor="' + (rtl ? 'end' : 'start') + '">' + esc(E.fmt(v, Math.abs(yMax - yMin) < 10 ? 1 : 0)) + '</text>'; }
  if (yMin < 0) s += '<line x1="' + x0 + '" x2="' + x1 + '" y1="' + Y(0) + '" y2="' + Y(0) + '" stroke="#FF7A7A" stroke-opacity=".6"/>';
  s += '<line x1="' + xp + '" x2="' + xp + '" y1="' + pad.t + '" y2="' + (H - pad.b) + '" stroke="#9DB3C8" stroke-dasharray="5 4"/><line x1="' + x0 + '" x2="' + x1 + '" y1="' + yp + '" y2="' + yp + '" stroke="#9DB3C8" stroke-dasharray="5 4"/>';
  const ql = (cls, x, y, anchor) => '<text class="ql" x="' + x + '" y="' + y + '" text-anchor="' + anchor + '" fill="' + CLS_COLOR[cls] + '">' + esc(T(cls + 'L')) + '</text>';
  const endA = rtl ? 'start' : 'end', startA = rtl ? 'end' : 'start';
  s += ql('star', x1 + (rtl ? 6 : -6), pad.t + 14, endA) + ql('workhorse', x1 + (rtl ? 6 : -6), H - pad.b - 8, endA) + ql('puzzle', x0 + (rtl ? -6 : 6), pad.t + 14, startA) + ql('dead', x0 + (rtl ? -6 : 6), H - pad.b - 8, startA);
  s += '<text x="' + (W / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(T('axisX')) + '</text>';
  pts.forEach((p) => { const r = W < 500 ? 11 : 13; s += '<g><circle cx="' + X(p.mix).toFixed(1) + '" cy="' + Y(p.margin).toFixed(1) + '" r="' + r + '" fill="' + CLS_COLOR[p.cls] + '"' + (p.losing ? ' stroke="#FF7A7A" stroke-width="3"' : ' stroke="#0B1A2E" stroke-width="2"') + '><title>' + esc(nm(S.dishes[p.i].name)) + '</title></circle><text class="dn" x="' + X(p.mix).toFixed(1) + '" y="' + (Y(p.margin) + 4).toFixed(1) + '" text-anchor="middle">' + (p.i + 1) + '</text></g>'; });
  s += '</svg>';
  holder.innerHTML = s; holder.setAttribute('aria-label', T('tEng'));
  $('#quads').innerHTML = ['star', 'workhorse', 'puzzle', 'dead'].map((c) => {
    const list = pts.filter((p) => p.cls === c).sort((a, b) => b.margin - a.margin);
    return '<div class="quad"><h4><i style="background:' + CLS_COLOR[c] + '"></i>' + esc(T(c + 'L')) + '</h4><p>' + esc(T(c + 'D')) + '</p><ul>' +
      (list.length ? list.map((p) => '<li><span>' + (p.i + 1) + ' · ' + esc(nm(S.dishes[p.i].name)) + '</span><span>' + esc(M(p.margin)) + '</span></li>').join('') : '<li><span class="sub">' + esc(T('none')) + '</span></li>') + '</ul></div>';
  }).join('');
  drawQty(en);
}
function drawQty(en) {
  const t = $('#qtbl'), cls = {}; en.points.forEach((p) => { cls[p.i] = p; });
  const sig = S.dishes.map((d) => d.id).join(',') + '|' + L();
  if (t.dataset.sig !== sig) {
    t.innerHTML = '<thead><tr><th>' + esc(T('colDish')) + '</th><th>' + esc(T('qty')) + '</th><th class="n">' + esc(T('mix')) + '</th><th class="n">' + esc(T('unitP')) + '</th><th>' + esc(T('cls')) + '</th></tr></thead><tbody>' +
      S.dishes.map((d, i) => '<tr><td class="dn"><b>' + (i + 1) + '</b> · ' + esc(nm(d.name)) + '</td><td data-l="' + esc(T('qty')) + '">' + box(pDish(i, 'qty'), d.qty, ' class="plain" data-qty="' + i + '" aria-label="' + esc(T('qty') + ' ' + nm(d.name)) + '"').replace('data-path=', 'data-qpath=') + '</td><td class="n" data-l="' + esc(T('mix')) + '" data-mix="' + i + '"></td><td class="n" data-l="' + esc(T('unitP')) + '" data-up="' + i + '"></td><td data-l="' + esc(T('cls')) + '" data-cl="' + i + '"></td></tr>').join('') + '</tbody>';
    t.dataset.sig = sig;
  }
  fit(t.parentElement);
  S.dishes.forEach((d, i) => { const p = cls[i]; const a = t.querySelector('[data-mix="' + i + '"]'); if (!a) return; a.textContent = p ? pc(p.mix) : '—'; t.querySelector('[data-up="' + i + '"]').textContent = p ? M(p.margin) : '—'; t.querySelector('[data-cl="' + i + '"]').innerHTML = p ? '<span class="pill" style="color:' + CLS_COLOR[p.cls] + '">' + esc(T(p.cls)) + '</span>' : ''; const q = t.querySelector('[data-qty="' + i + '"]'); if (q && document.activeElement !== q) q.value = val(d.qty); if (q) q.setAttribute('aria-invalid', (byPath[pDish(i, 'qty')] || []).length ? 'true' : 'false'); });
}

/* ---------- pricing tab ---------- */
function drawPricing() {
  $('#pDish').innerHTML = S.dishes.map((d, i) => '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + esc(nm(d.name) || ET().dishN(i + 1)) + '</option>').join('');
  ['targetFc', 'targetMargin'].forEach((k) => { const el = document.querySelector('input[data-path="m.' + k + '"]'); if (el && document.activeElement !== el) el.value = val(S[k]); });
  updatePricing();
}
function updatePricing() {
  const d = curDish(), x = A.dishes[sel]; if (!d || !x) { $('#fcprice').innerHTML = ''; $('#ptbl').innerHTML = ''; $('#ups').innerHTML = ''; return; }
  if (!x.ok) { $('#fcprice').innerHTML = '<p class="note bad">' + esc(T('dishWait')) + '</p>'; $('#ptbl').innerHTML = ''; }
  else {
    const n = N.dishes[sel], tg = R.ready.margin, tf = R.ready.fc, tFc = tf ? N.targetFc : null, tM = tg ? N.targetMargin : null, pfR = tf && x.cost.food > 0 ? E.ceilTo(x.cost.food / (tFc / 100), 1) : null;
    $('#fcprice').innerHTML = '<div><span class="sub">' + esc(tf ? T('pFcT', pc(tFc / 100)) : T('kTopNone')) + '</span><div class="big">' + esc(pfR === null ? '—' : M(pfR)) + '</div><span class="sub">' + esc(T('pNow', M(x.price), pc(x.cost.fc))) + '</span></div>' +
      (pfR !== null && Math.abs(pfR - x.price) > 0.004 && !closed ? '<button type="button" class="primary grow" data-setprice="' + pfR + '">' + esc(T('applyPrice')) + '</button>' : '');
    const dineI = A.dine ? A.channels.indexOf(A.dine) : -1, dineCell = dineI >= 0 ? x.cells[dineI] : null;
    let h = '<thead><tr><th>' + esc(T('colCh')) + '</th><th class="n">' + esc(T('colNowP')) + '</th><th class="n">' + esc(T('colProfit')) + '</th><th class="n">' + esc(T('colBE')) + '</th><th class="n">' + esc(tg ? T('colMargin', pc(tM / 100)) : T('tMargin')) + '</th><th class="n">' + esc(T('colMatch')) + '</th></tr></thead><tbody>';
    A.channels.forEach((ch, ci) => {
      const c = x.cells[ci], dl = (k, a) => ' data-l="' + esc(T(k, a)) + '"';
      if (c.off) { h += '<tr><td><b>' + esc(nm(ch.name)) + '</b></td><td class="n" colspan="5"><span class="sub">' + esc(T('notSold')) + '</span></td></tr>'; return; }
      const be = E.breakEven(N, n, ch, x.cost.food), pmRaw = tg ? E.priceForMarginRaw(N, n, ch, x.cost.food, tM) : null, pm = pmRaw === null ? null : E.ceilTo(pmRaw, 1), isDine = ch.kind === 'dine';
      const mRaw = !isDine && dineCell && !dineCell.off ? E.priceForProfitRaw(N, n, ch, x.cost.food, Math.max(dineCell.profit, 0)) : null, match = mRaw === null ? null : E.ceilTo(mRaw, 1);
      const cellBtn = (p, ok) => !ok ? '<span class="sub">—</span>' : p === null ? '<span class="sub">' + esc(T('impossible')) + '</span>' : '<div class="row" style="justify-content:flex-end"><span>' + esc(M(p)) + '</span>' + (isDine || closed ? '' : '<button type="button" class="sm" data-chp="' + ch.id + '" data-v="' + p + '">' + esc(T('applyBtn')) + '</button>') + '</div>';
      h += '<tr' + (E.halala(c.profit) <= -0.01 ? ' class="bad"' : '') + '><td><b>' + esc(nm(ch.name)) + '</b></td><td class="n"' + dl('colNowP') + '>' + esc(M(c.price)) + '</td><td class="n"' + dl('colProfit') + ' style="color:' + (c.profit < 0 ? 'var(--bad)' : 'var(--tq)') + '"><b>' + esc(M(c.profit)) + '</b></td>' +
        '<td class="n"' + dl('colBE') + '>' + esc(be === null ? T('impossible') : M(be)) + '</td><td class="n"' + (tg ? dl('colMargin', pc(tM / 100)) : dl('tMargin')) + '>' + cellBtn(pm, tg) + '</td><td class="n"' + dl('colMatch') + '>' + (isDine ? '<span class="sub">' + esc(T('same')) + '</span>' : cellBtn(match, true)) + '</td></tr>';
    });
    $('#ptbl').innerHTML = h + '</tbody>'; fit($('#ptbl').parentElement);
  }
  if (!ready()) { $('#ups').innerHTML = '<p class="note bad">' + esc(T('allWait')) + '</p>'; return; }
  $('#ups').innerHTML = S.channels.filter((c) => c.kind !== 'dine').map((c) => {
    const a = O.advice[c.id]; if (!a || !a.sold) return '<div class="kpi"><span>' + esc(nm(c.name)) + '</span><b>—</b></div>';
    const um = a.toMargin, uh = a.toHall, fm = (u) => u === null ? T('upNa') : u === 0 ? T('upDone') : E.plus(L(), u + '%');
    return '<div class="kpi" data-up-ch="' + c.id + '" data-up-m="' + (um === undefined ? '' : um === null ? 'null' : um) + '" data-up-h="' + (uh === undefined ? '' : uh === null ? 'null' : uh) + '"><span>' + esc(nm(c.name)) + ' · ' + esc(T('upNow', pc(a.margin))) + '</span><b>' + esc(um === undefined ? '—' : um === 0 ? T('upDone') : fm(um)) + '</b><i>' + esc(R.ready.targets ? T('upMargin', pc(N.targetMargin / 100)) + ' (' + T('upFrom') + ')' : T('kTopNone')) + ' · ' + esc(T('upHall')) + ': ' + esc(uh === undefined ? '—' : uh === 0 ? T('upNone') : fm(uh)) + '</i>' +
      (um && !closed ? '<button type="button" class="sm" style="margin-top:8px" data-raise="' + c.id + '" data-v="' + um + '">' + esc(T('upApplyR', um)) + '</button>' : '') + '</div>';
  }).join('');
}

/* ---------- supplier prices (one price per ingredient for every dish), stored on this device ---------- */
// v6: a supplier price that changed on a date: the weeks before it keep the old price, the weeks from it take the new one
function bookLog(e, k, now) {
  const lg = (S.priceLog || []).filter((x) => x.key === e.key).sort((a, b) => a.from < b.from ? 1 : -1)[0];
  const open = bookOpen === k;
  return (lg ? '<small class="blog">' + esc(T('bLogged', dShow(lg.from), M(lg.was))) + '</small>' : '') + (now === null ? '' : open
    ? '<span class="bchg"><input type="date" class="plain" data-bfrom="' + k + '" max="' + todayIso() + '" aria-label="' + esc(T('bFrom')) + '"><input class="plain" inputmode="decimal" data-bnew="' + k + '" placeholder="' + esc(T('bNew')) + '" aria-label="' + esc(T('bNew')) + '"><button type="button" class="sm" data-bsave="' + k + '">' + esc(T('bSave')) + '</button></span>'
    : '<button type="button" class="sm ghost" data-bchg="' + k + '">' + esc(T('bChg')) + '</button>');
}
let bookOpen = null;
function drawBook() {
  const U = T('units'), book = E.priceBook(S), prevP = S.prevPrices || {};
  bookPaths = {}; book.forEach((e, k) => { bookPaths['book:' + k] = e.uses.map((u) => pIng(u.dish, u.ing, 'packPrice')); });
  $('#bookSaved').textContent = S.prevAt ? T('bookSaved', S.prevAt) : '';
  let h = '<thead><tr><th>' + esc(T('bookIng')) + '</th><th>' + esc(T('bookPack')) + '</th><th>' + esc(T('bookPrice')) + '</th><th class="n">' + esc(T('bookUses')) + '</th><th class="n">' + esc(T('bookPrev')) + '</th><th class="n">' + esc(T('bookChg')) + '</th></tr></thead><tbody>';
  book.forEach((e, k) => {
    const paths = e.uses.map((u) => pIng(u.dish, u.ing, 'packPrice')), f = R.fields[paths[0]], bp = 'book:' + k, two = e.prices.length > 1, pv = prevP[e.key];
    const now = !two && f && f.value !== undefined && !f.err ? f.value : null, chg = now !== null && pv && pv.price > 0 ? (now - pv.price) / pv.price : null;
    h += '<tr' + (two ? ' class="bad"' : '') + '><td><b>' + esc(nm(e.name)) + '</b></td><td data-l="' + esc(T('bookPack')) + '">' + esc(E.plain(+R.fields[pIng(e.uses[0].dish, e.uses[0].ing, 'packSize')].value || 0) + ' ' + (U[e.packUnit] || e.packUnit)) + '</td>' +
      '<td data-l="' + esc(T('bookPrice')) + '"><input class="plain" inputmode="decimal" data-book="' + k + '" data-bpath="' + esc(bp) + '" value="' + esc(two ? '' : val(S.dishes[e.uses[0].dish].ingredients[e.uses[0].ing].packPrice)) + '" placeholder="' + esc(two ? e.uses.map((u) => val(S.dishes[u.dish].ingredients[u.ing].packPrice)).filter((v, i, a) => a.indexOf(v) === i).join(' / ') : '') + '" aria-label="' + esc(T('bookPrice') + ' ' + nm(e.name)) + '">' + (two ? '<small class="und bad">' + esc(T('bookTwo')) + '</small>' : after(bp)) + bookLog(e, k, now) + '</td>' +
      '<td class="n" data-l="' + esc(T('bookUses')) + '">' + esc(e.uses.length) + '</td><td class="n" data-l="' + esc(T('bookPrev')) + '">' + esc(pv ? M(pv.price) : '—') + '</td><td class="n" data-l="' + esc(T('bookChg')) + '">' + esc(chg === null ? '—' : (chg > 0 ? '+' : '') + pc(chg, 1)) + '</td></tr>';
  });
  $('#btbl').innerHTML = h + '</tbody>'; fit($('#btbl').parentElement);
}

/* ---------- import a whole menu ---------- */
function drawImport() {
  const res = imp.res, holder = $('#impCheck'), prob = $('#impProb'), go = $('#impGo');
  const fill = $('#impFill'), fl = (res && res.dishes && res.filled) || [];
  fill.hidden = !fl.length; fill.textContent = fl.length ? T('impFill', fl.slice(0, 12), Math.max(0, fl.length - 12)) : '';
  if (!res) { holder.hidden = true; prob.hidden = true; go.disabled = true; $('#impNote').textContent = ''; return; }
  const C = T('impCols'), colName = (c) => C[c] || c, P2 = T('impP');
  prob.hidden = !res.problems.length;
  prob.innerHTML = res.problems.slice(0, 12).map((p) => '<li>' + esc(P2[p.type] ? P2[p.type](p, colName(p.col)) : p.type) + '</li>').join('') + (res.problems.length > 12 ? '<li>…</li>' : '');
  let okRead = false;
  if (!res.problems.length || res.asks.length || res.conflicts.length) {
    okRead = DK.readCheck(holder, { rows: res.rows, total: res.total, totalLabel: colName('packPrice'), fmtTotal: (v) => M(v),
      asks: res.asks.map((a) => ({ key: a.key, kind: a.kind, column: colName(a.col), raw: a.raw, dot: a.dot, comma: a.comma, frac: a.frac, pct: a.pct })), conflicts: res.conflicts.map((c) => ({ column: colName(c.col), a: c.a, b: c.b })),
      confirmed: imp.confirmed, onStyle: (k, s) => { imp.picks[k] = s; imp.confirmed = null; readImport(); }, onConfirm: (y) => { imp.confirmed = y; drawImport(); } });
  } else holder.hidden = true;
  const can = okRead && imp.confirmed === true && !res.problems.length && res.dishes && res.dishes.length > 0;
  go.disabled = !can || closed;
  $('#impNote').textContent = (can ? (res.dishes.length > OWN_MAX && !DK.entitled() ? T('impCap', OWN_MAX) : '') : T('impWait')) + (res.skipped || []).map((x) => ' ' + T('impSkip', x.row, x.raw)).join('');
}
function readImport() { imp.text = $('#impText').value; imp.res = E.parseTable(imp.text, imp.picks); drawImport(); }

/* ---------- fit: a table is shown as a table only when it fits its box; otherwise as cards (measured, never guessed) ---------- */
function fit(box) {
  if (!box || !box.firstElementChild || !box.offsetParent) return;
  box.classList.remove('cards');
  if (box.firstElementChild.getBoundingClientRect().width > box.clientWidth + 0.5) box.classList.add('cards');
  box.dataset.w = box.clientWidth;
}
const fitRO = new ResizeObserver((es) => es.forEach((e) => { const b = e.target; if (String(b.clientWidth) !== b.dataset.w) fit(b); }));
DK.$$('.fit').forEach((b) => fitRO.observe(b));

/* ---------- orchestration ---------- */
function drawTab() {
  DK.$$('#tabs button').forEach((b) => { const on = b.dataset.tab === tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; $('#p-' + b.dataset.tab).hidden = !on; });
  if (tab === 'recipe') { drawDishbar(); drawDishForm(); drawIngs(); drawSide(); }
  if (tab === 'channels') drawChannels();
  if (tab === 'eng') drawEngineering();
  if (tab === 'price') drawPricing();
  if (tab === 'book') drawBook();
  if (tab === 'sales') { drawSales(); drawMonth(); }
  if (tab === 'moves') drawMoves();
  paintFields(); lockIfClosed();
}
function perStatic() { if (!S) return; document.querySelectorAll('main [data-t]').forEach((el) => { el.textContent = T(el.getAttribute('data-t')); }); }
function drawAll() { perStatic(); compute(); drawBar(); drawKpis(); drawMatrix(); drawReading(); drawTab(); }
let raf = 0;
function refresh(full) { // after typing: recompute and redraw outputs, never the field being typed in
  cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
    compute(); drawBar(); drawKpis(); drawMatrix(); drawReading();
    if (full) drawTab();
    else {
      if (tab === 'recipe') { drawDishbar(); updateIngOutputs(); drawSide(); }
      if (tab === 'channels') updateChannelOutputs();
      if (tab === 'eng') drawEngineering();
      if (tab === 'price') { DK.$$('option', $('#pDish')).forEach((o, i) => { o.textContent = nm(S.dishes[i].name) || ET().dishN(i + 1); }); updatePricing(); }
      if (tab === 'book') { const a = document.activeElement; if (!a || !a.dataset.book) drawBook(); }
      paintFields();
    }
    persist();
  });
}
function selectDish(i, go) { sel = Math.max(0, Math.min(i, S.dishes.length - 1)); if (go) tab = 'recipe'; drawAll(); persist(); }
function change(mut, msg) { if (closed) return; prev = null; mut(); S = E.withIds(S); drawAll(); persist(); if (msg) DK.toast(msg); }
function lockIfClosed() {
  $('#ownOff').hidden = !closed;
  if (!closed) return;
  DK.$$('main input, main select, main textarea').forEach((e) => { e.disabled = true; });
  DK.$$('#btnApply,#btnMode,#btnImport,#addIng,#addApp,#addOwn,#addDine,#addDish,#bookNew,#forget,#delDish,#shareFix,[data-rm],[data-delch],[data-pick],[data-ok],[data-fixu],[data-unpick]').forEach((b) => { b.disabled = true; });
}
function applyOwn() {
  const was = closed; closed = isClosed();
  if (closed && !was) { S = fresh(); prev = null; sel = 0; $('#impPanel').hidden = true; }
  if (!closed && was) { DK.$$('main input, main select, main textarea, main button').forEach((e) => { e.disabled = false; }); }
  drawAll();
}

/* ---------- events ---------- */
document.addEventListener('dk:lang', () => { drawAll(); if (imp.res) drawImport(); });
$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; drawTab(); } });
$('#tabs').addEventListener('keydown', (e) => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return; const bs = DK.$$('#tabs button'), i = bs.findIndex((b) => b.dataset.tab === tab);
  const fwd = (e.key === 'ArrowLeft') === DK.rtl(); let n = e.key === 'Home' ? 0 : e.key === 'End' ? bs.length - 1 : (i + (fwd ? 1 : -1) + bs.length) % bs.length;
  e.preventDefault(); tab = bs[n].dataset.tab; drawTab(); bs[n].focus();
});
$('#matrix').addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (!b) return; selectDish(+b.dataset.open, true); $('.work').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
$('#dishbar').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sel]'); if (b) { selectDish(+b.dataset.sel); return; }
  if (e.target.closest('#addDish')) {
    if (closed) return;
    if (S.dishes.length >= OWN_MAX && !DK.gate('gUnlimited')) return;
    change(() => { S.dishes.push(E.blankDish(L())); sel = S.dishes.length - 1; });
    const n = document.querySelector('[data-d="name"]'); if (n) { n.focus(); n.select(); }
  }
});
document.addEventListener('click', (e) => {
  const pk = e.target.closest('[data-pick]'); if (pk && !closed) { const p = pk.dataset.pp, ps = p.indexOf('book:') === 0 ? bookPaths[p] || [] : [p]; S.picks = S.picks || {}; ps.forEach((q) => { const f = R.fields[q]; if (f) S.picks[q] = { raw: String(f.raw), style: pk.dataset.pick }; }); prev = null; refresh(true); return; }
  const up0 = e.target.closest('[data-unpick]'); if (up0 && !closed) { const p = up0.dataset.unpick; (p.indexOf('book:') === 0 ? bookPaths[p] || [] : [p]).forEach((q) => { delete S.picks[q]; }); refresh(true); return; }
  const okb = e.target.closest('[data-ok]'); if (okb && !closed) { S.oks = S.oks || {}; S.oks[okb.dataset.ok] = okb.dataset.sig; prev = null; refresh(true); return; }
  const fx = e.target.closest('[data-fixu]'); if (fx && !closed) { change(() => { curDish().ingredients[+fx.dataset.fixu][fx.dataset.fk] = fx.dataset.fto; }); return; }
  if (e.target.closest('#shareFix')) { change(() => { const sum = R.N.channels.reduce((s, c) => s + (c.share || 0), 0); if (sum > 0) S.channels.forEach((c, k) => { c.share = E.clean12(R.N.channels[k].share / sum * 100); }); }); return; }
  if (e.target.closest('#delDish')) { change(() => { S.dishes.splice(sel, 1); sel = Math.max(0, sel - 1); }); return; }
  const rm = e.target.closest('[data-rm]'); if (rm) { const d = curDish(); change(() => { d.ingredients.splice(+rm.dataset.rm, 1); if (!d.ingredients.length) d.ingredients.push(E.blankIng()); }); return; }
  const sp = e.target.closest('[data-setprice]'); if (sp) { change(() => { curDish().price = +sp.dataset.setprice; }, T('applied')); return; }
  const cp = e.target.closest('[data-chp]'); if (cp) { change(() => { const d = curDish(); d.chPrice = d.chPrice || {}; d.chPrice[cp.dataset.chp] = +cp.dataset.v; }, T('applied')); return; }
  const ra = e.target.closest('[data-raise]'); if (ra) { change(() => { S = Object.assign(E.applyRaise(S, ra.dataset.raise, +ra.dataset.v), { mode: S.mode }); }, T('tUplift')); return; }
  const dc = e.target.closest('[data-delch]'); if (dc) { if (S.channels.length <= 1) return; const id = dc.dataset.delch; change(() => { S.channels = S.channels.filter((c) => c.id !== id); S.dishes.forEach((d) => { if (d.off) delete d.off[id]; if (d.chPrice) delete d.chPrice[id]; }); }); return; }
});
$('#addIng').addEventListener('click', () => { const d = curDish(); if (!d) return; change(() => { d.ingredients.push(E.blankIng()); }); const last = DK.$$('#ings [data-k="name"]').pop(); if (last) last.focus(); });
$('#addApp').addEventListener('click', () => { change(() => { const n = S.channels.filter((c) => c.kind === 'app').length + 1; S.channels.push(E.blankChannel('app', { ar: D.ar.newApp(n), en: D.en.newApp(n), ur: D.ur.newApp(n) })); }); tab = 'channels'; drawTab(); });
$('#addOwn').addEventListener('click', () => { if (S.channels.some((c) => c.kind === 'own')) return; change(() => { S.channels.push(E.blankChannel('own')); }); tab = 'channels'; drawTab(); });
$('#addDine').addEventListener('click', () => { if (S.channels.some((c) => c.kind === 'dine')) return; change(() => { S.channels.unshift(E.blankChannel('dine')); }); tab = 'channels'; drawTab(); });
$('#measure').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) { measure = b.dataset.m; drawEngineering(); } });
$('#pDish').addEventListener('change', (e) => { sel = +e.target.value; compute(); drawMatrix(); updatePricing(); persist(); });
$('#vatReg').addEventListener('change', (e) => { if (closed) return; S.vatRegistered = e.target.checked; refresh(); });
document.querySelector('main').addEventListener('input', (e) => {
  const el = e.target, v = el.type === 'checkbox' ? el.checked : el.value;
  if (closed || el.id === 'impText') return;
  prev = null;
  if (el.dataset.d) { const d = curDish(); d[el.dataset.d] = v; refresh(); return; }
  if (el.dataset.i !== undefined && el.dataset.k) { curDish().ingredients[+el.dataset.i][el.dataset.k] = v; refresh(); return; }
  if (el.dataset.c && el.dataset.k && el.type !== 'checkbox') { chById(el.dataset.c)[el.dataset.k] = v; refresh(); return; }
  if (el.dataset.qty !== undefined) { S.dishes[+el.dataset.qty].qty = v; refresh(); return; }
  if (el.dataset.book !== undefined) { const e2 = E.priceBook(S)[+el.dataset.book]; if (e2) e2.uses.forEach((u) => { S.dishes[u.dish].ingredients[u.ing].packPrice = v; }); refresh(); return; }
  if (el.dataset.path === 'm.targetFc') { S.targetFc = v; refresh(); return; }
  if (el.dataset.path === 'm.targetMargin') { S.targetMargin = v; refresh(); return; }
});
document.querySelector('main').addEventListener('change', (e) => {
  const el = e.target; if (closed) return;
  if (el.id === 'perSel') { change(() => { if (el.value === 'week') S.period = 'week'; else delete S.period; }); return; }
  if (el.tagName === 'SELECT' && el.dataset.i !== undefined) { curDish().ingredients[+el.dataset.i][el.dataset.k] = el.value; prev = null; refresh(true); }
  if (el.type === 'checkbox' && el.dataset.c) { chById(el.dataset.c).packaging = el.checked; prev = null; compute(); drawTab(); refresh(); }
  if (el.type === 'checkbox' && el.dataset.off) { const d = curDish(); d.off = d.off || {}; if (el.checked) delete d.off[el.dataset.off]; else d.off[el.dataset.off] = true; prev = null; refresh(); }
});
$('#btnApply').addEventListener('click', () => {
  const t = O.top; if (closed || !t || !t.actions.length) { DK.toast(T('tNoAct')); return; }
  const g = t.gain, keep = clone(S); S = Object.assign(clone(t.menu), { mode: S.mode }); prev = keep; drawAll(); persist(); DK.toast(T('tApplied', M(g, 0)));
});
$('#btnUndo').addEventListener('click', () => { if (!prev) return; S = prev; prev = null; drawAll(); persist(); DK.toast(T('tUndone')); });
$('#btnMode').addEventListener('click', () => {
  if (closed) return;
  if (S.mode === 'own') { change(() => { S = fresh(); sel = 0; }, T('tSample')); return; }
  change(() => { S = E.blankMenu(L()); sel = 0; tab = 'recipe'; }, T('tOwn'));
  const n = document.querySelector('[data-d="name"]'); if (n) { n.focus(); n.select(); }
});
$('#btnImport').addEventListener('click', () => { if (closed) return; $('#impPanel').hidden = !$('#impPanel').hidden; if (!$('#impPanel').hidden) $('#impText').focus(); });
$('#impClose').addEventListener('click', () => { $('#impPanel').hidden = true; });
$('#impText').addEventListener('input', () => { imp.picks = {}; imp.confirmed = null; imp.res = null; drawImport(); });
$('#impRead').addEventListener('click', () => { imp.confirmed = null; readImport(); });
$('#impTpl').addEventListener('click', () => { const rows = E.templateRows(L()); DK.downloadBlob('menu-profit-template.csv', new Blob(['\uFEFF' + rows.map((r) => r.map((c) => /[",;\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); });
$('#impGo').addEventListener('click', () => {
  const res = imp.res; if (closed || !res || !res.dishes || imp.confirmed !== true) return;
  const dishes = DK.entitled() ? res.dishes : res.dishes.slice(0, OWN_MAX), g = dishes.reduce((s, d) => s + d.ingredients.length, 0);
  change(() => { const base = S.mode === 'own' ? S : E.blankMenu(L()); S = E.withIds({ mode: 'own', name: '', vatRegistered: base.vatRegistered, targetFc: base.targetFc, targetMargin: base.targetMargin, channels: clone(base.channels), dishes: clone(dishes), prevPrices: base.prevPrices, prevAt: base.prevAt }); sel = 0; tab = 'recipe'; }, T('impDone', dishes.length, g));
  $('#impPanel').hidden = true; imp = { text: '', picks: {}, confirmed: null, res: null }; $('#impText').value = '';
});
$('#bookNew').addEventListener('click', () => { change(() => { const p = {}; E.priceBook(S).forEach((e) => { const f = R.fields[pIng(e.uses[0].dish, e.uses[0].ing, 'packPrice')]; if (e.prices.length === 1 && f && f.value !== undefined && !f.err) p[e.key] = { price: f.value }; }); S.prevPrices = p; S.prevAt = new Date().toISOString().slice(0, 10); }, T('bookNewDone')); });
$('#forget').addEventListener('click', () => { if (closed || !confirm(T('forgetQ'))) return; DK.save('draft', null); S = fresh(); prev = null; sel = 0; drawAll(); DK.toast(T('forgot')); });
$('#btnExport').addEventListener('click', () => { if (!DK.gate('gExport')) return; exportXlsx(false); });
$('#btnPL').addEventListener('click', () => { if (!DK.gate('gPL')) return; exportXlsx(true); });
$('#btnSave').addEventListener('click', () => { if (!DK.gate('gSave')) return; const list = DK.load('menus', []); list.push({ at: new Date().toISOString(), S: clone(S) }); DK.save('menus', list); DK.toast(T('saved')); });
$('#btnPrint').addEventListener('click', () => { if (!DK.gate('gPrint')) return; printCards(); });
new MutationObserver(applyOwn).observe(document.documentElement, { attributes: true, attributeFilter: ['data-own'] });

/* ---------- full version: Excel (full precision; only the cell format rounds what is shown) and print ---------- */
const XN = (v, z) => v === null || v === undefined || !isFinite(v) ? '' : { v: v, t: 'n', z: z || '0.00' };
const XP = (v) => XN(v, '0.0%');
function exportXlsx(onlyPrices) {
  const U = T('units'), sheets = [];
  const pl = E.priceList(R), plRows = [[T('xDish')].concat(A.channels.map((c) => nm(c.name))).concat([T('xPLNote')])];
  pl.forEach((p) => plRows.push([nm(p.name) || ET().dishN(p.i + 1)].concat(A.channels.map((c) => p.prices[c.id] === null ? (N.dishes[p.i].off[c.id] ? T('notSold') : T('xNA')) : XN(p.prices[c.id])))));
  if (!onlyPrices) {
    const rows1 = [[T('xDish'), T('xIng'), T('xPackPrice'), T('xPackSize'), T('xUnit'), T('xQty'), T('xUnit'), T('xWaste'), T('xCost'), T('xShare')]];
    A.dishes.forEach((x) => {
      const d = S.dishes[x.i], n = N.dishes[x.i];
      n.ingredients.forEach((g) => { const l = x.cost.lines.filter((y) => y.j === g.j)[0], gd = d.ingredients[g.j]; rows1.push([nm(d.name), nm(gd.name), XN(g.packPrice), XN(g.packSize, 'General'), U[gd.packUnit], XN(g.qty, 'General'), U[gd.unit], XN(g.waste, 'General'), XN(l ? l.cost : null), XP(l ? l.share : null)]); });
      rows1.push([nm(d.name), T('xTotal'), '', '', '', '', '', '', XN(x.cost.food), '']); rows1.push([nm(d.name), T('xPrice'), '', '', '', '', '', '', XN(x.price), XP(x.cost.fc)]); rows1.push([]);
    });
    const rows2 = [[T('xDish'), T('colPrice'), T('xFc')].concat(A.channels.map((c) => nm(c.name))).concat(A.channels.map((c) => nm(c.name) + ' · ' + T('xMonthly'))).concat([T('colMonth')])];
    A.dishes.forEach((x) => rows2.push([nm(x.name), XN(x.price), XP(x.cost.fc)].concat(A.channels.map((c, ci) => !x.ok ? T('xNA') : x.cells[ci].off ? T('notSold') : XN(x.cells[ci].profit))).concat(A.channels.map((c, ci) => !x.ok ? T('xNA') : XN(x.cells[ci].monthly, '#,##0'))).concat([x.ok ? XN(x.monthly, '#,##0') : T('xNA')])));
    if (ready()) rows2.push([T('total'), '', ''].concat(A.channels.map(() => '')).concat(A.channels.map((c) => XN(A.perCh[c.id].monthly, '#,##0'))).concat([XN(A.total.monthly, '#,##0')]));
    sheets.push({ name: T('xSheet1'), rows: rows1 }, { name: T('xSheet2'), rows: rows2 });
    const en = E.engineering(A, measure), rows3 = [[T('xDish'), T('mix'), T('unitP'), T('cls')]];
    en.points.forEach((p) => rows3.push([nm(S.dishes[p.i].name), XP(p.mix), XN(p.margin), T(p.cls)]));
    sheets.push({ name: T('xSheet3'), rows: rows3 });
  }
  sheets.push({ name: T('xSheetPL'), rows: plRows });
  DK.exportXlsx('menu-profit-' + (onlyPrices ? 'prices-' : '') + new Date().toISOString().slice(0, 10) + '.xlsx', sheets);
}
function printCards() {
  const U = T('units');
  $('#printArea').innerHTML = '<h1>' + esc(nm(S.name) || T('ownName')) + '</h1>' + A.dishes.map((x) => { const d = S.dishes[x.i], n = N.dishes[x.i]; return '<div class="rc"><h2>' + esc(nm(d.name)) + ' — ' + esc(M(x.price)) + ' · ' + esc(T('xFc')) + ' ' + esc(pc(x.cost.fc)) + '</h2><table><tr><th>' + esc(T('xIng')) + '</th><th>' + esc(T('xQty')) + '</th><th>' + esc(T('xWaste')) + '</th><th>' + esc(T('xCost')) + '</th></tr>' +
    n.ingredients.map((g) => { const l = x.cost.lines.filter((y) => y.j === g.j)[0], gd = d.ingredients[g.j]; return '<tr><td>' + esc(nm(gd.name)) + '</td><td>' + esc(g.qty === null ? '—' : E.plain(g.qty)) + ' ' + esc(U[gd.unit]) + '</td><td>' + esc(g.waste === null ? '—' : E.plain(g.waste)) + '</td><td>' + esc(l ? M(l.cost) : '—') + '</td></tr>'; }).join('') + '<tr><td colspan="3"><b>' + esc(T('xTotal')) + '</b></td><td><b>' + esc(M(x.cost.food)) + '</b></td></tr></table></div>'; }).join('');
  window.print();
}

/* ---------- v6: sales pasted, weeks into a month, what to change ---------- */
let sales = { text: '', res: null, place: {}, pick: {} }, monthSel = null;
const dShow = (iso) => { try { return new Date(iso + 'T00:00:00Z').toLocaleDateString(L() === 'ar' ? 'ar-u-nu-latn-ca-gregory' : L() === 'ur' ? 'ur-u-nu-latn-ca-gregory' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); } catch (e) { return iso; } };
const mShow = (ym) => { try { return new Date(ym + '-01T00:00:00Z').toLocaleDateString(L() === 'ar' ? 'ar-u-nu-latn-ca-gregory' : L() === 'ur' ? 'ur-u-nu-latn-ca-gregory' : 'en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' }); } catch (e) { return ym; } };
const todayIso = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const dishById = (id) => S.dishes.filter((d) => d.id === id)[0];
function salesNow() {
  if (!sales.res) return null;
  const r = sales.res;
  r.rows.forEach((x, k) => {
    if (sales.pick[k] !== undefined && x.ask) { x.qty = sales.pick[k]; x.asked = true; }
    if (sales.place[k] !== undefined) { x.dish = sales.place[k] === '-' ? null : sales.place[k]; x.how = sales.place[k] === '-' ? 'not' : 'placed'; }
  });
  const by = {}; r.rows.forEach((x) => { if (x.dish && x.qty !== null && x.qty !== undefined && !x.err) by[x.dish] = (by[x.dish] || 0) + x.qty; });
  const need = r.rows.filter((x) => !x.err && ((x.ask && !x.asked) || (!x.dish && x.how !== 'not' && x.how !== 'notSaved'))).length;
  const ok = r.rows.filter((x) => !x.err && x.dish && !(x.ask && !x.asked)).length;
  return { rows: r.rows, by: by, need: need, ok: ok };
}
function drawSales() {
  const out = $('#salesOut'), r = salesNow(); if ($('#salesText').value !== sales.text) $('#salesText').value = sales.text;
  $('#salesText').placeholder = T('sPh');
  if (!r) { out.innerHTML = '<p class="note">' + esc(T('sPeriod')) + '</p>'; return; }
  const rows = r.rows.filter((x) => x.err !== 'noQty' || x.dish || x.key);
  let h = '<p class="scount' + (r.need ? ' need' : '') + '" aria-live="polite">' + esc(T('sCount', r.rows.filter((x) => !x.err).length, r.ok, r.need)) + '</p><ul class="srows">';
  r.rows.forEach((x, k) => {
    if (x.err) { h += '<li class="off"><span class="nm" dir="auto">' + esc(x.raw) + '</span><span></span><span class="st">' + esc(T({ noQty: 'eNoQty', badQty: 'eBadQty', noName: 'eNoName', total: 'eTotal' }[x.err])) + '</span></li>'; return; }
    const d = x.dish ? dishById(x.dish) : null, waitAsk = x.ask && !x.asked, waitPlace = !x.dish && x.how !== 'not' && x.how !== 'notSaved';
    h += '<li class="' + (waitAsk || waitPlace ? 'need' : x.how === 'not' || x.how === 'notSaved' ? 'off' : '') + '"><span class="nm" dir="auto">' + esc(x.name) + '</span><span class="q">' + esc(x.qty === null || x.qty === undefined ? '?' : E.plain(x.qty)) + '</span>';
    if (waitAsk) h += '<div class="row"><span class="sub">' + esc(T('sAsk', x.ask.raw)) + '</span><button type="button" class="sm" data-sq="' + k + '" data-v="' + x.ask.dot + '">' + esc(E.plain(x.ask.dot)) + '</button><button type="button" class="sm" data-sq="' + k + '" data-v="' + x.ask.comma + '">' + esc(E.plain(x.ask.comma)) + '</button></div>';
    if (x.how === 'name' || x.how === 'saved' || x.how === 'placed') h += '<span class="st">✓ ' + esc(nm(d.name)) + ' · ' + esc(T(x.how === 'saved' ? 'sSaved' : 'sMatched')) + ' <button type="button" class="sm ghost" data-sun="' + k + '">' + esc(T('change')) + '</button></span>';
    else if (x.how === 'notSaved') h += '<span class="st">' + esc(T('sNot')) + ' · ' + esc(T('sSaved')) + ' <button type="button" class="sm ghost" data-sun="' + k + '">' + esc(T('change')) + '</button></span>';
    else h += '<select class="plain" data-splace="' + k + '" aria-label="' + esc(T('sPick') + ' ' + x.name) + '"><option value="">' + esc(T('sPick')) + '</option>' + S.dishes.map((dd) => '<option value="' + esc(dd.id) + '"' + (x.dish === dd.id ? ' selected' : '') + '>' + esc(nm(dd.name)) + '</option>').join('') + '<option value="-"' + (x.how === 'not' ? ' selected' : '') + '>' + esc(T('sNot')) + '</option></select>';
    h += '</li>';
  });
  h += '</ul>';
  const missing = S.dishes.filter((d) => r.by[d.id] === undefined).length;
  if (missing) h += '<p class="note">' + esc(T('sZero', missing)) + '</p>';
  if (r.need) h += '<p class="note">' + esc(T('sWait')) + '</p>';
  const pr = periodCheck();
  h += '<p class="sub sdates">' + esc(T('sDates')) + '</p><div class="sapply"><label class="sub">' + esc(T('sFrom')) + ' <input type="date" class="plain" id="salesStart" max="' + todayIso() + '" value="' + esc(sales.start || '') + '"></label>' +
    '<label class="sub">' + esc(T('sTo')) + ' <input type="date" class="plain" id="salesEnd" max="' + todayIso() + '" value="' + esc(sales.end || '') + '"></label></div>';
  if (pr.bad) h += '<p class="note need">' + esc(T('sBadRange')) + '</p>';
  if (pr.over.length) h += '<p class="note need" role="alert">' + esc(T('sOverlap', pr.over.map((o) => T('mWeek', dShow(o.from), dShow(o.to), E.daysIn(o.from, o.to))).join('، '))) + '</p>';
  h += '<div class="sapply">' + (pr.dated ? '<button type="button" class="primary" id="salesApply"' + (r.need || !pr.ok ? ' disabled' : '') + '>' + esc(T('bSaveP')) + '</button>' : '') +
    '<button type="button" class="' + (pr.dated ? 'ghost' : 'primary') + '" id="salesApplyOnly"' + (r.need ? ' disabled' : '') + '>' + esc(T('sApplyOnly')) + '</button></div><p class="note">' + esc(T('sPeriod')) + '</p>';
  out.innerHTML = h; lockIfClosed();
}
const isDay = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x || '');
function periodCheck() {
  const a = sales.start, b = sales.end, dated = isDay(a) && isDay(b);
  if (!dated) return { dated: false, ok: false, bad: false, over: [] };
  if (b < a) return { dated: true, ok: false, bad: true, over: [] };
  const over = E.overlaps(S, a, b); return { dated: true, ok: !over.length, bad: false, over: over };
}
/** A whole period of the recipe's own length: 7 days for «per week», a calendar month from its 1st to its last day for «per month». */
function fitsRecipe(a, b) {
  if (S.period === 'week') return E.daysIn(a, b) === 7;
  const dim = new Date(Date.UTC(+a.slice(0, 4), +a.slice(5, 7), 0)).getUTCDate();
  return a.slice(8) === '01' && b.slice(0, 7) === a.slice(0, 7) && +b.slice(8) === dim;
}
function applySales(dated) {
  const r = salesNow(); if (!r || r.need || closed) return;
  const pr = periodCheck(); if (dated && !pr.ok) return;
  const before = clone(S);
  S.salesNames = S.salesNames || {};
  r.rows.forEach((x) => { if (!x.err && x.dish && x.how === 'placed') S.salesNames[x.key] = x.dish; if (!x.err && x.how === 'not') S.salesNames[x.key] = '-'; });
  const q = {}; S.dishes.forEach((d) => { q[d.id] = r.by[d.id] !== undefined ? r.by[d.id] : 0; });
  let msg = T('sDone');
  if (dated) {
    const a = sales.start, b = sales.end, n = E.daysIn(a, b), fit = fitsRecipe(a, b);
    S.weeks = (S.weeks || []).concat([{ id: 'p' + a + '_' + b, start: a, end: b, qty: q, menu: E.snapMenu(S), saved: todayIso() }]); monthSel = a.slice(0, 7);
    if (fit) S.dishes.forEach((d) => { d.qty = q[d.id]; });
    msg = fit ? T('sDoneP', n) : T('sKept', n, T(S.period === 'week' ? 'perW' : 'perM'));
  } else S.dishes.forEach((d) => { d.qty = q[d.id]; });
  S = E.withIds(S); sales = { text: '', res: null, place: {}, pick: {} }; prev = before; drawAll(); persist(); DK.toast(msg);
}
function drawMonth() {
  const out = $('#monthOut'), months = Array.from(new Set((S.weeks || []).map((w) => w.start.slice(0, 7)))).sort();
  if (!months.length) { out.innerHTML = '<p class="note">' + esc(T('mNone')) + '</p>'; return; }
  if (!monthSel || months.indexOf(monthSel) < 0) monthSel = months[months.length - 1];
  const m = E.monthResult(S, monthSel), X = (v) => esc(T('mExact', E.money(L(), v, 2)));
  let h = '<label class="sub">' + esc(T('mPick')) + ' <select class="plain" id="monthSel">' + months.map((x) => '<option value="' + x + '"' + (x === monthSel ? ' selected' : '') + '>' + esc(mShow(x)) + '</option>').join('') + '</select></label><ul class="weeks">';
  m.weeks.forEach((w) => { const ins = w.inside.map((g) => T('mInside', nm(g.name), M(g.used), M(g.price), dShow(g.from))).join(' ');
    h += '<li><span>' + esc(T('mWeek', dShow(w.start), dShow(w.end), w.days)) + (ins ? '<small class="need" style="display:block">' + esc(ins) + '</small>' : '') + (w.held ? (w.saved ? '<small style="display:block" data-held>' + esc(T('mHeld', dShow(w.saved))) + '</small>' : '') : '<small class="need" style="display:block" data-legacy>' + esc(T('mLegacy')) + '</small>') + ((list) => w.held && !list ? '' : '<small style="display:block" data-prices>' + esc(T('mPrices', list)) + '</small>')(w.prices.filter((p) => (S.priceLog || []).some((e) => e.key === p.key)).map((p) => nm(p.name) + ' ' + M(p.price) + ' ' + T('vPack', E.plain(p.packSize), (T('units') || {})[p.packUnit] || p.packUnit)).join('، ')) + '</span><span class="v">' + (w.ok ? esc(M(w.profit, 0)) + '<small style="display:block">' + X(w.profit) + '</small>' : '—') + '</span><span><button type="button" class="sm ghost" data-wdel="' + esc(w.id || w.start) + '">' + esc(T('mDel')) + '</button></span></li>'; });
  h += '</ul>';
  m.overlap.forEach((o) => { h += '<p class="need" role="alert" data-overlap>' + esc(T('mOverlap', dShow(o.start), dShow(o.end), dShow(o.other.start), dShow(o.other.end))) + '</p>'; });
  if (m.ok) h += '<div class="mtot"><b>' + esc(T('mTotal')) + '</b><span class="v">' + esc(M(m.profit, 0)) + '<small style="display:block">' + X(m.profit) + '</small></span></div>';
  h += '<p class="note">' + esc(T('mDays', m.days, m.daysInMonth)) + (m.gaps.map((g) => ' ' + T('mGap', dShow(g.after), dShow(g.before))).join('')) + m.spill.map((x) => ' ' + T('mSpill', x.out, mShow(monthSel))).join('') + '</p>';
  out.innerHTML = h; lockIfClosed();
}
function drawMoves() {
  const out = $('#movesOut'), V = E.moves(S), per = T('vPer'), chName = (id) => { const c = S.channels.filter((x) => x.id === id)[0]; return c ? nm(c.name) : id; };
  if (!V.ready) { out.innerHTML = '<li class="none"><span></span><span class="n">' + esc(T('vWait')) + '</span></li>'; return; }
  if (!V.list.length) { out.innerHTML = '<li class="none"><span></span><span class="n">' + esc(T('vNone')) + '</span></li>'; return; }
  const alt = {}, main = V.list.filter((v) => { if (v.kind !== 'takeOff') return true; const has = V.list.some((u) => u.kind === 'endLoss' && u.dish === v.dish && u.ch === v.ch); if (has) alt[v.dish + '|' + v.ch] = v; return !has; });
  const COST = { rise: 1, promo: 1, pack: 1 }, TOP = 5, money = main.filter((v) => !v.push), push = main.filter((v) => v.push);
  const card = (v) => {
    const Q = (x) => L() === 'en' ? '“' + x + '”' : '«' + x + '»', dn = v.dish !== undefined ? Q(nm(S.dishes[v.dish].name)) : '', ch = v.ch ? chName(v.ch) : '';
    const title = { endLoss: () => T('vEnd', dn, ch, M(v.from), M(v.to)), takeOff: () => T('vOff', dn, ch), rise: () => T('vRise', Q(nm(v.name))), promo: () => T('vPromo', ch), pack: () => T('vPackT', ch),
      appRise: () => T('vAppRise', ch, E.pct(v.pct / 100)), hallFc: () => T('vHall', dn, M(v.from), M(v.to)), push: () => T('vPush', dn) }[v.kind]();
    const a = v.kind === 'endLoss' ? alt[v.dish + '|' + v.ch] : null;
    const note = { endLoss: () => T('vEndN', M(v.profitAfter)) + (a ? ' ' + T('vAlt', M(a.gain, 0) + per) : ''), takeOff: () => T('vOffN', M(-v.perDish), E.plain(Math.round(v.qty))),
      rise: () => T('vRiseN', M(v.from), M(v.to), T('vPack', E.plain(v.packSize), (T('units') || {})[v.packUnit] || v.packUnit), v.since ? dShow(v.since) : ''),
      promo: () => T('vPromoN', E.pct(v.pct / 100)), pack: () => T('vPackN', M(v.perRiyal) + per, E.plain(Math.round(v.orders))), appRise: () => T('vAppRiseN', v.losses),
      hallFc: () => T('vHallN', E.pct(v.fc), E.pct(v.target)), push: () => T('vPushN', M(10 * v.perDish)) }[v.kind]();
    const head = v.push ? '<span class="g">' + esc(T('vPlate', M(v.perDish))) + '</span><small class="x">' + esc(T('mExact', E.money(L(), v.perDish, 2))) + '</small>'
      : (COST[v.kind] ? '<span class="g bad">' + esc(T('vCost', M(v.gain, 0))) + esc(per) + '</span>' : '<span class="g">+' + esc(M(v.gain, 0)) + esc(per) + '</span>') + '<small class="x">' + esc(T('mExact', E.money(L(), v.gain, 2))) + '</small>';
    return '<li><b>' + esc(title) + '</b>' + head + '<span class="n">' + esc(note) + '</span></li>';
  };
  const shown = movesAll ? money : money.slice(0, TOP), rest = money.length - shown.length;
  out.innerHTML = shown.map(card).join('') + (rest > 0 || movesAll && money.length > TOP ? '<li class="more"><button type="button" class="ghost" id="movesMore" aria-expanded="' + movesAll + '">' + esc(movesAll ? T('vLess') : T('vMore', rest)) + '</button></li>' : '') +
    (push.length ? '<li class="sep"><b>' + esc(T('vPushH')) + '</b></li>' + push.map(card).join('') : '');
}
let movesAll = false;
// v7.2 (coordinator 2026-12-25): the saved months live in this browser only, so the owner can save them, with the menu, to a file and open it elsewhere.
// The file is the page's own state, nothing else; opening one replaces the page's state after checking its shape, and can be undone.
const FILE_KIND = 'dashio-menu-profit';
$('#fileSave').addEventListener('click', () => {
  if (closed) return;
  const days = (S.weeks || []).reduce((n, w) => n + E.daysIn(w.start, E.periodEnd(w)), 0);
  DK.downloadBlob('menu-profit-' + todayIso() + '.json', new Blob([JSON.stringify({ kind: FILE_KIND, v: 7, saved: todayIso(), S: S })], { type: 'application/json' }));
  $('#fileMsg').textContent = T('fSaved', days);
});
const fileState = (o) => {
  if (!o || o.kind !== FILE_KIND || !o.S || !Array.isArray(o.S.dishes) || !Array.isArray(o.S.channels)) return null;
  const isDay = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
  if (o.S.weeks !== undefined && (!Array.isArray(o.S.weeks) || !o.S.weeks.every((w) => w && isDay(w.start) && (w.end === undefined || isDay(w.end)) && w.qty && typeof w.qty === 'object'))) return null;
  if (o.S.priceLog !== undefined && (!Array.isArray(o.S.priceLog) || !o.S.priceLog.every((l) => l && isDay(l.from) && typeof l.key === 'string'))) return null;
  if ((o.S.weeks || []).some((w) => w.menu !== undefined && !E.heldMenu(w))) return null;
  const W = o.S.weeks || []; if (W.some((w, i) => E.overlaps({ weeks: W.filter((x, j) => j !== i) }, w.start, E.periodEnd(w)).length)) return 'overlap';
  return o.S;
};
$('#fileLoad').addEventListener('change', (e) => {
  const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f || closed) return;
  f.text().then((txt) => {
    let st = null; try { st = fileState(JSON.parse(txt)); } catch (err) { st = null; }
    if (!st || st === 'overlap') { $('#fileMsg').textContent = T(st === 'overlap' ? 'fOverlap' : 'fBad'); return; }
    const before = clone(S); S = E.withIds(st); sel = 0; prev = before; drawAll(); persist(); $('#fileMsg').textContent = T('fLoaded', (S.weeks || []).length);
  }).catch(() => { $('#fileMsg').textContent = T('fBad'); });
});
// the server's purchase answer can arrive after the first drawing (kit.js checkPurchase): draw the locks again when it does
document.addEventListener('dk:entitled', () => drawAll());
$('#movesOut').addEventListener('click', (e) => { if (e.target.closest('#movesMore')) { movesAll = !movesAll; drawMoves(); } });
$('#salesRead').addEventListener('click', () => { if (closed) return; sales.text = $('#salesText').value; sales.res = sales.text.trim() ? E.salesRead(sales.text, S) : null; sales.place = {}; sales.pick = {}; drawSales(); });
$('#salesText').addEventListener('input', (e) => { sales.text = e.target.value; });
$('#p-sales').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || closed) return;
  if (b.dataset.sq !== undefined) { sales.pick[+b.dataset.sq] = +b.dataset.v; return drawSales(); }
  if (b.dataset.sun !== undefined) { const k = +b.dataset.sun; sales.place[k] = ''; sales.res.rows[k].dish = null; sales.res.rows[k].how = null; return drawSales(); }
  if (b.id === 'salesApply') return applySales(true);
  if (b.id === 'salesApplyOnly') return applySales(false);
  if (b.dataset.wdel) { const before = clone(S); S.weeks = (S.weeks || []).filter((w) => (w.id || w.start) !== b.dataset.wdel); prev = before; persist(); return drawMonth(); }
});
$('#p-sales').addEventListener('change', (e) => {
  const el = e.target; if (closed) return;
  if (el.dataset.splace !== undefined) { const k = +el.dataset.splace; if (el.value) sales.place[k] = el.value; else delete sales.place[k]; if (!el.value) { sales.res.rows[k].dish = null; sales.res.rows[k].how = null; } return drawSales(); }
  if (el.id === 'salesStart') { sales.start = el.value; if (!sales.end && isDay(el.value)) sales.end = E.addDays(el.value, S.period === 'week' ? 6 : 0); return drawSales(); }
  if (el.id === 'salesEnd') { sales.end = el.value; return drawSales(); }
  if (el.id === 'monthSel') { monthSel = el.value; return drawMonth(); }
});
$('#p-book').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b || closed) return;
  if (b.dataset.bchg !== undefined) { bookOpen = +b.dataset.bchg; return drawBook(); }
  if (b.dataset.bsave !== undefined) {
    const k = +b.dataset.bsave, e0 = E.priceBook(S)[k], from = ($('[data-bfrom="' + k + '"]') || {}).value, raw = ($('[data-bnew="' + k + '"]') || {}).value;
    const r = DK.readTyped(raw || ''); if (!e0 || !/^\d{4}-\d{2}-\d{2}$/.test(from || '') || r.value === null || r.value === undefined || !(r.value > 0)) { DK.toast(T('bNew')); return; }
    const f = R.fields[pIng(e0.uses[0].dish, e0.uses[0].ing, 'packPrice')], was = f && f.value !== undefined && !f.err ? f.value : null; if (was === null) return;
    change(() => { S.priceLog = (S.priceLog || []).filter((x) => !(x.key === e0.key && x.from === from)); S.priceLog.push({ key: e0.key, was: was, price: r.value, from: from }); e0.uses.forEach((u) => { S.dishes[u.dish].ingredients[u.ing].packPrice = r.value; }); });
    bookOpen = null; return drawBook();
  }
});
// for the tests: what the page understood and shows (read-only)
window.MenuProfitPage = { evaluate: () => O, state: () => clone(S) };
drawAll();
if (closed) applyOwn();
}
