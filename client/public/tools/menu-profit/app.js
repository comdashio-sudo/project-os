{
const E = window.MenuEngine;
const P = { slug: 'menu-profit', name: { ar: 'ربح المنيو', en: 'Menu Profit' }, tagline: { ar: 'تكلفة الوجبة وتسعير المنيو', en: 'Recipe costing & menu pricing' }, status: 'trial',
  full: { ar: ['تصدير بطاقات التكلفة والربح حسب القناة إلى Excel', 'أطباق غير محدودة لمنيو مطعمك', 'حفظ أكثر من منيو والرجوع لأي نسخة', 'طباعة بطاقات الوصفات للمطبخ'],
    en: ['Excel export of costing cards and profit by channel', 'Unlimited dishes for your own menu', 'Save several menus and go back to any version', 'Print recipe cards for the kitchen'] } };
const OWN_MAX = 5, SAMPLE_MAX = 10;
const D = {
  ar: {
    eyebrow: 'تكلفة الوجبة وتسعير المنيو', h1: 'كم يربح البرجر فعلاً… <em>في الصالة وعلى كل تطبيق توصيل؟</em>',
    lead: 'اكتب مكوّنات الطبق بأسعار شرائك وعمولة كل تطبيق من عقدك، فتعرف تكلفة الطعام وربح الطبق في كل قناة، والأطباق التي تخسر مع كل طلب، والسعر الصحيح، وأفضل 3 خطوات ترفع ربحك الشهري.',
    c1: 'تكلفة الطعام ونسبتها لكل طبق', c2: 'الصالة والتوصيل والتطبيقات جنباً إلى جنب', c3: 'هندسة المنيو: نجوم وألغاز', c4: 'سعر مقترح تطبّقه بضغطة',
    modeSample: 'منيو تجريبي لمطعم وهمي · عدّل أي رقم', modeOwn: (n) => 'منيو مطعمك · التجربة: ' + n + ' من ' + OWN_MAX + ' أطباق', ownName: 'منيو مطعمي',
    btnOwn: 'ابدأ منيو مطعمي', btnSample: 'ارجع للمنيو التجريبي', apply: 'طبّق أفضل 3 خطوات', undo: 'تراجع', export: 'بطاقات التكلفة Excel', save: 'احفظ المنيو', print: 'اطبع بطاقات الوصفات',
    kMonth: 'ربح المنيو الشهري', kMonthSub: 'بعد العمولات والتكاليف المدخلة', kLoss: 'تخسره على التوصيل شهرياً', kLossSub: (n) => n ? 'في ' + n + ' من تركيبات طبق × قناة' : 'لا خسارة على أي قناة',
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
    sold: (q) => q + ' طبق/شهر', monthP: 'ربحه الشهري', priceOn: 'السعر', cutVat: 'الضريبة', cutFood: 'الطعام', cutPack: 'التغليف', cutLab: 'العمالة', cutComm: 'العمولة والرسوم', cutPromo: 'خصومات تتحملها', cutPay: 'رسوم الدفع', cutDel: 'التوصيل', cutProfit: 'ربحك', priceMark: 'الخط الأبيض = سعر البيع',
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
    kMonth: 'Monthly menu profit', kMonthSub: 'After commissions and the costs entered', kLoss: 'Lost on delivery each month', kLossSub: (n) => n ? 'in ' + n + ' dish × channel pairs' : 'No loss on any channel',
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
    sold: (q) => q + ' a month', monthP: 'Monthly profit', priceOn: 'Price', cutVat: 'VAT', cutFood: 'Food', cutPack: 'Packaging', cutLab: 'Labour', cutComm: 'Commission & fees', cutPromo: 'Discounts you fund', cutPay: 'Payment fees', cutDel: 'Delivery', cutProfit: 'Your profit', priceMark: 'White line = selling price',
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
  }
};
DK.init(P, D);

/* ---------- state ---------- */
const clone = (o) => JSON.parse(JSON.stringify(o));
function fresh() { const m = E.sample(); m.mode = 'sample'; return m; }
let S = fresh(), prev = null, sel = 0, tab = 'recipe', measure = 'true';
const saved = DK.load('draft', null);
if (saved && saved.v === 1 && saved.S && Array.isArray(saved.S.dishes) && Array.isArray(saved.S.channels)) { S = saved.S; sel = Math.min(saved.sel || 0, Math.max(S.dishes.length - 1, 0)); }
let saveTimer; function persist() { clearTimeout(saveTimer); saveTimer = setTimeout(() => DK.save('draft', { v: 1, S: S, sel: sel }), 400); }

/* ---------- helpers ---------- */
const $ = DK.$, esc = DK.esc, L = () => DK.lang, T = (k, a, b) => DK.t(k, a, b);
const nm = (x) => E.name(x, L());
const M = (n, d) => E.money(L(), n, d);
const pc = (x, d) => E.pct(x, d);
const val = (v) => v === null || v === undefined ? '' : String(v);
const CLS_COLOR = { star: '#2ED3C6', workhorse: '#7FB2FF', puzzle: '#FFC857', dead: '#FF7A7A' };
const CUTS = [['vat', 'cutVat', '#28507A'], ['food', 'cutFood', '#7FB2FF'], ['packaging', 'cutPack', '#9DB3C8'], ['labour', 'cutLab', '#4E7BA6'], ['commission', 'cutComm', '#FF9F7A'], ['promo', 'cutPromo', '#FFC857'], ['payment', 'cutPay', '#B8E986'], ['delivery', 'cutDel', '#5AE0A8']];
function tone(p, price) { if (p < -0.004) return 'neg'; const m = price > 0 ? p / price : 0; return m < 0.08 ? 'low' : m < 0.25 ? 'mid' : 'hi'; }
function fcTone(fc) { const t = (DK.num(S.targetFc) || 30) / 100; return fc === null ? '' : fc > t + 0.05 ? 'bad' : fc > t + 0.01 ? 'warn' : 'good'; }
const ICON_X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
function chById(id) { return S.channels.find((c) => c.id === id); }
let A = null, R = null;
function compute() { R = E.read(S, L()); A = R.A; }

/* ---------- top: KPIs, matrix, reading ---------- */
function drawKpis() {
  const lossM = A.losses.reduce((s, l) => s + l.monthly, 0), t = R.top || { gain: 0, after: A.total.monthly, actions: [] };
  const k = [
    { c: A.total.monthly < 0 ? 'bad' : 'good', l: T('kMonth'), v: M(A.total.monthly, 0), s: T('kMonthSub') },
    { c: A.losses.length ? 'bad' : 'good', l: T('kLoss'), v: M(-lossM, 0), s: T('kLossSub', A.losses.length) },
    { c: fcTone(A.fcAvg) === 'bad' ? 'warn' : '', l: T('kFc'), v: pc(A.fcAvg), s: T('kFcSub', pc((DK.num(S.targetFc) || 30) / 100)) },
    { c: 'good', l: T('kTop'), v: t.gain > 0.5 ? '+' + M(t.gain, 0) : '—', s: T('kTopSub', M(t.after, 0)) }
  ];
  $('#kpis').innerHTML = k.map((x) => '<div class="kpi ' + x.c + '"><span>' + esc(x.l) + '</span><b>' + esc(x.v) + '</b><i>' + esc(x.s) + '</i></div>').join('');
}
function drawMatrix() {
  const en = E.engineering(S, 'true', A), cls = {}; en.points.forEach((p) => { cls[p.i] = p.cls; });
  let h = '<thead><tr><th class="dish">' + esc(T('colDish')) + '</th><th class="n hm">' + esc(T('colPrice')) + '</th><th class="n hm">' + esc(T('colFc')) + '</th>' +
    A.channels.map((c) => '<th class="chh">' + esc(nm(c.name)) + '</th>').join('') + '<th class="n hm">' + esc(T('colMonth')) + '</th><th class="hm">' + esc(T('colClass')) + '</th></tr></thead><tbody>';
  A.dishes.forEach((x) => {
    const c = cls[x.i];
    h += '<tr' + (x.i === sel ? ' class="sel"' : '') + '><td class="dish"><button type="button" class="dbtn" data-open="' + x.i + '">' + esc(nm(x.name) || '—') + '<small>' + esc(T('perMonthQty', DK.fmt(x.qty, 0))) + '</small></button></td>' +
      '<td class="n hm">' + esc(x.price ? M(x.price) : '—') + '</td><td class="n hm"><span class="pill ' + (fcTone(x.cost.fc) || 'mut') + '">' + esc(pc(x.cost.fc)) + '</span></td>' +
      x.cells.map((cell) => '<td class="cellp ' + (x.incomplete ? '' : tone(cell.profit, cell.price)) + '">' + (x.incomplete ? '—' : '<span class="ltr">' + esc(DK.fmt(cell.profit, 2)) + '</span>') + '</td>').join('') +
      '<td class="n hm"><b>' + esc(x.incomplete ? '—' : M(x.monthly, 0)) + '</b></td><td class="hm">' + (c ? '<span class="pill" style="color:' + CLS_COLOR[c] + '">' + esc(T(c)) + '</span>' : '') + '</td></tr>';
  });
  h += '</tbody><tfoot><tr><td class="dish">' + esc(T('total')) + '</td><td class="hm"></td><td class="hm"></td>' + A.channels.map((c) => '<td class="n" style="text-align:center"><span class="dsk">' + esc(M(A.perCh[c.id].monthly, 0)) + '</span><span class="mob ltr">' + esc(DK.compact(A.perCh[c.id].monthly)) + '</span></td>').join('') + '<td class="n hm">' + esc(M(A.total.monthly, 0)) + '</td><td class="hm"></td></tr></tfoot>';
  $('#matrix').innerHTML = h;
  $('#mxLeg').innerHTML = [['neg', 'rgba(255,122,122,.5)', 'legNeg'], ['low', 'rgba(255,200,87,.4)', 'legLow'], ['mid', 'rgba(46,211,198,.25)', 'legMid'], ['hi', 'rgba(46,211,198,.6)', 'legHi']].map((l) => '<li><i style="background:' + l[1] + '"></i>' + esc(T(l[2])) + '</li>').join('');
}
function drawReading() { DK.analyst($('#ai'), { summary: R.summary, insights: R.insights }); }
function drawBar() {
  const own = S.mode === 'own';
  $('#menuName').textContent = own ? (nm(S.name) || T('ownName')) : nm(S.name);
  $('#menuMode').textContent = own ? T('modeOwn', S.dishes.length) : T('modeSample');
  $('#btnMode').textContent = own ? T('btnSample') : T('btnOwn');
  $('#btnApply').textContent = T('apply');
  $('#btnApply').disabled = !(R.top && R.top.actions.length);
  $('#btnUndo').hidden = !prev;
  $('#sampleBadge').hidden = own;
}

/* ---------- recipe tab ---------- */
function curDish() { return S.dishes[sel]; }
function drawDishbar() {
  const own = S.mode === 'own';
  let h = A.dishes.map((x) => '<button type="button" data-sel="' + x.i + '" aria-pressed="' + (x.i === sel) + '">' + esc(nm(x.name) || '—') + '<span class="fcd ' + fcTone(x.cost.fc) + '">' + esc(pc(x.cost.fc)) + '</span></button>').join('');
  h += own ? '<button type="button" id="addDish" class="' + (S.dishes.length >= OWN_MAX ? 'lock' : '') + '">' + esc(T('addDish', S.dishes.length, OWN_MAX)) + '</button>' : '';
  $('#dishbar').innerHTML = h;
  const sc = $('#dishbar').parentElement, b = $('#dishbar [aria-pressed="true"]');
  if (b) { const r = b.getBoundingClientRect(), c = sc.getBoundingClientRect(); if (r.left < c.left || r.right > c.right) sc.scrollLeft += (r.left - c.left) - (c.width - r.width) / 2; }
}
function drawDishForm() {
  const d = curDish(); if (!d) { $('#dishForm').innerHTML = ''; return; }
  const f = (key, label, unit, ph) => '<label' + (key === 'name' ? ' class="wide"' : '') + '><span>' + esc(T(label)) + '</span><div class="field"><input data-d="' + key + '" ' + (key === 'name' ? 'type="text" placeholder="' + esc(T(ph || 'phDish')) + '"' : 'inputmode="decimal"') + ' value="' + esc(key === 'name' ? nm(d.name) : val(d[key])) + '">' + (unit ? '<span>' + esc(T(unit)) + '</span>' : '') + '</div></label>';
  $('#dishForm').innerHTML = '<div class="dishform">' + f('name', 'dishName') + f('price', 'price', 'sar') + f('qty', 'qty', 'perMonth') + f('packaging', 'pack', 'sar') + f('labour', 'labour', 'sar') + '</div>' +
    (S.dishes.length > 1 ? '<div class="row" style="margin-top:10px"><button type="button" class="sm ghost" id="delDish">' + esc(T('delDish')) + '</button></div>' : '');
}
function unitOpts(v) { const U = T('units'); return Object.keys(E.UNITS).map((u) => '<option value="' + u + '"' + (u === v ? ' selected' : '') + '>' + esc(U[u]) + '</option>').join(''); }
function drawIngs() {
  const d = curDish(); if (!d) { $('#ings').innerHTML = ''; return; }
  const box = (j, key, label, ph) => '<label' + (key === 'name' ? ' class="nm"' : '') + '><span>' + esc(T(label)) + '</span><input class="plain" data-i="' + j + '" data-k="' + key + '" ' + (key === 'name' ? 'type="text" placeholder="' + esc(T('phIng')) + '"' : 'inputmode="decimal"') + ' value="' + esc(key === 'name' ? nm(d.ingredients[j].name) : val(d.ingredients[j][key])) + '"></label>';
  const sel2 = (j, key, label) => '<label><span>' + esc(T(label)) + '</span><select class="plain" data-i="' + j + '" data-k="' + key + '">' + unitOpts(d.ingredients[j][key]) + '</select></label>';
  $('#ings').innerHTML = d.ingredients.map((g, j) => '<div class="ing" id="ing-' + j + '">' + box(j, 'name', 'iName') + box(j, 'packPrice', 'iPackPrice') + box(j, 'packSize', 'iPackSize') + sel2(j, 'packUnit', 'iUnit') +
    box(j, 'qty', 'iQty') + sel2(j, 'unit', 'iUseUnit') + box(j, 'waste', 'iWaste') + '<div class="cost"><span class="sub" style="font-size:12px">' + esc(T('iCost')) + '</span><b data-cost="' + j + '"></b><span class="sh"><i data-sh="' + j + '"></i></span></div>' +
    '<button type="button" class="rm" data-rm="' + j + '" aria-label="' + esc(T('del')) + '" title="' + esc(T('del')) + '">' + ICON_X + '</button><div class="msg" data-msg="' + j + '" hidden></div></div>').join('');
  updateIngOutputs();
}
function updateIngOutputs() {
  const x = A.dishes[sel]; if (!x) return;
  $('#ingCount').textContent = T('ingCount', x.cost.lines.length);
  x.cost.lines.forEach((l) => {
    const b = document.querySelector('[data-cost="' + l.j + '"]'); if (!b) return;
    b.textContent = M(l.cost); document.querySelector('[data-sh="' + l.j + '"]').style.width = (l.share * 100).toFixed(1) + '%';
    const row = $('#ing-' + l.j); row.classList.toggle('top', !!(x.cost.top && x.cost.top.j === l.j)); row.classList.toggle('err', l.error === 'unit');
    const msg = document.querySelector('[data-msg="' + l.j + '"]'); msg.hidden = l.error !== 'unit'; msg.textContent = T('unitErr');
  });
  const fc = x.cost.fc, t = (DK.num(S.targetFc) || 30) / 100, col = fcTone(fc) === 'bad' ? 'var(--bad)' : fcTone(fc) === 'warn' ? 'var(--warn)' : 'var(--tq)', C = 2 * Math.PI * 26;
  $('#costsum').innerHTML = '<div class="kpi"><span>' + esc(T('foodCost')) + '</span><b>' + esc(M(x.cost.food)) + '</b><i>' + esc(T('kFcSub', pc(t))) + '</i></div>' +
    '<div class="kpi gaugew"><svg class="gauge" viewBox="0 0 64 64" aria-hidden="true"><circle class="bgc" cx="32" cy="32" r="26"/><circle class="fg" cx="32" cy="32" r="26" stroke="' + col + '" stroke-dasharray="' + (C * Math.min(fc || 0, 1)).toFixed(1) + ' ' + C.toFixed(1) + '"/></svg><div><span>' + esc(T('fcPct')) + '</span><b style="color:' + col + '">' + esc(pc(fc)) + '</b></div></div>' +
    '<div class="kpi"><span>' + esc(T('driver')) + '</span><b style="font-size:18px">' + esc(x.cost.top ? nm(x.cost.top.name) || '—' : '—') + '</b><i>' + esc(x.cost.top ? pc(x.cost.top.share) + ' · ' + M(x.cost.top.cost) : '') + '</i></div>';
}
function drawSide() {
  const x = A.dishes[sel], d = curDish(); if (!x) { $('#chs').innerHTML = ''; return; }
  $('#chs').innerHTML = x.cells.map((c, ci) => {
    const ch = A.channels[ci], neg = !x.incomplete && c.profit < -0.004, costs = CUTS.map((k) => [k, Math.max(c.parts[k[0]] || 0, 0) + (k[0] === 'commission' ? Math.max(c.parts.appFee || 0, 0) : 0)]);
    const sumCost = costs.reduce((s, k) => s + k[1], 0), scale = Math.max(c.price, sumCost, 0.01);
    const segs = costs.map((k) => k[1] > 0 ? '<i style="width:' + (k[1] / scale * 100).toFixed(2) + '%;background:' + k[0][2] + '" title="' + esc(T(k[0][1])) + '"></i>' : '').join('') + (c.profit > 0 ? '<i style="width:' + (c.profit / scale * 100).toFixed(2) + '%;background:#2ED3C6"></i>' : '');
    const mark = '<span class="pm" style="inset-inline-start:calc(' + (c.price / scale * 100).toFixed(2) + '% - 1px)"></span>';
    const big3 = costs.filter((k) => k[0][0] !== 'vat' && k[1] > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 3);
    const be = neg ? E.priceForProfit(S, d, ch, 0) : null;
    return '<div class="chc' + (neg ? ' neg' : '') + '"><div class="t"><b>' + esc(nm(ch.name)) + '</b>' + (neg ? '<span class="pill bad">' + esc(T('loses')) + '</span>' : '<span class="pill mut">' + esc(T('kind_' + ch.kind)) + '</span>') + '</div>' +
      '<div class="pr"><strong>' + esc(x.incomplete ? '—' : M(c.profit)) + '</strong><span>' + esc(T('perDish')) + ' · ' + esc(T('margin', pc(c.margin))) + '</span></div>' +
      '<div class="stk" role="img" aria-label="' + esc(T('priceMark')) + '">' + segs + mark + '</div>' +
      '<dl><dt>' + esc(T('priceOn')) + '</dt><dd>' + esc(M(c.price)) + '</dd>' + big3.map((k) => '<dt>' + esc(T(k[0][1])) + '</dt><dd>−' + esc(M(k[1])) + '</dd>').join('') +
      '<dt>' + esc(T('monthP')) + '</dt><dd><b>' + esc(M(c.monthly, 0)) + '</b> · ' + esc(T('sold', DK.fmt(c.qty, 0))) + '</dd></dl>' +
      (be !== null && neg ? '<div class="fix">' + esc(T('breakeven', M(E.ceilTo(be, 0.5)))) + '</div>' : '') + '</div>';
  }).join('');
  $('#chLeg').innerHTML = CUTS.map((k) => '<li><i style="background:' + k[2] + '"></i>' + esc(T(k[1])) + '</li>').join('') + '<li><i style="background:#2ED3C6"></i>' + esc(T('cutProfit')) + '</li><li><i style="background:#fff;width:3px"></i>' + esc(T('priceMark')) + '</li>';
}

/* ---------- channels tab ---------- */
function drawChannels() {
  $('#vatReg').checked = !!S.vatRegistered;
  const fld = (c, key, label, unit) => '<label><span>' + esc(T(label)) + '</span><div class="field"><input data-c="' + c.id + '" data-k="' + key + '" inputmode="decimal" value="' + esc(val(c[key])) + '">' + (unit ? '<span>' + esc(unit) + '</span>' : '') + '</div></label>';
  $('#cheds').innerHTML = S.channels.map((c) => {
    const app = c.kind === 'app', own = c.kind === 'own';
    return '<div class="ched"><div class="hd"><span class="pill ' + (app ? 'warn' : 'info') + '">' + esc(T('kind_' + c.kind)) + '</span>' + (app && S.channels.filter((x) => x.kind === 'app').length > 1 ? '<button type="button" class="sm ghost grow" data-delch="' + c.id + '">' + esc(T('delCh')) + '</button>' : '') + '</div>' +
      '<label><span>' + esc(T('chName')) + '</span><div class="field"><input data-c="' + c.id + '" data-k="name" type="text" value="' + esc(nm(c.name)) + '"></div></label>' +
      '<div class="grid2">' + (app ? fld(c, 'commission', 'commission', '%') + fld(c, 'fixedFee', 'fixedFee', T('sar')) + fld(c, 'promo', 'promo', '%') : '') +
      fld(c, 'payment', 'payment', '%') + (own ? fld(c, 'delivery', 'delivery', T('sar')) : '') + fld(c, 'items', 'items', '') + fld(c, 'share', 'share', '%') + (c.kind !== 'dine' ? fld(c, 'uplift', 'uplift', '%') : '') + '</div>' +
      '<label class="toggle"><input type="checkbox" data-c="' + c.id + '" data-k="packaging"' + (c.packaging ? ' checked' : '') + '><span>' + esc(T('packOn')) + '</span></label>' +
      '<div class="res" data-res="' + c.id + '"></div></div>';
  }).join('');
  updateChannelOutputs();
}
function updateChannelOutputs() {
  S.channels.forEach((c) => { const el = document.querySelector('[data-res="' + c.id + '"]'); if (!el) return; const p = A.perCh[c.id]; el.innerHTML = T('chRes', '<b>' + esc(M(p.monthly, 0)) + '</b>', '<b>' + esc(M(p.qty > 0 ? p.monthly / p.qty : 0)) + '</b>'); }); // template is a fixed dictionary string
}

/* ---------- menu engineering tab ---------- */
function drawEngineering() {
  DK.$$('#measure button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === measure)));
  const en = E.engineering(S, measure, A), holder = $('#scatter'), W = Math.max(holder.clientWidth || 600, 280), H = W < 500 ? 280 : 340, rtl = L() === 'ar';
  const pad = { l: 56, r: 14, t: 16, b: 34 };
  const pts = en.points; if (!pts.length) { holder.innerHTML = ''; $('#quads').innerHTML = ''; drawQty(en); return; }
  const xMax = Math.max(...pts.map((p) => p.mix), en.popT) * 1.15, ys = pts.map((p) => p.margin).concat([en.marT]);
  let yMin = Math.min(0, ...ys), yMax = Math.max(...ys); const span = (yMax - yMin) || 1; yMax += span * 0.12; yMin -= yMin < 0 ? span * 0.08 : 0;
  const X = (v) => { const x = pad.l + v / xMax * (W - pad.l - pad.r); return rtl ? W - x : x; }, Y = (v) => pad.t + (yMax - v) / (yMax - yMin) * (H - pad.t - pad.b);
  const x0 = rtl ? W - pad.l : pad.l, x1 = rtl ? pad.r : W - pad.r, xp = X(en.popT), yp = Y(en.marT);
  const rect = (xa, xb, ya, yb, col) => '<rect x="' + Math.min(xa, xb) + '" y="' + Math.min(ya, yb) + '" width="' + Math.abs(xb - xa) + '" height="' + Math.abs(yb - ya) + '" fill="' + col + '" opacity=".07"/>';
  let s = '<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" aria-label="' + esc(T('tEng')) + '">';
  s += rect(xp, x1, pad.t, yp, CLS_COLOR.star) + rect(xp, x1, yp, H - pad.b, CLS_COLOR.workhorse) + rect(x0, xp, pad.t, yp, CLS_COLOR.puzzle) + rect(x0, xp, yp, H - pad.b, CLS_COLOR.dead);
  for (let k = 0; k <= 4; k++) { const v = yMin + (yMax - yMin) * k / 4, y = Y(v); s += '<line x1="' + x0 + '" x2="' + x1 + '" y1="' + y + '" y2="' + y + '" stroke="#1E3A5C"/><text x="' + (rtl ? W - 6 : 6) + '" y="' + (y + 4) + '" text-anchor="' + (rtl ? 'end' : 'start') + '">' + esc(DK.fmt(v, Math.abs(yMax - yMin) < 10 ? 1 : 0)) + '</text>'; }
  if (yMin < 0) s += '<line x1="' + x0 + '" x2="' + x1 + '" y1="' + Y(0) + '" y2="' + Y(0) + '" stroke="#FF7A7A" stroke-opacity=".6"/>';
  s += '<line x1="' + xp + '" x2="' + xp + '" y1="' + pad.t + '" y2="' + (H - pad.b) + '" stroke="#9DB3C8" stroke-dasharray="5 4"/><line x1="' + x0 + '" x2="' + x1 + '" y1="' + yp + '" y2="' + yp + '" stroke="#9DB3C8" stroke-dasharray="5 4"/>';
  const ql = (cls, x, y, anchor) => '<text class="ql" x="' + x + '" y="' + y + '" text-anchor="' + anchor + '" fill="' + CLS_COLOR[cls] + '">' + esc(T(cls + 'L')) + '</text>';
  const endA = rtl ? 'start' : 'end', startA = rtl ? 'end' : 'start';
  s += ql('star', x1 + (rtl ? 6 : -6), pad.t + 14, endA) + ql('workhorse', x1 + (rtl ? 6 : -6), H - pad.b - 8, endA) + ql('puzzle', x0 + (rtl ? -6 : 6), pad.t + 14, startA) + ql('dead', x0 + (rtl ? -6 : 6), H - pad.b - 8, startA);
  s += '<text x="' + (W / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(T('axisX')) + '</text>';
  pts.forEach((p, k) => { const r = W < 500 ? 11 : 13; s += '<g><circle cx="' + X(p.mix).toFixed(1) + '" cy="' + Y(p.margin).toFixed(1) + '" r="' + r + '" fill="' + CLS_COLOR[p.cls] + '"' + (p.losing ? ' stroke="#FF7A7A" stroke-width="3"' : ' stroke="#0B1A2E" stroke-width="2"') + '><title>' + esc(nm(S.dishes[p.i].name)) + '</title></circle><text class="dn" x="' + X(p.mix).toFixed(1) + '" y="' + (Y(p.margin) + 4).toFixed(1) + '" text-anchor="middle">' + (p.i + 1) + '</text></g>'; });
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
  if (!t.dataset.built || +t.dataset.n !== S.dishes.length || t.dataset.lang !== L()) {
    t.innerHTML = '<thead><tr><th>#</th><th>' + esc(T('colDish')) + '</th><th>' + esc(T('qty')) + '</th><th class="n">' + esc(T('mix')) + '</th><th class="n">' + esc(T('unitP')) + '</th><th>' + esc(T('cls')) + '</th></tr></thead><tbody>' +
      S.dishes.map((d, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(nm(d.name)) + '</td><td><input class="plain" inputmode="decimal" data-qty="' + i + '" value="' + esc(val(d.qty)) + '" aria-label="' + esc(T('qty') + ' ' + nm(d.name)) + '"></td><td class="n" data-mix="' + i + '"></td><td class="n" data-up="' + i + '"></td><td data-cl="' + i + '"></td></tr>').join('') + '</tbody>';
    t.dataset.built = '1'; t.dataset.n = S.dishes.length; t.dataset.lang = L();
  }
  S.dishes.forEach((d, i) => { const p = cls[i]; const a = t.querySelector('[data-mix="' + i + '"]'); if (!a) return; a.textContent = p ? pc(p.mix) : '—'; t.querySelector('[data-up="' + i + '"]').textContent = p ? M(p.margin) : '—'; t.querySelector('[data-cl="' + i + '"]').innerHTML = p ? '<span class="pill" style="color:' + CLS_COLOR[p.cls] + '">' + esc(T(p.cls)) + '</span>' : ''; });
}

/* ---------- pricing tab ---------- */
function drawPricing() {
  $('#pDish').innerHTML = S.dishes.map((d, i) => '<option value="' + i + '"' + (i === sel ? ' selected' : '') + '>' + esc(nm(d.name) || '—') + '</option>').join('');
  if (document.activeElement !== $('#tFc')) $('#tFc').value = val(S.targetFc);
  if (document.activeElement !== $('#tMargin')) $('#tMargin').value = val(S.targetMargin);
  updatePricing();
}
function updatePricing() {
  const d = curDish(), x = A.dishes[sel]; if (!d || !x) { $('#fcprice').innerHTML = ''; $('#ptbl').innerHTML = ''; $('#ups').innerHTML = ''; return; }
  const tFc = DK.num(S.targetFc) || 30, tM = DK.num(S.targetMargin) || 12, pf = E.priceForFc(d, tFc), pfR = pf === null ? null : E.ceilTo(pf, 1);
  $('#fcprice').innerHTML = '<div><span class="sub">' + esc(T('pFcT', pc(tFc / 100))) + '</span><div class="big">' + esc(pfR === null ? '—' : M(pfR)) + '</div><span class="sub">' + esc(T('pNow', M(x.price), pc(x.cost.fc))) + '</span></div>' +
    (pfR !== null && Math.abs(pfR - x.price) > 0.004 ? '<button type="button" class="primary grow" data-setprice="' + pfR + '">' + esc(T('applyPrice')) + '</button>' : '');
  const dineCell = A.dine ? x.cells[A.channels.indexOf(A.dine)] : null;
  let h = '<thead><tr><th>' + esc(T('colCh')) + '</th><th class="n">' + esc(T('colNowP')) + '</th><th class="n">' + esc(T('colProfit')) + '</th><th class="n">' + esc(T('colBE')) + '</th><th class="n">' + esc(T('colMargin', pc(tM / 100))) + '</th><th class="n">' + esc(T('colMatch')) + '</th></tr></thead><tbody>';
  A.channels.forEach((ch, ci) => {
    const c = x.cells[ci], be = E.priceForProfit(S, d, ch, 0), pm = E.priceForMargin(S, d, ch, tM), isDine = ch.kind === 'dine';
    const match = !isDine && dineCell ? E.priceForProfit(S, d, ch, Math.max(dineCell.profit, 0)) : null;
    const cellBtn = (p) => p === null ? '<span class="sub">' + esc(T('impossible')) + '</span>' : '<div class="row" style="justify-content:flex-end"><span>' + esc(M(E.ceilTo(p, 1))) + '</span>' + (isDine ? '' : '<button type="button" class="sm" data-chp="' + ch.id + '" data-v="' + E.ceilTo(p, 1) + '">' + esc(T('applyBtn')) + '</button>') + '</div>';
    const dl = (k, a) => ' data-l="' + esc(T(k, a)) + '"';
    h += '<tr' + (c.profit < -0.004 ? ' class="bad"' : '') + '><td><b>' + esc(nm(ch.name)) + '</b></td><td class="n"' + dl('colNowP') + '>' + esc(M(c.price)) + '</td><td class="n"' + dl('colProfit') + ' style="color:' + (c.profit < 0 ? 'var(--bad)' : 'var(--tq)') + '"><b>' + esc(M(c.profit)) + '</b></td>' +
      '<td class="n"' + dl('colBE') + '>' + esc(be === null ? '—' : M(E.ceilTo(be, 0.5))) + '</td><td class="n"' + dl('colMargin', pc(tM / 100)) + '>' + cellBtn(pm) + '</td><td class="n"' + dl('colMatch') + '>' + (isDine ? '<span class="sub">' + esc(T('same')) + '</span>' : cellBtn(match)) + '</td></tr>';
  });
  $('#ptbl').innerHTML = h + '</tbody>';
  $('#ups').innerHTML = S.channels.filter((c) => c.kind !== 'dine').map((c) => {
    const um = E.upliftTo(S, c.id, 'margin'), uh = E.upliftTo(S, c.id, 'hall');
    return '<div class="kpi"><span>' + esc(nm(c.name)) + '</span><b>' + esc(um === null ? T('upNa') : um === 0 ? T('upNone') : '+' + um + '%') + '</b><i>' + esc(T('upMargin', pc(tM / 100))) + ' · ' + esc(T('upHall')) + ': ' + esc(uh === null ? T('upNa') : '+' + uh + '%') + '</i>' +
      (um ? '<button type="button" class="sm" style="margin-top:8px" data-uplift="' + c.id + '" data-v="' + um + '">' + esc(T('upApply', um)) + '</button>' : '') + '</div>';
  }).join('');
}

/* ---------- orchestration ---------- */
function drawTab() {
  DK.$$('#tabs button').forEach((b) => { const on = b.dataset.tab === tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; $('#p-' + b.dataset.tab).hidden = !on; });
  if (tab === 'recipe') { drawDishbar(); drawDishForm(); drawIngs(); drawSide(); }
  if (tab === 'channels') drawChannels();
  if (tab === 'eng') drawEngineering();
  if (tab === 'price') drawPricing();
}
function drawAll() { compute(); drawBar(); drawKpis(); drawMatrix(); drawReading(); drawTab(); }
let raf = 0;
function refresh() { // after typing: recompute and redraw outputs, never the field being typed in
  cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
    compute(); drawBar(); drawKpis(); drawMatrix(); drawReading();
    if (tab === 'recipe') { drawDishbar(); updateIngOutputs(); drawSide(); }
    if (tab === 'channels') updateChannelOutputs();
    if (tab === 'eng') drawEngineering();
    if (tab === 'price') { const dsel = $('#pDish'); DK.$$('option', dsel).forEach((o, i) => { o.textContent = nm(S.dishes[i].name) || '—'; }); updatePricing(); }
    persist();
  });
}
function selectDish(i, go) { sel = Math.max(0, Math.min(i, S.dishes.length - 1)); if (go) tab = 'recipe'; drawAll(); persist(); }
function change(mut, msg) { prev = null; mut(); drawAll(); persist(); if (msg) DK.toast(msg); }

/* ---------- events ---------- */
document.addEventListener('dk:lang', () => { $('#qtbl').dataset.built = ''; drawAll(); });
$('#tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (b) { tab = b.dataset.tab; drawTab(); } });
$('#tabs').addEventListener('keydown', (e) => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return; const bs = DK.$$('#tabs button'), i = bs.findIndex((b) => b.dataset.tab === tab);
  const fwd = (e.key === 'ArrowLeft') === (L() === 'ar'); let n = e.key === 'Home' ? 0 : e.key === 'End' ? bs.length - 1 : (i + (fwd ? 1 : -1) + bs.length) % bs.length;
  e.preventDefault(); tab = bs[n].dataset.tab; drawTab(); bs[n].focus();
});
$('#matrix').addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (!b) return; selectDish(+b.dataset.open, true); $('.work').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
$('#dishbar').addEventListener('click', (e) => {
  const b = e.target.closest('[data-sel]'); if (b) { selectDish(+b.dataset.sel); return; }
  if (e.target.closest('#addDish')) {
    if (S.dishes.length >= OWN_MAX && !DK.gate('gUnlimited')) return;
    change(() => { S.dishes.push(E.blankDish(L())); sel = S.dishes.length - 1; });
    const n = document.querySelector('[data-d="name"]'); if (n) { n.focus(); n.select(); }
  }
});
document.addEventListener('click', (e) => {
  if (e.target.closest('#delDish')) { change(() => { S.dishes.splice(sel, 1); sel = Math.max(0, sel - 1); }); return; }
  const rm = e.target.closest('[data-rm]'); if (rm) { const d = curDish(); change(() => { d.ingredients.splice(+rm.dataset.rm, 1); if (!d.ingredients.length) d.ingredients.push(E.blankDish(L()).ingredients[0]); }); return; }
  const sp = e.target.closest('[data-setprice]'); if (sp) { change(() => { curDish().price = +sp.dataset.setprice; }, T('applied')); return; }
  const cp = e.target.closest('[data-chp]'); if (cp) { change(() => { const d = curDish(); d.chPrice = d.chPrice || {}; d.chPrice[cp.dataset.chp] = +cp.dataset.v; }, T('applied')); return; }
  const up = e.target.closest('[data-uplift]'); if (up) { change(() => { const c = chById(up.dataset.uplift); c.uplift = +up.dataset.v; S.dishes.forEach((d) => { if (d.chPrice) delete d.chPrice[c.id]; }); }, T('tUplift')); return; }
  const dc = e.target.closest('[data-delch]'); if (dc) { change(() => { S.channels = S.channels.filter((c) => c.id !== dc.dataset.delch); }); return; }
});
$('#addIng').addEventListener('click', () => { const d = curDish(); if (!d) return; change(() => { d.ingredients.push({ name: '', packPrice: '', packSize: '', packUnit: 'kg', qty: '', unit: 'g', waste: '' }); }); const last = DK.$$('#ings [data-k="name"]').pop(); if (last) last.focus(); });
$('#addApp').addEventListener('click', () => { change(() => { const n = S.channels.filter((c) => c.kind === 'app').length + 1; S.channels.push({ id: 'app' + Date.now().toString(36), kind: 'app', name: { ar: D.ar.newApp(n), en: D.en.newApp(n) }, commission: 20, fixedFee: 0, promo: 0, payment: 0, delivery: 0, packaging: true, items: 2, share: 10, uplift: 0 }); }); });
$('#measure').addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) { measure = b.dataset.m; drawEngineering(); } });
$('#pDish').addEventListener('change', (e) => { sel = +e.target.value; compute(); drawMatrix(); updatePricing(); persist(); });
$('#vatReg').addEventListener('change', (e) => { S.vatRegistered = e.target.checked; refresh(); });
document.querySelector('main').addEventListener('input', (e) => {
  const el = e.target, v = el.type === 'checkbox' ? el.checked : el.value;
  if (el.dataset.d) { const d = curDish(); d[el.dataset.d] = v; refresh(); return; }
  if (el.dataset.i !== undefined && el.dataset.k) { curDish().ingredients[+el.dataset.i][el.dataset.k] = v; refresh(); return; }
  if (el.dataset.c && el.dataset.k) { chById(el.dataset.c)[el.dataset.k] = v; refresh(); return; }
  if (el.dataset.qty !== undefined) { S.dishes[+el.dataset.qty].qty = v; refresh(); return; }
  if (el.id === 'tFc') { S.targetFc = v; refresh(); return; }
  if (el.id === 'tMargin') { S.targetMargin = v; refresh(); return; }
});
document.querySelector('main').addEventListener('change', (e) => { const el = e.target; if (el.tagName === 'SELECT' && el.dataset.i !== undefined) { curDish().ingredients[+el.dataset.i][el.dataset.k] = el.value; refresh(); } if (el.type === 'checkbox' && el.dataset.c) { chById(el.dataset.c).packaging = el.checked; refresh(); } });
$('#btnApply').addEventListener('click', () => {
  const t = R.top; if (!t || !t.actions.length) { DK.toast(T('tNoAct')); return; }
  const g = t.gain, keep = clone(S); S = Object.assign(clone(t.menu), { mode: S.mode }); prev = keep; drawAll(); persist(); DK.toast(T('tApplied', M(g, 0)));
});
$('#btnUndo').addEventListener('click', () => { if (!prev) return; S = prev; prev = null; drawAll(); persist(); DK.toast(T('tUndone')); });
$('#btnMode').addEventListener('click', () => {
  if (S.mode === 'own') { change(() => { S = fresh(); sel = 0; }, T('tSample')); return; }
  change(() => { const chs = clone(S.channels); S = { mode: 'own', name: '', vatRegistered: S.vatRegistered, targetFc: S.targetFc, targetMargin: S.targetMargin, channels: chs, dishes: [E.blankDish(L())] }; sel = 0; tab = 'recipe'; }, T('tOwn'));
  const n = document.querySelector('[data-d="name"]'); if (n) { n.focus(); n.select(); }
});
$('#btnExport').addEventListener('click', () => { if (!DK.gate('gExport')) return; exportXlsx(); });
$('#btnSave').addEventListener('click', () => { if (!DK.gate('gSave')) return; const list = DK.load('menus', []); list.push({ at: new Date().toISOString(), S: clone(S) }); DK.save('menus', list); DK.toast(T('saved')); });
$('#btnPrint').addEventListener('click', () => { if (!DK.gate('gPrint')) return; printCards(); });

/* ---------- full version: Excel and print (reached only after DK.gate allows it) ---------- */
function exportXlsx() {
  const U = T('units'), rows1 = [[T('xDish'), T('xIng'), T('xPackPrice'), T('xPackSize'), T('xUnit'), T('xQty'), T('xUnit'), T('xWaste'), T('xCost'), T('xShare')]];
  A.dishes.forEach((x) => {
    const d = S.dishes[x.i];
    x.cost.lines.forEach((l) => { const g = d.ingredients[l.j]; rows1.push([nm(d.name), nm(g.name), DK.num(g.packPrice), DK.num(g.packSize), U[g.packUnit], DK.num(g.qty), U[g.unit], DK.num(g.waste), DK.r2(l.cost), DK.r2(l.share * 100) / 100]); });
    rows1.push([nm(d.name), T('xTotal'), '', '', '', '', '', '', DK.r2(x.cost.food), '']); rows1.push([nm(d.name), T('xPrice'), '', '', '', '', '', '', x.price, x.cost.fc === null ? '' : DK.r2(x.cost.fc * 100) / 100]); rows1.push([]);
  });
  const rows2 = [[T('xDish'), T('colPrice'), T('xFc')].concat(A.channels.map((c) => nm(c.name))).concat(A.channels.map((c) => nm(c.name) + ' · ' + T('xMonthly'))).concat([T('colMonth')])];
  A.dishes.forEach((x) => rows2.push([nm(x.name), x.price, x.cost.fc === null ? '' : DK.r2(x.cost.fc * 100) / 100].concat(x.cells.map((c) => DK.r2(c.profit))).concat(x.cells.map((c) => Math.round(c.monthly))).concat([Math.round(x.monthly)])));
  const en = E.engineering(S, measure, A), rows3 = [[T('xDish'), T('mix'), T('unitP'), T('cls')]];
  en.points.forEach((p) => rows3.push([nm(S.dishes[p.i].name), DK.r2(p.mix * 100) / 100, DK.r2(p.margin), T(p.cls)]));
  DK.exportXlsx('menu-profit-' + new Date().toISOString().slice(0, 10) + '.xlsx', [{ name: T('xSheet1'), rows: rows1 }, { name: T('xSheet2'), rows: rows2 }, { name: T('xSheet3'), rows: rows3 }]);
}
function printCards() {
  const U = T('units');
  $('#printArea').innerHTML = '<h1>' + esc(nm(S.name) || T('ownName')) + '</h1>' + A.dishes.map((x) => { const d = S.dishes[x.i]; return '<div class="rc"><h2>' + esc(nm(d.name)) + ' — ' + esc(M(x.price)) + ' · ' + esc(T('xFc')) + ' ' + esc(pc(x.cost.fc)) + '</h2><table><tr><th>' + esc(T('xIng')) + '</th><th>' + esc(T('xQty')) + '</th><th>' + esc(T('xWaste')) + '</th><th>' + esc(T('xCost')) + '</th></tr>' +
    d.ingredients.map((g, j) => '<tr><td>' + esc(nm(g.name)) + '</td><td>' + esc(val(g.qty)) + ' ' + esc(U[g.unit]) + '</td><td>' + esc(val(g.waste)) + '</td><td>' + esc(M(x.cost.lines[j].cost)) + '</td></tr>').join('') + '<tr><td colspan="3"><b>' + esc(T('xTotal')) + '</b></td><td><b>' + esc(M(x.cost.food)) + '</b></td></tr></table></div>'; }).join('');
  window.print();
}

drawAll();
}
