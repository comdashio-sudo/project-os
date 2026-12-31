// owner, 2026-12-23: a closed page (<html data-own="closed">) runs only with its lock (../kit/own-lock.js); without it the tool stays shut, not open
if (document.documentElement.getAttribute('data-own') === 'closed' && typeof DashioOwnLock !== 'function') throw new Error('DASHIO own-data lock missing');
{
  const EN = {
    back: 'Back to the store', backShort: 'Store',
    h1: 'You sell a lot… but how much do you <em>actually keep</em>?',
    lead: 'Enter your price and costs. Profit Lens works out your net profit per order and per month, shows where your money leaks, and ranks steps you can take, each with what it earns you.',
    many: 'More than one product? Paste your table and get them all',
    inTitle: 'Product details', gSale: 'Sale', price: 'Selling price to customer', product: 'What the product costs you', orders: 'Orders per month', ord: 'orders', sar: 'SAR',
    vatReg: 'My business is VAT-registered (15%)', gFees: 'Fees and commissions', commission: 'Platform commission', payment: 'Payment gateway fee', platform: 'Sales platform and payment method', payFixed: 'Fixed fee per transaction', sarEx: 'SAR before VAT',
    gOrder: 'Costs per order', shipping: 'Shipping you pay', packaging: 'Packaging', ads: 'Ads per order', gRet: 'Returns', returns: 'Return rate', retLoss: 'Extra loss per return',
    feeNote: 'Platform rates are before VAT, are charged on the price the customer pays, and 15% is added on top. noon and Amazon charge at least SAR 1 per item. Enter other amounts including VAT where it applies. The current prices and costs are an example.',
    outTitle: 'Your net profit per order', monthL: 'Your profit per month:', gLabel: 'margin', whereTitle: 'Where the selling price goes',
    diagTitle: 'Profit Lens diagnosis', now: 'Your profit per month now', after: 'After the first three steps', diff: 'Difference per year',
    kBreak: 'Lowest price without a loss', kTarget: 'Price for a margin of', kAds: 'Most you can pay for ads per order',
    copy: 'Copy the diagnosis', reset: 'Back to the example', forget: 'Forget my numbers',
    ownOff: 'Entering your own numbers is paused for now. The example still shows in full.',
    presetsT: 'All 21 platform presets, their sources and the date each was checked',
    h1t: 'VAT', h1d: 'If you are VAT-registered we take 15% out of the price and reclaim the VAT on your costs. If not, VAT stays part of your costs. We warn you when your sales pass the mandatory registration threshold (SAR 375,000 a year).',
    h2t: 'Returns', h2d: 'A returned product goes back to stock, but you lose shipping, packaging, ads, the fixed payment fee and any extra loss you enter. We assume the platform and the payment gateway refund their fees on a return; if yours keep them, add them to the extra loss per return.',
    h4t: 'Same numbers, same answer', h4d: 'The maths is fixed, written rules, not a guess: the same numbers give the same result every time, and each number shows under its box as we read it.',
    h3t: 'Your privacy', h3d: 'All the maths runs in your browser. No number is sent anywhere. Your last numbers are kept on this device only, and you can delete them.',
    foot: 'The figures shown are examples to explain the maths, not tax or accounting advice.', stickL: 'You keep per order'
  };
  // Urdu, for an Urdu-speaking seller in Saudi Arabia (English words Urdu sellers use, such as VAT, stay in Latin letters)
  const UR = {
    back: 'اسٹور پر واپس', backShort: 'اسٹور',
    h1: 'آپ بہت بیچتے ہیں… مگر آپ کے پاس <em>اصل میں کتنا بچتا</em> ہے؟',
    lead: 'اپنی قیمت اور لاگت لکھیں۔ Profit Lens فی آرڈر اور ماہانہ آپ کا خالص منافع نکالتا ہے، دکھاتا ہے کہ پیسہ کہاں ضائع ہو رہا ہے، اور وہ قدم ترتیب سے بتاتا ہے جو آپ اٹھا سکتے ہیں، ہر قدم کے فائدے کے ساتھ۔',
    many: 'ایک سے زیادہ پروڈکٹس ہیں؟ فہرست پیسٹ کریں، سب کا حساب ہو جائے گا',
    inTitle: 'پروڈکٹ کی تفصیل', gSale: 'فروخت', price: 'گاہک کے لیے فروخت کی قیمت', product: 'پروڈکٹ آپ کو کتنے میں پڑتی ہے', orders: 'ماہانہ آرڈرز', ord: 'آرڈر', sar: 'SAR',
    vatReg: 'میرا کاروبار VAT میں رجسٹرڈ ہے (15%)', gFees: 'فیس اور کمیشن', commission: 'پلیٹ فارم کمیشن', payment: 'پیمنٹ گیٹ وے فیس', platform: 'سیلز پلیٹ فارم اور ادائیگی کا طریقہ', payFixed: 'فی ٹرانزیکشن مقررہ فیس', sarEx: 'SAR (VAT سے پہلے)',
    gOrder: 'فی آرڈر لاگت', shipping: 'شپنگ جو آپ ادا کرتے ہیں', packaging: 'پیکنگ', ads: 'فی آرڈر اشتہار', gRet: 'واپسیاں', returns: 'واپسی کی شرح', retLoss: 'ہر واپسی پر اضافی نقصان',
    feeNote: 'پلیٹ فارم کی شرحیں VAT سے پہلے کی ہیں، گاہک کی ادا کردہ قیمت پر لگتی ہیں، اور ان پر 15% شامل ہوتا ہے۔ noon اور Amazon فی آئٹم کم از کم SAR 1 لیتے ہیں۔ باقی رقمیں جہاں لاگو ہو VAT سمیت لکھیں۔ موجودہ قیمتیں اور لاگت ایک مثال ہیں۔',
    outTitle: 'فی آرڈر آپ کا خالص منافع', monthL: 'آپ کا ماہانہ منافع:', gLabel: 'مارجن', whereTitle: 'فروخت کی قیمت کہاں جاتی ہے',
    diagTitle: 'Profit Lens کا تجزیہ', now: 'ابھی آپ کا ماہانہ منافع', after: 'پہلے تین قدموں کے بعد', diff: 'سالانہ فرق',
    kBreak: 'نقصان کے بغیر کم از کم قیمت', kTarget: 'اس مارجن پر قیمت:', kAds: 'فی آرڈر اشتہار پر زیادہ سے زیادہ خرچ',
    copy: 'تجزیہ کاپی کریں', reset: 'مثال پر واپس جائیں', forget: 'میرے اعداد مٹا دیں',
    ownOff: 'اپنے اعداد لکھنا فی الحال روک دیا گیا ہے۔ مثال پوری دکھائی دیتی ہے۔',
    presetsT: 'پلیٹ فارمز کی 21 شرحیں، ان کے ماخذ اور ہر ایک کی جانچ کی تاریخ',
    h1t: 'VAT', h1d: 'اگر آپ VAT میں رجسٹرڈ ہیں تو ہم قیمت میں سے 15% نکالتے ہیں اور آپ کی لاگت پر لگا VAT واپس لیتے ہیں۔ اگر نہیں، تو VAT آپ کی لاگت کا حصہ رہتا ہے۔ اگر آپ کی فروخت لازمی رجسٹریشن کی حد (سالانہ SAR 375,000) سے بڑھ جائے تو ہم آپ کو بتاتے ہیں۔',
    h2t: 'واپسیاں', h2d: 'واپس آئی پروڈکٹ اسٹاک میں لوٹ جاتی ہے، مگر شپنگ، پیکنگ، اشتہار، ادائیگی کی مقررہ فیس اور آپ کا لکھا ہوا اضافی نقصان ضائع ہو جاتا ہے۔ ہم فرض کرتے ہیں کہ واپسی پر پلیٹ فارم اور پیمنٹ گیٹ وے اپنی فیس واپس کر دیتے ہیں؛ اگر آپ کے ساتھ ایسا نہیں ہوتا تو اسے ہر واپسی پر اضافی نقصان میں شامل کریں۔',
    h4t: 'وہی اعداد، وہی جواب', h4d: 'حساب لکھے ہوئے مقررہ اصولوں سے ہوتا ہے، اندازے سے نہیں: وہی اعداد ہر بار وہی نتیجہ دیتے ہیں، اور ہر عدد اپنے خانے کے نیچے ویسا ہی دکھایا جاتا ہے جیسا ہم نے پڑھا۔',
    h3t: 'آپ کی پرائیویسی', h3d: 'سارا حساب آپ کے براؤزر میں ہوتا ہے۔ کوئی عدد کہیں نہیں بھیجا جاتا۔ آپ کے آخری اعداد صرف اسی ڈیوائس پر رکھے جاتے ہیں، اور آپ انہیں مٹا سکتے ہیں۔',
    foot: 'دکھائے گئے اعداد حساب سمجھانے کی مثالیں ہیں، ٹیکس یا اکاؤنٹنگ کا مشورہ نہیں۔', stickL: 'فی آرڈر آپ کو بچتا ہے'
  };
  const TITLE = { ar: 'Profit Lens · حاسبة الربح الحقيقي', en: 'Profit Lens · true profit calculator', ur: 'Profit Lens · اصل منافع کا کیلکولیٹر' };
  // Words the script writes. Every function gets numbers already formatted.
  // coordinator, 2026-12-25: a typed cost of 62 shows as 59.52 when 4% come back; this line under «where the price goes» says why
  const AVG = { ar: (p) => 'متوسط الطلب الواحد بعد احتساب المرتجعات (' + p + ')', en: (p) => 'The average order, after returns (' + p + ')', ur: (p) => 'واپسیوں کے بعد ایک آرڈر کا اوسط (' + p + ')' };
  const S = {
    ar: {
      vat: 'الضريبة', product: 'تكلفة المنتج', shipping: 'الشحن', packaging: 'التغليف', commission: 'عمولة المنصة', payment: 'بوابة الدفع', payFixed: 'رسوم الدفع الثابتة', ads: 'الإعلان', returns: 'المرتجعات', profit: 'ربحك', exVat: ' قبل الضريبة', incVat: ' مع ضريبتها', rnd: (h) => h === 1 ? 'فرق هللة من التقريب: كل بند مقرّب إلى الهللة.' : h === 2 ? 'فرق هللتين من التقريب: كل بند مقرّب إلى الهللة.' : 'فرق ' + h + ' هللات من التقريب: كل بند مقرّب إلى الهللة.',
      sar: (x, sg) => (sg ? '\u2066' + sg + x + '\u2069' : x) + '\u00A0ر.س', of: (m) => 'ر.س · ' + m + ' من سعر البيع',
      bad: { nan: 'اكتب رقماً فقط، مثل 189', neg: 'لا يمكن أن يكون سالباً', pct: 'يجب أن تكون بين 0 و100%', ret: 'يجب أن تكون بين 0 و100%', tgt: 'يجب أن يكون أقل من 100%', pctMoney: 'هذه الخانة مبلغ بالريال وليست نسبة' },
      tgtName: 'الهامش المستهدف',
      fix: 'راجع الخانات المعلّمة بالأحمر، ولن نعرض أرقاماً حتى تُصحَّح:',
      und: 'فهمتها: ', undPick: ' (حسب اختيارك)', change: 'غيّر',
      ask: (raw, a, b) => '«' + raw + '» تُقرأ بطريقتين: ' + a + ' أو ' + b + '. أيهما تقصد؟',
      askWait: 'لن تظهر أي نتيجة قبل أن تختار، حتى لا نحسب برقم خاطئ.',
      waitPick: 'اختر قراءة الرقم تحت الخانة المعلّمة بالأصفر، ثم تظهر النتائج.',
      check: (o) => 'الأرقام محسوبة على: سعر البيع ' + o.P + ' (ما يدفعه العميل' + (o.reg ? '، شامل الضريبة' : '') + ')، تكلفة المنتج ' + o.c + '، ' + o.n + ' طلب في الشهر، ' + o.plat + ': عمولة ' + o.x + (o.min ? '، بحد أدنى ' + o.min + ' للقطعة' : '') + '، رسوم دفع ' + o.y + ' + ' + o.f + ' قبل الضريبة، شحن ' + o.s + '، تغليف ' + o.k + '، إعلان ' + o.a + ' للطلب، مرتجع ' + o.r + ' بخسارة إضافية ' + o.l + ' لكل مرتجع، ' + (o.reg ? 'مسجّل في الضريبة' : 'غير مسجّل في الضريبة') + '. هل هذا صحيح؟ إن لم يكن فصحّح الخانة.',
      checkWait: 'لم نحسب بعد: ', checkWho: (names) => 'ننتظر اختيارك في: ' + names + '.',
      own: 'متجري الخاص',
      last: (x) => 'آخر مرة: ' + x + ' للطلب (محفوظ على هذا الجهاز فقط).',
      badge: { err: 'راجع الأرقام المدخلة', ask: 'بانتظار اختيارك', none: 'بانتظار سعر البيع', bad: 'تخسر مع كل طلب', even: 'لا ربح ولا خسارة', warn: 'ربح ضعيف', fair: 'ربح مقبول', ok: 'ربح صحي' },
      say: {
        loss: (lk, sh, be) => 'كل طلب يخسّرك مالاً. أكبر تسرّب هو ' + lk + ' ويأخذ ' + sh + ' من سعر البيع. أقل سعر بلا خسارة هو ' + be + '. هذه خطوات تستطيع تنفيذها، مرتبة من الأكثر ربحاً:',
        even: (lk, sh) => 'الطلب يغطي تكاليفه بالضبط: لا ربح ولا خسارة. أكبر تكلفة تتحكم بها هي ' + lk + ' بنسبة ' + sh + ' من السعر. هذه خطوات ترفع ربحك، مرتبة من الأكثر ربحاً:',
        thin: (lk, sh) => 'ربحك يتآكل قبل أن يصل إليك. ' + lk + ' وحده يأخذ ' + sh + ' من سعر البيع. هذه خطوات تستطيع تنفيذها، مرتبة من الأكثر ربحاً:',
        ok: (lk, sh) => 'وضعك جيد، وأكبر تكلفة تتحكم بها هي ' + lk + ' بنسبة ' + sh + ' من السعر. هذه خطوات ترفع ربحك أكثر، مرتبة من الأكثر ربحاً:',
        none: 'لا توجد خطوة صغيرة ترفع ربحك هنا. راجع الأرقام المدخلة.',
        clean: 'تكاليفك المتغيرة شبه معدومة، فربحك يعتمد على السعر وتكلفة المنتج. هذه الخطوات المتاحة:',
        empty: 'اكتب سعر البيع لتبدأ.'
      },
      step: 'الخطوة',
      lever: {
        supplier: ['اطلب من المورّد خصم 5%', 'اطلبه مقابل طلبية أكبر أو دفع أسرع، أو اطلب عرض سعر من مورّد ثانٍ.'],
        price: ['ارفع السعر 5%', ''],
        ads: ['أوقف أضعف إعلاناتك (−20% للطلب)', 'افترضنا أن الطلبات تبقى كما هي؛ راقبها أسبوعاً بعد التغيير.'],
        courier: ['اطلب عرض شحن من شركة ثانية (−10%)', 'أو اطلب من شركتك الحالية سعراً أقل مقابل عدد شحنات شهري ثابت.'],
        returns: ['قلّل المرتجعات بالربع', 'دليل مقاسات وصور حقيقية ووصف دقيق تمنع أغلب أسباب الإرجاع.'],
        packaging: ['اشترِ التغليف بالجملة (−10%)', 'اطلب من مورّد التغليف سعر كمية لثلاثة أشهر.']
      },
      floor: (n, d) => 'رفع السعر قد يقلّل الطلبات. يبقى أربح من الآن ما دامت طلباتك ' + n + ' في الشهر أو أكثر (انخفاض حتى ' + d + ').',
      always: 'أنت تخسر في كل طلب الآن، فالسعر الأعلى يقلّل خسارتك حتى لو قلّت الطلبات.',
      alwaysEven: 'الطلب الآن لا يربح ولا يخسر، فالسعر الأعلى يرفع ربحك حتى لو قلّت الطلبات.',
      tierMove: (to, r) => ' عند ' + to + ' تنتقل العمولة إلى ' + r + '، وهذا محسوب في المكسب.',
      arrow: ' ← ',
      gainM: (x) => 'في الطلب · ' + x + ' في الشهر',
      adsWhy: (cur, ok) => ok ? 'تدفع الآن ' + cur + '، فما زال عندك هامش.' : 'تدفع الآن ' + cur + '، وهذا أكثر من الحد.',
      none: 'لا يوجد سعر يغطي الرسوم الحالية', copied: 'نُسخ التشخيص.', copyFail: 'تعذر النسخ، حدّد النص وانسخه يدوياً.',
      w: {
        vatMust: (o) => 'مبيعاتك من هذا المنتج ' + o.y + ' في السنة (السعر × الطلبات × 12)، أي فوق ' + o.t + '، فالتسجيل في ضريبة القيمة المضافة يصبح إلزامياً. بعد التسجيل وبنفس السعر يصبح ربحك ' + o.p + ' للطلب (' + o.m + ' في الشهر)، لأن 15% من السعر تذهب للضريبة. ' + (o.keep ? 'لتحافظ على ربحك الحالي تحتاج سعراً ' : 'لتتوقف عن الخسارة بعد التسجيل تحتاج سعراً ') + o.k + '. الحد يُحسب على كل مبيعاتك، فأضف بقية منتجاتك.',
        vatMay: (o) => 'مبيعاتك من هذا المنتج ' + o.y + ' في السنة: فوق ' + o.v + ' يحق لك التسجيل في الضريبة اختيارياً، ويصبح إلزامياً فوق ' + o.t + ' (على كل مبيعاتك معاً).',
        noPrice: 'النسب المئوية للرسوم والمرتجع تأخذ السعر كله أو أكثر، فلا يوجد سعر يغطي تكاليفك. راجع العمولة ورسوم الدفع ونسبة المرتجع.',
        belowBE: (o) => 'سعرك أقل من أقل سعر بلا خسارة (' + o.be + ') بفارق ' + o.g + '.',
        band: (o) => o.to ? 'انتبه: فوق ' + o.from + ' تنتقل العمولة إلى الشريحة الأعلى، فالأسعار من فوق ' + o.from + ' حتى ' + o.to + ' تخسر من جديد.' : 'انتبه: فوق ' + o.from + ' تنتقل العمولة إلى الشريحة الأعلى، وكل سعر فوقه يخسر.',
        minFee: (o) => 'عند هذا السعر تساوي العمولة ' + o.r + ' مبلغ ' + o.p + ' فقط، وهو أقل من الحد الأدنى، فتدفع ' + o.f + ' للقطعة قبل الضريبة.',
        costAbove: 'تكلفة المنتج أعلى من سعر البيع. تأكد أنك كتبت تكلفة القطعة الواحدة وسعرها.',
        feesAbove: (o) => 'الشحن والتغليف والإعلان والرسوم وحدها (' + o.x + ') أكثر من سعر البيع.',
        adsAbove: 'الإعلان لكل طلب أعلى من سعر البيع. اكتب ما تصرفه على الإعلان مقسوماً على عدد الطلبات.',
        retHigh: (o) => 'نسبة المرتجع ' + o.r + ' مرتفعة جداً (أعلى من 30%). تأكد من الرقم، فهو يؤثر كثيراً على ربحك.',
        ret100: 'نسبة المرتجع 100%: كل طلب يعود، فتدفع تكاليفه دون أي بيع. تأكد من الرقم.',
        ordersAvg: (o) => o.n + ' طلب في الشهر: حسبناها متوسطاً شهرياً.'
      },
      custom: (x, y) => ' النسبة المكتوبة ' + x + ' تختلف عن نسبة المنصة ' + y + '، ونستعمل المكتوبة.',
      src: 'المصدر: ', checked: (d) => '، تحقّقنا منه في ' + d + '.', tier: (r, up) => ' النسبة ' + r + '% إن كان السعر ' + up + ' أو أقل.',
      zid: ' صفحة زد لا تسمّي طريقة الدفع بجانب كل نسبة، فتأكد منها في لوحة تحكمك.', minFee: (x) => ' الحد الأدنى للعمولة ' + x + ' للقطعة.', gauge: 'هامش الربح',
      pHead: ['المنصة', 'العمولة', 'رسوم الدفع', 'رسوم ثابتة', 'الحد الأدنى', 'الشريحة', 'المصدر', 'تاريخ التحقق'], tierCell: (r, up) => r + ' حتى ' + up, manual: 'تكتب نسبك بنفسك'
    },
    en: {
      vat: 'VAT', product: 'Product cost', shipping: 'Shipping', packaging: 'Packaging', commission: 'Platform commission', payment: 'Payment gateway', payFixed: 'Fixed payment fee', ads: 'Ads', returns: 'Returns', profit: 'Your profit', exVat: ' before VAT', incVat: ' incl. its VAT', rnd: (h) => (h === 1 ? '1 halala' : h + ' halalas') + ' off from rounding: each line is rounded to the halala.',
      sar: (x, sg) => (sg || '') + 'SAR\u00A0' + x, of: (m) => 'SAR · ' + m + ' of the selling price',
      bad: { nan: 'write a number only, such as 189', neg: 'cannot be negative', pct: 'must be between 0 and 100%', ret: 'must be between 0 and 100%', tgt: 'must be below 100%', pctMoney: 'this box takes an amount in SAR, not a percent' },
      tgtName: 'Target margin',
      fix: 'Check the fields marked in red. No figures are shown until they are fixed:',
      und: 'Read as ', undPick: ' (your choice)', change: 'change',
      ask: (raw, a, b) => '“' + raw + '” can be read two ways: ' + a + ' or ' + b + '. Which do you mean?',
      askWait: 'No result shows until you pick, so nothing is worked out from a wrong number.',
      waitPick: 'Pick how to read the number under the box marked in yellow; then the results show.',
      check: (o) => 'The figures use: price ' + o.P + ' (what the customer pays' + (o.reg ? ', incl. VAT' : '') + '), product cost ' + o.c + ', ' + o.n + ' orders a month, ' + o.plat + ': commission ' + o.x + (o.min ? ', at least ' + o.min + ' per item' : '') + ', payment fee ' + o.y + ' + ' + o.f + ' before VAT, shipping ' + o.s + ', packaging ' + o.k + ', ads ' + o.a + ' per order, returns ' + o.r + ' with ' + o.l + ' extra loss each, ' + (o.reg ? 'VAT-registered' : 'not VAT-registered') + '. Right? If not, fix the box.',
      checkWait: 'Nothing worked out yet: ', checkWho: (names) => 'waiting for your choice in: ' + names + '.',
      own: 'My own store',
      last: (x) => 'Last time: ' + x + ' per order (stored only on this device).',
      badge: { err: 'Check your entries', ask: 'Waiting for your choice', none: 'Waiting for the selling price', bad: 'Losing on every order', even: 'Breaking even', warn: 'Thin profit', fair: 'Fair profit', ok: 'Healthy profit' },
      say: {
        loss: (lk, sh, be) => 'Every order costs you money. Your biggest leak is ' + lk + ', taking ' + sh + ' of the price. The lowest price without a loss is ' + be + '. Steps you can take, best first:',
        even: (lk, sh) => 'Each order exactly covers its costs: no profit, no loss. The biggest cost you control is ' + lk + ', at ' + sh + ' of the price. Steps that raise your profit, best first:',
        thin: (lk, sh) => 'Your profit is eaten before it reaches you. ' + lk + ' alone takes ' + sh + ' of the price. Steps you can take, best first:',
        ok: (lk, sh) => 'You are in good shape. Your biggest controllable cost is ' + lk + ' at ' + sh + ' of the price. Steps that raise your profit more, best first:',
        none: 'No small step raises your profit here. Check the numbers you entered.',
        clean: 'Your per-order costs are almost zero, so profit depends on price and product cost. These are the steps left:',
        empty: 'Enter the selling price to start.'
      },
      step: 'Step',
      lever: {
        supplier: ['Ask your supplier for 5% off', 'Offer a bigger order or faster payment in return, or get a quote from a second supplier.'],
        price: ['Raise the price 5%', ''],
        ads: ['Pause your weakest ads (−20% per order)', 'This assumes your orders hold; watch them for a week after the change.'],
        courier: ['Get a quote from a second courier (−10%)', 'Or ask your current courier for a lower rate for a steady monthly volume.'],
        returns: ['Cut returns by a quarter', 'A size guide, real photos and an exact description prevent most returns.'],
        packaging: ['Buy packaging in bulk (−10%)', 'Ask your packaging supplier for a three-month volume price.']
      },
      floor: (n, d) => 'A higher price can mean fewer orders. It still beats today as long as you sell at least ' + n + ' orders a month (a drop of up to ' + d + ').',
      always: 'You lose on every order now, so a higher price cuts your loss even if orders fall.',
      alwaysEven: 'Each order breaks even now, so a higher price adds profit even if orders fall.',
      tierMove: (to, r) => ' At ' + to + ' the commission moves to ' + r + '; the gain already counts it.',
      arrow: ' → ',
      gainM: (x) => 'per order · ' + x + ' per month',
      adsWhy: (cur, ok) => ok ? 'You pay ' + cur + ' now, so you still have room.' : 'You pay ' + cur + ' now, which is over the limit.',
      none: 'No price covers the current fees', copied: 'Diagnosis copied.', copyFail: 'Copy failed. Select the text and copy it yourself.',
      w: {
        vatMust: (o) => 'Your sales of this product are ' + o.y + ' a year (price × orders × 12), over the ' + o.t + ' threshold, so VAT registration becomes mandatory. Once registered, at the same price your profit becomes ' + o.p + ' per order (' + o.m + ' a month), because 15% of the price goes to VAT. ' + (o.keep ? 'To keep today’s profit you would need a price of ' : 'To stop losing once registered you would need a price of ') + o.k + '. The threshold counts all your sales, so add your other products.',
        vatMay: (o) => 'Your sales of this product are ' + o.y + ' a year: above ' + o.v + ' you may register for VAT voluntarily, and above ' + o.t + ' (all your sales together) it is mandatory.',
        noPrice: 'The percent fees and returns take the whole price or more, so no price covers your costs. Check the commission, payment fee and return rate.',
        belowBE: (o) => 'Your price is ' + o.g + ' below the lowest price without a loss (' + o.be + ').',
        band: (o) => o.to ? 'Careful: above ' + o.from + ' the commission moves to the higher tier, so prices from just over ' + o.from + ' up to ' + o.to + ' lose money again.' : 'Careful: above ' + o.from + ' the commission moves to the higher tier, and every price above it loses money.',
        minFee: (o) => 'At this price ' + o.r + ' would be only ' + o.p + ', below the minimum fee, so you pay ' + o.f + ' per item before VAT.',
        costAbove: 'The product cost is above the selling price. Check that both are for one item.',
        feesAbove: (o) => 'Shipping, packaging, ads and fees alone (' + o.x + ') are more than the selling price.',
        adsAbove: 'Ads per order are above the selling price. Enter your ad spend divided by the number of orders.',
        retHigh: (o) => 'A ' + o.r + ' return rate is very high (over 30%). Check it, as it moves your profit a lot.',
        ret100: 'A 100% return rate means every order comes back: you pay its costs and sell nothing. Check the number.',
        ordersAvg: (o) => o.n + ' orders a month: taken as a monthly average.'
      },
      custom: (x, y) => ' You typed ' + x + ', not the platform’s ' + y + '; we use yours.',
      src: 'Source: ', checked: (d) => ', checked ' + d + '.', tier: (r, up) => ' The rate is ' + r + '% at ' + up + ' or less.',
      zid: ' Zid’s page does not name the method beside each rate, so check it in your dashboard.', minFee: (x) => ' Minimum fee is ' + x + ' per item.', gauge: 'Profit margin',
      pHead: ['Platform', 'Commission', 'Payment fee', 'Fixed fee', 'Minimum', 'Tier', 'Source', 'Checked'], tierCell: (r, up) => r + ' up to ' + up, manual: 'You enter your rates'
    },
    ur: {
      vat: 'VAT', product: 'پروڈکٹ کی لاگت', shipping: 'شپنگ', packaging: 'پیکنگ', commission: 'پلیٹ فارم کمیشن', payment: 'پیمنٹ گیٹ وے', payFixed: 'ادائیگی کی مقررہ فیس', ads: 'اشتہارات', returns: 'واپسیاں', profit: 'آپ کا منافع', exVat: ' (VAT سے پہلے)', incVat: ' (VAT سمیت)', rnd: (h) => 'راؤنڈنگ سے ' + h + ' ہللہ کا فرق: ہر مد ہللہ تک راؤنڈ کی گئی ہے۔',
      sar: (x, sg) => '\u2066' + (sg || '') + 'SAR\u00A0' + x + '\u2069', of: (m) => 'SAR · فروخت کی قیمت کا ' + m,
      bad: { nan: 'صرف عدد لکھیں، جیسے 189', neg: 'منفی نہیں ہو سکتا', pct: '0 اور 100% کے درمیان ہونا چاہیے', ret: '0 اور 100% کے درمیان ہونا چاہیے', tgt: '100% سے کم ہونا چاہیے', pctMoney: 'اس خانے میں SAR کی رقم لکھیں، فیصد نہیں' },
      tgtName: 'مارجن کا ہدف',
      fix: 'سرخ نشان والے خانے دیکھیں۔ درست ہونے تک کوئی عدد نہیں دکھایا جائے گا:',
      und: 'ہم نے یہ پڑھا: ', undPick: ' (آپ کا انتخاب)', change: 'بدلیں',
      ask: (raw, a, b) => '“' + raw + '” کو دو طرح پڑھا جا سکتا ہے: ' + a + ' یا ' + b + '۔ آپ کا مطلب کون سا ہے؟',
      askWait: 'جب تک آپ نہ چنیں کوئی نتیجہ نہیں دکھایا جائے گا، تاکہ غلط عدد سے حساب نہ ہو۔',
      waitPick: 'پیلے نشان والے خانے کے نیچے عدد پڑھنے کا طریقہ چنیں؛ پھر نتائج دکھائی دیں گے۔',
      check: (o) => 'اعداد ان پر مبنی ہیں: فروخت کی قیمت ' + o.P + ' (جو گاہک ادا کرتا ہے' + (o.reg ? '، VAT سمیت' : '') + ')، پروڈکٹ کی لاگت ' + o.c + '، ماہانہ ' + o.n + ' آرڈر، ' + o.plat + ': کمیشن ' + o.x + (o.min ? '، کم از کم ' + o.min + ' فی آئٹم' : '') + '، ادائیگی کی فیس ' + o.y + ' + ' + o.f + ' (VAT سے پہلے)، شپنگ ' + o.s + '، پیکنگ ' + o.k + '، فی آرڈر اشتہار ' + o.a + '، واپسی ' + o.r + ' اور ہر واپسی پر ' + o.l + ' اضافی نقصان، ' + (o.reg ? 'VAT میں رجسٹرڈ' : 'VAT میں رجسٹرڈ نہیں') + '۔ کیا یہ درست ہے؟ اگر نہیں تو خانہ درست کریں۔',
      checkWait: 'ابھی حساب نہیں ہوا: ', checkWho: (names) => 'ان خانوں میں آپ کے انتخاب کا انتظار ہے: ' + names + '۔',
      own: 'میرا اپنا اسٹور',
      last: (x) => 'پچھلی بار: فی آرڈر ' + x + ' (صرف اسی ڈیوائس پر محفوظ)۔',
      badge: { err: 'درج کیے گئے اعداد دیکھیں', ask: 'آپ کے انتخاب کا انتظار', none: 'فروخت کی قیمت کا انتظار', bad: 'ہر آرڈر پر نقصان', even: 'نہ منافع نہ نقصان', warn: 'کمزور منافع', fair: 'مناسب منافع', ok: 'صحت مند منافع' },
      say: {
        loss: (lk, sh, be) => 'ہر آرڈر آپ کو نقصان دے رہا ہے۔ سب سے بڑا رساؤ ' + lk + ' ہے، جو فروخت کی قیمت کا ' + sh + ' لے جاتا ہے۔ نقصان کے بغیر کم از کم قیمت ' + be + ' ہے۔ یہ قدم آپ اٹھا سکتے ہیں، سب سے زیادہ فائدے والا پہلے:',
        even: (lk, sh) => 'ہر آرڈر اپنی لاگت بالکل پوری کرتا ہے: نہ منافع نہ نقصان۔ آپ کے اختیار میں سب سے بڑی لاگت ' + lk + ' ہے، قیمت کا ' + sh + '۔ منافع بڑھانے کے قدم، سب سے زیادہ فائدے والا پہلے:',
        thin: (lk, sh) => 'آپ کا منافع آپ تک پہنچنے سے پہلے ہی کم ہو جاتا ہے۔ اکیلا ' + lk + ' قیمت کا ' + sh + ' لے جاتا ہے۔ یہ قدم آپ اٹھا سکتے ہیں، سب سے زیادہ فائدے والا پہلے:',
        ok: (lk, sh) => 'آپ کی حالت اچھی ہے۔ آپ کے اختیار میں سب سے بڑی لاگت ' + lk + ' ہے، جو قیمت کا ' + sh + ' ہے۔ منافع مزید بڑھانے والے قدم، سب سے زیادہ فائدے والا پہلے:',
        none: 'یہاں کوئی چھوٹا قدم منافع نہیں بڑھاتا۔ درج کیے گئے اعداد دوبارہ دیکھیں۔',
        clean: 'آپ کی فی آرڈر لاگت تقریباً صفر ہے، اس لیے منافع قیمت اور پروڈکٹ کی لاگت پر منحصر ہے۔ باقی قدم یہ ہیں:',
        empty: 'شروع کرنے کے لیے فروخت کی قیمت لکھیں۔'
      },
      step: 'قدم',
      lever: {
        supplier: ['سپلائر سے 5% رعایت مانگیں', 'بدلے میں بڑا آرڈر یا جلد ادائیگی پیش کریں، یا کسی دوسرے سپلائر سے قیمت منگوائیں۔'],
        price: ['قیمت 5% بڑھائیں', ''],
        ads: ['اپنے سب سے کمزور اشتہار روکیں (فی آرڈر −20%)', 'ہم نے فرض کیا کہ آرڈر اتنے ہی رہیں گے؛ تبدیلی کے بعد ایک ہفتہ ان پر نظر رکھیں۔'],
        courier: ['کسی دوسری کوریئر کمپنی سے قیمت منگوائیں (−10%)', 'یا اپنی موجودہ کمپنی سے ماہانہ مقررہ تعداد کے بدلے کم ریٹ مانگیں۔'],
        returns: ['واپسیاں ایک چوتھائی کم کریں', 'سائز گائیڈ، اصل تصاویر اور درست تفصیل زیادہ تر واپسیاں روکتی ہیں۔'],
        packaging: ['پیکنگ تھوک میں خریدیں (−10%)', 'پیکنگ سپلائر سے تین مہینے کی مقدار کی قیمت مانگیں۔']
      },
      floor: (n, d) => 'زیادہ قیمت سے آرڈر کم ہو سکتے ہیں۔ جب تک ماہانہ کم از کم ' + n + ' آرڈر رہیں (' + d + ' تک کمی)، یہ آج سے بہتر ہے۔',
      always: 'ابھی آپ کو ہر آرڈر پر نقصان ہے، اس لیے زیادہ قیمت آرڈر کم ہونے پر بھی نقصان گھٹاتی ہے۔',
      alwaysEven: 'ابھی ہر آرڈر پر نہ منافع ہے نہ نقصان، اس لیے زیادہ قیمت آرڈر کم ہونے پر بھی منافع بڑھاتی ہے۔',
      tierMove: (to, r) => ' ' + to + ' پر کمیشن ' + r + ' ہو جاتا ہے؛ فائدے میں یہ شامل ہے۔',
      arrow: ' ← ',
      gainM: (x) => 'فی آرڈر · ' + x + ' ماہانہ',
      adsWhy: (cur, ok) => ok ? 'آپ ابھی ' + cur + ' دے رہے ہیں، اس لیے ابھی گنجائش ہے۔' : 'آپ ابھی ' + cur + ' دے رہے ہیں، جو حد سے زیادہ ہے۔',
      none: 'کوئی قیمت موجودہ فیس پوری نہیں کرتی', copied: 'تجزیہ کاپی ہو گیا۔', copyFail: 'کاپی نہیں ہو سکا۔ متن منتخب کر کے خود کاپی کریں۔',
      w: {
        vatMust: (o) => 'اس پروڈکٹ کی آپ کی سالانہ فروخت ' + o.y + ' ہے (قیمت × آرڈر × 12)، جو ' + o.t + ' کی حد سے زیادہ ہے، اس لیے VAT رجسٹریشن لازمی ہو جاتی ہے۔ رجسٹریشن کے بعد اسی قیمت پر آپ کا منافع فی آرڈر ' + o.p + ' (ماہانہ ' + o.m + ') ہو جائے گا، کیونکہ قیمت کا 15% VAT میں جاتا ہے۔ ' + (o.keep ? 'آج کا منافع برقرار رکھنے کے لیے ' : 'رجسٹریشن کے بعد نقصان ختم کرنے کے لیے ') + o.k + ' قیمت چاہیے۔ یہ حد آپ کی ساری فروخت پر لگتی ہے، اس لیے باقی پروڈکٹس بھی شامل کریں۔',
        vatMay: (o) => 'اس پروڈکٹ کی آپ کی سالانہ فروخت ' + o.y + ' ہے: ' + o.v + ' سے زیادہ پر آپ اپنی مرضی سے VAT میں رجسٹر ہو سکتے ہیں، اور ' + o.t + ' سے زیادہ (ساری فروخت ملا کر) پر یہ لازمی ہے۔',
        noPrice: 'فیصد والی فیس اور واپسیاں پوری قیمت یا اس سے زیادہ لے لیتی ہیں، اس لیے کوئی قیمت آپ کی لاگت پوری نہیں کرتی۔ کمیشن، ادائیگی کی فیس اور واپسی کی شرح دیکھیں۔',
        belowBE: (o) => 'آپ کی قیمت نقصان کے بغیر کم از کم قیمت (' + o.be + ') سے ' + o.g + ' کم ہے۔',
        band: (o) => o.to ? 'دھیان دیں: ' + o.from + ' سے اوپر کمیشن اونچی سلیب میں چلا جاتا ہے، اس لیے ' + o.from + ' سے ذرا اوپر سے ' + o.to + ' تک کی قیمتیں پھر نقصان دیتی ہیں۔' : 'دھیان دیں: ' + o.from + ' سے اوپر کمیشن اونچی سلیب میں چلا جاتا ہے، اور اس سے اوپر ہر قیمت پر نقصان ہے۔',
        minFee: (o) => 'اس قیمت پر ' + o.r + ' صرف ' + o.p + ' بنتا ہے، جو کم از کم فیس سے کم ہے، اس لیے آپ فی آئٹم ' + o.f + ' (VAT سے پہلے) دیتے ہیں۔',
        costAbove: 'پروڈکٹ کی لاگت فروخت کی قیمت سے زیادہ ہے۔ دیکھ لیں کہ دونوں ایک آئٹم کے ہیں۔',
        feesAbove: (o) => 'صرف شپنگ، پیکنگ، اشتہار اور فیس (' + o.x + ') فروخت کی قیمت سے زیادہ ہیں۔',
        adsAbove: 'فی آرڈر اشتہار فروخت کی قیمت سے زیادہ ہے۔ اشتہار کا خرچ آرڈرز کی تعداد سے تقسیم کر کے لکھیں۔',
        retHigh: (o) => o.r + ' واپسی کی شرح بہت زیادہ ہے (30% سے اوپر)۔ اسے دوبارہ دیکھیں، یہ آپ کے منافع پر بہت اثر ڈالتی ہے۔',
        ret100: '100% واپسی کا مطلب ہے ہر آرڈر واپس آتا ہے: لاگت آپ دیتے ہیں اور فروخت کچھ نہیں ہوتی۔ عدد دوبارہ دیکھیں۔',
        ordersAvg: (o) => 'ماہانہ ' + o.n + ' آرڈر: ہم نے اسے ماہانہ اوسط مانا ہے۔'
      },
      custom: (x, y) => ' آپ نے ' + x + ' لکھا، پلیٹ فارم کا ' + y + ' ہے؛ ہم آپ کی شرح استعمال کر رہے ہیں۔',
      src: 'ماخذ: ', checked: (d) => '، ہم نے اسے ' + d + ' کو چیک کیا۔', tier: (r, up) => ' اگر قیمت ' + up + ' یا اس سے کم ہو تو شرح ' + r + '% ہے۔',
      zid: ' Zid کا صفحہ ہر شرح کے ساتھ ادائیگی کا طریقہ نہیں بتاتا، اس لیے اپنے ڈیش بورڈ میں تصدیق کریں۔', minFee: (x) => ' کم از کم کمیشن فی آئٹم ' + x + ' ہے۔', gauge: 'منافع کا مارجن',
      pHead: ['پلیٹ فارم', 'کمیشن', 'ادائیگی کی فیس', 'مقررہ فیس', 'کم از کم', 'سلیب', 'ماخذ', 'جانچ کی تاریخ'], tierCell: (r, up) => up + ' تک ' + r, manual: 'شرحیں آپ خود لکھتے ہیں'
    }
  };
  const LANGS = ['ar', 'en', 'ur'], isLang = (l) => LANGS.indexOf(l) >= 0;
  const $ = (i) => document.getElementById(i);
  const DKR = window.DK || null, PL = window.ProfitLens;
  // Every typed field: its id, the name lens.js uses, its kind (money, pct, count) and its top value.
  const FIELDS = [['price', 'price', 'money'], ['product', 'product', 'money'], ['orders', 'orders', 'count'], ['commission', 'comm', 'pct'], ['payment', 'pay', 'pct'],
    ['payFixed', 'payFixed', 'money'], ['shipping', 'ship', 'money'], ['packaging', 'pack', 'money'], ['ads', 'ads', 'money'], ['returns', 'ret', 'pct'], ['retLoss', 'retLoss', 'money'], ['target', 'target', 'pct']];
  const TOP = { commission: ['pct', 100], payment: ['pct', 100], returns: ['ret', 100], target: ['tgt', 99.999999] };
  const sample = { price: '100', product: '44', orders: '300', commission: '0', payment: '2.2', payFixed: '1', shipping: '20', packaging: '3', ads: '17', returns: '5', retLoss: '10', target: '20' };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let lang = 'ar', copyText = '', shown = 0, anim = 0, picks = {}, custom = false, touched = false, lastSaved = null, closed = false, edited = {};
  const rtl = () => lang !== 'en';
  // Latin digits with 1,234.56 grouping in every language (the store's rule); a left-to-right isolate keeps a minus sign in place inside Arabic or Urdu text
  const iso = (s) => (rtl() && /^[-+]/.test(s) ? '\u2066' + s + '\u2069' : s);
  // money and amounts: whole riyals without decimals, otherwise always two (58.90, not 58.9)
  // rounding to the halala, half away from zero; the 1e-6 halala absorbs float noise (1040.625 is 1040.63, not 1040.62)
  const halalas = (x) => (x < 0 ? -1 : 1) * Math.round(Math.abs(x) * 100 + 1e-6);
  const riyals = (x) => (x < 0 ? -1 : 1) * Math.round(Math.abs(x) + 1e-8);
  const fmtR = (x) => { const h = halalas(x); return (h / 100).toLocaleString('en-US', { minimumFractionDigits: h % 100 ? 2 : 0, maximumFractionDigits: 2 }); };
  const fmt = (x) => iso(fmtR(x));
  const pct = (x) => iso(((Math.round(x * 1000) / 10) || 0).toLocaleString('en-US') + '%');
  const pctN = (x) => iso((Math.round(x * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 }) + '%'); // a percent number (15 = 15%)
  const plain = (x) => x.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 6 });
  const grouped = (x) => x.toLocaleString('en-US', { maximumFractionDigits: 6 });
  // money in the language's one form: "1,250 ر.س" in Arabic, "SAR 1,250" in English and Urdu; plus = show a + on gains
  const money = (x, dec0, plus) => { if (dec0 && riyals(x) === 0 && halalas(x) !== 0) dec0 = false; const r = dec0 ? riyals(x) : halalas(x) / 100, a = dec0 ? Math.abs(r).toLocaleString('en-US') : fmtR(Math.abs(r)); return S[lang].sar(a, r < 0 ? '-' : plus && r > 0 ? '+' : ''); };
  const tx = (k) => { const el = document.querySelector('[data-t=' + k + ']'); return el ? el.textContent.replace(/[:：]\s*$/, '') : ''; };
  const pname = (p) => p[lang] || p.en;

  // ---- reading what the seller typed: the kit's shared reader only (DK.readTyped), never our own
  function readField(id, kind) {
    const raw = $(id).value;
    if (!DKR) return { raw, err: 'nan' };
    const r = DKR.readTyped(raw, { integer: kind === 'count', style: picks[id] });
    if (r.empty) return { raw, value: 0, empty: true };
    if (r.text) return { raw, err: 'nan' };
    if (r.ambiguous) return { raw, ask: { dot: r.pct ? r.dot * 100 : r.dot, comma: r.pct ? r.comma * 100 : r.comma, pct: !!r.pct } };
    if (r.neg || r.value < 0) return { raw, err: 'neg' };
    if (r.pct && kind !== 'pct') return { raw, err: 'pctMoney' };
    // the reader gives 10% as 0.1; a percent box holds 10. Rounded to 1e-9 so 7% stays 7, not 7.000000000000001.
    const v = r.pct ? Math.round(r.value * 100 * 1e9) / 1e9 : r.value;
    const top = TOP[id];
    if (top && v > top[1]) return { raw, value: v, err: top[0] };
    return { raw, value: v, picked: !!r.style };
  }
  function readAll() {
    const out = {};
    FIELDS.forEach(([id, key, kind]) => { out[id] = readField(id, kind); out[id].key = key; out[id].kind = kind; });
    return out;
  }
  const isPct = (id) => FIELDS.some((f) => f[0] === id && f[2] === 'pct');
  function showReading(id, f) {
    const u = $('u-' + id), a = $('a-' + id), X = S[lang];
    $(id).setAttribute('data-ask', f.ask ? 'true' : 'false');
    if (f.ask) {
      u.hidden = true; a.hidden = false;
      const sx = f.ask.pct || isPct(id) ? '%' : '';
      const da = plain(f.ask.dot) + sx, ca = plain(f.ask.comma) + sx;
      if (a.dataset.k !== lang + '|' + f.raw) {
        a.dataset.k = lang + '|' + f.raw;
        a.innerHTML = '<p></p><div class="opts"><button type="button" data-pick="dot"></button><button type="button" data-pick="comma"></button></div><p class="w"></p>';
        a.children[0].textContent = X.ask(f.raw.trim(), da, ca);
        a.querySelector('[data-pick=dot]').textContent = da; a.querySelector('[data-pick=comma]').textContent = ca;
        a.children[2].textContent = X.askWait;
      }
      return;
    }
    a.hidden = true; a.dataset.k = '';
    if (f.err || f.empty || f.value === undefined) { u.hidden = true; return; }
    const typed = f.raw.replace(/[%٪]/g, '').trim(), sx = isPct(id) ? '%' : '';
    const differs = typed !== plain(f.value) && typed !== grouped(f.value);
    if (!differs && !f.picked) { u.hidden = true; return; }
    u.hidden = false;
    if (u.dataset.k !== lang + '|' + f.raw + '|' + f.value + '|' + !!f.picked) {
      u.dataset.k = lang + '|' + f.raw + '|' + f.value + '|' + !!f.picked;
      u.textContent = X.und + grouped(f.value) + sx + (f.picked ? X.undPick : '');
      if (f.picked) { const b = document.createElement('button'); b.type = 'button'; b.dataset.unpick = id; b.textContent = X.change; u.append(b); }
    }
  }

  const PD = window.DashioPlatforms || { list: [], sources: [] };
  const SRC = { salla: 0, zid: 1, noon: 2, amazon: 3 };
  const srcOf = (k) => PD.sources[SRC[k]];
  const plat = () => PD.list.filter((p) => p.id === $('platform').value)[0] || null;
  const r100 = (x) => String(Math.round(x * 1e8) / 1e6);

  // The seller's numbers as lens.js takes them, or why there are no figures.
  function inputs(F) {
    const bad = [], asks = [];
    FIELDS.forEach(([id]) => { const f = F[id]; if (f.err) bad.push({ id, why: f.err }); else if (f.ask) asks.push(id); });
    FIELDS.forEach(([id]) => { $(id).setAttribute('aria-invalid', F[id].err ? 'true' : 'false'); });
    const I = { reg: $('vatReg').checked, preset: plat(), custom: custom };
    FIELDS.forEach(([id, key]) => { I[key] = F[id].value || 0; });
    return { I, bad, asks };
  }

  // the figure is written at once: no counting animation, so no in-between number is ever on screen
  function countTo(el, to) { el.textContent = fmt(to); shown = to; }
  const DASH = ['monthly', 'pNow', 'pAfter', 'pYear', 'kBreak', 'kTarget', 'kAds'];

  function checkLine(I, X) {
    const p = I.preset, m = PL.minFee(I);
    return X.check({
      P: money(I.price), reg: I.reg, c: money(I.product), n: grouped(I.orders), plat: p && p.id !== 'own' ? pname(p) : X.own,
      x: pctN(PL.rateAt(I, I.price) * 100), min: m ? money(m) : '', y: pctN(I.pay), f: money(I.payFixed), s: money(I.ship), k: money(I.pack), a: money(I.ads), r: pctN(I.ret), l: money(I.retLoss)
    });
  }

  function render() { renderPage(); document.dispatchEvent(new CustomEvent('pl:draw')); }
  function renderPage() {
    const X = S[lang], F = readAll(), { I, bad, asks } = inputs(F), P = I.price;
    FIELDS.forEach(([id]) => showReading(id, F[id]));
    const blocked = bad.length > 0 || asks.length > 0 || !(P > 0) || !DKR;
    const badText = bad.length ? X.fix + '\n' + bad.map((b) => '• ' + (b.id === 'target' ? X.tgtName : tx(b.id)) + ': ' + X.bad[b.why]).join('\n') : '';
    $('err').hidden = !bad.length; $('err').textContent = badText;
    const lvl = bad.length ? 'err' : asks.length ? 'ask' : !(P > 0) ? 'none' : null;
    if (blocked) {
      $('stickV').textContent = '—'; $('stickV').classList.remove('neg'); $('stickM').textContent = '';
      $('profit').textContent = '—'; shown = 0; $('profit').classList.remove('neg'); $('profitSub').textContent = ''; $('gv').textContent = '—';
      DASH.forEach((i) => { $(i).textContent = '—'; }); $('kAdsWhy').textContent = ''; $('kBreakWhy').textContent = ''; $('arc').setAttribute('stroke-dasharray', '0 302');
      $('acts').innerHTML = ''; $('bars').innerHTML = ''; $('avgNote').hidden = true; $('rndNote').hidden = true; $('warns').hidden = true; $('warns').innerHTML = '';
      $('badge').textContent = X.badge[lvl]; $('badge').className = 'badge ' + (lvl === 'none' ? 'warn' : 'bad');
      const say = bad.length ? badText : asks.length ? X.waitPick : X.say.empty;
      $('say').textContent = say;
      $('check').textContent = asks.length ? X.checkWait + X.checkWho(asks.map((id) => id === 'target' ? X.tgtName : tx(id)).join(lang === 'en' ? ', ' : '، ')) : say;
      copyText = ['Profit Lens · DASHIO', say].join('\n');
      return;
    }
    const R = PL.run(I), r = R.r, orders = I.orders;
    $('check').textContent = checkLine(I, X);
    countTo($('profit'), R.perOrder);
    // critic 2026-12-25: the answer stays in view at the foot of the screen from the first second, and moves with every figure
    $('stickV').textContent = money(R.perOrder); $('stickV').classList.toggle('neg', halalas(R.perOrder) < 0); $('stickM').textContent = '· ' + tx('monthL') + ' ' + money(R.perMonth, true);
    $('profit').classList.toggle('neg', R.perOrder < 0);
    $('profitSub').textContent = X.of(pct(R.margin));
    $('monthly').textContent = money(R.perMonth, true);
    const mg = Math.max(0, Math.min(1, R.margin)), C = 2 * Math.PI * 48;
    $('arc').setAttribute('stroke-dasharray', (mg * C).toFixed(1) + ' ' + C.toFixed(1));
    $('arc').style.stroke = R.margin < 0 ? 'var(--bad)' : R.margin < 0.1 ? 'var(--warn)' : 'var(--tq)';
    $('gv').textContent = pct(R.margin);
    const even = halalas(R.perOrder) === 0, lv = halalas(R.perOrder) < 0 ? 'bad' : even ? 'even' : R.margin < 0.1 ? 'warn' : R.margin < 0.2 ? 'fair' : 'ok';
    $('badge').textContent = X.badge[lv]; $('badge').className = 'badge ' + (lv === 'fair' ? 'ok' : lv === 'even' ? 'warn' : lv);

    // Biggest leak: the largest cost the seller controls (not VAT, not the product). Returns count at what they really cost.
    const rrate = Math.min(Math.max(I.ret / 100, 0), 1);
    let leak = null;
    r.breakdown.forEach((b) => { if (b.key === 'vat' || b.key === 'product') return; const a = b.key === 'returns' ? rrate * r.returnCost : b.amount; if (!leak || a > leak.amount) leak = { key: b.key, amount: a, share: P > 0 ? a / P : 0 }; });
    if (leak && leak.amount <= 0.004) leak = null;
    // A registered seller's costs are shown net of the VAT they reclaim, and an unregistered seller's fees with VAT added on top of the rate typed
    // before VAT: each line says so, so the bars add up for a reader with a calculator (coordinator, 2026-12-25).
    const EXV = ['product', 'shipping', 'packaging', 'commission', 'payment', 'payFixed', 'ads'], INV = ['commission', 'payment', 'payFixed'];
    const sfx = (key) => I.reg ? (EXV.includes(key) ? X.exVat : '') : (INV.includes(key) ? X.incVat : '');
    const rows = r.breakdown.filter((b) => b.amount > 0.004).map((b) => ({ k: (X[b.key] || b.key) + sfx(b.key), v: b.amount, cls: leak && b.key === leak.key ? 'lk' : '' }));
    rows.push({ k: X.profit, v: R.perOrder, cls: 'p' });
    const max = Math.max(P, 1), ul = $('bars');
    ul.innerHTML = rows.map((x) => '<li class="' + x.cls + '"><span></span><span class="t"><i style="width:' + (Math.max(0, x.v) / max * 100).toFixed(1) + '%"></i></span><span class="v"></span></li>').join('');
    [...ul.children].forEach((li, i) => { li.children[0].textContent = rows[i].k; li.children[2].textContent = fmt(rows[i].v); });
    $('avgNote').hidden = !(rrate > 0); $('avgNote').textContent = rrate > 0 ? AVG[lang](pct(rrate)) : '';
    // each bar is rounded to the halala, so together they can miss the price by a halala or two: say so, only when they do (coordinator, 2026-12-25)
    const hh = (x) => Math.round(+x * 100 + (x >= 0 ? 1e-7 : -1e-7)), gap = Math.abs(hh(P) - rows.reduce((s, x) => s + hh(x.v), 0));
    $('rndNote').hidden = !gap; $('rndNote').textContent = gap ? X.rnd(gap) : ''; $('rndNote').dataset.rnd = String(gap);

    const be = R.breakEven, lkName = leak ? X[leak.key] : '', lkShare = leak ? pct(leak.share) : '';
    let say;
    if (!R.levers.length) say = X.say.none;
    else if (!leak) say = X.say.clean;
    else if (even) say = X.say.even(lkName, lkShare);
    else if (R.perOrder < 0) say = X.say.loss(lkName, lkShare, be === null ? X.none : money(be));
    else if (R.margin < 0.1) say = X.say.thin(lkName, lkShare);
    else say = X.say.ok(lkName, lkShare);
    $('say').textContent = say;

    // warnings a chat would give and more: VAT threshold, break-even, a tier that loses again, the minimum fee, odd entries
    const WT = X.w, wl = R.warnings.filter((w) => w.key !== 'band').map((w) => { // the tier band shows under the break-even price
      const f = WT[w.key];
      const o = w.key === 'vatMust' ? { y: money(w.yearly, true), t: money(PL.MANDATORY, true), p: money(w.regPerOrder), m: money(w.regPerMonth, true), k: w.keepPrice === null ? X.none : money(w.keepPrice), keep: w.keepFor === 'profit' }
        : w.key === 'vatMay' ? { y: money(w.yearly, true), v: money(PL.VOLUNTARY, true), t: money(PL.MANDATORY, true) }
        : w.key === 'belowBE' ? { be: money(w.be), g: money(w.gap) }
        : w.key === 'band' ? { from: money(w.from), to: w.to === null ? '' : money(w.to) }
        : w.key === 'minFee' ? { r: pctN(w.rate * 100), p: money(w.pctFee), f: money(w.fee) }
        : w.key === 'feesAbove' ? { x: money(w.other) }
        : w.key === 'retHigh' ? { r: pctN(w.ret) }
        : w.key === 'ordersAvg' ? { n: grouped(w.orders) } : {};
      return { level: w.level, text: typeof f === 'function' ? f(o) : f };
    });
    const wu = $('warns'); wu.hidden = !wl.length;
    wu.innerHTML = wl.map((w) => '<li class="' + w.level + '"></li>').join('');
    [...wu.children].forEach((li, i) => { li.textContent = wl[i].text; });

    // the steps: what to do, from → to, gain per order and per month, best first
    const acts = $('acts'), lines = [];
    acts.innerHTML = R.levers.map(() => '<div class="act"><span class="n"></span><span class="t"></span><span class="vl"></span><span class="g"></span><span class="gm"></span><span class="why"></span></div>').join('');
    R.levers.forEach((s, i) => {
      const el = acts.children[i], T = X.lever[s.key];
      const show = (v) => s.kind === 'pct' ? pctN(v) : money(v);
      let why = T[1];
      if (s.key === 'price') {
        const n = s.ordersFloor !== null ? Math.ceil(s.ordersFloor - 1e-9) : null;
        why = s.alwaysHelps ? (halalas(R.perOrder) === 0 ? X.alwaysEven : X.always) : n !== null && orders > 0 ? X.floor(grouped(n), pct(1 - n / orders)) : '';
        if (s.newStructure.rate !== R.structure.rate) why += X.tierMove(money(s.to), pctN(s.newStructure.rate * 100));
      }
      el.children[0].textContent = X.step + ' ' + (i + 1);
      el.children[1].textContent = T[0];
      el.children[2].textContent = show(s.from) + X.arrow + show(s.to);
      el.children[3].textContent = money(s.gain, false, true);
      el.children[4].textContent = X.gainM(money(s.gainMonth, true, true));
      el.children[5].textContent = why;
      lines.push((i + 1) + '. ' + T[0] + ' (' + show(s.from) + X.arrow + show(s.to) + '): ' + money(s.gain, false, true) + ' · ' + money(s.gainMonth, true, true));
    });
    $('pNow').textContent = money(R.perMonth, true);
    $('pAfter').textContent = money(R.planPerMonth, true);
    $('pYear').textContent = money(R.planYearGain, true, true);

    const tp = R.targetPrice, ma = R.maxAds;
    $('kBreak').textContent = be === null ? X.none : money(be);
    $('kBreakWhy').textContent = R.band ? X.w.band({ from: money(R.band.from), to: R.band.to === null ? '' : money(R.band.to) }) : '';
    $('kTarget').textContent = tp === null ? X.none : money(tp);
    $('kAds').textContent = money(ma);
    $('kAdsWhy').textContent = X.adsWhy(money(I.ads), I.ads <= ma + 1e-9);

    copyText = ['Profit Lens · DASHIO', $('check').textContent, tx('outTitle') + ': ' + money(R.perOrder) + ' (' + pct(R.margin) + ')', tx('monthL') + ' ' + money(R.perMonth, true)]
      .concat(wl.map((w) => '! ' + w.text), [say], lines, [tx('after') + ': ' + money(R.planPerMonth, true), tx('kBreak') + ': ' + (be === null ? X.none : money(be))]).join('\n');
    save(R.perOrder);
  }

  // ---- the seller's last numbers, kept in this browser only
  const KEY = 'pl-saved';
  function snapshot(perOrder) {
    const v = {}; FIELDS.forEach(([id]) => { v[id] = $(id).value; });
    return { v: 1, fields: v, vatReg: $('vatReg').checked, platform: $('platform').value, custom, picks, perOrder, edited };
  }
  function save(perOrder) { if (!touched || closed) return; try { localStorage.setItem(KEY, JSON.stringify(snapshot(perOrder))); } catch (e) { } }
  function restore() {
    let s = null; try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { s = null; }
    if (!s || s.v !== 1 || !s.fields) return;
    FIELDS.forEach(([id]) => { if (typeof s.fields[id] === 'string') $(id).value = s.fields[id]; });
    $('vatReg').checked = !!s.vatReg;
    if (PD.list.some((p) => p.id === s.platform)) $('platform').value = s.platform;
    custom = !!s.custom; picks = s.picks && typeof s.picks === 'object' ? s.picks : {};
    lastSaved = typeof s.perOrder === 'number' && isFinite(s.perOrder) ? s.perOrder : null;
    touched = true; edited = s.edited && typeof s.edited === 'object' ? s.edited : {}; if (!s.edited) Object.keys(sample).forEach((k) => { edited[k] = 1; }); // numbers saved before this was kept are the seller's own
  }
  function paintLast() { $('last').hidden = lastSaved === null || closed; if (lastSaved !== null) $('lastTxt').textContent = S[lang].last(money(lastSaved)); }

  // The language: the link's ?lang= first (the store opens /tools/profit-lens/index.html?lang=..), then the store's saved choice, then this page's own, else Arabic.
  function pickLang() {
    let a = null, b = null, c = null;
    try { a = new URLSearchParams(location.search).get('lang'); } catch (e) {}
    try { b = localStorage.getItem('project-os-language'); } catch (e) {}
    try { c = localStorage.getItem('pl-lang'); } catch (e) {}
    return [a, b, c].filter(isLang)[0] || 'ar';
  }
  const backEl = document.querySelector('[data-back]'); if (backEl) backEl.addEventListener('click', () => { try { sessionStorage.setItem('dashio.store.restore', '1'); } catch (e) { } });
  function setLang(l, keep) {
    lang = isLang(l) ? l : 'ar';
    document.documentElement.lang = lang; document.documentElement.dir = rtl() ? 'rtl' : 'ltr';
    document.title = TITLE[lang];
    const D = lang === 'en' ? EN : lang === 'ur' ? UR : null;
    document.querySelectorAll('[data-t]').forEach((el) => {
      if (el.dataset.ar === undefined) el.dataset.ar = el.innerHTML;
      const v = D ? (D[el.dataset.t] || EN[el.dataset.t] || el.dataset.ar) : el.dataset.ar;
      if (el.dataset.t === 'h1') el.innerHTML = v; else el.textContent = v.replace(/<[^>]+>/g, '');
    });
    $('lang').value = lang;
    document.querySelector('.gauge').setAttribute('aria-label', S[lang].gauge);
    $('copied').textContent = '';
    if (keep) {
      try { localStorage.setItem('pl-lang', lang); localStorage.setItem('project-os-language', lang); } catch (e) {}
      try { const u = new URL(location.href); if (u.searchParams.has('lang')) { u.searchParams.set('lang', lang); history.replaceState(null, '', u.toString()); } } catch (e) {}
    }
    fillPlatforms(); platNote(); presetsTable(); paintLast();
    render();
  }

  // Platform presets (rates before VAT), from platforms.js
  function fillPlatforms() {
    const sel = $('platform'), cur = sel.value || 'salla-card';
    sel.innerHTML = PD.list.map(() => '<option></option>').join('');
    PD.list.forEach((p, i) => { sel.options[i].value = p.id; sel.options[i].textContent = pname(p); });
    sel.value = cur;
  }
  function applyPlatform() {
    const p = plat(); custom = false; if (!p || p.id === 'own') return;
    ['commission', 'payment', 'payFixed'].forEach((id) => { delete picks[id]; });
    const price = readField('price', 'money').value || 0;
    $('commission').value = r100(PL.presetRate(p, price));
    $('payment').value = r100(p.pay); $('payFixed').value = String(p.payFixed);
  }
  function platNote() {
    const p = plat(), n = $('platNote'), X = S[lang]; n.textContent = '';
    if (!p || p.id === 'own') return;
    const s = srcOf(p.src);
    n.append(X.src);
    if (s) { const a = document.createElement('a'); a.href = s.url; a.textContent = s.name; a.target = '_blank'; a.rel = 'noopener'; n.append(a); }
    n.append(X.checked(s && s.checked || PD.checked));
    if (p.tier) n.append(X.tier(r100(p.tier.low), money(p.tier.upTo, true)));
    if (p.unsure) n.append(X.zid);
    if (p.minFee) n.append(X.minFee(money(p.minFee, true)));
    const typed = readField('commission', 'pct'), price = readField('price', 'money').value || 0, own = PL.presetRate(p, price) * 100;
    if (typed.value !== undefined && !typed.err && Math.abs(typed.value - own) > 1e-9) n.append(X.custom(pctN(typed.value), pctN(own)));
  }
  function presetsTable() {
    const X = S[lang];
    $('pHead').innerHTML = X.pHead.map(() => '<th></th>').join(''); [...$('pHead').children].forEach((th, i) => { th.textContent = X.pHead[i]; });
    const tb = $('pBody'); tb.innerHTML = PD.list.map(() => '<tr><td></td><td class="n"></td><td class="n"></td><td class="n"></td><td class="n"></td><td class="n"></td><td></td><td class="n"></td></tr>').join('');
    PD.list.forEach((p, i) => {
      const c = tb.children[i].children, s = p.src ? srcOf(p.src) : null, own = p.id === 'own';
      c[0].textContent = pname(p);
      c[1].textContent = own ? '—' : pctN(p.comm * 100); c[2].textContent = own ? '—' : pctN(p.pay * 100); c[3].textContent = own ? '—' : money(p.payFixed);
      c[4].textContent = p.minFee ? money(p.minFee) : '—'; c[5].textContent = p.tier ? X.tierCell(pctN(p.tier.low * 100), money(p.tier.upTo)) : '—';
      if (s) { const a = document.createElement('a'); a.href = s.url; a.textContent = s.name; a.target = '_blank'; a.rel = 'noopener'; c[6].append(a); } else c[6].textContent = X.manual;
      c[7].textContent = s ? (s.checked || PD.checked) : '—';
    });
  }

  // ---- "entering your own numbers is paused": the store sets <html data-own="closed"> until the tool passes its inspection
  function applyOwn() {
    closed = document.documentElement.getAttribute('data-own') === 'closed';
    $('ownOff').hidden = !closed;
    document.querySelectorAll('#f input, #f select, #target, #forget').forEach((el) => { el.disabled = closed; });
    if (closed) { Object.keys(sample).forEach((k) => { $(k).value = sample[k]; }); $('vatReg').checked = false; $('platform').value = 'salla-card'; picks = {}; custom = false; platNote(); }
    paintLast(); render();
  }

  $('platform').addEventListener('change', () => { touched = true; edited.platform = 1; applyPlatform(); platNote(); render(); });
  $('price').addEventListener('input', () => { const p = plat(); if (p && p.tier && !custom) { const v = readField('price', 'money').value; if (v !== undefined) $('commission').value = r100(PL.presetRate(p, v)); } });
  $('commission').addEventListener('input', () => { const p = plat(); if (p && p.id !== 'own') custom = true; });
  $('f').addEventListener('submit', (e) => e.preventDefault());
  document.addEventListener('input', (e) => { if (e.target.id === 'lang') return; touched = true; edited[e.target.id] = 1; if (e.target.id === 'commission' || e.target.id === 'price') platNote(); render(); });
  document.addEventListener('change', (e) => { if (e.target.id === 'vatReg') { touched = true; render(); } });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    const a = b.closest('.ask');
    if (a && b.dataset.pick) { picks[a.id.slice(2)] = b.dataset.pick; touched = true; render(); const n = $(a.id.slice(2)); if (n) n.focus(); return; }
    if (b.dataset.unpick) { delete picks[b.dataset.unpick]; touched = true; render(); }
  });
  $('lang').addEventListener('change', (e) => setLang(e.target.value, true));
  $('reset').addEventListener('click', () => { Object.keys(sample).forEach((k) => { $(k).value = sample[k]; }); $('vatReg').checked = false; $('platform').value = 'salla-card'; picks = {}; custom = false; edited = {}; platNote(); $('copied').textContent = ''; render(); });
  $('forget').addEventListener('click', () => { try { localStorage.removeItem(KEY); } catch (e) { } lastSaved = null; touched = false; paintLast(); $('reset').click(); });
  $('copy').addEventListener('click', () => {
    const done = () => { $('copied').textContent = S[lang].copied; }, fail = () => { $('copied').textContent = S[lang].copyFail; };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(copyText).then(done).catch(fail); else fail();
  });
  $('srcs').innerHTML = PD.sources.map(() => '<a></a>').join(' · ');
  [...$('srcs').children].forEach((a, i) => { a.href = PD.sources[i].url; a.textContent = PD.sources[i].name + ' (' + (PD.sources[i].checked || PD.checked) + ')'; a.target = '_blank'; a.rel = 'noopener'; });
  new MutationObserver(applyOwn).observe(document.documentElement, { attributes: true, attributeFilter: ['data-own'] });
  fillPlatforms(); $('platform').value = 'salla-card';
  if (document.documentElement.getAttribute('data-own') !== 'closed') restore();
  closed = document.documentElement.getAttribute('data-own') === 'closed';
  setLang(pickLang());
  if (closed) applyOwn();
  // for the tests: the numbers as the page understood them (field id -> number, or null when the field asks or is wrong)
  window.ProfitLensPage = { lang: () => lang, closed: () => closed, money, pct: pctN, pname, platforms: () => PD.list, num: (t) => { const r = DKR ? DKR.readTyped(t, {}) : {}; return r.text || r.empty || r.ambiguous || r.pct ? NaN : r.value; },
    // for the product list (list-ui.js): the fee and cost boxes as read; its own price, cost and orders boxes don't count there
    state: () => { const F = readAll(), x = inputs(F), mine = ['price', 'product', 'orders'], off = (id) => mine.indexOf(id) < 0; return { I: x.I, blocked: !DKR || x.bad.some((b) => off(b.id)) || x.asks.some(off) }; },
    // the boxes that still hold the example's figures and were never typed in, by their name in lens.js
    sampled: () => FIELDS.filter(([id]) => (['shipping', 'packaging', 'ads', 'returns', 'retLoss'].indexOf(id) >= 0 || id === 'payment' && !edited.platform && !edited.payFixed && !edited.commission) && !edited[id] && $(id).value === sample[id]).map((f) => f[1]),
    setReg: (on) => { if ($('vatReg').checked === !!on) return; $('vatReg').checked = !!on; render(); },
    basis: (over) => { const I = Object.assign({}, inputs(readAll()).I, over || {}), p = I.preset; return [[tx('platform'), p && p.id !== 'own' ? pname(p) : S[lang].own]].concat(FIELDS.filter((f) => ['price', 'product', 'orders'].indexOf(f[0]) < 0).map(([id, key, kind]) => [id === 'target' ? S[lang].tgtName : tx(id), kind === 'pct' ? I[key] + '%' : I[key]])); },
    read: () => { const F = readAll(), o = {}; FIELDS.forEach(([id]) => { o[id] = F[id].err || F[id].ask ? null : F[id].value; }); return o; }, picks: () => Object.assign({}, picks), warnings: () => { const F = readAll(), x = inputs(F); return x.bad.length || x.asks.length || !(x.I.price > 0) ? [] : PL.run(x.I).warnings.map((w) => w.key); }, steps: () => { const F = readAll(), x = inputs(F); return x.bad.length || x.asks.length || !(x.I.price > 0) ? [] : PL.run(x.I).levers.map((l) => ({ key: l.key, to: l.to, gain: l.gain, month: l.gainMonth })); } };
}
