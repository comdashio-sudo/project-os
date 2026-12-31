{
const E = window.SmartCompareEngine;
const P = { slug: 'smart-compare', name: { ar: 'مقارنة عروض الموردين', en: 'Smart Compare', ur: 'سپلائرز کی کوٹیشنز کا موازنہ' }, tagline: { ar: 'Smart Compare · حلول DASHIO الجاهزة', en: 'Supplier quote comparison · DASHIO', ur: 'Smart Compare · DASHIO کے تیار حل' }, status: 'trial',
  full: { ar: ['تصدير المقارنة كاملة إلى Excel', 'مذكرة توصية جاهزة للطباعة أو حفظها PDF', 'عدد غير محدود من الموردين في المقارنة', 'حفظ نسخ من المقارنات والرجوع إليها'],
    en: ['Export the full comparison to Excel', 'A recommendation memo ready to print or save as PDF', 'Any number of suppliers per comparison', 'Save versions of your comparisons and come back to them'],
    ur: ['پورا موازنہ Excel میں ایکسپورٹ', 'پرنٹ یا PDF کے لیے تیار سفارشی میمو', 'ایک موازنے میں جتنے چاہیں سپلائرز', 'اپنے موازنوں کے ورژن محفوظ کریں اور بعد میں کھولیں'] } };
const ar = {
  h1: 'كل مورد يكتب عرضه بطريقته… فأيّ العروض أوفر فعلاً؟',
  lead: 'ألصق عروض الأسعار كما وصلتك: نص من واتساب أو خلايا من Excel أو ملف. DASHIO يطابق البنود حتى لو اختلفت كتابتها، يوحّد الوحدات والضريبة، ثم يقول لك من أين تشتري، وكم توفر، وعلى ماذا تفاوض.',
  c1: 'عربي وإنجليزي وأردو في نفس المقارنة', c2: 'طن مقابل كيلو، كرتون مقابل حبة', c3: 'شامل الضريبة أو غير شامل', c4: 'يعمل في متصفحك ولا يرفع بياناتك',
  presetLabel: 'مثال جاهز:', pBuild: 'تشطيب محل', pFood: 'مشتريات مطعم', own: 'ابدأ بعروضك',
  kSingle: 'الأفضل كمورد واحد', kSingleSub: function (v) { return v + ' شامل الضريبة'; }, kSingleNone: 'لا يوجد عرض كامل',
  kSave: 'توفيرك مقابل أغلى عرض كامل', kSaveSub: function (p) { return 'أقل بـ ' + p; },
  kSplit: 'التقسيم الذكي يوفر فوقها', kSplit2: 'توفير التقسيم الموصى به', kSplitSub: function (n) { return n === 2 ? 'بين موردَين' : 'بين ' + n + ' موردين'; }, kSplitNo: 'مورد واحد يكفي',
  kLines: 'بنود طابقتها تلقائياً', kLinesSub: function (c, f) { return 'ثقة المطابقة ' + c + ' · ' + f + ' ملاحظة'; },
  inTitle: 'عروض الموردين', addSup: 'أضف مورداً', supName: 'اسم المورد', removeSup: 'احذف المورد',
  pasteLabel: 'ألصق العرض هنا', pasteHelp: 'سطر لكل بند، مثل: أسمنت 50 كجم 40 كيس × 21 = 840. وإن لم يكتب المورد إجمالي السطر نسألك عن كميته وسعره. أو انسخ الخلايا من Excel والصقها كما هي.',
  drop: 'أو ارفع ملف العرض', dropSub: 'Excel أو CSV · يُقرأ داخل متصفحك',
  delivery: 'مدة التوريد', payment: 'مهلة الدفع (0 = نقداً)', warranty: 'الضمان', days: 'يوم', months: 'شهر', sar: 'ر.س',
  vatInc: 'أسعار هذا العرض شاملة ضريبة القيمة المضافة 15%',
  readOk: function (n, f) { return 'قرأت ' + n + ' ' + (n === 1 ? 'بنداً' : n === 2 ? 'بندين' : n <= 10 ? 'بنود' : 'بنداً') + ' (' + f + ')'; },
  fText: 'نص', fCells: 'خلايا Excel', fFile: 'ملف', readNone: 'لم أجد بنوداً بعد. اكتب سطراً لكل بند مثل: أسمنت مقاوم 50 كجم 40 كيس × 19 = 760',
  metaRead: 'قرأت من العرض:', mDel: function (d) { return +d ? 'التوريد خلال ' + E.arDays(+d) : 'التوريد فوراً'; }, mPay: function (d, up) { return d ? 'الدفع بعد ' + E.arDays(+d) : up ? 'دفع ' + up + ' مقدماً' : 'الدفع نقداً'; }, mWar: function (m) { return 'ضمان ' + E.arMonths(+m); }, mVal: function (d) { return 'العرض صالح ' + E.arDays(+d); }, mVatY: 'شامل الضريبة', mVatN: 'غير شامل الضريبة',
  skipped: function (n) { return n + (n === 1 ? ' سطر لم أفهمه' : ' أسطر لم أفهمها'); },
  supCount: function (n) { return n + ' موردين'; },
  trialNote: 'التجربة المجانية: كل شيء مفتوح على المثال، ويمكنك مقارنة حتى 5 موردين من بياناتك. التصدير والمذكرة وحفظ النسخ والموردون بلا حد في النسخة الكاملة.',
  resTitle: 'المقارنة بنداً بنداً', resSub: function (n, s) { return n + ' بنداً · ' + s + ' موردين · الأسعار قبل الضريبة'; },
  tabCompare: 'المقارنة', tabLinks: 'مراجعة الربط', tabNeg: 'التفاوض', onlyFlags: 'أظهر البنود التي فيها ملاحظات فقط',
  colItem: 'البند', colGap: 'فرق الأعلى عن الأرخص', qty: 'الكمية', per: 'لكل', missing: 'لم يسعّره', forQty: 'للكمية',
  pQty: 'سعّر كمية', qtyDiffT: 'سعّر المورد كمية غير التي تحتاجها؛ حسبنا كميتك بسعره', pBest: 'الأرخص', pCheap: 'منخفض جداً', pHigh: 'أعلى من السوق', pConv: 'وحدة محوّلة', pAssumed: 'وحدة مفترضة', pUnclear: 'وحدة غير واضحة', pConf: 'ربط غير مؤكد', pManual: 'ربط يدوي',
  convFrom: function (u) { return 'من ' + u; }, assumedPack: function (f) { return f > 1 ? 'افترضته لكل ' + f : 'افترضته لكل 1/' + Math.round(1 / f); },
  totalRow: 'الإجمالي قبل الضريبة', covered: function (c, n) { return c + ' من ' + n + ' بنود'; },
  mxNote: 'السعر لكل وحدة البند (المكتوبة تحت اسمه) بعد توحيد الضريبة والوحدات. الخلية المضيئة أرخص عرض في السطر.',
  linksLead: 'طابقتُ البنود حسب المعنى لا الحرف (عربي وإنجليزي وأردو، مفرد وجمع، اختصارات الوحدات). إن أخطأت، اختر البند الصحيح أو افصل السطر.',
  relinkAll: 'أعد المطابقة التلقائية', notThere: '— غير موجود عنده —', splitBtn: 'افصل السطر', confHi: 'ثقة عالية', confMid: 'ثقة متوسطة', confLo: 'راجعها', manual: 'عدّلته أنت',
  negFor: 'فاوض:', negLead: 'البنود التي يكون فيها هذا المورد أغلى من أفضل عرض لديك، مرتبة حسب ما توفره لو طابقه.',
  negNone: 'لا يوجد بند أغلى من أفضل عرض: هذا المورد الأرخص في كل ما سعّره.', negRow: function (now, t, by) { return now + ' ← ' + t + ' عند «' + by + '»'; },
  negMsgNote: 'نص تنسخه وترسله بنفسك، لا يُرسل شيء من هنا.', copyMsg: 'انسخ نقاط التفاوض',
  decTitle: 'القرار', planSingle: 'مورد واحد', planPractical: 'التقسيم العملي', planSplit: 'أرخص سعر لكل بند', recommended: 'موصى به',
  planInc: 'شامل الضريبة', planSave: function (v, p) { return 'توفر ' + v + ' (' + p + ')'; }, planVs: function (n) { return 'مقارنة بـ«' + n + '» وحده'; }, planSups: function (n) { return n === 1 ? 'مورد واحد' : n === 2 ? 'موردان' : n + ' موردين'; },
  planWho: 'ماذا تشتري من مَن', planNA: 'لا يوجد مورد سعّر كل البنود', planOh: function (v) { return 'بعد خصم ' + v + ' تكلفة المورد الإضافي'; }, planNoSave: 'لا يوفر، فالشراء من مورد واحد أرخص', planSame: 'نفس خطة المورد الواحد',
  whoLine: function (n, k, v) { return n + ': ' + k + ' ' + (k === 1 ? 'بند' : k === 2 ? 'بندان' : k <= 10 ? 'بنود' : 'بنداً') + ' · ' + v; },
  supTable: 'الموردون', thSup: 'المورد', thLines: 'البنود', thEx: 'قبل الضريبة', thInc: 'شامل الضريبة', thBasis: 'عرضه مكتوب', thScore: 'التقييم', basisInc: 'شامل الضريبة',
  weights: 'أوزان التقييم (غيّرها حسب أولويتك)', wPrice: 'السعر', wDelivery: 'سرعة التوريد', wPayment: 'مهلة الدفع', wWarranty: 'الضمان',
  overhead: 'تكلفة التعامل مع كل مورد إضافي', overheadSub: 'متابعة وفاتورة إضافية. تدخل في حساب «التقسيم العملي». التوصيل المكتوب في العرض يُحسب وحده.', scoreTitle: 'التقييم الموزون من 100',
  export: 'صدّر Excel', memo: 'مذكرة التوصية PDF', saveV: 'احفظ نسخة', copySum: 'انسخ الخلاصة',
  gExport: 'تصدير المقارنة إلى Excel', gMemo: 'مذكرة التوصية', gSave: 'حفظ نسخ المقارنة', gMore: 'أكثر من 5 موردين',
  howT: 'كيف يعمل', h1t: '1. يقرأ', h1b: 'نصاً أو خلايا Excel أو ملفاً، فيلتقط البند والكمية والوحدة والسعر، ومعها مدة التوريد والدفع والضمان والضريبة إن كتبها المورد.',
  h2t: '2. يطابق ويوحّد', h2b: 'يعرف أن «اسمنت مقاوم كيس50كغ» هو «Resistant cement 50kg»، ويحوّل الطن إلى كيلو والكرتون إلى حبات، ويخبرك بما لا يستطيع توحيده بدل أن يخمّن.',
  h3t: '3. يقرر', h3b: 'أفضل مورد واحد، أفضل تقسيم بعد تكلفة المورد الإضافي، تقييم موزون بأوزانك، وما الذي تفاوض عليه ومع مَن، مع رسالة جاهزة.',
  honest: 'تحليل آلي يعمل داخل متصفحك (قواعد وإحصاء)، وليس محادثة ذكاء اصطناعي. عرض السعر ليس فاتورة ضريبية، والقرار النهائي لك بعد التأكد من المواصفات.',
  restored: 'استعدت آخر مسودة لك من هذا المتصفح', realigned: 'أعدت مطابقة البنود بعد تعديل العرض', fileOk: function (n, k) { return 'قرأت الملف \u2068' + n + '\u2069: ' + k + ' بنداً'; },
  newSup: function (i) { return 'مورد ' + 'أبجدهوزحطي'.charAt(i); }, ownStarted: 'ألصق أول عرضين للبدء. المثال محفوظ في الأعلى متى أردته.', copiedSum: 'نُسخت الخلاصة', minTwo: 'المقارنة تحتاج موردَين على الأقل',
  memoTitle: 'مذكرة توصية: مقارنة عروض الموردين', memoDate: 'التاريخ', sheetCmp: 'المقارنة', sheetSup: 'الموردون', sheetPlan: 'القرار', sheetNeg: 'التفاوض', sheetMemo: 'المذكرة',
  planBeforeOh: 'قبل تكلفة التعامل مع أكثر من مورد', savedV: 'حُفظت نسخة من المقارنة', colCost: 'تكلفة البند', colUnitP: 'سعر الوحدة', colStatus: 'ملاحظة', colCheapest: 'الأرخص عند'
};
const en = {
  h1: 'Every supplier writes its quote its own way… so which one is really cheaper?',
  lead: 'Paste quotes as they arrive: WhatsApp text, Excel cells or a file. DASHIO matches the same item even when it is spelled differently, normalises units and VAT, then tells you where to buy, how much you save and what to negotiate.',
  c1: 'Arabic, English and Urdu in one comparison', c2: 'Ton vs kg, carton vs piece', c3: 'With or without VAT', c4: 'Runs in your browser; nothing is uploaded',
  presetLabel: 'Ready example:', pBuild: 'Shop fit-out', pFood: 'Restaurant supplies', own: 'Start with your quotes',
  kSingle: 'Best single supplier', kSingleSub: function (v) { return v + ' incl. VAT'; }, kSingleNone: 'No complete quote',
  kSave: 'You save vs the dearest full quote', kSaveSub: function (p) { return p + ' lower'; },
  kSplit: 'A smart split saves on top', kSplit2: 'Saved by the recommended split', kSplitSub: function (n) { return 'across ' + n + ' suppliers'; }, kSplitNo: 'One supplier is enough',
  kLines: 'Lines matched automatically', kLinesSub: function (c, f) { return 'match confidence ' + c + ' · ' + f + ' notes'; },
  inTitle: 'Supplier quotes', addSup: 'Add a supplier', supName: 'Supplier name', removeSup: 'Remove supplier',
  pasteLabel: 'Paste the quote here', pasteHelp: 'One line per item, such as: Cement 50 kg 40 bags × 21 = 840. If the supplier writes no total on a line, we ask you for its quantity and price. Or copy cells from Excel and paste them as they are.',
  drop: 'Or upload the quote file', dropSub: 'Excel or CSV · read inside your browser',
  delivery: 'Delivery time', payment: 'Payment terms (0 = cash)', warranty: 'Warranty', days: 'days', months: 'months', sar: 'SAR',
  vatInc: 'This quote’s prices include 15% VAT',
  readOk: function (n, f) { return 'Read ' + n + ' ' + (n === 1 ? 'line' : 'lines') + ' (' + f + ')'; },
  fText: 'text', fCells: 'Excel cells', fFile: 'file', readNone: 'No lines yet. Write one line per item, e.g. Resistant cement 50kg 40 bag × 19 = 760',
  metaRead: 'Read from the quote:', mDel: function (d) { return 'delivery ' + d + ' days'; }, mPay: function (d, up) { return d ? 'pay in ' + d + ' days' : up ? up + ' in advance' : 'cash payment'; }, mWar: function (m) { return m + '-month warranty'; }, mVal: function (d) { return 'valid ' + d + ' days'; }, mVatY: 'incl. VAT', mVatN: 'excl. VAT',
  skipped: function (n) { return n + (n === 1 ? ' line I could not read' : ' lines I could not read'); },
  supCount: function (n) { return n + ' suppliers'; },
  trialNote: 'Free trial: everything is open on the example, and you can compare up to 5 suppliers of your own. Export, the memo, saved versions and any number of suppliers come with the full version.',
  resTitle: 'Line-by-line comparison', resSub: function (n, s) { return n + ' lines · ' + s + ' suppliers · prices before VAT'; },
  tabCompare: 'Compare', tabLinks: 'Review matches', tabNeg: 'Negotiate', onlyFlags: 'Show only lines with notes',
  colItem: 'Item', colGap: 'Dearest vs cheapest', qty: 'Qty', per: 'per', missing: 'Not priced', forQty: 'for the qty',
  pQty: 'Quoted qty', qtyDiffT: 'Quoted for another quantity than you need; your quantity is counted at its price', pBest: 'Cheapest', pCheap: 'Very low', pHigh: 'Above market', pConv: 'Unit converted', pAssumed: 'Unit assumed', pUnclear: 'Unit unclear', pConf: 'Uncertain match', pManual: 'Manual link',
  convFrom: function (u) { return 'from ' + u; }, assumedPack: function (f) { return f > 1 ? 'read as per ' + f : 'read as per 1/' + Math.round(1 / f); },
  totalRow: 'Total before VAT', covered: function (c, n) { return c + ' of ' + n + ' lines'; },
  mxNote: 'Price per unit of the line (shown under its name) after VAT and units are normalised. The lit cell is the cheapest offer on the line.',
  linksLead: 'I matched lines by meaning, not spelling (Arabic, English and Urdu, singular and plural, unit abbreviations). If I got one wrong, pick the right item or split the line.',
  relinkAll: 'Redo automatic matching', notThere: '— not in this quote —', splitBtn: 'Split line', confHi: 'High confidence', confMid: 'Medium confidence', confLo: 'Check it', manual: 'Edited by you',
  negFor: 'Negotiate with:', negLead: 'Lines where this supplier is dearer than your best offer, ranked by what you save if they match it.',
  negNone: 'No line is dearer than your best offer: this supplier is the cheapest on everything it priced.', negRow: function (now, t, by) { return now + ' → ' + t + ' at ' + by; },
  negMsgNote: 'Text for you to copy and send yourself; nothing is sent from here.', copyMsg: 'Copy talking points',
  decTitle: 'Decision', planSingle: 'One supplier', planPractical: 'Practical split', planSplit: 'Cheapest price per line', recommended: 'Recommended',
  planInc: 'incl. VAT', planSave: function (v, p) { return 'Saves ' + v + ' (' + p + ')'; }, planVs: function (n) { return 'against ' + n + ' alone'; }, planSups: function (n) { return n === 1 ? '1 supplier' : n + ' suppliers'; },
  planWho: 'What to buy from whom', planNA: 'No supplier priced every line', planOh: function (v) { return 'after ' + v + ' for the extra supplier'; }, planNoSave: 'No saving: buying from one supplier is cheaper', planSame: 'Same as the one-supplier plan',
  whoLine: function (n, k, v) { return n + ': ' + k + (k === 1 ? ' line' : ' lines') + ' · ' + v; },
  supTable: 'Suppliers', thSup: 'Supplier', thLines: 'Lines', thEx: 'Before VAT', thInc: 'Incl. VAT', thBasis: 'Quote written', thScore: 'Score', basisInc: 'incl. VAT',
  weights: 'Scoring weights (set your priorities)', wPrice: 'Price', wDelivery: 'Delivery speed', wPayment: 'Payment terms', wWarranty: 'Warranty',
  overhead: 'Cost of handling each extra supplier', overheadSub: 'Follow-up and another invoice. Used by the practical split. A delivery charge written in a quote is counted by itself.', scoreTitle: 'Weighted score out of 100',
  export: 'Export Excel', memo: 'Recommendation memo PDF', saveV: 'Save a version', copySum: 'Copy the summary',
  gExport: 'Excel export of the comparison', gMemo: 'Recommendation memo', gSave: 'Saved versions', gMore: 'More than 5 suppliers',
  howT: 'How it works', h1t: '1. Reads', h1b: 'Text, Excel cells or a file: it picks up item, quantity, unit and price, plus delivery, payment, warranty and VAT when the supplier wrote them.',
  h2t: '2. Matches and normalises', h2b: 'It knows that "SRC cement bag 50kg" in one quote and the Arabic or Urdu name for resistant cement in another are the same item, turns tons into kg and cartons into pieces, and tells you what it cannot normalise instead of guessing.',
  h3t: '3. Decides', h3b: 'Best single supplier, best split after the cost of an extra supplier, a score with your weights, and what to negotiate with whom, with a ready message.',
  honest: 'Automatic analysis in your browser (rules and statistics), not an AI chat. A quotation is not a tax invoice, and the final call is yours after checking specifications.',
  restored: 'Restored your last draft from this browser', realigned: 'Re-matched the lines after the quote changed', fileOk: function (n, k) { return 'Read \u2068' + n + '\u2069: ' + k + ' lines'; },
  newSup: function (i) { return 'Supplier ' + 'ABCDEFGHIJ'.charAt(i); }, ownStarted: 'Paste your first two quotes to start. The examples stay above whenever you want them.', copiedSum: 'Summary copied', minTwo: 'A comparison needs at least two suppliers',
  memoTitle: 'Recommendation memo: supplier quote comparison', memoDate: 'Date', sheetCmp: 'Comparison', sheetSup: 'Suppliers', sheetPlan: 'Decision', sheetNeg: 'Negotiation', sheetMemo: 'Memo',
  planBeforeOh: 'before the cost of handling more suppliers', savedV: 'Comparison version saved', colCost: 'Line cost', colUnitP: 'Unit price', colStatus: 'Note', colCheapest: 'Cheapest at'
};
const ur = {
  h1: 'ہر سپلائر کوٹیشن اپنے انداز میں لکھتا ہے… تو اصل میں سستا کون ہے؟',
  lead: 'کوٹیشنز جیسے آئیں ویسے ہی پیسٹ کریں: واٹس ایپ کا متن، Excel کے سیل یا فائل۔ DASHIO ایک ہی آئٹم کو پہچان لیتا ہے چاہے اس کی لکھائی مختلف ہو، یونٹ اور VAT کو ایک جیسا کرتا ہے، پھر بتاتا ہے کہ کہاں سے خریدیں، کتنی بچت ہوگی اور کس بات پر مول تول کریں۔',
  c1: 'اردو، انگریزی اور عربی ایک ہی موازنے میں', c2: 'ٹن بمقابلہ کلو، کارٹن بمقابلہ پیس', c3: 'VAT سمیت یا VAT کے بغیر', c4: 'آپ کے براؤزر میں چلتا ہے؛ کچھ اپ لوڈ نہیں ہوتا',
  presetLabel: 'تیار مثال:', pBuild: 'دکان کی فٹ آؤٹ', pFood: 'ریسٹورنٹ کی خریداری', own: 'اپنی کوٹیشنز سے شروع کریں',
  kSingle: 'بہترین واحد سپلائر', kSingleSub: function (v) { return v + ' (VAT سمیت)'; }, kSingleNone: 'کوئی مکمل کوٹیشن نہیں',
  kSave: 'سب سے مہنگی مکمل کوٹیشن کے مقابلے میں بچت', kSaveSub: function (p) { return p + ' کم'; },
  kSplit: 'سمارٹ تقسیم سے مزید بچت', kSplit2: 'تجویز کردہ تقسیم کی بچت', kSplitSub: function (n) { return n + ' سپلائرز میں'; }, kSplitNo: 'ایک سپلائر کافی ہے',
  kLines: 'خودکار طور پر ملائے گئے آئٹمز', kLinesSub: function (c, f) { return 'ملانے کا اعتماد ' + c + ' · ' + f + ' نوٹس'; },
  inTitle: 'سپلائرز کی کوٹیشنز', addSup: 'سپلائر شامل کریں', supName: 'سپلائر کا نام', removeSup: 'سپلائر ہٹائیں',
  pasteLabel: 'کوٹیشن یہاں پیسٹ کریں', pasteHelp: 'ہر آئٹم کی ایک لائن، جیسے: سیمنٹ 50 کلو 40 بوری × 21 = 840۔ اگر سپلائر نے لائن کا کل نہ لکھا ہو تو ہم آپ سے مقدار اور قیمت پوچھتے ہیں۔ یا Excel سے سیل کاپی کر کے جوں کے توں پیسٹ کریں۔',
  drop: 'یا کوٹیشن کی فائل اپ لوڈ کریں', dropSub: 'Excel یا CSV · آپ کے براؤزر میں پڑھی جاتی ہے',
  delivery: 'ڈیلیوری کا وقت', payment: 'ادائیگی کی مہلت (0 = نقد)', warranty: 'وارنٹی', days: 'دن', months: 'ماہ', sar: 'SAR',
  vatInc: 'اس کوٹیشن کی قیمتوں میں 15% VAT شامل ہے',
  readOk: function (n, f) { return n + ' ' + (n === 1 ? 'آئٹم' : 'آئٹمز') + ' پڑھے گئے (' + f + ')'; },
  fText: 'متن', fCells: 'Excel سیل', fFile: 'فائل', readNone: 'ابھی کوئی آئٹم نہیں ملا۔ ہر آئٹم کی ایک لائن لکھیں، جیسے: سیمنٹ 50 کلو 40 بوری × 19 = 760',
  metaRead: 'کوٹیشن سے پڑھا گیا:', mDel: function (d) { return 'ڈیلیوری ' + d + ' دن'; }, mPay: function (d, up) { return d ? 'ادائیگی ' + d + ' دن بعد' : up ? up + ' پیشگی' : 'نقد ادائیگی'; }, mVal: function (d) { return 'کوٹیشن ' + d + ' دن کے لیے کارآمد'; }, mWar: function (m) { return m + ' ماہ وارنٹی'; }, mVatY: 'VAT سمیت', mVatN: 'VAT کے بغیر',
  skipped: function (n) { return n + (n === 1 ? ' لائن سمجھ نہیں آئی' : ' لائنیں سمجھ نہیں آئیں'); },
  supCount: function (n) { return n + ' سپلائرز'; },
  trialNote: 'مفت ٹرائل: مثال پر سب کچھ کھلا ہے، اور اپنے ڈیٹا سے 5 سپلائرز تک کا موازنہ کر سکتے ہیں۔ Excel ایکسپورٹ، سفارشی میمو، ورژن محفوظ کرنا اور لامحدود سپلائرز مکمل ورژن میں ہیں۔',
  resTitle: 'آئٹم بہ آئٹم موازنہ', resSub: function (n, s) { return n + ' آئٹمز · ' + s + ' سپلائرز · قیمتیں VAT سے پہلے'; },
  tabCompare: 'موازنہ', tabLinks: 'جوڑ کا جائزہ', tabNeg: 'مول تول', onlyFlags: 'صرف وہ آئٹمز دکھائیں جن پر نوٹس ہیں',
  colItem: 'آئٹم', colGap: 'مہنگے اور سستے کا فرق', qty: 'مقدار', per: 'فی', missing: 'قیمت نہیں دی', forQty: 'پوری مقدار',
  pQty: 'دی گئی مقدار', qtyDiffT: 'سپلائر نے دوسری مقدار کی قیمت دی؛ ہم نے آپ کی مقدار اس کی قیمت پر گنی', pBest: 'سب سے سستا', pCheap: 'بہت کم', pHigh: 'مارکیٹ سے زیادہ', pConv: 'یونٹ تبدیل', pAssumed: 'یونٹ فرض کیا', pUnclear: 'یونٹ غیر واضح', pConf: 'غیر یقینی جوڑ', pManual: 'دستی جوڑ',
  convFrom: function (u) { return u + ' سے'; }, assumedPack: function (f) { return f > 1 ? 'فی ' + f + ' مانا گیا' : 'فی 1/' + Math.round(1 / f) + ' مانا گیا'; },
  totalRow: 'کل، VAT سے پہلے', covered: function (c, n) { return n + ' میں سے ' + c + ' آئٹمز'; },
  mxNote: 'قیمت آئٹم کے یونٹ (نام کے نیچے لکھا) کے حساب سے ہے، VAT اور یونٹ ایک جیسے کرنے کے بعد۔ روشن خانہ اس لائن کی سب سے سستی آفر ہے۔',
  linksLead: 'آئٹمز ہجے سے نہیں بلکہ مطلب سے ملائے گئے ہیں (اردو، انگریزی اور عربی، واحد اور جمع، یونٹ کے مخففات)۔ اگر کوئی جوڑ غلط ہو تو صحیح آئٹم چنیں یا لائن الگ کر دیں۔',
  relinkAll: 'خودکار جوڑ دوبارہ کریں', notThere: '— اس کوٹیشن میں نہیں —', splitBtn: 'لائن الگ کریں', confHi: 'زیادہ اعتماد', confMid: 'درمیانہ اعتماد', confLo: 'چیک کریں', manual: 'آپ نے بدلا',
  negFor: 'مول تول:', negLead: 'وہ آئٹمز جن میں یہ سپلائر آپ کی بہترین آفر سے مہنگا ہے، اس ترتیب سے کہ برابر آنے پر کتنی بچت ہوگی۔',
  negNone: 'کوئی آئٹم بہترین آفر سے مہنگا نہیں: جن آئٹمز کی قیمت دی، ان سب میں یہی سپلائر سب سے سستا ہے۔', negRow: function (now, t, by) { return now + ' ← ' + t + ' "' + by + '" کے ہاں'; },
  negMsgNote: 'یہ متن آپ خود کاپی کر کے بھیجیں؛ یہاں سے کچھ نہیں بھیجا جاتا۔', copyMsg: 'مول تول کے نکات کاپی کریں',
  decTitle: 'فیصلہ', planSingle: 'ایک سپلائر', planPractical: 'عملی تقسیم', planSplit: 'ہر آئٹم کی سب سے کم قیمت', recommended: 'تجویز کردہ',
  planInc: 'VAT سمیت', planSave: function (v, p) { return v + ' کی بچت (' + p + ')'; }, planVs: function (n) { return 'صرف "' + n + '" کے مقابلے میں'; }, planSups: function (n) { return n === 1 ? '1 سپلائر' : n + ' سپلائرز'; },
  planWho: 'کس سے کیا خریدیں', planNA: 'کسی سپلائر نے تمام آئٹمز کی قیمت نہیں دی', planOh: function (v) { return 'اضافی سپلائر کے ' + v + ' نکالنے کے بعد'; }, planNoSave: 'کوئی بچت نہیں: ایک سپلائر سے خریدنا سستا ہے', planSame: 'ایک سپلائر والے پلان جیسا',
  whoLine: function (n, k, v) { return n + ': ' + k + ' ' + (k === 1 ? 'آئٹم' : 'آئٹمز') + ' · ' + v; },
  supTable: 'سپلائرز', thSup: 'سپلائر', thLines: 'آئٹمز', thEx: 'VAT سے پہلے', thInc: 'VAT سمیت', thBasis: 'کوٹیشن کیسے لکھی', thScore: 'اسکور', basisInc: 'VAT سمیت',
  weights: 'اسکور کے وزن (اپنی ترجیح کے مطابق بدلیں)', wPrice: 'قیمت', wDelivery: 'ڈیلیوری کی رفتار', wPayment: 'ادائیگی کی مہلت', wWarranty: 'وارنٹی',
  overhead: 'ہر اضافی سپلائر سے نمٹنے کی لاگت', overheadSub: 'فالو اپ اور ایک اور انوائس۔ "عملی تقسیم" کے حساب میں شامل ہوتی ہے۔ کوٹیشن میں لکھی ڈیلیوری الگ شمار ہوتی ہے۔', scoreTitle: '100 میں سے وزنی اسکور',
  export: 'Excel ایکسپورٹ کریں', memo: 'سفارشی میمو PDF', saveV: 'ورژن محفوظ کریں', copySum: 'خلاصہ کاپی کریں',
  gExport: 'موازنے کا Excel ایکسپورٹ', gMemo: 'سفارشی میمو', gSave: 'موازنے کے ورژن محفوظ کرنا', gMore: '5 سے زیادہ سپلائرز',
  howT: 'یہ کیسے کام کرتا ہے', h1t: '1. پڑھتا ہے', h1b: 'متن، Excel سیل یا فائل: آئٹم، مقدار، یونٹ اور قیمت نکالتا ہے، اور اگر سپلائر نے لکھا ہو تو ڈیلیوری، ادائیگی، وارنٹی اور VAT بھی۔',
  h2t: '2. ملاتا اور یکساں کرتا ہے', h2b: 'وہ جانتا ہے کہ "ریزسٹنٹ سیمنٹ بوری 50 کلو" اور "Resistant cement 50kg" ایک ہی چیز ہیں، ٹن کو کلو اور کارٹن کو پیس میں بدلتا ہے، اور جو یکساں نہ کر سکے وہ بتا دیتا ہے، اندازہ نہیں لگاتا۔',
  h3t: '3. فیصلہ کرتا ہے', h3b: 'بہترین واحد سپلائر، اضافی سپلائر کی لاگت کے بعد بہترین تقسیم، آپ کے وزن کے مطابق اسکور، اور کس سے کس بات پر مول تول کرنا ہے، تیار پیغام کے ساتھ۔',
  honest: 'یہ آپ کے براؤزر میں خودکار تجزیہ ہے (قواعد اور شماریات)، AI چیٹ نہیں۔ کوٹیشن ٹیکس انوائس نہیں ہوتی، اور اسپیسیفکیشن چیک کرنے کے بعد آخری فیصلہ آپ کا ہے۔',
  restored: 'اس براؤزر سے آپ کا آخری مسودہ بحال کر دیا گیا', realigned: 'کوٹیشن بدلنے کے بعد آئٹمز دوبارہ ملائے گئے', fileOk: function (n, k) { return 'فائل \u2068' + n + '\u2069 پڑھی گئی: ' + k + ' آئٹمز'; },
  newSup: function (i) { return 'سپلائر ' + (i + 1); }, ownStarted: 'شروع کرنے کے لیے پہلی دو کوٹیشنز پیسٹ کریں۔ مثالیں اوپر موجود ہیں، جب چاہیں کھولیں۔', copiedSum: 'خلاصہ کاپی ہو گیا', minTwo: 'موازنے کے لیے کم از کم دو سپلائرز چاہییں',
  memoTitle: 'سفارشی میمو: سپلائرز کی کوٹیشنز کا موازنہ', memoDate: 'تاریخ', sheetCmp: 'موازنہ', sheetSup: 'سپلائرز', sheetPlan: 'فیصلہ', sheetNeg: 'مول تول', sheetMemo: 'میمو',
  planBeforeOh: 'ایک سے زیادہ سپلائرز سے نمٹنے کی لاگت سے پہلے', savedV: 'موازنے کا ورژن محفوظ ہو گیا', colCost: 'آئٹم کی لاگت', colUnitP: 'یونٹ قیمت', colStatus: 'نوٹ', colCheapest: 'سب سے سستا'
};

/* ---------- v2 strings (2026-12-25): proof by arithmetic, one tap per item card ---------- */
const bandAr = n => n === 1 ? 'بند واحد' : n === 2 ? 'بندان' : n <= 10 ? n + ' بنود' : n + ' بنداً';
const linesAr = n => n === 1 ? 'سطر واحد' : n === 2 ? 'سطران' : n <= 10 ? n + ' أسطر' : n + ' سطراً';
Object.assign(ar, {
  pvOk: (n, t) => bandAr(n) + '، ومجموعها يطابق إجمالي العرض (' + t + ')',
  pvGap: (sum, t, g) => 'البنود الثابتة ' + sum + '، وإجمالي العرض ' + t + ': ' + (g > 0 ? 'ينقص ' : 'يزيد ') + money(Math.abs(g)) + ' قبل الضريبة. اضغط الأسطر الناقصة أولاً.',
  pvNoTotal: 'لا يذكر العرض إجمالياً أثبت به البنود، فاضغط كل سطر هو بند تشتريه.',
  pvNone: 'لم أجد أسطراً بأرقام بعد.',
  pvAsk: n => 'اضغط ' + (n === 1 ? 'السطر الذي هو بند' : 'كل سطر هو بند') + ' (' + linesAr(n) + ' لم يثبتها الحساب)',
  pvPicked: (k, n) => 'اخترت ' + k + ' من ' + n,
  pvProven: n => linesAr(n) + ' ثابتة بالحساب: الكمية × السعر = إجمالي السطر',
  pvLeft: n => 'لم نضفها (' + linesAr(n) + ')',
  pvLeftSub: 'ليست ضمن مجموع العرض. اضغط سطراً إن كان بنداً.',
  rLine: 'السطر في العرض:', rTapQty: 'المس الكمية', rTapPrice: 'المس سعر الوحدة', rMis: (t, x) => 'السطر يكتب إجمالياً ' + t + '، والكمية × السعر = ' + x + '. صحّح الأرقام، فالبند لا يُحسب حتى يتساويا.', rMisShort: 'الكمية × السعر لا يساوي إجمالي السطر', holdMis: (sup, n) => '«' + sup + '»: ' + (n === 1 ? 'بند لا يساوي إجمالي سطره' : n === 2 ? 'بندان لا يساويان إجمالي سطريهما' : n + ' بنود لا تساوي إجمالي أسطرها'), pvPriceless: n => (n === 1 ? 'بند بلا سعر في العرض' : n === 2 ? 'بندان بلا سعر في العرض' : n + ' بنود بلا سعر في العرض') + ' (السعر عند الطلب أو لاحقاً).', pvPricelessSub: 'اسأل المورد عن سعره واكتبه، أو قل إنه ليس بنداً. لا أوصي قبل ذلك.', holdPriceless: (sup, n) => '«' + sup + '»: ' + (n === 1 ? 'بند بلا سعر' : n === 2 ? 'بندان بلا سعر' : n + ' بنود بلا سعر'),
  pvUnread: n => (n === 1 ? 'سطر فيه رقم لم أقرأه' : n === 2 ? 'سطران فيهما أرقام لم أقرأهما' : n + ' أسطر فيها أرقام لم أقرأها') + '. راجعها قبل المقارنة: قد يكون العرض ناقصاً.', pvUnreadSub: 'لكل سطر: أضفه بنداً واكتب سعره، أو قل إنه ليس صنفاً.', rAdd: 'أضفه بنداً', rNeedPrice: 'اكتب كميته وسعره', pvNoPrice: n => (n === 1 ? 'بند بلا كمية أو سعر' : n === 2 ? 'بندان بلا كمية أو سعر' : n + ' بنود بلا كمية أو سعر') + '. لا يدخل المقارنة حتى تكتبهما.', holdT: 'أكمل قراءة العروض أولاً', holdPrice: (sup, n) => '«' + sup + '»: ' + (n === 1 ? 'بند بلا كمية أو سعر' : n === 2 ? 'بندان بلا كمية أو سعر' : n + ' بنود بلا كمية أو سعر'), holdUnread: (sup, n) => '«' + sup + '»: ' + (n === 1 ? 'سطر لم يُقرأ' : n === 2 ? 'سطران لم يُقرآ' : n + ' أسطر لم تُقرأ'), holdCards: n => (n === 1 ? 'بطاقة واحدة تنتظر' : n === 2 ? 'بطاقتان تنتظران' : n + (n <= 10 ? ' بطاقات تنتظر' : ' بطاقة تنتظر')) + ' تأكيدك في «طابق البنود». التوصية على الطلب كله، لا على جزء منه.', holdGo: 'افتح البطاقات', holdLinks: 'لم تؤكد بعد أي بند متطابق بين العروض: أكّد البطاقات في «طابق البنود».', holdSub: 'لا أعرض توصية قبل ذلك، حتى لا أوصي بعرض ناقص أو بسعر صفر.',
  pvStyleQ: (r) => '«' + r + '» في هذا العرض تعني:', pvStyleSub: 'جواب واحد يقرأ كل أرقام هذا العرض.', pvStyleWait: 'أرقام هذا العرض تُقرأ بطريقتين. أجب عن السؤال تحته، ثم نثبت البنود بحسابها.', pvStyleA: (r, v) => v,
  eachQ: 'هل السعر للوحدة الواحدة أم للكمية كلها؟', eachU: x => 'للوحدة: ' + x, eachL: x => 'للكمية كلها: ' + x, holdEach: n => '«' + n + '»: قل هل أسعاره للوحدة أم للكمية كلها.',
  corrQ: (n, a, b) => 'هل صار سعر «' + n + '» ' + b + ' بدل ' + a + '؟', corrQq: (n, a, b) => 'هل صارت كمية «' + n + '» ' + b + ' بدل ' + a + '؟', corrY: v => 'نعم، ' + v, corrN: v => 'لا، يبقى ' + v, corrOn: (n, a, b) => '«' + n + '»: حُسب ' + b + ' بدل ' + a + '، كما صُحّح في رسالة لاحقة.', holdCorr: n => '«' + n + '»: رسالة تغيّر سعراً تنتظر جوابك.',
  feeEx: '+ الضريبة', feeInc: 'شامل الضريبة', askedQ: n => linesAr(n) + ' بسعر بلا كمية، فأخذنا الكمية من طلبك.', chatOthers: x => 'رسائل الطرف الآخر لم تُحسب: ' + x, rMisOk: x => 'لا، الإجمالي الصحيح ' + x + '، احسبه', xDiscMin: (v, m) => 'خصم ' + v + ' يبدأ من ' + m, xShipMin: (v, m) => 'توصيل ' + v + '، ومجاني من ' + m, xShipPart: v => 'التوصيل مجاني للطلب كاملاً، و' + v + ' إن أخذت جزءاً منه', xRule: 'نحسبه لكل خيار بحسب ما تشتريه من هذا المورد.',
  pvOrd: 'في هذا العرض، أي رقم هو الكمية؟',
  pvOrdQ: (q, p) => 'الكمية ' + q + ' والسعر ' + p,
  perUnit: 'وحدة', thGoods: 'البنود قبل الضريبة', thDisc: 'الخصم', thShip: 'التوصيل', mcMiss: w => 'لم يُذكر هنا: ' + w, mcAll: n => 'أكّد البطاقات الواضحة معاً (' + n + '): الاسم والمقاس والكمية متفقة',
  pvSaidOk: (n, v) => 'العرض لا يذكر إجمالياً. ' + linesAr(n) + ' بالكمية وسعر الوحدة كما كُتبا، ومجموعها ' + v + '.', pvSaid: n => 'المقروء: ' + linesAr(n) + '، الكمية × سعر الوحدة',
  pvNoTotalOk: (n, v) => 'العرض لا يذكر إجمالياً، لكن كل سطر ثبت بحسابه، ومجموعها ' + v + '.',
  disc: 'خصم على العرض (مبلغ أو %)', ship: 'التوصيل (0 = مجاني)', xWaitT: n => (n === 1 ? 'جواب واحد' : n === 2 ? 'جوابان' : n + ' أجوبة') + ' قبل الإجمالي',
  xAskDisc: v => 'هل ينطبق على طلبك خصم ' + v + '؟', xAskShip: v => 'هل تدفع أنت ' + v + ' للتوصيل؟', xAskFree: 'هل التوصيل مجاني لطلبك؟', xYes: 'نعم، احسبه', xNo: 'لا ينطبق', xAdd: 'الخصم والتوصيل في هذا العرض:', xDiscOn: (v, p) => 'خصم ' + v + (p ? ' (' + p + ')' : ''), xShipOn: v => 'توصيل ' + v, xShipFree: 'التوصيل مجاني', xPay: v => 'المستحق ' + v, xBasisEx: 'قبل الضريبة', xBasisInc: 'شامل الضريبة',
  holdX: (n, k) => '«' + n + '»: ' + (k === 1 ? 'سؤال واحد عن الخصم أو التوصيل' : k === 2 ? 'سؤالان عن الخصم والتوصيل' : k + ' أسئلة عن الخصم والتوصيل') + (k === 1 ? ' ينتظر جوابك.' : k === 2 ? ' ينتظران جوابك.' : ' تنتظر جوابك.'), holdVat: n => '«' + n + '» لم يذكر هل أسعاره شاملة الضريبة، وغيره ذكر. أجب في بطاقة العرض، فالفرق 15%.', planLost: n => 'دون خصم «' + n + '»، لأنه على العرض كاملاً. اسأله هل يبقى.',
  cur: { USD: 'الدولار', MAD: 'الدرهم المغربي', YER: 'الريال اليمني', IRR: 'العملة الإيرانية', CAD: 'الدولار الكندي', AUD: 'الدولار الأسترالي', SGD: 'الدولار السنغافوري', HKD: 'دولار هونغ كونغ', INR: 'الروبية الهندية', PKR: 'الروبية الباكستانية', RUP: 'الروبية', CHF: 'الفرنك', JPY: 'الين الياباني', AED: 'الدرهم الإماراتي', QAR: 'الريال القطري', OMR: 'الريال العماني', BHD: 'الدينار البحريني', KWD: 'الدينار الكويتي', EUR: 'اليورو', GBP: 'الجنيه الإسترليني', CNY: 'اليوان الصيني', EGP: 'الجنيه المصري', TRY: 'الليرة التركية', JOD: 'الدينار الأردني', DIN: 'الدينار', PND: 'الجنيه', LIR: 'الليرة' }, fxIs: c => 'أسعار هذا العرض بعملة ' + c + '، وحوّلناها إلى الريال في المقارنة. الواحد يساوي:', fxAsk: c => 'أسعار هذا العرض بعملة ' + c + '. كم ريالاً يساوي الواحد؟', fxMix: c => 'يذكر هذا العرض ' + c + '. بأي عملة أسعار البنود؟', fxSar: 'بالريال', fxCur: c => 'بعملة ' + c, holdFx: n => '«' + n + '»: أجب عن عملة العرض.', pvVat: 'أسعار هذا العرض:', pvVatEx: 'قبل الضريبة', pvVatInc: 'شامل الضريبة',
  pvVatClash: 'العرض يقول إن الأسعار شاملة الضريبة، لكن إجماليه يساوي البنود مضافاً إليها 15%. حسبناها قبل الضريبة، فتأكد من المورد.',
  pvVatProven: 'الأسعار قبل الضريبة (يثبتها إجمالي العرض شاملاً الضريبة)',
  rName: 'الصنف', rQty: 'الكمية', rUnit: 'الوحدة', rPrice: 'السعر',
  rDrop: 'ليس صنفاً', rDone: 'تم', rFixed: 'عدّلتَه',
  mcLead: 'بطاقة لكل بند: ضغطة واحدة تؤكد أنه الصنف نفسه عند كل مورد، وبالتحويل الظاهر بين الوحدات. لا يدخل المقارنة إلا ما أكّدته.',
  pickT: n => (n === 2 ? 'العروض هنا لصنفين مختلفين. أيهما تريد؟' : 'العروض هنا لأصناف مختلفة. أيها تريد؟'), pickAny: n => (n === 2 ? 'كلاهما يناسبني، قارن بينهما' : 'كلها تناسبني، قارن بينها'), pickSameT: 'أسماء مختلفة. هل هي صنف واحد؟', pickSame: 'نعم، قارن بينها', pickElse: 'لا، أريد هذا فقط:', cardsT: (a, s) => 'هل «' + a + '» عند ' + s + ' هو أحد هذه؟', cardsNo: 'لا، صنف آخر أحتاجه', cardsOut: 'لا أحتاجه، لا تحسبه', pickAll: 'أحتاجها كلها؟ اجعل كل صنف سطراً', pickVat: 'الأسعار قبل الضريبة.', altCell: (n, v) => 'بديل لم يُحسب: ' + n + ' بـ ' + v, altPill: 'بديل لم يُحسب',
  mcWait: 'بانتظار تأكيدك', mcOk: 'مؤكد', mcConfirm: 'الصنف نفسه ✓', mcSplit: 'ليس الصنف نفسه؟ افصله', mcLink: 'اربطه ببند عند مورد آخر', mcAlone: 'اتركه وحده ✓', askT: 'فصلته عن غيره. هل تحتاجه أيضاً؟', askSame: 'هو نفسه:', askYes: 'نعم، احسبه مع الطلب', askNo: 'لا، اعرضه بديلاً فقط', twinT: (a, s) => 'هل هو نفسه «' + a + '» عند ' + s + '؟', twinYes: 'نعم، الصنف نفسه', twinElse: 'مختلفان، وأريد واحداً منهما:', altT: (a, s) => 'مواصفته غير «' + a + '» عند ' + s + '. أيهما تريد؟', twinNo: 'لا، أحتاج الاثنين', mcOne: (n, c) => n === 1 ? 'عند مورد واحد فقط' + (c ? ': ' + c : '') : (n === 2 ? 'عند موردَين' : 'عند ' + n + ' موردين') + (c ? ' · الأرخص ' + c : ''), mcUndo: 'تراجع', mcAllOk: 'أكّدتَ كل البطاقات',
  shipNoVat: (a, b) => 'أضاف العرض التوصيل بعد الضريبة، فحسبنا إجماليه كما كتبه: ' + a + '. والتوصيل تلزمه الضريبة عادةً، فقد يصير ' + b + '. اسأل المورد.', packW: 'عبوة', needT: 'ما تحتاجه (اختياري)', needHelp: 'سطر لكل صنف مع كميته، مثل: 30 لتر سائل جلي. واكتب شرطك إن وُجد، مثل: الصلاحية لا تقل عن 6/2027. نطابق العروض مع قائمتك ونحسب الكمية بالعبوات الكاملة.', needPh: '30 لتر سائل جلي\n12 لفة مناديل مطبخ\n4 مماسح أرضيات',
  perQ: { day: 'كم يوماً تحتاج؟', week: 'كم أسبوعاً تحتاج؟', month: 'كم شهراً تحتاج؟', hour: 'كم ساعة تحتاج؟' }, perSub: { day: 'بعض الأسعار لليوم الواحد. نضربها في الأيام قبل المقارنة، ولا نحسبها قبل جوابك.', week: 'بعض الأسعار للأسبوع الواحد. نضربها في الأسابيع قبل المقارنة، ولا نحسبها قبل جوابك.', month: 'بعض الأسعار للشهر الواحد. نضربها في الأشهر قبل المقارنة، ولا نحسبها قبل جوابك.', hour: 'بعض الأسعار للساعة الواحدة. نضربها في الساعات قبل المقارنة، ولا نحسبها قبل جوابك.' }, perOk: 'احسب', perChange: 'تغيير', perSet: (u, n) => ({ day: 'السعر اليومي مضروب في عدد الأيام: ', week: 'السعر الأسبوعي مضروب في عدد الأسابيع: ', month: 'السعر الشهري مضروب في عدد الأشهر: ', hour: 'سعر الساعة مضروب في عدد الساعات: ' })[u] + n, barPill: (k, h) => k === 'exp' ? 'خارج شرطك: ينتهي ' + h : k === 'days' ? 'خارج شرطك: التسليم ' + h + ' يوم' : 'خارج شرطك: الضمان ' + h + ' شهر', noExpPill: 'لم يكتب الصلاحية', moqPill: n => 'أقل كمية ' + n, limRead: 'شروطك التي نطبقها:', limExp: d => 'الصلاحية لا تقل عن ' + d, limDays: n => 'التسليم خلال ' + n + ' يوم على الأكثر', limWar: n => 'ضمان ' + n + ' شهر على الأقل',
  needRead: n => 'قرأنا من قائمتك ' + n + (n > 2 && n < 11 ? ' أصناف' : ' صنفاً') + ': ', needMiss: x => 'لم نجد في أي عرض: ' + x, needQty: 'تحتاج', needFrom: x => 'من قائمتك: ' + x, needAsk: 'اكتب الكمية التي تحتاجها قبل التأكيد',
  buyN: (n, over) => 'تشتري ' + n + (over ? '، ويزيد عن حاجتك ' + over : ''), buyLine: (n, pr, t) => n + ' × ' + pr + ' = ' + t, overPill: x => 'يزيد ' + x,
  outT: (n, s) => '«' + n + '» من ' + s + ' ليس في قائمتك باسمه. هل هو أحد هذه الأصناف؟', outAs: 'هو نفسه', outNo: 'لا أحتاجه', outMine: 'أحتاجه أيضاً، أضفه', outLine: s => 'خارج قائمتك، لا يدخل في الحساب · ' + s,
  mcConv: (u, ref) => '1 ' + (u || 'وحدة') + ' = ', mcConvRef: ref => ref || 'وحدة', mcNeed: 'اكتب كم تساوي الوحدة قبل التأكيد',
  mcCount: (k, n) => 'أكّدت ' + k + ' من ' + n,
  tabLinks2: n => n ? 'طابِق البنود (' + n + ')' : 'طابِق البنود',
  kConf: 'بطاقات مؤكدة', kConfSub: n => n ? 'تنتظر ' + bandAr(n) + ' تأكيدك' : 'كل البنود مؤكدة',
  pendRow: n => 'لا تدخل المقارنة حتى تؤكدها: ' + bandAr(n),
  sampleOk: 'مثال: البطاقات مؤكدة مسبقاً'
});
Object.assign(en, {
  pvOk: (n, t) => n + (n === 1 ? ' line' : ' lines') + ', and they add up to the quote total (' + t + ')',
  pvGap: (sum, t, g) => 'Proven lines ' + sum + ', quote total ' + t + ': ' + money(Math.abs(g)) + (g > 0 ? ' missing' : ' over') + ' before VAT. Tap the missing lines first.',
  pvNoTotal: 'The quote has no total I can check against, so tap every line that is an item you buy.',
  pvNone: 'No lines with numbers yet.',
  pvAsk: n => 'Tap ' + (n === 1 ? 'the line that is an item' : 'every line that is an item') + ' (' + n + (n === 1 ? ' line' : ' lines') + ' not proven by the arithmetic)',
  pvPicked: (k, n) => k + ' of ' + n + ' picked',
  pvProven: n => n + (n === 1 ? ' line' : ' lines') + ' proven by the arithmetic: qty × price = line total',
  pvLeft: n => 'Not added (' + n + (n === 1 ? ' line' : ' lines') + ')',
  pvLeftSub: 'Not part of the quote total. Tap one if it is an item.',
  rLine: 'The line in the quote:', rTapQty: 'Tap the quantity', rTapPrice: 'Tap the unit price', rMis: (t, x) => 'The line prints a total of ' + t + ', and quantity × price is ' + x + '. Correct the figures: the item is not counted until they agree.', rMisShort: 'Quantity × price is not the line’s total', holdMis: (sup, n) => '“' + sup + '”: ' + (n === 1 ? 'an item that does not match its line’s total' : n + ' items that do not match their lines’ totals'), pvPriceless: n => (n === 1 ? 'An item with no price in the quote' : n + ' items with no price in the quote') + ' (price on request or later).', pvPricelessSub: 'Ask the supplier for its price and type it, or say it is not an item. No recommendation before that.', holdPriceless: (sup, n) => '“' + sup + '”: ' + (n === 1 ? 'an item with no price' : n + ' items with no price'),
  pvUnread: n => (n === 1 ? 'A line with a figure I could not read' : n + ' lines with figures I could not read') + '. Check them before comparing: the quote may be incomplete.', pvUnreadSub: 'For each line: add it as an item and type its price, or say it is not an item.', rAdd: 'Add as an item', rNeedPrice: 'Type its quantity and price', pvNoPrice: n => (n === 1 ? 'An item has no quantity or price' : n + ' items have no quantity or price') + '. It stays out of the comparison until you type both.', holdT: 'Finish reading the quotes first', holdPrice: (sup, n) => '“' + sup + '”: ' + (n === 1 ? 'an item with no quantity or price' : n + ' items with no quantity or price'), holdUnread: (sup, n) => '“' + sup + '”: ' + (n === 1 ? 'a line not read' : n + ' lines not read'), holdCards: n => n + (n === 1 ? ' card is' : ' cards are') + ' waiting for you in «Match items». The recommendation covers the whole order, not a part of it.', holdGo: 'Open the cards', holdLinks: 'No line is confirmed as the same item across quotes yet: confirm the cards in «Match items».', holdSub: 'No recommendation until then, so nothing is recommended on an incomplete quote or a zero price.',
  pvStyleQ: (r) => 'In this quote, “' + r + '” means:', pvStyleSub: 'One answer reads every number in this quote.', pvStyleWait: 'This quote’s numbers read two ways. Answer the question below, then its lines are proven by their arithmetic.', pvStyleA: (r, v) => v,
  eachQ: 'Is the price for one, or for the whole quantity?', eachU: x => 'For one: ' + x, eachL: x => 'For the whole quantity: ' + x, holdEach: n => n + ': say whether its prices are for one or for the whole quantity.',
  corrQ: (n, a, b) => 'Is the price of “' + n + '” now ' + b + ' instead of ' + a + '?', corrQq: (n, a, b) => 'Is the quantity of “' + n + '” now ' + b + ' instead of ' + a + '?', corrY: v => 'Yes, ' + v, corrN: v => 'No, keep ' + v, corrOn: (n, a, b) => '“' + n + '”: ' + b + ' is counted instead of ' + a + ', as a later message corrects it.', holdCorr: n => n + ': a message that changes a price is waiting for your answer.',
  feeEx: '+ VAT', feeInc: 'incl. VAT', askedQ: n => n + (n === 1 ? ' line gives' : ' lines give') + ' a price and no quantity: the quantity is the one you asked for.', chatOthers: x => 'The other side’s messages are not counted: ' + x, rMisOk: x => 'No, the right total is ' + x + ', count it', xDiscMin: (v, m) => v + ' discount from ' + m, xShipMin: (v, m) => 'delivery ' + v + ', free from ' + m, xShipPart: v => 'delivery is free for the whole quote, and ' + v + ' for part of it', xRule: 'Each option is charged by what it buys from this supplier.',
  pvOrd: 'In this quote, which number is the quantity?',
  pvOrdQ: (q, p) => 'Qty ' + q + ', price ' + p,
  perUnit: 'unit', thGoods: 'Items before VAT', thDisc: 'Discount', thShip: 'Delivery', mcMiss: w => 'Not stated here: ' + w, mcAll: n => 'Confirm the clear cards together (' + n + '): same name, size and quantity',
  pvSaidOk: (n, v) => 'The quote prints no total. ' + n + (n === 1 ? ' line is' : ' lines are') + ' read with the quantity and unit price as written; together they make ' + v + '.', pvSaid: n => n + (n === 1 ? ' line' : ' lines') + ' read: quantity × unit price',
  pvNoTotalOk: (n, v) => 'The quote prints no total, but every line proves itself; together they make ' + v + '.',
  disc: 'Discount on the quote (amount or %)', ship: 'Delivery charge (0 = free)', xWaitT: n => (n === 1 ? 'One answer' : n + ' answers') + ' before the total',
  xAskDisc: v => 'Does the ' + v + ' discount apply to your order?', xAskShip: v => 'Do you pay ' + v + ' for delivery?', xAskFree: 'Is delivery free for your order?', xYes: 'Yes, count it', xNo: 'Does not apply', xAdd: 'Discount and delivery in this quote:', xDiscOn: (v, p) => 'discount ' + v + (p ? ' (' + p + ')' : ''), xShipOn: v => 'delivery ' + v, xShipFree: 'free delivery', xPay: v => 'to pay ' + v, xBasisEx: 'before VAT', xBasisInc: 'incl. VAT',
  holdX: (n, k) => n + ': ' + (k === 1 ? 'one question about discount or delivery is' : k + ' questions about discount and delivery are') + ' waiting for you.', holdVat: n => n + ' does not say whether its prices include VAT, and another quote does. Answer in its card: the difference is 15%.', planLost: n => 'Without the discount from ' + n + ', which is for the whole quote. Ask whether it stays.',
  cur: { USD: 'US dollars', MAD: 'Moroccan dirhams', YER: 'Yemeni riyals', IRR: 'Iranian money', CAD: 'Canadian dollars', AUD: 'Australian dollars', SGD: 'Singapore dollars', HKD: 'Hong Kong dollars', INR: 'Indian rupees', PKR: 'Pakistani rupees', RUP: 'rupees', CHF: 'francs', JPY: 'Japanese yen', AED: 'UAE dirhams', QAR: 'Qatari riyals', OMR: 'Omani rials', BHD: 'Bahraini dinars', KWD: 'Kuwaiti dinars', EUR: 'euros', GBP: 'British pounds', CNY: 'Chinese yuan', EGP: 'Egyptian pounds', TRY: 'Turkish lira', JOD: 'Jordanian dinars', DIN: 'dinars', PND: 'pounds', LIR: 'lira' }, fxIs: c => 'This quote is in ' + c + ', turned into riyals in the comparison. One is worth:', fxAsk: c => 'This quote is in ' + c + '. How many riyals is one worth?', fxMix: c => 'This quote mentions ' + c + '. Which money are the item prices in?', fxSar: 'Saudi riyals', fxCur: c => c, holdFx: n => n + ': its currency is waiting for your answer.', pvVat: 'Prices in this quote are:', pvVatEx: 'before VAT', pvVatInc: 'incl. VAT',
  pvVatClash: 'The quote says its prices include VAT, but its total is the items plus 15%. They were taken as before VAT; check with the supplier.',
  pvVatProven: 'Prices before VAT (proven by the quote total incl. VAT)',
  rName: 'Item', rQty: 'Qty', rUnit: 'Unit', rPrice: 'Price',
  rDrop: 'Not an item', rDone: 'Done', rFixed: 'edited by you',
  mcLead: 'One card per item: one tap confirms it is the same item at every supplier, with the unit conversion shown. Only what you confirm goes into the comparison.',
  pickT: n => (n === 2 ? 'These offers are for two different items. Which one do you want?' : 'These offers are for different items. Which one do you want?'), pickAny: n => (n === 2 ? 'Either suits me, compare them' : 'Any of them suits me, compare them'), pickSameT: 'Different names. Are they one item?', pickSame: 'Yes, compare them', pickElse: 'No, I want only:', cardsT: (a, s) => 'Is “' + a + '” from ' + s + ' one of these?', cardsNo: 'No, another item I need', cardsOut: 'I don’t need it, leave it out', pickAll: 'Need them all? Make each a line', pickVat: 'Prices before VAT.', altCell: (n, v) => 'Alternative, not counted: ' + n + ' at ' + v, altPill: 'Alternative, not counted',
  mcWait: 'Waiting for you', mcOk: 'Confirmed', mcConfirm: 'Same item ✓', mcSplit: 'Not the same item? Split it', mcLink: 'Link it to another supplier’s line', mcAlone: 'Leave it alone ✓', askT: 'You took it off the others. Do you need it too?', askSame: 'It is the same as:', askYes: 'Yes, count it in the order', askNo: 'No, just show it as an alternative', twinT: (a, s) => 'Is it the same as “' + a + '” from ' + s + '?', twinYes: 'Yes, the same item', twinElse: 'They differ, and I want one of them:', altT: (a, s) => 'Its specification differs from “' + a + '” from ' + s + '. Which one do you want?', twinNo: 'No, I need both', mcOne: (n, c) => n === 1 ? 'Only one supplier offers it' + (c ? ': ' + c : '') : n + ' suppliers' + (c ? ' · cheapest ' + c : ''), mcUndo: 'Undo', mcAllOk: 'All cards confirmed',
  shipNoVat: (a, b) => 'The quote adds delivery after VAT, so we count its total as printed: ' + a + '. Delivery is normally taxed too, so it may come to ' + b + '. Ask the supplier.', packW: 'pack', needT: 'What you need (optional)', needHelp: 'One item per line with its quantity, like: 30 litres dish soap. Add your limit if you have one, like: expiry no earlier than 6/2027. We match the quotes to your list and count whole packs.', needPh: '30 litres dish soap\n12 rolls kitchen paper\n4 floor mops',
  perQ: { day: 'How many days do you need?', week: 'How many weeks do you need?', month: 'How many months do you need?', hour: 'How many hours do you need?' }, perSub: { day: 'Some prices are for one day. We multiply them by the days before comparing, and count none of them until you answer.', week: 'Some prices are for one week. We multiply them by the weeks before comparing, and count none of them until you answer.', month: 'Some prices are for one month. We multiply them by the months before comparing, and count none of them until you answer.', hour: 'Some prices are for one hour. We multiply them by the hours before comparing, and count none of them until you answer.' }, perOk: 'Calculate', perChange: 'Change', perSet: (u, n) => ({ day: 'Prices per day, times the days: ', week: 'Prices per week, times the weeks: ', month: 'Prices per month, times the months: ', hour: 'Prices per hour, times the hours: ' })[u] + n, barPill: (k, h) => k === 'exp' ? 'Outside your limit: expires ' + h : k === 'days' ? 'Outside your limit: ' + h + ' days' : 'Outside your limit: ' + h + '-month warranty', noExpPill: 'No expiry given', moqPill: n => 'Minimum ' + n, limRead: 'Your limits we apply:', limExp: d => 'expiry no earlier than ' + d, limDays: n => 'delivery within ' + n + ' days', limWar: n => 'at least ' + n + ' months of warranty',
  needRead: n => 'Read ' + n + (n === 1 ? ' item' : ' items') + ' from your list: ', needMiss: x => 'Not found in any quote: ' + x, needQty: 'You need', needFrom: x => 'From your list: ' + x, needAsk: 'Type the quantity you need before you confirm',
  buyN: (n, over) => 'You buy ' + n + (over ? ', ' + over + ' more than you need' : ''), buyLine: (n, pr, t) => n + ' × ' + pr + ' = ' + t, overPill: x => x + ' extra',
  outT: (n, s) => '"' + n + '" from ' + s + ' is not on your list by that name. Is it one of these?', outAs: 'It is this', outNo: 'I don’t need it', outMine: 'I need it too, add it', outLine: s => 'Not on your list, not counted · ' + s,
  mcConv: (u) => '1 ' + (u || 'unit') + ' = ', mcConvRef: ref => ref || 'unit', mcNeed: 'Type what one unit holds before you confirm',
  mcCount: (k, n) => k + ' of ' + n + ' confirmed',
  tabLinks2: n => n ? 'Match lines (' + n + ')' : 'Match lines',
  kConf: 'Confirmed cards', kConfSub: n => n ? n + (n === 1 ? ' line waits' : ' lines wait') + ' for you' : 'All lines confirmed',
  pendRow: n => 'Not in the comparison until you confirm: ' + n + (n === 1 ? ' line' : ' lines'),
  sampleOk: 'Sample: cards confirmed in advance'
});
Object.assign(ur, {
  pvOk: (n, t) => n + ' آئٹمز، اور ان کا مجموعہ کوٹیشن کے کل سے ملتا ہے (' + t + ')',
  pvGap: (sum, t, g) => 'ثابت شدہ آئٹمز ' + sum + '، کوٹیشن کا کل ' + t + ': VAT سے پہلے ' + money(Math.abs(g)) + (g > 0 ? ' کم' : ' زیادہ') + '۔ پہلے رہ جانے والی لائنیں دبائیں۔',
  pvNoTotal: 'کوٹیشن میں ایسا کل نہیں جس سے آئٹمز ثابت ہوں، اس لیے ہر وہ لائن دبائیں جو آپ کا آئٹم ہے۔',
  pvNone: 'ابھی نمبروں والی کوئی لائن نہیں۔',
  pvAsk: n => 'ہر وہ لائن دبائیں جو آئٹم ہے (' + n + ' لائنیں حساب سے ثابت نہیں ہوئیں)',
  pvPicked: (k, n) => n + ' میں سے ' + k + ' چنے گئے',
  pvProven: n => n + ' لائنیں حساب سے ثابت: مقدار × قیمت = لائن کا کل',
  pvLeft: n => 'شامل نہیں کیں (' + n + ' لائنیں)',
  pvLeftSub: 'یہ کوٹیشن کے کل کا حصہ نہیں۔ اگر کوئی آئٹم ہے تو دبائیں۔',
  rLine: 'کوٹیشن میں لائن:', rTapQty: 'مقدار پر ٹیپ کریں', rTapPrice: 'فی یونٹ قیمت پر ٹیپ کریں', rMis: (t, x) => 'لائن میں کل ' + t + ' لکھا ہے، اور مقدار × قیمت = ' + x + '۔ اعداد درست کریں: برابر ہونے تک آئٹم شمار نہیں۔', rMisShort: 'مقدار × قیمت لائن کے کل کے برابر نہیں', holdMis: (sup, n) => '«' + sup + '»: ' + (n === 1 ? 'ایک آئٹم اپنی لائن کے کل سے نہیں ملتا' : n + ' آئٹمز اپنی لائنوں کے کل سے نہیں ملتے'), pvPriceless: n => (n === 1 ? 'کوٹیشن میں ایک آئٹم بغیر قیمت' : 'کوٹیشن میں ' + n + ' آئٹمز بغیر قیمت') + ' (قیمت درخواست پر یا بعد میں)۔', pvPricelessSub: 'سپلائر سے قیمت پوچھ کر لکھیں، یا بتائیں کہ یہ آئٹم نہیں۔ اس سے پہلے کوئی سفارش نہیں۔', holdPriceless: (sup, n) => '«' + sup + '»: ' + (n === 1 ? 'ایک آئٹم بغیر قیمت' : n + ' آئٹمز بغیر قیمت'),
  pvUnread: n => (n === 1 ? 'ایک لائن میں عدد ہے جو میں نہیں پڑھ سکا' : n + ' لائنوں میں ایسے عدد ہیں جو میں نہیں پڑھ سکا') + '۔ موازنے سے پہلے انہیں دیکھیں: کوٹیشن نامکمل ہو سکتی ہے۔', pvUnreadSub: 'ہر لائن کے لیے: اسے آئٹم کے طور پر شامل کر کے قیمت لکھیں، یا بتائیں کہ یہ آئٹم نہیں۔', rAdd: 'آئٹم کے طور پر شامل کریں', rNeedPrice: 'اس کی مقدار اور قیمت لکھیں', pvNoPrice: n => (n === 1 ? 'ایک آئٹم کی مقدار یا قیمت نہیں' : n + ' آئٹمز کی مقدار یا قیمت نہیں') + '۔ دونوں لکھنے تک یہ موازنے میں شامل نہیں۔', holdT: 'پہلے کوٹیشنز پوری پڑھیں', holdPrice: (sup, n) => '«' + sup + '»: ' + (n === 1 ? 'ایک آئٹم بغیر مقدار یا قیمت' : n + ' آئٹمز بغیر مقدار یا قیمت'), holdUnread: (sup, n) => '«' + sup + '»: ' + (n === 1 ? 'ایک لائن نہیں پڑھی گئی' : n + ' لائنیں نہیں پڑھی گئیں'), holdCards: n => '«آئٹمز ملائیں» میں ' + n + ' کارڈ آپ کی تصدیق کے منتظر ہیں۔ سفارش پورے آرڈر پر ہوتی ہے، اس کے حصے پر نہیں۔', holdGo: 'کارڈز کھولیں', holdLinks: 'ابھی کوئی آئٹم کوٹیشنز میں ایک جیسا تصدیق شدہ نہیں: «آئٹمز ملائیں» میں کارڈز کی تصدیق کریں۔', holdSub: 'اس سے پہلے کوئی سفارش نہیں، تاکہ نامکمل کوٹیشن یا صفر قیمت پر سفارش نہ ہو۔',
  pvStyleQ: (r) => 'اس کوٹیشن میں «' + r + '» کا مطلب:', pvStyleSub: 'ایک جواب اس کوٹیشن کے سب نمبر پڑھتا ہے۔', pvStyleWait: 'اس کوٹیشن کے نمبر دو طرح پڑھے جاتے ہیں۔ نیچے کے سوال کا جواب دیں، پھر سطریں حساب سے ثابت ہوں گی۔', pvStyleA: (r, v) => v,
  eachQ: 'قیمت ایک یونٹ کی ہے یا پوری مقدار کی؟', eachU: x => 'ایک یونٹ: ' + x, eachL: x => 'پوری مقدار: ' + x, holdEach: n => '"' + n + '": بتائیں کہ قیمتیں ایک یونٹ کی ہیں یا پوری مقدار کی۔',
  corrQ: (n, a, b) => 'کیا "' + n + '" کی قیمت اب ' + a + ' کی جگہ ' + b + ' ہے؟', corrQq: (n, a, b) => 'کیا "' + n + '" کی مقدار اب ' + a + ' کی جگہ ' + b + ' ہے؟', corrY: v => 'ہاں، ' + v, corrN: v => 'نہیں، ' + v + ' ہی رہے', corrOn: (n, a, b) => '"' + n + '": ' + a + ' کی جگہ ' + b + ' شمار ہوا، جیسا بعد کے پیغام میں درست کیا گیا۔', holdCorr: n => '"' + n + '": قیمت بدلنے والا ایک پیغام آپ کے جواب کا منتظر ہے۔',
  feeEx: '+ VAT', feeInc: 'VAT سمیت', askedQ: n => n + ' لائنوں میں قیمت ہے مگر مقدار نہیں، اس لیے مقدار آپ کی مانگ سے لی گئی۔', chatOthers: x => 'دوسرے فریق کے پیغامات شمار نہیں: ' + x, rMisOk: x => 'نہیں، صحیح کل ' + x + ' ہے، شمار کریں', xDiscMin: (v, m) => v + ' رعایت ' + m + ' سے', xShipMin: (v, m) => 'ڈیلیوری ' + v + '، ' + m + ' سے مفت', xShipPart: v => 'پوری کوٹیشن پر ڈیلیوری مفت، حصے پر ' + v, xRule: 'ہر آپشن میں وہی لگتا ہے جو اس سپلائر سے خریدا جائے۔',
  pvOrd: 'اس کوٹیشن میں مقدار کون سا نمبر ہے؟',
  pvOrdQ: (q, p) => 'مقدار ' + q + '، قیمت ' + p,
  perUnit: 'یونٹ', thGoods: 'آئٹمز، VAT سے پہلے', thDisc: 'رعایت', thShip: 'ڈیلیوری', mcMiss: w => 'یہاں ذکر نہیں: ' + w, mcAll: n => 'واضح کارڈز ایک ساتھ تصدیق کریں (' + n + '): نام، سائز اور مقدار ایک ہیں',
  pvSaidOk: (n, v) => 'کوٹیشن میں کل رقم نہیں۔ ' + n + ' لائنیں لکھی ہوئی مقدار اور فی یونٹ قیمت سے پڑھی گئیں؛ مجموعہ ' + v + ' ہے۔', pvSaid: n => n + ' لائنیں پڑھی گئیں: مقدار × فی یونٹ قیمت',
  pvNoTotalOk: (n, v) => 'کوٹیشن میں کل رقم نہیں، مگر ہر لائن اپنے حساب سے ثابت ہے؛ مجموعہ ' + v + ' ہے۔',
  disc: 'کوٹیشن پر رعایت (رقم یا %)', ship: 'ڈیلیوری چارجز (0 = مفت)', xWaitT: n => 'کل رقم سے پہلے ' + n + (n === 1 ? ' جواب' : ' جوابات'),
  xAskDisc: v => 'کیا ' + v + ' رعایت آپ کے آرڈر پر لاگو ہے؟', xAskShip: v => 'کیا ڈیلیوری کے ' + v + ' آپ ادا کریں گے؟', xAskFree: 'کیا آپ کے آرڈر پر ڈیلیوری مفت ہے؟', xYes: 'ہاں، شامل کریں', xNo: 'لاگو نہیں', xAdd: 'اس کوٹیشن میں رعایت اور ڈیلیوری:', xDiscOn: (v, p) => 'رعایت ' + v + (p ? ' (' + p + ')' : ''), xShipOn: v => 'ڈیلیوری ' + v, xShipFree: 'ڈیلیوری مفت', xPay: v => 'قابلِ ادا ' + v, xBasisEx: 'VAT سے پہلے', xBasisInc: 'VAT سمیت',
  holdX: (n, k) => '"' + n + '": رعایت یا ڈیلیوری کے بارے میں ' + k + (k === 1 ? ' سوال' : ' سوالات') + ' آپ کے جواب کے منتظر ہیں۔', holdVat: n => '"' + n + '" نے نہیں بتایا کہ قیمتوں میں VAT شامل ہے یا نہیں، جبکہ دوسری کوٹیشن نے بتایا ہے۔ اس کی کوٹیشن میں جواب دیں، فرق 15% ہے۔', planLost: n => '"' + n + '" کی رعایت کے بغیر، کیونکہ وہ پوری کوٹیشن پر ہے۔ پوچھیں کہ رعایت باقی رہے گی یا نہیں۔',
  cur: { USD: 'امریکی ڈالر', MAD: 'مراکشی درہم', YER: 'یمنی ریال', IRR: 'ایرانی کرنسی', CAD: 'کینیڈین ڈالر', AUD: 'آسٹریلوی ڈالر', SGD: 'سنگاپور ڈالر', HKD: 'ہانگ کانگ ڈالر', INR: 'بھارتی روپیہ', PKR: 'پاکستانی روپیہ', RUP: 'روپیہ', CHF: 'فرانک', JPY: 'جاپانی ین', AED: 'اماراتی درہم', QAR: 'قطری ریال', OMR: 'عمانی ریال', BHD: 'بحرینی دینار', KWD: 'کویتی دینار', EUR: 'یورو', GBP: 'برطانوی پاؤنڈ', CNY: 'چینی یوآن', EGP: 'مصری پاؤنڈ', TRY: 'ترک لیرا', JOD: 'اردنی دینار', DIN: 'دینار', PND: 'پاؤنڈ', LIR: 'لیرا' }, fxIs: c => 'یہ کوٹیشن ' + c + ' میں ہے، موازنے میں ریال میں بدلی گئی۔ ایک برابر ہے:', fxAsk: c => 'یہ کوٹیشن ' + c + ' میں ہے۔ ایک کتنے ریال کے برابر ہے؟', fxMix: c => 'اس کوٹیشن میں ' + c + ' کا ذکر ہے۔ آئٹمز کی قیمتیں کس کرنسی میں ہیں؟', fxSar: 'سعودی ریال', fxCur: c => c, holdFx: n => '«' + n + '»: کرنسی کا جواب باقی ہے۔', pvVat: 'اس کوٹیشن کی قیمتیں:', pvVatEx: 'VAT سے پہلے', pvVatInc: 'VAT سمیت',
  pvVatClash: 'کوٹیشن کہتی ہے قیمتوں میں VAT شامل ہے، مگر اس کا کل آئٹمز جمع 15% کے برابر ہے۔ انہیں VAT سے پہلے مانا گیا؛ سپلائر سے تصدیق کریں۔',
  pvVatProven: 'قیمتیں VAT سے پہلے ہیں (VAT سمیت کل سے ثابت)',
  rName: 'آئٹم', rQty: 'مقدار', rUnit: 'یونٹ', rPrice: 'قیمت',
  rDrop: 'آئٹم نہیں', rDone: 'ٹھیک ہے', rFixed: 'آپ نے بدلا',
  mcLead: 'ہر آئٹم کا ایک کارڈ: ایک ٹیپ تصدیق کرتا ہے کہ ہر سپلائر کے ہاں یہی آئٹم ہے، دکھائی گئی یونٹ تبدیلی کے ساتھ۔ موازنے میں صرف وہی جاتا ہے جس کی آپ تصدیق کریں۔',
  pickT: n => (n === 2 ? 'یہ آفرز دو مختلف چیزوں کی ہیں۔ آپ کو کون سی چاہیے؟' : 'یہ آفرز مختلف چیزوں کی ہیں۔ آپ کو کون سی چاہیے؟'), pickAny: n => (n === 2 ? 'دونوں مناسب ہیں، موازنہ کریں' : 'سب مناسب ہیں، موازنہ کریں'), pickSameT: 'نام مختلف ہیں۔ کیا یہ ایک ہی چیز ہے؟', pickSame: 'ہاں، موازنہ کریں', pickElse: 'نہیں، مجھے صرف یہ چاہیے:', cardsT: (a, s) => 'کیا ' + s + ' کا «' + a + '» ان میں سے کوئی ہے؟', cardsNo: 'نہیں، یہ الگ چیز ہے جو چاہیے', cardsOut: 'یہ نہیں چاہیے، شمار نہ کریں', pickAll: 'سب چاہییں؟ ہر ایک کو الگ لائن بنائیں', pickVat: 'قیمتیں VAT سے پہلے ہیں۔', altCell: (n, v) => 'متبادل، شامل نہیں: ' + n + '، ' + v, altPill: 'متبادل، شامل نہیں',
  mcWait: 'آپ کی تصدیق باقی', mcOk: 'تصدیق شدہ', mcConfirm: 'یہی آئٹم ✓', mcSplit: 'یہ ایک آئٹم نہیں؟ الگ کریں', mcLink: 'اسے دوسرے سپلائر کی لائن سے جوڑیں', mcAlone: 'اسے الگ رہنے دیں ✓', askT: 'آپ نے اسے باقیوں سے الگ کیا۔ کیا یہ بھی چاہیے؟', askSame: 'یہ وہی ہے:', askYes: 'ہاں، آرڈر میں شمار کریں', askNo: 'نہیں، صرف متبادل دکھائیں', twinT: (a, s) => 'کیا یہ وہی ہے جو ' + s + ' کے پاس «' + a + '» ہے؟', twinYes: 'ہاں، یہی آئٹم', twinElse: 'یہ مختلف ہیں، اور مجھے ان میں سے ایک چاہیے:', altT: (a, s) => 'اس کی تفصیل ' + s + ' کے «' + a + '» سے مختلف ہے۔ آپ کو کون سا چاہیے؟', twinNo: 'نہیں، دونوں چاہییں', mcOne: (n, c) => n === 1 ? 'صرف ایک سپلائر کے پاس' + (c ? ': ' + c : '') : n + ' سپلائرز' + (c ? ' · سب سے سستا ' + c : ''), mcUndo: 'واپس', mcAllOk: 'تمام کارڈز کی تصدیق ہو گئی',
  shipNoVat: (a, b) => 'کوٹیشن میں ڈیلیوری VAT کے بعد جوڑی گئی ہے، اس لیے ہم نے لکھی ہوئی کل رقم لی: ' + a + '۔ ڈیلیوری پر بھی عموماً VAT لگتا ہے، یوں یہ ' + b + ' ہو سکتی ہے۔ سپلائر سے پوچھیں۔', packW: 'پیک', needT: 'آپ کو کیا چاہیے (اختیاری)', needHelp: 'ہر آئٹم الگ لائن میں، مقدار کے ساتھ، جیسے: 30 لیٹر برتن دھونے کا صابن۔ کوئی شرط ہو تو لکھیں، جیسے: میعاد کم از کم 6/2027۔ ہم کوٹیشنز کو آپ کی فہرست سے ملاتے ہیں اور پورے پیک گنتے ہیں۔', needPh: '30 لیٹر dish soap\n12 kitchen paper rolls\n4 floor mops',
  perQ: { day: 'آپ کو کتنے دن چاہییں؟', week: 'آپ کو کتنے ہفتے چاہییں؟', month: 'آپ کو کتنے مہینے چاہییں؟', hour: 'آپ کو کتنے گھنٹے چاہییں؟' }, perSub: { day: 'کچھ قیمتیں ایک دن کی ہیں۔ موازنے سے پہلے انہیں دنوں سے ضرب دیتے ہیں، اور آپ کے جواب تک شمار نہیں کرتے۔', week: 'کچھ قیمتیں ایک ہفتے کی ہیں۔ موازنے سے پہلے انہیں ہفتوں سے ضرب دیتے ہیں، اور آپ کے جواب تک شمار نہیں کرتے۔', month: 'کچھ قیمتیں ایک مہینے کی ہیں۔ موازنے سے پہلے انہیں مہینوں سے ضرب دیتے ہیں، اور آپ کے جواب تک شمار نہیں کرتے۔', hour: 'کچھ قیمتیں ایک گھنٹے کی ہیں۔ موازنے سے پہلے انہیں گھنٹوں سے ضرب دیتے ہیں، اور آپ کے جواب تک شمار نہیں کرتے۔' }, perOk: 'حساب کریں', perChange: 'تبدیل کریں', perSet: (u, n) => ({ day: 'یومیہ قیمت × دن: ', week: 'ہفتہ وار قیمت × ہفتے: ', month: 'ماہانہ قیمت × مہینے: ', hour: 'فی گھنٹہ قیمت × گھنٹے: ' })[u] + n, barPill: (k, h) => k === 'exp' ? 'آپ کی شرط سے باہر: میعاد ' + h : k === 'days' ? 'آپ کی شرط سے باہر: ' + h + ' دن' : 'آپ کی شرط سے باہر: ' + h + ' ماہ وارنٹی', noExpPill: 'میعاد نہیں لکھی', moqPill: n => 'کم از کم ' + n, limRead: 'آپ کی شرطیں جو لاگو ہیں:', limExp: d => 'میعاد کم از کم ' + d, limDays: n => 'زیادہ سے زیادہ ' + n + ' دن میں ڈیلیوری', limWar: n => 'کم از کم ' + n + ' ماہ وارنٹی',
  needRead: n => 'آپ کی فہرست سے ' + n + ' آئٹم پڑھے: ', needMiss: x => 'کسی کوٹیشن میں نہیں ملا: ' + x, needQty: 'آپ کو چاہیے', needFrom: x => 'آپ کی فہرست سے: ' + x, needAsk: 'تصدیق سے پہلے مطلوبہ مقدار لکھیں',
  buyN: (n, over) => 'آپ ' + n + ' خریدیں گے' + (over ? '، ضرورت سے ' + over + ' زیادہ' : ''), buyLine: (n, pr, t) => n + ' × ' + pr + ' = ' + t, overPill: x => x + ' زیادہ',
  outT: (n, s) => '"' + n + '" (' + s + ') اس نام سے آپ کی فہرست میں نہیں۔ کیا یہ ان میں سے ہے؟', outAs: 'یہی ہے', outNo: 'مجھے نہیں چاہیے', outMine: 'یہ بھی چاہیے، شامل کریں', outLine: s => 'فہرست سے باہر، حساب میں شامل نہیں · ' + s,
  mcConv: (u) => '1 ' + (u || 'یونٹ') + ' = ', mcConvRef: ref => ref || 'یونٹ', mcNeed: 'تصدیق سے پہلے لکھیں کہ ایک یونٹ میں کتنا ہے',
  mcCount: (k, n) => n + ' میں سے ' + k + ' کی تصدیق',
  tabLinks2: n => n ? 'آئٹمز ملائیں (' + n + ')' : 'آئٹمز ملائیں',
  kConf: 'تصدیق شدہ کارڈز', kConfSub: n => n ? n + ' آئٹمز آپ کی تصدیق کے منتظر' : 'تمام آئٹمز کی تصدیق ہو گئی',
  pendRow: n => 'تصدیق تک موازنے میں شامل نہیں: ' + n + ' آئٹمز',
  sampleOk: 'مثال: کارڈز کی پہلے سے تصدیق شدہ'
});
DK.init(P, { ar: ar, en: en, ur: ur });
const COLORS = ['#2ED3C6', '#7FB2FF', '#FFC857', '#FF9F7A', '#B8E986', '#9DB3C8', '#5AE0A8', '#4E7BA6'];
const TRIAL_MAX = 5; // three was fewer than the quotes a buyer often holds (quality, 31 Dec 2026)
const st = { periods: {}, perAsk: [], preset: 'build', own: false, sups: [], groups: null, edited: false, active: 0, tab: 'compare', negSup: null, overhead: 250, weights: { price: 50, delivery: 20, payment: 15, warranty: 15 }, onlyFlags: false, needText: '', needs: [] };
let res = null;
const $ = DK.$, esc = DK.esc, T = DK.t;
const DICT = { ar: ar, en: en, ur: ur };
const F = (k, ...a) => { const d = DICT[DK.lang] || ar, v = d[k] !== undefined ? d[k] : (DK.lang === 'ur' ? en[k] : ar[k]); return typeof v === 'function' ? v(...a) : v; };
const L = () => DK.lang === 'en' || DK.lang === 'ur' ? DK.lang : 'ar';
const money = (n, d) => E.money(n, L(), d);
const unitP = n => DK.fmt(n, Math.abs(n) >= 100 || Math.round(n * 100) % 100 === 0 ? 0 : 2);
const pct = x => DK.fmt(x * 100, Math.abs(x) < 0.1 ? 1 : 0) + '%';
const dot = s => '<i class="sdot" style="background:' + COLORS[s % COLORS.length] + '" aria-hidden="true"></i>';

/* ---------- state ---------- */
function loadSample(key) {
  setNeeds('');
  st.preset = key; st.own = false; st.edited = false; st.active = Math.min(st.active, 2);
  st.sups = E.sample(key, L()).map(s => ({ name: s.name, text: s.text, mode: s.mode, items: s.items, meta: s.meta, read: Object.assign({}, s.meta), skipped: s.skipped, fmt: s.mode === 'cells' ? 'cells' : 'text' }));
  st.overhead = E.SAMPLES[key].overhead; st.negSup = null; st.weights = { price: 50, delivery: 20, payment: 15, warranty: 15 }; if ($('#weights')) $('#weights').dataset.lang = '';
  // our sample's own lines that are items (the old reading's items, by name) count as tapped
  st.sups.forEach(s => { s.pick = {}; s.drop = {}; s.fix = {}; s.numStyle = 'dot'; /* our own samples are written «1,250.00» */ parseSup(s); const names = new Set(E.parseQuote(s.text).items.map(it => it.name)); s.pv.asks.forEach(i => { const it = E.parseLine(s.pv.lines[i].raw); if (it && names.has(it.name)) s.pick[i] = true; }); buildItems(s); if (!s.vatSrc) { s.vatSrc = 'buyer'; s.touched = Object.assign(s.touched || {}, { vatIncluded: true }); } /* the example's own answer */ });
  st.groups = null; realign(); sampleDone(); syncEditor(); draw();
}
// the samples are our own fictional quotes: their taps and cards are done in advance, and the page says so
function sampleDone() {
  compute();
  resAll.lines.forEach(l => { const g = st.groups[l.gi], fac = {}; l.offers.forEach(o => { if (needsConv(o)) fac[o.s] = o.perRef > 0 ? o.priceEx / o.perRef : 1; }); g.ok = true; g.fac = Object.keys(fac).length ? fac : null; });
}
// how many riyals one unit of the quote's money is worth: 1 for riyals, null while the buyer has not said. The quote keeps its own figures on its
// own page; everything compared is in riyals (31 Dec: a quote in dollars was compared as if its figures were riyals)
function fxOf(s) { const c = s.cur; if (!c || s.fx === 'SAR') return 1; if (+s.fx > 0) return +s.fx; return c.mixed && s.fx !== c.cur ? null : c.rate || null; }
function inRiyals(s) {
  const f = fxOf(s); if (f === 1) return s; if (!f) return Object.assign({}, s, { items: s.items.map(it => Object.assign({}, it, { price: 0, total: 0 })) });
  const m = Object.assign({}, s.meta); if (m.disc && (m.disc.amt || m.disc.min)) m.disc = Object.assign({}, m.disc, m.disc.amt ? { amt: m.disc.amt * f } : {}, m.disc.min ? { min: m.disc.min * f } : {}); if (+m.ship > 0) m.ship = m.ship * f; if (m.shipMin) m.shipMin = m.shipMin * f; if (m.skip) m.skip = m.skip.map(x => x.amt ? Object.assign({}, x, { amt: x.amt * f }) : x);
  return Object.assign({}, s, { meta: m, items: s.items.map(it => Object.assign({}, it, { price: it.price * f, total: it.total * f })) });
}
function parseSup(s) {
  const q = E.parseQuote(E.currencyOf(s.text || '') ? E.noSign(s.text) : s.text || '');
  s.skipped = q.skipped; s.fmt = s.mode === 'file' ? 'file' : q.format;
  // what the quote itself says fills the fields, unless the user typed over them
  const read = q.meta; s.read = read;
  s.meta.upfront = s.touched && s.touched.paymentDays ? undefined : read.upfront; s.meta.validDays = read.validDays;
  ['deliveryDays', 'paymentDays', 'warrantyMonths', 'vatIncluded'].forEach(k => { if (read[k] !== undefined && !(s.touched && s.touched[k])) s.meta[k] = read[k]; });
  // v2: only lines proven by their own arithmetic, or tapped by the buyer, become items
  s.pick = s.pick || {}; s.drop = s.drop || {}; s.fix = s.fix || {};
  if (!(s.touched && s.touched.name) && (s.autoName || /^(مورد|supplier|سپلائر) /i.test(s.name || ''))) { const nm = headName(s.text); if (nm) { s.name = nm; s.autoName = true; } }
  s.cur = E.currencyOf(s.text || ''); s.pv = E.proveQuote(s.cur ? E.noSign(s.text) : s.text || '', { qtyFirst: s.qtyFirst, style: s.numStyle, each: s.each, corr: s.corr, needs: st.needs });
  if (s.pv.chat && s.pv.chat.name && !(s.touched && s.touched.name) && !s.autoName && /^(مورد|supplier|سپلائر) /i.test(s.name || '') && /\p{L}/u.test(s.pv.chat.name)) { s.name = s.pv.chat.name; s.autoName = true; }
  const vb = E.vatBasis(s.pv, read.vatIncluded); s.vatClash = Boolean(vb.clash); s.vatSrc = s.touched && s.touched.vatIncluded ? 'buyer' : vb.src; if (s.vatSrc && s.vatSrc !== 'buyer') s.meta.vatIncluded = vb.inc;
  buildItems(s);
}
// the supplier's name when the quote opens with it («مؤسسة دار المكاتب»); a name the buyer typed is never replaced
const HEAD_NAME = /^(?:مؤسسة|مؤسسه|شركة|شركه|مصنع|معرض|معارض|مجموعة|محلات|مستودعات|مستودع|متجر|مكتبة|ورشة|دار|مخازن|تجارة)\s+\S|\b(?:est\.?|establishment|company|co\.?|trading|factory|llc|ltd|group|stores?|supplies)\s*$/i;
function headName(text) {
  const ls = String(text || '').split(/\r?\n/).map(x => x.replace(/[\t|]+/g, ' ').trim()).filter(Boolean).slice(0, 3);
  return ls.map(x => x.replace(/\s*\([^()]*\)\s*$/, '')).find(x => x.length <= 60 && !/\d/.test(x) && HEAD_NAME.test(x)) || '';
}
// what the quote takes off (a discount) and adds (delivery): counted when it is plain or proven, asked when it carries a condition, and
// always the buyer's own figure when they typed one
function readExtras(s) {
  const sum = s.items.reduce((a, it) => a + it.total, 0);
  s.xs = s.pv && !(s.pv.needStyle && !s.numStyle) && s.items.length ? E.extrasOf(s.pv, sum).filter(x => !s.pick[x.i]) : [];
  if (s.xs.length) s.pv.unread = (s.pv.unread || []).filter(i => !s.xs.some(x => x.i === i)); // a line read as a discount or a delivery charge is read
  s.xa = s.xa || {}; const t = s.touched || {}, key = x => x.kind + ':' + x.i + ':' + x.raw;
  s.xs.forEach(x => { x.key = key(x); x.on = x.sure ? s.xa[x.key] !== false : s.xa[x.key] === true; });
  s.xAsk = s.xs.filter(x => !x.sure && s.xa[x.key] === undefined && !t[x.kind]);
  s.meta.skip = t.disc ? [] : s.xs.filter(x => x.kind === 'disc' && !x.sure && s.xa[x.key] === false).map(x => ({ pct: x.pct, amt: x.amt, say: x.say || x.raw }));
  const on = k => s.xs.filter(x => x.kind === k && x.on);
  if (!t.disc) { const d = on('disc'); s.meta.disc = !d.length ? null : d.length === 1 && d[0].min ? { pct: d[0].pct || undefined, amt: d[0].pct ? undefined : d[0].amt, min: d[0].min } : d.length === 1 && d[0].pct ? { pct: d[0].pct } : { amt: d.reduce((a, x) => a + (x.pct ? sum * x.pct : x.amt), 0) }; }
  // the quote's own totals say whether its prices hold VAT: items (less the discount) x 1.15 is a total it prints, or / 1.15 is
  if (!s.vatSrc && sum > 0) {
    const net = sum - E.discAmount(s.meta.disc, sum), hit = v => (s.pv.amounts || []).some(a => Math.abs(a.n - v) <= 0.06), up = hit(net * (1 + E.VAT)) || hit(sum * (1 + E.VAT)), down = hit(net / (1 + E.VAT)) || hit(sum / (1 + E.VAT));
    if (up !== down) { s.meta.vatIncluded = down; s.vatSrc = down ? 'totalInc' : 'total'; if (s === st.sups[st.active]) $('#mVat').checked = down; }
  }
  s.meta.shipInc = false; s.meta.shipMin = null; s.meta.shipWhole = false; s.meta.shipVat = s.meta.shipMinVat = null; if (!t.ship) { let d = on('ship'); const r0 = s.xs.find(x => x.kind === 'ship' && x.fee && !x.on && s.xa[x.key] === false); if (r0) d = [{ amt: r0.fee, vat: r0.vat }]; /* the free delivery is not for this buyer: the fee the line names is */ s.meta.shipWhole = d.length === 1 && !!d[0].whole; s.meta.shipInc = !!(d.length && s.pv.shipInc); s.meta.shipMin = d.length === 1 && d[0].min || null; if (d.length === 1) { s.meta.shipVat = d[0].vat || null; s.meta.shipMinVat = d[0].minVat || null; } s.meta.ship = !d.length ? null : d.reduce((a, x) => a + x.amt, 0); }
}
// A line whose own figures prove themselves (quantity × price = the total it prints) is read; any other line is never filled in and counted:
// the buyer gives its quantity and price, by typing or by tapping the figures of the line. No reading of ours is offered for such a line:
// guessed figures made every recommendation wrong, and a marked suggestion was still wrong six times in ten (quality 2026-12-26).
const ownProof = (s, l) => !!(l.read && l.proof && !(s.pv && s.pv.needOrder && !l.how && !l.settled));
function readOf(s, l) {
  let r;
  if (ownProof(s, l)) r = Object.assign({}, l.read);
  else { const it = E.parseLine(l.raw); r = { name: it ? it.name : String(l.raw).replace(/\t/g, ' ').trim(), qty: 0, price: 0, unit: it ? it.unit || '' : '', total: 0 }; }
  const f = s.fix[l.i]; if (f) { r = Object.assign(r, f); r.total = (+r.qty || 0) * (+r.price || 0); }
  return r;
}
function buildItems(s) {
  s.items = []; s.waitPer = 0; s.noPrice = []; s.mismatch = []; s.xs = []; s.xAsk = [];
  if (s.pv && s.pv.needStyle && !s.numStyle) return; // nothing of this quote counts until the buyer says how its numbers are written
  (s.pv ? s.pv.lines : []).forEach(l => {
    if (!((l.settled && !s.drop[l.i]) || s.pick[l.i])) return;
    const r = readOf(s, l);
    // an item has a price above 0, or it is not an item yet (critic 2026-12-26: a line confirmed with no price counted as 0 and was recommended)
    if (!(+r.price > 0) || !(+r.qty > 0)) { s.noPrice.push(l.i); return; }
    if (l.per && st.perAsk.indexOf(l.per) >= 0) { s.waitPer = (s.waitPer || 0) + 1; return; } // a price for one day is not the price of the event: the days are asked first
    // where the line prints a total, quantity × price has to equal it, or the line stays open
    if (s.fix[l.i] || !ownProof(s, l)) { const t = E.printedTotal(l.raw, +r.qty, +r.price); if (t !== null && !(s.okMis || {})[l.i] && Math.abs(+r.qty * +r.price - t) > Math.max(0.011, 0.005 * +r.qty)) { s.mismatch.push(l.i); return; } }
    const by = E.periodBy(l, st.periods);
    s.items.push({ name: r.name, unit: r.unit || '', qty: +r.qty || 0, price: (+r.price || 0) * by, total: (s.fix[l.i] ? (+r.qty || 0) * (+r.price || 0) : (l.settled ? l.read.total : (+r.qty || 0) * (+r.price || 0))) * by, src: l.i, proven: !!l.settled && !s.fix[l.i], moq: l.moq || 0, exp: l.exp || null, per: l.per || null });
  });
  s.meta.minSum = s.pv && s.pv.minSum || null;
  readExtras(s);
}
// how long the hire is: asked once for all the quotes when some price a day and others the whole event, or when they count different days
function askPeriods() { const a = E.periodsAsked(st.sups.map(s => s.pv), st.periods), same = a.join() === st.perAsk.join(); st.perAsk = a; if (!same) st.sups.forEach(s => { if (s.pv && s.pv.lines.some(l => l.per)) buildItems(s); }); }
// the buyer's own list: the offers are matched to it, and what is on no line of it is asked about or left out, in view
function setNeeds(t) { st.needText = t; st.needs = E.parseNeeds(t); const n = $('#needs'); if (n && n.value !== t) n.value = t; }
const limText = () => { const m = st.needs.lim || {}, own = st.needs.filter(n => n.exp), x = []; if (m.exp) x.push(F('limExp', E.sayDate(m.exp))); own.forEach(n => x.push(n.name + ': ' + F('limExp', E.sayDate(n.exp)))); if (m.days) x.push(F('limDays', m.days)); if (m.war) x.push(F('limWar', m.war)); return x.length ? '<p class="pv info" data-lim>' + esc(T('limRead')) + ' ' + esc(x.join('، ')) + '</p>' : ''; };
const listed = () => st.needs.length > 0, outsider = g => listed() && g.nk === undefined && !g.mine;
const sig = g => { const all = Object.assign({}, g.alt, g.members); return Object.keys(all).map(s => s + ':' + ((st.sups[s] && st.sups[s].items[all[s]]) || {}).src).sort().join('|'); }, altOf = g => { const l = Object.keys(g.alt || {}).map(Number); return l.length ? l : null; };
function keepOk(old, groups) {
  const was = {}; (old || []).forEach(g => { if (g.ok && !g.auto || g.q || g.mine || g.nn || g.as) was[g._sig || sig(g)] = { ok: g.ok && !g.auto, fac: g.fac, alt: g._alt || altOf(g), q: g.q, mine: g.mine, nn: g.nn, as: g.as }; });
  groups.forEach(g => { g._sig = sig(g); if (Object.prototype.hasOwnProperty.call(was, g._sig)) { const w = was[g._sig]; if (w.ok) g.ok = true; if (w.q) g.q = w.q; if (w.mine) g.mine = true; if (w.nn) g.nn = true; if (w.as && g.nk === undefined) { const k = st.needs.findIndex(n => n.name === w.as); if (k >= 0) { g.nk = k; g.as = w.as; } } if (w.fac) g.fac = w.fac; if (w.alt && !altOf(g)) { g.alt = {}; w.alt.forEach(k => { if (g.members[k] !== undefined) { g.alt[k] = g.members[k]; delete g.members[k]; delete g.conf[k]; } }); } } });
  return groups;
}
function realign() { askPeriods(); const old = st.groups; st.groups = keepOk(old, E.align(st.sups.map(s => ({ items: inRiyals(s).items })), undefined, listed() ? st.needs : undefined)); st.edited = false; }
let resAll = null;
// needs that no quote was matched to: an offer left off the list may be one of them under another name
const unmetKs = () => { const seen = {}; (st.groups || []).forEach(g => { if (g.nk !== undefined) seen[g.nk] = true; }); return st.needs.map((n, k) => k).filter(k => !seen[k]); };
const outFor = l => { const o = l.offers[0]; return o ? resAll.lines.filter(z => !st.groups[z.gi].out && !z.bySup[o.s] && !(z.alts || []).some(a => a.s === o.s)) : []; };
// a quantity in the unit people say: 40 litres, 500 pieces
const inBase = (l, q) => { const u = l.dim && DIM_U[L()][l.dim]; return fmtF(Math.round(q * (l.dim ? l.refF : 1) * 1000) / 1000) + ' ' + (u || l.refUnit || T('mcConvRef', '')); };
const kindBtn = (at, os, lead) => '<button type="button" ' + at + '>' + (lead ? '<small>' + esc(lead) + '</small>' : '') + '<b><bdi>' + esc(os[0].item.name) + '</bdi></b><small>' + os.map(o => esc(st.sups[o.s].name) + ' <span class="nw">' + esc(money(o.priceEx, 2)) + (needsConv(o) && o.item.unit ? ' / ' + esc(o.item.unit) : '') + '</span>').join(' · ') + '</small></button>';
// taken off one card, it may still belong to another: those are offered beside «yes, count it»
const askCards = l => { const k = st.groups[l.gi].ask; return E.cardsFor(l, resAll.lines.filter(z => st.groups[z.gi].members[k.s] !== k.i)).filter(x => !x.off).slice(0, 3).map(x => x.line); };
function twinOf(l) {
  const g = st.groups[l.gi]; if (g.out || g.ok || g.open || g.ask || g.seen || (g.no || []).length > 1 || l.offers.length !== 1) return null;
  const t = E.twinFor(l, resAll.lines.filter(z => { const h = st.groups[z.gi]; if (h.out) return false; const has = (list, m) => (list || []).some(k => m[k.s] === k.i); return !has(g.no, h.members) && !has(h.no, g.members) && (z.offers.length > 1 || !h.ask); })); return t && !(t.line.offers.length === 1 && t.line.gi < l.gi && twinOf(t.line)) ? t : null;
}
function compute() {
  const o = { overhead: st.overhead, weights: st.weights, needs: listed() || Object.keys(st.needs.lim || {}).length ? st.needs : null };
  st.groups.forEach(g => { g.out = outsider(g); });
  const sups = st.sups.map(inRiyals); resAll = E.compare(sups, st.groups, o);
  // an item only one supplier offers has nothing to be matched with: it needs no «same item» tap
  // unless the buyer took it off a card or opened it, or another supplier's lone item may be the same thing under another name (31 Dec 2026)
  st.groups.forEach(g => { if (g.auto) g.ok = g.auto = false; }); // decided afresh each time: the next quote may hold the other half of the pair
  // an offer that no line of the buyer's list matched: if its supplier priced the whole list it is simply more than they need, or else it may be the
  // very thing its supplier seems to lack, and that is asked
  resAll.lines.forEach(l => { const g = st.groups[l.gi]; if (g.out && !g.ok && !g.ask && (g.nn || !outFor(l).length && !unmetKs().length)) g.ok = g.auto = true; });
  resAll.lines.forEach(l => { const g = st.groups[l.gi]; if (!g.out && l.wantBy !== 'ask' && !g.ok && l.offers.length === 1 && !needsConv(l.offers[0]) && !l.alts.length && !g.ask && !g.open && !twinOf(l)) g.ok = g.auto = true; });
  res = E.compare(sups, st.groups, Object.assign({ confirmedOnly: true }, o));
  return res;
}
// what each offer's unit holds in the line's reference unit, as the card shows it (empty = the buyer must type it)
function facOf(l, o) {
  const g = st.groups[l.gi];
  if (g.fac && g.fac[o.s] > 0) return g.fac[o.s];
  // the same quantity at a price beside the others': a reading that makes it many times cheaper or dearer is not a conversion
  if (o.status === 'converted' && o.perRef > 0) { const x = l.offers.find(z => z !== o && z.status === 'same' && Math.abs(z.item.qty - o.item.qty) < 1e-9); if (x) { const r = o.perRef / x.perRef, w = o.priceEx / x.priceEx; if ((r > 4 || r < 0.25) && w > 0.5 && w < 2) return 1; } }
  if (o.hint > 0) return Math.round(o.hint * 1e6) / 1e6; // the money of the two offers says so; the card shows it
  if (l.offers.some(x => x !== o && E.otherSize(x, o))) return 1; // two machines of two sizes are one each
  if (o.status === 'converted' && o.perRef > 0) return Math.round(o.priceEx / o.perRef * 1e6) / 1e6;
  // a quote that writes no unit, beside one that sells the same quantity by its unit at a price of the same order: one is one. It is shown on the card
  if (o.status === 'assumed' && !o.item.unit && l.offers.some(x => x !== o && x.status === 'same' && Math.abs(x.item.qty - o.item.qty) < 1e-9)) return 1;
  return null;
}
const fmtF = v => { const r = +(+v).toFixed(6); return DK.fmt(r, Math.abs(r - Math.round(r)) < 1e-9 ? 0 : Math.min(6, (String(r).split('.')[1] || '').length)); };
const DIM_U = { ar: { kg: 'كجم', l: 'لتر', m: 'م', m2: 'م2', m3: 'م3', pc: 'حبة' }, en: { kg: 'kg', l: 'L', m: 'm', m2: 'm²', m3: 'm³', pc: 'pcs' }, ur: { kg: 'kg', l: 'L', m: 'm', m2: 'm²', m3: 'm³', pc: 'pcs' } };
function refDesc(l) {
  const ref = l.offers.find(o => o.status === 'same' && (o.item.unit || '') === (l.refUnit || '')) || l.offers[0];
  const c = ref && ref.cont && ref.cont.explicit && l.dim ? ref.cont.c[l.dim] : null;
  return (l.refUnit || (c && c !== 1 ? T('packW') : T('mcConvRef', ''))) + (c && !(c === 1 && l.dim === 'pc') && DIM_U[L()][l.dim] && (l.refUnit || '') !== DIM_U[L()][l.dim] ? ' (' + fmtF(c) + ' ' + DIM_U[L()][l.dim] + ')' : '');
}
// the unit a price is said for: the one the quotes write, or what the pack holds («لكل 5 لتر»)
const perName = l => { if (l.refUnit) return l.refUnit; const ref = l.offers.find(o => o.status === 'same'), u = l.dim && DIM_U[L()][l.dim]; return u && ref && ref.cont.explicit ? (l.refF === 1 ? u : fmtF(l.refF) + ' ' + u) : T('perUnit'); };
const needsConv = o => !o.bar && (o.status !== 'same' || (o.confirmed && o.status === 'converted'));
// the clear cards: every quote names the item, its sizes and its quantity alike, and no unit needs converting
function clearCard(gi) {
  const l = resAll.lines[gi], g = st.groups[gi], o = l.offers;
  if (g.out || l.wantBy === 'ask' || g.ok || g.manual || o.length < 2) return false;
  return o.every((a, i) => (!needsConv(a) || facOf(l, a) === 1) && o.every((b, j) => j <= i || E.clearMatch(a.item.name, b.item.name) && Math.abs(a.item.qty - b.item.qty) < 1e-9));
}
function confirmCard(gi, quiet) {
  const l = resAll.lines[gi], g = st.groups[gi], fac = {};
  let ok = true; if (g.out) { g.mine = true; g.out = false; }
  const qi = DK.$('[data-q="' + gi + '"]'); if (l.wantBy === 'ask' && !(g.q > 0)) { const v = qi ? DK.num(qi.value) : 0; if (!(v > 0)) { if (!quiet) DK.toast(T('needAsk')); return false; } g.q = v; }
  l.offers.forEach(o => { if (!needsConv(o)) return; const inp = DK.$('[data-fac="' + gi + '-' + o.s + '"]'), v = inp ? DK.num(inp.value) : facOf(l, o); if (!(v > 0)) ok = false; else fac[o.s] = v; });
  if (!ok) { if (!quiet) DK.toast(T('mcNeed')); return false; }
  g.ok = true; g.fac = Object.keys(fac).length ? fac : null; return true;
}
function saveDraft() { if (!st.own) return; DK.save('draft', { v: 2, periods: st.periods, needText: st.needText, okSigs: (st.groups || []).filter(g => g.ok && !g.auto || g.q || g.mine || g.nn || g.as).map(g => [sig(g), g.fac || null, altOf(g), g.ok && !g.auto ? 1 : 0, g.q || null, g.mine ? 1 : 0, g.nn ? 1 : 0, g.as || null]), sups: st.sups.map(s => ({ name: s.name, text: s.text, mode: s.mode, meta: s.meta, touched: s.touched || {}, pick: s.pick || {}, drop: s.drop || {}, fix: s.fix || {}, xa: s.xa || {}, autoName: !!s.autoName, qtyFirst: s.qtyFirst, numStyle: s.numStyle, fx: s.fx, each: s.each, corr: s.corr, okMis: s.okMis })), overhead: st.overhead, weights: st.weights }); }

/* ---------- supplier editor ---------- */
function drawSupTabs() {
  const tabs = st.sups.map((s, i) => '<button type="button" role="tab" aria-selected="' + (i === st.active) + '" data-sup="' + i + '">' + dot(i) + '<span class="t">' + esc(s.name || F('newSup', i)) + '</span><span class="cnt">' + s.items.length + '</span></button>').join('');
  $('#stabs').innerHTML = tabs + '<button type="button" id="addSup" class="ghost">+ ' + esc(T('addSup')) + '</button>';
  $('#supCount').textContent = F('supCount', st.sups.length);
}
function syncEditor() {
  const s = st.sups[st.active]; if (!s) return;
  $('#supName').value = s.name || '';
  $('#quote').value = s.text || '';
  $('#mDel').value = s.meta.deliveryDays ?? ''; $('#mPay').value = s.meta.paymentDays ?? ''; $('#mWar').value = s.meta.warrantyMonths ?? '';
  $('#mVat').checked = !!s.meta.vatIncluded; $('#mDisc').value = discText(s.meta.disc); $('#mShip').value = shipText(s.meta.ship);
  $('#rmSup').hidden = st.sups.length <= 2;
  drawSupTabs(); drawReadout();
}
// the lines that give a price with no word on whether it is for one or for all, while the buyer has not said
function eachOf(s) { return ((s.pv && s.pv.needEach) || []).filter(i => !s.pick[i] && !s.drop[i]); }
function drawReadout() {
  const s = st.sups[st.active]; if (!s) return;
  const fx = fxOf(s), money = (n, d) => fx === 1 ? E.money(n, L(), d) : DK.fmt(n, d === undefined ? 2 : d) + ' ' + s.cur.cur; // this page shows the quote in its own money
  const pv = s.pv || { lines: [], asks: [], left: [] }, h = [], ne = eachOf(s);
  const asks = pv.asks.length ? pv.asks : [], left = pv.left || [];
  const proven = pv.lines.filter(l => l.settled);
  const sum = s.items.reduce((a, it) => a + it.total, 0), chk = E.reachesTotal(pv, sum, s.items.length);
  // 1. where the quote stands
  const styleWait = pv.needStyle && !s.numStyle; // until the buyer says how the numbers are written, no figure of this quote is shown
  if (styleWait) h.push('<p class="pv info">' + esc(T('pvStyleWait')) + '</p>');
  else if (!pv.lines.some(l => l.kind === 'cand' || l.settled)) h.push('<p class="pv warn">' + esc(T('pvNone')) + '</p>');
  else if (chk && chk.ok && s.items.length) h.push('<p class="pv good">✓ ' + esc(F('pvOk', s.items.length, money(chk.n))) + '</p>');
  else if (chk) h.push('<p class="pv warn">' + esc(F('pvGap', money(sum), money(chk.n), chk.gap)) + '</p>');
  else if (!asks.length || !asks.every(i => ne.indexOf(i) >= 0)) h.push('<p class="pv info">' + esc(asks.length || !s.items.length ? T('pvNoTotal') : F(proven.some(l => l.proof === 'said') ? 'pvSaidOk' : 'pvNoTotalOk', s.items.length, money(sum))) + '</p>');
  // 1b. nothing drops out unseen: a line with a figure that was not read waits for the buyer's word, and an item with no price is not counted
  const unread = (pv.unread || []).filter(i => !s.pick[i] && !s.drop[i]);
  if (unread.length) {
    h.push('<div class="pq warn" data-unread><b>' + esc(F('pvUnread', unread.length)) + '</b><span class="sub">' + esc(T('pvUnreadSub')) + '</span>' + unread.map(i => '<div class="rl"><span class="t" dir="auto">' + esc(String(pv.lines[i].raw).replace(/\t/g, '  ').trim()) + '</span><span class="row"><button type="button" class="sm" data-rpick="' + i + '">' + esc(T('rAdd')) + '</button><button type="button" class="sm ghost" data-rdrop="' + i + '">' + esc(T('rDrop')) + '</button></span></div>').join('') + '</div>');
  }
  const priceless = (pv.priceless || []).filter(i => !s.pick[i] && !s.drop[i]);
  if (priceless.length) h.push('<div class="pq warn" data-priceless><b>' + esc(F('pvPriceless', priceless.length)) + '</b><span class="sub">' + esc(T('pvPricelessSub')) + '</span>' + priceless.map(i => '<div class="rl"><span class="t" dir="auto">' + esc(String(pv.lines[i].raw).replace(/\t/g, '  ').trim()) + '</span><span class="row"><button type="button" class="sm" data-rpick="' + i + '">' + esc(T('rAdd')) + '</button><button type="button" class="sm ghost" data-rdrop="' + i + '">' + esc(T('rDrop')) + '</button></span></div>').join('') + '</div>');
  if ((s.mismatch || []).length) h.push('<p class="pv warn" data-mismatch>' + esc(F('holdMis', s.name || F('newSup', st.active), s.mismatch.length)) + '</p>');
  if ((s.noPrice || []).length) h.push('<p class="pv warn" data-no-price>' + esc(F('pvNoPrice', s.noPrice.length)) + '</p>');
  // 2. one answer per quote when the quote does not say it: first how its numbers are written, then which number is the quantity
  if (pv.needStyle && !s.numStyle) {
    const ns = pv.needStyle;
    h.push('<div class="pq"><b>' + esc(F('pvStyleQ', ns.raw)) + '</b><span class="sub">' + esc(T('pvStyleSub')) + '</span><div class="row"><button type="button" data-rst="dot">' + esc(F('pvStyleA', ns.raw, String(ns.dot))) + '</button><button type="button" data-rst="comma">' + esc(F('pvStyleA', ns.raw, String(ns.comma))) + '</button></div></div>');
  }
  if (styleWait) { $('#readout').innerHTML = h.join(''); return; }
  if (s.cur && s.items.length) {
    const c = T('cur')[s.cur.cur], val = '<div class="row"><input class="cell" style="max-width:7em" inputmode="decimal" data-rfx value="' + (fx && fx !== 1 ? fx : '') + '" aria-label="' + esc(F('fxAsk', c)) + '"><span>' + esc(T('sar')) + '</span></div>';
    if (s.cur.mixed && !s.fx) h.push('<div class="pq" data-fx><b>' + esc(F('fxMix', c)) + '</b><div class="row"><button type="button" data-rcur="' + s.cur.cur + '">' + esc(F('fxCur', c)) + '</button><button type="button" data-rcur="SAR">' + esc(T('fxSar')) + '</button></div></div>');
    else if (s.fx !== 'SAR') h.push('<div class="pq" data-fx><b>' + esc(F(fx ? 'fxIs' : 'fxAsk', c)) + '</b>' + val + '</div>');
  }
  if (pv.needOrder && s.qtyFirst === undefined) {
    const ex = pv.lines.find(l => l.proof && !l.how) || {}, a = ex.read ? DK.fmt(ex.read.qty) : '?', b = ex.read ? DK.fmt(ex.read.price) : '?';
    h.push('<div class="pq"><b>' + esc(T('pvOrd')) + '</b><span class="sub" dir="auto">' + esc(String(ex.raw || '').replace(/\t/g, ' · ')) + '</span><div class="row"><button type="button" data-rq="1">' + esc(F('pvOrdQ', a, b)) + '</button><button type="button" data-rq="0">' + esc(F('pvOrdQ', b, a)) + '</button></div></div>');
  }
  // a chat: a price corrected in a later message, whose price is for one, and what the other side wrote
  const corrL = i => pv.lines[i].corr, cv = (c, v) => c.what === 'q' ? DK.fmt(v) : DK.fmt(v, 2);
  (pv.corrs || []).forEach(i => { const c = corrL(i); h.push('<p class="pv info" data-corr-on>' + esc(F('corrOn', c.name, cv(c, c.from), cv(c, c.now))) + '</p>'); });
  (pv.corrAsk || []).forEach(i => { const c = corrL(i); h.push('<div class="pq warn" data-corr><b>' + esc(F(c.what === 'q' ? 'corrQq' : 'corrQ', c.name, cv(c, c.from), cv(c, c.now))) + '</b><span class="sub" dir="auto">' + esc(pv.lines[i].raw) + '</span><div class="row"><button type="button" data-cy="' + i + '">' + esc(F('corrY', cv(c, c.now))) + '</button><button type="button" class="ghost" data-cn="' + i + '">' + esc(F('corrN', cv(c, c.from))) + '</button></div></div>'); });
  st.perAsk.forEach(u => { const hint = E.periodHint(st.sups.map(x => x.pv), u); h.push('<div class="pq warn" data-per><b>' + esc(T('perQ')[u]) + '</b><span class="sub">' + esc(T('perSub')[u]) + '</span><div class="row"><input class="cell" inputmode="decimal" data-perin="' + u + '" value="' + (hint || '') + '" aria-label="' + esc(T('perQ')[u]) + '" style="max-width:90px;border:1px solid currentColor;border-radius:10px;text-align:center"><button type="button" data-perok="' + u + '">' + esc(T('perOk')) + '</button></div></div>'); });
  Object.keys(st.periods).filter(u => st.periods[u] > 0 && pv.lines.some(l => l.per === u)).forEach(u => h.push('<p class="pv info" data-perset>' + esc(F('perSet', u, st.periods[u])) + ' <button type="button" class="ghost sm" data-perx="' + u + '">' + esc(T('perChange')) + '</button></p>'));
  if (ne.length) {
    const z = i => pv.lines[i].two, calc = (t, u) => DK.fmt(t.q) + (t.unit ? ' ' + t.unit : '') + ' × ' + DK.fmt(u ? t.p : t.p / t.q, 2) + ' = ' + DK.fmt(u ? t.p * t.q : t.p, 2), ex = z(ne.find(i => z(i).q !== 1) === undefined ? ne[0] : ne.find(i => z(i).q !== 1));
    h.push('<div class="pq warn" data-each><b>' + esc(T('eachQ')) + '</b>' + ne.map(i => '<span class="sub" dir="auto">' + esc(pv.lines[i].raw) + '</span>').join('') + '<div class="row"><button type="button" data-re="unit">' + esc(F('eachU', calc(ex, true))) + '</button><button type="button" class="ghost" data-re="line">' + esc(F('eachL', calc(ex, false))) + '</button></div></div>');
  }
  const aq = pv.lines.filter(l => l.asked && l.settled && !s.fix[l.i]).length; if (aq) h.push('<p class="pv info" data-asked>' + esc(F('askedQ', aq)) + '</p>');
  if (pv.chat && pv.chat.others.length) h.push('<p class="sub" dir="auto" data-others>' + esc(F('chatOthers', pv.chat.others.map(x => x.length > 70 ? x.slice(0, 69) + '…' : x).join(' · '))) + '</p>');
  if (!s.vatSrc && s.items.length) h.push('<div class="pq"><b>' + esc(T('pvVat')) + '</b><div class="row"><button type="button" data-rvat="0">' + esc(T('pvVatEx')) + '</button><button type="button" data-rvat="1">' + esc(T('pvVatInc')) + '</button></div></div>');
  else if (s.vatSrc === 'total') h.push('<p class="sub' + (s.vatClash ? ' bad' : '') + '">' + esc(T(s.vatClash ? 'pvVatClash' : 'pvVatProven')) + '</p>');
  // 2b. the discount and the delivery charge: what is counted, and what waits for one tap
  const mx = n => money(n, Math.round(n * 100) % 100 ? 2 : 0);
  (s.xAsk || []).forEach((x, k) => h.push('<div class="pq warn" data-xask><b>' + esc(x.kind === 'disc' ? F('xAskDisc', x.pct ? discText(x) : mx(x.amt)) : x.free ? T('xAskFree') : F('xAskShip', mx(x.amt))) + '</b><span class="sub" dir="auto">' + esc(x.say || x.raw) + '</span><div class="row"><button type="button" data-xy="' + k + '">' + esc(T('xYes')) + '</button><button type="button" class="ghost" data-xn="' + k + '">' + esc(T('xNo')) + '</button></div></div>'));
  const dAmt = E.discAmount(s.meta.disc, sum), hasShip = s.meta.ship !== null && s.meta.ship !== undefined, sNow = E.shipOf(s.meta, sum - dAmt);
  if (s.items.length && (dAmt > 0 || hasShip)) h.push('<p class="pv good" data-extras>✓ ' + esc(T('xAdd')) + ' ' + esc([dAmt > 0 ? F('xDiscOn', mx(dAmt), s.meta.disc.pct ? discText(s.meta.disc) : '') : '', hasShip && sNow !== null ? (sNow > 0 ? F('xShipOn', mx(sNow)) : T('xShipFree')) : '', F('xPay', mx((sum - dAmt) * (hasShip && s.meta.shipInc && !s.meta.vatIncluded ? 1 + E.VAT : 1) + (sNow || 0))) + ' ' + T(s.meta.vatIncluded || hasShip && s.meta.shipInc ? 'xBasisInc' : 'xBasisEx')].filter(Boolean).join(' · ')) + '</p>');
  const feeT = mx(s.meta.ship || 0) + (s.meta.shipVat === 'ex' ? ' ' + T('feeEx') : s.meta.shipVat === 'inc' ? ' ' + T('feeInc') : '');
  const rules = [s.meta.disc && s.meta.disc.min ? F('xDiscMin', discText(s.meta.disc), mx(s.meta.disc.min)) : '', hasShip && s.meta.ship > 0 && s.meta.shipMin ? F('xShipMin', feeT, mx(s.meta.shipMin)) : '', hasShip && s.meta.ship > 0 && s.meta.shipWhole ? F('xShipPart', feeT) : ''].filter(Boolean);
  if (s.items.length && rules.length) h.push('<p class="pv info" data-xrule>' + esc(rules.join(' · ')) + '. ' + esc(T('xRule')) + '</p>');
  if (hasShip && s.meta.shipInc && !s.meta.vatIncluded && +s.meta.ship > 0) { const g0 = (sum - dAmt) * (1 + E.VAT) + +s.meta.ship; h.push('<p class="pv info" data-shipvat>' + esc(F('shipNoVat', mx(g0), mx(g0 + s.meta.ship * E.VAT))) + '</p>'); }
  // 3. what is not proven comes first: each line one big button
  const row = (l, open) => {
    const r = readOf(s, l), on = (l.settled && !s.drop[l.i]) || s.pick[l.i];
    if (open && on) {
      const figs = E.figures(l.raw).filter(f => !f.size), chip = k => figs.length ? '<div class="rtap" data-tap="' + k + '"><span class="sub">' + esc(T(k === 'qty' ? 'rTapQty' : 'rTapPrice')) + '</span>' + figs.map(f => '<button type="button" class="sm ghost' + (+r[k] === f.n ? ' on' : '') + '" data-rnum="' + l.i + '" data-k="' + k + '" data-v="' + f.n + '">' + esc(f.raw) + '</button>').join('') + '</div>' : '';
      const mis = (s.mismatch || []).indexOf(l.i) >= 0 ? '<p class="pv warn" data-mis-line>' + esc(F('rMis', DK.fmt(E.printedTotal(l.raw, +r.qty, +r.price), 2), DK.fmt(+r.qty * +r.price, 2))) + '</p><div class="ra"><button type="button" class="ghost sm" data-rmis="' + l.i + '">' + esc(F('rMisOk', DK.fmt(+r.qty * +r.price, 2))) + '</button></div>' : '';
      return '<div class="rl open"><p class="sub" dir="auto" data-line>' + esc(T('rLine')) + ' ' + esc(String(l.src || l.raw).replace(/\t/g, '  ').trim()) + '</p>' + chip('qty') + chip('price') + mis + '<div class="rf"><label class="nm"><span>' + esc(T('rName')) + '</span><input class="cell" data-rf="' + l.i + '" data-k="name" value="' + esc(r.name) + '"></label>' +
      '<label><span>' + esc(T('rQty')) + '</span><input class="cell" inputmode="decimal" data-rf="' + l.i + '" data-k="qty" value="' + esc(r.qty ? DK.fmt(r.qty) : '') + '"></label>' +
      '<label><span>' + esc(T('rUnit')) + '</span><input class="cell" data-rf="' + l.i + '" data-k="unit" value="' + esc(r.unit || '') + '"></label>' +
      '<label><span>' + esc(T('rPrice')) + '</span><input class="cell" inputmode="decimal" data-rf="' + l.i + '" data-k="price" value="' + esc(r.price ? DK.fmt(r.price, 2) : '') + '"></label></div>' +
      '<div class="ra"><button type="button" class="ghost sm" data-rdrop="' + l.i + '">' + esc(T('rDrop')) + '</button><button type="button" class="sm" data-rclose>' + esc(T('rDone')) + '</button></div></div>';
    }
    const fig = (s.mismatch || []).indexOf(l.i) >= 0 ? T('rMisShort') : r.price && r.qty ? DK.fmt(r.qty) + (r.unit ? ' ' + r.unit : '') + ' × ' + DK.fmt(r.price, 2) : on ? T('rNeedPrice') : '';
    return '<button type="button" class="rl' + (on ? ' on' : '') + (l.settled ? ' proven' : '') + '" ' + (on ? 'data-ropen' : 'data-rpick') + '="' + l.i + '">' +
      '<span class="t" dir="auto">' + esc(on ? r.name : String(l.raw).replace(/\t/g, '  ')) + '</span><span class="v" dir="auto">' + esc(fig) + (s.fix[l.i] ? ' · ' + esc(T('rFixed')) : '') + '</span><span class="m" aria-hidden="true">' + (on ? '✓' : '+') + '</span></button>';
  };
  // a line the buyer added from the unread ones stays in view with the others they tapped
  const ask = asks.filter(i => ne.indexOf(i) < 0).concat((pv.unread || []).filter(i => s.pick[i]), (pv.priceless || []).filter(i => s.pick[i])).map(i => pv.lines[i]);
  if (ask.length) {
    const k = ask.filter(l => s.pick[l.i]).length;
    h.push('<div class="rtap"><b>' + esc(F('pvAsk', ask.length)) + '</b><span class="cnt">' + esc(F('pvPicked', k, ask.length)) + '</span></div>');
    h.push('<div class="rls">' + ask.map(l => row(l, st.open === st.active + ':' + l.i)).join('') + '</div>');
  }
  if (proven.length) h.push('<details class="rls pr"' + (proven.some(l => st.open === st.active + ':' + l.i) || !ask.length && proven.length <= 6 ? ' open' : '') + '><summary>' + esc(F(proven.some(l => l.proof === 'said') && !(chk && chk.ok) ? 'pvSaid' : 'pvProven', proven.length)) + '</summary>' + proven.map(l => row(l, st.open === st.active + ':' + l.i)).join('') + '</details>');
  if (left.length) h.push('<details class="rls lf"><summary>' + esc(F('pvLeft', left.length)) + '</summary><p class="sub">' + esc(T('pvLeftSub')) + '</p>' + left.map(i => row(pv.lines[i], st.open === st.active + ':' + i)).join('') + '</details>');
  const r = s.read || {}, bits = [];
  if (r.deliveryDays !== undefined) bits.push(F('mDel', DK.fmt(r.deliveryDays)));
  if (r.paymentDays !== undefined) bits.push(F('mPay', r.paymentDays, r.upfront ? discText({ pct: r.upfront }) : ''));
  if (r.warrantyMonths !== undefined) bits.push(F('mWar', DK.fmt(r.warrantyMonths)));
  if (r.validDays) bits.push(F('mVal', DK.fmt(r.validDays)));
  if (bits.length) h.push('<p class="sub">' + esc(T('metaRead')) + ' ' + esc(bits.join(' · ')) + '</p>');
  $('#readout').innerHTML = h.join('');
}
// a figure changed by the buyer: the item's card is asked again, and the line stays open to show what it now reads
function refix(s, i) { const old = s.items.findIndex(it => it.src === i); buildItems(s); (st.groups || []).forEach(g => { if (g.members[st.active] === old) g.ok = false; }); realign(); drawSupTabs(); drawReadout(); draw(); saveDraft(); }
function afterPeriod() { askPeriods(); st.sups.forEach(x => { if (x.pv && x.pv.lines.some(l => l.per)) buildItems(x); }); syncExtras(); realign(); drawSupTabs(); drawReadout(); draw(); saveDraft(); }
function afterPick(s) { buildItems(s); syncExtras(); realign(); drawSupTabs(); drawReadout(); draw(); saveDraft(); }
$('#readout').addEventListener('click', e => {
  const s = st.sups[st.active]; if (!s) return;
  const b = e.target.closest('button'); if (!b) return;
  st.own = st.own || false;
  if (b.dataset.rpick !== undefined) { const i = +b.dataset.rpick; s.pick[i] = true; delete s.drop[i]; const rr = readOf(s, s.pv.lines[i]); if (!(+rr.price > 0) || !(+rr.qty > 0)) st.open = st.active + ':' + i; return afterPick(s); }
  if (b.dataset.rnum !== undefined) { const i = +b.dataset.rnum; if (s.okMis) delete s.okMis[i]; s.fix[i] = Object.assign({}, s.fix[i], { [b.dataset.k]: +b.dataset.v }); return refix(s, i); }
  if (b.dataset.ropen !== undefined) { st.open = st.active + ':' + b.dataset.ropen; return drawReadout(); }
  if (b.dataset.rclose !== undefined) { st.open = null; return drawReadout(); }
  if (b.dataset.rdrop !== undefined) { const i = +b.dataset.rdrop, l = s.pv.lines[i]; if (l.settled || (s.pv.unread || []).indexOf(i) >= 0 || (s.pv.priceless || []).indexOf(i) >= 0) s.drop[i] = true; delete s.pick[i]; st.open = null; return afterPick(s); }
  if (b.dataset.rq !== undefined) { s.qtyFirst = b.dataset.rq === '1'; parseSup(s); return afterPick(s); }
  if (b.dataset.perok !== undefined) { const u = b.dataset.perok, inp = $('#readout').querySelector('[data-perin="' + u + '"]'), v = DK.num(inp.value); if (!(v > 0)) { inp.focus(); return; } st.periods[u] = v; return afterPeriod(); }
  if (b.dataset.perx !== undefined) { delete st.periods[b.dataset.perx]; return afterPeriod(); }
  if (b.dataset.re !== undefined) { s.each = b.dataset.re; parseSup(s); return afterPick(s); }
  if (b.dataset.cy !== undefined || b.dataset.cn !== undefined) { const yes = b.dataset.cy !== undefined; s.corr = Object.assign({}, s.corr, { [yes ? b.dataset.cy : b.dataset.cn]: yes }); parseSup(s); return afterPick(s); }
  if (b.dataset.rmis !== undefined) { const i = +b.dataset.rmis; s.okMis = Object.assign({}, s.okMis, { [i]: true }); return refix(s, i); }
  if (b.dataset.rcur !== undefined) { s.fx = b.dataset.rcur; return afterPick(s); }
  if (b.dataset.rst !== undefined) { s.numStyle = b.dataset.rst === 'comma' ? 'comma' : 'dot'; parseSup(s); return afterPick(s); }
  if (b.dataset.xy !== undefined || b.dataset.xn !== undefined) { const yes = b.dataset.xy !== undefined, x = s.xAsk[+(yes ? b.dataset.xy : b.dataset.xn)]; if (!x) return; s.xa[x.key] = yes; readExtras(s); syncExtras(); drawReadout(); draw(); return saveDraft(); }
  if (b.dataset.rvat !== undefined) { setVat(st.active, b.dataset.rvat === '1'); s.vatSrc = 'buyer'; return drawReadout(); }
});
$('#readout').addEventListener('change', e => {
  const f = e.target.closest('[data-rf]'); if (!f) return;
  const s = st.sups[st.active], i = +f.dataset.rf, k = f.dataset.k, l = s.pv.lines[i], r = readOf(s, l);
  const v = k === 'qty' || k === 'price' ? DK.num(f.value) : f.value.trim();
  if (String(v) === String(r[k])) return;
  if (s.okMis) delete s.okMis[i];
  s.fix[i] = Object.assign({}, s.fix[i], { [k]: v });
  // a corrected figure keeps the item's card place; the card is asked again. Redraw after the focus has moved, and put it back on the
  // box the buyer went to, so typing goes on
  setTimeout(() => { const a = document.activeElement, rf = a && a.dataset ? a.dataset.rf : undefined, kk = a && a.dataset ? a.dataset.k : undefined; refix(s, i); if (rf !== undefined) { const n = document.querySelector('#readout [data-rf="' + rf + '"][data-k="' + kk + '"]'); if (n) n.focus(); } }, 0);
});
$('#readout').addEventListener('change', e => { const i = e.target.closest('[data-rfx]'), s = st.sups[st.active]; if (!i || !s) return; const v = DK.readTyped(i.value, {}); s.fx = v.value > 0 && !v.text ? v.value : s.cur.mixed ? s.cur.cur : undefined; setTimeout(() => afterPick(s), 0); });
let tmr = null;
function onQuoteChange() {
  const tt = document.getElementById('dk-toast'); if (tt) tt.hidden = true;
  const s = st.sups[st.active]; s.text = $('#quote').value; if (s.mode === 'file') s.mode = 'text';
  st.own = true; DK.$$('[data-sample]').forEach(el => el.hidden = true);
  clearTimeout(tmr); tmr = setTimeout(() => { const was = st.edited; s.pick = {}; s.drop = {}; s.fix = {}; s.xa = {}; ['disc', 'ship'].forEach(k => { if (s.touched) delete s.touched[k]; }); delete s.qtyFirst; delete s.numStyle; delete s.fx; delete s.each; delete s.corr; delete s.okMis; st.open = null; parseSup(s); realign(); if (was) DK.toast(T('realigned')); syncMetaInputs(); drawSupTabs(); drawReadout(); draw(); saveDraft(); }, 220);
}
const shipText = v => v === null || v === undefined ? '' : DK.fmt(v, Math.round(v * 100) % 100 ? 2 : 0);
const discText = d => !d ? '' : d.pct ? DK.fmt(d.pct * 100, Math.round(d.pct * 1000) % 10 ? 1 : 0) + '%' : DK.fmt(d.amt, Math.round(d.amt * 100) % 100 ? 2 : 0);
function syncExtras() { const s = st.sups[st.active], a = document.activeElement; if (a !== $('#mDisc')) $('#mDisc').value = discText(s.meta.disc); if (a !== $('#mShip')) $('#mShip').value = shipText(s.meta.ship); }
function syncMetaInputs() { const s = st.sups[st.active]; $('#mDel').value = s.meta.deliveryDays ?? ''; $('#mPay').value = s.meta.paymentDays ?? ''; $('#mWar').value = s.meta.warrantyMonths ?? ''; $('#mVat').checked = !!s.meta.vatIncluded; syncExtras(); if (document.activeElement !== $('#supName')) $('#supName').value = s.name; }
$('#quote').addEventListener('input', onQuoteChange);
let ntm = null;
$('#needs').addEventListener('input', () => { clearTimeout(ntm); ntm = setTimeout(() => { setNeeds($('#needs').value); st.own = true; st.sups.forEach(s => { if (s.text) parseSup(s); }); realign(); drawSupTabs(); drawReadout(); draw(); saveDraft(); }, 250); });
// what was read of the list, and what no quote offers
function drawNeeds() {
  st.unmet = st.sups.some(s => s.items.length) ? unmetKs().map(k => st.needs[k].name) : [];
  $('#needBox').hidden = !st.own; $('#needs').placeholder = T('needPh');
  $('#needOut').innerHTML = !st.needs.length ? limText() : '<p class="sub">' + esc(F('needRead', st.needs.length)) + st.needs.map(n => '<span class="nw">' + esc((n.n ? DK.fmt(n.n) + ' ' + (n.unit ? n.unit + ' ' : '') : '') + n.name) + '</span>').join('، ') + '</p>' + limText() + (st.unmet.length ? '<p class="pv warn" data-unmet>' + esc(F('needMiss', st.unmet.join('، '))) + '</p>' : '');
}
$('#supName').addEventListener('input', () => { st.sups[st.active].name = $('#supName').value; { const s = st.sups[st.active]; s.touched = Object.assign(s.touched || {}, { name: true }); } st.own = true; drawSupTabs(); draw(); saveDraft(); });
[['#mDel', 'deliveryDays'], ['#mPay', 'paymentDays'], ['#mWar', 'warrantyMonths']].forEach(([id, k]) => $(id).addEventListener('input', () => {
  const s = st.sups[st.active], v = $(id).value.trim(); s.meta[k] = v === '' ? null : Math.max(0, DK.num(v)); s.touched = Object.assign(s.touched || {}, { [k]: true }); draw(); saveDraft();
}));
$('#mDisc').addEventListener('input', () => {
  const s = st.sups[st.active], v = DK.latinDigits($('#mDisc').value).replace(/٪/g, '%').trim(), n = DK.num(v.replace('%', ''));
  s.touched = Object.assign(s.touched || {}, { disc: true }); s.meta.disc = !v || !(n > 0) ? null : /%/.test(v) ? (n < 100 ? { pct: n / 100 } : null) : { amt: n };
  readExtras(s); drawReadout(); draw(); saveDraft();
});
$('#mShip').addEventListener('input', () => {
  const s = st.sups[st.active], v = $('#mShip').value.trim(); s.touched = Object.assign(s.touched || {}, { ship: true }); s.meta.ship = v === '' ? null : Math.max(0, DK.num(v) || 0);
  readExtras(s); drawReadout(); draw(); saveDraft();
});
$('#mVat').addEventListener('change', () => { setVat(st.active, $('#mVat').checked); });
function setVat(i, v) { const s = st.sups[i]; setTimeout(() => { if (i === st.active) drawReadout(); }, 0); s.meta.vatIncluded = v; s.touched = Object.assign(s.touched || {}, { vatIncluded: true }); s.vatSrc = 'buyer'; if (i === st.active) $('#mVat').checked = v; draw(); saveDraft(); }
$('#stabs').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'addSup') return addSup();
  st.active = +b.dataset.sup; syncEditor();
});
$('#stabs').addEventListener('keydown', e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const btns = DK.$$('#stabs [role=tab]'), i = btns.indexOf(document.activeElement); if (i < 0) return;
  const dir = (e.key === 'ArrowLeft') === DK.rtl() ? 1 : -1, n = (i + dir + btns.length) % btns.length;
  btns[n].focus(); btns[n].click();
});
function addSup() {
  if (st.sups.length >= TRIAL_MAX && !DK.entitled()) { DK.gate('gMore'); return; }
  st.sups.push({ name: F('newSup', st.sups.length), text: '', mode: 'text', items: [], meta: { vatIncluded: false }, read: {}, skipped: [], fmt: 'text' });
  st.own = true; DK.$$('[data-sample]').forEach(el => el.hidden = true);
  st.active = st.sups.length - 1; realign(); syncEditor(); draw(); $('#quote').focus();
}
$('#rmSup').addEventListener('click', () => {
  if (st.sups.length <= 2) { DK.toast(T('minTwo')); return; }
  st.sups.splice(st.active, 1); st.active = Math.max(0, st.active - 1); st.own = true; st.negSup = null; realign(); syncEditor(); draw(); saveDraft();
});
$('#startOwn').addEventListener('click', () => {
  st.own = true; setNeeds(''); st.periods = {}; st.overhead = 0; st.sups = [0, 1].map(i => ({ name: F('newSup', i), text: '', mode: 'text', items: [], meta: { vatIncluded: false }, read: {}, skipped: [], fmt: 'text' }));
  st.active = 0; st.negSup = null; DK.$$('[data-sample]').forEach(el => el.hidden = true); realign(); syncEditor(); draw(); DK.toast(T('ownStarted')); $('#quote').focus();
});
$('#presets').addEventListener('click', e => { const b = e.target.closest('[data-preset]'); if (b) { DK.$$('[data-sample]').forEach(el => el.hidden = false); loadSample(b.dataset.preset); } });
DK.dropzone($('#drop'), f => DK.readFile(f).then(r => {
  const sh = r.sheets.find(x => x.rows.some(row => row && row.some(c => c !== null && c !== ''))) || r.sheets[0];
  const s = st.sups[st.active];
  s.text = sh.rows.filter(row => row && row.some(c => c !== null && c !== '')).map(row => row.map(c => c === null || c === undefined ? '' : String(c)).join('\t')).join('\n');
  s.mode = 'file'; s.fileName = r.name;
  if (/^(مورد|supplier|سپلائر) /i.test(s.name || '') || !s.name) { s.name = r.name.replace(/\.(xlsx|xls|csv|txt)$/i, ''); s.autoName = true; } // the name the quote opens with replaces the file's
  st.own = true; DK.$$('[data-sample]').forEach(el => el.hidden = true);
  s.pick = {}; s.drop = {}; s.fix = {}; s.xa = {}; ['disc', 'ship'].forEach(k => { if (s.touched) delete s.touched[k]; }); delete s.qtyFirst; delete s.numStyle; delete s.fx; delete s.each; delete s.corr; delete s.okMis; parseSup(s); realign(); syncEditor(); draw(); saveDraft();
  DK.toast(F('fileOk', r.name, s.items.length));
}, err => DK.toast(err.message)));

/* ---------- drawing ---------- */
/** What still waits in the buyer's quotes before any total or recommendation: items with no price and lines with a figure not read. */
function holds() {
  const out = [];
  st.sups.forEach((s, i) => {
    const np = (s.noPrice || []).length, ur = ((s.pv && s.pv.unread) || []).filter(k => !s.pick[k] && !s.drop[k]).length, nm = s.name || F('newSup', i);
    const mm = (s.mismatch || []).length, pl = ((s.pv && s.pv.priceless) || []).filter(k => !s.pick[k] && !s.drop[k]).length;
    if (!fxOf(s) && s.items.length) out.push(F('holdFx', nm)); if (np) out.push(F('holdPrice', nm, np)); if (ur) out.push(F('holdUnread', nm, ur)); if (mm) out.push(F('holdMis', nm, mm)); if (((s.pv && s.pv.corrAsk) || []).length) out.push(F('holdCorr', nm)); if (eachOf(s).length) out.push(F('holdEach', nm)); if (pl) out.push(F('holdPriceless', nm, pl)); if ((s.xAsk || []).length) out.push(F('holdX', nm, s.xAsk.length)); if (!s.vatSrc && s.items.length && st.sups.some(x => x !== s && x.vatSrc && x.items.length)) out.push(F('holdVat', nm));
  });
  return out;
}
function draw() {
  compute(); drawNeeds(); res.unmet = st.unmet;
  const hold = holds(), ofQuotes = hold.length > 0;
  if (!hold.length && (!res.priced || !res.priced.length || !(res.sup || []).some(x => x.totalEx > 0))) hold.push(T('holdLinks'));
  else if (!hold.length && st.groups.some(g => !g.ok)) { const w = st.groups.filter(g => !g.ok).length; hold.push(F('holdCards', w)); } // «buy the whole order from …» is never said over a part of it
  if (hold.length) {
    const box = '<div class="pq warn" data-hold><b>' + esc(T('holdT')) + '</b><ul>' + hold.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul><span class="sub">' + esc(T('holdSub')) + '</span>' + (!ofQuotes && st.groups.some(g => !g.ok) ? '<p style="margin:10px 0 0"><button type="button" class="primary sm" data-gotab="links">' + esc(T('holdGo')) + '</button></p>' : '') + '</div>';
    $('#kpis').innerHTML = box; $('#plans').innerHTML = box; $('#ai').innerHTML = ''; holdDecision(true); drawTabs();
    DK.$$('#presets [data-preset]').forEach(b => b.setAttribute('aria-pressed', String(!st.own && b.dataset.preset === st.preset)));
    return;
  }
  holdDecision(false); drawKpis(); drawReading(); drawTabs(); drawDecision();
  DK.$$('#presets [data-preset]').forEach(b => b.setAttribute('aria-pressed', String(!st.own && b.dataset.preset === st.preset)));
}
// while something waits, the suppliers' table, the scores and the exports show nothing: they held the last comparison (the example's names)
function holdDecision(on) { DK.$$('.dgrid,.acts').forEach(el => { el.hidden = on; }); if (on) { $('#supTable').innerHTML = ''; $('#scores').innerHTML = ''; } }
function drawKpis() {
  const r = res, s = r.single, complete = r.sup.filter(x => x.complete);
  const dear = r.dearestComplete, p = r.practical;
  const mine = r.lines.filter(l => !st.groups[l.gi].out), done = mine.filter(l => !l.pending), pend = mine.length - done.length;
  const flags = done.reduce((a, l) => a + l.offers.filter(o => o.flags.length).length + (l.offers.length < st.sups.filter(x => x.items.length).length ? 1 : 0), 0);
  const multi = done.filter(l => l.offers.length > 1), conf = multi.length ? multi.reduce((a, l) => a + l.conf, 0) / multi.length : 1;
  const useSplit = E.worthSplit(r);
  const k = [];
  k.push('<div class="kpi' + (useSplit ? '' : ' hl') + '"><span>' + esc(T('kSingle')) + '</span><b class="name">' + esc(s && s.complete ? s.name : T('kSingleNone')) + '</b><i>' + (s && s.complete ? esc(F('kSingleSub', money(s.totalInc))) : '&nbsp;') + '</i></div>');
  const save = s && s.complete && dear && dear.s !== s.s ? dear.totalInc - s.totalInc : 0;
  k.push('<div class="kpi"><span>' + esc(T('kSave')) + '</span><b>' + (save > 0 ? esc(money(save)) : '—') + '</b><i class="up">' + (save > 0 ? esc(F('kSaveSub', pct((dear.totalEx - s.totalEx) / dear.totalEx))) : '&nbsp;') + '</i></div>');
  k[useSplit ? 'unshift' : 'push']('<div class="kpi' + (useSplit ? ' hl' : '') + '"><span>' + esc(T(useSplit ? 'kSplit2' : 'kSplit')) + '</span><b>' + (useSplit ? esc(money(p.savingInc)) : '—') + '</b><i class="up">' + esc(useSplit ? F('kSplitSub', p.used.length) : T('kSplitNo')) + '</i></div>');
  k.push('<div class="kpi' + (pend ? ' warn' : '') + '"><span>' + esc(T('kConf')) + '</span><b>' + done.length + ' / ' + mine.length + '</b><i>' + esc(F('kConfSub', pend)) + (st.own ? '' : ' · ' + esc(T('sampleOk'))) + '</i></div>');
  $('#kpis').innerHTML = k.join('');
}
function drawReading() { DK.analyst($('#ai'), E.insights(res, L())); }
function drawTabs() {
  const pend = st.groups.filter(g => !g.ok).length;
  if (pend && !res.priced.length && st.tab === 'compare') st.tab = 'links';
  $('#rtabs [data-tab=links]').textContent = F('tabLinks2', pend);
  DK.$$('#rtabs [role=tab]').forEach(b => { const on = b.dataset.tab === st.tab; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  ['compare', 'links', 'neg'].forEach(k => $('#pane-' + k).hidden = st.tab !== k);
  $('#resSub').textContent = F('resSub', res.lines.filter(l => !l.pending).length, st.sups.length);
  if (st.tab === 'compare') drawMatrix(); else if (st.tab === 'links') drawLinks(); else drawNeg();
}
function statusPills(o, l) {
  const p = [];
  if (o.cheapest) p.push('<span class="pill good">' + esc(T('pBest')) + '</span>');
  if (o.flags.indexOf('cheap') >= 0) p.push('<span class="pill warn">' + esc(T('pCheap')) + '</span>');
  if (o.flags.indexOf('high') >= 0) p.push('<span class="pill bad">' + esc(T('pHigh')) + ' +' + pct(o.perRef / l.median - 1) + '</span>');
  if (o.status === 'converted') p.push('<span class="pill info" title="' + esc(F('convFrom', o.item.unit || '')) + '">' + esc(T('pConv')) + (o.item.unit ? ' · ' + esc(o.item.unit) : '') + '</span>');
  if (o.status === 'assumedPack') p.push('<span class="pill info">' + esc(F('assumedPack', o.packF)) + '</span>');
  if (o.bar) p.push('<span class="pill bad">' + esc(F('barPill', o.bar.k, E.sayDate(o.bar.has))) + '</span>'); else if (o.noExp) p.push('<span class="pill warn">' + esc(T('noExpPill')) + '</span>');
  if (o.moq) p.push('<span class="pill info">' + esc(F('moqPill', DK.fmt(o.moq))) + '</span>');
  if (o.status === 'unclear' && !o.bar) p.push('<span class="pill warn">' + esc(T('pUnclear')) + '</span>');
  if (l.qtyDiff && l.refQty && Math.abs(o.qtyRef - l.refQty) / l.refQty > 0.05) p.push('<span class="pill warn" title="' + esc(T('qtyDiffT')) + '">' + esc(T('pQty')) + ' ' + esc(l.dim && !l.refUnit ? inBase(l, o.qtyRef) : DK.fmt(o.qtyRef)) + '</span>');
  if (o.over) p.push('<span class="pill info">' + esc(F('overPill', inBase(l, o.over))) + '</span>');
  if (o.flags.indexOf('conf') >= 0) p.push('<span class="pill warn">' + esc(T('pConf')) + ' ' + pct(o.conf) + '</span>');
  return p.join('');
}
const xNote = (x, inc) => { const t = E.extrasNote(x, L(), inc); return t ? ' · ' + esc(t) : ''; };
function drawMatrix() {
  const r = res, n = st.sups.length;
  let h = '<thead><tr><th class="it">' + esc(T('colItem')) + '</th>' + st.sups.map((s, i) => '<th><span class="sh">' + dot(i) + esc(s.name) + '</span></th>').join('') + '<th class="n">' + esc(T('colGap')) + '</th></tr></thead><tbody>';
  r.lines.forEach(l => {
    if (l.pending) return;
    const noted = l.offers.some(o => o.flags.length || o.status !== 'same') || l.offers.length < st.sups.filter(x => x.items.length).length;
    if (st.onlyFlags && !noted) return;
    h += '<tr><td class="it"><b>' + esc(l.label) + '</b><small>' + esc(T('qty')) + ': ' + ((l.need || !l.refUnit) && l.dim ? esc(inBase(l, l.refQty)) : DK.fmt(l.refQty) + ' ' + esc(l.refUnit)) + (l.manual ? ' · ' + esc(T('pManual')) : '') + '</small></td>';
    for (let s = 0; s < n; s++) {
      const o = l.bySup[s];
      const lab = ' data-s="' + esc(st.sups[s].name) + '" style="--c:' + COLORS[s % COLORS.length] + '"';
      if (!o) { const a = altAt(l, s); h += '<td class="sp none"' + lab + '>' + (a ? '<span class="pill warn">' + esc(T('altPill')) + '</span><span class="nm" dir="auto">' + esc(a.item.name) + '</span><small class="lc">' + esc(money(a.priceEx, 2)) + '</small>' : '<span class="pill bad">' + esc(T('missing')) + '</span>') + '</td>'; continue; }
      h += '<td class="sp' + (o.cheapest ? ' best' : '') + '"' + lab + '><span class="pr"><span class="p">' + unitP(o.perRef) + '</span> <small class="per">' + esc(T('per')) + ' ' + esc(perName(l)) + '</small></span>' +
        '<small class="lc">' + esc(T('forQty')) + ': ' + (o.over || Math.abs(o.packs - l.refQty) > 1e-9 ? '<span class="nw">' + esc(F('buyLine', fmtF(o.packs), DK.fmt(o.priceEx, 2), money(o.cost, 2))) + '</span>' : esc(money(o.cost))) + '</small><span class="nm" dir="auto" title="' + esc(o.item.name) + '">' + esc(o.item.name) + '</span><span class="pl">' + statusPills(o, l) + '</span></td>';
    }
    const us = l.offers.filter(o => o.status !== 'unclear');
    h += '<td class="n gap" data-s="' + esc(T('colGap')) + '">' + (us.length > 1 ? esc(money((l.max - l.min) * l.refQty)) + '<small style="display:block;color:var(--mut)">' + pct(l.min ? (l.max - l.min) / l.min : 0) + '</small>' : '—') + '</td></tr>';
  });
  h += '</tbody><tfoot><tr><td class="it">' + esc(T('totalRow')) + '</td>' + r.sup.map(x => '<td class="ft" data-s="' + esc(x.name) + '" style="--c:' + COLORS[x.s % COLORS.length] + '">' + esc(money(x.totalEx)) + '<small style="display:block;color:var(--mut);font-weight:400">' + esc(F('covered', x.covered, x.lines)) + xNote(x) + '</small></td>').join('') + '<td></td></tr></tfoot>';
  const pn = r.lines.filter(l => l.pending && !st.groups[l.gi].out).length;
  if (pn) h = h.replace('<tbody>', '<tbody><tr class="pend"><td colspan="' + (n + 2) + '"><button type="button" class="sm" data-gotab="links">' + esc(F('pendRow', pn)) + '</button></td></tr>');
  $('#matrix').innerHTML = h;
}
const altAt = (l, s) => (l.alts || []).find(a => a.s === s) || null;
function drawLinks() {
  const r = resAll, n = st.sups.length;
  const pend = st.groups.filter(g => !g.ok).length;
  $('#mcCount').textContent = pend ? F('mcCount', st.groups.length - pend, st.groups.length) : T('mcAllOk');
  const clear = r.lines.filter(l => clearCard(l.gi));
  $('#okAll').hidden = clear.length < 2; $('#okAll').textContent = F('mcAll', clear.length);
  // cards of several offers first: whether a lone item belongs to one of them is asked after what is on it is settled
  $('#links').innerHTML = r.lines.slice().sort((a, b) => (a.offers.length < 2) - (b.offers.length < 2) || a.gi - b.gi).map(l => {
    const g = st.groups[l.gi], ok = !!g.ok, miss = {}, vr = ok ? null : E.kinds(l.offers); E.unlike(l.offers.map(o => o.item.name), true).forEach((w, i) => { if (w.length) miss[l.offers[i].s] = w; });
    const hd = vr && E.hardKinds(l.offers), vt = vr ? (hd ? F('pickT', vr.length) : T('pickSameT')) : '', cells = [], tw = ok ? null : twinOf(l), two = (t, b) => '<div class="pick" role="group" aria-label="' + esc(t) + '"><p><b>' + esc(t) + '</b></p>' + b + '</div>';
    for (let s = 0; s < n; s++) {
      const cur = g.members[s], id = 'lk-' + l.gi + '-' + s, o = l.bySup[s];
      if ((tw || g.ask && !ok) && !o) continue; // a question about one offer shows that offer alone
      let conv = '';
      if (o && needsConv(o) && !ok) { const f = facOf(l, o); conv = '<div class="cv"><span dir="auto">' + esc(F('mcConv', o.item.unit)) + '</span><input class="cell" inputmode="decimal" data-fac="' + l.gi + '-' + s + '" value="' + (f ? esc(fmtF(f)) : '') + '" aria-label="' + esc(F('mcConv', o.item.unit)) + '"><span dir="auto">' + esc(refDesc(l)) + '</span></div>'; }
      else if (o && ok && g.fac && g.fac[s] && Math.abs(g.fac[s] - 1) > 1e-9) conv = '<div class="cv done" dir="auto">' + esc(F('mcConv', o.item.unit)) + fmtF(g.fac[s]) + ' ' + esc(refDesc(l)) + '</div>';
      const fig = o ? DK.fmt(o.item.qty) + (o.item.unit ? ' ' + o.item.unit : '') + ' × ' + DK.fmt(o.item.price, 2) : '';
      cells.push('<div><label for="' + id + '">' + dot(s) + '<span>' + esc(st.sups[s].name) + '</span></label>' + (ok ? '<p class="ok" dir="auto">' + (o ? esc(o.item.name) + '<small>' + esc(fig) + '</small>' : '<small>' + esc(altAt(l, s) ? F('altCell', altAt(l, s).item.name, money(altAt(l, s).priceEx, 2)) : T('notThere')) + '</small>') + '</p>' :
        '<select class="plain" id="' + id + '" data-gi="' + l.gi + '" data-s="' + s + '"><option value="">' + esc(T('notThere')) + '</option>' +
        st.sups[s].items.map((it, i) => '<option value="' + i + '"' + (cur === i ? ' selected' : '') + '>' + esc(it.name) + '</option>').join('') + '</select>' + (o ? '<small class="fg" dir="auto">' + esc(fig) + (l.wantBy !== 'ask' && (o.over || Math.abs(o.packs - o.item.qty) > 1e-9) && (!needsConv(o) || facOf(l, o)) ? ' · ' + esc(F('buyN', fmtF(o.packs), o.over ? inBase(l, o.over) : '')) : '') + '</small>' : '')) + (miss[s] && !vr ? '<small class="ms" dir="auto">' + esc(F('mcMiss', miss[s].slice(0, 5).join(L() === 'en' ? ', ' : '، '))) + '</small>' : '') + conv + '</div>');
    }
    // a confirmed card closes to one line, so the next one is in reach; a tap opens it again
    if (ok && st.mOpen !== l.gi) {
      const lc = res.lines[l.gi], ch = lc && lc.cheapest !== null && lc.cheapest !== undefined ? st.sups[lc.cheapest].name : '';
      return '<li class="ok one"><button type="button" class="mline" data-mopen="' + l.gi + '"><b dir="auto">' + esc(l.label) + '</b><small>' + esc(F('mcOne', l.offers.length, ch)) + '</small><span class="m" aria-hidden="true">✓</span></button></li>';
    }
    const o1 = l.offers[0]; if (g.out && ok) return '<li class="ok one"><button type="button" class="mline" data-mine="' + l.gi + '"><b dir="auto">' + esc(l.label) + '</b><small>' + esc(F('outLine', st.sups[o1.s].name)) + '</small><span class="m" aria-hidden="true">+</span></button></li>';
    if (g.out && !g.ask && o1) return '<li class="wait"><div class="lh"><b dir="auto">' + esc(l.label) + '</b><span class="pill warn">' + esc(T('mcWait')) + '</span></div>' + two(F('outT', l.label, st.sups[o1.s].name), outFor(l).map(z => ({ z: z, k: Math.max(z.need ? E.needScore(z.need, o1.item) : 0, ...z.offers.map(q => E.matchScore(q.item.name, o1.item.name))) })).sort((a, b2) => b2.k - a.k).slice(0, 4).map(x => '<button type="button" data-twin="' + l.gi + '-' + x.z.gi + '"><small>' + esc(T('outAs')) + '</small><b><bdi>' + esc(x.z.label) + '</bdi></b></button>').join('') + unmetKs().slice(0, 4).map(k => '<button type="button" data-asneed="' + l.gi + '-' + k + '"><small>' + esc(T('outAs')) + '</small><b><bdi>' + esc(st.needs[k].name) + '</bdi></b></button>').join('') + '<button type="button" class="ghost" data-nn="' + l.gi + '">' + esc(T('outNo')) + '</button><button type="button" class="ghost" data-mine="' + l.gi + '">' + esc(T('outMine')) + '</button>') + '</li>';
    const qrow = l.offers.length && !tw && !g.ask ? '<div class="cv nq"><span>' + esc(T('needQty')) + '</span><input class="cell" inputmode="decimal" data-q="' + l.gi + '" value="' + (l.wantBy === 'ask' ? '' : esc(fmtF(Math.round(l.refQty * 1e4) / 1e4))) + '" aria-label="' + esc(T('needQty')) + '"><span dir="auto">' + esc(refDesc(l)) + '</span>' + (l.need && l.need.raw ? '<small class="sub">' + esc(F('needFrom', l.need.raw)) + '</small>' : '') + '</div>' : '';
    return '<li class="' + (ok ? 'ok' : 'wait') + '"><div class="lh"><b>' + esc(l.label) + '</b><span class="pill ' + (ok ? 'good' : 'warn') + '">' + esc(ok ? T('mcOk') : T('mcWait')) + '</span>' +
      (ok ? '<button type="button" class="sm ghost" data-unok="' + l.gi + '">' + esc(T(l.offers.length === 1 && !(l.alts || []).length ? 'mcLink' : 'mcUndo')) + '</button>' : '') + '</div>' + qrow + '<div class="ls">' + cells.join('') + '</div>' +
      (ok ? '' : vr ? '<div class="pick" role="group" aria-label="' + esc(vt) + '"><p><b>' + esc(vt) + '</b></p>' + (hd ? '' : '<button type="button" class="primary mcb" data-ok="' + l.gi + '">' + esc(T('pickSame')) + '</button><p class="sub">' + esc(T('pickElse')) + '</p>') + vr.map(v => { const os = v.map(i => l.offers[i]); return kindBtn('data-kind="' + l.gi + '" data-keep="' + os.map(o => o.s).join(',') + '"', os); }).join('') +
        (hd ? '<button type="button" class="ghost" data-ok="' + l.gi + '">' + esc(F('pickAny', vr.length)) + '</button>' : '') + '<small class="sub">' + esc(T('pickVat')) + '</small></div><button type="button" class="lnk" data-all="1" data-split="' + l.gi + '">' + esc(T('pickAll')) + '</button>'
        : g.ask ? two(T('askT'), askCards(l).map(z => kindBtn('data-twin="' + l.gi + '-' + z.gi + '"', z.offers, T('askSame'))).join('') + '<button type="button" class="ghost" data-ok="' + l.gi + '">' + esc(T('askYes')) + '</button><button type="button" class="ghost" data-park="' + l.gi + '">' + esc(T('askNo')) + '</button>')
        : tw && tw.cards ? two(F('cardsT', l.offers[0].item.name, st.sups[l.offers[0].s].name), tw.cards.map(z => kindBtn('data-twin="' + l.gi + '-' + z.gi + '"', z.offers)).join('') + '<button type="button" class="ghost" data-none="1" data-apart="' + l.gi + '-' + tw.cards.map(z => z.gi).join('.') + '">' + esc(T('cardsNo')) + '</button><button type="button" class="ghost" data-palt="' + l.gi + '-' + tw.line.gi + '">' + esc(T('cardsOut')) + '</button>')
        : tw && tw.other ? two(F('altT', tw.offer.item.name, st.sups[tw.offer.s].name), kindBtn('data-over="' + l.gi + '-' + tw.line.gi + '"', l.offers) + kindBtn('data-palt="' + l.gi + '-' + tw.line.gi + '"', tw.line.offers) + '<button type="button" class="ghost" data-twin="' + l.gi + '-' + tw.line.gi + '">' + esc(F('pickAny', 2)) + '</button><button type="button" class="ghost" data-apart="' + l.gi + '-' + tw.line.gi + '">' + esc(T('twinNo')) + '</button>')
        : tw ? two(F('twinT', tw.offer.item.name, st.sups[tw.offer.s].name), '<button type="button" class="primary mcb" data-twin="' + l.gi + '-' + tw.line.gi + '">' + esc(T('twinYes')) + '</button>' + (tw.even ? '<p class="sub">' + esc(T('twinElse')) + '</p>' + kindBtn('data-over="' + l.gi + '-' + tw.line.gi + '"', l.offers) + kindBtn('data-palt="' + l.gi + '-' + tw.line.gi + '"', tw.line.offers) : '') + '<button type="button" class="ghost" data-apart="' + l.gi + '-' + tw.line.gi + '">' + esc(T('twinNo')) + '</button>')
        : '<button type="button" class="primary mcb" data-ok="' + l.gi + '">' + esc(T(l.offers.length === 1 ? 'mcAlone' : 'mcConfirm')) + '</button>' + (l.offers.length > 1 ? '<button type="button" class="lnk" data-split="' + l.gi + '">' + esc(T('mcSplit')) + '</button>' : '')) + '</li>';
  }).join('');
}
$('#links').addEventListener('change', e => {
  const qi = e.target.closest('[data-q]'); if (qi) { const g = st.groups[+qi.dataset.q], v = DK.num(qi.value); if (v > 0) g.q = v; else delete g.q; setTimeout(() => { draw(); saveDraft(); }, 0); return; }
  const sl = e.target.closest('select[data-gi]'); if (!sl) return;
  st.groups = keepOk(st.groups, E.relink(st.groups, +sl.dataset.gi, +sl.dataset.s, sl.value === '' ? null : +sl.value)); st.edited = true; draw();
  const again = DK.$('select[data-s="' + sl.dataset.s + '"][data-gi="' + sl.dataset.gi + '"]'); if (again) again.focus();
});
$('#links').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.split !== undefined) { st.groups = keepOk(st.groups, E.split(st.groups, +b.dataset.split, b.dataset.all === '1')); st.edited = true; return draw(); }
  if (b.dataset.kind !== undefined) { // one kind is what the buyer wants; the rest stay as alternatives
    const gi = +b.dataset.kind; st.groups = keepOk(st.groups, E.prefer(st.groups, gi, b.dataset.keep.split(',').map(Number))); st.edited = true; compute(); confirmCard(gi, true); st.mOpen = null; draw(); const nx = DK.$('#links li.wait button'); if (nx) nx.focus({ preventScroll: true }); return; }
  if (b.dataset.ok !== undefined) { if (confirmCard(+b.dataset.ok)) { st.mOpen = null; draw(); const nx = DK.$('#links li.wait [data-ok]'); if (nx) nx.focus({ preventScroll: true }); } return; }
  if (b.dataset.over !== undefined) { const [a, z] = b.dataset.over.split('-').map(Number); E.takeOver(st.groups, a, z); st.edited = true; st.mOpen = null; return draw(); }
  if (b.dataset.palt !== undefined) { const [a, z] = b.dataset.palt.split('-').map(Number), k = Object.keys(st.groups[z].members)[0]; st.groups[a].ask = { s: +k, i: st.groups[z].members[k] }; E.park(st.groups, a); st.edited = true; st.mOpen = null; return draw(); }
  if (b.dataset.park !== undefined) { E.park(st.groups, +b.dataset.park); st.edited = true; st.mOpen = null; return draw(); }
  if (b.dataset.twin !== undefined) { // the lone item joins the card it belongs to; a card already confirmed stays so when nothing needs converting
    const [a, z] = b.dataset.twin.split('-').map(Number), s = +Object.keys(st.groups[a].members)[0], it = st.groups[a].members[s], was = st.groups[z].ok ? st.groups[z].fac || {} : null;
    st.groups = keepOk(st.groups, E.relink(st.groups, z, s, it)); st.edited = true; compute();
    const gi = st.groups.findIndex(g => g.members[s] === it), l = resAll.lines[gi]; if (gi >= 0 && l.offers.every(o => !needsConv(o) || was && o.s !== s && was[o.s] > 0 && Math.abs(facOf(l, o) / was[o.s] - 1) < 1e-6) && (was || !E.kinds(l.offers))) confirmCard(gi, true); st.mOpen = null; return draw(); }
  if (b.dataset.apart !== undefined) { const [a, zs] = b.dataset.apart.split('-'), g = st.groups[+a], z = zs.split('.').map(Number); g.no = (g.no || []).concat(z.map(i => { const m = st.groups[i].members, k = Object.keys(m)[0]; return { s: +k, i: m[k] }; })); if (b.dataset.none) g.seen = true; st.mOpen = null; return draw(); }
  if (b.dataset.asneed !== undefined) { const [a, k] = b.dataset.asneed.split('-').map(Number), g = st.groups[a]; g.nk = k; g.as = st.needs[k].name; g.out = false; g.ok = g.auto = false; st.mOpen = null; draw(); return saveDraft(); }
  if (b.dataset.nn !== undefined) { const g = st.groups[+b.dataset.nn]; g.nn = true; st.mOpen = null; draw(); return saveDraft(); }
  if (b.dataset.mine !== undefined) { const g = st.groups[+b.dataset.mine]; g.mine = true; g.nn = false; g.ok = g.auto = false; st.mOpen = null; draw(); return saveDraft(); }
  if (b.dataset.unok !== undefined) { const g = st.groups[+b.dataset.unok]; g.ok = false; g.open = true; g.fac = null; E.unprefer(g); st.mOpen = null; return draw(); }
  if (b.dataset.mopen !== undefined) { st.mOpen = st.mOpen === +b.dataset.mopen ? null : +b.dataset.mopen; return drawLinks(); }
});
['click', 'change'].forEach(ev => $('#links').addEventListener(ev, () => setTimeout(saveDraft, 0))); // what was confirmed is still confirmed after the page is opened again
$('#okAll').addEventListener('click', () => { resAll.lines.forEach(l => { if (clearCard(l.gi)) confirmCard(l.gi, true); }); st.mOpen = null; draw(); saveDraft(); });
$('#relinkAll').addEventListener('click', () => { st.groups = null; realign(); draw(); });
function drawNeg() {
  const r = res;
  if (st.negSup === null || st.negSup >= st.sups.length) st.negSup = r.single ? r.single.s : 0;
  $('#negSeg').innerHTML = st.sups.map((s, i) => '<button type="button" data-neg="' + i + '" aria-pressed="' + (i === st.negSup) + '">' + dot(i) + esc(s.name) + '</button>').join('');
  const list = E.negotiation(r, st.negSup);
  $('#negList').innerHTML = list.length ? list.slice(0, 8).map(n => '<li><b>' + esc(n.label) + '</b><span class="v">' + esc(money(n.gap)) + '</span><small>' + esc(F('negRow', money(n.now) + ' ' + T('per') + ' ' + (n.unit || T('perUnit')), money(n.target), st.sups[n.by].name)) + '</small></li>').join('') : '<li><b>' + esc(T('negNone')) + '</b></li>';
  $('#negMsg').textContent = E.negotiationText(r, st.negSup, L());
}
$('#negSeg').addEventListener('click', e => { const b = e.target.closest('[data-neg]'); if (b) { st.negSup = +b.dataset.neg; drawNeg(); } });
$('#copyMsg').addEventListener('click', () => DK.copy($('#negMsg').textContent));
['#matrix', '#kpis', '#plans'].forEach(q => $(q).addEventListener('click', e => { const b = e.target.closest('[data-gotab]'); if (b) { st.tab = b.dataset.gotab; drawTabs(); $('#rtabs').scrollIntoView({ block: 'nearest' }); } }));
$('#rtabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) { st.tab = b.dataset.tab; drawTabs(); } });
$('#rtabs').addEventListener('keydown', e => {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  const ks = ['compare', 'links', 'neg'], i = ks.indexOf(st.tab), dir = (e.key === 'ArrowLeft') === DK.rtl() ? 1 : -1;
  st.tab = ks[(i + dir + 3) % 3]; drawTabs(); DK.$('#rtabs [data-tab="' + st.tab + '"]').focus();
});
$('#onlyFlags').addEventListener('change', () => { st.onlyFlags = $('#onlyFlags').checked; drawMatrix(); });

function whoList(plan) {
  const by = {}; plan.pick.forEach(k => { if (k.s === null) return; (by[k.s] = by[k.s] || { k: 0, v: 0 }); by[k.s].k++; by[k.s].v += k.cost; });
  return '<details><summary>' + esc(T('planWho')) + '</summary><ul>' + Object.keys(by).map(Number).sort((a, b) => by[b].v - by[a].v).map(s => '<li>' + esc(F('whoLine', st.sups[s].name, by[s].k, money(by[s].v))) + '</li>').join('') + '</ul></details>';
}
function drawDecision() {
  const r = res, s = r.single, p = r.practical, sp = r.split, base = s && s.complete ? s : null;
  const useSplit = E.worthSplit(r);
  const rec = useSplit ? 'p' : base ? 's' : 'p';
  const tile = (key, title, amt, who, sv, extra) => '<div class="plan' + (rec === key ? ' rec' : '') + '">' + (rec === key ? '<span class="tag">' + esc(T('recommended')) + '</span>' : '') + '<h3>' + esc(title) + '</h3><div class="amt">' + amt + '</div><div class="who">' + who + '</div>' + sv + (extra || '') + '</div>';
  let h = '';
  const terms = x => [x.deliveryDays !== null ? F('mDel', DK.fmt(x.deliveryDays)) : '', x.paymentDays !== null ? F('mPay', x.paymentDays, x.upfront ? discText({ pct: x.upfront }) : '') : '', x.warrantyMonths ? F('mWar', DK.fmt(x.warrantyMonths)) : '', x.validDays ? F('mVal', DK.fmt(x.validDays)) : ''].filter(Boolean).join(' · ');
  h += base ? tile('s', T('planSingle'), esc(money(base.totalInc)), dot(base.s) + ' ' + esc(base.name) + ' · ' + esc(T('planInc')), '<div class="sv no">' + esc(F('planSups', 1)) + '</div><div class="sub">' + esc(terms(base)) + '</div>' + (xNote(base, true) ? '<div class="sub">' + xNote(base, true).slice(3) + '</div>' : ''), '')
    : tile('s', T('planSingle'), '—', esc(T('planNA')), '', '');
  const lostNote = q => q.lostDisc && q.lostDisc.length && q.used.length > 1 ? '<div class="sub">' + esc(F('planLost', st.sups[q.lostDisc[0]].name)) + '</div>' : '', planNote = q => { const t = E.extrasNote({ covered: 1, discEx: q.discEx * (1 + E.VAT), shipEx: q.shipEx * (1 + E.VAT) }, L(), true); return (t ? '<div class="sub">' + esc(t) + '</div>' : '') + lostNote(q); };
  if (p) {
    const same = p.used.length === 1;
    h += tile('p', T('planPractical'), esc(money(p.totalInc)), p.used.map(x => dot(x) + ' ' + esc(st.sups[x].name)).join(' + ') + ' · ' + esc(T('planInc')),
      same ? '<div class="sv no">' + esc(T('planSame')) + '</div>' : (base ? (p.saving > 0 ? '<div class="sv">' + esc(F('planSave', money(p.savingInc), pct(p.savingPct))) + '</div>' + (p.overheadTotal > 0 ? '<div class="sub">' + esc(F('planOh', money(p.overheadTotal))) + '</div>' : '') : '<div class="sv no">' + esc(T('planNoSave')) + '</div>') : '<div class="sv no">' + esc(F('planSups', p.used.length)) + '</div>') + (same ? '' : planNote(p)), whoList(p));
  }
  if (sp) h += tile('x', T('planSplit'), esc(money(sp.totalInc)), esc(F('planSups', sp.used.length)) + ' · ' + esc(T('planInc')), base ? (sp.savingInc > 0.5 ? '<div class="sv">' + esc(F('planSave', money(sp.savingInc), pct(sp.savingPct))) + '</div>' : '<div class="sv no">' + esc(sp.used.length === 1 ? T('planSame') : T('planNoSave')) + '</div>') + '<div class="sub">' + esc(F('planVs', base.name)) + ' · ' + esc(T('planBeforeOh')) + '</div>' + (sp.used.length > 1 ? planNote(sp) : '') : '<div class="sub">' + esc(T('planBeforeOh')) + '</div>' + (sp.used.length > 1 ? planNote(sp) : ''), whoList(sp));
  $('#plans').innerHTML = h;
  // suppliers table
  $('#supTable').innerHTML = '<thead><tr><th>' + esc(T('thSup')) + '</th><th class="n">' + esc(T('thLines')) + '</th><th class="n">' + esc(T('thEx')) + '</th><th class="n">' + esc(T('thInc')) + '</th><th>' + esc(T('thBasis')) + '</th><th class="n">' + esc(T('thScore')) + '</th></tr></thead><tbody>' +
    r.sup.map(x => '<tr' + (s && x.s === s.s ? ' class="hl"' : '') + '><td class="sn">' + dot(x.s) + ' ' + esc(x.name) + '</td><td class="n" data-l="' + esc(T('thLines')) + '">' + x.covered + '/' + x.lines + '</td><td class="n" data-l="' + esc(T('thEx')) + '">' + esc(money(x.totalEx)) + (xNote(x) ? '<small class="xn">' + xNote(x).slice(3) + '</small>' : '') + '</td><td class="n" data-l="' + esc(T('thInc')) + '">' + esc(money(x.totalInc)) + '</td>' +
      '<td><label class="vt"><input type="checkbox" data-vat="' + x.s + '"' + (x.vatIncluded ? ' checked' : '') + '><span>' + esc(T('basisInc')) + '</span></label></td><td class="n" data-l="' + esc(T('thScore')) + '"><b>' + x.score + '</b></td></tr>').join('') + '</tbody>';
  // weights
  if (!$('#weights').children.length || $('#weights').dataset.lang !== DK.lang) {
    $('#weights').dataset.lang = DK.lang;
    $('#weights').innerHTML = [['price', 'wPrice'], ['delivery', 'wDelivery'], ['payment', 'wPayment'], ['warranty', 'wWarranty']].map(([k, t]) =>
      '<div class="wrow"><label for="w-' + k + '">' + esc(T(t)) + '</label><input type="range" id="w-' + k + '" min="0" max="100" step="5" value="' + st.weights[k] + '" data-w="' + k + '"><output for="w-' + k + '" id="o-' + k + '">' + st.weights[k] + '</output></div>').join('');
  }
  if (document.activeElement !== $('#overhead')) $('#overhead').value = st.overhead;
  DK.barList($('#scores'), r.ranked.map(x => ({ label: x.name, value: x.score, tone: x === r.ranked[0] ? 'on' : '' })), v => String(v));
}
$('#supTable').addEventListener('change', e => { const c = e.target.closest('[data-vat]'); if (c) setVat(+c.dataset.vat, c.checked); });
$('#weights').addEventListener('input', e => { const w = e.target.closest('[data-w]'); if (!w) return; st.weights[w.dataset.w] = +w.value; $('#o-' + w.dataset.w).textContent = w.value; compute(); drawReading(); drawKpis(); drawDecision(); saveDraft(); });
$('#overhead').addEventListener('input', () => { st.overhead = Math.max(0, DK.num($('#overhead').value)); compute(); drawReading(); drawKpis(); drawDecision(); saveDraft(); });

/* ---------- full version ---------- */
const FLAG = { cheap: 'pCheap', high: 'pHigh', unit: 'pUnclear', conf: 'pConf' };
function exportRows() {
  const r = res, rows = [[T('colItem'), T('qty'), ''].concat(st.sups.map(s => s.name + ' · ' + T('colUnitP')), st.sups.map(s => s.name + ' · ' + T('colCost')), [T('colCheapest'), T('colStatus')])];
  r.lines.filter(l => !l.pending).forEach(l => rows.push([l.label, DK.r2(l.refQty), l.refUnit].concat(l.bySup.map(o => o ? DK.r2(o.perRef) : ''), l.bySup.map(o => o ? DK.r2(o.cost) : ''),
    [l.cheapest !== null ? st.sups[l.cheapest].name : '', l.offers.filter(o => o.flags.length).map(o => st.sups[o.s].name + ': ' + o.flags.map(f => T(FLAG[f] || f)).join(' / ')).concat((l.alts || []).map(a => st.sups[a.s].name + ': ' + F('altCell', a.item.name, money(a.priceEx, 2)))).join(' · ')])));
  return rows;
}
$('#export').addEventListener('click', () => {
  if (!DK.gate('gExport')) return;
  const r = res;
  DK.exportXlsx('smart-compare.xlsx', [
    { name: T('sheetCmp'), rows: exportRows() },
    { name: T('sheetSup'), rows: [[T('thSup'), T('thLines'), T('thGoods'), T('thDisc'), T('thShip'), T('thEx'), T('thInc'), T('thScore')]].concat(r.sup.map(x => [x.name, x.covered + '/' + x.lines, DK.r2(x.goodsEx), DK.r2(x.discEx), x.shipKnown ? DK.r2(x.shipEx) : '', DK.r2(x.totalEx), DK.r2(x.totalInc), x.score])) },
    { name: T('sheetNeg'), rows: [[T('thSup'), T('colItem'), T('colUnitP'), T('colCheapest'), T('colCost')]].concat([].concat.apply([], st.sups.map((s, i) => E.negotiation(r, i).map(n => [s.name, n.label, DK.r2(n.now), DK.r2(n.target), DK.r2(n.gap)])))) },
    { name: T('sheetMemo'), rows: E.memo(r, L()).map(x => [x]) }]);
});
$('#memoBtn').addEventListener('click', () => {
  if (!DK.gate('gMemo')) return;
  const lines = E.memo(res, L());
  $('#memo').innerHTML = '<h2>' + esc(T('memoTitle')) + '</h2><p>' + esc(T('memoDate')) + ': ' + new Date().toLocaleDateString(DK.lang === 'en' ? 'en-GB' : DK.lang === 'ur' ? 'ur-PK-u-nu-latn' : 'ar-SA-u-nu-latn') + '</p>' + lines.map(x => '<p>' + esc(x) + '</p>').join('');
  window.print();
});
$('#saveV').addEventListener('click', () => {
  if (!DK.gate('gSave')) return;
  const all = DK.load('versions', []); all.push({ at: Date.now(), sups: st.sups.map(s => ({ name: s.name, text: s.text, meta: s.meta })), overhead: st.overhead, weights: st.weights }); DK.save('versions', all.slice(-30)); DK.toast(T('savedV'));
});
$('#copySum').addEventListener('click', () => { const i = E.insights(res, L()); DK.copy([i.summary].concat(i.insights.map(x => '• ' + x.title + ': ' + (x.body || '') + (x.action ? ' ' + x.action : ''))).join('\n')); });

/* ---------- start ---------- */
document.addEventListener('dk:lang', () => {
  if (!st.own) loadSample(st.preset); else { syncEditor(); draw(); }
});
const draft = DK.load('draft', null);
if (draft && draft.sups && draft.sups.length >= 2) {
  st.periods = Object.assign({}, draft.periods || {}); st.needs = E.parseNeeds(draft.needText || ''); // the quotes are read with the list in view
  st.own = true; st.overhead = draft.overhead || 0; st.weights = Object.assign(st.weights, draft.weights || {});
  st.sups = draft.sups.slice(0, DK.entitled() ? 99 : TRIAL_MAX).map(s => { const o = { name: s.name, text: s.text, mode: s.mode || 'text', meta: Object.assign({ vatIncluded: false }, s.meta), touched: s.touched || {}, items: [], read: {}, skipped: [], pick: s.pick || {}, drop: s.drop || {}, fix: s.fix || {}, xa: s.xa || {}, autoName: !!s.autoName }; if (s.qtyFirst !== undefined) o.qtyFirst = s.qtyFirst; if (s.numStyle === 'dot' || s.numStyle === 'comma') o.numStyle = s.numStyle; ['each', 'corr', 'okMis'].forEach(k => { if (s[k]) o[k] = s[k]; }); if (s.fx) o.fx = s.fx; parseSup(o); return o; });
  DK.$$('[data-sample]').forEach(el => el.hidden = true);
  setNeeds(draft.needText || ''); st.groups = (draft.okSigs || []).map(x => ({ ok: x[3] === undefined || !!x[3], _sig: x[0], fac: x[1], _alt: x[2] || null, q: x[4] || undefined, mine: !!x[5], nn: !!x[6], as: x[7] || undefined })); realign(); syncEditor(); draw(); DK.toast(T('restored'));
} else loadSample('build');
}
