// Profit Lens (client/public/tools/profit-lens/list-notes.js), 31 Dec 2026: a seller's notes as messages, a cost for a carton or a batch, an export of
// order lines joined to a supplier's list, the month's advertising and a discount code. Every expected figure was read or worked out by hand; all sellers are made up.
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
type Item = { row: number; name: string; price: number; cost: number | null; orders: number | null; ship?: number; pack?: number; ret?: number };
type Read = { items: Item[]; asks: { key: string }[]; packs: { key: string; n: number; one: number }[]; need?: string[]; span: number | null };
type Part = { rows: string[][]; facts?: Record<string, number | boolean>; unread?: string[]; notes?: boolean; lines?: number; dead?: number };
type Joined = Part & { joined: number; near: string[][]; lost: string[]; extra: string[]; costEx?: boolean; apart?: boolean };
type Sum = { rows: { name: string; perOrder: number; breakEven: number | null; targetPrice: number | null; price: number }[]; month: number; left: number; adEach?: number };
type List = { open: (t: string) => Part; parts: (t: string) => Part[]; combine: (p: Part[], picks: object) => Joined; read: (r: unknown[][], p: object) => Read; run: (i: Item[], b: object, m: number, per?: number) => Sum };
const ctx: Record<string, unknown> = {}; ctx.window = ctx; const dir = "client/public/tools/profit-lens/", load = (f: string) => runInNewContext(readFileSync(dir + f, "utf8"), ctx, { filename: f });
ctx.module = { exports: {} }; load("kit.js"); ctx.DK = (ctx.module as { exports: unknown }).exports; delete ctx.module; for (const f of ["engine.js", "platforms.js", "lens.js", "list-notes.js", "list.js"]) load(f);
const L = ctx.ProfitList as List, N = ctx.ProfitNotes as { packOf: (t: string) => { total: number; n: number | null } | null; digits: (t: string) => string }, plain = <T,>(x: T) => JSON.parse(JSON.stringify(x)) as T;
const base = { comm: 0, pay: 2.2, payFixed: 1, ship: 0, pack: 0, ads: 0, ret: 0, retLoss: 0, target: 20, reg: false, preset: null, custom: false };
const NOTES: [string, string[], Record<string, number | boolean>][] = [
  ["[12/14, 9:02 AM] أم سعود: السلام عليكم\n[12/14, 9:03 AM] أم سعود: ابي اعرف ربحي من البيت\n[12/14, 9:05 AM] أم سعود: كوكيز علبة 12 حبة ابيعها 65، تكلفني اثنين وعشرين ريال\n[12/14, 9:06 AM] أم سعود: كيكة تمر سعرها 120 وتكلفتها خمسة وأربعين\n[12/14, 9:07 AM] أم سعود: معمول كيلو بـ 90، تكلفته 38\n[12/14, 9:09 AM] أم سعود: الاسبوع الاول:\nكوكيز 14\nكيكة تمر 6\nمعمول 9\n[12/21, 9:09 AM] أم سعود: الاسبوع الثاني: كوكيز 18، كيكة تمر 4، معمول 11\n[12/21, 9:10 AM] أم سعود: التغليف 4 ريال لكل طلب والمندوب يدفعه الزبون\n[12/21, 9:11 AM] أم سعود: اعلان سناب 600 بالشهر\n[12/21, 9:12 AM] أم سعود: انا مو مسجلة بالضريبة",
    ["المنتج|السعر|التكلفة|المباع خلال 14 يوم","كوكيز علبة 12 حبة|65|22|32","كيكة تمر|120|45|10","معمول كيلو|90|38|20"], {"ship":0,"month":600,"reg":false,"pack":4}],
  ["عبايات متجري\nعباية سوداء: أبيعها 320 ريال، وتكلفني 140، بعت 25 آخر أسبوعين\nعباية كريمي: أبيعها 350، تكلفني 165، بعت 12\nطرحة: 60 ريال، تكلفتها 18، بعت 70\nالعمولة 2.75% وريال لكل عملية\nالإعلانات 1500 ريال في الشهر\nكود خصم 10% استخدمه 30% من الزباين\nالتوصيل علي 25 ريال للطلب",
    ["المنتج|السعر|التكلفة|المباع خلال 14 يوم","عباية سوداء|320|140|25","عباية كريمي|350|165|12","طرحة|60|18|70"], {"comm":0,"payFixed":1,"month":1500,"codeD":10,"codeS":30,"ship":25,"pay":2.75}],
  ["بسبوسة صينية 80 ريال\nكنافة 95 ريال\nالتكاليف: دفعة البسبوسة 150 ريال تطلع 6 صواني\nالكنافة تكلفني 41\nبعت هالشهر 40 بسبوسة و 22 كنافة",
    ["المنتج|السعر|التكلفة|المباع في الشهر","بسبوسة صينية|80|25|40","كنافة|95|41|22"], {}],
  ["Hi, here are my numbers for the last two weeks\nCandle: I sell it for 55, costs me 19, sold 40\nSoap: sell for 25, costs 8, sold 65\nShipping is 18 an order, packaging 3\nI spend 800 a month on ads\nI'm not VAT registered",
    ["المنتج|السعر|التكلفة|المباع خلال 14 يوم","Candle|55|19|40","Soap|25|8|65"], {"ship":18,"pack":3,"month":800,"reg":false}],
  ["2026/12/01, 10:15 - نورة: هذي مبيعات اول اسبوع\n2026/12/01, 10:15 - نورة: عطر عود ٥ حبات\n2026/12/01, 10:16 - نورة: بخور معمول ١٢\n2026/12/01, 10:16 - نورة: مخلط شرقي ٣\n2026/12/08, 10:15 - نورة: الاسبوع الثاني\n2026/12/08, 10:15 - نورة: عطر عود ٧\n2026/12/08, 10:16 - نورة: بخور معمول ٩\n2026/12/08, 10:16 - نورة: مخلط شرقي ٦\n2026/12/08, 10:20 - نورة: الاسعار: عطر عود ٢٢٠ ، بخور معمول ٨٥ ، مخلط شرقي ١٥٠\n2026/12/08, 10:22 - نورة: التكلفة عطر عود تسعين ريال وبخور معمول ثلاثين والمخلط ستة وستين ونص\n2026/12/08, 10:23 - نورة: شحن سمسا ٢٢ ريال على كل طلب والتغليف ٦\n2026/12/08, 10:24 - نورة: ادفع اعلانات سناب ١٢٠٠ في الشهر\n2026/12/08, 10:25 - نورة: بوابة الدفع ٢٫٢٪ + ١ ريال",
    ["المنتج|السعر|التكلفة|المباع خلال 14 يوم","عطر عود|220|90|12","بخور معمول|85|30|21","مخلط شرقي|150|66.5|9"], {"month":1200,"pay":2.2,"payFixed":1,"ship":22,"pack":6}],
  ["طلبات الأسبوعين\nالسبت: 3 كيك شوكولاتة، 5 دونات\nالأحد: 2 كيك شوكولاتة، 8 دونات، 4 كوكيز\nالاثنين: 6 دونات، 1 كوكيز\nكيك شوكولاتة 110 ريال ودونات 7 ريال وكوكيز 9 ريال\nكيك شوكولاتة يكلفني 48\nدونات تكلفني ريالين وربع\nكوكيز يكلفني ثلاثة ريال\nمو مسجل ضريبة",
    ["المنتج|السعر|التكلفة|المباع خلال 14 يوم","كيك شوكولاتة|110|48|5","دونات|7|2.25|19","كوكيز|9|3|5"], {"reg":false}],
  ["🌸 سوار فضة\nالسعر: 89\nالتكلفة: 34\nانباع: 45\n🌸 خاتم\nالسعر: 59\nالتكلفة: 21.5\nانباع: 60\nالفترة: شهر\nالعمولة 0%\nالتغليف: 5",
    ["المنتج|السعر|التكلفة|المباع في الشهر","🌸 سوار فضة|89|34|45","🌸 خاتم|59|21.5|60"], {"comm":0,"pack":5}],
  ["عسل سدر نص كيلو بعت منه 18 حبة بسعر 140 وعلي ب 75\nعسل طلح نص كيلو بعت منه 11 بسعر 95 وعلي ب 52\nسمن بلدي بعت 9 بسعر 70 وعلي ب 44",
    ["المنتج|السعر|التكلفة|المباع","عسل سدر نص كيلو|140|75|18","عسل طلح نص كيلو|95|52|11","سمن بلدي|70|44|9"], {}],
  ["Sold last month: 30 mugs, 14 posters, 22 stickers\nMugs sell for 45 and cost me twelve\nPosters 60 each, cost 21\nStickers 10, cost two\nDelivery is paid by the customer\nDiscount code 15% used by 20% of orders",
    ["المنتج|السعر|التكلفة|المباع في الشهر","mugs|45|12|30","posters|60|21|14","stickers|10|2|22"], {"ship":0,"codeD":15,"codeS":20}],
  ["[٢:١٥ م، ١٢/٢٠/٢٠٢٦] هند: عندي متجر شموع\n[٢:١٦ م، ١٢/٢٠/٢٠٢٦] هند: شمعة لافندر سعرها ٤٥ وتكلف ١٦ ريال\n[٢:١٦ م، ١٢/٢٠/٢٠٢٦] هند: شمعة عود سعرها ٧٥ وتكلف ثلاثين ريال\n[٢:١٧ م، ١٢/٢٠/٢٠٢٦] هند: طقم هدايا ١٨٠ وتكلفته اثنين وسبعين ريال\n[٢:١٨ م، ١٢/٢٠/٢٠٢٦] هند: طلبات اسبوع ١: لافندر ٢٢ عود ٩ طقم هدايا ٤\n[٢:١٨ م، ١٢/٢٠/٢٠٢٦] هند: طلبات اسبوع ٢: لافندر ١٨ عود ١٢ طقم هدايا ٦\n[٢:١٩ م، ١٢/٢٠/٢٠٢٦] هند: رجع طلبين\n[٢:١٩ م، ١٢/٢٠/٢٠٢٦] هند: اشتراك المتجر ٩٩ ريال شهري",
    ["المنتج|السعر|التكلفة|المباع خلال 14 يوم","شمعة لافندر|45|16|40","شمعة عود|75|30|21","طقم هدايا|180|72|10"], {"fix":99,"ret":2.82}],
  ["تيشيرت قطن - البيع 85 - الشراء 32 - الكمية المباعة 40\nهودي - البيع 160 - الشراء 71 - الكمية المباعة 18\nكاب - البيع 45 - الشراء 14 - الكمية المباعة 55",
    ["المنتج|السعر|التكلفة|المباع","تيشيرت قطن|85|32|40","هودي|160|71|18","كاب|45|14|55"], {}],
  ["سعر التيشيرت 85 وسعر الهودي 160\nالتيشيرت يكلفني 32 والهودي 71 مع الطباعة\nخلال شهر بعت 40 تيشيرت و18 هودي\nالشحن على العميل\nابل باي ومدى 1.5% بدون رسوم ثابتة",
    ["المنتج|السعر|التكلفة|المباع في الشهر","تيشيرت|85|32|40","هودي|160|71|18"], {"ship":0,"pay":1.5}],
  ["Weekly notes\nWeek 1: brownies 12, cheesecake 5\nWeek 2: brownies 15, cheesecake 7\nBrownies box is 75, ingredients about 28\nCheesecake is 130, cost fifty five\nBoxes cost me 5 per order\nSnapchat ads 700 monthly",
    ["المنتج|السعر|التكلفة|المباع خلال 14 يوم","brownies box|75|28|27","cheesecake|130|55|12"], {"pack":5,"month":700}],
  ["١) مبخرة صغيرة: تشتريها ب ٣٨ وتبيعها ب ٩٥، انباع ٢١\n٢) مبخرة كبيرة: تشتريها ب ٧٠ وتبيعها ب ١٦٠، انباع ٨\n٣) فحم: الكرتون ٢٤٠ فيه ٢٤ علبة وتبيع العلبة ب ٢٥، انباع ٦٥",
    ["المنتج|السعر|التكلفة|المباع","مبخرة صغيرة|95|38|21","مبخرة كبيرة|160|70|8","فحم علبة|25|10|65"], {}],
  ["خلاط يدوي السعر ١٤٩ التكلفة ٨٨ ريال\nمفرمة السعر ١٩٩ التكلفة مية وعشرين ريال\nميزان السعر ٥٩ التكلفة سبعة وعشرين ونص\nالمبيعات خلال ١٥ يوم: خلاط ١٤، مفرمة ٩، ميزان ٣٣",
    ["المنتج|السعر|التكلفة|المباع خلال 15 يوم","خلاط يدوي|149|88|14","مفرمة|199|120|9","ميزان|59|27.5|33"], {}],
  ["[12/16/26, 8:40:11 PM] ريم: مساء الخير، هذي ارقام متجر الاكسسوارات\n[12/16/26, 8:41:02 PM] ريم: قلادة اسم (فضة) بعتها ب 95 والقلادة علي ب 41 من المشغل\n[12/16/26, 8:41:40 PM] ريم: اسورة لولو ٥٥ ريال تكلفتها ١٩\n[12/16/26, 8:42:10 PM] ريم: حلق صغير 35 ريال، الدرزن اشتريه ب 132\n[12/16/26, 8:42:55 PM] ريم: المبيعات من 1 الى 15 ديسمبر: القلادة 16 والاسورة 24 والحلق 31\n[12/16/26, 8:43:30 PM] ريم: زي ما قلت لك الحلق يجي مع علبة ب ريالين\n[12/16/26, 8:44:00 PM] ريم: <Media omitted>\n[12/16/26, 8:45:12 PM] ريم: الشحن ريدبوكس 17 ريال وانا اللي ادفعه\n[12/16/26, 8:46:00 PM] ريم: صرفت على اعلان تيك توك 450 خلال الاسبوعين\n[12/16/26, 8:46:31 PM] ريم: رجعوا لي 2 قلادة",
    ["المنتج|السعر|التكلفة|المباع خلال 15 يوم|التغليف|نسبة المرتجع","قلادة اسم (فضة)|95|41|16||12.5%","اسورة لولو|55|19|24||","حلق صغير|35|11|31|2|"], {"month":977.68,"ship":17}],
  ["اليوم سوينا جرد الشهر\nمبخرة خشب:\n سعرها 130\n تكلفتني خمسين ريال خشب و12 ريال حفر\n راح منها 14\nمسبحة:\n سعرها 75\n تكلفتها 28\n راح منها 33\nبوابة الدفع تاخذ 2.5%\nالتوصيل 20 على الزبون",
    ["المنتج|السعر|التكلفة|المباع","مبخرة خشب|130|62|14","مسبحة|75|28|33"], {"pay":2.5,"ship":0}],
  ["Order notes from my phone\nsold 12 tote bags @ 65, 20 keychains @ 18, 7 notebooks @ 42\ntote bag costs 24 to print, keychain 5, notebook 17\nanother 6 tote bags last week\npackaging: 2.5 each order\nInstagram ads were 300 this month\nreturned: 1 notebook",
    ["المنتج|السعر|التكلفة|المباع|نسبة المرتجع","tote bags|65|24|18|","keychains|18|5|20|","notebooks|42|17|7|14.29%"], {"pack":2.5,"month":300}],
  ["الورد:\nباقة صغيرة نبيعها ٧٩ ونشتري وردها ب ٣٠ وتغليفها ٩\nباقة كبيرة نبيعها ١٦٩ ونشتري وردها ب ٧٤ وتغليفها ١٥\nتوصيل الباقة الكبيرة ٣٠ والصغيرة ٢٠\nهالاسبوع بعنا صغيرة ٢٦ وكبيرة ١١\nالسناب ياخذ مني ٥٠ ريال كل يوم",
    ["المنتج|السعر|التكلفة|المباع خلال 7 يوم|التغليف|الشحن","باقة صغيرة|79|30|26|9|20","باقة كبيرة|169|74|11|15|30"], {"month":1520.83}],
  ["عندي مطبخ منزلي ابي احسب ربحي\nورق عنب صحن كبير ب 65 يكلفني تقريبا 27\nسمبوسة 25 حبة ب 40 وتكلفتها 14 ريال ونص\nكبسة نفر 28 والتكلفة 13\nمحاشي مشكلة 85 تكلفتها 36\nنوفمبر كامل:\nورق عنب 34\nسمبوسة 61\nكبسة 47\nمحاشي 19\nالمندوب 15 ريال مني لكل طلب\nعلب وأكياس 2.5 للطلب\nمو مسجلة في الضريبة لأن دخلي بسيط",
    ["المنتج|السعر|التكلفة|المباع في الشهر","ورق عنب صحن كبير|65|27|34","سمبوسة 25|40|14.5|61","كبسة نفر|28|13|47","محاشي مشكلة|85|36|19"], {"ship":15,"pack":2.5,"reg":false}],
  ["[5:12 م، ٢٠٢٦/١٢/١٨] سلمان: شف التكاليف\n[5:12 م، ٢٠٢٦/١٢/١٨] سلمان: جراب ايفون ناخذه ب ٨ ونبيعه ٣٩\n[5:13 م، ٢٠٢٦/١٢/١٨] سلمان: شاحن سيارة ناخذه ب ٢١ ونبيعه ٦٩\n[5:13 م، ٢٠٢٦/١٢/١٨] سلمان: سماعة بلوتوث ناخذها ب ٦٤ ونبيعها ١٤٩\n[5:14 م، ٢٠٢٦/١٢/١٨] سلمان: والمبيعات هالشهر\n[5:14 م، ٢٠٢٦/١٢/١٨] سلمان: ١٢٠ جراب\n[5:14 م، ٢٠٢٦/١٢/١٨] سلمان: ٤٥ شاحن\n[5:15 م، ٢٠٢٦/١٢/١٨] سلمان: ٣٠ سماعة\n[5:16 م، ٢٠٢٦/١٢/١٨] سلمان: الشحن ٢٥ والتغليف ٢ والاعلانات ٣٠٠٠ بالشهر\n[5:17 م، ٢٠٢٦/١٢/١٨] سلمان: سلة تاخذ ٢٫٥٪ وريال\n[5:18 م، ٢٠٢٦/١٢/١٨] سلمان: ومسجلين بالضريبة",
    ["المنتج|السعر|التكلفة|المباع في الشهر","جراب ايفون|39|8|120","شاحن سيارة|69|21|45","سماعة بلوتوث|149|64|30"], {"ship":25,"pack":2,"month":3000,"pay":2.5,"payFixed":1,"reg":true}],
  ["Product list\n1. Rose soap - price SAR 28 - cost SAR 9.5 - sold 55\n2. Lavender soap - price SAR 28 - cost SAR 10 - sold 41\n3. Gift set - price SAR 95 - cost SAR 37 - sold 13\nPeriod: last 30 days\nShipping 19 per order\nPayment fee 2.6% + 1 SAR\nReturns about 4%",
    ["المنتج|السعر|التكلفة|المباع في الشهر","Rose soap|28|9.5|55","Lavender soap|28|10|41","Gift set|95|37|13"], {"ship":19,"pay":2.6,"payFixed":1,"ret":4}],
  ["مشروع القهوة: كيس كولومبي ربع كيلو ابيعه 58 وواقف علي ب 26. كيس اثيوبي ربع كيلو ابيعه 62 وواقف علي ب 29. درب بوكس 10 ظروف ابيعه 45 وواقف علي ب 17.\nبعت الشهر الماضي 38 كولومبي و 52 اثيوبي و 70 درب.",
    ["المنتج|السعر|التكلفة|المباع","كيس كولومبي ربع كيلو|58|26|38","كيس اثيوبي ربع كيلو|62|29|52","درب بوكس 10 ظروف|45|17|70"], {}],
  ["السلام عليكم، عندي متجر عناية بالشعر على زد\nزيت الروزماري: تكلفته علي 18.5 وسعره بالمتجر 59\nشامبو بصل تكلفته 22 وسعره بالمتجر 69\nماسك الكيراتين تكلفته 31 وسعره 99 بس نزلته 85\nمبيعات أسبوعين: 63 زيت، 41 شامبو، 17 ماسك\nسعر الشحن 24 وأنا أتحمله\nكرتون الشحن والملصقات 3.5 للطلب\nإعلانات سناب وتيك توك 2,400 بالشهر\nرسوم الدفع 2.2% + 1 ريال",
    ["المنتج|السعر|التكلفة|المباع خلال 14 يوم","زيت الروزماري|59|18.5|63","شامبو بصل|69|22|41","ماسك الكيراتين|85|31|17"], {"month":2400,"pay":2.2,"payFixed":1,"ship":24,"pack":3.5}],
  ["[20/12/2026, 11:02:33] أبو فهد: يا أخي شوف لي الربح\n[20/12/2026, 11:03:10] أبو فهد: ثوب قطني أبيعه بمية وعشرين وأشتريه بخمسة وخمسين\n[20/12/2026, 11:03:45] أبو فهد: شماغ أبيعه ب 85 وأشتريه بأربعين\n[20/12/2026, 11:04:12] أبو فهد: عقال ب ثلاثين وأشتريه ب 11\n[20/12/2026, 11:05:00] أبو فهد: من بداية الشهر بعت 22 ثوب و 35 شماغ و 48 عقال\n[20/12/2026, 11:05:40] أبو فهد: ما عندي شحن كله من المحل\n[20/12/2026, 11:06:02] أبو فهد: إيجار المحل 3500",
    ["المنتج|السعر|التكلفة|المباع","ثوب قطني|120|55|22","شماغ|85|40|35","عقال|30|11|48"], {"fix":3500}],
  ["Numbers for Nov:\n- Hoodie: price 169, cost 74, 31 sold\n- Cap: price 59, cost 17, 44 sold\n- Socks (3 pairs): price 39, cost 12, 80 sold\nShipping: I pay 21 per order\nAds: 1,900\nVAT: not registered",
    ["المنتج|السعر|التكلفة|المباع","Hoodie|169|74|31","Cap|59|17|44","Socks (3 pairs)|39|12|80"], {"ship":21,"month":1900,"reg":false}],
  ["حلا القهوة\nالحبة ب 5 وتكلفني 1.6\nبعت 340 حبة الشهر\nبقلاوة\nالكيلو ب 95 ويكلفني 48\nبعت 26 كيلو الشهر\nتغليف الحلا نص ريال وتغليف البقلاوة 4",
    ["المنتج|السعر|التكلفة|المباع|التغليف","حلا القهوة|5|1.6|340|0.5","بقلاوة|95|48|26|4"], {}],
];
describe("a seller's notes", () => {
  NOTES.forEach(([t, rows, facts], i) => it("reads note " + (i + 1) + ": " + t.split("\n")[0].slice(0, 40), () => {
    const o = L.open(t), f = plain(o.facts || {}); for (const k of ["guess", "twice", "retN"]) delete f[k];
    expect(o.notes).toBe(true); expect(o.rows.map((r) => r.join("|"))).toEqual(rows); expect(f).toEqual(facts); expect(o.unread).toEqual([]);
  }));
  it("shows a line it does not understand and counts nothing from it", () => { const o = L.open("كيك سعره 100 وتكلفته 40 بعت 10\nمعمول سعره 70 وتكلفته 25 بعت 8\nالسلسلة تكلفني 20"); expect(o.unread).toEqual(["السلسلة تكلفني 20"]); expect(o.rows.slice(1).map((r) => r.join("|"))).toEqual(["كيك|100|40|10", "معمول|70|25|8"]); });
  it("leaves tables with headings and bare lists as they were", () => { expect(L.open("المنتج,السعر,التكلفة,المباع\nعسل,90,45,20").notes).toBeUndefined(); expect(L.open("عسل، 90، 45، 20\nتمر، 60، 30، 15").notes).toBeUndefined(); });
  it("turns numbers in words into figures", () => { for (const [a, b] of [["تكلفني خمسة وعشرين ريال", "25"], ["ستة وستين ونص", "66.5"], ["مية وعشرين", "120"], ["ريالين وربع", "2.25"], ["ثلاثمية وخمسين", "350"], ["fifty five", "55"], ["ألف وميتين", "1200"], ["الفين وخمسمية", "2500"], ["ثلاثة آلاف", "3000"]]) expect((/\d+(?:\.\d+)?/.exec(N.digits(a)) || [])[0], a).toBe(b); });
});
describe("a cost for more than one piece", () => {
  it("is read in the ways sellers write it", () => { const P: [string, [number, number | null] | null][] = [["264 الكرتون (12 حبة)", [264, 12]], ["264 ريال للكرتون 12 حبة", [264, 12]], ["كرتون 24 بـ 180", [180, 24]], ["60 for a batch of 24", [60, 24]], ["90 للدرزن", [90, 12]], ["300 الكرتون", [300, null]], ["SAR 96 per case of 8", [96, 8]], ["12 حبة بـ 264", [264, 12]], ["264", null], ["22 (كان 24)", null], ["35%", null], ["140 / kg", null]]; for (const [t, w] of P) { const x = N.packOf(t); expect(x && [x.total, x.n], t).toEqual(w); } });
  it("is shared among what is sold out of it, and the seller can change how many", () => { const T = "المنتج\tالسعر\tالتكلفة\tالمباع\nكوب\t39\t264 الكرتون (12 حبة)\t40\nطقم فناجين 6 قطع\t80\t240 الكرتون (24 قطعة)\t12"; const rows = L.open(T).rows; expect(L.read(rows, {}).items.map((i) => i.cost)).toEqual([22, 60]); expect(L.read(rows, { "pk:3": 24 }).items.map((i) => i.cost)).toEqual([22, 10]); });
  it("takes how many from a column of its own", () => { const r = L.read(L.open("المنتج,السعر,تكلفة الكرتون,الحبات بالكرتون,طلبات الشهر\nعصير,6,48,12,200\nماء,2,18,40,500").rows, {}); expect(r.asks).toEqual([]); expect(r.items.map((i) => i.cost)).toEqual([4, 0.45]); });
  it("asks when a count stands beside a cost that does not say carton", () => { const rows = L.open("المنتج,السعر,التكلفة,الحبات بالكرتون,طلبات الشهر\nعصير,6,48,12,200").rows; expect(L.read(rows, {}).asks.map((a) => a.key)).toEqual(["inpack?"]); expect(L.read(rows, { "inpack?": "pack" }).items[0].cost).toBe(4); expect(L.read(rows, { "inpack?": "one" }).items[0].cost).toBe(48); });
});
describe("a column of yes and no", () => {
  const rows = L.open("المنتج\tالسعر\tالتكلفة\tالمباع\tشحن مجاني\nكوب\t39\t22\t40\tنعم\nملعقة\t15\t6\t30\tلا").rows;
  it("is never an amount: who pays the rest is asked", () => { expect(L.read(rows, {}).asks.map((a) => a.key)).toEqual(["free?"]); expect(L.read(rows, { "free?": "yes" }).items.map((i) => i.ship)).toEqual([undefined, 0]); expect(L.read(rows, { "free?": "all" }).items.map((i) => i.ship)).toEqual([undefined, undefined]); });
  it("leaves a column of amounts under the same heading as it was", () => { expect(L.read(L.open("المنتج\tالسعر\tالتكلفة\tالمباع\tشحن مجاني\nكوب\t39\t22\t40\t18\nملعقة\t15\t6\t30\t0").rows, {}).items.map((i) => i.ship)).toEqual([18, 0]); });
});
describe("sales and a supplier's list", () => {
  const SALES = "رقم الطلب\tالتاريخ\tالمنتج\tالكمية\tسعر الوحدة\tالحالة\n1001\t2026-12-01\tعباية سوداء\t1\t320\tمكتمل\n1001\t2026-12-01\tطرحة شيفون\t2\t60\tمكتمل\n1002\t2026-12-05\tعباية سوداء\t1\t320\tملغي\n1003\t2026-12-09\tعباية كريمي\t1\t350\tمكتمل\n1004\t2026-12-14\tطرحة شيفون\t3\t60\tمكتمل";
  const COSTS = "قائمة أسعار المورد - الأسعار غير شاملة ضريبة القيمة المضافة\nالصنف\tسعر الجملة\tالوحدة\nعبايه سودا\t140\tحبة\nعباية لون كريمي\t165\tحبة\nطرحة شيفون\t216\tكرتون 12 حبة\nشنطة\t70\tحبة";
  it("adds order lines up by product, without the cancelled", () => { const o = L.open(SALES); expect(o.rows.map((r) => r.join("|"))).toEqual(["المنتج|السعر|المباع خلال 14 يوم", "عباية سوداء|320|1", "طرحة شيفون|60|5", "عباية كريمي|350|1"]); expect([o.lines, o.dead]).toEqual([5, 1]); });
  it("joins the two, in one paste or two, whichever comes first", () => { for (const p of [L.parts(SALES + "\n\n" + COSTS), [L.open(SALES), L.open(COSTS)], [L.open(COSTS), L.open(SALES)]]) { const c = L.combine(p, {}); expect(c.joined).toBe(1); expect(c.costEx).toBe(true); expect(plain(c.extra)).toEqual(["شنطة"]); expect(L.read(c.rows, {}).items.map((i) => [i.name, i.price, i.cost, i.orders])).toEqual([["عباية سوداء", 320, 140, 1], ["طرحة شيفون", 60, 18, 5], ["عباية كريمي", 350, 165, 1]]); } });
  it("parts a pair the seller says is wrong", () => { const c = L.combine([L.open(SALES), L.open(COSTS)], { "j:عباية سوداء": "no" }); expect(plain(c.near).map((x) => x[0])).toEqual(["عباية كريمي"]); expect(L.read(c.rows, {}).items.map((i) => i.cost)).toEqual([null, 18, 165]); });
  it("says when the two share nothing", () => { const c = L.combine([L.open(SALES), L.open("الصنف,التكلفة\nمكنسة,40\nمروحة,90")], {}); expect(c.joined).toBe(0); expect(c.apart).toBe(true); });
});
describe("the month's advertising and a discount code", () => {
  const items = [{ row: 2, name: "a", price: 320, cost: 140, orders: 25 }, { row: 3, name: "b", price: 60, cost: 18, orders: 70 }] as Item[];
  it("agrees with a formula of its own", () => {
    for (const reg of [false, true]) for (const per of [1, 2]) for (const ret of [0, 6]) {
      const S = L.run(items, { ...base, ship: 25, ret, reg, adMonth: 1500, codeD: 10, codeS: 30, fixMonth: 99 }, 0.5, per), u = reg ? 1.15 : 1, v = reg ? 1 : 1.15, ad = 1500 / (95 / 0.5 / per); let month = 0;
      expect(S.adEach).toBeCloseTo(ad, 9);
      for (const it of items) { const P = it.price * (1 - 0.1 * 0.3), lost = (25 + ad) / u / per + 1 * v / per, one = (1 - ret / 100) * (P / u - it.cost! / u - P * 0.022 * v - lost) - ret / 100 * lost; expect(S.rows.find((x) => x.name === it.name)!.perOrder).toBeCloseTo(one, 7); month += one * it.orders! / 0.5; }
      expect(S.month).toBeCloseTo(month, 5); expect(S.left).toBeCloseTo(month - 99, 5);
      for (const x of S.rows) { const back = L.run([{ ...items.find((i) => i.name === x.name)!, price: x.breakEven! }, ...items.filter((i) => i.name !== x.name)], { ...base, ship: 25, ret, reg, adMonth: 1500, codeD: 10, codeS: 30 }, 0.5, per); expect(back.rows.find((y) => y.name === x.name)!.perOrder).toBeCloseTo(0, 6); }
    }
  });
  it("lets one product have its own shipping, packaging and cost", () => { const r = L.read([["المنتج", "السعر", "التكلفة", "المباع"], ["a", "50", "", "4"]], { "own:ship:2": 0, "own:pack:2": 7, "own:cost:2": 12 }); expect([r.items[0].ship, r.items[0].pack, r.items[0].cost]).toEqual([0, 7, 12]); });
});
