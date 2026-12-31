/* Smart Compare engine — reads supplier quotes, lines up the same item across suppliers,
   normalises units and VAT, and works out the best way to buy.
   Pure functions: runs in Node for tests (require) and in the browser (window.SmartCompareEngine).
   Nothing here talks to a network. All money is SAR; VAT rate is a fraction (0.15). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./kit.js'));
  else root.SmartCompareEngine = factory(root.DK);
})(typeof window !== 'undefined' ? window : globalThis, function (DK) {
  'use strict';
  var VAT = 0.15;

  /* ------------------------------------------------------------------ words */
  // Canonical tokens: English and Arabic spellings of the same thing fold to one word.
  var SYN = {};
  function syn(canon, list) { list.split('|').forEach(function (w) { SYN[w] = canon; }); SYN[canon] = canon; }
  // units and measures
  syn('كجم', 'kg|kgs|kilo|kilos|كغ|كلغ|كيلو|كيلوغرام|كيلوجرام|كجم');
  syn('جم', 'g|gr|gm|gram|grams|غم|غرام|جرام|جم');
  syn('لتر', 'ltr|liter|litre|liters|litres|لتر|لترات|ليتر');
  syn('مل', 'ml|ملل|مللتر|ملي');
  syn('متر', 'meter|metre|meters|metres|mtr|متر|امتار');
  syn('مم', 'mm|ملم|مليمتر|ملي متر');
  syn('سم', 'cm|سنتي|سنتيمتر|سنتم');
  syn('بوصه', 'inch|inches|in|انش|انشات|بوصات');
  syn('واط', 'w|watt|watts|وات');
  syn('طن', 'ton|tons|tonne|tonnes|اطنان');
  syn('مترمربع', 'sqm|m²|مربع');
  syn('مترمكعب', 'cbm|m³|مكعب');
  // containers / selling units (ignored when matching names, used for unit maths)
  syn('كيس', 'bag|bags|sack|sacks|اكياس|شوال');
  syn('كرتون', 'carton|cartons|ctn|ctns|كراتين|كرتونه');
  syn('علبه', 'box|boxes|can|cans|tin|tins|علب');
  syn('باكيت', 'pack|packs|packet|packets|pkt|بكت|باكت|باكو|ربطه');
  syn('سطل', 'pail|pails|bucket|buckets|جالون|جالونات|سطول|جردل|gallon');
  syn('لفه', 'roll|rolls|coil|coils|رول|رولات|لفائف|لفات');
  syn('لوح', 'sheet|sheets|panel|panels|الواح');
  syn('حبه', 'pc|pcs|piece|pieces|each|ea|unit|units|nos|no|قطعه|قطع|حبات|حبه|عدد');
  syn('درزن', 'dozen|dz|doz|دسته|درزينه');
  syn('صندوق', 'crate|crates|case|cases|صناديق|كفر');
  syn('طقم', 'set|sets|اطقم');
  syn('برميل', 'drum|drums|barrel|barrels|براميل');
  syn('صحن', 'tray|trays|صحون');
  // building and fit-out
  syn('اسمنت', 'cement|اسمنت|اسمنتي|اسمنتيه|concrete|خرساني|خرسانه');
  syn('مقاوم', 'resistant|src|srb|مقاومه');
  syn('رمل', 'sand|رمال');
  syn('مغسول', 'washed|مغسوله');
  syn('ناعم', 'fine|ناعمه');
  syn('حديد', 'rebar|rebars|steel|iron|حديد');
  syn('تسليح', 'reinforcement|reinforcing|تسليح');
  syn('بلوك', 'block|blocks|بلك|بلوكه|بلوكات|طوب|بلوك');
  syn('بلاط', 'tile|tiles|بلاطه|tiling');
  syn('بورسلين', 'porcelain|بورسلان|بورسلين');
  syn('سيراميك', 'ceramic|ceramics|سراميك');
  syn('لاصق', 'adhesive|adhesives|glue|غراء|لاصق|لاصقه');
  syn('دهان', 'paint|paints|بويه|بويا|صبغ|دهانات');
  syn('داخلي', 'interior|internal|indoor|داخلي');
  syn('خارجي', 'exterior|external|outdoor|خارجي');
  syn('ابيض', 'white|بيضاء|بيضا|بيضه|ابيض');
  syn('احمر', 'red|حمراء|حمرا');
  syn('اصفر', 'yellow|صفراء');
  syn('اخضر', 'green|خضراء');
  syn('اسود', 'black|سوداء');
  syn('معجون', 'putty|paste|معجون');
  syn('جدار', 'wall|walls|جدران|حوائط|حائط');
  syn('سلك', 'wire|wires|cable|cables|اسلاك|كيبل|كابل|كابلات|كيبلات');
  syn('كهرباء', 'electric|electrical|كهربا|كهربائي|كهربائيه');
  syn('مفتاح', 'switch|switches|مفاتيح');
  syn('اناره', 'light|lighting|lights|ضوء|انوار');
  syn('مفرد', 'single|1gang|مفرده');
  syn('ماسوره', 'pipe|pipes|مواسير|انبوب|انابيب|بايب|ماسوره');
  syn('عزل', 'insulation|عازل|عزل');
  syn('عزل مائي', 'waterproofing|waterproof');
  syn('مائي', 'water|مائي|مائيه|ماء|مويه');
  syn('غشاء', 'membrane|membranes|غشاء');
  syn('جبس', 'gypsum|جبسن|جبسوم|جبس');
  syn('بورد', 'board|boards|بورد');
  syn('led', 'ليد');
  syn('كشاف', 'downlight|downlights|spot|spotlight|spotlights|سبوت|سبوتات|كشافات|سبوت لايت');
  syn('سقف', 'ceiling|سقفي|سقفيه|سقف');
  syn('سيليكون', 'silicone|silicon|سليكون|سيليكون');
  syn('شفاف', 'clear|transparent|شفافه');
  // restaurant supplies
  syn('ارز', 'rice|رز|ارز');
  syn('بسمتي', 'basmati|بسمتى');
  syn('زيت', 'oil|زيوت');
  syn('قلي', 'frying|fry|للقلي');
  syn('دوار', 'sunflower');
  syn('دجاج', 'chicken|فراخ|دجاج');
  syn('مجمد', 'frozen|مثلج|مجمده');
  syn('صدور', 'breast|breasts|صدر');
  syn('طماطم', 'tomato|tomatoes|بندوره|طماطم');
  syn('بصل', 'onion|onions');
  syn('بطاطس', 'potato|potatoes|بطاطا|fries|بطاطس');
  syn('جبن', 'cheese|جبنه|اجبان');
  syn('موزاريلا', 'mozzarella|موتزاريلا|موزريلا|موزاريلا');
  syn('دقيق', 'flour|طحين|دقيق');
  syn('سكر', 'sugar');
  syn('كوب', 'cup|cups|اكواب|كاسات|كاس');
  syn('ورق', 'paper|ورقي|ورقيه|كرتوني');
  syn('مناديل', 'napkin|napkins|tissue|tissues|منديل|مناديل');
  syn('قفاز', 'glove|gloves|قفازات|جوانتي|جوانتيات');
  syn('نايلون', 'nylon'); syn('نيتريل', 'nitrile|نيترايل|نايتريل|نتريل'); syn('فينيل', 'vinyl'); syn('لاتكس', 'latex');
  syn('سفري', 'takeaway|takeout|سفري');
  syn('علب_طعام', 'container|containers');
  syn('صلصه', 'sauce|كاتشب|ketchup');
  syn('حليب', 'milk|لبن');
  syn('بيض', 'eggs|egg|بيض');
  syn('اونص', 'oz|ounce|ounces');
  // offices, shops, clinics and homes (31 Dec 2026): what buyers outside building and restaurants compare
  syn('كرسي', 'chair|chairs|كراسي|كرسى|seat|seats|مقعد|مقاعد'); syn('مكتب', 'desk|desks|مكاتب|workstation'); syn('طاوله', 'table|tables|طاولات|ترابيزه');
  syn('خزانه', 'cabinet|cabinets|cupboard|دولاب|دواليب|خزائن|خزاين|كبت|كبتات|wardrobe|locker|lockers'); syn('ملف', 'file|files|filing|ملفات'); syn('درج', 'drawer|drawers|ادراج|دروج|جارور|جوارير');
  syn('رف', 'shelf|shelves|shelving|rack|racks|رفوف|ارفف'); syn('اجتماعات', 'meeting|conference|اجتماع'); syn('انتظار', 'waiting|visitor|visitors|زوار'); syn('موظف', 'staff|employee|موظفين');
  syn('شبكي', 'mesh|شبك'); syn('مسند', 'headrest|backrest|سناده|سنادات|مساند'); syn('راس', 'head|الراس'); syn('جلد', 'leather|جلدي|جلديه'); syn('خشب', 'wood|wooden|خشبي|خشبيه'); syn('معدن', 'metal|metallic|معدني|معدنيه');
  syn('زجاج', 'glass|زجاجي|زجاجيه'); syn('كنبه', 'sofa|sofas|couch|كنب|كنبات|اريكه'); syn('سرير', 'bed|beds|اسره'); syn('مرتبه', 'mattress|mattresses|مراتب'); syn('ستاره', 'curtain|curtains|blind|blinds|ستائر|ستاير');
  syn('طابعه', 'printer|printers|طابعات'); syn('حبر', 'toner|ink|cartridge|cartridges|احبار|خرطوشه'); syn('شاشه', 'monitor|monitors|screen|screens|display|شاشات'); syn('لابتوب', 'laptop|laptops|notebook|محمول|لابتوبات');
  syn('حاسوب', 'computer|computers|desktop|كمبيوتر|كمبيوترات'); syn('لوحه مفاتيح', 'keyboard|keyboards|كيبورد'); syn('ماوس', 'mouse|فاره'); syn('كاميرا', 'camera|cameras|كاميرات'); syn('جهاز', 'device|devices|machine|machines|unit_dev|اجهزه|مكينه|ماكينه|مكائن');
  syn('راوتر', 'router|routers'); syn('بطاريه', 'battery|batteries|بطاريات'); syn('شاحن', 'charger|chargers|شواحن'); syn('هاتف', 'phone|phones|telephone|جوال|جوالات|هواتف');
  syn('مكيف', 'ac|aircon|airconditioner|conditioner|conditioners|مكيفات|تكييف'); syn('سبليت', 'split|اسبليت|سبلت'); syn('شباك', 'window|نافذه|شبابيك'); syn('مروحه', 'fan|fans|مراوح'); syn('ثلاجه', 'fridge|refrigerator|chiller|ثلاجات|براد'); syn('فريزر', 'freezer|freezers|مجمده_جهاز');
  syn('غساله', 'washer|washing|غسالات'); syn('فرن', 'oven|ovens|افران'); syn('باب', 'door|doors|ابواب'); syn('قفل', 'lock|locks|اقفال'); syn('مضخه', 'pump|pumps|مضخات|دينمو'); syn('خزان', 'tank|tanks|خزانات');
  syn('منظف', 'cleaner|detergent|منظفات'); syn('صابون', 'soap'); syn('ماء', 'water|مياه'); syn('ماوس', 'mouse|mice'); syn('عصاره', 'wringer|بعصاره'); syn('كلور', 'bleach|chlorine|مبيض|كلوركس|clorox'); syn('معقم', 'sanitizer|disinfectant|معقمات|تعقيم'); syn('كمامه', 'mask|masks|كمامات'); syn('نفايات', 'rubbish|refuse|garbage|trash|waste|زباله|قمامه');
  syn('قلم', 'pen|pens|اقلام'); syn('دفتر', 'notebooks|book|books|دفاتر'); syn('قميص', 'shirt|shirts|تيشيرت|tshirt|قمصان'); syn('حذاء', 'shoe|shoes|boot|boots|احذيه'); syn('خوذه', 'helmet|helmets|خوذ|خوذات'); syn('سلامه', 'safety');
  syn('قهوه', 'coffee|بن|کافی'); syn('محمص', 'roasted|محمصه|تحميص'); syn('غطاء', 'lid|lids|اغطيه|غطيان|cover|covers|ڈھکن'); syn('شراب', 'syrup|syrups|سيرب|سيروب|شیرہ'); syn('شاي', 'tea|چائے'); syn('عصير', 'juice|عصائر|جوس'); syn('شوكه', 'fork|forks|شوك'); syn('ملعقه', 'spoon|spoons|ملاعق'); syn('صحن_اكل', 'plate|plates|اطباق|طبق');
  syn('جاكيت', 'jacket|jackets|جاكيتات|جیکٹ'); syn('ستره', 'vest|vests|صديري|سترات|فيست'); syn('سلامه', 'سيفتي|حفاظتی'); syn('حذاء', 'جزمه|جزم|جوتے'); syn('بولو', 'polo'); syn('شعار', 'logo|لوقو|لوجو'); syn('تطريز', 'embroidery|embroidered|مطرز|مطرزه'); syn('شتوي', 'winter|شتويه'); syn('حراسه', 'security|guard|امن'); syn('عاكس', 'reflective|hivis|عاكسه|فسفوري|فسفوريه'); syn('قميص', 'بلوزه|بلايز|تيشيرتات');
  syn('اطار', 'tyre|tyres|tire|tires|كفرات_سياره|اطارات'); syn('سياره', 'car|cars|سيارات|گاڑی'); syn('سماعه_طبيب', 'stethoscope'); syn('خيمه', 'tent|tents|خيام|خيم'); syn('كره', 'ball|balls|football|كرات'); syn('بروشور', 'brochure|brochures|بروشورات|flyer|flyers|فلاير'); syn('رول_اب', 'rollup|banner|بنر|بانر|ستاند'); syn('دريل', 'drill|drills|مثقاب'); syn('حفاض', 'diaper|diapers|حفاضات|حفائض'); syn('عسل', 'honey|شہد'); syn('تمر', 'dates|تمور|کھجور'); syn('شاش', 'gauze'); syn('كحول', 'alcohol'); syn('راوتر', 'روتر'); syn('برغي', 'screw|screws|براغي|مسمار|مسامير');
  syn('حريق', 'fire|حرائق'); syn('بودره', 'powder|مسحوق'); syn('زي', 'uniform|uniforms|يونيفورم'); syn('سائل', 'liquid|سائله');
  syn('مكنسه', 'vacuum|hoover|مكانس|ہوور'); syn('عربه', 'trolley|trolleys|cart|carts|عربات|عربيه|ٹرالی'); syn('تنظيف', 'cleaning|نظافه|janitor|janitorial|صفائی'); syn('ارضيات', 'floor|floors|flooring|ارضيه|فرش'); syn('ممسحه', 'mop|mops|مماسح|پوچا'); syn('سله', 'bin|bins|basket|سلال|سلات');
  syn('سخان', 'heater|heaters|سخانات|geyser|گیزر'); syn('جدول', 'table_chart'); syn('سبوره', 'whiteboard|whiteboards|سبورات'); syn('بروجكتر', 'projector|projectors|بروجيكتور|بروجكتور|داتاشو|پروجیکٹر'); syn('طفايه', 'extinguisher|extinguishers|طفايات'); syn('سماعه', 'headset|headsets|headphone|headphones|speaker|speakers|سماعات');
  syn('ليزر', 'laser|لیزر'); syn('نفث', 'inkjet'); syn('احادي', 'mono|monochrome'); syn('ملون', 'coloured|colored|ملونه|رنگین'); syn('رزمه', 'ream|reams|رزم|رزمات|ريم|ریم'); syn('جيجا', 'gb|gigabyte|جيجابايت|قيقا|گیگا');
  syn('كبير', 'large|big|كبيره'); syn('صغير', 'small|صغيره'); syn('وسط', 'medium|متوسط'); syn('بني', 'brown|بنيه'); syn('رمادي', 'grey|gray|رماديه'); syn('ازرق', 'blue|زرقاء');
  // what other trades buy, Arabic and English side by side; a word already read above keeps its meaning
  ('سجاده=mat|mats|rug|rugs|carpet|سجاد|حصيره|حصيرات;يوغا=yoga|يوجا;دمبل=dumbbell|dumbbells|دمبلز|دمبلات|دامبل;سير=treadmill|treadmills|تريدميل;زوج=pair|pairs|ازواج;منشفه=towel|towels|مناشف|فوطه|فوط;حبل=rope|ropes|حبال;دراجه=bike|bikes|bicycle|bicycles|دراجات;زبده=butter|زبد;كاكاو=cocoa|cacao;طحين=;خميره=yeast;فانيلا=vanilla|فانيليا;كريمه=cream|قشطه|كريما;عسل=honey;تمر=dates|تمور;ملح=salt;فلفل=pepper;ليمون=lemon|lemons;برتقال=orange|oranges;عصير=juice|juices|عصائر;لحم=meat|beef|لحوم;سمك=fish|اسماك;روبيان=shrimp|shrimps|جمبري|prawns;خبز=bread|بريد|صامولي;جزر=carrot|carrots;خيار=cucumber|cucumbers;خس=lettuce;ثوم=garlic;معكرونه=pasta|macaroni|مكرونه|سباغيتي|spaghetti;عدس=lentil|lentils;فول=beans|فاصوليا;مكسرات=nuts;لوز=almond|almonds;فستق=pistachio|pistachios;كاجو=cashew|cashews;زعفران=saffron;هيل=cardamom|هال;بهارات=spice|spices|توابل;شوكولاته=chocolate|chocolates|شوكولا|شكولاته;بسكويت=biscuit|biscuits|cookies|كوكيز;كيك=cake|cakes|كيكه;قشه=straw|straws|شفاطات|مصاصات|مصاصه;ملعقه=spoon|spoons|ملاعق;شوكه=fork|forks|شوك;سكين=knife|knives|سكاكين;طبق=plate|plates|dish|dishes|اطباق;قصدير=foil|aluminium_foil;مغلف=envelope|envelopes|ظرف|ظروف|اظرف;مقص=scissors|مقصات;دباسه=stapler|staplers|دباسات;لاصقات=sticker|stickers|label|labels|ستيكر|ستيكرات|ملصق|ملصقات;شريط=tape|tapes|اشرطه;حاسبه=calculator|calculators;تقويم=calendar|calendars;سماعه=headset|headsets|headphone|headphones|speaker|speakers|سماعات;كابل_شبكه=ethernet;قرص=disk|drive|hdd|ssd_drive;فلاش=usb_flash|flash;حامل=stand|stands|holder|holders|حوامل;ميزان=scale|scales|موازين;خلاط=mixer|mixers|blender|blenders|خلاطات|عجانه|عجانات;ماكينه=machine|machines|مكينه|مكائن|ماكينات;صينيه=trays_pan|صواني;قدر=pot|pots|قدور|حلل;موقد=stove|stoves|cooker|بوتاجاز;مجمده=freezer|freezers|فريزر|فريزرات|مجمدات;غلايه=kettle|kettles|غلايات;مصباح=bulb|bulbs|lamp|lamps|لمبه|لمبات|مصابيح;مولد=generator|generators|مولدات;مفك=screwdriver|screwdrivers|مفكات;مطرقه=hammer|hammers|شاكوش|مطارق;منشار=saw|saws|مناشير;مثقاب=drill|drills|دريل|دريلات|شنيور;مسمار=nail|nails|مسامير;برغي=screw|screws|bolt|bolts|براغي;سلم=ladder|ladders|سلالم;صمام=valve|valves|محبس|محابس|صمامات;فلتر=filter|filters|فلاتر;خرطوم=hose|hoses|خراطيم|لي;زيت_محرك=lubricant;شحم=grease;رافعه=jack|lift|رافعات;كفر=;سجل=register;شتله=seedling|seedlings|plant|plants|نبات|نباتات|شتلات|شتول;سماد=fertilizer|fertiliser|اسمده|compost;تربه=soil|تراب;بذور=seed|seeds|بذره;رشاش=sprinkler|sprinklers|رشاشات;عشب=grass|turf|نجيل|نجيله;زهور=flower|flowers|ورد|ورود|زهره;مزهريه=vase|vases|مزهريات;شمعه=candle|candles|شموع|شمع;بالون=balloon|balloons|بالونات;هديه=gift|gifts|هدايا;بطانيه=blanket|blankets|بطانيات;مخده=pillow|pillows|مخدات|وساده|وسائد|وسادات;شرشف=bedsheet|bedsheets|شراشف|مفرش|مفارش;بنطال=trousers|pants|بناطيل|بنطلون;فستان=dress|dresses|فساتين;عبايه=abaya|abayas|عباءه|عبايات|عباءات;قماش=fabric|fabrics|cloth|اقمشه;حقيبه=backpack|backpacks|handbag|handbags|شنطه|شنط|حقائب;قبعه=cap|caps|hat|hats|كاب|قبعات;نظاره=goggles|glasses|نظارات;جوارب=socks|شراب_قدم;بخاخ=spray|sprayer|sprayers|بخاخات;محقنه=syringe|syringes|حقنه|حقن|سرنجه|سرنجات;ضماد=bandage|bandages|ضمادات;شاش=gauze;قطن=;كحول=alcohol;ميزان_حراره=thermometer|thermometers|ترمومتر;مقياس_ضغط=bp_monitor;كرسي_متحرك=wheelchair|wheelchairs;لعبه=toy|toys|العاب|لعب;كتاب=كتب;سبوره_ذكيه=smartboard;طباشير=chalk;الوان=crayon|crayons|colours|colors;صمغ=glue_stick;مسرح=stage|منصه;ميكروفون=microphone|microphones|mic|mics|مايك|مايكات|ميكروفونات;كيبل=;شاشه_عرض=;بنر=banner|banners|لافته|لافتات;بروشور=brochure|brochures|بروشورات|flyer|flyers|فلاير|مطويه|مطويات;بطاقه=card|cards|كرت|كروت|بطاقات;ختم=stamp|stamps|اختام;درع=trophy|trophies|shield|دروع;علم=flag|flags|اعلام;ضيافه=catering|بوفيه|buffet;وجبه=meal|meals|وجبات;ساندويتش=sandwich|sandwiches|سندويتش|سندويتشات|ساندويتشات;سلطه=salad|salads|سلطات;غرفه=room|rooms|غرف;تركيب=installation|install|fixing;صيانه=maintenance|service;نقل_اثاث=moving;فحص=inspection|testing|اختبار;تدريب=training|دوره|دورات|course|courses;ترجمه=translation;تصميم=design|designs|تصاميم;طباعه=printing;غسيل=laundry;مبيد=pesticide|insecticide|مبيدات;ملمع=polish|polisher|ملمعات;اسفنج=sponge|sponges|اسفنجه|اسفنجات|ليفه|ليف;فرشاه=brush|brushes|فرشه|فرش_دهان|فراشي;مكنسه_يدويه=broom|brooms;معطر=freshener|fresheners|perfume|perfumes|عطر|عطور|معطرات;بخور=incense|oud|عود;شامبو=shampoo|shampoos;كريم=lotion|كريمات;كوابح=brake|brakes|فرامل|فحمات;بواجي=spark;اضاءه=lighting|انارات;خشب_رقائقي=plywood|ابلكاش;زاويه=angle|angles|زوايا;صفيح=;طوب=brick|bricks;حصى=gravel|aggregate|بحص|كنكري;سياج=fence|fences|شبك_سياج|اسوار;بوابه=gate|gates|بوابات;عازل=insulation|insulator|عوازل;مرايا=mirror|mirrors|مرايه|مراه;مغسله=sink|basin|washbasin|مغاسل;حنفيه=faucet|faucets|tap|taps|mixer_tap|حنفيات|صنبور|صنابير;دش=shower|showers;مرحاض=toilet|toilets').split(';').forEach(function (p) { var k = p.split('='), c = SYN[k[0]] || k[0]; [k[0]].concat(k[1] ? k[1].split('|') : []).forEach(function (w) { if (w && !SYN[w]) SYN[w] = c; }); });
  // Urdu spellings (2026-12-23): registered in folded form, the way tokens() reads them (ئ and آ fold in DK.norm)
  function synU(canon, list) { list.split('|').forEach(function (w) { SYN[DK.norm(w)] = canon; }); }
  synU('كجم', 'کلو|کلوگرام|کلوز'); synU('جم', 'گرام|گرامز'); synU('لتر', 'لیٹر|لیٹرز'); synU('مل', 'ملیلیٹر');
  synU('متر', 'میٹر|میٹرز'); synU('مم', 'ملیمیٹر'); synU('سم', 'سینٹیمیٹر'); synU('بوصه', 'انچ|انچز'); synU('واط', 'واٹ|واٹس'); synU('طن', 'ٹن|ٹنز');
  synU('كيس', 'بوری|بوریاں|تھیلا|تھیلے'); synU('كرتون', 'کارٹن|کارٹنز|کارٹون'); synU('علبه', 'ڈبہ|ڈبے|ڈبا|ڈبی|کین|کینز');
  synU('باكيت', 'پیکٹ|پیکٹس|پیک|پیکس'); synU('سطل', 'بالٹی|بالٹیاں|گیلن'); synU('لفه', 'رول|رولز|کوائل'); synU('لوح', 'شیٹ|شیٹس|پینل|پینلز|تختہ');
  synU('حبه', 'پیس|پیسز|نگ|دانہ|دانے|یونٹ'); synU('درزن', 'درجن'); synU('صندوق', 'کریٹ|کریٹس|پیٹی|پیٹیاں'); synU('طقم', 'سیٹ|سیٹس'); synU('برميل', 'ڈرم|ڈرمز'); synU('صحن', 'ٹرے');
  synU('اسمنت', 'سیمنٹ|کنکریٹ'); synU('مقاوم', 'مزاحم|مزاحمتی|ریزسٹنٹ'); synU('رمل', 'ریت'); synU('مغسول', 'دھلی|دھلا|دھلائی'); synU('ناعم', 'باریک|فائن');
  synU('حديد', 'سریا|سریہ|اسٹیل|لوہا|لوہے'); synU('تسليح', 'ریبار'); synU('بلوك', 'بلاک|بلاکس|اینٹ|اینٹیں'); synU('بلاط', 'ٹائل|ٹائلز|ٹائلیں|ٹائلنگ');
  synU('بورسلين', 'پورسلین|پورسلن'); synU('سيراميك', 'سیرامک|سیرامکس'); synU('لاصق', 'گوند|ایڈہیسو|ایڈہیسیو'); synU('دهان', 'پینٹ|پینٹس|ایملشن');
  synU('داخلي', 'اندرونی|انٹیریئر'); synU('خارجي', 'بیرونی|ایکسٹیریئر'); synU('ابيض', 'سفید'); synU('احمر', 'لال|سرخ'); synU('اصفر', 'پیلا|زرد'); synU('اخضر', 'سبز|ہرا'); synU('اسود', 'کالا|سیاہ');
  synU('معجون', 'پٹی|پیسٹ'); synU('جدار', 'دیوار|دیواریں|وال'); synU('سلك', 'تار|تاریں|کیبل|کیبلز|وائر|وائرنگ'); synU('كهرباء', 'بجلی|الیکٹرک|الیکٹریکل');
  synU('مفتاح', 'سوئچ|سوئچز'); synU('اناره', 'لائٹ|لائٹس|روشنی'); synU('مفرد', 'سنگل'); synU('ماسوره', 'پائپ|پائپس'); synU('عزل', 'انسولیشن|پروفنگ|پروف'); synU('مائي', 'واٹر|پانی');
  synU('غشاء', 'ممبرین|جھلی'); synU('جبس', 'جپسم|جپسن'); synU('بورد', 'بورڈ|بورڈز'); synU('كشاف', 'اسپاٹ|سپاٹ|ڈاؤنلائٹ'); synU('سقف', 'چھت|سیلنگ'); synU('سيليكون', 'سلیکون|سیلیکون');
  synU('شفاف', 'ٹرانسپیرنٹ|کلیئر');
  synU('ارز', 'چاول'); synU('بسمتي', 'باسمتی|بسمتی'); synU('زيت', 'تیل|آئل'); synU('قلي', 'فرائنگ|تلنے'); synU('دجاج', 'چکن|مرغی|مرغ'); synU('مجمد', 'فروزن|منجمد');
  synU('صدور', 'بریسٹ|سینہ|سینے'); synU('طماطم', 'ٹماٹر|ٹماٹو'); synU('بصل', 'پیاز'); synU('بطاطس', 'آلو|فرائز|فرائیز'); synU('جبن', 'پنیر|چیز'); synU('موزاريلا', 'موزریلا|موزاریلا');
  synU('دقيق', 'آٹا|میدہ|فلور'); synU('سكر', 'چینی|شکر'); synU('كوب', 'کپ|کپس|گلاس'); synU('ورق', 'کاغذ|کاغذی|پیپر'); synU('مناديل', 'نیپکن|نیپکنز|ٹشو|ٹشوز');
  synU('قفاز', 'دستانے|دستانہ|گلوز'); synU('نيتريل', 'نائٹرائل|نائٹریل'); synU('فينيل', 'وینائل'); synU('علب_طعام', 'کنٹینر|کنٹینرز'); synU('صلصه', 'ساس|کیچپ|چٹنی'); synU('حليب', 'دودھ'); synU('بيض', 'انڈے|انڈا|انڈہ');
  synU('اونص', 'اونس');
  // filler words that do not identify an item
  var STOP = {}, STOP_SRC =   ('disposable|disposables|استعمال|للاستعمال|استخدام|للاستخدام|مره|واحده|احادي_الاستعمال|of|the|and|for|with|x|نوع|مقاس|size|type|grade|class|درجه|اولى|اول|first|1st|ممتاز|ممتازه|premium|quality|جوده|عاليه|high|' +
    'و|من|في|مع|على|ل|حجم|وزن|طول|عرض|model|brand|ماركه|اصلي|original|new|جديد|std|standard|قياسي|طازج|طازجه|fresh|' +
    'کا|کی|کے|اور|میں|سے|پر|والا|والی|والے|قسم|سائز|معیاری|اعلیٰ|اعلی|درجہ|تازہ|نیا|نئی|نئے|اصلی|برانڈ|ماڈل|فی|برائے|لیے|کیلئے|پہلا|اول|ہوئی|ہوا|ہوئے');
  var CONTAINERS = { 'كيس': 1, 'كرتون': 1, 'علبه': 1, 'باكيت': 1, 'سطل': 1, 'لفه': 1, 'لوح': 1, 'حبه': 1, 'درزن': 1, 'صندوق': 1, 'طقم': 1, 'برميل': 1, 'صحن': 1, 'رزمه': 1 };
  var MEASURE = { 'كجم': ['kg', 1], 'جم': ['kg', 0.001], 'طن': ['kg', 1000], 'لتر': ['l', 1], 'مل': ['l', 0.001], 'متر': ['m', 1], 'مترمربع': ['m2', 1], 'مترمكعب': ['m3', 1] };
  var SIZE_UNITS = { 'مم': 1, 'سم': 1, 'بوصه': 1, 'واط': 1, 'ملمربع': 1, 'سممربع': 1, 'gsm': 1, 'جيجا': 1 };
  // what each unit measures: a spec number only matches the same number in the same dimension (4 mm, a length, is never 4 mm², an area)
  var DIM = { 'مم': 'len', 'سم': 'len', 'بوصه': 'len', 'متر': 'len', 'ملمربع': 'area', 'سممربع': 'area', 'مترمربع': 'area', 'مترمكعب': 'vol', 'لتر': 'vol', 'مل': 'vol', 'كجم': 'mass', 'جم': 'mass', 'طن': 'mass', 'واط': 'power', 'gsm': 'gsm', 'جيجا': 'gb' };
  // to one base per dimension (mm, g, ml, mm²), so «2.4 متر» is «240 سم»
  var BASE = { 'مم': 1, 'سم': 10, 'متر': 1000, 'بوصه': 25.4, 'جم': 1, 'كجم': 1000, 'طن': 1e6, 'مل': 1, 'لتر': 1000, 'ملمربع': 1, 'سممربع': 100, 'مترمربع': 1e6, 'gsm': 1, 'جيجا': 1 };
  var AFTER_NUM = { 'م': 'متر', 'm': 'متر', 'ل': 'لتر', 'l': 'لتر', 't': 'طن', 'ط': 'طن', 'ك': 'كجم', 'غ': 'جم', 'ج': 'جم', 'g': 'جم', 'w': 'واط', 'و': 'واط' };

  // printing paper: named by its sheet size, by «تصوير / copy», or by gsm; vine leaves and foil are «ورق» too, and are sold by weight
  var PAPER = /(^|[^a-z\d])a\s?[345](?![\d])|gsm|ورق\s+(?:ال)?(?:تصوير|طباعة|طباعه|طابع)|(?:copy|printing|photocopy)\s*paper/i;
  function prep(s) {
    s = DK.latinDigits(String(s === null || s === undefined ? '' : s)).replace(/٫/g, '.').replace(/٬/g, ',').replace(/[\u200c-\u200f]/g, '').replace(/\u2060/g, ' '); // numreader-ok: item names only, for matching sizes in names; never an amount
    s = s.replace(/بي\s*في\s*سي|بى\s*فى\s*سى/g, ' pvc ').replace(/سبوت\s*لايت/g, ' سبوت ').replace(/دوار\s*(ال)?شمس/g, ' دوار ');
    s = s.replace(/hi(?:gh)?\s*-?\s*vis(?:ibility)?(?![\p{L}])/giu, ' hivis ').replace(/vacuum\s+cleaners?/gi, ' vacuum ').replace(/photo\s*copiers?/gi, ' copier ');
    // a printer or its ink in black alone; the weight of printing paper is a grade, never what a pack weighs; «آي 5» is i5
    if (/طابع|printer|print|حبر|toner|\bink\b|پرنٹر/i.test(s)) s = s.replace(/(?:ال)?[أا]بيض\s*و\s*(?:ال)?[أا]?سود|(?:ال)?[أا]سود\s*و\s*(?:ال)?[أا]بيض|black\s*(?:and|&|\/)\s*white|white\s*(?:and|&|\/)\s*black|(?<![\p{L}])b\s*[\/&]\s*w(?![\p{L}])|[أا]حادي(?:ة)?\s*اللون/giu, ' mono ').replace(/(?<![\p{L}])colou?r(?![\p{L}])/giu, ' ملون ');
    if (PAPER.test(s)) s = s.replace(/(\d)\s*(?:gsm|g\s*\/\s*m\s*[2²]|(?:grams?|gm|g|جم|غم|جرام|غرام|گرام)(?:\s*\/\s*م\s*[2²]?|\s+(?:لل|ل)?(?:متر|م)\s*(?:ال)?مربع)?)(?![\p{L}\d])/giu, '$1 gsm ');
    s = s.replace(/(^|[^\p{L}])(?:[آأا]ي)\s?([3579])(?![\d.])/gu, '$1 i$2 ');
    // Urdu phrases written as two words
    s = s.replace(/پی\s*وی\s*سی/g, ' pvc ').replace(/ایل\s*ای\s*ڈی/g, ' led ').replace(/ایس\s*آر\s*سی/g, ' src ').replace(/(?:ڈاؤن|ڈاون|اسپاٹ|سپاٹ)\s*لائٹ(?:س|یں)?/g, ' سبوت ')
      .replace(/سورج\s*مکھی/g, ' sunflower ').replace(/واٹر\s*پروف(?:نگ)?/g, ' waterproofing ').replace(/کلو\s*گرام/g, ' كجم ').replace(/ملی\s*لیٹر/g, ' مل ');
    // a bucket bought as a bucket is the item, not what something comes in; «قهوة عربية» is not a trolley, and mineral water is not metal
    if (/(?:سطل|دلو|bucket|pail)/i.test(s) && /عصار|wringer|تنظيف|cleaning|(?<![\p{L}])mop|ممسح|مسح/iu.test(s)) s = s.replace(/(?<![\p{L}])(?:mop\s*)?(?:(?:ال)?(?:سطل|دلو)|buckets?|pails?)(?![\p{L}])(?:\s*(?:لل|ال)?(?:تنظيف|ممسحة|ممسحه|مسح))?/giu, ' دلومسح ');
    s = s.replace(/(?<![\p{L}])(?:(?:قهوة|قهوه|بن)\s*(?:ال)?عربي(?:ة|ه)?|arabic\s*coffee)(?![\p{L}])/giu, ' قهوهعربيه ').replace(/(?<![\p{L}])(?:(?:bottled|mineral|drinking)\s*water|water\s*bottles?|(?:مياه|ماء|موية|مويه)(?:\s*(?:معدنية|معدنيه|معدني|للشرب|شرب|معبأة|معبأه))?)(?![\p{L}])/giu, ' ماء ');
    // soaps, papers and powders sold under names that share no word: «dish soap» is «سائل جلي», «washing powder» is «مسحوق غسيل»
    s = s.replace(/(?<![\p{L}])(?:dish(?:es)?[\s-]*(?:washing[\s-]*)?(?:soap|liquid|detergent)|washing[\s-]*up\s*(?:liquid|soap)|(?:سائل|صابون|منظف)\s*(?:ال)?(?:جلي|(?:غسيل\s*)?(?:ال)?(?:صحون|مواعين|أواني|اواني)))(?![\p{L}])/giu, ' جلي ')
      .replace(/(?<![\p{L}])(?:kitchen\s*(?:paper|tissues?|towels?)(?:\s*(?:paper|towels?))?|paper\s*towels?|(?:مناديل|محارم|ورق)\s*(?:ال)?مطبخ)(?![\p{L}])/giu, ' مناديل مطبخ ').replace(/(?<![\p{L}])(?:kitchen\s*rolls?|رول(?:ات)?\s*(?:ال)?مطبخ)(?![\p{L}])/giu, ' مناديل مطبخ لفه ')
      .replace(/(?<![\p{L}])(?:(?:laundry|washing|detergent)\s*(?:detergent\s*)?powder|powder(?:ed)?\s*detergent|(?:مسحوق|بودرة|بودره)\s*(?:ال)?(?:غسيل|غسالات|غسالة|غساله|ملابس))(?![\p{L}])/giu, ' مسحوق غسيل ')
      .replace(/(?<![\p{L}])(?:toilet\s*(?:paper|tissues?)|(?:مناديل|ورق|محارم)\s*(?:ال)?(?:حمام|حمامات|تواليت))(?![\p{L}])/giu, ' مناديل حمام ').replace(/(?<![\p{L}])(?:facial\s*tissues?|(?:مناديل|محارم)\s*(?:ال)?(?:وجه|ناعمة|ناعمه))(?![\p{L}])/giu, ' مناديل وجه ')
      .replace(/(?<![\p{L}])(?:hand\s*(?:wash|soap)|(?:صابون|سائل|غسول)\s*(?:ال)?(?:يدين|يد|أيدي|ايدي))(?![\p{L}])/giu, ' صابون يدين ');
    s = s.replace(/(\d)\s*[×xX*]\s*(\d)/g, '$1 x $2');
    s = s.replace(/(\d)\s*(?:"|''|”|″)/g, '$1 بوصه ');
    // mm² and cm² (cable sections, areas): "4mm2", "4 mm²", "4 مم2", "4 ملم مربع", "4 sq mm", Urdu "4 مربع ملی میٹر"; a bare "مربع"/"square" after a metre word is m²
    s = s.replace(/(\d)\s*مربع\s*(?:ملی\s*میٹر|mm|مم)(?!\p{L})/giu, '$1 ملمربع ').replace(/(\d)\s*مربع\s*(?:سینٹی\s*میٹر|cm|سم)(?!\p{L})/giu, '$1 سممربع ');
    s = s.replace(/(\d)\s*(?:mm|مم|ملم|مليمتر|ملي\s*متر|ملی\s*میٹر)(?:2(?![\d.])|\s*²|\s+مربع|\s+sq(?:uare)?\b)/giu, '$1 ملمربع ')
      .replace(/(\d)\s*(?:sq\.?\s*mm|square\s*(?:mm|millimet(?:er|re)s?))\b/giu, '$1 ملمربع ')
      .replace(/(\d)\s*(?:cm|سم|سنتيمتر|سنتي\s*متر|سینٹی\s*میٹر)(?:2(?![\d.])|\s*²|\s+مربع)/giu, '$1 سممربع ')
      .replace(/(^|[^\p{L}])(?:متر|میٹر|م|m)\s+(?:مربع|square)(?!\p{L})/giu, '$1 مترمربع ').replace(/(^|[^\p{L}])(?:متر|میٹر|م|m)\s+(?:مكعب|مکعب|cubic)(?!\p{L})/giu, '$1 مترمكعب ')
      .replace(/(^|[^\p{L}])مربع\s+(?:میٹر|متر)(?!\p{L})/gu, '$1 مترمربع ').replace(/(^|[^\p{L}])(?:کیوبک|مکعب|مكعب)\s+(?:میٹر|متر)(?!\p{L})/gu, '$1 مترمكعب ')
      .replace(/\b(?:square|sq\.?)\s*(?:m|meters?|metres?)\b/giu, ' مترمربع ').replace(/\b(?:cubic|cu\.?)\s*(?:m|meters?|metres?)\b/giu, ' مترمكعب ');
    s = s.replace(/(^|[^\p{L}])(m|م|متر|میٹر)\s?(2|²)(?![\d.])/giu, '$1 مترمربع ').replace(/(^|[^\p{L}])(m|م|متر|میٹر)\s?(3|³)(?![\d.])/giu, '$1 مترمكعب ');
    s = s.replace(/ملی\s*میٹر/g, ' مم ').replace(/سینٹی\s*میٹر/g, ' سم ');
    s = s.replace(/(\p{L})(\d)/gu, '$1 $2').replace(/(\d)(\p{L})/gu, '$1 $2');
    return s;
  }
  function stopInit() { if (STOP._ok) return; STOP_SRC.split('|').forEach(function (w) { STOP[w] = 1; STOP[DK.norm(w)] = 1; STOP[stem(DK.norm(w))] = 1; }); STOP._ok = 1; }
  function stem(w) {
    if (/^\d/.test(w)) return w;
    if (w.length > 4 && /يه$/.test(w)) return w.slice(0, -1);
    if (w.length > 4 && /ات$/.test(w)) return w.slice(0, -2);
    if (w.length > 3 && /ه$/.test(w) && !/^[a-z]/.test(w)) return w.slice(0, -1);
    return w;
  }
  // «اربع دروج» is «4 أدراج», «كرسي ثلاثي» has 3 seats
  var NUM_W = {};
  [[1, 'one'], [2, 'اثنين|اثنان|ثنائي|ثنائيه|two|double|دو'], [3, 'ثلاث|ثلاثه|ثلاثي|ثلاثيه|three|triple|تین'], [4, 'اربع|اربعه|رباعي|رباعيه|four|چار'], [5, 'خمس|خمسه|خماسي|five|پانچ'], [6, 'ست|سته|سداسي|six|چھ'], [7, 'سبع|سبعه|seven'], [8, 'ثمان|ثماني|ثمانيه|eight'], [9, 'تسع|تسعه|nine'], [10, 'عشر|عشره|ten']]
    .forEach(function (x) { x[1].split('|').forEach(function (w) { NUM_W[DK.norm(w)] = x[0]; }); });
  /** Splits a label into canonical tokens: [{t:'اسمنت'}, {n:50, u:'كجم'}…] */
  function tokens(s) {
    var raw = prep(s).split(/[^\p{L}\p{N}.]+/u), out = [];
    raw.forEach(function (t) {
      if (!t) return;
      if (/^\d+(\.\d+)?$/.test(t)) { out.push({ n: parseFloat(t) }); return; } // numreader-ok: a size inside an item name, for matching only
      t = t.replace(/\./g, ''); if (!t) return; // numreader-ok: dots inside a word of a name
      DK.norm(t).split(' ').forEach(function (w) { if (w) out.push(NUM_W[w] ? { n: NUM_W[w] } : { w: w }); });
    });
    // canonical words, with context: a letter right after a number is a unit ("18 ل" = 18 litres)
    for (var i = 0; i < out.length; i++) {
      var tk = out[i]; if (tk.n !== undefined) continue;
      var prevNum = i > 0 && out[i - 1].n !== undefined;
      var w = tk.w, c = SYN[w];
      if (!c && prevNum && AFTER_NUM[w]) c = AFTER_NUM[w];
      if (!c) { var st = stem(w); c = SYN[st] || (st.length > 1 ? st : null); }
      tk.t = c || w;
      if (prevNum && (MEASURE[tk.t] || SIZE_UNITS[tk.t])) out[i - 1].u = tk.t;
    }
    // a synonym may stand for two words ("waterproofing" = "عزل مائي")
    var res = [];
    out.forEach(function (x) { if (x.t && x.t.indexOf(' ') > 0) x.t.split(' ').forEach(function (p) { res.push({ w: x.w, t: p }); }); else res.push(x); });
    return res;
  }
  /** Features used for matching: identifying words and spec numbers. Pack counts are not specs. */
  function features(name) {
    stopInit();
    var tk = tokens(name), words = [], nums = [];
    tk.forEach(function (x, i) {
      if (x.n !== undefined) {
        var next = tk[i + 1], prev = tk[i - 1];
        var isPack = (next && (next.t === 'حبه' || next.t === 'رزمه')) || (prev && CONTAINERS[prev.t] && prev.t !== 'لفه' && !(next && (MEASURE[next.t] || SIZE_UNITS[next.t])));
        if (!isPack) nums.push({ n: x.n, d: x.u ? DIM[x.u] || '' : '', b: x.u && BASE[x.u] ? x.n * BASE[x.u] : null });
        return;
      }
      var t = x.t;
      if (STOP[t] || CONTAINERS[t] || MEASURE[t] || SIZE_UNITS[t] || t === 'x' || t.length < 2 && !/[a-z0-9]/.test(t)) return;
      words.push(t);
    });
    return { words: words, nums: nums };
  }
  // words that exclude each other: a leather chair is not the mesh one, black ink is not the blue
  var EITHER = [['ابيض', 'احمر', 'اصفر', 'اخضر', 'اسود', 'بني', 'رمادي', 'ازرق'], ['شبكي', 'جلد', 'خشب', 'معدن', 'زجاج', 'نايلون', 'نيتريل', 'لاتكس', 'فينيل'], ['داخلي', 'خارجي'], ['كبير', 'صغير', 'وسط'], ['بورسلين', 'سيراميك'], ['سبليت', 'شباك'], ['احادي', 'ملون'], ['ليزر', 'نفث']];
  function clashing(A, B) {
    return EITHER.some(function (set) { var a = set.filter(function (w) { return A.words.indexOf(w) >= 0; }), b = set.filter(function (w) { return B.words.indexOf(w) >= 0; }); return a.length > 0 && b.length > 0 && !a.some(function (w) { return b.indexOf(w) >= 0; }); });
  }
  /** The codes and sizes that make two things different: «i5» and «i7», «A3» and «A4», «Cat5» and «Cat6», 24 and 27 inch, 256 and 512 GB. Each side
   *  states one the other does not; a figure only one side gives says less, not otherwise. Weights and packs are converted, so they never count. */
  function codes(name) {
    var o = {}, src = DK.latinDigits(String(name || '')).toLowerCase().replace(/[آأا]ي\s?(?=[3579](?!\d))/g, 'i'), m, re = /(?<![\p{L}\d.])([a-z]{1,4})-?(\d{1,5})(?![\d.])/gu;
    while ((m = re.exec(src))) { if (/^(x|no|qty|pcs|of|pack|box|set)$/.test(m[1])) continue; (o[m[1]] = o[m[1]] || []).push(+m[2]); }
    return o;
  }
  // a letter size: «مقاس L», «size M», «XL»; a letter after a figure is a unit («60L» is litres)
  function letters(name) { var t = ' ' + DK.latinDigits(String(name || '')).toLowerCase() + ' ', m = t.match(/(?:size|مقاس|قياس|سائز)\s*:?\s*(xxl|xl|xs|[sml])(?![a-z\d])/) || t.match(/(?<![a-z\d.])(?<!\d\s)(xxl|xl|xs|[sml])(?![a-z\d'’.²2³3])/); return m ? m[1] : ''; }
  function otherSpec(a, b) {
    var la = letters(a), lb = letters(b); if (la && lb && la !== lb) return true;
    var A = codes(a), B = codes(b);
    if (Object.keys(A).some(function (k) { return B[k] && !A[k].some(function (n) { return B[k].indexOf(n) >= 0; }); })) return true;
    var X = features(a).nums, Y = features(b).nums, rest = function (P, Q) { return P.filter(function (p) { return !Q.some(function (q) { return sameNum(p, q) || p.b !== null && q.b !== null && p.d === q.d && Math.abs(p.b - q.b) <= 0.03 * p.b; }); }); };
    var x = rest(X, Y), y = rest(Y, X), inCode = function (C, n) { return Object.keys(C).some(function (k) { return C[k].indexOf(n) >= 0; }); };
    var SPEC = { len: 1, area: 1, power: 1, gsm: 1, gb: 1, '': 1 };
    return x.some(function (p) { return SPEC[p.d] && !(p.d === '' && inCode(A, p.n)) && y.some(function (q) { return SPEC[q.d] && (p.d === q.d || !p.d || !q.d) && !(q.d === '' && inCode(B, q.n)); }); });
  }
  function sameNum(a, b) { return a.b !== null && b.b !== null && a.d === b.d ? Math.abs(a.b - b.b) <= 1e-6 * a.b : b.n === a.n && (a.d === b.d || !a.d || !b.d); }
  // words that say nothing about the item itself; every other word is something the quote states
  var FILL = {}; ['و', 'من', 'في', 'علي', 'الي', 'مع', 'ذو', 'ذات', 'نوع', 'لون', 'مقاس', 'قياس', 'ابعاد', 'بمقاس', 'بقياس', 'بلون', 'حجم', 'عدد', 'صنف', 'مقعد', 'مقاعد', 'of', 'the', 'a', 'an', 'and', 'with', 'for', 'in', 'x', 'size', 'type', 'color', 'colour', 'item', 'seat', 'seats', 'seater', 'کا', 'کی', 'کے', 'اور', 'والا', 'والی', 'سائز', 'رنگ', 'قسم', 'میں'].forEach(function (w) { FILL[w] = FILL[DK.norm(w)] = 1; });
  var NOTW = /^(بدون|بلا|بغير|غير|دون|لا|ليس|without|no|non|not|w\/o|بغیر|نہیں|سوائے)$/;
  // one word in its everyday forms: «بمسند», «مسند»; «مكتبي», «مكتب»; «موظفين», «موظف»; and the three names of a headrest
  var ONEWORD = {}; [['مسند', 'مساند|سناد|سناده|سنادات'], ['عجل', 'عجلات|عجله|كفرات']].forEach(function (x) { x[1].split('|').forEach(function (w) { ONEWORD[w] = x[0]; }); });
  function plain(t) { if (/^[a-z0-9]/.test(t)) return t.length > 4 ? t.replace(/s$/, '') : t; var w = t.replace(/^(?:وال|بال|لل|ال)(?=.{3})/, ''); if (w.length > 4) w = w.replace(/^[بو](?=.{4})/, ''); if (ONEWORD[w]) return ONEWORD[w]; if (w.length > 4) w = w.replace(/(?:ين|ون|ات|يه|ي|ه)$/, ''); return ONEWORD[w] || w; }
  /** What a label states besides its numbers: {canonical word: the word as the quote wrote it}; `not` when it says that something is absent. */
  function stated(name) {
    var o = {}, not = false, raw = String(name || '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
    tokens(name).forEach(function (x) { if (x.n !== undefined) return; if (NOTW.test(x.w)) not = true; if (FILL[x.t] || FILL[x.w] || MEASURE[x.t] || SIZE_UNITS[x.t] || CONTAINERS[x.t] || x.t === 'حبه') return; o[plain(x.t)] = raw.find(function (r) { return DK.norm(r) === x.w; }) || x.w; });
    return { words: o, not: not };
  }
  // words that name a material, a colour, a grade or a feature: only these are worth a warning beside the recommendation («ألواح» is just the item's shape)
  var ATTR = {}; ('حديد|معدن|معدني|خشب|ميلامين|زان|سنديان|mdf|المنيوم|نحاس|جلد|شبكي|شبك|قماش|زجاج|سيكوريت|رخام|جرانيت|بورسلين|سيراميك|بلاستيك|ستانلس|ستيل|استيل|مجلفن|' +
    'ابيض|اسود|احمر|ازرق|اخضر|اصفر|بني|رمادي|بيج|ملون|ملونه|اول|اولي|ثاني|ثانيه|درجه|ممتاز|اصلي|متوافق|مقلد|مسند|سناده|راس|يد|عجلات|دوار|ثابت|متحرك|قابل|هيدروليك|كهربائي|يدوي|لاسلكي|سلكي|لمس|انفرتر|حار|بارد|' +
    'لامع|مطفي|داخلي|خارجي|مقاوم|عازل|مضاد|فاخر|steel|metal|wood|wooden|melamine|mdf|aluminium|aluminum|copper|leather|mesh|fabric|glass|marble|granite|porcelain|ceramic|plastic|stainless|galvanized|white|black|red|blue|green|yellow|brown|grey|gray|color|mono|' +
    'first|second|grade|premium|original|compatible|headrest|armrest|armrests|wheels|swivel|fixed|adjustable|hydraulic|electric|manual|wireless|wired|touch|inverter|dimmable|glossy|matt|matte|indoor|outdoor|resistant|waterproof').split('|').forEach(function (w) { ATTR[w] = ATTR[plain(DK.norm(w))] = 1; var c = SYN[DK.norm(w)]; if (c) ATTR[c] = ATTR[plain(c)] = 1; });
  /** For labels put on one card: what the others state and this one does not, in their own words. A list for each label. `show` leaves out a label in
   *  another script: an English name states nothing in Arabic, and that is not a missing feature. */
  function unlike(names, show) {
    var ar = names.map(function (n) { return /[\u0600-\u06ff]/.test(n || ''); });
    var S = names.map(stated); return S.map(function (s, i) { var out = {}; S.forEach(function (z, j) { if (j !== i && (!show || ar[i] === ar[j])) Object.keys(z.words).forEach(function (w) { if (!s.words[w] && !out[w]) out[w] = z.words[w]; }); }); return Object.keys(out).map(function (w) { return out[w]; }); });
  }
  /** Two labels the buyer may confirm in one tap with others: every word and every size that one states, the other states too. Anything less, a feature, a
   *  material, a colour, a brand or a «without», is one card and one tap (quality, 2026-12-31: a chair with a headrest is not the one that names none). */
  function clearMatch(a, b) {
    var A = features(a), B = features(b), u = unlike([a, b]);
    if (u[0].length || u[1].length || stated(a).not || stated(b).not || matchScore(a, b) < 0.7 || clashing(A, B) || otherSpec(a, b) || A.nums.length !== B.nums.length) return false;
    var left = B.nums.slice();
    return A.nums.every(function (x) { var k = left.findIndex(function (y) { return sameNum(x, y); }); if (k < 0) return false; left.splice(k, 1); return true; });
  }
  /** How likely two labels name the same item, 0..1 (Arabic-aware, bilingual, size-strict). */
  function matchScore(a, b) {
    if (!a || !b) return 0;
    var A = features(a), B = features(b);
    var base;
    if (!A.words.length || !B.words.length) base = DK.similar(a, b) * 0.8;
    else {
      var used = {}, m = 0;
      A.words.forEach(function (w) {
        var best = 0, bi = -1;
        B.words.forEach(function (v, j) { if (used[j]) return; var s = w === v ? 1 : DK.similar(w, v); if (s > best) { best = s; bi = j; } });
        if (best >= 0.72) { used[bi] = 1; m += best; }
      });
      var wd = 2 * m / (A.words.length + B.words.length);
      base = Math.max(wd, 0.85 * DK.similar(a, b));
      // the item's head word (first noun, either word order) carries more weight than the qualifiers
      var hA = A.words.slice(0, 2), hB = B.words.slice(0, 2);
      if (A.words[0] === B.words[0] || hB.indexOf(A.words[0]) >= 0 && hA.indexOf(B.words[0]) >= 0) base = Math.max(base, 0.45 + 0.55 * wd);
    }
    var f = 1;
    if (A.nums.length && B.nums.length) {
      var bl = B.nums.slice(), inter = 0;
      // same value AND same dimension; a number with no unit may stand for either ("12" beside "12 mm"), never a length for an area
      A.nums.forEach(function (a) { var k = -1; bl.some(function (b, j) { if (sameNum(a, b)) { k = j; return true; } return false; }); if (k >= 0) { inter++; bl.splice(k, 1); } });
      var ns = 2 * inter / (A.nums.length + B.nums.length);
      f = ns === 1 ? 1.06 : ns === 0 ? 0.3 : 0.62 + 0.38 * ns;
    } else if (A.nums.length || B.nums.length) f = 0.93;
    if (clashing(A, B)) f *= 0.6;
    return Math.max(0, Math.min(1, base * f));
  }

  /* -------------------------------------------------------- unit arithmetic */
  /** What one selling unit of this offer contains: {pc, kg, l, m, m2, m3} (any subset) and whether it was stated. */
  function contents(item) {
    // «(ألف كاسة)» is 1,000 of them, and «330 مل (40 عبوة)» is forty bottles of that much
    item = Object.assign({}, item, { name: DK.latinDigits(String(item.name || '')).replace(/([(\s])(?:ال)?[أا]لف(?=\s+\p{L})/gu, '$11000 ').replace(/\(\s*(\d{1,4})\s+(?:عبوة|عبوه|عبوات|قارورة|قاروره|قوارير|زجاجة|زجاجات|كاسة|كاسه|كوب|أكواب|ظرف|أكياس|كيس|قطعة|bottles?|cans?|cups?|bags?|each|pcs?|pieces?|sheets?)\s*\)/gi, '($1 حبه)') });
    var tk = tokens(DK.latinDigits(String(item.name || '')).replace(/\d+(?:[.,]\d+)?\s*[%٪]/g, ' ') + ' ' + (item.unit || '')), uTk = tokens(item.unit || '');
    var meas = {}, count = null, container = null;
    tk.forEach(function (x, i) {
      if (x.n !== undefined) {
        var next = tk[i + 1], prev = tk[i - 1];
        var nextMeas = next && (MEASURE[next.t] || SIZE_UNITS[next.t]);
        if (next && next.t === 'حبه' && x.n > 1) count = x.n;
        else if (prev && CONTAINERS[prev.t] && prev.t !== 'حبه' && prev.t !== 'لفه' && x.n > 1 && !nextMeas) count = x.n;
        else if (next && CONTAINERS[next.t] && next.t !== 'حبه' && prev && CONTAINERS[prev.t] && x.n > 1) count = x.n;
        else if (prev && prev.w === 'of' && x.n > 1 && !nextMeas) count = x.n;
        if (next && MEASURE[next.t] && next.t !== 'طن') { var ms = MEASURE[next.t]; if (!meas[ms[0]]) meas[ms[0]] = x.n * ms[1]; }
      } else if (x.t === 'درزن') count = 12;
      else if (CONTAINERS[x.t] && x.t !== 'حبه') container = container || x.t;
    });
    // «1L x 12» and «12 x 500 ml»: so many bottles or bags of that much
    var xm = DK.latinDigits(String(item.name || '')).match(/\d\s*(?:ltrs?|lit(?:er|re)s?|l|لتر|ل|لیٹر|ml|مل|ملل|kgs?|كجم|كيلو|کلو|gm?|جم|جرام|غرام|گرام)\s*[x×*]\s*(\d{1,3})(?![\d.]|\s*(?:cm|mm|m|سم|مم|م)(?![\p{L}]))/iu) || DK.latinDigits(String(item.name || '')).match(/(?:^|[^\d.x×*])(\d{1,3})\s*[x×*]\s*\d+(?:\.\d+)?\s*(?:ltrs?|lit(?:er|re)s?|l|لتر|ل|لیٹر|ml|مل|ملل|kgs?|كجم|كيلو|کلو|gm?|جم|جرام|غرام|گرام)(?![\p{L}])/iu);
    if (xm && +xm[1] > 1) count = +xm[1];
    // the selling unit itself ("طن", "kg", "m", "كرتون"…)
    var su = null;
    uTk.forEach(function (x) { if (su || x.n !== undefined) return; var t = x.t; if (!MEASURE[t] && !CONTAINERS[t] && AFTER_NUM[x.w]) t = AFTER_NUM[x.w]; if (MEASURE[t] || CONTAINERS[t]) su = t; });
    if (su && MEASURE[su]) { var m0 = MEASURE[su], o = {}; o[m0[0]] = m0[1]; return { c: o, explicit: true, container: su }; }
    var c = {};
    if (su === 'درزن') count = 12;
    // a pack of N: the measures written on the name belong to each piece inside it
    Object.keys(meas).forEach(function (k) { c[k] = meas[k] * (count || 1); });
    // printing paper is counted in reams: 5 reams a carton, 500 sheets a ream
    if (PAPER.test(String(item.name || ''))) {
      var nm = DK.latinDigits(String(item.name || '') + ' ' + (item.unit || '')), sh = nm.match(/(\d[\d,]*)\s*(?:ورقة|ورقه|ورقات|sheets?|شیٹ)/i), rm = nm.match(/(?<![a-z\d])(\d+)\s*(?:رزم|رزمة|رزمه|رزمات|reams?|ريم)(?![\p{L}])/iu), one = /(^|[^\p{L}])(?:رزمة|رزمه|ريم|ream|reams|رزم|ریم)(?![\p{L}])/iu.test(nm);
      var nS = sh ? +sh[1].replace(/,/g, '') : 0, nR = rm && +rm[1] > 0 && +rm[1] <= 50 ? +rm[1] : nS >= 500 && nS % 500 === 0 ? nS / 500 : one ? 1 : null;
      if (nR) return { c: { pc: nR }, explicit: true, container: su || container };
      count = null;
    }
    if (count) c.pc = count;
    else if (su === 'حبه' || su === 'لوح') c.pc = 1;
    var explicit = !!count || su === 'حبه' || su === 'لوح' || Object.keys(meas).length > 0;
    if (!c.pc && !Object.keys(c).length) c.pc = 1;
    else if (!c.pc && (su === 'حبه' || !su && !container)) c.pc = 1;
    return { c: c, explicit: explicit, container: su || container };
  }

  /* ---------------------------------------------------------------- parsing */
  var CUR = /^(ر\.?\s?س\.?|ريال|ريالات|رس|ریال|ریالز|sar|sr|s\.r|riyal|riyals)$/i;
  // Urdu words in folded form (DK.norm), for the regexes below that run on folded text
  function UR(list) { return list.split('|').map(function (w) { return DK.norm(w); }).join('|'); }
  var TOTAL_UR = new RegExp('^(' + UR('کل|ٹوٹل|کل رقم|مجموعی|مجموعہ|ٹیکس|رعایت|ڈسکاؤنٹ|سب ٹوٹل') + ')(?=\\s|$)');
  var SEP = /^[×xX*@=:\-–—/]+$/;
  var TOTAL_RE = /^(الاجمالي|اجمالي|المجموع|مجموع|الاجمالي الكلي|المجموع الكلي|total|grand total|sub ?total|subtotal|الصافي|صافي|المبلغ الاجمالي|ضريبه|الضريبه|vat|tax|خصم|discount)(?=\s|$)/;
  function isNumTok(t) { return /^\(?-?\d[\d,]*(\.\d+)?\)?$/.test(t) && !/^\d{1,3}(,\d{3})*,\d{1,2}$/.test(t); }
  /** The canonical unit a token stands for, when it reads as one word ("ملی\u2060میٹر" → مم, "کیوبک\u2060میٹر" → مترمكعب). */
  function unitCanon(t) { var tk = tokens(t).filter(function (x) { return x.n === undefined; }); return tk.length === 1 ? tk[0].t : null; }
  function isUnitTok(t) { var n = DK.norm(DK.latinDigits(t)); var c = SYN[n] || AFTER_NUM[n] || SYN[stem(n)]; if (!(c && (CONTAINERS[c] || MEASURE[c])) && /[\u06A9\u06CC\u06C1\u06BE\u0679\u0688\u0691\u06BA\u06D2\u2060]/.test(t)) c = unitCanon(t); return !!(c && (CONTAINERS[c] || MEASURE[c])) || /^(m2|m3|م2|م3|مترمربع|مترمكعب)$/i.test(t); }
  var TIME_D = new RegExp('(يوم|ايام|day|days|اسبوع|اسابيع|week|weeks|ساعه|ساعات|hour|hours|شهر|اشهر|month|months|' + UR('دنوں|دن|ہفتوں|ہفتے|ہفتہ|گھنٹوں|گھنٹے|گھنٹہ|مہینوں|مہینے|مہینہ|ماہ') + ')');
  var UR_DELIV = new RegExp(UR('ڈیلیوری|ڈلیوری|ترسیل|سپلائی')), UR_NOW = new RegExp(UR('فوری|اسی دن|آج ہی')), UR_PAY = new RegExp(UR('ادائیگی|ادائگی|پیمنٹ|ادھار|کریڈٹ')),
    UR_CASH = new RegExp(UR('نقد|کیش|پیشگی|ڈیلیوری پر')), UR_WAR = new RegExp(UR('وارنٹی|گارنٹی|ضمانت')), UR_VAT = new RegExp(UR('ٹیکس|وی اے ٹی')),
    UR_EXCL = new RegExp(UR('شامل نہیں|نہیں|بغیر|علاوہ|الگ سے|اضافی|سے پہلے')), UR_HEAD = new RegExp(UR('کوٹیشن|قیمت نامہ|السلام علیکم|محترم')), UR_INCL = new RegExp(UR('سمیت|شامل|کے ساتھ'));
  /** The terms of a line, one clause at a time: «Delivery in 5 days, payment after 30 days» gives each word its own number (critic 2026-12-26:
      the payment took the delivery's 5). A clause ends at , ; ، ؛ or a full stop, and before و/and that starts another term. */
  var TERM_START = /^(?:و\s*)?(?:ال)?(?:دفع|سداد|توريد|توصيل|تسليم|ضمان|كفاله|ضريبه)|^(?:and\s+)?(?:payment|pay|delivery|lead\s*time|shipping|warranty|guarantee|vat|validity|valid)\b/;
  function clauses(line) {
    var parts = String(line || '').split(/[;،؛\n]|,(?!\d{3}(?:\D|$))|\.(?=\s|$)/), out = [];
    parts.forEach(function (p) {
      var words = p.trim().split(/\s+/).filter(Boolean), cur = [];
      words.forEach(function (w, k) {
        var rest = DK.norm(words.slice(k).join(' '));
        if (k > 0 && cur.length && TERM_START.test(rest) && !/^(?:و\s*)?(?:ال)?ضريبه|^(?:and\s+)?vat\b/.test(rest) || (k > 0 && cur.length && /^(?:و|and)$/i.test(w) && TERM_START.test(DK.norm(words.slice(k + 1).join(' '))))) { out.push(cur.join(' ')); cur = []; }
        cur.push(w);
      });
      if (cur.length) out.push(cur.join(' '));
    });
    return out.filter(function (c) { return /\p{L}|\d/u.test(c); });
  }
  /** «الأسعار شاملة الضريبة، والتوصيل 95 + الضريبة»: the VAT beside the delivery fee speaks of the fee, never of the prices. */
  var FEE_VAT = /(\d(?:[\d.,٫٬]*\d)?\s*(?:ر\.?\s?س\.?|ريال|ریال|SAR|SR)?\s*[)(]*\s*)(?:\+|زائد|زايد|و|plus|بالإضافة إلى|غير شامل[ةه]?|لا يشمل|قبل|بدون|شامل[ةه]?|مع|excl\.?(?:uding)?|excluding|before|without|incl\.?(?:uding)?|including|with)\s*(?:\d+\s*[%٪]\s*)?(?:ال)?(?:ضريب[ةه]|vat|tax|ض(?!\p{L})|(?<=15\s*[%٪]\s*)(?!\p{L}))(?:\s*القيمة المضافة)?(?:\s*\(?\d+\s*[%٪]\)?)?/giu;
  function feeVatOut(line) {
    var ship = false; return String(line || '').split(/([;؛،\n]|,(?!\d{3}(?:\D|$))|\.(?=\s|$))/).map(function (c, k) {
      if (k % 2) return c; var w = DK.norm(DK.latinDigits(c)); if (/(?:اسعار|سعر|prices?|rates?)(?=\s|$)/.test(w)) { ship = false; return c; } if (/(?:توصيل|شحن|نقل|نوصل|deliver|shipping|freight|ڈیلیوری)/.test(w)) ship = true;
      return ship ? c.replace(FEE_VAT, '$1') : c;
    }).join('');
  }
  function readMeta(line, meta) { line = feeVatOut(line);
    var cs = clauses(line), hit = false, off = false;
    if (cs.length <= 1) { cs = [line]; }
    // a discount that ends in «عند / if / when» carries the next words as its condition
    cs.forEach(function (c) { var w = DK.norm(prep(c)), d = DISC_W.test(w); meta.offCond = d || off; if (readMeta1(c, meta)) hit = true; off = d && /(^|\s)(عند|اذا|مقابل|بشرط|علي|لل|if|when|for|on|with|upon|پر|اگر)$/.test(w); });
    delete meta.offCond;
    // «50% advance, balance on delivery»: the rest is due the day it arrives
    if (meta.upfront && (meta.paymentDays === null || meta.paymentDays === undefined) && /(مقدم|advance|upfront|down ?payment)/.test(DK.norm(line)) && /(استلام|تسليم|توريد|delivery)/.test(DK.norm(line))) meta.paymentDays = 0;
    return hit;
  }
  function war0(s) { return /(ضمان|كفاله|warranty|guarantee)/.test(s); }
  function readMeta1(line, meta) {
    var s = DK.norm(prep(line)), raw = DK.latinDigits(line), n = (raw.match(/\d+(\.\d+)?/) || [])[0], v = n ? DK.num(n, null) : null;
    var hit = false, en = function (re) { return re.test(' ' + s + ' '); };
    var vatWord = /(ضريب|(?:ال)?قيمه (?:ال)?مضافه|value added|vat\b|tax\b)/.test(s) || UR_VAT.test(s);
    // a total that says «incl. 15% VAT» speaks of itself, not of the prices above it: proveQuote weighs it against the rows
    if (vatWord && TOTAL_SAID.test(s) && figures(noRate(DK.latinDigits(line))).length) { vatWord = false; hit = true; }
    if (vatWord) {
      if (/(غير شامل|لا تشمل|لا يشمل|بدون|قبل|excl|exclusive|excluding|without|not incl|before|plus|subject to|تضاف|يضاف|اضافه|extra|net of|added at|be added|on top|غير مشمول|غير مضمن|غير متضمن|علي (?:ال)?(?:مشتري|عميل)|تحتسب|exclude|ما فيها|ما فيه|مافيها|ما هي|ماهي|ما هو|(?:مو|مش|مب|غير) محسوب|ما حسب|ما نحسب|من غير|بلا |عليك|تنضاف|ينضاف|زيدوا|نزيد|صافي\S* (?:من|بدون)|not include|n t include)/.test(s) || /^\s*(?:[-•*]\s*)?\+/.test(String(line)) || UR_EXCL.test(s)) { meta.vatIncluded = false; hit = true; }
      else if (/(مع (?:ال)?(?:ضريب|قيمه)|شامل|يشمل|تشمل|متضمن|مشمول|مضمن|محمل|بما فيها|فيها (?:ال)?ضريب|فيه (?:ال)?ضريب|داخل|محسوب|ضريب\S* علينا|incl|inclusive|including|included|with)/.test(s) || UR_INCL.test(s)) { meta.vatIncluded = true; hit = true; }
      else if (s.split(' ').length <= 6) hit = true;
    }
    var unitM = s.match(TIME_D), mult = function (dflt) { var u = unitM ? unitM[1] : ''; return /اسبوع|اسابيع|week|ہفت/.test(u) ? 7 : /ساع|hour|گھنٹ/.test(u) ? 1 / 24 : /شهر|اشهر|month|مہین|ماہ/.test(u) ? 30 : dflt; };
    if (/(توصيل|تسليم|توريد|delivery|lead ?time|shipping|يسلم|نوصل|مده التنفيذ)/.test(s) || UR_DELIV.test(s)) {
      if (v !== null && unitM) { meta.deliveryDays = Math.max(0, Math.round(v * mult(1) * 10) / 10); hit = true; }
      else if (/(يومين|two days)/.test(s)) { meta.deliveryDays = 2; hit = true; }
      else if (/(اسبوعين|two weeks)/.test(s)) { meta.deliveryDays = 14; hit = true; }
      else if (/(شهرين|two months)/.test(s)) { meta.deliveryDays = 60; hit = true; }
      else if (/(فوري|نفس يوم|في يوم|immediate|same day|today|فورا)/.test(s) || UR_NOW.test(s)) { meta.deliveryDays = 0; hit = true; }
    }
    // «50% مقدم والباقي عند التسليم»: the share paid in advance, said beside the payment terms
    var upM = raw.replace(/٪/g, '%').match(/(\d{1,3})\s*%/);
    if (upM && +upM[1] > 0 && +upM[1] <= 100 && /(مقدم|advance|upfront|down ?payment|پیشگی|ایڈوانس)/.test(s) && !DISC_W.test(s) && !meta.offCond) { meta.upfront = +upM[1] / 100; hit = true; }
    if (/(ساري|سارى|صالح|صلاحيه|valid)/.test(s) && !war0(s) && v !== null && unitM && /(يوم|ايام|day|دن|اسبوع|اسابيع|week|ہفت|شهر|اشهر|month)/.test(unitM[1])) { meta.validDays = Math.round(v * mult(1)); hit = true; }
    if ((/(دفع|سداد|payment|credit|اجل|تسهيلات|terms|الدفع)/.test(s) || UR_PAY.test(s)) && !meta.offCond) { // «3% off when paid in cash» is not the quote's payment term
      if (v !== null && unitM) { meta.paymentDays = Math.round(v * mult(1)); hit = true; }
      else if (/(نقد|كاش|cash|مقدم|advance|upfront|عند استلام|on delivery|cod)/.test(s) || UR_CASH.test(s)) { meta.paymentDays = 0; hit = true; }
      else if (/(شهرين|two months)/.test(s)) { meta.paymentDays = 60; hit = true; }
    }
    var war = /(ضمان|كفاله|warranty|guarantee)/.test(s) || UR_WAR.test(s);
    if (war && v !== null && /(شهر|اشهر|month|سنه|سنوات|سنتين|عام|اعوام|year|years|يوم|ايام|day|سال|ماہ|مہین|دن)/.test(s)) {
      meta.warrantyMonths = /(سن|عام|اعوام|year|سال)/.test(s) ? v * 12 : /(يوم|ايام|day|دن)/.test(s) ? Math.round(v / 30 * 10) / 10 : v; hit = true;
    } else if (war && /(سنتين|سنتان|عامين|عامان|دو سال)/.test(s)) { meta.warrantyMonths = 24; hit = true; }
    else if (war && /(سنه|عام|year|سال)/.test(s)) { meta.warrantyMonths = 12; hit = true; }
    if (/(صلاحيه عرض|عرض ساري|عرض سعر|عرض اسعار|رقم عرض|سلام عليكم|محترمين|تحيه)/.test(s) || UR_HEAD.test(s) || en(/[\s](valid|validity|quotation|quote no|date|supplier|customer|project|dear|regards)[\s:]/)) hit = true;
    return hit;
  }
  /** One free-text line → item or null. Accepts "name qty price", "name qty unit × price", "name | qty | price | total". */
  /** A plain figure as a supplier writes it in text: 5000, 5,000, 2.38, 1,950.50. Anything else (1.250 or 12,5) is not read here. */
  function plainNum(t) {
    var x = DK.latinDigits(String(t || '')).trim();
    if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(x)) return Number(x.replace(/,/g, ''));
    if (/^\d+(\.\d+)?$/.test(x)) return Number(x);
    return null;
  }
  /** Every figure of a line, left to right, for the buyer to tap: «2,520» is one figure, never 2 and 520. Figures in brackets are marked. */
  function figures(line) {
    var s = DK.latinDigits(String(line || '')).replace(/٫/g, '.').replace(/٬/g, ','), out = [], depth = 0, re = /\(|\)|\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g, m;
    while ((m = re.exec(s))) {
      if (m[0] === '(') { depth++; continue; } if (m[0] === ')') { depth = Math.max(0, depth - 1); continue; }
      var hl = /^\s*(?:هللات|هللة|هلله|halalas?)(?![\p{L}])/iu.test(s.slice(m.index + m[0].length)), v = Number(m[0].replace(/,/g, '')); if (hl) v = Math.round(v * 100) / 10000; // «48 هللة» is 0.48 riyals wherever a figure of the line is taken
      out.push({ raw: hl ? String(v) : m[0], n: v, at: m.index, end: m.index + m[0].length, inBrackets: depth > 0, size: /^\s*(?:[×x*]\s*\d+(?:\.\d+)?\s*){0,2}(?:سم|مم|بوصة|بوصه|cm|mm|inch(?:es)?)(?![\p{L}])/iu.test(s.slice(m.index + m[0].length)) });
    }
    return out;
  }
  var L_QTY = '(?:الكميه|كميه|الكمية|كمية|العدد|عدد|qty|quantity|qnty|مقدار|تعداد)';
  var L_PRICE = '(?:سعر الوحده|سعر الوحدة|السعر الافرادي|السعر الإفرادي|سعر الافرادي|سعر الإفرادي|السعر|سعر|unit price|unit rate|rate|price|@|قیمت|ریٹ|فی\\s*یونٹ)';
  var L_TOTAL = '(?:الاجمالي|الإجمالي|اجمالي|إجمالي|المجموع|مجموع|المبلغ|total|amount|=|کل|ٹوٹل)';
  var CUR_L = '(?:sar|sr|ريال|ر\\.?\\s?س\\.?|ریال)?';
  function labelEnds(seg, L) { return new RegExp(L + '\\s*[:：=]?\\s*' + CUR_L + '\\s*$', 'iu').test(seg); }
  /** A line that names its quantity, price and total in words («أسمنت الكمية 12 سعر الوحدة 210 الإجمالي 2,520», «qty 12 @ 210 each = 2,520»):
      read only when each figure has its own word and quantity × price equals the total it prints (quality 2026-12-26: such lines were notes). */
  function labelLine(line) {
    var s = DK.latinDigits(String(line || '')).replace(/٫/g, '.').replace(/٬/g, ','), fs = figures(s).filter(function (f) { return !f.inBrackets; });
    if (fs.length < 3) return null;
    var role = {}, prev = 0;
    fs.forEach(function (f, k) {
      var seg = s.slice(prev, f.at), after = s.slice(f.end, k + 1 < fs.length ? fs[k + 1].at : s.length); prev = f.end;
      var r = labelEnds(seg, L_TOTAL) ? 't' : labelEnds(seg, L_PRICE) ? 'p' : labelEnds(seg, L_QTY) ? 'q' : /^\s*(?:each|per unit|للوحده|للوحدة|لكل وحده|لكل وحدة)/i.test(after) ? 'p' : null;
      if (r) (role[r] = role[r] || []).push(f);
    });
    // «12 bags, unit price 210 and total 2,520»: the quantity has no word of its own; it is the one unnamed figure whose product with the price
    // is the total (quality 2026-12-26: 0 of 115 such lines were read)
    if (!role.q && role.p && role.t && role.p.length === 1 && role.t.length === 1) {
      var named = [role.p[0], role.t[0]], fit = fs.filter(function (f) { return named.indexOf(f) < 0 && f.n > 0 && Math.abs(f.n * role.p[0].n - role.t[0].n) <= Math.max(PROOF_TOL, 0.005 * f.n); });
      if (fit.length === 1) role.q = fit;
    }
    if (!role.q || !role.p || !role.t || role.q.length !== 1 || role.p.length !== 1 || role.t.length !== 1) return null;
    var q = role.q[0].n, pr = role.p[0].n, t = role.t[0].n;
    if (!(q > 0) || !(pr > 0) || Math.abs(q * pr - t) > Math.max(PROOF_TOL, 0.005 * q)) return null;
    var first = Math.min(role.q[0].at, role.p[0].at, role.t[0].at), name = s.slice(0, first).replace(new RegExp('[\\s:،,\\-–|]*(?:' + L_QTY + '|' + L_PRICE + '|' + L_TOTAL + ')?[\\s:،,\\-–|]*$', 'iu'), '').trim();
    if (!/\p{L}/u.test(name) && role.q[0].at === first) {
      var restQ = s.slice(role.q[0].end, Math.min(role.p[0].at, role.t[0].at)).replace(new RegExp('[\\s:،,\\-–|]*(?:' + L_PRICE + '|' + L_TOTAL + ')\\s*[:：=]?\\s*' + CUR_L + '\\s*$', 'iu'), '').trim(), um0 = restQ.match(/^(\p{L}[\p{L}.]*)\s+/u);
      if (um0 && isUnitTok(um0[1])) restQ = restQ.slice(um0[0].length).replace(/^of\s+/i, '');
      name = restQ.replace(/[\s:،,\-–|]+$/, '').trim();
    }
    name = name.replace(/^\d{1,3}\s*[).\-]\s+/, '').replace(/\s+[x×*]$/i, ''); // a row number in front is not part of the name
    if (!/\p{L}/u.test(name)) return null;
    var um = s.slice(role.q[0].end).match(/^\s*(\p{L}[\p{L}.]*)/u), unit = um && isUnitTok(um[1]) ? um[1] : '';
    return { name: name, unit: unit, qty: q, price: pr, total: t, raws: [role.q[0].raw, role.p[0].raw, role.t[0].raw] };
  }
  /** The total a line prints, if it prints one: the figure after a total word or «=», else the last of three or more figures (outside
      brackets) when it is neither the quantity nor the price the buyer gave. Null when the line prints none. */
  function printedTotal(line, qty, price) {
    var s = DK.latinDigits(String(line || '')).replace(/٫/g, '.').replace(/٬/g, ','), fs = figures(s).filter(function (f) { return !f.inBrackets; }), prev = 0, lab = null;
    fs.forEach(function (f, k) {
      var after = s.slice(f.end, k + 1 < fs.length ? fs[k + 1].at : s.length);
      // «5,000 total», «2,520 الإجمالي»: a total word right after a figure names it too
      if (lab === null && (labelEnds(s.slice(prev, f.at), L_TOTAL) || new RegExp('^\\s*' + CUR_L + '\\s*(?:in\\s+)?' + L_TOTAL.replace('|=|', '|') + '(?![\\p{L}])', 'iu').test(after))) lab = f.n;
      prev = f.end;
    });
    if (lab !== null) return lab;
    if (fs.length < 3) return null;
    var lf = fs[fs.length - 1], last = lf.n, rest = s.slice(lf.end), bef = s.slice(fs[fs.length - 2].end, lf.at);
    // «كرتون 5 علب، الحبة بـ 0.48، 100 حبة بالعلبة»: a figure that names a pack, a size, a price for one or halalas is no line total
    var uw = (rest.match(/^\s*(?:(?:ر\.?\s?س\.?|ريال|SAR|SR)(?![\p{L}])\s*)?(\p{L}[\p{L}.]*)/iu) || [])[1];
    if (uw && (sayUnit(uw) || SIZE_UNITS[unitKey(uw)] || /^(?:هلل|halala|لل|لكل|per|each)/i.test(uw)) || /(?:بدل|بدال|بدلا من|وليس|ليس|مو|مش|instead of|not)\s*(?:بـ?)?\s*$/i.test(bef) || last < price - 1e-9) return null;
    return last === qty || last === price ? null : last;
  }
  function unitKey(w) { var n = DK.norm(DK.latinDigits(String(w || ''))).replace(/[.)]+$/, ''); return SYN[n] || AFTER_NUM[n] || SYN[stem(n)] || n; }
  var PER_WORD = '(?:\\/|per|لكل|للـ?|لل|ل|فی|في)';
  var THOUSAND = /^(?:thousand|1000|1,000|الف|ألف|الالف|الألف|ہزار)$/;
  /** Each number by its own word (critic 2026-12-26): «10 ton, 320 per ton», «5,000 kg - 2.38 SR/kg», «3000 pcs, SR 1950 per thousand»,
      «40 pails, 5,000 total». A price per another unit than the quantity's (kg against ton) is not converted here: the line stays unread. */
  function perLine(line) {
    var s = DK.latinDigits(String(line || '')).replace(/[\u200c-\u200f]/g, '').trim(), CUR = '(?:SAR|SR|ريال|ر\\.?\\s?س\\.?|ریال)?';
    var m = s.match(new RegExp('^(.*?\\p{L}.*?)[\\s:,،\\-–]+(\\d[\\d,.]*)\\s*(\\p{L}[\\p{L}.]*)?[\\s,،\\-–]+' + CUR + '\\s*(\\d[\\d,.]*)\\s*' + CUR + '\\s*' + PER_WORD + '\\s*(\\p{L}[\\p{L}.]*|1,?000)\\s*$', 'iu'));
    if (m) {
      var qty = plainNum(m[2]), price = plainNum(m[4]), u = m[3] || '', per = m[5];
      if (!(qty > 0) || !(price > 0)) return null;
      if (THOUSAND.test(DK.norm(per))) { if (!u) return null; price = price / 1000; }
      else if (!u) u = per;
      else if (unitKey(u) !== unitKey(per)) return null;
      return { name: m[1].replace(/[\s:,\-–]+$/, '').trim(), unit: u, qty: qty, price: price, total: Math.round(qty * price * 100) / 100 };
    }
    var t = s.match(new RegExp('^(.*?\\p{L}.*?)[\\s:,،\\-–]+(\\d[\\d,.]*)\\s*(\\p{L}[\\p{L}.]*)[\\s,،\\-–]+' + CUR + '\\s*(\\d[\\d,.]*)\\s*' + CUR + '\\s*(?:total|in total|الاجمالي|الإجمالي|اجمالي|إجمالي|المجموع|کل)\\s*$', 'iu'));
    if (t) {
      var q2 = plainNum(t[2]), tot = plainNum(t[4]);
      if (!(q2 > 0) || !(tot > 0)) return null;
      return { name: t[1].replace(/[\s:,\-–]+$/, '').trim(), unit: t[3], qty: q2, price: tot / q2, total: tot };
    }
    return null;
  }
  function parseLine(line) {
    // a figure in brackets is part of the name («cable 2.5mm 30 rolls (100 mtr) 109.25»: 30 rolls, not 100), never the quantity
    var held = [];
    var bare = String(line || '').replace(/\(([^()]*\d[^()]*)\)/g, function (x) { held.push(x); return ' '; }).replace(/\s{2,}/g, ' ');
    var it = labelLine(bare) || perLine(bare) || parseLine2(bare);
    if (it && held.length) it.name = (it.name + ' ' + held.join(' ')).trim();
    return it;
  }
  function parseLine2(line) {
    var eqm = DK.latinDigits(String(line || '')).match(/^(.*[×x*]\s*\d[\d.,٫٬]*\s*(?:ر\.?\s?س\.?|ريال|ریال|SAR|SR)?)\s*=\s*(\d[\d.,٫٬]*)\s*(?:ر\.?\s?س\.?|ريال|ریال|SAR|SR)?\s*$/i);
    if (eqm) { var it0 = parseLine0(eqm[1]); if (it0) { var rt = DK.readTyped(eqm[2]), tts = rt.value !== null && rt.value !== undefined ? [rt.value] : rt.ambiguous ? [rt.dot, rt.comma] : []; tts.forEach(function (tt) { if (Math.abs(it0.qty * it0.price - tt) <= 0.011) it0.total = tt; }); } return it0; }
    return parseLine0(line);
  }
  function parseLine0(line) {
    var s = DK.latinDigits(line).replace(/٫/g, '.').replace(/٬/g, ',').replace(/[\u200c-\u200f]/g, '') /* numreader-ok: maps the Arabic signs only (٫ is always the decimal, ٬ the group); the figures are read by DK.num */.replace(/[،؛]/g, ' ').trim();
    s = s.replace(/^\s*(\d{1,3}\s*[.)\-]\s+|[-•*▪●]\s*)/, '');
    // Urdu units written as two words stay one token (\u2060 joins them; it is turned back into a space below)
    s = s.replace(/(مربع|کیوبک|مکعب)\s+(میٹر)(?!\p{L})/gu, '$1\u2060$2').replace(/(ملی|سینٹی)\s+(میٹر|لیٹر)(?!\p{L})/gu, '$1\u2060$2').replace(/(کلو)\s+(گرام)(?!\p{L})/gu, '$1\u2060$2');
    s = s.replace(/(\d)\s*(ر\.?\s?س\.?|ريال|ریال|sar|sr)(?=\s|$|[^\p{L}])/giu, '$1 ').replace(/,(?!\d{3}(\D|$))/g, ' ').replace(/(\d)\s*[×xX*@]\s*(\d[\d,.]*)\s*$/, '$1 × $2');
    var toks = s.split(/[\s\t|;]+/).filter(Boolean);
    if (!toks.length) return null;
    var nums = [], unitIdx = -1, i = toks.length - 1;
    for (; i >= 0; i--) {
      var t = toks[i].replace(/^\(|\)$/g, '');
      if (CUR.test(t) || SEP.test(t)) continue;
      if (isNumTok(t) && nums.length < 3) {
        // "4 بوصة" "12 مم": a number followed by a size word belongs to the name
        var nx = toks[i + 1] ? DK.norm(toks[i + 1]) : '';
        if (nums.length === 0 && i < toks.length - 1 && (SIZE_UNITS[SYN[nx] || nx] || SIZE_UNITS[unitCanon(toks[i + 1]) || ''])) break;
        nums.unshift({ v: DK.num(t), i: i }); continue;
      }
      if (nums.length && nums.length < 3 && unitIdx < 0 && isUnitTok(t) && i > 0 && isNumTok(toks[i - 1])) { unitIdx = i; continue; }
      break;
    }
    if (!nums.length) return null;
    var qty = 1, price, total = null, cut;
    if (nums.length === 3) {
      var a = nums[0].v, b = nums[1].v, c = nums[2].v;
      if (Math.abs(a * b - c) <= Math.max(0.02 * c, 0.05)) { qty = a; price = b; total = c; cut = nums[0].i; }
      else nums = nums.slice(1);
    }
    if (price === undefined && nums.length === 2) {
      var x = nums[0].v, y = nums[1].v;
      // "price qty" written the other way round: a decimal first and a whole number second
      if (x % 1 !== 0 && y % 1 === 0 && y > x) { qty = y; price = x; } else { qty = x; price = y; }
      cut = nums[0].i;
    }
    if (price === undefined) { price = nums[nums.length - 1].v; cut = nums[nums.length - 1].i; qty = 1; }
    var unit = unitIdx > cut ? toks[unitIdx].replace(/\u2060/g, ' ') : '';
    var nameT = toks.slice(0, cut).filter(function (t) { return !CUR.test(t); });
    while (nameT.length && SEP.test(nameT[nameT.length - 1])) nameT.pop();
    if (!unit && nameT.length > 1 && isUnitTok(nameT[nameT.length - 1]) && !isNumTok(nameT[nameT.length - 2])) unit = nameT.pop().replace(/\u2060/g, ' ');
    var name = nameT.join(' ').replace(/\u2060/g, ' ').replace(/[\s:|\-–—]+$/, '').replace(/^[\s:|\-–—]+/, '').trim();
    if (!name || !/\p{L}/u.test(name) || !(price > 0)) return null;
    if (TOTAL_RE.test(DK.norm(name)) || TOTAL_UR.test(DK.norm(name))) return null;
    if (qty <= 0) qty = 1;
    return { name: name, unit: unit, qty: qty, price: price, total: total !== null ? total : qty * price };
  }
  var META_HEAD = /^(توصيل|التوصيل|تسليم|التسليم|توريد|التوريد|مده التوريد|delivery|lead time|دفع|الدفع|سداد|طريقه الدفع|شروط الدفع|payment|terms|ضمان|الضمان|warranty|ضريبه|الضريبه|vat|tax|صلاحيه|valid)(?=\s|$)/;
  var META_UR = new RegExp('^(' + UR('ڈیلیوری|ڈلیوری|ترسیل|ادائیگی|ادائگی|پیمنٹ|وارنٹی|گارنٹی|ٹیکس|قیمتیں|قیمت') + ')(?=\\s|$)');
  var UNIT_HEAD = ['unit', 'uom', 'وحده', 'وحده القياس', 'الوحده', 'القياس', 'units of measure'];
  // Urdu column headings, read as the English ones the table sensing knows
  var HEAD_UR = {}; [['آئٹم|آئٹمز|تفصیل|سامان|مال|اشیاء|اشیا|نام', 'item'], ['یونٹ|اکائی|پیمائش', 'unit'], ['مقدار|تعداد', 'qty'], ['فی یونٹ قیمت|قیمت فی یونٹ|ریٹ|نرخ|قیمت|یونٹ قیمت', 'unit price'], ['کل|کل رقم|ٹوٹل|رقم|مجموعی رقم', 'total']]
    .forEach(function (p) { p[0].split('|').forEach(function (w) { HEAD_UR[DK.norm(w)] = p[1]; }); });
  function parseRows(rows) {
    var meta = {}, items = [], skipped = [], body = [];
    (rows || []).forEach(function (r) {
      if (!r) return;
      var cells = r.map(function (c) { return c === null || c === undefined ? '' : String(c).trim(); });
      var filled = cells.filter(Boolean);
      if (!filled.length) return;
      var joined = filled.join(' ');
      var firstText = filled.filter(function (c) { return !DK.isNumeric(c); })[0] || '';
      if (filled.length === 1 || (filled.length === 2 && !filled.some(function (c) { return DK.isNumeric(c); })) || META_HEAD.test(DK.norm(firstText)) || META_UR.test(DK.norm(firstText))) { readMeta(joined, meta); return; }
      body.push(r);
    });
    if (!body.length) return { items: items, meta: meta, skipped: skipped, format: 'table' };
    var first = body[0].filter(function (c) { return c !== null && c !== undefined && String(c).trim() !== ''; });
    var headerless = first.some(function (c) { return DK.isNumeric(c); });
    var map = null;
    if (!headerless) {
      if (body[0].some(function (c) { return HEAD_UR[DK.norm(c)]; })) body = [body[0].map(function (c) { return HEAD_UR[DK.norm(c)] || c; })].concat(body.slice(1));
      var sn = DK.sense(body), col = function (role) { var c = sn.cols.filter(function (x) { return x.role === role; })[0]; return c ? c.i : -1; };
      var unitCol = -1; sn.header.forEach(function (h, i) { if (UNIT_HEAD.indexOf(DK.norm(h)) >= 0) unitCol = i; });
      var pc = col('product'); if (pc < 0) { var tx = sn.cols.filter(function (c) { return (c.type === 'text' || c.type === 'category' || c.role === 'id') && c.i !== unitCol; })[0]; if (tx) pc = tx.i; }
      map = { name: pc, unit: unitCol, qty: col('qty'), price: col('price'), total: col('amount') };
      if (map.name < 0 || (map.price < 0 && map.total < 0)) map = null;
      else body = sn.rows;
    }
    body.forEach(function (r) {
      var it = null;
      if (map) {
        var name = String(r[map.name] === null || r[map.name] === undefined ? '' : r[map.name]).trim();
        var qty = map.qty >= 0 ? DK.num(r[map.qty], 0) : 0, price = map.price >= 0 ? DK.num(r[map.price], 0) : 0, total = map.total >= 0 ? DK.num(r[map.total], 0) : 0;
        if (!price && total && qty) price = total / qty;
        if (price && !qty) qty = total && price ? Math.round(total / price * 1000) / 1000 : 1;
        if (name && /\p{L}/u.test(name) && price > 0 && !TOTAL_RE.test(DK.norm(name)) && !TOTAL_UR.test(DK.norm(name))) it = { name: name, unit: map.unit >= 0 && r[map.unit] ? String(r[map.unit]).trim() : '', qty: qty || 1, price: price, total: total || (qty || 1) * price };
      } else it = parseLine(r.map(function (c) { return c === null || c === undefined ? '' : String(c); }).join(' | '));
      if (it) items.push(it); else skipped.push(r.join(' '));
    });
    return { items: items, meta: meta, skipped: skipped, format: 'table' };
  }
  function parseText(text) {
    var meta = {}, items = [], skipped = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      var it = parseLine(line);
      var isMeta = readMeta(line, meta);
      if (it && !isMeta) items.push(it);
      else if (!isMeta && /\p{L}/u.test(line) && /\d/.test(line)) skipped.push(line.trim());
    });
    return { items: items, meta: meta, skipped: skipped, format: 'text' };
  }
  /** Reads a quote: pasted text, pasted Excel cells (tab separated), or rows from a file. */
  /** «ض.ق.م» is how invoices shorten «ضريبة القيمة المضافة». */
  function vatShort(t) { return String(t).replace(/(^|[^\u0621-\u064A])(ال|وال|بال|لل|و)?ض\s?\.\s?ق\s?\.\s?م(?![\u0621-\u064A])\.?/g, function (x, a) { return a + 'ضريبة القيمة المضافة'; }); }
  function parseQuote(input) {
    if (Array.isArray(input)) return parseRows(input); input = vatShort(unchat(input).text);
    var lines = String(input || '').split(/\r?\n/).filter(function (l) { return l.trim(); });
    var tabbed = lines.filter(function (l) { return l.indexOf('\t') >= 0; }).length;
    if (tabbed >= 2 && tabbed >= lines.length * 0.5) {
      var r = parseRows(lines.map(function (l) { return l.split('\t'); })); r.format = 'cells'; return r;
    }
    return parseText(input);
  }

  /* -------------------------------------------------------------- alignment */
  /** Lines up the same item across suppliers. suppliers: [{items:[{name}]}]. Returns groups [{members:{s:i}, conf:{s:score}}]. */
  /** «5 كجم» of a powder and «20 كجم» of it are one thing in two packs when their names agree, they were quoted for different counts, and the price
   *  grows with the pack. Two machines of two sizes are quoted one for one, and are left for the buyer. */
  function itemScore(a, b) {
    var sc = matchScore(a.name, b.name); if (sc >= 0.5 || !(a.price > 0 && b.price > 0) || Math.abs(a.qty - b.qty) < 1e-9) return sc;
    var A = features(a.name), B = features(b.name), mass = function (x) { return x.d === 'mass' || x.d === 'vol'; }; if (!A.nums.length || !B.nums.length || !A.nums.concat(B.nums).every(mass)) return sc;
    var x = contents(a).c, y = contents(b).c, d = x.kg && y.kg ? 'kg' : x.l && y.l ? 'l' : null; if (!d) return sc;
    var c = Math.log(x[d] / y[d]), p = Math.log(a.price / b.price), t = Math.abs(Math.log(x[d] * a.qty / (y[d] * b.qty))); if (Math.abs(c) < 0.2 || p / c < 0.3 || p / c > 1.8 || t > 0.75) return sc;
    var bare = function (n) { return String(n).replace(/[\d٠-٩][\d٠-٩.,٫]*/g, ' '); }; return Math.max(sc, 0.9 * matchScore(bare(a.name), bare(b.name)));
  }
  /** A need of the buyer against an offer: the need says less («سائل جلي»), so sizes that only the offer states take nothing off. */
  function needScore(need, it) { var n = features(need.name), sc = matchScore(need.name, it.name); if (n.nums.length) return sc; var w = features(it.name).words;
    // every word of the need is in the offer's name: «قفاز» in «قفازات نيتريل»
    if (n.words.length && n.words.every(function (x) { return w.indexOf(x) >= 0; })) sc = Math.max(sc, 0.7);
    return Math.max(sc, matchScore(need.name, String(it.name).replace(/[\d٠-٩][\d٠-٩.,٫]*/g, ' '))); }
  var N_JUNK = /^(?:of|من|عدد|qty|quantity|x|×|\*|-|:|،|,)\s+/i;
  /** «30 لتر سائل جلي», «dish soap: 30 litres», «500 disposable gloves»: what the buyer needs, one to a line. */
  function parseNeeds(text, today) {
    var out = [], lim = {}; String(text || '').split(/\r?\n|؛|;|[,،]\s+(?=(?:and\s+|و\s?)?[\d٠-٩])|\s+and\s+(?=\d)|\s+و\s?(?=[\d٠-٩])/).forEach(function (raw) {
      raw = raw.replace(/^\s*(?:and\s+|و\s?)(?=[\d٠-٩])/, ''); if (/^\s*[\d٠-٩\/.\-]+\s*$/.test(raw)) return;
      var ownExp = null, dr = DK.latinDigits(raw), le = limitsIn(dr, today), lm = le && dr.match(R_EXP), mt = {};
      if (lm) { var rst = (dr.slice(0, lm.index) + ' ' + dr.slice(lm.index + lm[0].length)).replace(/[\s،,\-–—()|:]+$/, '').trim(); if (/^(?:و|علي|ما|لا|كل|جميع|بشرط|شرط|الشرط|لازم|ابغي|ابي|نبي|نبغي|اريد|نريد|احتاج|نحتاج|يكون|تكون|all|every|must|only|with|any|the|no|not|i want|i need|we need|please)(?=\s|$)/i.test(DK.norm(rst)) && !/\d/.test(rst) || !/\p{L}{2}/u.test(rst)) { if (/\p{L}/u.test(rst) || !out.length || /^\s*(?:ال|و?جميع|كل|all)/i.test(dr)) lim.exp = le; else out[out.length - 1].exp = le; return; } ownExp = le; raw = rst; }
      else if (TERM_START.test(DK.norm(raw)) && readMeta(raw, mt)) { if (mt.deliveryDays > 0) lim.days = mt.deliveryDays; if (mt.warrantyMonths > 0) lim.war = mt.warrantyMonths; if (lim.days || lim.war) return; } var t = DK.latinDigits(raw).replace(/٫/g, '.').replace(/٬/g, ',').replace(/(\d),(?=\d{3}(?!\d))/g, '$1').replace(/^\s*(?:[-•*▪●]\s*|\d{1,2}\s*[).]\s+)/, '').replace(/(\d)(?=\p{L})/gu, '$1 ').replace(/[.،,]\s*$/, '').trim(); if (!/\p{L}/u.test(t)) return;
      var U = '(?:\\s+((?:متر|م)\\s+(?:مكعب|مربع)|\\p{L}[\\p{L}.²³]*[23]?))?', m = t.match(new RegExp('^(\\d+(?:\\.\\d+)?)' + U + '\\s+(.*\\p{L}.*)$', 'u')), n = null, u = '', name = t;
      if (m) { n = +m[1]; if (m[2] && (isUnitTok(m[2]) || /^(?:متر|م|m)\s*(?:مكعب|مربع|[23²³])$/i.test(m[2])) && !(unitKey(m[2]) === 'سطل' && /عصار|wringer|ممسح|mop|تنظيف|cleaning/i.test(m[3]))) { u = m[2]; name = m[3]; } else name = ((m[2] || '') + ' ' + m[3]).trim(); }
      else if ((m = t.match(new RegExp('^(.*\\p{L}[^\\d]*?)[\\s:=،,×x*\\-–—]+(\\d+(?:\\.\\d+)?)\\s*(\\p{L}[\\p{L}.²³]*)?$', 'u'))) && (!m[3] || isUnitTok(m[3]))) { n = +m[2]; u = m[3] || ''; name = m[1]; }
      else { var sn = [['حبتين', 2], ['a', 1], ['one', 1], ['two', 2]].filter(function (x) { return t.toLowerCase().indexOf(x[0] + ' ') === 0; })[0]; if (sn) { n = sn[1]; name = t.slice(sn[0].length + 1); } }
      while (N_JUNK.test(name)) name = name.replace(N_JUNK, ''); name = name.replace(/[\s:=،,\-–—]+$/, '').trim(); if (!name) return;
      var k = u ? /[23²³]$|\s/.test(u) ? (tokens(u)[0] || {}).t : unitKey(u) : '', ms = MEASURE[k], o = { name: name, raw: raw.trim(), n: n, unit: u, d: null, q: null }; if (ownExp) o.exp = ownExp;
      if (n > 0) { if (ms) { o.d = ms[0]; o.q = n * ms[1]; } else if (!u || k === 'حبه' || k === 'لفه' || k === 'لوح') { o.d = 'pc'; o.q = n; } else if (k === 'درزن') { o.d = 'pc'; o.q = 12 * n; } else { o.box = k; if (/رزم/.test(k) && PAPER.test(name + ' ورق طباعة') && /a\s?[345]|gsm|ورق|paper/i.test(name)) { o.d = 'pc'; o.q = n; o.box = null; } } }
      out.push(o);
    });
    out = out.slice(0, 60); out.lim = lim; return out;
  }
  function align(suppliers, threshold, needs) {
    var T = threshold === undefined ? 0.5 : threshold, groups = (needs || []).map(function (n, k) { return { members: {}, conf: {}, nk: k }; });
    suppliers.forEach(function (sup, s) {
      var items = sup.items || [], pairs = [];
      items.forEach(function (it, i) {
        groups.forEach(function (g, gi) {
          var best = g.nk === undefined ? 0 : needScore(needs[g.nk], it);
          Object.keys(g.members).forEach(function (ms) { var other = suppliers[ms].items[g.members[ms]]; var sc = itemScore(it, other); if (sc > best) best = sc; });
          if (best >= T) pairs.push({ i: i, gi: gi, sc: best });
        });
      });
      pairs.sort(function (a, b) { return b.sc - a.sc; });
      var takenI = {}, takenG = {};
      pairs.forEach(function (p) {
        if (takenI[p.i] || takenG[p.gi] || groups[p.gi].members[s] !== undefined) return;
        takenI[p.i] = 1; takenG[p.gi] = 1; groups[p.gi].members[s] = p.i; groups[p.gi].conf[s] = p.sc;
      });
      items.forEach(function (it, i) { if (!takenI[i]) { var g = { members: {}, conf: {} }; g.members[s] = i; g.conf[s] = 1; groups.push(g); } });
    });
    groups = tidy(groups);
    return groups;
  }
  function cloneGroups(groups) { return groups.map(function (g) { return { members: Object.assign({}, g.members), conf: Object.assign({}, g.conf), manual: g.manual, seen: g.seen, ask: g.ask, open: g.open, no: g.no, nk: g.nk, q: g.q, out: g.out, mine: g.mine, nn: g.nn, as: g.as, alt: Object.assign({}, g.alt) }; }); }
  function tidy(groups) {
    var out = groups.filter(function (g) { return Object.keys(g.members).length; });
    out.forEach(function (g) { var ks = Object.keys(g.members); g.conf.min = Math.min.apply(null, ks.map(function (k) { return g.conf[k] === undefined ? 1 : g.conf[k]; })); });
    return out;
  }
  /** User re-link: put item `itemIdx` of supplier `s` into group `gi` (or remove the supplier from that group when itemIdx is null). */
  function relink(groups, gi, s, itemIdx) {
    var gs = cloneGroups(groups), g = gs[gi]; if (!g) return gs;
    var prev = g.members[s], was = (g.alt || {})[s];
    if (was !== undefined) { delete g.alt[s]; if (itemIdx === null || itemIdx === undefined || itemIdx === '') { var ng0 = { members: {}, conf: {}, manual: true, alt: {} }; ng0.members[s] = was; ng0.conf[s] = 1; gs.push(ng0); return tidy(gs); } if (+itemIdx !== was) { var ng1 = { members: {}, conf: {}, manual: true, alt: {} }; ng1.members[s] = was; ng1.conf[s] = 1; gs.push(ng1); } }
    if (itemIdx === null || itemIdx === undefined || itemIdx === '') {
      if (prev !== undefined) { delete g.members[s]; delete g.conf[s]; var ng = { members: {}, conf: {}, manual: true, ask: fromOf(g) }; ng.members[s] = prev; ng.conf[s] = 1; gs.push(ng); }
    } else {
      itemIdx = +itemIdx;
      gs.forEach(function (o, oi) { if (oi !== gi && o.members[s] === itemIdx) { delete o.members[s]; delete o.conf[s]; } if (oi !== gi && o.alt && o.alt[s] === itemIdx) delete o.alt[s]; });
      g.members[s] = itemIdx; g.conf[s] = 1; g.manual = true;
      if (prev !== undefined && prev !== itemIdx) { var ng2 = { members: {}, conf: {}, manual: true }; ng2.members[s] = prev; ng2.conf[s] = 1; gs.push(ng2); }
    }
    return tidy(gs);
  }
  // an offer taken off a card is not yet a second need: the buyer says so, or it stays beside the card as an alternative
  function fromOf(g) { var k = Object.keys(g.members)[0]; return k === undefined ? null : { s: +k, i: g.members[k] }; }
  /** «I don't need it»: the offer in card `gi` goes beside the card it was taken from, as an alternative that counts in no total. Works in place. */
  function park(groups, gi) {
    var g = groups[gi], s = +Object.keys(g.members)[0], free = function (o) { return o !== g && o.members[s] === undefined && (o.alt || {})[s] === undefined; };
    var to = groups.filter(function (o) { return free(o) && g.ask && o.members[g.ask.s] === g.ask.i; })[0] || groups.filter(free)[0]; if (!to) return false;
    to.alt = Object.assign({}, to.alt); to.alt[s] = g.members[s]; groups.splice(gi, 1); return true;
  }
  /** «I want this one»: what card `zi` holds goes beside card `gi` as alternatives. Works in place. */
  function takeOver(groups, gi, zi) {
    var g = groups[gi], z = groups[zi], all = Object.assign({}, z.alt, z.members), left = false; g.alt = Object.assign({}, g.alt);
    Object.keys(all).forEach(function (k) { if (g.members[k] === undefined && g.alt[k] === undefined) g.alt[k] = all[k]; else left = true; });
    if (!left) groups.splice(zi, 1); return !left;
  }
  /** An item that stands alone, and the card it may belong to under another name or in another language: a shared main word, or, where the two are not
   *  written in one script, the same amount bought at a price of the same order. It is only ever a question to the buyer. */
  // «205/55R16» and «225/45R17» are written to one pattern, so they are two of one kind of thing whatever each supplier calls it
  function shape(name) { var m = DK.latinDigits(String(name || '')).match(/[a-z\d]*\d[\/\-.][a-z\d\/\-.]*[a-z][a-z\d\/\-.]*\d/i); return m && m[0].length >= 6 ? m[0].toLowerCase().replace(/\d+/g, '9') : ''; }
  /** An item alone on its card while other cards lack an offer from its supplier: names that share no word («سطل» and «دلو») are still often one
   *  item, so the buyer is shown the cards it may belong to, nearest first: the same amount at a like price, or a like sum of money. */
  function cardsFor(l, lines) {
    var o = l.offers[0], same = function (x, y) { return Math.abs(x - y) <= 0.02 * Math.max(x, y); }, A = features(o.item.name), list = [];
    lines.forEach(function (z) {
      if (z === l || !z.offers.length || z.offers.concat(z.alts || []).some(function (q) { return q.s === o.s; })) return;
      var k = null, off = null;
      z.offers.forEach(function (q) {
        var B = features(q.item.name), p = Math.abs(Math.log(q.priceEx / o.priceEx)), m = Math.abs(Math.log(q.priceEx * q.item.qty / (o.priceEx * o.item.qty))), qty = same(q.item.qty, o.item.qty);
        ['kg', 'l', 'm', 'pc'].forEach(function (d) { var a = o.cont.c[d], b = q.cont.c[d]; if (a && b && same(a * o.item.qty, b * q.item.qty)) qty = true; });
        if (!(qty && m < 1.4 || m < 0.5)) return;
        // the same number of a 20-litre one, or of an 18-watt one: another make of the same thing, for the buyer to choose between
        var dif = hard(o, q) || same(q.item.qty, o.item.qty) && o.cont.explicit && q.cont.explicit && ['kg', 'l', 'm'].some(function (d) { return o.cont.c[d] && q.cont.c[d] && !same(o.cont.c[d], q.cont.c[d]); });
        if (dif && !(qty && p < 0.7)) return;
        var sh = A.words.filter(function (w, i) { return A.words.indexOf(w) === i && B.words.indexOf(w) >= 0; }).length, v = m + (qty ? 0 : 0.6) + Math.min(p, 2) / 4 - 0.3 * Math.min(sh, 3); if (k === null || v < k) { k = v; off = dif ? q : null; }
      });
      if (k !== null) list.push({ line: z, k: k, off: off });
    });
    return list.sort(function (a, b) { return a.k - b.k; });
  }
  function twinFor(l, lines) {
    var o = l.offers[0], n = o.item.name, best = null, ar = function (x) { return /[\u0600-\u06ff]/.test(x); };
    var same = function (x, y) { return Math.abs(x - y) <= 0.02 * Math.max(x, y); };
    lines.forEach(function (z) {
      if (z === l || !z.offers.length || z.offers.some(function (q) { return q.s === o.s; }) || (z.alts || []).some(function (q) { return q.s === o.s; })) return;
      z.offers.forEach(function (q) {
        var m = q.item.name, w = maybeSame(n, m), p = Math.abs(Math.log(q.priceEx / o.priceEx)), qty = same(q.item.qty, o.item.qty), sum = false;
        ['kg', 'l', 'm', 'pc'].forEach(function (d) { var a = o.cont.c[d], b = q.cont.c[d]; if (a && b && Math.abs(a / b - 1) > 0.02 && same(a * o.item.qty, b * q.item.qty)) { sum = true; p = Math.abs(Math.log(q.priceEx / b / (o.priceEx / a))); } });
        if (w && p > 1.4) w = false; // four times the price is another thing
        // the same kind of thing in another specification, for the same quantity: an alternative to it, or a need of its own?
        var size = (w || ar(n) !== ar(m) && p < 0.7) && qty && o.cont.explicit && q.cont.explicit && ['kg', 'l', 'm'].some(function (d) { return o.cont.c[d] && q.cont.c[d] && !same(o.cont.c[d], q.cont.c[d]); }); if (size) w = false; // the same number of a bigger one
        // written in two scripts, in no word the dictionary holds: the same amount at a like price is enough to ask, never to join
        var cross = !w && ar(n) !== ar(m) && (qty || sum) && p < 0.7, differ = otherSpec(n, m) || clashing(features(n), features(m));
        var both = qty && features(n).words.filter(function (x, i, l) { return l.indexOf(x) === i && features(m).words.indexOf(x) >= 0; }).length > 1; // «مكتب خشب» and «طاولة مكتب خشبية»
        var other = !w && (size || cross && differ || (qty || sum) && p < 0.9 && shape(n) && shape(n) === shape(m) || both && p < 0.7 || p < 1.4 && (qty || sum) && maybeSame(n, m, true));
        if (!w && !other && !cross) return;
        var k = (w ? 0 : other ? 0.6 : 1) + (cross && differ && !size ? 0.5 : 0) + (qty || sum ? 0 : 0.5) + Math.min(p, 2) / 4; if (!best || k < best.k) best = { k: k, line: z, offer: q, other: other, even: qty || sum };
      });
    });
    if (!best) { var cs = cardsFor(l, lines); if (cs.length) best = cs[0].off ? { line: cs[0].line, offer: cs[0].off, other: true, even: true } : { line: cs[0].line, offer: cs[0].line.offers[0], cards: cs.filter(function (x) { return !x.off; }).slice(0, 4).map(function (x) { return x.line; }) }; }
    return best;
  }
  /** Two items that stand alone, each with another supplier, and may be one item under two names: the main word of each is in the other. */
  function maybeSame(a, b, anySpec) {
    if (!anySpec && otherSpec(a, b)) return false;
    var A = features(a).words, B = features(b).words, main = function (n, w) { return /[\u0600-\u06ff]/.test(n) ? [w[0]] : [w[0], w[w.length - 1]]; };
    return A.length > 0 && B.length > 0 && (anySpec || !clashing({ words: A }, { words: B })) && main(a, A).some(function (w) { return B.indexOf(w) >= 0; }) && main(b, B).some(function (w) { return A.indexOf(w) >= 0; });
  }
  /** User split: every supplier in group gi gets its own line. */
  function split(groups, gi, all) {
    var gs = cloneGroups(groups), g = gs[gi]; if (!g) return gs;
    var ks = Object.keys(g.members);
    var from = all ? null : { s: +ks[0], i: g.members[ks[0]] };
    ks.slice(1).forEach(function (k) { var ng = { members: {}, conf: {}, manual: true, ask: from }; ng.members[k] = g.members[k]; ng.conf[k] = 1; delete g.members[k]; delete g.conf[k]; gs.push(ng); });
    g.manual = true;
    return tidy(gs);
  }

  /* ------------------------------------------------------------- comparison */
  function median(a) { if (!a.length) return 0; var s = a.slice().sort(function (x, y) { return x - y; }), h = Math.floor(s.length / 2); return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; }
  var DIM_ORDER = ['kg', 'l', 'm', 'm2', 'm3', 'pc'];
  /** Is the split worth recommending? A second supplier is a second invoice and a second follow-up: at least 100 and 2% of the order. */
  function worthSplit(res) { var p = res.practical, s = res.single; return !!(p && p.used.length > 1 && p.saving >= Math.max(100, 0.02 * ((s && s.totalEx) || 0))); }
  /** Builds the comparison. suppliers: [{name, items, meta:{vatIncluded, deliveryDays, paymentDays, warrantyMonths}}], groups from align().
      opts: {vat:0.15, overhead: extra cost per added supplier, weights:{price,delivery,payment,warranty}, cheapBelow:0.6, highAbove:1.25} */
  /** Labels put on one card that are not one thing: each states something the other does not («nitrile» and «latex», «fixed» and «electric»).
   *  Gives the kinds, each a list of positions, or null when one label only says less than another. */
  /** The same quantity of a bigger one, at a price that does not grow with it: a 60-litre vacuum and an 80-litre one are two machines, not 1 and 1.33. */
  function otherSize(a, b) {
    if (!a.cont || !b.cont || !a.cont.explicit || !b.cont.explicit || Math.abs(a.item.qty - b.item.qty) > 1e-9) return false;
    return ['kg', 'l', 'm'].some(function (d) { var x = a.cont.c[d], y = b.cont.c[d]; if (!x || !y) return false; var c = Math.log(x / y); if (Math.abs(c) > 1.1) return false; var p = Math.log(a.priceEx / b.priceEx); return Math.abs(c) > 0.1 && (c * p <= 0 || Math.abs(p) < 0.4 * Math.abs(c)); });
  }
  // words of make and working that exclude each other, though the matching may lay them on one card for the buyer to choose from
  var APART = ['نيتريل لاتكس فينيل نايلون', 'كهربائي يدوي ثابت هيدروليكي', 'قطن بوليستر مايكروفايبر', 'لاسلكي سلكي', 'جديد مستعمل', 'سائل بودرة جل', 'ساخن بارد', 'مفرد مزدوج', 'nitrile latex vinyl nylon', 'electric manual fixed hydraulic', 'cotton polyester microfiber', 'wireless wired', 'new used', 'liquid powder gel', 'hot cold', 'single double'].map(function (x) { return x.split(' '); });
  /** Something stated on both sides and not alike, as against two ways of naming one thing. */
  function hard(a, b) {
    var n = a.item.name, m = b.item.name, W = function (x) { return DK.norm(x).split(/[^\p{L}\d]+/u).map(function (w) { return w.replace(/^ال(?=.{3})/, ''); }); }, A = W(n), B = W(m);
    if (otherSpec(n, m) || clashing(features(n), features(m)) || otherSize(a, b)) return true;
    return APART.some(function (set) { var f = function (L) { return set.map(DK.norm).filter(function (w) { return L.some(function (x) { return x === w || x === w + 'ه' || x === w + 'يه'; }); }); }, x = f(A), y = f(B); return x.length > 0 && y.length > 0 && !x.some(function (w) { return y.indexOf(w) >= 0; }); });
  }
  /** Are the kinds on a card told apart by a stated fact, or only by wording? */
  function hardKinds(offers) { return offers.some(function (a, i) { return offers.some(function (b, j) { return j > i && hard(a, b); }); }); }
  function kinds(offers) { return variants(offers.map(function (o) { return o.item.name; }), function (i, j) { return otherSize(offers[i], offers[j]); }); }
  /** An Arabic name and an English one that share a word by its sound: «سكري» and «Sukkari», «سوني» and «Sony». */
  var SND = { 'ب': 'b', 'ت': 't', 'ث': 'th', 'ج': 'g', 'ح': 'h', 'خ': 'kh', 'د': 'd', 'ذ': 'd', 'ر': 'r', 'ز': 'z', 'س': 's', 'ش': 'sh', 'ص': 's', 'ض': 'd', 'ط': 't', 'ظ': 'z', 'غ': 'g', 'ف': 'f', 'ق': 'k', 'ك': 'k', 'ل': 'l', 'م': 'm', 'ن': 'n', 'ه': 'h', 'پ': 'b', 'چ': 'sh', 'ڤ': 'f', 'گ': 'g' };
  function bones(w) {
    var o = /[\u0600-\u06ff]/.test(w) ? w.replace(/^ال(?=.{3})/, '').split('').map(function (c) { return SND[c] || ''; }).join('') : w.toLowerCase().replace(/ph/g, 'f').replace(/ck/g, 'k').replace(/j/g, 'g').replace(/[cq]/g, 'k').replace(/p/g, 'b').replace(/v/g, 'f').replace(/x/g, 'ks').replace(/[aeiouwy]/g, '');
    return o.replace(/(.)\1+/g, '$1');
  }
  function soundsLike(a, b) {
    var W = function (n) { return String(n).split(/[^\p{L}]+/u).map(bones).filter(function (x) { return x.length >= 3; }); }, A = W(a), B = W(b);
    return A.some(function (x) { return B.indexOf(x) >= 0; });
  }
  function variants(names, apart) {
    var of, root = function (i) { while (of[i] !== i) i = of[i]; return i; }, i, j, ar = names.map(function (n) { return /[\u0600-\u06ff]/.test(n); }), off = [];
    var differ = function (i, j) { var u = unlike([names[i], names[j]], true); return u[0].length && u[1].length || clashing(features(names[i]), features(names[j])) || otherSpec(names[i], names[j]) || apart && apart(i, j); };
    var link = function (ok) { of = names.map(function (n, i) { return i; }); for (i = 0; i < names.length; i++) for (j = i + 1; j < names.length; j++) if (off.indexOf(i + '-' + j) < 0 && ok(i, j)) of[root(j)] = root(i); };
    for (i = 0; i < names.length; i++) for (j = i + 1; j < names.length; j++) if (differ(i, j)) off.push(i + '-' + j);
    link(function () { return true; });
    // two Arabic names told apart are not one because an English name shows no difference from either: that one goes with the name it sounds like
    if (off.some(function (p) { p = p.split('-'); return root(+p[0]) === root(+p[1]); })) link(function (i, j) { return ar[i] === ar[j] || soundsLike(names[i], names[j]); });
    var by = {}; names.forEach(function (n, k) { var r = root(k); (by[r] = by[r] || []).push(k); });
    var l = Object.keys(by).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return by[k]; }); return l.length > 1 ? l : null;
  }
  /** The buyer wants one of the kinds on a card: the other offers stay on it as alternatives, with their price, and count in no total. */
  function prefer(groups, gi, keep) {
    var gs = cloneGroups(groups), g = gs[gi]; if (!g) return gs;
    Object.keys(g.members).map(Number).forEach(function (s) { if (keep.indexOf(s) < 0) { g.alt[s] = g.members[s]; delete g.members[s]; delete g.conf[s]; } });
    g.manual = true; return tidy(gs);
  }
  /** Puts the alternatives of a card back beside the others. */
  function unprefer(g) { Object.keys(g.alt || {}).forEach(function (s) { g.members[s] = g.alt[s]; g.conf[s] = 1; }); g.alt = {}; return g; }
  function compare(suppliers, groups, opts) {
    opts = opts || {};
    var vat = opts.vat === undefined ? VAT : opts.vat, overhead = Math.max(0, +opts.overhead || 0);
    var W = Object.assign({ price: 50, delivery: 20, payment: 15, warranty: 15 }, opts.weights || {});
    var cheapK = opts.cheapBelow || 0.6, highK = opts.highAbove || 1.25, S = suppliers.length, lim = opts.needs && opts.needs.lim || {};
    var lines = groups.map(function (g, gi) {
      // v2: with confirmedOnly, a line the buyer has not confirmed counts nowhere (no price, no total, no flag)
      if (opts.confirmedOnly && (!g.ok || g.out)) {
        var k0 = Object.keys(g.members).map(Number).sort(function (a, b) { return a - b; })[0], it0 = k0 === undefined ? null : suppliers[k0].items[g.members[k0]];
        return { gi: gi, pending: true, alts: [], label: it0 ? it0.name : '', refUnit: '', refName: '', refQty: 0, qtyDiff: false, dim: null, offers: [], bySup: offerMap([], S), min: 0, max: 0, median: 0, cheapest: null, conf: 1 };
      }
      var offers = [], ks = Object.keys(g.members).map(Number).sort(function (a, b) { return a - b; });
      ks.forEach(function (s) {
        var it = suppliers[s].items[g.members[s]]; if (!it) return;
        var inc = !!(suppliers[s].meta && suppliers[s].meta.vatIncluded);
        var of1 = { s: s, item: it, cont: contents(it), priceEx: inc ? it.price / (1 + vat) : it.price, conf: g.conf[s] === undefined ? 1 : g.conf[s] }, sm = suppliers[s].meta || {}; offers.push(of1);
        // what the buyer's own limits rule out is shown and never bought: an article that expires too soon, a delivery that comes too late
        var wx = opts.needs && g.nk !== undefined && opts.needs[g.nk].exp || lim.exp; if (wx) { if (!it.exp) of1.noExp = wx; else if (it.exp < wx) of1.bar = { k: 'exp', has: it.exp, want: wx }; }
        if (!of1.bar && lim.days > 0 && +sm.deliveryDays > lim.days) of1.bar = { k: 'days', has: +sm.deliveryDays, want: lim.days }; if (!of1.bar && lim.war > 0 && sm.warrantyMonths !== undefined && sm.warrantyMonths !== null && sm.warrantyMonths !== '' && +sm.warrantyMonths < lim.war) of1.bar = { k: 'war', has: +sm.warrantyMonths, want: lim.war };
      });
      // a roll is one roll beside «a pack of 6 rolls»: said by its own name, when the prices agree with it
      var need = opts.needs && g.nk !== undefined ? opts.needs[g.nk] : null, packs = offers.filter(function (o) { return o.cont.explicit && o.cont.c.pc > 1; });
      if (packs.length) offers.forEach(function (o) { if (o.cont.explicit || !/(?:^|[^\p{L}])(?:لفة|لفه|رول|roll|حبة|حبه|قطعة|piece)(?![\p{L}])/iu.test(o.item.name + ' ' + (o.item.unit || ''))) return; var near = packs.some(function (x) { var k = o.priceEx / (x.priceEx / x.cont.c.pc); return k > 0.4 && k < 2.5; }); if (near) { o.cont = { c: { pc: 1 }, explicit: true, container: o.cont.container }; o.one = true; } });
      // choose the comparison dimension: the one most stated offers share (weights before pieces)
      var stated = offers.filter(function (o) { return o.cont.explicit; });
      var dim = null, bestN = 0;
      DIM_ORDER.forEach(function (d) { var n = stated.filter(function (o) { return o.cont.c[d]; }).length; if (n > bestN) { bestN = n; dim = d; } });
      if (need && need.d && stated.some(function (o) { return o.cont.c[need.d]; })) dim = need.d;
      var ref = offers[0], refF = 1;
      if (dim) {
        var fs = {}; stated.forEach(function (o) { if (o.cont.c[dim]) fs[o.cont.c[dim]] = (fs[o.cont.c[dim]] || 0) + 1; });
        // the most common unit wins; on a tie, the unit of the first quote
        var first = stated.filter(function (o) { return o.cont.c[dim]; })[0].cont.c[dim];
        refF = +Object.keys(fs).sort(function (x, y) { return fs[y] - fs[x] || (+y === first) - (+x === first); })[0];
        if (dim === 'pc' && offers.some(function (o) { return o.one; })) refF = 1; // the price of one roll, not of 0.1667 of a pack
        ref = stated.filter(function (o) { return o.cont.c[dim] === refF; })[0];
      }
      offers.forEach(function (o) {
        o.status = 'same'; o.perRef = o.priceEx; o.qtyRef = o.item.qty;
        if (!dim) return;
        if (o.cont.c[dim] && (o.cont.explicit || dim !== 'pc')) {
          var f = o.cont.c[dim] / refF;
          o.perRef = o.priceEx / f; o.qtyRef = o.item.qty * f;
          if (Math.abs(f - 1) > 1e-9) o.status = 'converted';
        } else if (o.cont.explicit) o.status = 'unclear'; // says what it is, but not in a unit the others use (kg vs pieces)
        else o.status = 'pending';
      });
      // v2: a conversion the buyer confirmed on the card is the one used (never a guess)
      if (g.fac) offers.forEach(function (o) {
        var f = g.fac[o.s]; if (!(f > 0)) return;
        o.perRef = o.priceEx / f; o.qtyRef = o.item.qty * f; o.status = Math.abs(f - 1) < 1e-9 ? 'same' : 'converted'; o.confirmed = true;
      });
      offers.forEach(function (o) { if (o.bar) o.status = 'unclear'; });
      // offers that did not say what their unit holds: compare the price with the stated ones
      var known = offers.filter(function (o) { return o.status === 'same' || o.status === 'converted'; });
      var kMed = median(known.map(function (o) { return o.perRef; }));
      var mults = { 1: 1 };
      if (dim === 'pc') stated.forEach(function (o) { var k = o.cont.c.pc / refF; if (k > 1) mults[k] = 1; else if (k < 1) mults[1 / k] = 1; if (o.cont.c.pc > 1) mults[o.cont.c.pc] = 1; });
      if (ref && ref.cont.c.pc > 1) mults[ref.cont.c.pc] = 1;
      offers.forEach(function (o) {
        if (o.status !== 'pending') return;
        if (!kMed) { o.status = 'same'; return; }
        var r = o.priceEx / kMed, best = null;
        // which reading of "one unit" makes this price sit with the others? (per piece, per pack of N, or the same pack)
        Object.keys(mults).map(Number).forEach(function (k) { [k, 1 / k].forEach(function (f) { var d = Math.abs(Math.log(r / f)); if (r / f >= 0.62 && r / f <= 1.6 && (!best || d < best.d)) best = { f: f, d: d }; }); });
        if (!best) { o.status = 'unclear'; return; }
        o.perRef = o.priceEx / best.f; o.qtyRef = o.item.qty * best.f;
        o.status = Math.abs(best.f - 1) < 1e-9 ? 'assumed' : 'assumedPack'; o.packF = best.f;
      });
      // two offers that come to about the same money, one at 15 × 62 and the other at 180 × 5.25: one sells by the case and the other by the bottle, whatever
      // the names say. The case is taken as 12 bottles, and the card shows it to the buyer to confirm (31 Dec 2026)
      if (!g.fac && offers.length > 1) {
        var fair = offers.filter(function (o) { return o.status === 'same' || o.status === 'converted'; }), near = function (a, b) { return Math.abs(Math.log(a.qtyRef / b.qtyRef)) < 0.7 && Math.abs(Math.log(a.perRef / b.perRef)) < 0.9; };
        var base = null, most = 0; fair.forEach(function (a) { var n = fair.filter(function (b) { return near(a, b); }).length + (a === ref ? 0.5 : 0); if (n > most) { most = n; base = a; } });
        if (base) fair.forEach(function (o) {
          var K = base.qtyRef / o.qtyRef, R = o.perRef / base.perRef; if (o === base || !(K >= 2.9 || K <= 0.345) || !(Math.abs(Math.log(R / K)) < 0.5)) return;
          var whole = K > 1 ? Math.abs(K - Math.round(K)) < 0.02 * K : Math.abs(1 / K - Math.round(1 / K)) < 0.02 / K;
          o.hint = whole ? (K > 1 ? Math.round(K) : 1 / Math.round(1 / K)) * o.priceEx / o.perRef : null; o.perRef /= K; o.qtyRef *= K; o.status = 'assumedPack'; o.packF = K;
        });
      }
      // how much is bought: what the buyer typed on the card, then their list, then the quantity most quotes were asked for (31 Dec 2026: the largest
      // quoted one made a buyer of 30 litres pay for 40)
      var asked = offers.filter(function (o) { return o.status !== 'unclear'; }).map(function (o) { return o.qtyRef; }), same = function (v) { return asked.filter(function (x) { return Math.abs(x - v) <= 0.001 * v; }).length; };
      var refQty = asked.length ? asked.slice().sort(function (a, b) { return same(b) - same(a) || b - a; })[0] : 0, wantBy = null;
      if (g.q > 0) { refQty = g.q; wantBy = 'typed'; }
      else if (need && need.n > 0) { if (need.d && dim && need.d === dim) { refQty = need.q / refF; wantBy = 'list'; } else if (need.d === 'pc' && !dim) { refQty = need.q; wantBy = 'list'; } else {
          // «10 علب شاي»: so many of the box the quotes write; «2 bags of 10 kg sugar» says itself what the bag holds
          var nc = need.box ? contents({ name: need.name, unit: '' }).c : {}, by = {}, bf = null;
          if (need.box) offers.forEach(function (o) { if (o.status !== 'unclear' && o.perRef > 0 && tokens(o.item.name + ' ' + (o.item.unit || '')).some(function (t) { return t.t === need.box; })) { var k = Math.round(o.priceEx / o.perRef * 1e6) / 1e6; by[k] = (by[k] || 0) + 1; if (bf === null || by[k] > by[bf]) bf = k; } });
          if (bf !== null) { refQty = need.n * bf; wantBy = 'list'; } else if (dim === 'kg' && nc.kg) { refQty = need.n * nc.kg / refF; wantBy = 'list'; } else wantBy = 'ask';
        } }
      var qtyDiff = offers.some(function (o) { return o.status !== 'unclear' && refQty && Math.abs(o.qtyRef - refQty) / refQty > 0.05; });
      // a pack is bought whole: 30 litres out of 20-litre cans is two cans. What is sold loose, by the metre or the kilo, is bought to the measure
      offers.forEach(function (o) {
        var f = o.perRef > 0 ? o.priceEx / o.perRef : 1, k = refQty / f, near = Math.round(k), loose = o.cont.container && MEASURE[o.cont.container] || Math.abs(o.item.qty - Math.round(o.item.qty)) > 1e-9;
        o.packs = Math.abs(k - near) <= 1e-6 * Math.max(1, k) + 1e-9 ? near : loose ? k : Math.ceil(k - 1e-9); if (o.item.moq > o.packs + 1e-9) { o.moq = o.item.moq; o.packs = o.item.moq; } o.over = o.packs * f - refQty; if (o.over < 1e-6 * refQty) o.over = 0;
        o.cost = o.packs * o.priceEx;
      });
      var usable = offers.filter(function (o) { return o.status !== 'unclear'; });
      var med = median(usable.map(function (o) { return o.perRef; }));
      var plainU = usable.filter(function (o) { return !o.moq; }), minU = plainU.length ? plainU : usable; // a price that needs more than is wanted is no best price
      var min = minU.length ? Math.min.apply(null, minU.map(function (o) { return o.perRef; })) : 0;
      var max = usable.length ? Math.max.apply(null, usable.map(function (o) { return o.perRef; })) : 0;
      var cheapest = minU.filter(function (o) { return o.perRef === min; })[0] || null;
      offers.forEach(function (o) {
        o.flags = [];
        if (o.status === 'unclear') o.flags.push('unit');
        if (usable.length >= 2 && o.status !== 'unclear') {
          var others = usable.filter(function (x) { return x !== o; }).map(function (x) { return x.perRef; }), om = median(others);
          if (om && o.perRef < cheapK * om) o.flags.push('cheap');
          if (usable.length >= 3 && med && o.perRef > highK * med) o.flags.push('high');
          if (usable.length === 2 && om && o.perRef > 1.4 * om) o.flags.push('high');
        }
        o.cheapest = cheapest === o && usable.length > 1;
        if (o.conf < 0.62) o.flags.push('conf');
      });
      var label = (need && need.name) || (ref && ref.item.name) || (offers[0] && offers[0].item.name) || '';
      var alts = Object.keys(g.alt || {}).map(Number).map(function (s) { var it = suppliers[s].items[g.alt[s]], inc = !!(suppliers[s].meta && suppliers[s].meta.vatIncluded); return it ? { s: s, item: it, priceEx: inc ? it.price / (1 + vat) : it.price } : null; }).filter(Boolean);
      return { gi: gi, alts: alts, label: label, refUnit: ref ? (ref.item.unit || '') : '', refName: ref ? ref.item.name : '', refQty: refQty, qtyDiff: qtyDiff, dim: dim, offers: offers, bySup: offerMap(offers, S), min: min, max: max, median: med, cheapest: cheapest ? cheapest.s : null, conf: g.conf.min === undefined ? 1 : g.conf.min, manual: !!g.manual, ok: !!g.ok, need: need, wantBy: wantBy, refF: refF };
    });
    function offerMap(offers, n) { var m = []; for (var i = 0; i < n; i++) m.push(null); offers.forEach(function (o) { m[o.s] = o; }); return m; }
    var priced = lines.filter(function (l) { return l.offers.some(function (o) { return o.status !== 'unclear'; }); });
    // per supplier
    var sup = suppliers.map(function (sp, s) {
      var covered = 0, totalEx = 0, missing = [], adj = 0, quoted = 0, quotedEx = 0, unclear = 0;
      priced.forEach(function (l) {
        var o = l.bySup[s];
        if (o && o.status !== 'unclear') { covered++; totalEx += o.cost; adj += o.cost; }
        else {
          if (o) unclear++;
          missing.push(l.gi);
          var alt = l.offers.filter(function (x) { return x.status !== 'unclear'; }).map(function (x) { return x.cost; });
          adj += alt.length ? Math.max.apply(null, alt) : 0; // a missing line is priced at the dearest other offer for fair scoring
        }
      });
      (sp.items || []).forEach(function (it) { quoted += it.total || it.qty * it.price; });
      quotedEx = sp.meta && sp.meta.vatIncluded ? quoted / (1 + vat) : quoted;
      // what this quote takes off and adds: the discount on what is bought from it, the delivery charge once
      var mt = sp.meta || {}, basis = mt.vatIncluded ? 1 + vat : 1, shipB = mt.vatIncluded || mt.shipInc ? 1 + vat : 1, own = 0;
      priced.forEach(function (l) { var o = l.bySup[s]; if (o && o.status !== 'unclear') own += o.priceEx * o.item.qty; });
      var dMin = mt.disc && +mt.disc.min > 0 ? mt.disc.min / basis : 0, discEx = !mt.disc || !covered || dMin && totalEx < dMin - 0.005 ? 0 : mt.disc.pct ? totalEx * mt.disc.pct : Math.min(totalEx, (+mt.disc.amt || 0) / basis * (quotedEx > 0 && !dMin ? Math.min(1, own / quotedEx) : 1));
      var shipKnown = mt.ship !== undefined && mt.ship !== null, si = shipIn(mt, vat), feeEx = covered && shipKnown ? si.fee / shipB : 0, sh0 = covered && shipKnown ? shipOf(mt, (totalEx - discEx) * basis, vat) : 0, goodsEx = totalEx, shipEx = (sh0 || 0) / shipB;
      if (sh0 === null) shipKnown = false; // free from 500 up, this order is smaller, and the quote doesn't say what it then costs
      totalEx = totalEx - discEx + shipEx; adj = adj - discEx + shipEx;
      return { s: s, name: sp.name, minEx: +mt.minSum > 0 ? mt.minSum / basis : 0, feeEx: feeEx, dMin: dMin, dPct: mt.disc && mt.disc.pct || 0, dAmt: mt.disc && !mt.disc.pct ? (+mt.disc.amt || 0) / basis : 0, shipWhole: !!mt.shipWhole && !(+mt.shipMin > 0), shipMin: si.min ? si.min / basis : null, shipLow: covered && +mt.shipMin > 0 && !shipKnown ? +mt.shipMin : null, goodsEx: goodsEx, discEx: discEx, shipEx: shipEx, shipKnown: shipKnown, discPct: discEx > 0 && mt.disc.pct || null, offers: (mt.skip || []).map(function (x) { return { say: x.say, saveEx: x.pct ? goodsEx * x.pct : Math.min(goodsEx, (+x.amt || 0) / basis) }; }), covered: covered, lines: priced.length, complete: covered === priced.length && priced.length > 0, missing: missing, unclear: unclear, alts: priced.filter(function (l) { return l.alts.some(function (a) { return a.s === s; }); }).length,
        totalEx: totalEx, vat: totalEx * vat, totalInc: totalEx * (1 + vat), adj: adj, quoted: quoted, quotedEx: quotedEx, vatIncluded: !!(sp.meta && sp.meta.vatIncluded),
        deliveryDays: num0(sp.meta && sp.meta.deliveryDays), paymentDays: num0(sp.meta && sp.meta.paymentDays), warrantyMonths: num0(sp.meta && sp.meta.warrantyMonths), upfront: num0(mt.upfront) || null, validDays: num0(mt.validDays) || null };
    });
    function num0(v) { return v === null || v === undefined || v === '' || !isFinite(+v) ? null : Math.max(0, +v); }
    // best single supplier: complete offers first, then the most lines covered, then the lowest cost
    var single = null;
    sup.forEach(function (x) { x.tooSmall = !!(x.covered && x.minEx && x.goodsEx < x.minEx - 0.005); if (x.tooSmall) x.complete = false; });
    var complete = sup.filter(function (x) { return x.complete; }).sort(function (a, b) { return a.totalEx - b.totalEx; });
    if (complete.length) single = complete[0];
    else if (sup.length) single = sup.slice().sort(function (a, b) { return a.tooSmall - b.tooSmall || b.covered - a.covered || a.adj - b.adj; })[0];
    var dearestComplete = complete.length ? complete[complete.length - 1] : null;
    // cheapest per line, every supplier allowed
    var splitPlan = planFor(allIdx(S));
    // the best practical plan: try every set of suppliers, counting the extra cost of each added supplier
    var practical = null, combos = subsets(S, S <= 12 ? S : 3);
    // a written discount is for the quote as a whole, so a part order counts it only when every line that supplier priced is bought from it:
    // each set is tried once with the cheapest price per line, and once with each supplier's quote taken whole
    var plans = [];
    combos.forEach(function (set) { plans.push(planFor(set)); if (set.length > 1) set.forEach(function (w) { if (sup[w].discEx > 0 || sup[w].shipMin || sup[w].shipWhole) plans.push(planFor(set, w)); if (sup[w].shipMin) plans.push(planFor(set, undefined, w)); }); });
    // where a delivery or a discount hangs on how much is bought, the cheapest price per line is not the cheapest order: every share is tried when they
    // are few, and otherwise the best plans are improved line by line until no move saves
    if (sup.some(function (x) { return x.minEx > 0 || x.discEx > 0 || x.feeEx > 0 || x.shipMin || x.shipWhole || x.dMin; })) plans = plans.concat(better(plans));
    plans.forEach(function (p) {
      if (!p.feasible || p.tooSmall.length) return; if (p.shipUnder.length && p.used.length > 1) return; // its delivery would no longer be free, and the quote doesn't say what it costs
      var cost = p.totalEx + overhead * Math.max(0, p.used.length - 1);
      if (!practical || cost < practical.cost - 0.005 || (Math.abs(cost - practical.cost) < 0.005 && p.used.length < practical.used.length)) { practical = p; practical.cost = cost; }
    });
    function allIdx(n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; }
    function subsets(n, maxK) { var out = []; for (var mask = 1; mask < (1 << n); mask++) { var set = []; for (var i = 0; i < n; i++) if (mask & (1 << i)) set.push(i); if (set.length <= maxK) out.push(set); } return out; }
    function planFor(set, whole, reach) {
      // enough is taken from «reach» for its delivery to stay free: the lines where it costs least above the cheapest offer come to it first
      var pull = {};
      if (reach !== undefined) {
        var have = 0, opts2 = [];
        priced.forEach(function (l) { var b = null, w = l.bySup[reach]; if (!w || w.status === 'unclear') return; l.offers.forEach(function (o) { if (o.status === 'unclear' || set.indexOf(o.s) < 0) return; if (!b || o.cost < b.cost - 1e-9) b = o; }); if (b === w) have += w.cost; else opts2.push({ gi: l.gi, more: (w.cost - b.cost) / w.cost, cost: w.cost }); });
        opts2.sort(function (a, b) { return a.more - b.more; }).forEach(function (x) { if (have < sup[reach].shipMin - 0.005) { pull[x.gi] = true; have += x.cost; } });
      }
      var pick = [], feasible = true;
      priced.forEach(function (l) {
        var best = null; l.offers.forEach(function (o) { if (o.status === 'unclear' || set.indexOf(o.s) < 0) return; if (!best || o.cost < best.cost - 1e-9) best = o; });
        if (whole !== undefined) { var wo = l.bySup[whole]; if (wo && wo.status !== 'unclear') best = wo; }
        if (pull[l.gi]) best = l.bySup[reach];
        if (!best) { feasible = false; pick.push({ gi: l.gi, s: null }); return; }
        pick.push({ gi: l.gi, s: best.s, cost: best.cost });
      });
      return tally(set, pick, feasible);
    }
    // what a supplier takes off and charges for its share of the order
    function takesOff(s, goods, n) { var x = sup[s]; if (x.dMin) return goods >= x.dMin - 0.005 ? x.dPct ? goods * x.dPct : Math.min(goods, x.dAmt) : 0; return x.discEx > 0 && n === x.covered ? x.discEx : 0; }
    function charges(s, net, n) { var x = sup[s]; if (x.shipMin) return net >= x.shipMin - 0.005 ? 0 : x.feeEx > 0 ? x.feeEx : null; if (x.shipWhole) return n === x.covered ? 0 : x.feeEx > 0 ? x.feeEx : null; return x.shipEx; }
    function tally(set, pick, feasible) {
      var total = 0, used = {}, cnt = {}, disc = 0, ship = 0, lost = [], under = [], small = [];
      pick.forEach(function (k) { if (k.s === null) return; total += k.cost; used[k.s] = (used[k.s] || 0) + k.cost; cnt[k.s] = (cnt[k.s] || 0) + 1; });
      var u = Object.keys(used).map(Number).sort(function (a, b) { return used[b] - used[a]; });
      u.forEach(function (s) { var d = takesOff(s, used[s], cnt[s]), c = charges(s, used[s] - d, cnt[s]); disc += d; if (sup[s].discEx > 0 && !d) lost.push(s); if (c === null) under.push(s); else ship += c; if (sup[s].minEx && used[s] < sup[s].minEx - 0.005) small.push(s); });
      return { set: set, feasible: feasible, goodsEx: total, discEx: disc, shipEx: ship, lostDisc: lost, shipUnder: under, tooSmall: small, totalEx: total - disc + ship, used: u, share: used, pick: pick };
    }
    function better(from) {
      var N = priced.map(function (l) { return l.offers.filter(function (o) { return o.status !== 'unclear'; }).map(function (o) { return { s: o.s, cost: o.cost }; }); }), n = N.length, ways = N.reduce(function (a, o) { return a * o.length; }, 1), used = [], cnt = [];
      if (!n || !ways) return [];
      var worth = function (at) {
        var i, c = 0, k = 0; for (i = 0; i < S; i++) used[i] = cnt[i] = 0; for (i = 0; i < n; i++) { var o = N[i][at[i]]; used[o.s] += o.cost; cnt[o.s]++; }
        for (i = 0; i < S; i++) k += cnt[i] ? 1 : 0;
        for (i = 0; i < S; i++) if (cnt[i]) { if (sup[i].minEx && used[i] < sup[i].minEx - 0.005) return Infinity; var d = takesOff(i, used[i], cnt[i]), h = charges(i, used[i] - d, cnt[i]); if (h === null) { if (k > 1) return Infinity; h = 0; } c += used[i] - d + h; }
        return c + overhead * (k - 1) + k * 1e-7; // of two orders that cost the same, the one from fewer suppliers
      };
      var plan = function (at) { return tally(allIdx(S), at.map(function (k, i) { return { gi: priced[i].gi, s: N[i][k].s, cost: N[i][k].cost }; }), true); }, at, best = Infinity, top = null, i, j;
      if (ways <= 20000) {
        at = N.map(function () { return 0; });
        for (;;) { var c = worth(at); if (c < best - 1e-9) { best = c; top = at.slice(); } for (i = 0; i < n; i++) { if (++at[i] < N[i].length) break; at[i] = 0; } if (i === n) break; }
        return top ? [plan(top)] : [];
      }
      var start = from.filter(function (p) { return p.feasible; }).map(function (p) { var a = p.pick.map(function (k, i) { return N[i].findIndex(function (o) { return o.s === k.s; }); }); return { a: a, c: worth(a) }; }).sort(function (x, y) { return x.c - y.c; }).slice(0, 6), out = [];
      start.forEach(function (st) {
        at = st.a; best = st.c;
        for (var round = 0, moved = true; moved && round < 12; round++) {
          moved = false;
          for (i = 0; i < n; i++) for (var a1 = 0; a1 < N[i].length; a1++) { var was = at[i]; if (a1 === was) continue; at[i] = a1; var c1 = worth(at); if (c1 < best - 1e-6) { best = c1; moved = true; continue; }
            var kept = false; if (n <= 40) for (j = i + 1; j < n && !kept; j++) for (var a2 = 0; a2 < N[j].length; a2++) { var w2 = at[j]; if (a2 === w2) continue; at[j] = a2; var c2 = worth(at); if (c2 < best - 1e-6) { best = c2; moved = kept = true; break; } at[j] = w2; }
            if (!kept) at[i] = was; }
        }
        out.push(plan(at));
      });
      return out;
    }
    // money compared on the same lines as the single supplier
    function savingVs(p) { if (!single || !p) return { amount: 0, pct: 0 }; var base = single.complete ? single.totalEx : null; if (base === null) { base = 0; p.pick.forEach(function (k) { var l = linesById(k.gi); var o = l.bySup[single.s]; base += o && o.status !== 'unclear' ? o.cost : (k.cost || 0); }); base += single.shipEx - single.discEx; } return { amount: base - p.totalEx, pct: base ? (base - p.totalEx) / base : 0, base: base }; }
    function linesById(gi) { return lines[gi]; }
    // savings: before VAT for the maths, and as paid (VAT added, the handling cost of extra suppliers taken off)
    if (splitPlan) { var sv = savingVs(splitPlan); splitPlan.saving = sv.amount; splitPlan.savingPct = sv.pct; splitPlan.savingInc = sv.amount * (1 + vat); splitPlan.totalInc = splitPlan.totalEx * (1 + vat); }
    if (practical) {
      var sv2 = savingVs(practical), oh = overhead * Math.max(0, practical.used.length - 1);
      practical.overheadTotal = oh; practical.saving = sv2.amount - oh; practical.savingPct = sv2.base ? practical.saving / sv2.base : 0;
      practical.totalInc = practical.totalEx * (1 + vat) + oh; practical.savingInc = sv2.amount * (1 + vat) - oh;
    }
    // weighted score
    var minAdj = Math.min.apply(null, sup.map(function (x) { return x.adj || Infinity; }));
    var dd = sup.map(function (x) { return x.deliveryDays; }).filter(function (v) { return v !== null; });
    var pd = sup.map(function (x) { return x.paymentDays; }).filter(function (v) { return v !== null; });
    var wm = sup.map(function (x) { return x.warrantyMonths; }).filter(function (v) { return v !== null; });
    var minD = dd.length ? Math.min.apply(null, dd) : null, maxP = pd.length ? Math.max.apply(null, pd) : null, maxW = wm.length ? Math.max.apply(null, wm) : null;
    sup.forEach(function (x) {
      var sc = {
        price: x.adj ? minAdj / x.adj : 0,
        delivery: x.deliveryDays === null || minD === null ? 0.5 : (Math.max(minD, 1)) / Math.max(x.deliveryDays, 1),
        payment: x.paymentDays === null || !maxP ? (maxP === 0 ? 1 : 0.5) : x.paymentDays / maxP,
        warranty: x.warrantyMonths === null || !maxW ? (maxW === 0 ? 1 : 0.5) : x.warrantyMonths / maxW
      };
      var tw = 0, acc = 0; Object.keys(sc).forEach(function (k) { var w = Math.max(0, +W[k] || 0); tw += w; acc += w * sc[k]; });
      x.parts = sc; x.score = tw ? Math.round(acc / tw * 100) : 0;
    });
    var ranked = sup.slice().sort(function (a, b) { return b.score - a.score || a.adj - b.adj; });
    return { vat: vat, overhead: overhead, weights: W, lines: lines, priced: priced, sup: sup, single: single, dearestComplete: dearestComplete, split: splitPlan, practical: practical, ranked: ranked, S: S };
  }

  /* ----------------------------------------------------- negotiation points */
  /** Lines where supplier s is dearer than the best offer: what to ask for and how much it saves. */
  function negotiation(res, s) {
    var out = [];
    res.priced.forEach(function (l) {
      var o = l.bySup[s]; if (!o || o.status === 'unclear') return;
      var best = l.offers.filter(function (x) { return x.status !== 'unclear' && !x.moq && x.s !== s && !(x.flags.indexOf('cheap') >= 0); }).sort(function (a, b) { return a.perRef - b.perRef; })[0];
      if (!best || best.perRef >= o.perRef * 0.97) return;
      var target = best.perRef, gap = (o.perRef - target) * l.refQty;
      out.push({ gi: l.gi, label: l.label, unit: l.refUnit, qty: l.refQty, now: o.perRef, target: target, by: best.s, gap: gap, pct: (o.perRef - target) / o.perRef, dearest: l.offers.filter(function (x) { return x.status !== 'unclear'; }).every(function (x) { return x.perRef <= o.perRef + 1e-9; }) });
    });
    return out.sort(function (a, b) { return b.gap - a.gap; });
  }

  /* -------------------------------------------------------- DASHIO reading */
  // Arabic counted nouns: 1 بنداً واحداً, 2 بندين, 3-10 بنود, 11+ بنداً
  function arN(n, one, two, few, many) { return n === 1 ? one : n === 2 ? two : (n >= 3 && n <= 10 ? n + ' ' + few : n + ' ' + many); }
  function arDays(n) { return arN(n, 'يوم واحد', 'يومين', 'أيام', 'يوماً'); }
  function arMonths(n) { return arN(n, 'شهر', 'شهرين', 'أشهر', 'شهراً'); }
  function enN(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  var TX = {
    ar: {
      tBar: function (n) { return (n === 1 ? 'عرض واحد لا يحقق' : n === 2 ? 'عرضان لا يحققان' : n + (n < 11 ? ' عروض لا تحقق' : ' عرضاً لا يحقق')) + ' شرطك'; }, aBar: 'أخرجناه من الحساب والتوصية. إن قبلته، غيّر الشرط في قائمتك.', bar: { exp: function (h, w) { return 'ينتهي ' + h + '، وطلبت ألا يقل عن ' + w; }, days: function (h, w) { return 'التسليم خلال ' + arDays(h) + '، وطلبت ' + arDays(w); }, war: function (h, w) { return 'الضمان ' + arMonths(h) + '، وطلبت ' + arMonths(w); } }, barAll: function (x) { return ' لا عرض يحقق شرطك في: ' + x + '.'; },
      tNoExp: 'عروض لم تكتب تاريخ الصلاحية', aNoExp: 'اسأل المورد عن التاريخ قبل الشراء، لأنك وضعت حداً له.', tLeast: 'أقل كمية عند المورد أكبر من حاجتك', aLeast: 'حسبنا ثمن الكمية التي يبيعها، لا ما تحتاجه فقط.', tTiny: function (n) { return 'طلبك أقل من الحد الأدنى عند «' + n + '»'; }, bTiny: function (a, b) { return 'أقل طلب عنده ' + a + '، وما تشتريه منه ' + b + '.'; }, aTiny: 'لم نوصِ به. اسأله إن كان يقبل طلباً أصغر.',
      lines: function (n) { return arN(n, 'بند واحد', 'بندان', 'بنود', 'بنداً'); },
      linesAcc: function (n) { return arN(n, 'بنداً واحداً', 'بندين', 'بنود', 'بنداً'); },
      sups: function (n) { return n === 2 ? 'موردَين' : n + ' موردين'; },
      buyAll: function (n, tot, vs, gap, pct, x) { return 'اشترِ الطلب كاملاً من «' + n + '» بـ ' + tot + ' شامل الضريبة' + (x ? ' (' + x + ')' : '') + (vs ? '، وتوفر ' + gap + ' (' + pct + ') مقارنة بـ«' + vs + '»' : '') + '.'; },
      splitTop: function (names, tot, x, amt, one, oneTot, oh) { return 'قسّم الطلب بين ' + names + ' بـ ' + tot + ' شامل الضريبة' + (x ? ' (' + x + ')' : '') + '. هذا أقل بـ ' + amt + ' من شراء الطلب كله من «' + one + '» بـ ' + oneTot + (oh ? '، بعد احتساب تكلفة المورد الإضافي' : '') + '.'; },
      noneComplete: function (n, cov, lines) { return 'لا يوجد مورد سعّر كل البنود؛ أقربهم «' + n + '» (' + cov + ' من ' + lines + ')، لذا الأفضل أن تقسم الطلب.'; },
      noneSplit: function (names, tot) { return ' التقسيم بين ' + names + ' يغطي كل البنود بـ ' + tot + ' قبل الضريبة.'; },
      empty: 'ألصق عروض الموردين أو ارفعها لتبدأ المقارنة.', one: 'أضف عرض مورد ثانٍ على الأقل لتظهر المقارنة.',
      tSingle: function (n) { return 'أفضل مورد واحد: ' + n; }, tSingle2: function (n) { return 'إذا أردت مورداً واحداً فقط: ' + n; },
      bSingle: function (tot, nxt, gap) { return 'إجماليه ' + tot + ' قبل الضريبة لكل البنود' + (nxt ? '، وأقرب منافس له «' + nxt + '» أغلى بـ ' + gap : '') + '.'; },
      aSingle: 'مناسب إذا أردت فاتورة واحدة ومتابعة أقل.', aValid: function (d) { return 'عرضه صالح ' + arDays(+d) + ' من تاريخه، فاعتمده قبل أن ينتهي.'; },
      tSplit: function (k) { return 'التقسيم الذكي على ' + TX.ar.sups(k) + ' يوفر أكثر'; },
      bSplit: function (amt, pct, base, oh, risk) { return 'يوفر ' + amt + ' شامل الضريبة (' + pct + ') مقارنة بالشراء من «' + base + '» وحده' + (oh ? '، بعد خصم ' + oh + ' تكلفة التعامل مع مورد إضافي' : '') + '.' + (risk ? ' منها ' + risk + ' من سعر منخفض يحتاج تأكيداً.' : ''); },
      aSplit: function (n, k, lines, rest) { return 'انقل ' + TX.ar.linesAcc(k) + ' إلى «' + n + '»: ' + lines + (rest ? '، والباقي من «' + rest + '»' : '') + '.'; },
      tSplitNo: 'تقسيم الطلب لا يستحق العناء هنا',
      bSplitSmall: function (names, amt, p) { return 'التقسيم بين ' + names + ' يوفر ' + amt + ' فقط (' + p + ')، مقابل فاتورتين ومتابعتين.'; },
      bSplitNo: function (amt, oh) { return 'أرخص سعر لكل بند يوفر ' + amt + ' فقط، بينما يكلفك التعامل مع مورد إضافي ' + oh + '.'; },
      aSplitNo: 'اشترِ من مورد واحد، وضع جهدك في التفاوض معه.',
      tNeg: function (n) { return 'فاوض «' + n + '» على هذه البنود'; },
      bNeg: function (items, tot) { return items + '. لو طابق أفضل سعر لديك توفر ' + tot + ' قبل الضريبة.'; },
      tQty: function (n) { return '«' + n + '» سعّر كمية أقل مما تحتاج'; }, bQty: function (l, has, want) { return l + ': ' + has + ' بدل ' + want; }, aQty: 'حسبت سعره على كميتك كاملة. اسأله هل يوفرها بالسعر نفسه.',
      aNeg: 'انسخ نقاط التفاوض الجاهزة من تبويب «التفاوض».',
      tMiss: function (n, k) { return '«' + n + '» لم يسعّر ' + TX.ar.linesAcc(k); },
      bMiss: function (list) { return 'الناقص: ' + list + '. عرضه يبدو أرخص لأنه أقصر.'; },
      splitTot: function (v) { return 'إجمالي الشراء بالتقسيم ' + v + ' شامل الضريبة.'; }, fromSup: function (n, l) { return 'من «' + n + '»: ' + l + '.'; }, tSkip: 'خصم بشرط لم أحسبه', bSkip: function (n, say, v) { return 'لم أحسب عرض «' + n + '»: ' + say + ' (يوفر ' + v + ' قبل الضريبة).'; },
      tAlt: function (k) { return k === 1 ? 'بند عُرض فيه صنف غير الذي تريده' : k === 2 ? 'بندان عُرض فيهما صنف غير الذي تريده' : k + ' عروض لصنف غير الذي تريده'; }, bAlt: function (n, it, v, want) { return '«' + n + '»: ' + it + ' بـ ' + v + '، بدل ' + want; }, aAlt: 'لم أحسبها في أي مجموع. الأسعار قبل الضريبة. إن ناسبك البديل فافتح بطاقته واختره.',
      aMiss: 'اطلب منه تسعير الناقص قبل أن تقارن إجماليه بالآخرين.',
      tCheap: function (item, n) { return 'سعر «' + item + '» عند «' + n + '» منخفض بشكل لافت'; },
      bCheap: function (p, med, pct) { return p + ' مقابل ' + med + ' عند البقية (أقل بـ ' + pct + ').'; },
      aCheap: 'تأكد من الماركة والمواصفة والكمية قبل الاعتماد عليه.',
      tHigh: function (k) { return k === 1 ? 'بند واحد سعره أعلى من السوق بكثير' : TX.ar.lines(k) + ' أسعارها أعلى من السوق بكثير'; },
      bHigh: function (list) { return list + '.'; },
      aHigh: 'لا تقبل هذه الأسعار؛ اطلب تعديلها أو اشترِ هذه البنود من غيره.',
      tVat: 'انتبه: العروض مكتوبة على أساسين مختلفين للضريبة',
      bVat: function (n, before, after) { return 'عرض «' + n + '» مكتوب شاملاً الضريبة (' + before + ') فيبدو الأغلى، لكنه ' + after + ' قبل الضريبة على نفس أساس البقية.'; },
      bVat2: function (n, before, after) { return 'عرض «' + n + '» مكتوب شاملاً الضريبة (' + before + ')، وعلى نفس أساس البقية يصبح ' + after + ' قبل الضريبة.'; },
      aVat: 'وحّدتُ كل العروض قبل الضريبة. تأكد من مفتاح «شامل الضريبة» لكل مورد.',
      tUnit: function (k) { return k === 1 ? 'بند واحد وحدته غير واضحة' : TX.ar.lines(k) + ' وحداتها غير واضحة'; },
      bUnit: function (list) { return list + '. لم أستطع تحويله لوحدة مشتركة فأبعدته عن الإجماليات.'; },
      aUnit: 'اسأل المورد: السعر لكل حبة أم لكل كرتون؟ ثم صحّح السطر.',
      tConv: function (k) { return 'وحّدتُ الوحدات في ' + TX.ar.lines(k); },
      bConv: function (list) { return list + '.'; },
      aConv: 'راجع التحويل في تبويب «المقارنة» إن كان لديك شك.',
      tScore: function (n, sc) { return 'بأوزانك الحالية الأعلى تقييماً «' + n + '» (' + sc + '/100)'; },
      bScore: function (why) { return 'لأنه ' + why + '، رغم أنه ليس الأرخص.'; },
      aScore: 'إن كان السعر أهم لك فارفع وزنه في قسم «القرار».',
      why: { delivery: function (d) { return 'يسلّم خلال ' + arDays(+d); }, payment: function (d) { return 'يمهلك ' + arDays(+d) + ' للدفع'; }, warranty: function (m) { return 'ضمانه ' + arMonths(+m); }, price: 'سعره الأقل' },
      tConf: function (k) { return k === 1 ? 'ربط واحد يحتاج نظرة منك' : arN(k, '', 'ربطان يحتاجان', 'روابط تحتاج', 'رابطاً تحتاج') + ' نظرة منك'; },
      bConf: function (list) { return list + '.'; },
      aConf: 'افتح «مراجعة الربط» وصحّح إن كان الربط خاطئاً.',
      xDisc: function (v, p) { return 'بعد خصم ' + v + (p ? ' (' + p + ')' : ''); }, xShip: function (v) { return 'مع توصيل ' + v; }, xFree: 'والتوصيل مجاني', xLow: function (v) { return 'والتوصيل غير محسوب: مجاني فقط من ' + v; }, least: function (v, n, d) { return ' أقل مبلغ ممكن ' + v + ' بتقسيم الطلب بين ' + n + '، والفرق ' + d + ' فقط.'; }, unmet: function (l) { return ' لا يوجد في أي عرض: ' + l + '.'; },
      tExtra: 'حسبتُ الخصم والتوصيل المكتوبين في العروض', tExtraFlip: function (a, b) { return 'الخصم والتوصيل غيّرا الأرخص: «' + a + '» بدل «' + b + '»'; },
      bExtra: function (n, goods, note, tot) { return '«' + n + '»: بنوده ' + goods + '، وإجماليه ' + tot + ' ' + note; },
      tSpec: function (n) { return n === 1 ? 'تأكد من مواصفة قبل الطلب' : 'تأكد من مواصفات ' + (n === 2 ? 'بندين' : n + ' بنود') + ' قبل الطلب'; }, bSpec: function (l, s, w) { return '«' + l + '» عند ' + s + ' بلا ذكر «' + w + '»، وعرض آخر يذكر ذلك'; }, aSpec: 'اطلب من المورد كتابة المواصفة في العرض، فقد يكون السعر الأقل لصنف أقل.',
      aExtraShip: function (names) { return 'لم يذكر ' + names + ' تكلفة التوصيل، فاسأل عنها قبل أن تعتمد.'; }, aExtraMin: 'خصم يبدأ من مبلغ معين أو توصيل يتغير مع حجم الطلب: حُسب لكل خيار بحسب ما تشتريه من المورد نفسه.', aExtraDisc: 'الخصم محسوب على شراء العرض كاملاً. إن أخذت بعضه فاسأل المورد هل يبقى الخصم.', aExtra: 'كل المبالغ هنا قبل الضريبة.',
      tClose: function (n, gap) { return '«' + n + '» أغلى بـ ' + gap + ' فقط، وشروطه أفضل'; }, bClose: function (list) { return list + '.'; }, aClose: 'إن كانت هذه الشروط تهمك فقد تستحق الفرق. القرار لك.',
      cDel: function (a, b) { return 'يسلّم خلال ' + arDays(+a) + ' بدل ' + arDays(+b); }, cPay: function (a, b, up) { return 'يمهلك ' + arDays(+a) + ' للدفع بدل ' + (b ? arDays(+b) : up ? 'دفع ' + up + ' مقدماً' : 'الدفع نقداً'); }, cWar: function (a, b) { return 'ضمانه ' + arMonths(+a) + ' بدل ' + arMonths(+b); },
      and: ' و', sep: '، ', from: ' ← ', q: function (x) { return '«' + x + '»'; }, at: ' عند '
    },
    en: {
      tBar: function (n) { return n + (n === 1 ? ' offer fails' : ' offers fail') + ' your own limit'; }, aBar: 'Left out of the figures and the advice. If you accept it, change the limit in your list.', bar: { exp: function (h, w) { return 'expires ' + h + ', and you asked for no earlier than ' + w; }, days: function (h, w) { return 'delivery in ' + enN(h, 'day', 'days') + ', and you asked for ' + w; }, war: function (h, w) { return 'warranty of ' + enN(h, 'month', 'months') + ', and you asked for ' + w; } }, barAll: function (x) { return ' No offer meets your limit for: ' + x + '.'; },
      tNoExp: 'Offers that give no expiry date', aNoExp: 'Ask the supplier for the date before you buy, because you set a limit for it.', tLeast: 'A supplier’s smallest quantity is more than you need', aLeast: 'The price counted is for the quantity they sell, not only for what you need.', tTiny: function (n) { return 'Your order is below the minimum at ' + n; }, bTiny: function (a, b) { return 'Their smallest order is ' + a + ', and you would buy ' + b + '.'; }, aTiny: 'We do not recommend it. Ask whether they take a smaller order.',
      lines: function (n) { return enN(n, 'line', 'lines'); }, linesAcc: function (n) { return enN(n, 'line', 'lines'); },
      sups: function (n) { return n + ' suppliers'; },
      buyAll: function (n, tot, vs, gap, pct, x) { return 'Buy the whole order from ' + n + ' for ' + tot + ' incl. VAT' + (x ? ' (' + x + ')' : '') + (vs ? ', saving ' + gap + ' (' + pct + ') against ' + vs : '') + '.'; },
      splitTop: function (names, tot, x, amt, one, oneTot, oh) { return 'Split the order between ' + names + ' for ' + tot + ' incl. VAT' + (x ? ' (' + x + ')' : '') + '. That is ' + amt + ' less than buying it all from ' + one + ' for ' + oneTot + (oh ? ', with the cost of an extra supplier counted' : '') + '.'; },
      noneComplete: function (n, cov, lines) { return 'No supplier priced every line; the closest is ' + n + ' (' + cov + ' of ' + lines + '), so splitting the order is the better route.'; },
      noneSplit: function (names, tot) { return ' Splitting between ' + names + ' covers every line for ' + tot + ' before VAT.'; },
      empty: 'Paste or upload supplier quotes to start the comparison.', one: 'Add at least a second supplier quote to compare.',
      tSingle: function (n) { return 'Best single supplier: ' + n; }, tSingle2: function (n) { return 'If you want one supplier only: ' + n; },
      bSingle: function (tot, nxt, gap) { return 'Total ' + tot + ' before VAT for every line' + (nxt ? '; the closest rival, ' + nxt + ', costs ' + gap + ' more' : '') + '.'; },
      aSingle: 'Good if you want one invoice and less follow-up.', aValid: function (d) { return 'The quote is valid for ' + enN(+d, 'day', 'days') + ' from its date, so confirm it in time.'; },
      tSplit: function (k) { return 'A smart split across ' + k + ' suppliers saves more'; },
      bSplit: function (amt, pct, base, oh, risk) { return 'Saves ' + amt + ' incl. VAT (' + pct + ') against buying everything from ' + base + (oh ? ', after ' + oh + ' for handling an extra supplier' : '') + '.' + (risk ? ' ' + risk + ' of it rests on a low price that needs checking.' : ''); },
      aSplit: function (n, k, lines, rest) { return 'Move ' + enN(k, 'line', 'lines') + ' to ' + n + ': ' + lines + (rest ? '; keep the rest with ' + rest : '') + '.'; },
      tSplitNo: 'Splitting the order is not worth it here',
      bSplitSmall: function (names, amt, p) { return 'Splitting between ' + names + ' saves only ' + amt + ' (' + p + '), for two invoices and two follow-ups.'; },
      bSplitNo: function (amt, oh) { return 'The cheapest price per line saves only ' + amt + ', while handling an extra supplier costs ' + oh + '.'; },
      aSplitNo: 'Buy from one supplier and put the effort into negotiating.',
      tNeg: function (n) { return 'Negotiate these lines with ' + n; },
      bNeg: function (items, tot) { return items + '. Matching your best offer saves ' + tot + ' before VAT.'; },
      tQty: function (n) { return n + ' quoted fewer than you need'; }, bQty: function (l, has, want) { return l + ': ' + has + ' instead of ' + want; }, aQty: 'I priced it at your full quantity. Ask whether they can supply it at the same price.',
      aNeg: 'Copy the ready talking points from the Negotiate tab.',
      tMiss: function (n, k) { return n + ' did not price ' + enN(k, 'line', 'lines'); },
      bMiss: function (list) { return 'Missing: ' + list + '. The quote looks cheaper because it is shorter.'; },
      splitTot: function (v) { return 'The split order comes to ' + v + ' incl. VAT.'; }, fromSup: function (n, l) { return 'From ' + n + ': ' + l + '.'; }, tSkip: 'A conditional discount, not counted', bSkip: function (n, say, v) { return 'Not counted, from ' + n + ': ' + say + ' (saves ' + v + ' before VAT).'; },
      tAlt: function (k) { return k === 1 ? 'One offer is for another kind than you want' : k + ' offers are for another kind than you want'; }, bAlt: function (n, it, v, want) { return n + ': ' + it + ' at ' + v + ', instead of ' + want; }, aAlt: 'They count in no total. Prices before VAT. If the other kind suits you, open its card and pick it.',
      aMiss: 'Ask them to price the missing lines before comparing totals.',
      tCheap: function (item, n) { return n + ' prices "' + item + '" suspiciously low'; },
      bCheap: function (p, med, pct) { return p + ' against ' + med + ' elsewhere (' + pct + ' lower).'; },
      aCheap: 'Check brand, specification and quantity before relying on it.',
      tHigh: function (k) { return enN(k, 'line is', 'lines are') + ' priced far above the market'; },
      bHigh: function (list) { return list + '.'; },
      aHigh: 'Do not accept these; ask for a revision or buy them elsewhere.',
      tVat: 'Careful: the quotes use different VAT bases',
      bVat: function (n, before, after) { return n + ' wrote its prices including VAT (' + before + '), so it looks the dearest; on the same basis as the others it is ' + after + ' before VAT.'; },
      bVat2: function (n, before, after) { return n + ' wrote its prices including VAT (' + before + '); on the same basis as the others it is ' + after + ' before VAT.'; },
      aVat: 'Every quote is compared before VAT. Check the "includes VAT" switch for each supplier.',
      tUnit: function (k) { return enN(k, 'line has', 'lines have') + ' an unclear unit'; },
      bUnit: function (list) { return list + '. I could not convert it to a shared unit, so it is left out of the totals.'; },
      aUnit: 'Ask the supplier: is the price per piece or per carton? Then fix the line.',
      tConv: function (k) { return 'Units normalised on ' + enN(k, 'line', 'lines'); },
      bConv: function (list) { return list + '.'; },
      aConv: 'Check the conversion in the Compare tab if in doubt.',
      tScore: function (n, sc) { return 'With your weights, ' + n + ' scores highest (' + sc + '/100)'; },
      bScore: function (why) { return 'Because it ' + why + ', although it is not the cheapest.'; },
      aScore: 'If price matters more, raise its weight in the Decision section.',
      why: { delivery: function (d) { return 'delivers in ' + d + ' days'; }, payment: function (d) { return 'gives ' + d + ' days to pay'; }, warranty: function (m) { return 'has a ' + m + '-month warranty'; }, price: 'has the lowest price' },
      tConf: function (k) { return enN(k, 'match needs', 'matches need') + ' your eye'; },
      bConf: function (list) { return list + '.'; },
      aConf: 'Open Review matches and fix any wrong link.',
      xDisc: function (v, p) { return 'after a ' + v + ' discount' + (p ? ' (' + p + ')' : ''); }, xShip: function (v) { return 'with ' + v + ' delivery'; }, xFree: 'with free delivery', xLow: function (v) { return 'delivery not included: it is free only from ' + v; }, least: function (v, n, d) { return ' The lowest possible is ' + v + ' by splitting the order between ' + n + ', only ' + d + ' less.'; }, unmet: function (l) { return ' No quote prices: ' + l + '.'; },
      tExtra: 'The discounts and delivery charges in the quotes are counted', tExtraFlip: function (a, b) { return 'Discount and delivery change who is cheapest: ' + a + ', not ' + b; },
      bExtra: function (n, goods, note, tot) { return n + ': items ' + goods + ', total ' + tot + ' ' + note; },
      tSpec: function (n) { return n === 1 ? 'Check one specification before you order' : 'Check the specifications of ' + n + ' lines before you order'; }, bSpec: function (l, s, w) { return '"' + l + '" from ' + s + ' doesn’t mention “' + w + '”, which another quote states'; }, aSpec: 'Ask the supplier to write it in the quote: a lower price can be for a lesser item.',
      aExtraShip: function (names) { return 'No delivery cost is written by ' + names + '; ask before you decide.'; }, aExtraMin: 'A discount or a delivery charge that depends on the size of the order is worked out for each option from what it buys from that supplier.', aExtraDisc: 'A discount is counted only when the whole quote is bought. If you take part of it, ask whether the discount stays.', aExtra: 'All amounts here are before VAT.',
      tClose: function (n, gap) { return n + ' costs only ' + gap + ' more, on better terms'; }, bClose: function (list) { return 'It ' + list + '.'; }, aClose: 'If these terms matter to you, they may be worth the difference. The choice is yours.',
      cDel: function (a, b) { return 'delivers in ' + a + ' days instead of ' + b; }, cPay: function (a, b, up) { return 'gives ' + a + ' days to pay instead of ' + (b ? b : up ? 'paying ' + up + ' in advance' : 'cash'); }, cWar: function (a, b) { return 'has a ' + a + '-month warranty instead of ' + b; },
      and: ' and ', sep: ', ', from: ' → ', q: function (x) { return '"' + x + '"'; }, at: ' at '
    },
    ur: {
      tBar: function (n) { return n + (n === 1 ? ' پیشکش آپ کی شرط پوری نہیں کرتی' : ' پیشکشیں آپ کی شرط پوری نہیں کرتیں'); }, aBar: 'اسے حساب اور سفارش سے نکال دیا گیا۔ اگر قبول ہو تو اپنی فہرست میں شرط بدلیں۔', bar: { exp: function (h, w) { return 'میعاد ' + h + ' تک، جبکہ آپ نے کم از کم ' + w + ' مانگی'; }, days: function (h, w) { return 'ڈیلیوری ' + h + ' دن میں، جبکہ آپ نے ' + w + ' دن مانگے'; }, war: function (h, w) { return 'وارنٹی ' + h + ' ماہ، جبکہ آپ نے ' + w + ' ماہ مانگی'; } }, barAll: function (x) { return ' ان کے لیے کوئی پیشکش آپ کی شرط پوری نہیں کرتی: ' + x + '۔'; },
      tNoExp: 'جن پیشکشوں میں میعاد کی تاریخ نہیں', aNoExp: 'خریدنے سے پہلے سپلائر سے تاریخ پوچھیں، کیونکہ آپ نے اس کی حد رکھی ہے۔', tLeast: 'سپلائر کی کم از کم مقدار آپ کی ضرورت سے زیادہ ہے', aLeast: 'حساب اس مقدار کا ہے جو وہ بیچتا ہے، صرف آپ کی ضرورت کا نہیں۔', tTiny: function (n) { return 'آپ کا آرڈر "' + n + '" کی کم از کم حد سے کم ہے'; }, bTiny: function (a, b) { return 'اس کا سب سے چھوٹا آرڈر ' + a + ' ہے، اور آپ ' + b + ' کا خریدیں گے۔'; }, aTiny: 'ہم اس کی سفارش نہیں کرتے۔ پوچھیں کہ کیا وہ چھوٹا آرڈر لیتا ہے۔',
      lines: function (n) { return n + ' ' + (n === 1 ? 'آئٹم' : 'آئٹمز'); }, linesAcc: function (n) { return n + ' ' + (n === 1 ? 'آئٹم' : 'آئٹمز'); },
      sups: function (n) { return n + ' سپلائرز'; },
      buyAll: function (n, tot, vs, gap, pct, x) { return 'پورا آرڈر "' + n + '" سے ' + tot + ' (VAT سمیت' + (x ? '، ' + x : '') + ') میں خریدیں' + (vs ? '؛ "' + vs + '" کے مقابلے میں ' + gap + ' (' + pct + ') کی بچت ہوگی' : '') + '۔'; },
      splitTop: function (names, tot, x, amt, one, oneTot, oh) { return 'آرڈر ' + names + ' میں تقسیم کریں: کل ' + tot + ' (VAT سمیت' + (x ? '، ' + x : '') + ')۔ یہ "' + one + '" سے پورا آرڈر ' + oneTot + ' میں خریدنے سے ' + amt + ' کم ہے' + (oh ? '، اضافی سپلائر کی لاگت شامل کر کے' : '') + '۔'; },
      noneComplete: function (n, cov, lines) { return 'کسی سپلائر نے تمام آئٹمز کی قیمت نہیں دی؛ سب سے قریب "' + n + '" ہے (' + lines + ' میں سے ' + cov + ')، اس لیے آرڈر تقسیم کرنا بہتر ہے۔'; },
      noneSplit: function (names, tot) { return ' ' + names + ' میں تقسیم سے تمام آئٹمز ' + tot + ' (VAT سے پہلے) میں پورے ہو جاتے ہیں۔'; },
      empty: 'موازنہ شروع کرنے کے لیے سپلائرز کی کوٹیشنز پیسٹ یا اپ لوڈ کریں۔', one: 'موازنے کے لیے کم از کم ایک اور سپلائر کی کوٹیشن شامل کریں۔',
      tSingle: function (n) { return 'بہترین واحد سپلائر: ' + n; }, tSingle2: function (n) { return 'اگر صرف ایک سپلائر چاہیے: ' + n; },
      bSingle: function (tot, nxt, gap) { return 'تمام آئٹمز کا کل ' + tot + ' (VAT سے پہلے)' + (nxt ? '؛ قریب ترین حریف "' + nxt + '" اس سے ' + gap + ' مہنگا ہے' : '') + '۔'; },
      aSingle: 'اگر آپ ایک ہی انوائس اور کم فالو اپ چاہتے ہیں تو یہ موزوں ہے۔', aValid: function (d) { return 'یہ کوٹیشن اپنی تاریخ سے ' + d + ' دن تک کارآمد ہے، اس لیے وقت پر منظور کر لیں۔'; },
      tSplit: function (k) { return k + ' سپلائرز میں سمارٹ تقسیم زیادہ بچت دیتی ہے'; },
      bSplit: function (amt, pct, base, oh, risk) { return 'صرف "' + base + '" سے سب کچھ خریدنے کے مقابلے میں ' + amt + ' (VAT سمیت، ' + pct + ') کی بچت' + (oh ? '، اضافی سپلائر کے ' + oh + ' نکالنے کے بعد' : '') + '۔' + (risk ? ' اس میں سے ' + risk + ' ایک کم قیمت پر منحصر ہے جس کی تصدیق ضروری ہے۔' : ''); },
      aSplit: function (n, k, lines, rest) { return k + ' ' + (k === 1 ? 'آئٹم' : 'آئٹمز') + ' "' + n + '" سے لیں: ' + lines + (rest ? '؛ باقی "' + rest + '" سے' : '') + '۔'; },
      tSplitNo: 'یہاں آرڈر تقسیم کرنا فائدہ مند نہیں',
      bSplitSmall: function (names, amt, p) { return names + ' میں تقسیم سے صرف ' + amt + ' (' + p + ') بچتے ہیں، جبکہ دو انوائسز اور دو جگہ فالو اپ کرنا ہوگا۔'; },
      bSplitNo: function (amt, oh) { return 'ہر آئٹم کی سب سے کم قیمت سے صرف ' + amt + ' بچتے ہیں، جبکہ اضافی سپلائر سے نمٹنے پر ' + oh + ' خرچ ہوتے ہیں۔'; },
      aSplitNo: 'ایک ہی سپلائر سے خریدیں اور اپنی محنت اس سے قیمت کم کروانے پر لگائیں۔',
      tNeg: function (n) { return '"' + n + '" سے ان آئٹمز پر بات کریں'; },
      bNeg: function (items, tot) { return items + '۔ اگر وہ آپ کی بہترین آفر کے برابر آ جائے تو ' + tot + ' (VAT سے پہلے) بچیں گے۔'; },
      tQty: function (n) { return '"' + n + '" نے ضرورت سے کم مقدار کی قیمت دی'; }, bQty: function (l, has, want) { return l + ': ' + want + ' کی جگہ ' + has; }, aQty: 'میں نے آپ کی پوری مقدار پر حساب کیا۔ پوچھیں کہ کیا وہ اسی قیمت پر دے سکتے ہیں۔',
      aNeg: '"مول تول" والے ٹیب سے تیار نکات کاپی کریں۔',
      tMiss: function (n, k) { return '"' + n + '" نے ' + k + ' ' + (k === 1 ? 'آئٹم' : 'آئٹمز') + ' کی قیمت نہیں دی'; },
      bMiss: function (list) { return 'رہ جانے والے: ' + list + '۔ کوٹیشن صرف اس لیے سستی لگتی ہے کہ چھوٹی ہے۔'; },
      splitTot: function (v) { return 'تقسیم شدہ آرڈر کی کل رقم ' + v + ' VAT سمیت ہے۔'; }, fromSup: function (n, l) { return '"' + n + '" سے: ' + l + '۔'; }, tSkip: 'شرط والی رعایت، شامل نہیں', bSkip: function (n, say, v) { return 'شامل نہیں، "' + n + '" کی طرف سے: ' + say + ' (VAT سے پہلے ' + v + ' کی بچت)۔'; },
      tAlt: function (k) { return k + (k === 1 ? ' آفر' : ' آفرز') + ' اس قسم کی نہیں جو آپ چاہتے ہیں'; }, bAlt: function (n, it, v, want) { return '"' + n + '": ' + it + '، ' + v + ' میں، بجائے ' + want; }, aAlt: 'یہ کسی کل رقم میں شامل نہیں۔ قیمتیں VAT سے پہلے ہیں۔ اگر دوسری قسم مناسب ہو تو اس کا کارڈ کھول کر اسے چنیں۔',
      aMiss: 'کل رقم کا موازنہ کرنے سے پہلے اس سے باقی آئٹمز کی قیمت مانگیں۔',
      tCheap: function (item, n) { return '"' + n + '" کے ہاں "' + item + '" کی قیمت غیر معمولی حد تک کم ہے'; },
      bCheap: function (p, med, pct) { return p + '، جبکہ باقیوں کے ہاں ' + med + ' (' + pct + ' کم)۔'; },
      aCheap: 'اس پر بھروسہ کرنے سے پہلے برانڈ، اسپیسیفکیشن اور مقدار چیک کریں۔',
      tHigh: function (k) { return k === 1 ? 'ایک آئٹم کی قیمت مارکیٹ سے بہت زیادہ ہے' : k + ' آئٹمز کی قیمتیں مارکیٹ سے بہت زیادہ ہیں'; },
      bHigh: function (list) { return list + '۔'; },
      aHigh: 'یہ قیمتیں قبول نہ کریں؛ نظرِ ثانی کا کہیں یا یہ آئٹمز کسی اور سے خریدیں۔',
      tVat: 'دھیان دیں: کوٹیشنز میں VAT کی بنیاد مختلف ہے',
      bVat: function (n, before, after) { return '"' + n + '" نے قیمتیں VAT سمیت لکھی ہیں (' + before + ')، اس لیے یہ سب سے مہنگا لگتا ہے؛ باقیوں والی بنیاد پر یہ ' + after + ' (VAT سے پہلے) ہے۔'; },
      bVat2: function (n, before, after) { return '"' + n + '" نے قیمتیں VAT سمیت لکھی ہیں (' + before + ')؛ باقیوں والی بنیاد پر یہ ' + after + ' (VAT سے پہلے) بنتا ہے۔'; },
      aVat: 'تمام کوٹیشنز کا موازنہ VAT سے پہلے کیا گیا ہے۔ ہر سپلائر کا "VAT سمیت" سوئچ چیک کر لیں۔',
      tUnit: function (k) { return k === 1 ? 'ایک آئٹم کا یونٹ واضح نہیں' : k + ' آئٹمز کے یونٹ واضح نہیں'; },
      bUnit: function (list) { return list + '۔ اسے مشترکہ یونٹ میں نہیں بدلا جا سکا، اس لیے یہ کل رقم میں شامل نہیں۔'; },
      aUnit: 'سپلائر سے پوچھیں: قیمت فی پیس ہے یا فی کارٹن؟ پھر لائن درست کریں۔',
      tConv: function (k) { return k + ' ' + (k === 1 ? 'آئٹم' : 'آئٹمز') + ' کے یونٹ ایک جیسے کیے گئے'; },
      bConv: function (list) { return list + '۔'; },
      aConv: 'شک ہو تو "موازنہ" ٹیب میں یونٹ کی تبدیلی دیکھ لیں۔',
      tScore: function (n, sc) { return 'آپ کے موجودہ وزن کے مطابق سب سے زیادہ اسکور "' + n + '" کا ہے (' + sc + '/100)'; },
      bScore: function (why) { return 'کیونکہ یہ ' + why + '، اگرچہ سب سے سستا نہیں۔'; },
      aScore: 'اگر قیمت آپ کے لیے زیادہ اہم ہے تو "فیصلہ" والے حصے میں اس کا وزن بڑھائیں۔',
      why: { delivery: function (d) { return d + ' دن میں ڈیلیوری دیتا ہے'; }, payment: function (d) { return 'ادائیگی کے لیے ' + d + ' دن دیتا ہے'; }, warranty: function (m) { return m + ' ماہ کی وارنٹی دیتا ہے'; }, price: 'سب سے کم قیمت دیتا ہے' },
      tConf: function (k) { return k === 1 ? 'ایک جوڑ پر آپ کی نظر درکار ہے' : k + ' جوڑوں پر آپ کی نظر درکار ہے'; },
      bConf: function (list) { return list + '۔'; },
      aConf: '"جوڑ کا جائزہ" کھولیں اور غلط جوڑ درست کریں۔',
      xDisc: function (v, p) { return v + (p ? ' (' + p + ')' : '') + ' رعایت کے بعد'; }, xShip: function (v) { return v + ' ڈیلیوری سمیت'; }, xFree: 'ڈیلیوری مفت', xLow: function (v) { return 'ڈیلیوری شامل نہیں: یہ صرف ' + v + ' سے مفت ہے'; }, least: function (v, n, d) { return ' سب سے کم ممکن رقم ' + v + ' ہے، اگر آرڈر ' + n + ' میں تقسیم ہو، فرق صرف ' + d + ' ہے۔'; }, unmet: function (l) { return ' کسی کوٹیشن میں قیمت نہیں: ' + l + '۔'; },
      tExtra: 'کوٹیشنز میں لکھی رعایت اور ڈیلیوری شامل کر لی گئی ہے', tExtraFlip: function (a, b) { return 'رعایت اور ڈیلیوری سے سب سے سستا بدل گیا: "' + b + '" کی جگہ "' + a + '"'; },
      bExtra: function (n, goods, note, tot) { return '"' + n + '": آئٹمز ' + goods + '، کل ' + tot + ' (' + note + ')'; },
      tSpec: function (n) { return 'آرڈر سے پہلے ' + n + ' آئٹم کی تفصیل کی تصدیق کریں'; }, bSpec: function (l, s, w) { return '"' + l + '" (' + s + ') میں ”' + w + '“ کا ذکر نہیں، جبکہ دوسری کوٹیشن میں ہے'; }, aSpec: 'سپلائر سے کہیں کہ یہ تفصیل کوٹیشن میں لکھے؛ کم قیمت کم درجے کی چیز کی ہو سکتی ہے۔',
      aExtraShip: function (names) { return names + ' نے ڈیلیوری کی لاگت نہیں لکھی؛ فیصلہ کرنے سے پہلے پوچھ لیں۔'; }, aExtraMin: 'آرڈر کے حجم پر منحصر رعایت یا ڈیلیوری ہر آپشن میں اسی سپلائر سے خریداری کے مطابق لگائی گئی ہے۔', aExtraDisc: 'رعایت صرف پوری کوٹیشن خریدنے پر شمار کی گئی ہے۔ کچھ حصہ لیں تو پوچھیں کہ رعایت باقی رہے گی یا نہیں۔', aExtra: 'یہاں تمام رقمیں VAT سے پہلے کی ہیں۔',
      tClose: function (n, gap) { return '"' + n + '" صرف ' + gap + ' مہنگا ہے، مگر شرائط بہتر ہیں'; }, bClose: function (list) { return 'یہ ' + list + '۔'; }, aClose: 'اگر یہ شرائط آپ کے لیے اہم ہیں تو فرق کے قابل ہو سکتی ہیں۔ فیصلہ آپ کا ہے۔',
      cDel: function (a, b) { return b + ' کے بجائے ' + a + ' دن میں ڈیلیوری دیتا ہے'; }, cPay: function (a, b, up) { return (b ? b + ' دن' : up ? up + ' پیشگی' : 'نقد') + ' کے بجائے ادائیگی کے لیے ' + a + ' دن دیتا ہے'; }, cWar: function (a, b) { return b + ' کے بجائے ' + a + ' ماہ کی وارنٹی دیتا ہے'; },
      and: ' اور ', sep: '، ', from: ' ← ', q: function (x) { return '"' + x + '"'; }, at: ' — ', atF: function (a, b) { return a + ' (' + b + ')'; }
    }
  };
  function fmtN(n, d) { return DK.fmt(n, d === undefined ? (Math.abs(n) >= 100 ? 0 : (Math.round(n * 100) % 100 ? 2 : 0)) : d); }
  // Arabic "1,250 ر.س"; English and Urdu "SAR 1,250" (the kit's form); Latin digits in all three
  function money(n, lang, d) { return lang === 'ar' || !lang ? fmtN(n, d) + ' ر.س' : 'SAR ' + fmtN(n, d); }
  function langOf(lang) { return lang === 'en' || lang === 'ur' ? lang : 'ar'; }
  function pct(x) { return DK.fmt(x * 100, Math.abs(x) < 0.1 ? 1 : 0) + '%'; }
  function pctW(x) { return DK.fmt(x * 100, Math.round(x * 1000) % 10 ? 1 : 0) + '%'; } // a percent as the supplier wrote it: 5%, 7.5%
  function short(s, n) { s = String(s || ''); n = n || 34; return s.length > n ? s.slice(0, n - 1).trim() + '…' : s; }
  function listJoin(arr, L) { if (arr.length <= 1) return arr.join(''); return arr.slice(0, -1).join(L.sep) + L.and + arr[arr.length - 1]; }
  /** «بعد خصم 932.50 (5%)، مع توصيل 450»: what stands between a quote's items and its total, before VAT; '' when nothing does. */
  function extrasNote(x, lang, inc) {
    if (inc) x = Object.assign({}, x, { discEx: (x.discEx || 0) * (1 + VAT), shipEx: (x.shipEx || 0) * (1 + VAT) });
    lang = langOf(lang); var L = TX[lang], m = function (n) { return money(n, lang, Math.round(n * 100) % 100 ? 2 : 0); }, b = [];
    if (x.discEx > 0) b.push(L.xDisc(m(x.discEx), x.discPct ? pctW(x.discPct) : ''));
    if (x.shipEx > 0) b.push(L.xShip(m(x.shipEx))); else if (x.shipLow) b.push(L.xLow(money(x.shipLow, lang))); else if (x.shipKnown && x.covered) b.push(L.xFree);
    return b.join(L.sep);
  }
  /** The reading: a plain-words summary and up to 6 insights, most useful first. */
  function insights(res, lang) {
    lang = langOf(lang); var L = TX[lang], m = function (n, d) { return money(n, lang, d); }, atF = L.atF || function (a, b) { return a + L.at + b; };
    var nameOf = function (s) { return res.sup[s].name; }, qn = function (s) { return lang === 'en' ? nameOf(s) : lang === 'ur' ? '"' + nameOf(s) + '"' : '«' + nameOf(s) + '»'; };
    if (!res.priced.length) return { summary: L.empty, insights: [] };
    if (res.sup.filter(function (x) { return x.covered > 0; }).length < 2) return { summary: L.one, insights: [] };
    var slots = {}, sum = '';
    var single = res.single, complete = res.sup.filter(function (x) { return x.complete; }).sort(function (a, b) { return a.totalEx - b.totalEx; });
    var second = single && single.complete && complete.length > 1 ? complete[1] : null;
    var p = res.practical, useSplit = worthSplit(res);
    if (single && single.complete) {
      var dear = res.dearestComplete && res.dearestComplete.s !== single.s ? res.dearestComplete : null;
      sum = L.buyAll(single.name, m(single.totalInc), dear ? dear.name : '', dear ? m(dear.totalInc - single.totalInc) : '', dear ? pct((dear.totalEx - single.totalEx) / dear.totalEx) : '', extrasNote({ covered: single.covered, discEx: single.discEx * (1 + res.vat), shipEx: single.shipEx * (1 + res.vat), discPct: single.discPct, shipKnown: single.shipKnown, shipLow: single.shipLow }, lang));
      if (!useSplit && p && p.used.length > 1 && p.savingInc >= 1) sum += L.least(money(p.totalInc, lang, 2), listJoin(p.used.map(qn), L), m(p.savingInc));
      if (useSplit) sum = L.splitTop(listJoin(p.used.map(qn), L), m(p.totalInc), extrasNote({ covered: 1, discEx: p.discEx * (1 + res.vat), shipEx: p.shipEx * (1 + res.vat) }, lang, true), m(p.savingInc), single.name, m(single.totalInc), p.overheadTotal > 0);
      slots.single = { tone: 'good', title: useSplit ? L.tSingle2(single.name) : L.tSingle(single.name), body: L.bSingle(m(single.totalEx), second ? second.name : '', second ? m(second.totalEx - single.totalEx) : ''), action: single.validDays ? L.aValid(fmtN(single.validDays, 0)) : L.aSingle };
    } else if (single) {
      sum = L.noneComplete(single.name, single.covered, single.lines);
      if (p) sum += L.noneSplit(listJoin(p.used.map(qn), L), m(p.totalEx));
    }
    if (res.unmet && res.unmet.length) sum += L.unmet(listJoin(res.unmet, L));
    if (useSplit) {
      var baseS = single && single.complete ? single.s : p.used[0];
      var moved = p.pick.filter(function (k) { return k.s !== null && k.s !== baseS; });
      var to = moved.length ? moved[0].s : p.used[1];
      var movedTo = moved.filter(function (k) { return k.s === to; });
      var labels = movedTo.slice(0, 3).map(function (k) { return short(res.lines[k.gi].label, 26); });
      var risk = 0;
      p.pick.forEach(function (k) { if (k.s === null) return; var o = res.lines[k.gi].bySup[k.s]; if (o && o.flags.indexOf('cheap') >= 0) { var alt = res.lines[k.gi].offers.filter(function (x) { return x !== o && x.status !== 'unclear'; }).map(function (x) { return x.cost; }); if (alt.length) risk += Math.min.apply(null, alt) - o.cost; } });
      slots.split = { tone: 'good', title: L.tSplit(p.used.length), body: L.bSplit(m(p.savingInc), pct(p.savingPct), nameOf(baseS), p.overheadTotal > 0 ? m(p.overheadTotal) : '', risk > 0.5 ? m(Math.min(risk, p.saving)) : '') + ' ' + L.splitTot(m(p.totalInc)),
        action: p.used.indexOf(baseS) >= 0 && p.used.length > 2 // every supplier of the split and what to take from each, the base last
          ? p.used.filter(function (x) { return x !== baseS; }).concat([baseS]).map(function (x) { var mine = p.pick.filter(function (k) { return k.s === x; }); return L.fromSup(nameOf(x), mine.slice(0, 4).map(function (k) { return short(res.lines[k.gi].label, 26); }).join(L.sep) + (mine.length > 4 ? '…' : '')); }).join(' ')
          : p.used.indexOf(baseS) >= 0 ? L.aSplit(nameOf(to), movedTo.length, labels.join(L.sep) + (movedTo.length > 3 ? '…' : ''), baseS !== to ? nameOf(baseS) : '')
          : p.used.map(function (u) { var k = p.pick.filter(function (x) { return x.s === u; }); return L.fromSup(nameOf(u), k.slice(0, 5).map(function (x) { return short(res.lines[x.gi].label, 26); }).join(L.sep) + (k.length > 5 ? '…' : '')); }).join(' ') }; // the single supplier has no part in the split: say who gives what
    } else if (p && p.used.length > 1 && single && single.complete && p.savingInc >= 1) {
      slots.splitNo = { tone: 'info', title: L.tSplitNo, body: L.bSplitSmall(listJoin(p.used.map(qn), L), m(p.savingInc), pct(p.savingPct)), action: L.aSplitNo };
    } else if (res.split && res.split.used.length > 1 && single && single.complete && res.overhead > 0) {
      slots.splitNo = { tone: 'info', title: L.tSplitNo, body: L.bSplitNo(m(Math.max(0, res.split.saving)), m(res.overhead * (res.split.used.length - 1))), action: L.aSplitNo };
    }
    // discounts and delivery charges: said when any quote writes one, first when they change who is cheapest
    var data = res.sup.filter(function (x) { return x.covered > 0; }), withX = data.filter(function (x) { return x.discEx > 0 || x.shipEx > 0; });
    if (withX.length) {
      var byGoods = complete.slice().sort(function (a, b) { return a.goodsEx - b.goodsEx; })[0], flip = single && single.complete && byGoods && byGoods.s !== single.s && byGoods.goodsEx < single.goodsEx - 0.5;
      var silent = data.filter(function (x) { return !x.shipKnown; });
      slots.extra = { tone: flip ? 'warn' : 'info', strong: flip, title: flip ? L.tExtraFlip(single.name, byGoods.name) : L.tExtra,
        body: withX.slice(0, 3).map(function (x) { return L.bExtra(x.name, m(x.goodsEx), extrasNote(x, lang), m(x.totalEx)); }).join(lang === 'en' ? '; ' : lang === 'ur' ? '؛ ' : '؛ ') + (lang === 'ur' ? '۔' : '.'),
        action: silent.length ? L.aExtraShip(listJoin(silent.map(function (x) { return qn(x.s); }), L)) : withX.some(function (x) { return x.discEx > 0 && !x.dMin; }) ? L.aExtraDisc : withX.some(function (x) { return x.dMin || (x.shipMin || x.shipWhole) && x.feeEx > 0; }) ? L.aExtraMin : L.aExtra };
    }
    // a discount with a condition that the buyer said does not apply: said once, because the buyer may still meet it
    var skipped = []; data.forEach(function (x) { x.offers.forEach(function (o) { if (o.saveEx >= 1) skipped.push(L.bSkip(x.name, o.say, m(o.saveEx))); }); });
    if (skipped.length) { if (slots.extra) slots.extra.action = (slots.extra.action ? slots.extra.action + ' ' : '') + skipped.slice(0, 2).join(' '); else slots.extra = { tone: 'info', strong: false, title: L.tSkip, body: skipped.slice(0, 2).join(' '), action: '' }; }
    // the runner-up costs little more and gives better terms: worth saying before the buyer signs
    if (second && second.totalEx - single.totalEx <= 0.05 * single.totalEx) {
      var bt = [];
      if (second.warrantyMonths !== null && single.warrantyMonths !== null && second.warrantyMonths >= single.warrantyMonths + 6) bt.push(L.cWar(fmtN(second.warrantyMonths, 0), fmtN(single.warrantyMonths, 0)));
      if (second.paymentDays !== null && single.paymentDays !== null && second.paymentDays >= single.paymentDays + 15) bt.push(L.cPay(fmtN(second.paymentDays, 0), single.paymentDays ? fmtN(single.paymentDays, 0) : '', single.upfront ? pctW(single.upfront) : ''));
      if (second.deliveryDays !== null && single.deliveryDays !== null && second.deliveryDays <= single.deliveryDays - 3) bt.push(L.cDel(fmtN(second.deliveryDays, 0), fmtN(single.deliveryDays, 0)));
      if (bt.length) slots.close = { tone: 'info', title: L.tClose(second.name, m(second.totalInc - single.totalInc)), body: L.bClose(listJoin(bt, L)), action: L.aClose };
    }
    // the recommended offer leaves out something that another quote states for the same line: the price may be for a lesser item
    var chosen = useSplit ? p.pick.filter(function (k) { return k.s !== null; }) : single && single.complete ? res.lines.map(function (l) { return { gi: l.gi, s: single.s }; }) : [], specs = [];
    chosen.forEach(function (k) { var l = res.lines[k.gi], i = l.offers.findIndex(function (o) { return o.s === k.s; }); if (i < 0 || l.offers.length < 2) return; var w = unlike(l.offers.map(function (o) { return o.item.name; }), true)[i]; if (w.some(function (x) { return ATTR[plain(DK.norm(x))]; })) specs.push({ label: l.offers[i].item.name, s: k.s, w: w }); });
    if (specs.length) slots.spec = { tone: 'warn', title: L.tSpec(specs.length), body: specs.slice(0, 2).map(function (x) { return L.bSpec(short(x.label, 30), nameOf(x.s), x.w.slice(0, 4).join(' ')); }).join(lang === 'en' ? '; ' : '؛ '), action: L.aSpec };
    // negotiation with the supplier we recommend
    var target = single ? single.s : null;
    if (target !== null) {
      var neg = negotiation(res, target).slice(0, 3);
      if (neg.length) {
        var tot = neg.reduce(function (a, n) { return a + n.gap; }, 0);
        var items = neg.map(function (n) { return L.q(short(n.label, 24)) + ' ' + m(n.now) + L.from + m(n.target); }).join(L.sep);
        slots.neg = { tone: 'info', title: L.tNeg(nameOf(target)), body: L.bNeg(items, m(tot)), action: L.aNeg };
      }
    }
    // VAT written on different bases
    var withData = res.sup.filter(function (x) { return x.covered; }), vatSup = withData.filter(function (x) { return x.vatIncluded; });
    if (vatSup.length && vatSup.length < withData.length) {
      var v = vatSup.slice().sort(function (a, b) { return a.goodsEx - b.goodsEx; })[0];
      // as written, without fixing VAT: would this supplier look dearer than someone it actually beats?
      var looksDear = withData.some(function (x) { return x.s !== v.s && !x.vatIncluded && x.goodsEx > v.goodsEx && x.goodsEx < v.goodsEx * (1 + res.vat); });
      slots.vat = { tone: looksDear ? 'warn' : 'info', title: L.tVat, body: (looksDear ? L.bVat : L.bVat2)(v.name, m(v.quoted || v.goodsEx * (1 + res.vat)), m(v.quoted ? v.quotedEx : v.goodsEx)), action: L.aVat, strong: looksDear };
    }
    // missing lines
    var miss = res.sup.filter(function (x) { return x.missing.length - x.unclear - x.alts > 0 && x.covered > 0; }).sort(function (a, b) { return b.missing.length - b.alts - a.missing.length + a.alts; })[0];
    // offered, but not the kind the buyer wants
    var alts = []; res.lines.forEach(function (l) { l.alts.forEach(function (a) { alts.push({ l: l, a: a }); }); });
    if (alts.length) slots.alt = { tone: 'info', title: L.tAlt(alts.length), body: alts.slice(0, 3).map(function (x) { return L.bAlt(nameOf(x.a.s), short(x.a.item.name, 34), m(x.a.priceEx, 2), short(x.l.label, 34)); }).join(lang === 'en' ? '; ' : '؛ ') + (alts.length > 3 ? '…' : '') + (lang === 'ur' ? '۔' : '.'), action: L.aAlt };
    if (miss) {
      var mlist = miss.missing.filter(function (gi) { return !res.lines[gi].bySup[miss.s] && !res.lines[gi].alts.some(function (a) { return a.s === miss.s; }); });
      if (mlist.length) slots.miss = { tone: 'bad', title: L.tMiss(miss.name, mlist.length), body: L.bMiss(mlist.slice(0, 3).map(function (gi) { return short(res.lines[gi].label, 34); }).join(L.sep) + (mlist.length > 3 ? '…' : '')), action: L.aMiss };
    }
    // too cheap to trust
    var cheap = [];
    res.lines.forEach(function (l) { l.offers.forEach(function (o) { if (o.flags.indexOf('cheap') >= 0) { var om = median(l.offers.filter(function (x) { return x !== o && x.status !== 'unclear'; }).map(function (x) { return x.perRef; })); cheap.push({ l: l, o: o, om: om, gap: (om - o.perRef) / om }); } }); });
    cheap.sort(function (a, b) { return b.gap - a.gap; });
    if (cheap.length) { var c = cheap[0]; slots.cheap = { tone: 'warn', title: L.tCheap(short(c.l.label, 28), nameOf(c.o.s)), body: L.bCheap(m(c.o.perRef), m(c.om), pct(c.gap)), action: L.aCheap }; }
    // far above the market
    var high = [];
    res.lines.forEach(function (l) { l.offers.forEach(function (o) { if (o.flags.indexOf('high') >= 0) high.push({ l: l, o: o, x: o.perRef / l.median }); }); });
    high.sort(function (a, b) { return b.x - a.x; });
    if (high.length) slots.high = { tone: 'warn', title: L.tHigh(high.length), body: L.bHigh(high.slice(0, 2).map(function (h) { return atF(L.q(short(h.l.label, 22)), nameOf(h.o.s)) + ' +' + pct(h.x - 1); }).join(L.sep)), action: L.aHigh };
    // units
    var unclear = [], conv = [], barred = [], noExp = [], least = [];
    res.lines.forEach(function (l) { l.offers.forEach(function (o) { if (o.status === 'unclear' && !o.bar) unclear.push({ l: l, o: o }); if (o.bar) barred.push({ l: l, o: o }); if (o.noExp && !o.bar) noExp.push({ l: l, o: o }); if (o.moq) least.push({ l: l, o: o }); if (o.status === 'converted' || o.status === 'assumedPack') conv.push({ l: l, o: o }); }); });
    if (barred.length) slots.bar = { tone: 'warn', title: L.tBar(barred.length), body: barred.slice(0, 4).map(function (u) { return atF(L.q(short(u.l.label, 26)), nameOf(u.o.s)) + ': ' + L.bar[u.o.bar.k](sayDate(u.o.bar.has), sayDate(u.o.bar.want)); }).join(L.sep) + (barred.length > 4 ? '…' : '') + (lang === 'ur' ? '۔' : '.'), action: L.aBar };
    var none = res.lines.filter(function (l) { return !l.pending && l.offers.length && l.offers.every(function (o) { return o.bar; }); }); if (none.length) sum += L.barAll(listJoin(none.map(function (l) { return L.q(short(l.label, 26)); }), L));
    if (noExp.length) slots.noExp = { tone: 'warn', title: L.tNoExp, body: noExp.slice(0, 4).map(function (u) { return atF(L.q(short(u.l.label, 26)), nameOf(u.o.s)); }).join(L.sep) + (noExp.length > 4 ? '…' : '') + (lang === 'ur' ? '۔' : '.'), action: L.aNoExp };
    if (least.length) slots.least = { tone: 'info', title: L.tLeast, body: least.slice(0, 3).map(function (u) { return atF(L.q(short(u.l.label, 26)), nameOf(u.o.s)) + ': ' + fmtN(u.o.moq, 0) + (u.o.item.unit ? ' ' + u.o.item.unit : ''); }).join(L.sep) + (lang === 'ur' ? '۔' : '.'), action: L.aLeast };
    var tiny = res.sup.filter(function (x) { return x.tooSmall; }); if (tiny.length) slots.tiny = { tone: 'warn', title: L.tTiny(tiny[0].name), body: L.bTiny(m(tiny[0].minEx * (tiny[0].vatIncluded ? 1 + res.vat : 1)), m(tiny[0].goodsEx * (tiny[0].vatIncluded ? 1 + res.vat : 1))), action: L.aTiny };
    if (unclear.length) slots.unit = { tone: 'warn', title: L.tUnit(unclear.length), body: L.bUnit(unclear.slice(0, 3).map(function (u) { return atF(L.q(short(u.l.label, 24)), nameOf(u.o.s)); }).join(L.sep)), action: L.aUnit };
    if (conv.length) slots.conv = { tone: 'info', title: L.tConv(conv.length), body: L.bConv(conv.slice(0, 2).map(function (u) { return convText(u, lang); }).join(L.sep)), action: L.aConv };
    // the weighted score disagrees with the cheapest
    var top = res.ranked[0];
    if (top && single && top.s !== single.s && top.covered) {
      var why = ['delivery', 'payment', 'warranty'].filter(function (k) { return top.parts[k] >= 0.99 && (res.weights[k] || 0) > 0; }).map(function (k) { return k === 'delivery' ? L.why.delivery(fmtN(top.deliveryDays, 0)) : k === 'payment' ? L.why.payment(fmtN(top.paymentDays, 0)) : L.why.warranty(fmtN(top.warrantyMonths, 0)); });
      if (why.length) slots.score = { tone: 'info', title: L.tScore(top.name, top.score), body: L.bScore(listJoin(why, L)), action: L.aScore };
    }
    // a quote for 8 where the others are for 10: the supplier who comes first is the one with most such lines (31 Dec 2026)
    var few = {}; res.lines.forEach(function (l) { l.offers.forEach(function (o) { if (o.status === 'unclear' || !(l.refQty > 0) || o.qtyRef >= l.refQty * 0.95) return; var k = l.refQty / o.qtyRef * o.item.qty; if (Math.abs(k - Math.round(k)) > 0.011) return; (few[o.s] = few[o.s] || []).push(L.bQty(short(l.label, 28), fmtN(o.item.qty, 0), fmtN(Math.round(k), 0))); }); });
    var fk = Object.keys(few).sort(function (a, b) { return few[b].length - few[a].length; })[0];
    if (fk !== undefined) slots.qty = { tone: 'warn', title: L.tQty(nameOf(+fk)), body: few[fk].slice(0, 3).join(L.sep) + (few[fk].length > 3 ? '…' : '') + (lang === 'ur' ? '۔' : '.'), action: L.aQty };
    var low = res.lines.filter(function (l) { return !l.manual && !l.ok && l.offers.length > 1 && l.conf < 0.62; });
    if (low.length) slots.conf = { tone: 'warn', title: L.tConf(low.length), body: L.bConf(low.slice(0, 3).map(function (l) { return l.offers.map(function (o) { return short(o.item.name, 20); }).join(' = '); }).join(L.sep)), action: L.aConf };
    // most useful first: the decision, what to negotiate, then risks, then the nice-to-know
    if (slots.close && slots.score) delete slots.score;
    var order = [useSplit ? 'split' : 'single', useSplit ? 'single' : 'split', 'bar', 'noExp', 'tiny', 'spec', 'alt', slots.extra && slots.extra.strong ? 'extra' : '', 'close', 'neg', 'extra', slots.vat && slots.vat.strong ? 'vat' : '', 'miss', 'qty', 'least', 'cheap', 'unit', 'conf', 'splitNo', 'high', 'vat', 'score', 'conv'];
    var out = [], seen = {};
    order.forEach(function (k) { if (k && slots[k] && !seen[k]) { seen[k] = 1; out.push(slots[k]); } });
    var dd = function (t) { return t ? String(t).replace(/\.\./g, '.').replace(/\.\s*\./g, '.') : t; };
    return { summary: dd(sum), insights: out.slice(0, 6 + (slots.bar ? 1 : 0) + (slots.noExp ? 1 : 0) + (slots.spec ? 1 : 0) + (slots.alt ? 1 : 0)).map(function (i) { return { tone: i.tone, title: dd(i.title), body: dd(i.body), action: dd(i.action) }; }) };
  }
  function convText(u, lang) {
    var o = u.o, l = u.l, it = o.item;
    var w = { ar: 'وحدة', en: 'unit', ur: 'یونٹ' }[lang] || 'وحدة', from = it.unit || w, to = l.refUnit || w, f = o.perRef > 0 ? o.priceEx / o.perRef : 0;
    if (f > 0 && Math.abs(f - 1) > 1e-6) { from = '1 ' + from; to = String(+f.toFixed(3)) + ' ' + to; if (lang !== 'en') return (lang === 'ur' ? '"' : '«') + short(it.name, 22) + (lang === 'ur' ? '" (' : '» (') + from + ' = ' + to + ')'; return '"' + short(it.name, 22) + '" (' + from + ' = ' + to + ')'; }
    return lang === 'en' ? '"' + short(it.name, 22) + '" (' + from + ' → ' + to + ')' : lang === 'ur' ? '"' + short(it.name, 22) + '" (' + from + ' ← ' + to + ')' : '«' + short(it.name, 22) + '» (' + from + ' ← ' + to + ')';
  }
  /** Plain-text talking points the buyer can send to supplier s. */
  function negotiationText(res, s, lang) {
    lang = langOf(lang);
    var list = negotiation(res, s), m = function (n) { return money(n, lang); }, name = res.sup[s].name;
    var W = {
      ar: { none: 'أسعاركم هي الأفضل في كل البنود التي قارنّاها. شكراً لكم.', have: ' ← لدينا عرض بـ ', per: ' لكل ', unit: 'وحدة' },
      en: { none: 'Your prices are already the best on every line we compared. Thank you.', have: ' → we have ', per: ' per ', unit: 'unit' },
      ur: { none: 'جن آئٹمز کا ہم نے موازنہ کیا، ان سب میں آپ کی قیمتیں پہلے ہی بہترین ہیں۔ شکریہ۔', have: ' ← ہمارے پاس آفر ', per: '، فی ', unit: 'یونٹ' }
    }[lang];
    var me = res.sup[s], freeBy = me.shipEx > 0 && res.sup.some(function (x) { return x.s !== s && x.covered && x.shipKnown && x.shipEx === 0; });
    var shipL = !freeBy ? '' : lang === 'en' ? 'Delivery: ' + m(me.shipEx) + ' → another supplier delivers free' : lang === 'ur' ? 'ڈیلیوری: ' + m(me.shipEx) + ' ← دوسرا سپلائر مفت ڈیلیوری دیتا ہے' : 'التوصيل: ' + m(me.shipEx) + ' ← لدينا عرض بتوصيل مجاني';
    var other = []; res.lines.forEach(function (l) { l.alts.forEach(function (a) { if (a.s === s) other.push(lang === 'en' ? l.label + ': you quoted ' + a.item.name + '. Please quote this one' : lang === 'ur' ? l.label + ': آپ نے ' + a.item.name + ' کی قیمت دی۔ براہ کرم اس کی قیمت دیں' : l.label + ': عرضكم لـ' + a.item.name + '، ونحتاج سعر هذا الصنف'); }); });
    if (!list.length && !freeBy && !other.length) return W.none;
    var lines = list.slice(0, 6).map(function (n, i) { return (i + 1) + '. ' + n.label + ': ' + m(n.now) + W.have + m(n.target) + W.per + (n.unit || W.unit); });
    if (freeBy) lines.push((lines.length + 1) + '. ' + shipL);
    if (!lines.length) return (lang === 'en' ? 'Hello ' + name + ',\nThank you for your quotation. We need a price for:\n' : lang === 'ur' ? 'السلام علیکم ' + name + '،\nآپ کی کوٹیشن کا شکریہ۔ ہمیں ان کی قیمت چاہیے:\n' : 'السلام عليكم ' + name + '،\nشكراً على عرضكم. نحتاج سعر:\n') + other.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n');
    var need = other.length ? '\n' + (lang === 'en' ? 'We also need a price for:' : lang === 'ur' ? 'ہمیں ان کی قیمت بھی چاہیے:' : 'ونحتاج أيضاً سعر:') + '\n' + other.map(function (x, i) { return (i + 1) + '. ' + x; }).join('\n') : '';
    var tot = list.slice(0, 6).reduce(function (a, n) { return a + n.gap; }, 0) + (freeBy ? me.shipEx : 0);
    if (lang === 'en') return 'Hello ' + name + ',\nThank you for your quotation. We received lower offers on these lines:\n' + lines.join('\n') + '\nIf you can match them (about ' + m(tot) + ' before VAT on this order), we would like to place the full order with you.' + need;
    if (lang === 'ur') return 'السلام علیکم ' + name + '،\nآپ کی کوٹیشن کا شکریہ۔ ان آئٹمز پر ہمیں کم قیمتیں ملی ہیں:\n' + lines.join('\n') + '\nاگر آپ یہ قیمتیں دے سکیں (اس آرڈر پر تقریباً ' + m(tot) + '، VAT سے پہلے) تو ہم پورا آرڈر آپ کو دینا چاہیں گے۔' + need;
    return 'السلام عليكم ' + name + '،\nشكراً على عرضكم. وصلتنا أسعار أقل في هذه البنود:\n' + lines.join('\n') + '\nإذا طابقتم هذه الأسعار (نحو ' + m(tot) + ' قبل الضريبة على هذا الطلب) نعتمد الطلب كاملاً لديكم.' + need;
  }
  /** A short recommendation memo (array of lines) for print/export. */
  function memo(res, lang) {
    lang = langOf(lang); var r = insights(res, lang), m = function (n) { return money(n, lang); }, out = [];
    out.push(r.summary);
    res.sup.forEach(function (x) {
      var xn = extrasNote(x, lang, true); xn = xn ? ' (' + xn + ')' : '';
      out.push(lang === 'en' ? '• ' + x.name + ': ' + m(x.totalInc) + ' incl. VAT' + xn + ', ' + m(x.totalEx) + ' before VAT' + ', ' + x.covered + '/' + x.lines + ' lines, score ' + x.score
        : lang === 'ur' ? '• ' + x.name + ': ' + m(x.totalInc) + ' VAT سمیت' + xn + '، ' + m(x.totalEx) + ' VAT سے پہلے' + '، ' + x.lines + ' میں سے ' + x.covered + ' آئٹمز، اسکور ' + x.score
          : '• ' + x.name + ': ' + m(x.totalInc) + ' شامل الضريبة' + xn + '، ' + m(x.totalEx) + ' قبلها' + '، ' + x.covered + ' من ' + x.lines + ' بنود، التقييم ' + x.score);
    });
    r.insights.forEach(function (i) { out.push('— ' + i.title + ': ' + (i.body || '') + (i.action ? ' ' + i.action : '')); });
    return out;
  }

  /* ---------------------------------------------------------- sample quotes */
  // Fictional suppliers. Each writes its quote its own way, as real quotes arrive: different spellings,
  // units (ton vs kg, carton vs piece), VAT bases and languages. The Arabic page mixes Arabic and English quotes,
  // the English page is all English, and the Urdu page mixes Urdu quotes with an Excel sheet that has Urdu headings and English items.
  var SAMPLES = {
    build: {
      title: { ar: 'تشطيب محل تجاري', en: 'Shop fit-out', ur: 'دکان کی فٹ آؤٹ' }, overhead: 250,
      suppliers: [
        { name: { ar: 'مؤسسة الركن المتين', en: 'Al-Rukn Al-Mateen Est.', ur: 'الرکن المتین ٹریڈنگ' }, mode: 'text', text: {
          ar: ['عرض سعر رقم 2611 — مؤسسة الركن المتين',
            'أسمنت مقاوم 50 كجم  120 كيس × 21 = 2,520',
            'رمل ناعم مغسول  15 م3 × 95 = 1,425',
            'حديد تسليح 12 مم  2 طن × 3,150 = 6,300',
            'بلوك أسمنتي 20 سم  1500 حبة × 3.40 = 5,100',
            'بلاط بورسلين 60×60  180 م2 × 66 = 11,880',
            'لاصق بلاط 20 كجم  60 كيس × 24 = 1,440',
            'دهان داخلي أبيض 18 لتر  25 سطل × 98 = 2,450',
            'معجون جدران 25 كجم  30 كيس × 31 = 930',
            'سلك كهرباء 4 مم لفة 100 م  12 لفة × 279 = 3,348',
            'مفتاح إنارة مفرد (كرتون 12 حبة)  8 كرتون × 168 = 1,344',
            'ماسورة PVC 4 بوصة 6 م  40 حبة × 49 = 1,960',
            'لفائف عزل مائي 4 مم  20 لفة × 78 = 1,560',
            'ألواح جبس بورد 12.5 مم  120 لوح × 25.50 = 3,060',
            'كشاف LED سقف 18 واط  60 حبة × 44 = 2,640',
            'سيليكون شفاف (كرتون 24 حبة)  2 كرتون × 216 = 432', 'الإجمالي قبل الضريبة: 46,389',
            'التوريد خلال 7 أيام عمل', 'الدفع: آجل 30 يوم', 'ضمان 12 شهر على الأدوات الكهربائية', 'الأسعار غير شاملة ضريبة القيمة المضافة'],
          en: ['Quotation No. 2611 — Al-Rukn Al-Mateen Est.',
            'Resistant cement 50 kg  120 bag × 21 = 2,520',
            'Washed fine sand  15 m3 × 95 = 1,425',
            'Rebar 12 mm  2 ton × 3,150 = 6,300',
            'Concrete block 20 cm  1500 pcs × 3.40 = 5,100',
            'Porcelain tile 60×60  180 m2 × 66 = 11,880',
            'Tile adhesive 20 kg  60 bag × 24 = 1,440',
            'Interior white paint 18 L  25 pail × 98 = 2,450',
            'Wall putty 25 kg  30 bag × 31 = 930',
            'Electric wire 4 mm roll 100 m  12 roll × 279 = 3,348',
            'Single light switch (carton of 12 pcs)  8 carton × 168 = 1,344',
            'PVC pipe 4 inch 6 m  40 pcs × 49 = 1,960',
            'Waterproofing rolls 4 mm  20 roll × 78 = 1,560',
            'Gypsum board 12.5 mm  120 sheet × 25.50 = 3,060',
            'LED ceiling downlight 18 W  60 pcs × 44 = 2,640',
            'Clear silicone (carton of 24 pcs)  2 carton × 216 = 432', 'Total before VAT: 46,389',
            'Delivery within 7 working days', 'Payment: 30 days credit', 'Warranty 12 months on electrical items', 'Prices exclude VAT'],
          ur: ['کوٹیشن نمبر 2611 — الرکن المتین ٹریڈنگ',
            'ریزسٹنٹ سیمنٹ 50 کلو  120 بوری × 21 = 2,520',
            'دھلی ہوئی باریک ریت  15 کیوبک میٹر × 95 = 1,425',
            'سریا 12 ملی میٹر  2 ٹن × 3,150 = 6,300',
            'سیمنٹ بلاک 20 سینٹی میٹر  1500 عدد × 3.40 = 5,100',
            'پورسلین ٹائل 60×60  180 مربع میٹر × 66 = 11,880',
            'ٹائل گوند 20 کلو  60 بوری × 24 = 1,440',
            'اندرونی سفید پینٹ 18 لیٹر  25 بالٹی × 98 = 2,450',
            'وال پٹی 25 کلو  30 بوری × 31 = 930',
            'بجلی کی تار 4 ملی میٹر رول 100 میٹر  12 رول × 279 = 3,348',
            'سنگل لائٹ سوئچ (کارٹن 12 عدد)  8 کارٹن × 168 = 1,344',
            'پی وی سی پائپ 4 انچ 6 میٹر  40 عدد × 49 = 1,960',
            'واٹر پروفنگ رول 4 ملی میٹر  20 رول × 78 = 1,560',
            'جپسم بورڈ 12.5 ملی میٹر  120 شیٹ × 25.50 = 3,060',
            'ایل ای ڈی سیلنگ ڈاؤن لائٹ 18 واٹ  60 عدد × 44 = 2,640',
            'شفاف سلیکون (کارٹن 24 عدد)  2 کارٹن × 216 = 432', 'کل (VAT کے بغیر): 46,389',
            'ڈیلیوری 7 کاروباری دنوں میں', 'ادائیگی: 30 دن ادھار', 'بجلی کے سامان پر 12 ماہ وارنٹی', 'قیمتیں VAT کے بغیر ہیں'] } },
        { name: { ar: 'مستودعات الريم', en: 'Al-Reem Depots', ur: 'الریم ڈپو' }, mode: 'cells', text: {
          ar: ['البند\tالوحدة\tالكمية\tسعر الوحدة\tالإجمالي',
            'اسمنت مقاوم كيس50كغ\tكيس\t120\t21.85\t2622',
            'رمل ناعم\tم3\t15\t103.50\t1552.5',
            'حديد 12مم\tكجم\t2000\t3.68\t7360',
            'بلك اسمنتي 20سم\tحبة\t1500\t3.34\t5010',
            'بورسلين 60*60 درجة أولى\tم2\t180\t63.25\t11385',
            'لاصق سيراميك وبورسلين 20كغ\tكيس\t60\t25.30\t1518',
            'بوية داخلية بيضاء 18ل\tسطل\t25\t126.50\t3162.5',
            'معجون جدران 25كغ\tكيس\t30\t36.80\t1104',
            'اسلاك كهرباء 4مم (100 متر)\tلفة\t12\t287.50\t3450',
            'مفاتيح انارة مفرد\tحبة\t96\t17.25\t1656',
            'مواسير بي في سي 4 انش 6م\tحبة\t40\t48.30\t1932',
            'عزل مائي رول 4مم\tرول\t20\t115\t2300',
            'جبسن بورد 12.5مم\tلوح\t120\t24.15\t2898',
            'سبوت ليد سقفي 18w\tحبة\t60\t40.25\t2415',
            'سليكون شفاف\tحبة\t48\t10.35\t496.8', 'الإجمالي شامل الضريبة\t\t\t\t48861.80',
            'الأسعار شاملة ضريبة القيمة المضافة 15%', 'التسليم خلال 3 أيام', 'الدفع نقداً عند الاستلام', 'ضمان 6 أشهر'],
          en: ['Item\tUnit\tQty\tUnit price\tTotal',
            'Cement resistant bag50kg\tbag\t120\t21.85\t2622',
            'Fine sand\tm3\t15\t103.50\t1552.5',
            'Steel rebar 12mm\tkg\t2000\t3.68\t7360',
            'Cement block 20cm\tpc\t1500\t3.34\t5010',
            'Porcelain 60*60 first grade\tm2\t180\t63.25\t11385',
            'Tile adhesive ceramic/porcelain 20kg\tbag\t60\t25.30\t1518',
            'Paint interior white 18ltr\tpail\t25\t126.50\t3162.5',
            'Putty for walls 25kg\tbag\t30\t36.80\t1104',
            'Electrical cables 4mm (100 meter)\troll\t12\t287.50\t3450',
            'Light switches single\tpc\t96\t17.25\t1656',
            'PVC pipes 4in 6m\tpc\t40\t48.30\t1932',
            'Waterproof membrane roll 4mm\troll\t20\t115\t2300',
            'Gypsum boards 12.5mm\tsheet\t120\t24.15\t2898',
            'LED spot light ceiling 18w\tpc\t60\t40.25\t2415',
            'Silicon clear\tpc\t48\t10.35\t496.8', 'Total incl. VAT\t\t\t\t48861.80',
            'Prices include 15% VAT', 'Delivery in 3 days', 'Payment cash on delivery', 'Warranty 6 months'],
          ur: ['آئٹم\tیونٹ\tمقدار\tفی یونٹ قیمت\tکل',
            'Cement resistant bag50kg\tbag\t120\t21.85\t2622',
            'Fine sand\tm3\t15\t103.50\t1552.5',
            'Steel rebar 12mm\tkg\t2000\t3.68\t7360',
            'Cement block 20cm\tpc\t1500\t3.34\t5010',
            'Porcelain 60*60 first grade\tm2\t180\t63.25\t11385',
            'Tile adhesive ceramic/porcelain 20kg\tbag\t60\t25.30\t1518',
            'Paint interior white 18ltr\tpail\t25\t126.50\t3162.5',
            'Putty for walls 25kg\tbag\t30\t36.80\t1104',
            'Electrical cables 4mm (100 meter)\troll\t12\t287.50\t3450',
            'Light switches single\tpc\t96\t17.25\t1656',
            'PVC pipes 4in 6m\tpc\t40\t48.30\t1932',
            'Waterproof membrane roll 4mm\troll\t20\t115\t2300',
            'Gypsum boards 12.5mm\tsheet\t120\t24.15\t2898',
            'LED spot light ceiling 18w\tpc\t60\t40.25\t2415',
            'Silicon clear\tpc\t48\t10.35\t496.8', 'کل VAT سمیت\t\t\t\t48861.80',
            'قیمتیں 15% VAT سمیت ہیں', 'ڈیلیوری 3 دن میں', 'ادائیگی: ڈیلیوری پر نقد', 'وارنٹی 6 ماہ'] } },
        { name: { ar: 'تجارة الأفق', en: 'Al-Ufuq Trading', ur: 'الافق ٹریڈنگ' }, mode: 'text', text: {
          ar: ['Al-Ufuq Trading — Quotation',
            'Resistant cement 50kg  120 bag × 20.25 = 2,430',
            'رمل مغسول ناعم  15 م3 × 88 = 1,320',
            'Rebar 12mm  2 ton × 2,870 = 5,740',
            'Concrete block 20cm  1500 pcs × 3.25 = 4,875',
            'Porcelain tile 60x60  180 m2 × 52 = 9,360',
            'Tile adhesive 20kg  60 bag × 26.50 = 1,590',
            'Interior paint white 18L  25 pail × 49 = 1,225',
            'Wall putty 25kg  30 bag × 29 = 870',
            'Electric wire 4mm  1200 m × 2.55 = 3,060',
            'Single light switch  96 pcs × 13.50 = 1,296',
            'PVC pipe 4" 6m  40 pcs × 44 = 1,760',
            'Waterproofing membrane 4mm  20 roll × 72 = 1,440',
            'Gypsum board 12.5mm  120 sheet × 22.50 = 2,700',
            'Clear silicone  2 carton × 199 = 398',
            'Delivery: 10 days', 'Payment: 60 days credit', 'Warranty: 2 years', 'Prices exclude VAT'],
          en: ['Al-Ufuq Trading — Quotation',
            'Cement SRC 50kg  120 bag × 20.25 = 2,430',
            'Sand washed fine  15 m3 × 88 = 1,320',
            'Steel rebar 12mm  2 ton × 2,870 = 5,740',
            'Concrete block 20cm  1500 pcs × 3.25 = 4,875',
            'Porcelain tile 60x60  180 m2 × 52 = 9,360',
            'Tile adhesive 20kg  60 bag × 26.50 = 1,590',
            'Paint interior white 18L  25 pail × 49 = 1,225',
            'Wall putty 25kg  30 bag × 29 = 870',
            'Electric wire 4mm  1200 m × 2.55 = 3,060',
            'Single light switch  96 pcs × 13.50 = 1,296',
            'PVC pipe 4" 6m  40 pcs × 44 = 1,760',
            'Waterproofing membrane 4mm  20 roll × 72 = 1,440',
            'Gypsum board 12.5mm  120 sheet × 22.50 = 2,700',
            'Clear silicone  2 carton × 199 = 398',
            'Delivery: 10 days', 'Payment: 60 days credit', 'Warranty: 2 years', 'Prices exclude VAT'],
          ur: ['الافق ٹریڈنگ — کوٹیشن',
            'ریزسٹنٹ سیمنٹ بوری 50 کلو  120 بوری × 20.25 = 2,430',
            'دھلی باریک ریت  15 کیوبک میٹر × 88 = 1,320',
            'سریا 12 ملی میٹر  2 ٹن × 2,870 = 5,740',
            'سیمنٹ بلاک 20 سینٹی میٹر  1500 عدد × 3.25 = 4,875',
            'پورسلین ٹائل 60×60  180 مربع میٹر × 52 = 9,360',
            'ٹائل گوند 20 کلو  60 بوری × 26.50 = 1,590',
            'اندرونی پینٹ سفید 18 لیٹر  25 بالٹی × 49 = 1,225',
            'وال پٹی 25 کلو  30 بوری × 29 = 870',
            'بجلی کی تار 4 ملی میٹر  1200 میٹر × 2.55 = 3,060',
            'سنگل لائٹ سوئچ  96 عدد × 13.50 = 1,296',
            'پی وی سی پائپ 4 انچ 6 میٹر  40 عدد × 44 = 1,760',
            'واٹر پروفنگ رول 4 ملی میٹر  20 رول × 72 = 1,440',
            'جپسم بورڈ 12.5 ملی میٹر  120 شیٹ × 22.50 = 2,700',
            'شفاف سلیکون  2 کارٹن × 199 = 398',
            'ڈیلیوری: 10 دن', 'ادائیگی: 60 دن ادھار', 'وارنٹی: 2 سال', 'قیمتیں VAT کے بغیر'] } }
      ]
    },
    food: {
      title: { ar: 'مشتريات مطعم أسبوعية', en: 'Weekly restaurant supplies', ur: 'ریسٹورنٹ کی ہفتہ وار خریداری' }, overhead: 40,
      suppliers: [
        { name: { ar: 'مؤسسة الوفرة الغذائية', en: 'Al-Wafra Foods Est.', ur: 'الوفرہ فوڈز' }, mode: 'text', text: {
          ar: ['أرز بسمتي 40 كجم  6 كيس × 299 = 1,794', 'زيت قلي دوار الشمس 18 لتر  8 سطل × 124 = 992', 'صدور دجاج مجمد 10 كجم  12 كرتون × 176 = 2,112',
            'طماطم طازجة صندوق 6 كجم  20 صندوق × 21 = 420', 'بصل أحمر 10 كجم  10 كيس × 19 = 190', 'بطاطس مقلية مجمدة 2.5 كجم  40 كيس × 23 = 920',
            'جبنة موزاريلا 2 كجم  15 حبة × 59 = 885', 'دقيق أبيض 45 كجم  3 كيس × 92 = 276', 'أكواب ورقية 8 أونص (كرتون 1000 حبة)  4 كرتون × 158 = 632',
            'مناديل طاولة (كرتون 24 باكيت)  5 كرتون × 96 = 480', 'قفازات نيتريل (علبة 100 حبة)  20 علبة × 24 = 480', 'معجون طماطم 800 جم (كرتون 12 علبة)  6 كرتون × 66 = 396', 'الإجمالي قبل الضريبة: 9,577',
            'التوصيل خلال يومين', 'الدفع آجل 15 يوم', 'الأسعار غير شاملة الضريبة'],
          en: ['Basmati rice 40 kg  6 bag × 299 = 1,794', 'Sunflower frying oil 18 L  8 pail × 124 = 992', 'Frozen chicken breast 10 kg  12 carton × 176 = 2,112',
            'Fresh tomato crate 6 kg  20 crate × 21 = 420', 'Red onion 10 kg  10 bag × 19 = 190', 'Frozen fries 2.5 kg  40 bag × 23 = 920',
            'Mozzarella cheese 2 kg  15 pcs × 59 = 885', 'White flour 45 kg  3 bag × 92 = 276', 'Paper cups 8 oz (carton of 1000 pcs)  4 carton × 158 = 632',
            'Table napkins (carton of 24 packs)  5 carton × 96 = 480', 'Nitrile gloves (box of 100 pcs)  20 box × 24 = 480', 'Tomato paste 800 g (carton of 12 cans)  6 carton × 66 = 396', 'Total before VAT: 9,577',
            'Delivery within 2 days', 'Payment: 15 days credit', 'Prices exclude VAT'],
          ur: ['باسمتی چاول 40 کلو  6 بوری × 299 = 1,794', 'سورج مکھی فرائنگ آئل 18 لیٹر  8 بالٹی × 124 = 992', 'فروزن چکن بریسٹ 10 کلو  12 کارٹن × 176 = 2,112',
            'تازہ ٹماٹر کریٹ 6 کلو  20 کریٹ × 21 = 420', 'لال پیاز 10 کلو  10 بوری × 19 = 190', 'فروزن فرائز 2.5 کلو  40 بوری × 23 = 920',
            'موزریلا پنیر 2 کلو  15 عدد × 59 = 885', 'سفید آٹا 45 کلو  3 بوری × 92 = 276', 'کاغذی کپ 8 اونس (کارٹن 1000 عدد)  4 کارٹن × 158 = 632',
            'ٹیبل نیپکن (کارٹن 24 پیکٹ)  5 کارٹن × 96 = 480', 'نائٹرائل دستانے (ڈبہ 100 عدد)  20 ڈبہ × 24 = 480', 'ٹماٹر پیسٹ 800 گرام (کارٹن 12 ڈبے)  6 کارٹن × 66 = 396', 'کل (VAT کے بغیر): 9,577',
            'ڈیلیوری 2 دن میں', 'ادائیگی: 15 دن ادھار', 'قیمتیں VAT کے بغیر ہیں'] } },
        { name: { ar: 'أسواق المذاق للجملة', en: 'Al-Mazaq Wholesale', ur: 'المذاق ہول سیل' }, mode: 'cells', text: {
          ar: ['الصنف\tالوحدة\tالكمية\tالسعر\tالإجمالي', 'رز بسمتي كيس 40كغ\tكيس\t6\t316.25\t1897.5', 'زيت دوار الشمس للقلي 18ل\tجالون\t8\t126.50\t1012',
            'صدر دجاج مثلج 10كغ\tكرتون\t12\t178.25\t2139', 'طماطم 6كغ\tصندوق\t20\t26.45\t529', 'بصل احمر 10كغ\tكيس\t10\t20.70\t207',
            'بطاطس اصابع مجمدة 2.5كغ\tكيس\t40\t24.15\t966', 'موزاريلا 2كغ\tحبة\t15\t66.70\t1000.5', 'دقيق 45كغ\tكيس\t3\t101.20\t303.6',
            'كاسات ورق 8oz\tحبة\t4000\t0.16\t640', 'مناديل\tباكيت\t120\t4.60\t552', 'جوانتي نيتريل 100حبة\tعلبة\t20\t25.30\t506', 'معجون طماطم 800جم\tعلبة\t72\t6.90\t496.8', 'الإجمالي شامل الضريبة\t\t\t\t10249.40',
            'الأسعار شاملة الضريبة', 'التوصيل في نفس اليوم', 'الدفع نقداً'],
          en: ['Item\tUnit\tQty\tPrice\tTotal', 'Rice basmati bag 40kg\tbag\t6\t316.25\t1897.5', 'Oil sunflower for frying 18ltr\tgallon\t8\t126.50\t1012',
            'Chicken breast frozen 10kg\tcarton\t12\t178.25\t2139', 'Tomatoes 6kg\tcrate\t20\t26.45\t529', 'Onion red 10kg\tbag\t10\t20.70\t207',
            'Potato fries frozen 2.5kg\tbag\t40\t24.15\t966', 'Mozzarella 2kg\tpc\t15\t66.70\t1000.5', 'Flour 45kg\tbag\t3\t101.20\t303.6',
            'Paper cup 8oz\tpc\t4000\t0.16\t640', 'Napkins\tpack\t120\t4.60\t552', 'Gloves nitrile 100pcs\tbox\t20\t25.30\t506', 'Tomato paste 800g\tcan\t72\t6.90\t496.8', 'Total incl. VAT\t\t\t\t10249.40',
            'Prices include VAT', 'Delivery same day', 'Payment cash'],
          ur: ['آئٹم\tیونٹ\tمقدار\tقیمت\tکل', 'Rice basmati bag 40kg\tbag\t6\t316.25\t1897.5', 'Oil sunflower for frying 18ltr\tgallon\t8\t126.50\t1012',
            'Chicken breast frozen 10kg\tcarton\t12\t178.25\t2139', 'Tomatoes 6kg\tcrate\t20\t26.45\t529', 'Onion red 10kg\tbag\t10\t20.70\t207',
            'Potato fries frozen 2.5kg\tbag\t40\t24.15\t966', 'Mozzarella 2kg\tpc\t15\t66.70\t1000.5', 'Flour 45kg\tbag\t3\t101.20\t303.6',
            'Paper cup 8oz\tpc\t4000\t0.16\t640', 'Napkins\tpack\t120\t4.60\t552', 'Gloves nitrile 100pcs\tbox\t20\t25.30\t506', 'Tomato paste 800g\tcan\t72\t6.90\t496.8', 'کل VAT سمیت\t\t\t\t10249.40',
            'قیمتیں VAT سمیت ہیں', 'ڈیلیوری اسی دن', 'ادائیگی نقد'] } },
        { name: { ar: 'مخازن السنبلة', en: 'Al-Sunbula Stores', ur: 'السنبلہ اسٹورز' }, mode: 'text', text: {
          ar: ['Basmati rice 40kg  6 bag × 268 = 1,608', 'Sunflower frying oil 18L  8 pail × 109 = 872', 'Frozen chicken breast 10kg  12 carton × 149 = 1,788',
            'Tomato 6kg  20 crate × 17 = 340', 'Red onion 10kg  10 bag × 18 = 180', 'Frozen fries 2.5kg  40 bag × 25 = 1,000', 'Mozzarella cheese 2kg  15 pcs × 49 = 735',
            'Paper cup 8oz (carton 1000 pcs)  4 carton × 152 = 608', 'Nitrile gloves (box 100 pcs)  20 box × 21 = 420',
            'Delivery: 3 days', 'Payment: 30 days', 'Prices excl. VAT'],
          en: ['Rice basmati 40 kg  6 bag × 268 = 1,608', 'Frying oil 18 L sunflower  8 pail × 109 = 872', 'Chicken breast frozen 10 kg  12 carton × 149 = 1,788',
            'Tomato 6 kg  20 crate × 17 = 340', 'Onion red 10 kg  10 bag × 18 = 180', 'Fries frozen 2.5 kg  40 bag × 25 = 1,000', 'Mozzarella cheese 2 kg  15 pcs × 49 = 735',
            'Paper cups 8 oz (carton 1000 pcs)  4 carton × 152 = 608', 'Nitrile gloves (box 100 pcs)  20 box × 21 = 420',
            'Delivery within 3 days', 'Payment 30 days credit', 'Prices exclude VAT'],
          ur: ['باسمتی چاول 40 کلو  6 بوری × 268 = 1,608', 'فرائنگ آئل 18 لیٹر سورج مکھی  8 بالٹی × 109 = 872', 'فروزن چکن بریسٹ 10 کلو  12 کارٹن × 149 = 1,788',
            'ٹماٹر 6 کلو  20 کریٹ × 17 = 340', 'لال پیاز 10 کلو  10 بوری × 18 = 180', 'فروزن فرائز 2.5 کلو  40 بوری × 25 = 1,000', 'موزریلا پنیر 2 کلو  15 عدد × 49 = 735',
            'کاغذی کپ 8 اونس (کارٹن 1000 عدد)  4 کارٹن × 152 = 608', 'نائٹرائل دستانے (ڈبہ 100 عدد)  20 ڈبہ × 21 = 420',
            'ڈیلیوری: 3 دن', 'ادائیگی: 30 دن ادھار', 'قیمتیں VAT کے بغیر'] } }
      ]
    }
  };
  /** Builds supplier objects from a sample in the given language. */
  /* ------------------------------------------------------------------ v2: arithmetic proof (2026-12-25)
     A line is settled without a tap only when its own printed numbers prove it: quantity × price = its printed line total
     (to the halala), the three numbers in their own cells (tab, | or «qty [unit] × price = total»), and the quote says which number is
     the quantity (a header row, a unit word or a column between them, a currency mark on the price, or the buyer's one answer).
     A quote is settled when its settled lines add up to its printed subtotal or total (VAT on or off) with no line left out.
     Everything else is shown to the buyer to tap. Lines that name VAT, a total, a discount or delivery are never settled as items. */
  var PROOF_TOL = 0.011;
  var TERMS_T = /(يوم|ايام|يوما|اسبوع|اسابيع|شهر|اشهر|سنه|سنوات|عام|ساعه|ساعات|اجل|نقدا|نقد|day|days|week|weeks|month|months|year|years|hour|hours|credit|cash|net|دن|ہفتے|ہفتہ|ماہ|مہینے|سال|ادھار|نقد|valid|صالح|صلاحيه)/;
  var NOT_ITEM = /(^|\s)(مبلغ مطلوب|مبلغ مستحق|مستحق|مطلوب سداده|amount due|amount payable|payable|الاجمالي|اجمالي|المجموع|مجموع|الصافي|صافي|total|subtotal|sub|grand|net|ضريبه|الضريبه|(?:ال)?قيمه (?:ال)?مضافه|قيمه مضافه|vat|tax|خصم|الخصم|تخفيض|discount|توصيل|التوصيل|نقل|النقل|شحن|الشحن|delivery|shipping|freight|transport|کل|ٹوٹل|ٹیکس|رعایت|ڈسکاؤنٹ|ڈیلیوری|کرایہ)(?=\s|$)/;
  var H_QTY = /^(الكميه|كميه|الكمية|كمية|العدد|عدد|qty|quantity|qnty|مقدار|تعداد)$/;
  var H_PRICE = /^(السعر|سعر|سعر الوحده|سعر وحده|السعر الافرادي|سعر افرادي|الافرادي|افرادي|سعر الافرادي|unit price|price|rate|unit rate|unit cost|price each|سعر حبه|سعر قطعه|قيمت|قیمت|فی یونٹ قیمت|ریٹ)$/;
  var H_TOTAL = /^(الاجمالي|اجمالي|الاجمالى|المجموع|مجموع|القيمه|قيمه|المبلغ|مبلغ|total|amount|line total|total price|total amount|net|net amount|net total|extended price|سعر اجمالي|اجمالي سعر|صافي|کل|کل رقم|رقم)$/;
  var H_DISC = /^(خصم|نسبه خصم|discount|disc|discount %|رعایت)$/;
  var H_UNIT = /^(الوحده|وحده|الوحدة|unit|uom|یونٹ)$/;
  // a quote's own number line, whatever follows it; a date, phone or registration line only when nothing but figures follows
  // («جوال سامسونج 5 حبة 600» and «Date syrup 10 kg 45» are goods)
  var DOC_LINE = /^(?:(?:عرض سعر|عرض اسعار|عرض السعر|رقم العرض|رقم عرض|عرض رقم|quotation|quote no|quote number|quote ref|کوٹیشن)(?=[\s:.\d#]|$)|(?:quote|offer|proforma)(?: (?:no|ref|number))?[\s:.#-]*[a-z]{0,4}[\s-]?\d|(?:التاريخ|تاريخ|هاتف|جوال|تلفون|الرقم الضريبي|رقم ضريبي|سجل تجاري|السجل التجاري|ref|reference|date|dated|tel|phone|mobile|vat no|vat number|vat reg|cr no|c r|تاریخ|فون|موبائل)[\s:.#]*[\d\s:.\/+\-]*$)/;
  var CUR_IN = /(ر\.?\s?س\.?|ريال|ریال|\bsar\b|\bsr\b|﷼)/i;
  var CUR_T = '(?:ر\\.?\\s?س\\.?|ريال|ریال|SAR|SR)?';
  // one number of a quote, by the kit's shared reader; QSTYLE is the convention the whole quote shows («1,250.00» or «1.250,00»).
  // A value that reads two ways (1.250) and a quote that doesn't settle the style give null: that line is asked, never proven.
  var QSTYLE = null;
  function strictNum(s) {
    var t = String(s).replace(/[\u200c-\u200f\u2066-\u2069]/g, '').trim();
    if (!/^-?\d[\d.,٫٬]*$/.test(DK.latinDigits(t))) return null;
    var r = DK.readTyped(t, QSTYLE ? { style: QSTYLE } : {});
    return r.value === null || r.value === undefined || r.pct ? null : r.value;
  }

  // one cell: a number with at most a currency mark and a unit word (a unit may carry its own size, «لفة 100 م»); anything else is text
  function numCell(c) {
    var raw = String(c === null || c === undefined ? '' : c).trim(); if (!raw) return null;
    var t = DK.latinDigits(raw);
    var cur = CUR_IN.test(t); t = t.replace(CUR_IN, ' ').replace(/\s+/g, ' ').trim();
    var m = t.match(/^(-?[\d.,٫٬]+)(?:\s+(\S.*))?$/) || t.match(/^(\S.*?)\s+(-?[\d.,٫٬]+)$/);
    if (!m) return null;
    var numFirst = /^-?[\d.,٫٬]+$/.test(m[1]), n = strictNum(numFirst ? m[1] : m[2]), rest = (numFirst ? m[2] : m[1]) || '';
    if (n === null || /%/.test(rest) || (rest && !/^\p{L}/u.test(rest)) || (!numFirst && /\d/.test(rest))) return null;
    return { n: n, cur: cur, unit: rest.trim(), raw: numFirst ? m[1] : m[2] };
  }
  function cellsOf(line) {
    if (line.indexOf('\t') >= 0) return line.split('\t');
    if (line.indexOf('|') >= 0) return line.split('|');
    return null;
  }
  function reachesTotal(pv, sum, n) {
    var tol = Math.max(PROOF_TOL, 0.0051 * (n || 1)), hit = null;
    (pv.targets || []).forEach(function (t) { [[1, 'same'], [1 + VAT, 'vat']].forEach(function (f) { if (!hit && Math.abs(Math.round((sum + t.adj) * f[0] * 100) / 100 - t.n) <= tol + (f[0] > 1 ? 0.01 : 0)) hit = { n: t.n, basis: f[1] }; }); });
    if (!hit) (pv.targets || []).forEach(function (t) { if (!hit && t.ship > 0 && Math.abs((sum + t.adj - t.ship) * (1 + VAT) + t.ship - t.n) <= tol + 0.01) hit = { n: t.n, basis: 'vat' }; });
    if (hit) return { ok: true, n: hit.n, basis: hit.basis };
    var best = null; (pv.targets || []).forEach(function (t) { var want = t.inc ? t.n / (1 + VAT) : t.n, g = want - sum - t.adj; if (!best || Math.abs(g) < Math.abs(best.gap)) best = { n: t.n, gap: g, inc: t.inc }; });
    return best ? { ok: false, n: best.n, gap: best.gap, inc: best.inc } : null;
  }
  // A quote's number style («1,250.00» or «1.250,00») is settled only by its money cells (unit price, line total, the totals it prints),
  // when they lean one way and no money cell disagrees (quality 2026-12-25: a size in a name, «Gypsum board 12.5 mm», read
  // «Sand | 3 m3 | 1.200 | 3.600» as 1.2). Names, units, dates and codes never vote; a quantity is at most a hint. When nothing settles
  // it and a money or quantity cell reads two ways, the quote asks once («1.200 تعني 1200 أم 1.2؟») and the answer reads every line.
  var SUMMARY_START = /^(?:الاجمالي|اجمالي|المجموع|مجموع|الصافي|صافي|grand total|sub ?total|subtotal|total|net total|ضريبه|الضريبه|vat|tax|خصم|الخصم|discount|تخفيض|توصيل|التوصيل|delivery|shipping|شحن|الشحن|نقل|کل|ٹیکس|رعایت|ڈیلیوری)(?=[\s:%\d(]|$)/;
  /* ---- discount and delivery charge (31 Dec 2026): the price a buyer pays is not the sum of the lines ---- */
  var DISC_W = /(^|\s)(خصم|الخصم|تخفيض|التخفيض|discount|رعایت|ڈسکاؤنٹ)(?=[\s:%٪\d(]|$)/;
  var SHIP_W = /(^|\s)(?:و|لل)?(توصيل|التوصيل|شحن|الشحن|نقل|النقل|delivery|shipping|freight|transport|transportation|ڈیلیوری|کرایہ|ترسیل)(?=[\s:%٪\d(]|$)/;
  var X_LEAD = /^(?:[\d)(.\-•*\s]*)(?:(?:رسوم|اجور|اجره|تكلفه|قيمه|مبلغ|سعر|ناقص|زائد|يضاف|اضافي|less|plus|add|minus|special|charges?|fees?|cost|of|خاص|فیس|چارجز)\s+)*(?:خصم|الخصم|تخفيض|التخفيض|discount|رعایت|ڈسکاؤنٹ|توصيل|التوصيل|شحن|الشحن|نقل|النقل|delivery|shipping|freight|transport|transportation|ڈیلیوری|کرایہ|ترسیل)(?=[\s:%٪\d(]|$)/;
  var X_NET = /(بعد|صافي|الصافي|after|net|کے بعد)/;
  var X_IF = /(عند|اذا|اكثر|فوق|اعلى|لكل|حسب|خارج|داخل|للطلب|للطلبات|بحد|حتي|حتى|سداد|دفع|كاش|نقد|مقابل|بشرط|علي|\bif\b|over|above|\bper\b|each|outside|inside|within|when|orders?|cash|payment|minimum|\bon\b|only|early|اوپر|زائد|فی|اگر|باہر|اندر|پر)/;
  var X_FREE = /(مجاني|مجانا|مجانيه|بدون رسوم|علينا|free|no charge|included|مفت|بلا معاوضہ)/;
  var X_INCL = /(شامل|شامله|يشمل|تشمل|متضمن|including|includes|incl|شامل ہے)\s+(?:(?:ال)?ضريبه\s+و\s*|vat\s+and\s+)?(?:ال)?(?:توصيل|شحن|نقل|delivery|shipping)/;
  var X_TIME = /(\d[\d.,]*)\s*(?:-\s*\d+\s*)?(?:يوم|ايام|يوما|اسبوع|اسابيع|ساعه|ساعات|شهر|اشهر|days?|weeks?|hours?|months?|working|دن|ہفتے|ہفتہ|گھنٹے)/g;
  // «مجاني فوق 500، وأقل من ذلك 45», «5% للطلبات فوق 1000», «توصيل 60 عند أخذ جزء من الطلب»: what the condition is, so that each plan is charged as the
  // quote says, instead of one yes or no for every plan (31 Dec 2026)
  var C_ORD = '(?:(?:ال|ل)?(?:طلب|طلبيه|فاتوره|فاتورتكم|فاتورتك|طلبكم|طلبك|طلبيتكم|مشتريات|مشترياتكم|مبلغ|قيمه|قيمته|قيمتها|مجموع|اجمالي)|the|your|orders?|invoice|purchases?|a|total|value|amount)', C_NUM = '\\s*(?:(?:' + C_ORD + '|sar|sr|ريال)\\s*)*(\\d+(?:\\.\\d+)?)(?!\\d|\\.\\d)(?!\\s*(?:%|(?:كرتون|كراتين|حبه|حبات|قطعه|قطع|علبه|علب|كيس|اكياس|كيلو|كم|km|طن|يوم|ايام|شهر|اسبوع|ساعه|ساعات|pcs|pieces|boxes|cartons|units|items|days?|weeks?|hours?|months?|kg)(?![\\p{L}])))';
  var C_ABOVE = new RegExp('(?:فوق|اكثر من|اكبر من|اعلي من|ازيد من|(?:(?:ت|ي)زيد|زادت?)(?:\\s+' + C_ORD + ')*\\s+(?:عن|علي)|(?:ت|ي)?تجاوزت?|(?:ت|ي)?تعد(?:ي|ت)?|(?:ت|ي)?بلغت?|(?:ت|ي)?وصلت?|لا (?:ت|ي)قل عن|من|over|above|from|exceed(?:s|ing)?|more than|minimum(?: of)?|at least|reach(?:es|ing)?|>=?|≥)' + C_NUM, 'u'), C_UP = /(\d+(?:\.\d+)?)\s*(?:sar|sr|ريال)?\s*(?:وفوق|وما فوق|فما فوق|فاكثر|واكثر|او اكثر|فاعلي|واعلي|and above|and over|or more|and up|\+)/;
  var C_BELOW = new RegExp('(?:اقل من|اصغر من|تحت|دون|ادني من|(?:ت|ي)قل عن|less than|below|under|<)' + C_NUM, 'u');
  var C_WHOLE = /(كامل|كاملا|كامله|كاملة|جز(?:ء|ا|و|ئ|ي)|بعض (?:ال)?(?:اصناف|بنود|طلب|عرض)|كل (?:ال)?(?:بنود|اصناف|طلب|عرض)|\bfull\b|\bentire\b|\bwhole\b|\bcomplete\b|\bpartial\b|\bpart of\b|\ball (?:the )?items\b)/;
  var C_ALL = /(?:^|\s)(?:الكل|كله|كلها|كلهم|جميع (?:ال)?(?:بنود|اصناف|طلب)|everything|the lot|all items|كل(?!\s+(?:طلب|فاتوره|مره|يوم|شهر|كرتون|حبه|علبه|كيس|قطعه)))(?=\s|$)/;
  var C_OTHER = /(خارج|داخل|كيلومتر|(?:^|\s)لكل|لل(?:كيلو|رحله|نقله)|مستعجل|عاجل|outside|inside|within|\bper\b|\beach\b|express|urgent|(?<!سے )اوپر|اندر|باہر)/, C_TERM = /(دفع|سداد|ضمان|ضريب|صلاحي|ساري|كفاله|payment|warrant|vat|tax|valid)/;
  function flat(t) { return DK.norm(DK.latinDigits(String(t || '')).replace(/٪/g, '%').replace(/٫/g, '.').replace(/(\d)[,٬](?=\d{3})/g, '$1').replace(/(\d)\s*(?:ر\.?\s?س\.?|SAR|SR)(?![\p{L}])/giu, '$1 ريال')).replace(/(?:within|in|خلال|في خلال)\s+(?=\d+\s*(?:-\s*\d+\s*)?(?:يوم|ايام|اسبوع|اسابيع|ساعه|ساعات|working|days?|weeks?|hours?))/g, ' ').replace(X_TIME, ' ').replace(/\s+/g, ' ').trim(); }
  /* the ways the size of an order is said, on words with the order's own nouns taken out: «الطلب اللي ما يوصل 1500» is «ما يوصل 1500» */
  var S_NOUN = /(^|\s)(?:و)?(?:(?:ال|لل|ل|ب|بال)?(?:طلب|طلبات|طلبيه|طلبيات|فاتوره|فواتير|مشتريات|شراء|مبلغ|قيمه|قيم|مجموع|اجمالي)(?:كم|ك|ها|ه|تكم|تك|تها|ته|نا)?|اي|التي|الذي|اللي|يلي|لما|ما قيمته|ريال|sar|sr|the|your|you|any|of|a|an|orders?|invoices?|purchases?|total|totall?ing|value|amount|worth|is|are|applies|apply|applied|charged|to|on|بشرط|يكون|تكون|كان|كانت|صار|صارت)(?=\s|$|[،:.()])/g;
  var S_N = '\\s*(?:ال|عن|علي|عند|من|الي|حد|than|of)?\\s*(?:ال)?(\\d+(?:\\.\\d+)?)(?![\\d.]*\\d)(?!\\s*(?:%|(?:كرتون|كراتين|حبه|حبات|قطعه|قطع|علبه|علب|كيس|اكياس|كيلو|كم|km|طن|يوم|ايام|شهر|اسبوع|ساعه|ساعات|pcs|pieces|boxes|cartons|units|items|days?|weeks?|hours?|months?|kg)(?![\\p{L}])))';
  var S_NEG = new RegExp('(?:^|\\s)(?:ما|لم|لا|مو|not|doesn t|does not|don t|do not|didn t)\\s+(?:ت|ي)?(?:وصل|وصلت|وصلتوا|بلغ|بلغت|تجاوز|تتجاوز|يتجاوز|تعدي|تعدت|زاد|زادت|زيد|reach|exceed|pass|meet)\\S*' + S_N, 'u'), S_LOW = new RegExp('(?:^|[\\s(])(?:و|ف|ال)?(?:اقل|اصغر|تحت|دون|ادني|(?:ت|ي)?نقص\\S*|(?:ت|ي)?قل|less|below|under|smaller|<)' + S_N, 'u');
  var S_UP = new RegExp('(?:^|[\\s(])(?:و|ف|ال)?(?:فوق|اكثر|اكبر|اعلي|ازيد|(?:ت|ي)?زيد|زاد(?:ت|وا)?|(?:ت|ي)?تجاوز(?:ت)?|(?:ت|ي)?تعد(?:ي|ت)?|(?:ت|ي)?بلغ(?:ت)?|(?:ت|ي)?وصل(?:ت|تم|توا)?|لا (?:ت|ي)?قل|(?:ال)?حد (?:ال)?ادني(?: (?:لل|ل)?\\S+){0,2}|اذا|لو|ان|من|ب|over|above|from|exceed(?:s|ing)?|more|minimum(?: \\S+){0,3}|min|at least|reach(?:es|ing)?|if|when|>=?|≥)' + S_N, 'u'), S_UP2 = /(\d+(?:\.\d+)?)\s*(?:وفوق|وما فوق|فما فوق|فاكثر|واكثر|او اكثر|فاعلي|واعلي|او اعلي|وطالع|and above|and over|or more|or above|or over|and up|سے اوپر|سے زیادہ|\+)(?!\s*\d)/, S_LOW2 = /(\d+(?:\.\d+)?)\s*(?:سے کم|سے نیچے)/;
  var S_FREE = /(مجان|بدون رسوم|بلا رسوم|بدون مقابل|علينا|حسابنا|free|no charge|included|on us|مفت|بلا معاوضہ|سقط|يلغ|تلغ|ملغ|معف|(?:ن|ت|ي)عف[يى]|ينشال|تنشال|waive|removed|dropped|zero|بلاش)/, S_ELSE = /(?:^|\s)(?:و|ف)?(?:غيره|غيرها|لغيرها|لغيره|الباقي|الاقل|unless|ما لم|غير كذا|غير كده|غير ذلك|والا|الا|دونه|دونها|تحته|تحتها|اقل من ذلك|اقل منه|اقل منها|صغير\S*|otherwise|else|smaller|below that|below it|under that)(?=\s|$|[،:.()])/;
  var S_CMP = /(?:^|\s)(?:و|ف|ال|وال|لل)?(?:اقل|اصغر|تحت|دون|فوق|اكثر|اعلي|ازيد|زاد|تجاوز|يتجاوز|يتعدي|تعدي|وصل|يوصل|توصل|less|below|under|over|above|more|exceed\S*|reach\S*)(?=\s|$|\d)/;
  var S_SHIP = /(^|[\s(])(?:و|ف|لل|ب|بال|ال)?(?:ال)?(?:توصيل|توصيله|شحن|نقل|نوصل|ڈیلیوری|ڈلیوری)(?:نا|كم|ه|ها|لكم|لك)?(?=[\s:%\d(،)]|$)|(^|[\s(])(?:delivery|deliver(?:ed|s)?|shipping|ships?|shipped|freight|transport|transportation)(?=[\s:%\d(،)]|$)/;
  // «120 + ضريبة», «120 غير شامل الضريبة»: the fee's own word on VAT, taken out of the text so that it doesn't read as a term of payment
  var S_VAT = /(?:\+|زايد|زائد|بالاضافه الي|غير شامل\S*|لا يشمل|لا تشمل|قبل|بدون|شامل\S*|مع|و|plus|excl(?:uding|\.)?|excluding|before|without|incl(?:uding|\.)?|including|with)?\s*(?:\d+(?:\.\d+)?\s*%\s*)?(?<!\p{L})(?:[وبل]|لل|بال)?(?:ال)?(?:ضريبه|ضريبيه|vat|tax|ض)(?!\p{L})(?:\s+(?:ال)?قيمه (?:ال)?مضافه)?(?:\s*\d+(?:\.\d+)?\s*%)?/gu;
  // a smallest order they accept, or an order they don't deliver, is no delivery fee: «أقل طلب 1200», «أقل من 500 ما نوصل»
  var S_MOQ = /(?:^|\s)(?:و)?(?:ال)?(?:اقل|ادني|حد (?:ال)?ادني|الحد (?:ال)?ادني)\s+(?:ل|لل|ال)?(?:قيمه\s+)?(?:ل|لل|ال)?(?:طلب|كميه|فاتوره|شراء)|minimum (?:order|purchase)|min order|moq/, S_NODEL = /(?:^|\s)(?:ما|لا|لن|مانوصل|ماعندنا)\s*(?:نوصل|يوصل(?!\s*\S{0,8}\s*\d)|نقدر نوصل|يوجد توصيل|يتم (?:ال)?توصيل|عندنا توصيل)|no delivery|(?:do not|don t|cannot|can t) deliver/;
  // «ولا يوجد توصيل مجاني» promises nothing free
  function noFree(w) { return w.replace(/(?:^|\s)(?:و)?(?:لا يوجد|لا يتوفر|ما فيه|ما في|مافي|ليس|مو|مب|غير|لا)\s+(?:(?:ال)?(?:توصيل|شحن)\s+)?(?:ال)?مجان\S*|(?:^|\s)(?:no|not)\s+(?:a\s+)?free(?:\s+(?:delivery|shipping))?/g, ' '); }
  function shipRule(pv) {
    var T = [], ix = [], raw = [], on = false, vatEx = false, vatInc = false, minVat = null; pv.lines.forEach(function (l) {
      if (l.proof || l.kind === 'blank' || l.kind === 'header' || l.kind === 'corr' || !/\p{L}/u.test(l.raw) || cellsOf(l.raw) && !S_SHIP.test(flat(l.raw.replace(/[\t|]/g, ' ')))) { on = false; return; }
      var C = spoken(String(l.raw).replace(/[\t|]/g, ' ')).replace(/≥|>=/g, ' فوق ').replace(/≤|<=?/g, ' تحت ').replace(/>/g, ' فوق ').replace(/((?:ضريب[ةه](?: القيمة المضافة)?|vat|tax))\s*\(?\s*(?:15|١٥)\s*[%٪]\s*\)?/giu, '$1').replace(/\+\s*ض(?!\p{L})/gu, ' plus vat').replace(/(?:\+|زائد|and|و)?\s*(?:15|١٥)\s*[%٪]\s*(?=(?:ال)?ضريب|(?:of )?vat|tax)/giu, ' plus ').replace(/\+\s*(?=(?:ال)?ضريب|vat|tax)/giu, ' plus ').replace(/([\d٠-٩])\s*\+(?=\s|[,،.)]|$)/g, '$1 وفوق').replace(/\b(excl|incl)\.\s*/gi, '$1 ').split(/[;؛،\n]|,(?!\d{3}(?:\D|$))|\.(?=\s|$)|\s+(?:و\s?|and\s+)(?=(?:ال)?(?:خصم|تخفيض|توصيل|شحن|نقل|[أا]سعار)(?!\p{L})|(?:free\s+)?(?:discount|delivery|shipping|prices)|[\d٠-٩]+\s*(?:[%٪]|pcnt))/iu), here = C.some(function (c) { return S_SHIP.test(flat(c)); });
      C.forEach(function (c, ci) {
        var w = flat(c); if (!w) return; var own = w = noFree(w), v = null; w = w.replace(S_VAT, function (x, at) { var cond = /^(?:قبل|بدون|before|without|غير|لا|excl)/.test(x), num = own.slice(0, at).match(/(\d+(?:\.\d+)?)\s*(?:ريال|sar|sr)?\s*[()]*\s*$/); v = { ex: cond || /^(?:\+|زا|بالاضافه|و|plus|with|مع)/.test(x), n: num ? +num[1] : null }; return ' '; }).replace(/\s+/g, ' ').trim(); if (!w) { if (on && v) (T.v = T.v || []).push(v); return; }
        if (S_MOQ.test(w) && !S_FREE.test(w)) return;
        // a line that opens on the condition («إذا أخذت كل البنود، التوصيل علينا») belongs to the delivery it leads to
        var s = S_SHIP.test(w), lead = !s && here && !on && C[ci + 1] && S_SHIP.test(flat(C[ci + 1])) && /^(?:و\s*)?(?:اذا|لو|ان|اقل|فوق|للطلب|الطلب|if|for|orders?|over|below|under)/.test(w) && !/[×x*=]/.test(w), cont = on && !DISC_W.test(w) && !C_TERM.test(w) && (/^(?:و\s*|ف)?(?:اقل|اذا|ان|لو|ما |غير|والا|الا|دون|تحت|فوق|للطلب|الطلب|طلب|عند|مجان|otherwise|else|below|under|over|orders?|smaller|less|free|if|or|يسقط|تسقط|يلغي|تلغي|يضاف|نحسب|ناخذ|(?:ال)?جز(?:ء|ئ|ي)|partial|part )/.test(w) || S_ELSE.test(w) || ci > 0 && (S_CMP.test(w) || S_FREE.test(w) || /\d/.test(w) && /(?:رسوم|اجور|رسم|fee|charge)/.test(w) || /^\d+(?:\.\d+)?(?: ريال)?$/.test(w)) && !/[×*=@]|\d\s*x|x\s*\d/.test(w));
        if ((s || cont || lead) && !DISC_W.test(w) && !TOTAL_SAID.test(S_CMP.test(w) || /(?:^|\s)(?:اذا|لو|ان|if)\s/.test(w) ? '' : w.replace(/(?:اجمالي|مجموع|total)\s+(?:ال)?(?:طلب|قيمه|فاتوره|order)/g, ' ').replace(/(?:order|طلب)\s+total/g, ' '))) { T.push(w); raw.push(c.trim()); if (ix.indexOf(l.i) < 0) ix.push(l.i); on = true; if (v) T.v = (T.v || []).concat(v); } else if (C_TERM.test(w) || DISC_W.test(w)) on = false;
      });
    });
    if (!T.length) return null; var t = ' ' + T.join(' ، ') + ' ', q = t, was; do { was = q; q = q.replace(S_NOUN, '$1 '); } while (q !== was); q = q.replace(/\s+/g, ' ');
    if (S_NODEL.test(t)) { var nd = (t.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(function (v) { return v > 0; }); return nd.length ? { i: ix[0], also: ix, kind: 'ship', pct: null, amt: Math.min.apply(null, nd), sure: false, raw: raw.join('، '), say: raw.join('، ') } : null; }
    if (/(?:^|\s)(?:بين|between)\s+\d/.test(q)) return null; // two ends of a range are not a fee and its threshold
    var neg = q.match(S_NEG), low = q.match(S_LOW) || q.match(S_LOW2), up = q.match(S_UP2) || null, whole = C_WHOLE.test(t) || C_ALL.test(t), free = S_FREE.test(t), els = S_ELSE.test(t);
    // figures of money in these words: no percent, no days, no pieces
    var N = [], m, re = new RegExp('(\\d+(?:\\.\\d+)?)' + S_N.slice(S_N.indexOf('(?![')), 'gu'); while ((m = re.exec(q))) if (N.indexOf(+m[1]) < 0 && +m[1] > 0) N.push(+m[1]);
    var thr = neg ? +neg[1] : up ? +up[1] : low && N.length ? +low[1] : null;
    if (thr === null && !(whole && N.length < 2)) { var k = q, x; for (var n = 0; n < 4 && (x = k.match(S_UP)); n++) { if (N.length < 2 || +x[1] === Math.max.apply(null, N)) { thr = +x[1]; break; } k = k.slice(0, x.index) + ' ' + k.slice(x.index + x[0].length); } }
    if (thr === null && !whole && N.length === 2 && (free || neg || low || els || S_CMP.test(q))) thr = Math.max(N[0], N[1]);
    if (thr !== null && thr < 20) return null; var fee = N.filter(function (v) { return v !== thr; });
    if (fee.length > 1 || fee.length === 1 && thr !== null && (fee[0] >= thr || whole)) return null;
    var below = !!(neg || low || els); if (thr !== null && !fee.length) return null; // free from a sum up, and what a smaller order pays is not said: read below, and asked
    if (thr !== null && fee.length && !free && !below) return null; // «45 for orders over 500» says nothing of the others
    if (thr === null) { if (!whole || !free && !/(جز(?:ء|ا|و|ئ|ي)|بعض|partial|part of)/.test(t) || !fee.length && !free) return null; }
    (T.v || []).forEach(function (v) { if (thr !== null && v.n === thr) minVat = v.ex ? 'ex' : 'inc'; else if (fee.length && (v.n === fee[0] || v.n === null)) { if (v.ex) vatEx = true; else vatInc = true; } });
    return { i: ix[0], also: ix, kind: 'ship', pct: null, amt: fee.length ? fee[0] : 0, fee: fee.length ? fee[0] : null, min: thr, whole: thr === null, free: free, vat: vatEx && !vatInc ? 'ex' : vatInc && !vatEx ? 'inc' : null, minVat: minVat, sure: !C_OTHER.test(t.replace(/(?:^|\s)لكل (?=(?:ال)?(?:طلب|فاتوره))/g, ' ')), raw: raw.join('، '), say: raw.join('، ') };
  }
  /** What a discount hangs on, read from its own words: { min } an order of that size, { whole } the order as a whole, or null when it is neither. */
  function discRule(txt) {
    var w = flat(txt), at = w.search(DISC_W), t = at < 0 ? w : w, cut = t.slice(Math.max(0, at) + 1).search(SHIP_W); if (cut >= 0) t = t.slice(0, Math.max(0, at) + 1 + cut);
    if (D_ELSE.test(t) || D_ON.test(t) || S_LOW.test(t.replace(S_NOUN, '$1 ')) || S_LOW2.test(t) || C_OTHER.test(t)) return null; var a = t.match(C_ABOVE) || t.match(C_UP); if (a && +a[1] >= 20) return { min: +a[1] };
    return C_WHOLE.test(t) && !/(جز(?:ء|ا|و|ئ|ي)|بعض|partial|part of)/.test(t) ? { whole: true } : null;
  }
  /** A discount that hangs on the size of the order or on taking all of it, read from its meaning like the delivery fee: «اذا وصل الطلب 2000 ننزل لك 100»,
      «Orders above SAR 2,000 get 4% off». Null where the words carry another condition, two rates or no figure to hang on: the reader below asks. */
  var D_SAY = /(?:^|[\s(])(?:و|ف|ب|ال|لكم|لك)?(?:خصم|خصما|تخفيض|تنزيل|حسم|(?:ن|ا|ي)خصم|(?:ن|ا|ي)نزل|(?:ن|ا|ي)شيل|(?:ن|ا|ي)طرح|discount|off|rebate|رعایت|ڈسکاؤنٹ)(?=[\s:%)\d،]|$)/, D_ELSE = /(نقد|كاش|سداد|دفع|تحويل|مقدم|خلال|قبل يوم|عملاء|عميل|زبون|زباين|جدد|جديد|اول طلب|عضو|اعضاء|كوبون|تجديد|سنوي|تعاقد|عقد|cash|payment|paid|pay |prepa|advance|early|within|new customer|first order|member|coupon|contract|annual|حتي|لغايه|لنهايه|طلب (?:ال)?اول|قبل (?:ال)?(?:سبت|احد|اثنين|ثلاثاء|اربعاء|خميس|جمعه|نهايه|شهر|\d)|until|before (?!vat|tax)|this (?:week|month)|\d\s*(?:كرتون|كراتين|حبه|حبات|علبه|علب|قطعه|قطع|كيس|اكياس|pcs|pieces|boxes|cartons|units)(?!\p{L}))/u, D_ON = /(?:^|\s)(?:علي|on)\s+(?!(?:ال)?(?:طلب|فاتوره|فواتير|اجمالي|مجموع|كل|كامل|عرض|اسعار|قيمه|جميع|مشتريات|مبلغ|كميه|the|all|total|order|orders|your|purchase|entire|whole|sub)|اي )/;
  function discRules(pv) {
    var out = []; pv.lines.forEach(function (l) {
      if (l.proof || l.kind === 'blank' || l.kind === 'header' || l.kind === 'corr' || !/\p{L}/u.test(l.raw)) return;
      var C = spoken(String(l.raw).replace(/[\t|]/g, ' ')).replace(/≥|>=/g, ' فوق ').replace(/>/g, ' فوق ').replace(/(\d)\s*\+(?=\s|[,،.)]|$)/g, '$1 وفوق').replace(/\bmin\./gi, 'min').replace(/(?:15|١٥)\s*[%٪]\s*(?=(?:ال)?ضريب|(?:of )?vat|tax)|((?:ضريب[ةه](?: القيمة المضافة)?|vat|tax))\s*\(?\s*(?:15|١٥)\s*[%٪]\s*\)?/giu, '$1').replace(/[%٪]\s*([\d٠-٩]+(?:[.٫][\d٠-٩]+)?)|([\d٠-٩]+(?:[.٫][\d٠-٩]+)?)\s*[%٪]/g, ' $1$2pcnt ').split(/[;؛،\n]|,(?!\d{3}(?:\D|$))|\.(?=\s|$)|:(?=\s)|\s+(?:و\s?|and\s+)(?=(?:ال)?(?:خصم|تخفيض|توصيل|شحن|نقل|[أا]سعار)(?!\p{L})|(?:free\s+)?(?:discount|delivery|shipping|prices)|[\d٠-٩]+\s*(?:[%٪]|pcnt))/iu), T = [], on = false, two = 0;
      C.forEach(function (c, k) { var w = flat(c).replace(S_VAT, function (x) { return /[+]|زا|بالاضافه|plus/.test(x) ? x : ' '; }).trim(), d = D_SAY.test(w) && !S_SHIP.test(w), lead = !d && !on && C[k + 1] && D_SAY.test(flat(C[k + 1])) && !S_SHIP.test(w + ' ' + flat(C[k + 1])) && (S_CMP.test(w) || C_ALL.test(w) || /(?:^|\s)(?:اذا|لو|من|للطلبات|if|when|for|orders)(?=\s|$)/.test(w));
        var cont = on && !d && !S_SHIP.test(w) && (S_CMP.test(w) || C_ALL.test(w) || /pcnt|(?:^|[\s(])min(?:imum)?\s/.test(w)); if (d && T.length && on) two++; if (d || lead || cont) { T.push(w); if (d) on = true; } else if (S_SHIP.test(w)) on = false; });
      if (!on) return; var t = ' ' + T.join(' ') + ' ', pm = t.match(/\d+(?:\.\d+)?pcnt/g) || []; if (pm.length > 1 || two || D_ELSE.test(t) || C_OTHER.test(t.replace(/(?:^|\s)لكل (?=(?:ال)?(?:طلب|فاتوره))/g, ' ')) || D_ON.test(t) || /[×*=]/.test(t)) return;
      var pct = pm.length ? parseFloat(pm[0]) / 100 : null, q = t.replace(pm[0] || '\u0000', ' '), was; do { was = q; q = q.replace(S_NOUN, '$1 '); } while (q !== was); q = q.replace(/\s+/g, ' ').replace(/(?:لا|ما|not)\s+(?:(?:ت|ي)قل|less)/g, ' فوق ').replace(/\s+/g, ' ');
      if (S_NEG.test(q) || S_LOW.test(q) || S_LOW2.test(q) || pct !== null && !(pct > 0 && pct < 1)) return;
      var N = (q.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter(function (v) { return v > 0; }), whole = C_WHOLE.test(t) || C_ALL.test(t), cond = S_CMP.test(q) || S_UP.test(q) || S_UP2.test(q) || /(?:فوق|حد ادني|minimum|min)(?=\s)/.test(q);
      if (/(جز(?:ء|ا|و|ئ|ي)|بعض|partial|part of)/.test(t)) return; var min = null, amt = null;
      if (pct !== null) { if (N.length === 1 && cond && N[0] >= 20) min = N[0]; else if (!(N.length === 0 && whole)) return; }
      else if (N.length === 2 && cond && Math.max(N[0], N[1]) >= 20 && N[0] !== N[1]) { min = Math.max(N[0], N[1]); amt = Math.min(N[0], N[1]); } else if (N.length === 1 && whole) amt = N[0]; else return;
      out.push({ i: l.i, kind: 'disc', pct: pct, amt: amt, min: min, whole: min === null, sure: true, ruled: true, raw: String(l.raw).trim(), say: String(l.raw).trim() });
    });
    return out.length === 1 ? out : [];
  }
  /** Every discount or delivery line of a quote: { i, kind: 'disc'|'ship', pct, amt, sure, raw }. «sure» only when the line says one plain
      figure with no condition, or the quote's own totals prove it; anything else is asked with one tap, never counted by itself. */
  function extrasOf(pv, sum) {
    var out = [], st = pv.numStyle, rule = shipRule(pv), dru = discRules(pv)[0]; if (rule) out.push(rule); if (dru) out.push(dru);
    pv.lines.forEach(function (l) {
      if (l.proof || !/\p{L}/u.test(l.raw)) return; var ruled = !!rule && rule.also.indexOf(l.i) >= 0, row = String(l.raw).replace(/[\t|]/g, ' ');
      // a discount and a delivery joined by «و» are two sentences
      (/خصم|تخفيض|discount/i.test(row) && /توصيل|شحن|نقل|deliver|shipping/i.test(row) ? row.split(/\s+(?:و\s?|and\s+)(?=(?:ال)?(?:خصم|تخفيض|توصيل|شحن|نقل)(?!\p{L})|(?:free\s+)?(?:discount|delivery|shipping)|[\d٠-٩]+\s*[%٪])/iu) : [row]).forEach(function (part) {
      var whole = part.trim(), ww = DK.norm(DK.latinDigits(whole)), nf = noFree(ww), orig = whole, fv = null; if (nf !== ww) { ww = nf; whole = nf.trim(); }
      // the fee's own word on VAT is kept beside it and taken out of the words read below
      if (!ruled && SHIP_W.test(ww) && !DISC_W.test(ww)) { var wv = whole.replace(FEE_VAT, function (x, a) { var k = x.slice(a.length); fv = /شامل|مع|with|incl/i.test(k) && !/غير|without|excl/i.test(k) ? 'inc' : 'ex'; return a; }); if (wv !== whole) { whole = wv.trim(); ww = DK.norm(DK.latinDigits(whole)); } }
      // «… التوصيل مجاني فوق 500 ريال»: free from a sum up, which this quote's own total reaches or doesn't. A smaller order may pay for it
      var fc = ruled ? null : clauses(whole).filter(function (c) { var w = noFree(DK.norm(DK.latinDigits(c))); return SHIP_W.test(w) && X_FREE.test(w) && !DISC_W.test(w); })[0], fm = fc && DK.norm(DK.latinDigits(fc).replace(/(\d),(?=\d{3})/g, '$1')).match(/(?:فوق|اكثر من|اعلي من|تزيد عن|يزيد عن|يتجاوز|تتجاوز|من|over|above|from|exceeding|more than|minimum|of)\s*(?:sar|sr)?\s*(\d+(?:\.\d+)?)\s*(?:sar|sr|ريال|ر س|ریال)?\s*(?:وفوق|فاكثر|فما فوق|او اكثر|or more|and above|and over)?$/);
      if (fm && +fm[1] >= 20) { var paid = pv.total && pv.total.n > sum ? pv.total.n : sum; out.push({ i: l.i, kind: 'ship', amt: 0, pct: null, free: true, min: +fm[1], sure: paid >= +fm[1], raw: fc, say: fc }); return; }
      if (fc && fc !== whole && !/\d/.test(fc) && !/(غير|لا |not |excl)/.test(DK.norm(fc)) && !DISC_W.test(ww) && !X_IF.test(DK.norm(fc).replace(X_FREE, ' '))) { out.push({ i: l.i, kind: 'ship', amt: 0, pct: null, free: true, sure: true, raw: fc }); return; }
      // «free delivery», «الأسعار شاملة التوصيل»: read on the whole line, because the terms reader cuts a line at the word «delivery»
      if (!ruled && !DISC_W.test(ww) && (X_INCL.test(ww) || SHIP_W.test(ww) && X_FREE.test(ww)) && !/(غير|لا |not |excl)/.test(ww)) {
        out.push({ i: l.i, kind: 'ship', amt: 0, pct: null, free: true, sure: !X_IF.test(ww.replace(X_INCL, ' ').replace(X_FREE, ' ')) && !/\d/.test(ww.replace(X_TIME, ' ')), raw: whole }); return;
      }
      clauses(whole).forEach(function (c, ci) {
        // «صندوق توصيل 12 حبة 85» is an article: a clause counts when it opens the line, follows a mark, or is joined by «و»
        var at = whole.indexOf(c); if (ci > 0 && !X_LEAD.test(ww) && !/^(?:و|and\b|&)/i.test(c) && !(at > 0 && /[,،;؛.\-–:|]\s*$/.test(whole.slice(0, at)))) return;
        var w = DK.norm(DK.latinDigits(c)).replace(/^(?:و\s*|and\s+)(?=(?:ال)?(?:خصم|تخفيض|توصيل|شحن|نقل)|discount|delivery|shipping)/, ''), isD = DISC_W.test(w), isS = !isD && SHIP_W.test(w); if (isD && dru && dru.i === l.i) return;
        if (!isD && !isS || isS && ruled) return;
        if (isS && X_FREE.test(noFree(w))) return;
        if (isD && X_NET.test(w)) return; // «الإجمالي بعد الخصم» is a total
        if (!X_LEAD.test(w)) return;
        var t = DK.latinDigits(c).replace(/٪/g, '%'), pm = t.match(/(\d+(?:[.,]\d+)?)\s*%|%\s*(\d+(?:[.,]\d+)?)/), pct = pm ? Number(String(pm[1] || pm[2]).replace(',', '.')) / 100 : null;
        if (pm) t = t.replace(pm[0], ' ');
        // digits of a time («خلال 5 أيام») are not money; both spellings are looked at because the norm drops the hamza
        t = t.replace(/(\d[\d.,]*)\s*(?:-\s*\d+\s*)?(?:يوم|أيام|ايام|يوماً|أسبوع|اسبوع|أسابيع|اسابيع|ساعة|ساعات|شهر|أشهر|اشهر|working|days?|weeks?|hours?|months?|دن|ہفتے|ہفتہ|گھنٹے)/gi, ' ');
        var nums = (t.match(/\d[\d.,٫٬]*/g) || []).map(function (x) { x = x.replace(/[.,]+$/, ''); var r = DK.readTyped(x, st ? { style: st } : {}); return r.value === null || r.value === undefined ? (r.ambiguous ? r.dot : null) : r.value; }).filter(function (v) { return v > 0; });
        var dr = isD ? discRule(whole.slice(Math.max(0, at))) : null; if (dr && dr.min) nums = nums.filter(function (v) { return v !== dr.min; });
        if (isS && nums.length > 1 && (nums.length === 2 && nums[0] === 1 || nums.length === 3 && Math.abs(nums[0] * nums[1] - nums[2]) <= PROOF_TOL)) nums = [nums[nums.length - 1]];
        if (isS && pct !== null) return;
        var curr = CUR_IN.test(t), timed = /(يوم|ايام|يوما|اسبوع|اسابيع|ساعه|ساعات|شهر|اشهر|\bdays?\b|\bweeks?\b|\bhours?\b|\bmonths?\b|دن|ہفتے|ہفتہ|گھنٹے)/.test(w);
        if (isS && timed && !curr) return;
        if (pct === null && !nums.length) return;
        if (pct !== null && !(pct > 0 && pct < 1)) return;
        out.push({ i: l.i, kind: isD ? 'disc' : 'ship', pct: pct, amt: nums.length ? nums[isS ? 0 : nums.length - 1] : null, n: nums.length, min: dr && dr.min || null, sure: isS && (S_ELSE.test(w) || /(?:^|\s)(?:و)?(?:اقل|تحت|دون|below|under)(?=\s|$)/.test(w)) ? false : dr ? nums.length + (pct !== null ? 1 : 0) === 1 : nums.length <= 1 && !(isD && (D_ELSE.test(ww) || D_ON.test(ww) || S_LOW.test(ww.replace(S_NOUN, '$1 ')))) && !X_IF.test((isD ? w.replace(/(?:^|\s)(?:علي|on)\s+(?:the\s+)?(?:(?:ال)?(?:طلب|فاتوره|اجمالي|مجموع|اسعار|قيمه|مبلغ)|total|order|invoice|prices)(?=\s|$)/g, ' ') : w).replace(/(?:^|\s)(?:لكل|لل|كل|per|each|an|for each)\s?(?:طلب|طلبيه|فاتوره|order)(?=\s|$)/g, ' ')) && !(isS && !curr && nums[0] < 20), raw: c, say: orig, vat: isS ? fv : null });
      }); });
    });
    var near = function (a, b, tol) { return Math.abs(a - b) <= (tol || 0.06); };
    var reached = function (v) { return (pv.amounts || []).some(function (a) { return near(a.n, v) || near(a.n, v * (1 + VAT)); }); };
    out.forEach(function (x) {
      if (x.kind !== 'disc' || x.ruled || !(sum > 0)) return;
      // a percent with its amount has to agree with the items; an amount alone is proven when a printed total takes it off
      if (x.min) { if (x.pct === null) return; if (x.amt !== null && !near(sum * x.pct, x.amt)) x.sure = false; return; }
      if (x.pct !== null && x.amt !== null) { if (near(sum * x.pct, x.amt)) x.sure = true; else x.sure = false; }
      else if (x.pct === null) x.sure = x.sure && x.amt < sum && reached(sum - x.amt);
      else if (reached(sum * (1 - x.pct))) x.sure = true;
    });
    // the same discount written twice (a percent on one line, its amount on another) counts once
    var ds = out.filter(function (x) { return x.kind === 'disc'; });
    if (ds.length === 2 && ds[0].pct !== null && ds[1].pct === null && near(sum * ds[0].pct, ds[1].amt) || ds.length === 2 && ds[1].pct !== null && ds[0].pct === null && near(sum * ds[1].pct, ds[0].amt)) { var keep = ds[0].pct !== null ? ds[0] : ds[1]; keep.sure = true; out = out.filter(function (x) { return x.kind !== 'disc' || x === keep; }); }
    else if (ds.length > 1) ds.forEach(function (x) { x.sure = false; });
    var ss = out.filter(function (x) { return x.kind === 'ship'; });
    if (ss.length > 1) { var a0 = ss[0].amt; if (ss.every(function (x) { return x.amt === a0 && x.sure; })) out = out.filter(function (x) { return x.kind !== 'ship' || x === ss[0]; }); else ss.forEach(function (x) { x.sure = false; }); }
    return out;
  }
  /** What a quote's delivery costs for goods of this sum on its own basis, the whole quote bought: null when it doesn't say. */
  function shipOf(meta, net, vat) { if (meta.ship === undefined || meta.ship === null) return null; var x = shipIn(meta, vat); if (x.min) return net >= x.min - 0.005 ? 0 : x.fee > 0 ? x.fee : null; return meta.shipWhole ? 0 : x.fee; }
  /** The delivery fee and its threshold on the quote's own basis: «120 + ضريبة» in a quote whose prices hold VAT is 138 there, and «120 شامل» among prices before VAT is 104.35. */
  function shipIn(meta, vat) { var up = 1 + (vat === undefined ? VAT : vat), on = function (v, b) { v = Math.max(0, +v || 0); return b === 'ex' && meta.vatIncluded ? v * up : b === 'inc' && !meta.vatIncluded && !meta.shipInc ? v / up : v; }; return { fee: on(meta.ship, meta.shipVat), min: +meta.shipMin > 0 ? on(meta.shipMin, meta.shipMinVat) : null }; }
  /** The money a quote's discount takes off, on the quote's own basis. */
  function discAmount(disc, sum) { return !disc || disc.min && sum < disc.min - 0.005 ? 0 : disc.pct ? sum * disc.pct : Math.min(sum, +disc.amt || 0); }
  var TOTAL_SAID = /(^|\s)(الاجمالي|اجمالي|المجموع|مجموع|الصافي|total|grand total|subtotal|amount due|net payable|payable|المستحق|مستحق|مطلوب سداده|مبلغ مطلوب|صافي مبلغ)(?=\s|$)/;
  // a total that says itself whether it holds VAT: «الإجمالي شامل الضريبة», «total excl. VAT»
  var noRate = function (w) { return String(w).replace(/[%٪]\s*\d+(?:\.\d+)?|\d+(?:\.\d+)?\s*(?:[%٪]|percent|في الميه|بالميه|بالمئه|فيصد)/g, ' ').replace(/(^|\s)15(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim(); }; // «incl. 15% VAT»: the rate is not a figure of the line
  var EXC_WORD = /(غير شامل|لا يشمل|بدون|قبل|excl|without|before|net of|کے بغیر|سے پہلے)[^\d]*(ضريب|(?:ال)?قيمه (?:ال)?مضافه|vat|tax|ٹیکس|$)/, EXC_TOTAL = { test: function (w) { return EXC_WORD.test(noRate(w)); } }, INC_TOTAL = { test: function (w) { if (/(^|\s)شامل(ه)? (ال)?15(?=\s|$)/.test(w)) return true; w = noRate(w); return !EXC_WORD.test(w) && /(شامل|متضمن|بعد|مع|incl|including|with|after|سمیت|کے ساتھ)[^\d]*(ضريب|(?:ال)?قيمه (?:ال)?مضافه|vat|tax|ٹیکس)|(ٹیکس|vat|tax)[^\d]*(سمیت|کے ساتھ|incl)/.test(w); } };
  /** Whether a quote's prices hold VAT, and what says so: its printed total against the rows first, then its own words, then a total that names its basis; null is asked of the buyer. */
  function vatBasis(pv, said) {
    var t = pv && pv.total; if (t && t.basis === 'vat') return { inc: false, src: 'total', clash: said === true }; if (said !== undefined && said !== null) return { inc: !!said, src: 'text' };
    if (t && t.basis === 'same' && (t.inc || t.ex)) return { inc: !!t.inc, src: t.inc ? 'totalInc' : 'total' }; return { inc: false, src: null };
  }
  /* A quote in another currency: [code, how it is written, riyals for one, given only where both are held to the dollar at a fixed rate]. */
  var MONEYS = [
    // another country's money of the same name comes first: a Moroccan dirham is not an Emirati one, and a Yemeni riyal is not a Saudi one
    ['MAD', /درهم(?:ا)? (?:ال)?مغربي(?:ا|ه)?|دراهم (?:ال)?مغربيه|moroccan dirhams?|\bmad ?(?=\d)|\d *mad\b/g], ['YER', /ريال(?:ا|ات)? (?:ال)?يمني(?:ا|ه)?|yemeni ri(?:y)?als?|\byer\b/g], ['IRR', /ريال(?:ا|ات)? (?:ال)?ايراني(?:ا|ه)?|تومان|iranian ri(?:y)?als?|\birr\b/g],
    ['CAD', /دولار(?:ا|ات)? (?:ال)?كندي(?:ا|ه)?|canadian dollars?|\bc(?:ad?)?\$|\bcad ?(?=\d)|\d *cad\b/g], ['AUD', /دولار(?:ا|ات)? (?:ال)?استرالي(?:ا|ه)?|australian dollars?|\bau?d?\$|\baud\b/g], ['SGD', /دولار(?:ا|ات)? (?:ال)?سنغافوري(?:ا|ه)?|singapore dollars?|\bs(?:gd)?\$|\bsgd\b/g], ['HKD', /دولار(?:ا|ات)? (?:هونغ|هونج) كونغ|hong ?kong dollars?|\bhkd?\$|\bhkd\b/g],
    ['INR', /روبي(?:ه|ات) (?:ال)?هندي(?:ه)?|بھارتی روپ\S*|indian rupees?|₹|\binr\b/g], ['PKR', /روبي(?:ه|ات) (?:ال)?باكستاني(?:ه)?|پاکستانی روپ\S*|pakistani rupees?|\bpkr\b/g], ['CHF', /فرنك(?:ا|ات)?|\bchf\b|\bfrancs?\b/g], ['JPY', /ين ياباني|\bjpy\b|\byens?\b/g],
    ['QAR', /\bqar\b|ريال(?:ا|ات)? (?:ال)?قطري(?:ا|ه)?|قطری ریال|qatari ri(?:y)?als?/g, 1.0302], ['OMR', /\bomr\b|ريال(?:ا|ات)? (?:ال)?عماني(?:ا|ه)?|عمانی ریال|omani ri(?:y)?als?/g, 9.7529], ['BHD', /\bbhd\b|دينار(?:ا)? (?:ال)?بحريني(?:ا|ه)?|دنانير (?:ال)?بحرينيه|bahraini dinars?/g, 9.9734], ['KWD', /\bkwd\b|دينار(?:ا)? (?:ال)?كويتي(?:ا|ه)?|دنانير (?:ال)?كويتيه|kuwaiti dinars?/g], ['USD', /\busd?\b ?\$?(?=[^a-z]|$)|\$|\bdollars?\b|دولار(?:ا|ات)?(?: (?:ال)?امريكي(?:ا|ه)?)?|ڈالر/g, 3.75], ['AED', /\baed\b|\bdhs?\b|درهم(?:ا)?(?: (?:ال)?اماراتي(?:ا|ه)?)?|دراهم(?: (?:ال)?اماراتيه)?|درہم|\bdirhams?\b/g, 1.0211],
    ['EUR', /\beur\b|€|\beuros?\b|يورو|یورو/g], ['GBP', /\bgbp\b|£|(?:جنيه )?استرليني/g], ['CNY', /\b(?:cny|rmb|yuan)\b|¥|يوان|یوآن/g], ['EGP', /\begp\b|جنيه(?:ا|ات)? (?:ال)?مصري(?:ا|ه)?/g], ['TRY', /₺|لير(?:ه|ات) (?:ال)?تركيه/g], ['JOD', /\bjod\b|دينار(?:ا)? (?:ال)?اردني(?:ا|ه)?|دنانير (?:ال)?اردنيه/g],
    // a dinar, a pound or a lira that does not say whose: its worth is asked for, never taken as riyals
    ['RUP', /\brup\b|روبيه|روبيات|روپ(?:ے|یہ|يه)|\brupees?\b|\brs\. ?(?=\d)/g], ['DIN', /دينار|دنانير|\bdinars?\b/g], ['PND', /جنيه(?:ات)?/g], ['LIR', /ليره|ليرات|\bliras?\b/g]
  ], RIYAL = /\bsar\b|\bsr\b|ريال|ریال|ر\.? ?س(?![\u0621-\u064a])|﷼/;
  function plainWords(t) { return DK.latinDigits(String(t || '')).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/[\u064b-\u0652]/g, ''); }
  /* The short signs, Arabic letters and Latin capitals, put into their codes so they are seen like any other. They also open a person's name («ر.ع. عبدالله», «د.م. سامي») or a
     product's («RO filter»), so one is money only where money stands: beside a figure, alone in brackets, or after a word of price. */
  var SIGNS = [['AED', 'د\\.\\s?[إا]', 'Dhs?\\.?|DHS?\\.?'], ['QAR', 'ر\\.\\s?ق', 'QR|Q\\.R'], ['OMR', 'ر\\.\\s?ع', 'R\\.O'], ['BHD', 'د\\.\\s?ب', 'BD|B\\.D'], ['KWD', 'د\\.\\s?ك', 'KD|K\\.D'], ['JOD', 'د\\.\\s?أ', 'JD|J\\.D'], ['EGP', 'ج\\.\\s?م', 'LE|L\\.E|E£'],
      ['MAD', 'د\\.\\s?م', ''], ['YER', 'ر\\.\\s?ي', ''], ['dinar', 'د\\.\\s?[تلعج]', ''], ['lira', 'ل\\.\\s?[سلت]', ''], ['RUP', '₨', 'Rs\\.?']].map(function (x) {
      var ar = '(?:' + x[1] + ')(?!\\.?[\\u0621-\\u064a])\\.?', la = x[2] ? '(?:' + x[2] + ')(?![A-Za-z])\\.?' : '', one = '(?:' + ar + (la ? '|' + la : '') + ')';
      return { code: x[0], at: [new RegExp('([\\d٠-٩][ \\u00a0\\t|]*)' + one, 'g'), new RegExp('(^|[^\\u0621-\\u064aA-Za-z.])' + one + '(?=[ \\u00a0\\t|:]*[\\d٠-٩])', 'gm'), new RegExp('([(\\[/] ?)' + one + '(?= ?[)\\]])', 'g'),
        new RegExp('((?:سعر|أسعار|اسعار|مبلغ|مبالغ|إجمالي|اجمالي|مجموع|صافي|قيمة|قيمه|عملة|عمله|تكلفة|تكلفه|وحدة|وحده|price|prices|amount|total|rate|currency|cost|value|unit|each|net)(?:[^\\d\\n|\\t\\u0621-\\u064aA-Za-z][^\\d\\n|\\t]{0,13}?)?[ :(\\-/])' + one, 'gi')] };
    });
  SIGNS.push({ code: 'OMR', at: [/(\d\.\d{3}[ \u00a0\t|]*)RO(?![A-Za-z])/g, /(^|[^A-Za-z.])RO(?=[ \u00a0\t|:]*\d[\d,]*\.\d{3}(?!\d))/gm, /([(\[/] ?)RO(?= ?[)\]])/g, /((?:price|amount|total|rate|currency|cost|value) ?[:(\-/]? ?)RO(?![A-Za-z])/gi] }); // «RO 7 stage filter» is not a price: riyals of Oman are written to three decimals
  function shortSigns(t, sure) { t = String(t || ''); SIGNS.forEach(function (x) { (sure ? [x.at[0], x.at[2], x.at[3]] : x.at).forEach(function (re) { t = t.replace(re, '$1 ' + x.code + ' '); }); }); return t; }
  /** The currency a quote is written in: null for riyals or none named; {cur, rate, mixed}: rate is null where it has to be asked, mixed when riyals or another currency stand beside it. */
  function currencyOf(text) {
    var w = plainWords(shortSigns(text)), got = []; MONEYS.forEach(function (m) { if (m[0] === 'USD' && /\bus\b(?! ?\$)/.test(w) && !/usd|\$|dollar|دولار|ڈالر/.test(w)) return; var n = (w.match(m[1]) || []).length; if (n) { got.push({ cur: m[0], rate: m[2] || null, n: n, re: m[1] }); w = w.replace(m[1], ' '); } });
    if (!got.length) return null; got.sort(function (a, b) { return b.n - a.n; }); // seen once, and only as two letters before a figure («ر.ع 5 حبات»): perhaps somebody's initials, so it is asked
    return { cur: got[0].cur, rate: got[0].rate, mixed: got.length > 1 || RIYAL.test(w) || (got[0].n === 1 && !plainWords(shortSigns(text, true)).match(got[0].re)) };
  }
  /** The same text with the foreign sign taken off its figures, so the figures read as any other («$1,420.00», «USD 92»). */
  function noSign(text) { return shortSigns(text).replace(/([\d٠-٩])[ \u00a0]*(?:(?:US ?|\b(?:HK|CA|C|AU|A|S))\$|[$€£¥₺₹]|\b(?:USD|EUR|GBP|AED|QAR|OMR|BHD|KWD|JOD|CNY|RMB|EGP|MAD|YER|IRR|CAD|AUD|SGD|HKD|INR|PKR|CHF|JPY|RUP|(?:us |canadian |australian |singapore |hong ?kong )?dollars?|euros?|(?:kuwaiti |bahraini |jordanian )?dinars?|(?:moroccan |uae |emirati )?dirhams?|(?:qatari |omani |yemeni |iranian )riy?als?|(?:indian |pakistani )?rupees?|francs?|yens?|liras?)\b|(?:دولارات|دولار|يورو|دراهم|درهم|يوان|دينار|دنانير|جنيهات|جنيه|ليرات|ليرة|ليره|روبية|روبيه|روبيات|فرنك|تومان|ريال(?:اً|ا|ات)?(?= (?:ال)?(?:قطري|عماني|عُماني|يمني|إيراني|ايراني)))(?:اً|ا)?(?: (?:ال)?(?:أمريكي|امريكي|إماراتي|اماراتي|كويتي|بحريني|أردني|اردني|قطري|عماني|عُماني|مصري|إسترليني|استرليني|تركي|مغربي|يمني|إيراني|ايراني|كندي|أسترالي|استرالي|سنغافوري|هندي|باكستاني|سويسري|تونسي|جزائري|عراقي|ليبي|سوري|لبناني|سوداني)(?:اً|ا|ة|ه)?)?(?![\u0621-\u064a]))/gi, '$1').replace(/(?:(?:US ?|\b(?:HK|CA|C|AU|A|S))\$|[$€£¥₺₹]|\b(?:USD|EUR|GBP|AED|QAR|OMR|BHD|KWD|JOD|CNY|RMB|EGP|MAD|YER|IRR|CAD|AUD|SGD|HKD|INR|PKR|CHF|JPY|RUP|dinar|lira)\b)[ \u00a0]*(?=[\d٠-٩])/gi, ''); } // the sign after a figure first, and never across a cell: «300 د.إ ⇥ 3,000»
  /** A pasted CSV: every line that holds the header's own number of commas, quotes minded, becomes a row of cells. Any other text is left as it is. */
  function csvCells(l) { var out = [], cur = '', q = false; for (var i = 0; i < l.length; i++) { var ch = l[i]; if (ch === '"') { if (q && l[i + 1] === '"') { cur += '"'; i++; } else q = !q; } else if ((ch === ',' || ch === ';') && ch === csvCells.d && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; }
  function csvRows(raws) {
    if (raws.some(function (l) { return /[\t|]/.test(l); })) return raws; var n = 0;
    [',', ';'].some(function (d) { csvCells.d = d; return raws.some(function (l) { var c = csvCells(l).map(function (x) { return DK.norm(x).trim(); }); if (c.length >= 3 && c.some(function (x) { return H_QTY.test(x); }) && c.some(function (x) { return H_PRICE.test(x); })) { n = c.length; return true; } return false; }); });
    return n ? raws.map(function (l) { var c = csvCells(l); return c.length === n ? c.map(function (x) { return x.trim(); }).join('\t') : l; }) : raws;
  }
  /** «Laptop stand» over «Qty: 15», «Price: 89», «Total: 1,335», one under the other: put on one line, the lines it came from left empty. */
  function upright(raws) {
    var out = raws.slice(), LAB = new RegExp('^\\s*(?:' + L_QTY + '|' + L_PRICE + '|' + L_TOTAL + ')\\s*[:：=\\-]?\\s*' + CUR_L + '\\s*\\d[\\d.,]*\\s*(?:\\p{L}[\\p{L}.]*)?\\s*$', 'iu');
    for (var i = 0; i < out.length; i++) {
      if (!/\p{L}/u.test(out[i]) || LAB.test(out[i]) || /[\t|]/.test(out[i])) continue; var j = i + 1, got = []; while (j < out.length && LAB.test(out[j]) && got.length < 3) got.push(out[j++].trim());
      if (got.length === 3 && labelLine(out[i] + ' ' + got.join(' '))) { out[i] = out[i].trim() + ' ' + got.join(' '); for (var k = i + 1; k < j; k++) out[k] = ''; i = j - 1; }
    }
    return out;
  }
  /* ---- a quote written as people write to each other (31 Dec 2026, quality's sets 8 to 10): a chat with names and times, a price «للحبة»,
     a price corrected in a later message ---- */
  var BIDI = /[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
  var CH_T = '\\d{1,2}:\\d{2}(?::\\d{2})?\\s*(?:ص|م|صباحاً|مساءً|صباحا|مساء|a\\.?m\\.?|p\\.?m\\.?)?', CH_D = '\\d{1,4}[\\/.\\-]\\d{1,2}(?:[\\/.\\-]\\d{1,4})?';
  var CH_HEAD = new RegExp('^\\s*\\[?\\s*(?:' + CH_D + '\\s*[,،]?\\s*' + CH_T + '|' + CH_T + '\\s*(?:[,،]?\\s*' + CH_D + ')?)\\s*\\]?\\s*[-–—]?\\s*([^:：\\d\\s][^:：]{0,39})[:：]\\s*(.*)$', 'iu');
  var CH_TIME = new RegExp('^\\s*\\[?\\s*' + CH_D + '\\s*[,،]?\\s*' + CH_T, 'iu');
  var CH_LABEL = /(سعر|كميه|عدد|اجمالي|مجموع|ضريب|توصيل|شحن|دفع|سداد|ضمان|خصم|بند|صنف|ملاحظ|تاريخ|رقم|صلاحي|هاتف|جوال|price|qty|quantity|total|item|delivery|payment|vat|tax|date|valid|warrant|discount|note|phone|unit|rate|terms|quot)/;
  /** The messages of a chat without the names and times before them, and without what the buyer wrote: { text, chat, name, others }. */
  function unchat(text) {
    var L = String(text || '').split(/\r?\n/).map(function (l) { return l.replace(BIDI, ''); }), H = L.map(function (l) { return DK.latinDigits(l).match(CH_HEAD); }), n = H.filter(function (m) { return m && !CH_LABEL.test(DK.norm(m[1])); }).length;
    if (n < 2) { // names with no times: «أبو فهد: …» on line after line
      var M = L.map(function (l) { return l.match(/^\s*([^:：\d|\t]{2,30})[:：]\s*(\S.*)$/); }), c = {}; M.forEach(function (m) { if (m && !CH_LABEL.test(DK.norm(m[1]))) { var k = DK.norm(m[1]); c[k] = (c[k] || 0) + 1; } });
      var big = Object.keys(c).filter(function (k) { return c[k] >= 2; }); if (!big.length || big.length < 2 && c[big[0]] < 3) return { text: String(text || ''), chat: false, name: '', others: [] };
      H = M.map(function (m) { return m && c[DK.norm(m[1])] ? m : null; });
    }
    var who = '', msgs = [], sc = {}, T0 = new RegExp('(^|\\s)' + CH_T + '\\s*[✓✔]*\\s*$', 'iu');
    L.forEach(function (l, i) { var m = H[i]; if (m && !CH_LABEL.test(DK.norm(m[1]))) { who = m[1].trim(); l = CH_TIME.test(DK.latinDigits(l)) && /مشفره|encrypted/.test(DK.norm(l)) ? '' : m[0] === l || l.indexOf(':') < 0 ? m[2] : l.slice(l.length - m[2].length); } if (/:\d\d\s*(?:ص|م|am|pm)?\s*[✓✔]*\s*$/i.test(l) && T0.test(DK.latinDigits(l))) l = DK.latinDigits(l).replace(T0, '$1').trim(); if (!m && CH_TIME.test(DK.latinDigits(l)) && n >= 2 && !/[:：].*[:：]/.test(l)) l = ''; /* a notice of the app itself */ msgs.push({ who: who, t: l }); });
    msgs.forEach(function (m) { sc[m.who] = sc[m.who] || 0; manyIn(m.t).forEach(function (t) { var y = say(t); if (y && y.p !== null) sc[m.who] += y.ok ? 2 : 1; }); });
    var names = Object.keys(sc).filter(Boolean).sort(function (a, b) { return sc[b] - sc[a]; }), sup = names[0] && (names.length < 2 || sc[names[0]] > sc[names[1]]) ? names[0] : null, others = [], out = [];
    msgs.forEach(function (m) { if (sup && m.who && m.who !== sup) { if (/\d/.test(DK.latinDigits(m.t))) others.push(m.who + ': ' + m.t.trim()); out.push(''); return; } manyIn(m.t).forEach(function (p) { out.push(p); }); });
    return { text: out.join('\n'), chat: true, name: sup || '', others: others };
  }
  /** «القفازات 500 حبة الحبة بـ0.48 والمماسح 4 حبات الواحدة بـ22»: two items in one message, cut only where every part says its own figures. */
  function manyIn(t) {
    var y = say(t); if (y && y.ok || !/[،,؛;+]|\sو/.test(t)) return [t];
    var bits = String(t).split(/\s*[،؛;+]\s*|\s*,\s+|\s+(?=و\s?(?:ال)?\p{L}{2,}[^،,؛;+]*[\d٠-٩])/u).filter(function (x) { return x.trim(); }), out = [], cur = '';
    if (bits.length < 2) return [t];
    bits.forEach(function (b) { if (cur && say(cur) && say(cur).ok) { out.push(cur); cur = b; } else cur = cur ? cur + '، ' + b : b; }); if (cur) out.push(cur);
    return out.length > 1 && out.every(function (x) { var z = say(x); return z && z.ok || !/[\d٠-٩]/.test(x); }) ? out.map(function (x, i) { return i ? x.replace(/^\s*و\s?(?=\p{L}{3})/u, '') : x; }) : [t];
  }
  var S_CUR = '(?:ر\\.?\\s?س\\.?|ريالات|ريال|ریال|SAR|SR)(?![\\p{L}])', S_PRICE = new RegExp('(?:^|[\\s،,:(])(?:بـ?|بسعر|سعر\\p{L}*|السعر|بقيمة|على|@|at|for|price|unit price|rate|=?\\s*' + S_CUR + ')\\s*[:=]?\\s*$|@\\s*$', 'iu');
  var S_QTY = /(?:^|[\s،,:(])(?:عدد|العدد|الكمية|الكميه|كمية|كميه|الكميه المطلوبه|qty|quantity)\s*[:=]?\s*$/iu, S_TOT = /(?:^|[\s،,:(])(?:يعني|يصير|تصير|يطلع|تطلع|بمجموع|مجموعها|اجماليها|إجماليها|الكل|كلها|for all|all for)\s*(?:بـ?)?\s*$|=\s*(?:SAR|SR)?\s*$/iu;
  var S_IF = /(^|\s)(?:و)?(لو|اذا|اكثر من|فوق|اقل من|اقل كميه|اقل طلب|بحد ادني|بشرط|if|over|above|more than|less than|minimum|min|moq|orders?)(?=\s|$)/; // «أكثر من 100 حبة السعر 0.45» is an offer under a condition, not an item
  var S_ONE = /^(?:واحد|واحده|وحده|each|ea|unit|one)$/;
  // the unit a word names: «للحبة», «الحبة», «حبات» are one word
  function sayUnit(w) { w = DK.norm(DK.latinDigits(String(w || ''))).replace(/[.)،,:]+$/, '');  if (!w) return null; var b = [w, w.replace(/^(?:لل|بال|ال|ل)(?=.{2})/, '')]; if (b.some(function (x) { return S_ONE.test(x); })) return 'one'; var k = b.filter(function (x) { return isUnitTok(x); })[0]; return k ? unitKey(k) : null; }
  // numbers said in words where they count something: «الف حبة», «بخمسين هللة», «ثمانية واربعين ريال». A number word with nothing counted after it («ثلاث طبقات» in a name) stays as it is
  var W_ONE = { 'واحد': 1, 'اثنين': 2, 'ثنين': 2, 'ثلاث': 3, 'ثلاثه': 3, 'اربع': 4, 'اربعه': 4, 'خمس': 5, 'خمسه': 5, 'ست': 6, 'سته': 6, 'سبع': 7, 'سبعه': 7, 'ثمان': 8, 'ثماني': 8, 'ثمانيه': 8, 'تسع': 9, 'تسعه': 9, 'عشر': 10, 'عشره': 10, 'خمسطعش': 15, 'عشرين': 20, 'ثلاثين': 30, 'اربعين': 40, 'خمسين': 50, 'ستين': 60, 'سبعين': 70, 'ثمانين': 80, 'تسعين': 90, 'ميه': 100, 'مييه': 100, 'مايه': 100, 'ميتين': 200, 'مايتين': 200, 'ثلاثميه': 300, 'ثلاثمايه': 300, 'اربعميه': 400, 'اربعمايه': 400, 'خمسميه': 500, 'خمسمايه': 500, 'ستميه': 600, 'ستمايه': 600, 'سبعميه': 700, 'سبعمايه': 700, 'ثمانميه': 800, 'ثمانمايه': 800, 'تسعميه': 900, 'تسعمايه': 900 }, W_K = /^(?:الف|الاف|ألف|آلاف)$/;
  ['احدعش|احد عشر|حداشر|احدعشر', 'اثنعش|اثنا عشر|اثني عشر|اطنعش|طنعش|اثناعشر|اثنعشر|اتناشر', 'ثلاثطعش|ثلطعش|ثلاثه عشر|ثلتطعش|تلتاشر|ثلاثعشر', 'اربعطعش|اربعتعش|اربعه عشر|اربعتاشر|اربععشر', 'خمسطعش|خمستعش|خمسه عشر|خمستاشر', 'ستطعش|ستعش|سته عشر|ستاشر', 'سبعطعش|سبعتعش|سبعه عشر|سبعتاشر', 'ثمنطعش|ثمانطعش|ثمنتعش|ثمانيه عشر|تمنتاشر', 'تسعطعش|تسعتعش|تسعه عشر|تسعتاشر'].forEach(function (l, i) { l.split('|').forEach(function (w) { W_ONE[w.replace(/ /g, '_')] = 11 + i; }); });
  ['عشرون', 'ثلاثون', 'اربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'].forEach(function (w, i) { W_ONE[w] = 20 + 10 * i; }); Object.assign(W_ONE, { 'اثنان': 2, 'اتنين': 2, 'تلاته': 3, 'تلاتين': 30, 'تمانيه': 8, 'تمانين': 80, 'ميتان': 200, 'ثلاثه_ميه': 300 });
  var EN_N = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  /** Prices said in words, wherever the words are a figure of money or a count: «الواحد بسبعة وسبعين ونص» is 77.5, «one hundred thirty-five riyals» is 135.
      A number inside a name («ثلاث طبقات», «three-ply») stays as it is. */
  function priceWords(l) {
    var s = String(l || ''); if (!/\p{L}/u.test(s)) return s;
    if (/\b(?:twenty|thirty|fou?rty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|ten|eleven|twelve|\w+teen|one|two|three|four|five|six|seven|eight|nine)\b/i.test(s)) {
      var w1 = '(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|fou?rty|fifty|sixty|seventy|eighty|ninety)', run = new RegExp('\\b((?:a\\s+(?=hundred|thousand))?(?:' + w1 + '|hundred|thousand)(?:(?:\\s+and\\s+|[\\s-]+)(?:' + w1 + '|hundred|thousand))*)(\\s+and\\s+(?:a\\s+)?(half|quarter))?(?=\\b)', 'gi');
      s = s.replace(run, function (x, words, tail, h, at) {
        var v = 0, part = 0; words.toLowerCase().split(/[\s-]+/).forEach(function (w) { if (w === 'and') return; if (w === 'hundred') part = (part || 1) * 100; else if (w === 'thousand') { v += (part || 1) * 1000; part = 0; } else part += EN_N[w] || 0; }); v += part; if (h) v += /half/i.test(h) ? 0.5 : 0.25;
        var af = s.slice(at + x.length), bf = s.slice(0, at), nx = (af.match(/^\s*([a-z.]+)/i) || [])[1] || ''; if (/^-/.test(af)) return x;
        return h || /^\s*(?:riyals?|sar|sr|halalas?|each|per|apiece)\b/i.test(af) || /(?:\bat|\bfor|@|price|sar|sr|rate|=|:)\s*$/i.test(bf) && !(nx && !sayUnit(nx) && !/^(?:only|net|plus|ex|incl|excl|including|excluding|each)/i.test(nx)) || nx && sayUnit(nx) && !SIZE_UNITS[sayUnit(nx)] && (v >= 10 || !/\d/.test(bf)) || v >= 11 && /^\s*(?:$|[.,;،])/.test(af) ? String(v) : x; });
    }
    if (!/[\u0600-\u06ff]/.test(s)) return s;
    var f = function (w) { return w.replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/[ةہ]/g, 'ه').replace(/ئ/g, 'ي'); }, T = s.replace(/(ريال(?:ين)?\s+)و(?=(?:\p{L}+\s+و)?\p{L}+\s+(?:هللات|هللة|هلله)(?!\p{L}))/gu, '$1و ').split(/(\s+|[،,.:;؛()×*=]+)/), out = [], i = 0;
    while (i < T.length) {
      var k = i, v = 0, part = 0, n = 0, by = '', q = 0, g0 = f(T[i] || '');
      if (/^ب/.test(g0) && !(g0 in W_ONE) && (g0.slice(1) in W_ONE || /^بال?ف(?:ين)?$/.test(g0) || /^ب(?:احد|اثن|ثلاث|اربع|خمس|ست|سبع|ثمان|تسع)/.test(g0))) by = 'ب ';
      for (;;) {
        var g = f(T[k] || ''); if (!n && by) g = g.slice(1); if (n) { if (!/^و/.test(g) && !/^(?:الف|الاف|ميه|مايه|مييه)$/.test(g)) break; g = g.replace(/^و(?=.)/, ''); }
        var two = /^\s+$/.test(T[k + 1] || '') ? g + '_' + f(T[k + 2] || '') : ''; if (two in W_ONE && /_(?:عشر)$/.test(two)) { v += W_ONE[two]; part += W_ONE[two]; k += 2; }
        else if (n && /^(?:نص|نصف)$/.test(g)) { q = 0.5; n++; k++; break; } else if (n && g === 'ربع') { q = 0.25; n++; k++; break; }
        else if (n && /^(?:ميه|مايه|مييه)$/.test(g) && !/^و/.test(f(T[k])) && part > 0 && part < 10) { v += part * 99; part *= 100; }
        else if (g in W_ONE) { v += W_ONE[g]; part += W_ONE[g]; } else if (g === 'الف' || g === 'الاف') { v = v - part + (part || 1) * 1000; part = 0; } else if (g === 'الفين') { v += 2000; part = 0; } else break;
        n++; k++; if (/^\s+$/.test(T[k] || '') && k + 1 < T.length) k++; else break;
      }
      if (n) { var e = k; while (e > i && /^\s*$/.test(T[e - 1] || ' ')) e--; var after = T.slice(e).join(''), nx1 = (after.match(/^\s*(\p{L}[\p{L}.]*)/u) || [])[1] || '', fx = f(nx1), bf1 = f(out.join('')), rial = /^(?:ريال|ريالات|رس|sar|sr|هللات|هلله)$/i.test(fx), open = !nx1 || /^\s*[،,.:;؛()=×*]/.test(after), cue = /(?:سعر|السعر|سعره|سعرها|ب|بـ|=|:|×|@)\s*$/.test(bf1);
        var tail1 = open || rial || /^(?:الا$|لل|لكل|شامل|غير|قبل|بدون|بس|فقط|صافي|كل|يومي|باليوم|في|زايد|و)/.test(fx) || sayUnit(nx1) && !SIZE_UNITS[sayUnit(nx1)] || /^ال/.test(fx) && sayUnit(nx1);
        if ((v > 1 || q || rial) && v + q > 0 && tail1 && (rial || q || by || cue || v >= 11 || nx1 && sayUnit(nx1)) && !(open && !by && !cue && !q && v < 11)) {
          out.push(by + (v + q)); i = e; continue; } }
      out.push(T[i]); i++;
    }
    out = [out.join('').replace(/(\d+(?:\.\d+)?)(\s*ريال)?\s+[إا]لا\s+(\d+(?:\.\d+)?|\p{L}+)(\s+(?:هللات|هللة|هلله|ريال(?:ات)?))?/gu, function (x, a, r, w, u) { var k = f(w), v = k === 'ريالين' ? 2 : k === 'ريال' ? 1 : k === 'ربع' ? 0.25 : /^نصف?$/.test(k) ? 0.5 : k in W_ONE ? W_ONE[k] : +w; if (!(v > 0) || /هلل/.test(u || '') && !(v /= 100) || !(v < +a)) return x; return Math.round((+a - v) * 100) / 100 + (r || (u ? ' ريال' : '')); })];
    // «32 ريال و50 هللة» is one price
    return out.join('').replace(/(\d+(?:\.\d+)?)\s*(ريال)\s*و\s?(\d{1,2})\s*(?:هللات|هللة|هلله)(?![\p{L}])/gu, function (x, a, r, h) { return Math.round((+a + h / 100) * 100) / 100 + ' ' + r; }).replace(/(^|[^\p{L}\d])ريال\s*و\s?(\d{1,2})\s*(?:هللات|هللة|هلله)(?![\p{L}])/gu, function (x, a, h) { return a + (1 + h / 100) + ' ريال'; });
  }
  function spoken(s) {
    if (!/(?:عشر|ميه|مية|مئة|مائة|ين(?!\p{L})|[أا]لف|آلاف|ثلاث|[أا]ربع|خمس|ست|سبع|ثمان|تسع)/u.test(s)) return s;
    var W = s.split(/(\s+|[،,.:;؛()]+)/), out = [], i = 0, fold = function (w) { return String(w || '').replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ئ/g, 'ي'); };
    while (i < W.length) {
      var k = i, v = 0, part = 0, n = 0, by = '', f = fold(W[i]); if (/^ب/.test(f) && (f.slice(1) in W_ONE || /^بالف(?:ين)?$/.test(f))) { by = 'ب '; f = f.slice(1); } else if (/^الالف(?:ين)?$/.test(f) && /(?:فوق|تحت|من|عن|دون)\s+$/.test(out.join(''))) f = f.slice(2);
      for (;;) {
        var g = n ? fold(W[k]) : f; if (n && !/^و/.test(g) && !/^(?:الف|الاف)$/.test(g)) break; if (/^و/.test(g) && n) g = g.slice(1);
        if (g in W_ONE) { v += W_ONE[g]; part += W_ONE[g]; } else if (g === 'الف' || g === 'الاف') { v = v - part + (part || 1) * 1000; part = 0; } else if (g === 'الفين') { v += 2000; part = 0; } else break;
        n++; k++; if (/^\s+$/.test(W[k] || '') && k + 1 < W.length) k++; else break;
      }
      if (n) { var e = k; while (e > i && (/^\s*$/.test(W[e - 1] || ' ') || e - 1 > i && W[e - 1] === undefined)) e--; var nx = W.slice(e).join('').match(/^\s*(\p{L}[\p{L}.]*)/u), w = nx ? nx[1] : '';
        if (v > 1 && (/^(?:هلل|ريال)/.test(w) || w && sayUnit(w) && !SIZE_UNITS[sayUnit(w)] || v >= 100 && w || v >= 100 && by === '' && /(?:فوق|تحت|من|عن|دون)\s+$/.test(out.join('')))) { out.push(by + v); i = e; continue; } }
      out.push(W[i]); i++;
    }
    return out.join('').replace(/(^|[^\p{L}])([أا]لف|[أا]لفين)(?=\s+(?!ال)\p{L}{2})/gu, function (x, a, w) { return a + (/ين$/.test(w) ? '2000' : '1000'); }).replace(/(\d+)\s*(?:[أا]لف|آلاف)(?![\p{L}])/gu, function (x, d) { return String(+d * 1000); });
  }
  /** What a line says of itself in words. ok: one price and one quantity, each known by the words beside it; per: the price is said to be for one
      («للحبة», «الحبة بـ», "each", or after «×»); t: the total it prints. Null where the words leave any doubt: nothing is guessed here. */
  function say(raw) {
    var s = DK.latinDigits(String(raw || '')).replace(BIDI, '').replace(/٫/g, '.').replace(/٬/g, ',').replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2'); if (/[\t|]|[%٪]/.test(s) || S_IF.test(DK.norm(s)) || /(?:^|[^\d.,])\d{1,3}\.\d{3}(?!\d)/.test(s)) return null;
    var half = { 'نصف': 0.5, 'نص': 0.5, 'ربع': 0.25 };
    s = spoken(s).replace(/(\d+(?:\.\d+)?)\s*(?:هللات|هللة|هلله|halalas?)(?![\p{L}])/giu, function (x, n) { return Math.round(+n * 100) / 10000 + ' ريال'; })
      .replace(/(^|[^\p{L}\d])(\d+)\s*(ريال\s*)?و\s?(نصف|نص|ربع)(?![\p{L}])(\s*ريال)?/gu, function (x, a, n, r, h, r2) { return a + (+n + half[h]) + (r || r2 ? ' ريال' : ''); })
      .replace(/(^|[^\p{L}])(بـ?)?(ريالين|ريال)\s*و\s?(نصف|نص|ربع)(?![\p{L}])/gu, function (x, a, b, r, h) { return a + (b ? 'ب ' : '') + ((r === 'ريال' ? 1 : 2) + half[h]) + ' ريال'; })
      .replace(/(^|[^\p{L}])(بـ?)?(نصف|نص|ربع)\s+ريال(?![\p{L}])/gu, function (x, a, b, h) { return a + (b ? 'ب ' : '') + half[h] + ' ريال'; }).replace(/(^|[^\p{L}])(بـ?)?ريالين(?![\p{L}])/gu, function (x, a, b) { return a + (b ? 'ب ' : '') + '2 ريال'; });
    // figures in brackets describe the item («(100 مل)») unless the brackets hold the price, and so does a size («180×90 سم»)
    var held = []; s = s.replace(/\d+(?:\.\d+)?(?:\s*(?:سم|مم|cm|mm))?(?:\s*[×x*]\s*\d+(?:\.\d+)?){1,2}\s*(?:سم|مم|بوصة|بوصه|سنتي|cm|mm|inch(?:es)?|in)(?![\p{L}])/giu, function (x) { held.push(x); return ' '; });
    if (/(?:^|\s)(?:عدد|العدد|الكمية|الكميه|qty|quantity)\s*[:=]?\s*\d/iu.test(s)) s = s.replace(/(^|\s)(\d+(?:\.\d+)?\s?[×x*]\s?\d+(?:\.\d+)?)(?=\s+(?:عدد|العدد|الكمية|الكميه|qty|quantity)\s*[:=]?\s*\d)/giu, function (x, a, d) { held.push(d); return a; }); // «خيمة 6×12 عدد 1» s = s.replace(/\(([^()]*)\)/g, function (x, c) { if (!/\d/.test(c)) return ' ' + c + ' '; if (/(?:^|\s)(?:بـ?|بسعر|السعر|سعر|لل\p{L}+|each|per)(?=[\s\d]|$)|ريال|SAR|SR/iu.test(c)) return ' ' + c + ' '; held.push(x); return ' '; });
    var F = [], re = /\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g, m; while ((m = re.exec(s))) { var bf = s.slice(0, m.index), af = s.slice(m.index + m[0].length); if (/[A-Za-z]-?$/.test(bf) || /[\p{L}]$/u.test(bf) && !/(?:^|[^\p{L}])(?:بـ?|ب|و)$/u.test(bf) || /^(?:[A-Za-z]*\d|[-\/]\d)/.test(af) || /\d[-\/]$/.test(bf)) continue; F.push({ n: +m[0].replace(/,/g, ''), at: m.index, end: m.index + m[0].length }); }
    if (!F.length || F.length > 7) return null;
    var prev = 0; F.forEach(function (f, k) {
      var b = s.slice(prev, f.at), a = s.slice(f.end, k + 1 < F.length ? F[k + 1].at : s.length), cu = a.match(new RegExp('^\\s*' + S_CUR, 'iu')), r = cu ? a.slice(cu[0].length) : a, w1 = (r.match(/^\s*(\p{L}[\p{L}.]*)/u) || [])[1] || '', w2 = (r.match(/^\s*\p{L}[\p{L}.]*\s+(?:ب|في )?\s?(\p{L}[\p{L}.]*)/u) || [])[1] || ''; prev = f.end;
      var pa = r.match(/^\s*(?:\/|per\s|لكل\s|لل|كل\s|(each|ea)(?![\p{L}])|ال(?=\p{L}))\s*(\p{L}*)/iu); if (pa && k + 1 < F.length && /^\s*ال/.test(pa[0]) && (/(?:بـ?|بسعر|سعره?ا?|[:=@]|at)\s*$/i.test(r.slice(pa[0].length)) || !cu && f.n === Math.floor(f.n) && !S_PRICE.test(b) && !r.slice(pa[0].length).trim())) pa = null; // «5 الدرزن بـ 9»: the word belongs to the 9
      var per = pa ? pa[1] ? 'one' : sayUnit(pa[2]) || (/^\s*لل/.test(pa[0]) ? sayUnit('ل' + pa[2]) : null) : null; // «للفة» is «ل + اللفة»
      if (!per) { var pb = b.match(/(?:^|[\s،,:(])(?:سعر\s+)?(?:ال|لل|per\s+|لكل\s+|each\s+|كل\s+)?(\p{L}+)\s*(?:بسعر|سعرها|سعره|بـ?|[:=]|at|for|@)?\s*$/iu), wd = pb && pb[0].match(/(?:ال|لل|per\s|لكل\s|كل\s|سعر\s|each)/i); if (pb && wd && !sayUnit(w1)) per = /^each$/i.test(pb[1]) ? 'one' : sayUnit(pb[1]); }
      var u = !cu && w1 && !/^(?:لل|لكل|per|each)/i.test(w1) ? sayUnit(w1) : null; if (/^ال/.test(w1) && (per || u === 'one')) u = null;
      // «100 pairs @ 6.25 per pair», «2 نقلة النقلة بـ 450»: a unit with no entry of its own is the same word beside both figures
      f.w = w1; if (!per) { var wx = pa && !pa[1] ? pa[2] : pb && wd ? pb[1] : ''; f.pw = wx && wx.length > 2 && !/^(?:ال|ب)?(?:سعر|اسعار|مبلغ|اجمالي|مجموع|كميه|عدد|ريال|price|rate|total|qty)/.test(DK.norm(wx)) ? DK.norm(wx) : null; }
      var bw = (b.match(/(\p{L}+)\s*$/u) || [])[1] || '', times = /[×*]\s*$|(?:^|\s)x\s*$/i.test(b);
      var tot = labelEnds(b, L_TOTAL.replace('|=|', '|')) && !/سعر/.test(b.slice(-14)) || S_TOT.test(b) || /^\s*(?:للكل|للجميع|للطلب كامل|الاجمالي|الإجمالي|in total|total|for all)/i.test(r);
      if (tot) f.r = 't';
      else if (S_QTY.test(b)) { f.r = 'q'; f.strong = true; f.u = u; }
      else if (times) { var L0 = F[k - 1]; if (L0 && L0.r === 'p') { f.r = 'q'; f.strong = true; f.u = u; } else { f.r = 'p'; f.per = 'one'; f.x = true; } }
      else if (per && !u) { f.r = 'p'; f.per = per; }
      else if (cu) f.r = 'p';
      else if (u && !(SIZE_UNITS[u] || MEASURE[u])) {
        var pk = /^(?:بال|لل|في |بكل |لكل )/.test(w2) || /^\s*\p{L}[\p{L}.]*\s+(?:في\s+)?(?:بال|لل|في ال|لكل |بكل |per |\/)\s?\p{L}/iu.test(r) && sayUnit(w2), bu = bw && sayUnit(bw);
        f.r = pk || bu && bu !== 'one' && CONTAINERS[bu] && bu !== u ? 'k' : 'q'; f.u = u;
      } else if (u || /^\s*(?:مم|سم|بوصة|واط|فولت|شمعة|جرام|gsm|mm|cm|inch|w|v|watt)(?![\p{L}])/iu.test(r)) { f.r = 's'; f.u = u; }
      else if (S_PRICE.test(b)) f.r = 'p';
      else if (!/\p{L}/u.test(s.slice(0, f.at)) && w1 && !/^\s*[).\-]/.test(a)) { f.r = 'q'; f.strong = true; }
      else { var bu2 = bw && sayUnit(bw); f.r = bu2 && bu2 !== 'one' && !(k === 0 && F.length === 2) ? 'k' : 'b'; }
    });
    // «Rice 10 kg bag x 20, 45 SAR per bag»: where another figure is the price, the one after the × is the count
    var tm = F.filter(function (f) { return f.r === 'p' && f.x; }); if (tm.length === 1 && F.some(function (f) { return f.r === 'p' && !f.x; })) { tm[0].r = 'q'; tm[0].strong = true; tm[0].per = null; }
    var of = function (r) { return F.filter(function (f) { return f.r === r; }); }, P = of('p').filter(function (f, i, l) { return !l.slice(0, i).some(function (g) { return g.n === f.n && (g.per = g.per || f.per, true); }); }), T = of('t'), Q = of('q');
    if (P.length !== 1 || T.length > 1 || !(P[0].n > 0)) return P.length > 1 ? null : { p: null, ok: false };
    if (!Q.length) { Q = of('b'); if (Q.length !== 1) Q = []; }
    if (!Q.length && P[0].per && P[0].per !== 'one') Q = of('s').filter(function (f) { return f.u === P[0].per; });
    if (!P[0].per && P[0].pw) F.forEach(function (f) { if (f !== P[0] && f.w && f.r !== 's' && DK.norm(f.w).slice(0, 3) === P[0].pw.slice(0, 3)) { P[0].per = 'one'; if (f.r === 'b' && !Q.length) Q = [f]; } });
    var p = P[0], q = Q.length === 1 ? Q[0] : null, ok = !!q && q.n > 0 && !(p.per && p.per !== 'one' && q.u && q.u !== 'one' && p.per !== q.u); if (ok && T.length && Math.abs(q.n * p.n - T[0].n) > PROOF_TOL) ok = false;
    var first = Math.min.apply(null, F.filter(function (f) { return 'pqt'.indexOf(f.r) >= 0 || f === q; }).map(function (f) { return f.at; }));
    var trim = function (x) { var o; x = ' ' + x + ' '; do { o = x; x = x.replace(new RegExp('(?:[\\s:،,؛;.\\-–—@×*=(]|(?<=[\\s،,:])(?:بـ?|بسعر|سعر\\p{L}*|السعر|عدد|العدد|الكمية|الكميه|كمية|كميه|عندي|متوفر|at|for|qty|quantity|price|x|SAR|SR|ريال))+$', 'iu'), ' '); var e = x.match(/\s(?:ال|لل)(\p{L}+)\s*$/u); if (e && sayUnit(e[1])) x = x.slice(0, e.index) + ' '; x = x.replace(/\s+$/, ''); } while (x !== o && x.trim() !== o.trim()); return x.replace(/^\s*(?:[-•*▪●]\s*|\d{1,2}\s*[).\-]\s+)/, '').replace(/^\s*(?:و?(?:بالنسبة ل?|طيب|تمام|ابشر|أبشر|حياك الله|هلا|أما|اما|وأما|كمان|وكمان|برضو|سعر|نقدر|نوفر|نوفرها|لك|لكم|عندنا|عندي|متوفر|يتوفر|سعرنا|we have|we can do|hello|hi|ok|okay|sure|also|and|the|for)[\s,،]+)+/iu, '').trim(); };
    var name = trim(s.slice(0, first)); if (!/\p{L}{2}/u.test(name) && q) { var r1 = s.slice(q.end, Math.min.apply(null, F.filter(function (f) { return f.at > q.at && 'pt'.indexOf(f.r) >= 0; }).map(function (f) { return f.at; }).concat(s.length))), uw = r1.match(/^\s*(\p{L}[\p{L}.]*)\s+(?:of\s+|من\s+)?(?=\p{L})/u); if (uw && sayUnit(uw[1])) r1 = r1.slice(uw[0].length); name = trim(r1); }
    var un = ''; if (q && q.u && q.u !== 'one') un = ((s.slice(q.end).match(/^\s*(\p{L}[\p{L}.]*)/u) || [])[1] || '').replace(/^(?:لل|ال)(?=\p{L}{3})/u, ''); else if (p.per && p.per !== 'one') un = p.per;
    if (!/\p{L}{2}/u.test(name)) ok = false;
    return { name: (name + (held.length ? ' ' + held.join(' ') : '')).trim(), unit: un, q: q ? q.n : null, p: p.n, t: T.length ? T[0].n : null, per: !!p.per, lone: !q && !T.length && F.every(function (f) { return f === p || f.r === 's' || f.r === 'p'; }), ok: ok, strong: !!(q && q.strong) };
  }
  /** «المماسح بـ 24» with no quantity answers what the buyer asked for: the quantity is theirs, from their list or their own messages, where exactly one
      thing asked for fits the name and is counted in the unit the price is for. */
  var ASK_W = /^.*?(?:ابغى|أبغى|ابغي|أبغي|ابي|أبي|احتاج|أحتاج|نحتاج|محتاج|محتاجين|اريد|أريد|نريد|عايز|بدي|سعر|اسعار|أسعار|i need|we need|need|want|quote for|price for|prices for)\s+(?:لي\s+|لنا\s+)?(?=[\d٠-٩])/iu;
  function askedOf(others) { var out = []; (others || []).forEach(function (t) { parseNeeds(String(t).replace(/^[^:：]*[:：]\s*/, '').replace(ASK_W, '').replace(/[؟?]/g, '')).forEach(function (n) { if (n.n > 0) out.push(n); }); }); return out; }
  function askedFor(y, lists) {
    if (!y || y.p === null || !y.lone || !/\p{L}{2}/u.test(y.name)) return null;
    for (var k = 0; k < lists.length; k++) {
      var r = (lists[k] || []).filter(function (n) { return n.n > 0; }).map(function (n) { return { n: n, v: needScore(n, y) }; }).sort(function (a, b) { return b.v - a.v; }); if (!r.length || r[0].v < 0.5 || r[1] && r[0].v - r[1].v < 0.1) continue;
      var a = r[0].n, u = y.unit ? unitKey(y.unit) : '', c = contents({ name: y.name, unit: '', qty: 1 }).c || {}, box = tokens(y.name).some(function (t) { return CONTAINERS[t.t] && t.t !== 'حبه' && t.t !== 'لفه' && t.t !== 'لوح'; });
      if (a.d && a.d !== 'pc') { if (u && MEASURE[u] && u === unitKey(a.unit)) return a.n; if (c[a.d] > 0) return Math.ceil(a.q / c[a.d] - 1e-9); }
      else if (a.box) { if (u === a.box || !u && box && tokens(y.name).some(function (t) { return t.t === a.box; })) return a.n; }
      else if (!box && (!u || u === 'حبه' || u === unitKey(a.unit || 'حبة'))) return a.n;
      return null;
    }
    return null;
  }
  var CORR = /(^|\s)(?:و)?(تصحيح|التصحيح|تصحيحا|مصحح|المصحح|عفوا|العفو|معليش|اعتذر|نعتذر|اعتذار|غلط|غلطه|غلطت|خطا|بالغلط|بدل|بدال|بدلا|عوض|تعديل|التعديل|عدلت|عدلنا|معدل|المعدل|صار|صارت|اصبح|اصبحت|الصحيح|الصح|نخليها|خليها|خلها|نخليه|خليه|اخر سعر|السعر النهائي|last price|final price|best price|يصير|تصير|نسويها|اسويها|correction|corrected|sorry|instead|revised|updated|mistake|typo|should be)(?=\s|$|[:،,])/;
  var WAS = /(?:بدلا من|بدل|بدال|عوض(?:ا)?(?: عن)?|وليس|ليس|مو|مب|موب|مش|لا|من|instead of|not|was|from)\s*(?:بـ?\s*|ب)?(?:sar|sr)?\s*(\d+(?:\.\d+)?)/;
  /** A later message that gives an earlier item another price or quantity. Counted by itself when it names one item only and the figure it replaces, if it
      gives one, is that item's; otherwise the buyer is asked. */
  function corrections(out, chat, said) {
    var asks = [], has = function (l) { return l.kind === 'cand' && (l.proof && l.read || l.two); }, val = function (l) { return l.proof ? { q: l.read.qty, p: l.read.price } : { q: l.two.q, p: l.two.p }; };
    out.forEach(function (l, k) {
      if (!k || l.kind === 'blank' || l.kind === 'header' || l.kind === 'corr' || cellsOf(l.raw) || !/\d/.test(l.raw)) return;
      var w = DK.norm(DK.latinDigits(l.raw).replace(/(\d),(?=\d{3})/g, '$1')), c = CORR.test(w), y = say(l.raw), full = has(l), wm = c && w.match(WAS), was = wm ? +wm[1] : null; if (full && l.two && l.two.q === was) { delete l.two; full = false; } if (!c && !(chat && y && y.p !== null && !TOTAL_SAID.test(w) && !SHIP_W.test(w) && !DISC_W.test(w))) return;
      var before = out.slice(0, k).filter(has); if (!before.length) return;
      if (l.kind === 'meta' && !c) return;
      var name = full ? (l.proof ? l.name : l.two.name) : String(l.raw).replace(/[\d٠-٩][\d٠-٩.,٫]*/g, ' '), sure = {};
      var ws = features(name).words.filter(function (x) { return x.length > 1 && !CORR.test(' ' + DK.norm(x) + ' ') && !/^(سعر|سعره|سعرها|حبه|وحده|كميه|عدد|ريال|مو|ليس|وليس|من|الي|يصير|اخير|جديد|price|qty|new|now|to|is|it)$/.test(x); });
      var hit = before.map(function (b) { var B = features(b.proof ? b.name : b.two.name).words, n = ws.filter(function (x) { return B.some(function (z) { return z === x || DK.similar(z, x) > 0.84; }); }).length; return { b: b, v: ws.length ? n / ws.length : 0, n: n }; }).filter(function (h) { return h.n > 0; }).sort(function (a, b) { return b.n - a.n || b.v - a.v; });
      var t = null, one = false; if (hit.length) { t = hit[0].b; one = hit.length < 2 || hit[0].n > hit[1].n; } else if (!ws.length && was !== null) { var by = before.filter(function (b) { var v = val(b); return Math.abs(v.p - was) < 0.005 || v.q === was; }); if (by.length === 1) { t = by[0]; one = true; } }
      if (!t) return; var v = val(t);
      if (full && !c) { if (!clearMatch(name, t.proof ? t.name : t.two.name) || val(l).q !== v.q || Math.abs(val(l).p - v.p) < 1e-9) return; }
      var figs = figures(l.raw).filter(function (f) { return !f.inBrackets; }).map(function (f) { return f.n; }), now = null, what = 'p';
      if (full) { now = val(l).p; if (val(l).q !== v.q && now === v.p) { what = 'q'; now = val(l).q; } else if (val(l).q !== v.q) what = 'both'; }
      else {
        var rest = figs.filter(function (n) { return n !== was; }); if (y && y.p !== null && y.p !== was) rest = [y.p]; else if (rest.length > 1) rest = rest.filter(function (n) { return n !== v.q && features(t.proof ? t.name : t.two.name).nums.every(function (z) { return z.n !== n; }); });
        if (rest.length !== 1) return; now = rest[0];
        if (was !== null && was === v.q && was !== v.p && !(y && y.p !== null)) what = 'q'; else if (was !== null && Math.abs(was - v.q * v.p) < 0.011 && v.q !== 1) now = now / v.q;
        else if (/(كميه|الكميه|عدد|العدد|qty|quantity)/.test(w) && !/(سعر|price)/.test(w)) what = 'q';
      }
      if (!(now > 0) || what === 'p' && now === v.p) return;
      var fits = was === null || Math.abs(was - (what === 'q' ? v.q : v.p)) < 0.005 || what === 'p' && Math.abs(was - v.q * v.p) < 0.011, ok = c && one && fits && what !== 'both', ans = said && said[l.i];
      l.kind = 'corr'; l.corr = { to: t.i, name: t.proof ? t.name : t.two.name, what: what, from: what === 'q' ? v.q : v.p, now: now, sure: ok || ans === true, off: ans === false }; delete l.two; l.proof = null; var full2 = what === 'both' ? { q: val0(l), p: now } : null;
      if (ans === undefined && !ok) { asks.push(l.i); return; } if (ans === false) return;
      var nq = what === 'q' ? now : full2 && full2.q ? full2.q : v.q, np = what === 'q' ? v.p : now; if (t.proof) { t.shift = (t.shift || 0) + t.read.total - nq * np; t.shiftAt = l.i; t.read = Object.assign({}, t.read, { qty: nq, price: np, total: nq * np }); t.fixed = l.i; } else { t.shift = (t.shift || 0) + t.two.q * t.two.p - nq * np; t.shiftAt = l.i; t.two = Object.assign({}, t.two, { q: nq, p: np }); }
    });
    function val0(l) { var y = say(l.raw); return y && y.q || l.read && l.read.qty || null; }
    return asks;
  }
  var ALL_EACH = /(?:(?:ال)?اسعار|(?:ال)?سعر|prices?|rates?)[^\d]*(?:للحبه|للوحده|للقطعه|للواحد|لكل حبه|لكل وحده|لكل قطعه|بالحبه|افرادي|per unit|per piece|each|unit prices)/;
  /* ---- what a line says beside its price (31 Dec 2026, quality's set with a rental, a chat in words and the buyer's own limits): a price for a day, the
     least quantity sold, the date an article expires. Each is taken off the line before its figures are read, and kept beside it. ---- */
  var PU = { day: 'يوم|يوما|ايام|أيام|days?|دن|یوم', week: 'اسبوع|أسبوع|اسابيع|أسابيع|weeks?|wks?|ہفتہ|ہفتے', month: 'شهر|شهور|اشهر|أشهر|شهرا|months?|مہینہ|مہینے|ماہ', hour: 'ساعة|ساعه|ساعات|hours?|hrs?|گھنٹہ|گھنٹے' };
  var PU_ADV = { day: 'يوميا|يومي|daily|روزانہ|یومیہ', week: 'اسبوعيا|أسبوعيا|اسبوعي|أسبوعي|weekly', month: 'شهريا|شهري|monthly|ماہانہ', hour: 'hourly|بالساعة' }, PU_ALL = [PU.day, PU.week, PU.month, PU.hour].join('|');
  function puOf(w) { w = String(w || '').toLowerCase(); return Object.keys(PU).filter(function (k) { return new RegExp('^(?:' + PU[k] + '|' + PU_ADV[k] + ')$', 'i').test(w); })[0] || null; }
  var P_CUR = '(?:ر\\.?\\s?س\\.?|ريالات|ريال|ریال|SAR|SR)', P_ADV = Object.keys(PU_ADV).map(function (k) { return PU_ADV[k]; }).join('|');
  // «6 ريال باليوم», «300 لليوم الواحد», «700 SAR per day», «40/day», «450 يومياً»
  var R_PER = new RegExp('(\\d[\\d.,]*\\d|\\d)(\\s*' + P_CUR + '?(?:\\s*(?:each|ea\\.?|(?:لل|ال|لكل\\s)(?!(?:' + PU_ALL + ')(?!\\p{L}))\\p{L}+))?\\s*)[(]?\\s*(?:(?:(?:في|عن)\\s+|بـ?)?(?:لل|ال)|لكل\\s+|عن\\s+كل\\s+|كل\\s+|\\/\\s*(?:ال)?|per\\s+|an?\\s+|each\\s+|every\\s+|فی\\s+)(' + PU_ALL + ')(?:\\s+(?:ال)?واحد[ةه]?)?(?![\\p{L}])\\s*[)]?', 'iu');
  var R_PER_ADV = new RegExp('(\\d[\\d.,]*\\d|\\d)(\\s*' + P_CUR + '?\\s*)[(]?\\s*(' + P_ADV + ')(?![\\p{L}])\\s*[)]?', 'iu');
  // «اليوم بـ 900», «الإيجار اليومي 900», «daily rate 40»
  var R_PER_PRE = new RegExp('(?:(?:سعر|[إا]يجار|[أا]جر[ةه]|ت[أا]جير)\\s+)?(?:ال)(' + PU_ALL + ')(?:\\s+(?:ال)?واحد[ةه]?)?\\s*(?:بـ?|بسعر|:|=)\\s*(?=' + P_CUR + '?\\s*\\d)|(?:ال)?(?:سعر|[إا]يجار|[أا]جر[ةه]|ت[أا]جير)\\s+(?:ال)(' + P_ADV + ')\\s*(?:بـ?|:|=)?\\s*(?=' + P_CUR + '?\\s*\\d)|(' + P_ADV + ')\\s+(?:rate|rental|hire|price|rent)\\s*[:=]?\\s*(?=' + P_CUR + '?\\s*\\d)', 'iu');
  var R_DUR = new RegExp('([×x*]|(?:لمد[ةه]|مد[ةه]|لـ|for|over|على مدى)\\s)?\\s*(?<![\\d.,\\/\\-])(\\d{1,3})\\s*(' + PU_ALL + ')(?:\\s+(?:[إا]يجار|rental|hire))?(?![\\p{L}])', 'iu');
  var R_NOPER = /(^|\s)(?:و)?(?:ال)?(?:توصيل|تسليم|توريد|ضمان|كفاله|دفع|سداد|اجل|صلاحيه العرض|عرض ساري|ساري|delivery|lead time|warranty|payment|valid|validity|credit|ڈیلیوری|وارنٹی)(?=\s|$|[:،,.])/;
  var R_LUMP = /(مناسب|حفل|فعالي|كامل المده|طوال|لكامل|مره واحده|once|one ?time|flat|whole event|per event|for the event|توصيل|تركيب|نقل|delivery|setup|install)/;
  function plainN(t) { t = String(t); return /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(t) || /^\d+(?:\.\d{1,2})?$/.test(t) ? +t.replace(/,/g, '') : null; }
  function periodOf(raw, f, cells) {
    var t = raw.replace(/[\u064b-\u0652]/g, '').replace(/(^|[^\p{L}])(يومين|[أا]سبوعين|شهرين|ساعتين)(?![\p{L}])/gu, function (x, a, w) { return a + '2 ' + (/^يوم/.test(w) ? 'يوم' : /سبوع/.test(w) ? 'اسبوع' : /^شهر/.test(w) ? 'شهر' : 'ساعة'); }), n = DK.norm(t); t = t.replace(/((?:لمدة|لمده|مدة|for a|for one)\s+)(يوم|أسبوع|اسبوع|شهر|ساعة|day|week|month)(?:\s+(?:واحدة?|كامل))?(?![\p{L}])/iu, function (x, a, w) { return a.replace(/ (?:a|one)\s*$/i, ' ') + '1 ' + w; });
    if (!/\d/.test(t) || R_NOPER.test(n) || SHIP_W.test(n) && X_LEAD.test(n)) return raw;
    var m = t.match(R_PER) || t.match(R_PER_ADV), at = -1, num = null; if (m) { f.per = puOf(m[3]); at = m.index; num = m[1]; t = t.slice(0, at) + m[1] + m[2].replace(/\s+$/, '') + ' ' + t.slice(at + m[0].length); }
    else if ((m = t.match(R_PER_PRE))) { f.per = puOf(m[1] || m[2] || m[3]); at = m.index; t = t.slice(0, at) + ' بسعر ' + t.slice(at + m[0].length); var m1 = t.slice(at).match(/\d[\d.,]*\d|\d/); num = m1[0]; at += m1.index; }
    var d = t.match(R_DUR); if (!d || !f.per && !d[1]) return f.per ? t.trim() : raw;
    var u = puOf(d[3]), times = d[1] && /[×x*]/i.test(d[1]), rest = t.slice(0, d.index) + ' ' + t.slice(d.index + d[0].length);
    if (!f.per && !times) { if (/^\s*\d/.test(t.slice(0, d.index + 1)) || figures(rest).length < 1) return raw; f.lump = { u: u, d: +d[2] }; return cells ? raw : rest.replace(/\s+/g, ' ').trim(); } // «خيمة لمدة 3 أيام 2,400»: a price for the whole time
    if (f.per === 'day' && u === 'week') { u = 'day'; d[2] = String(7 * +d[2]); }
    if (f.per && u !== f.per) { f.lump = { u: u, d: +d[2] }; return rest.trim(); }
    if (cells) return raw; if (num === null) { var bf = t.slice(0, d.index).match(/(\d[\d.,]*\d|\d)\s*(?:ر\.?\s?س\.?|ريال|SAR|SR)?\s*$/i); if (!bf || figures(t.slice(0, d.index)).length < 2) return raw; num = bf[1]; at = bf.index; f.per = u; }
    var v = plainN(num); if (v === null) return rest.trim(); f.d = +d[2]; if (at > d.index) at -= d[0].length - 1;
    var nv = String(Math.round(v * f.d * 1e4) / 1e4), others = figures(rest.slice(0, at)).filter(function (x) { return !x.inBrackets; }).length + figures(rest.slice(at + num.length)).filter(function (x) { return !x.inBrackets && Math.abs(x.n - v * f.d) > 0.02; }).length;
    return (rest.slice(0, at) + (others ? nv : ' عدد 1 بسعر ' + nv) + rest.slice(at + num.length)).replace(/[ ]{2,}/g, ' ').trim();
  }
  // a table with a column for the days: 100 | 6 | 3 | 1,800. The price is the one for all the days, and the days are kept beside it
  function periodTable(L, F) {
    var hd = -1, del = null, H = null; L.some(function (l, i) { return ['\t', '|', ',', ';'].some(function (x) { if (l.indexOf(x) < 0) return false; csvCells.d = x; var c = x === ',' || x === ';' ? csvCells(l) : l.split(x); if (c.length < 3) return false; var n = c.map(function (y) { return DK.norm(y).trim(); }); if (c.some(function (y) { return /\d/.test(y); }) || !n.some(function (y) { return H_QTY.test(y); })) return false; hd = i; del = x; H = c.map(function (y) { return y.trim(); }); return true; }); });
    if (hd < 0) return; var per = null, k = -1, p = -1, q = -1, t = -1; H.forEach(function (c, i) {
      var n = DK.norm(c.replace(/[\u064b-\u0652]/g, '')), a = c.match(new RegExp('(?:^|[\\s\\/(])(?:ال|لل|بال|per )?(' + PU_ALL + '|' + P_ADV + ')(?![\\p{L}])', 'iu')); if (H_QTY.test(n)) q = i; if (H_TOTAL.test(n)) t = i;
      if (a && /(سعر|ايجار|اجر|تاجير|price|rate|rental|hire|cost)/.test(n)) { per = puOf(a[1]); p = i; H[i] = 'السعر'; } else if (H_PRICE.test(n)) p = i; else if (a && /^(?:(?:عدد|مده)\s*)?(?:ال)?(?:ايام|يوم|اسابيع|اشهر|ساعات|days?|weeks?|months?|hours?)$|^(?:no\.? of |number of )?(?:days|weeks|months|hours)|duration|(?:ال)?مده/.test(n)) k = i; });
    if (p < 0 || per === null && k < 0) return; if (k >= 0 && per === null) per = 'day'; if (k >= 0) { var ku = H[k].match(new RegExp('(' + PU_ALL + ')(?![\\p{L}])', 'iu')); if (ku && puOf(ku[1]) !== per) return; }
    var cut = function (c) { return (k >= 0 ? c.filter(function (y, i) { return i !== k; }) : c).join('\t'); };
    for (var i = hd + 1; i < L.length; i++) { csvCells.d = del; var c = del === ',' || del === ';' ? csvCells(L[i]) : L[i].split(del); c = c.map(function (y) { return y.trim(); }); if (c.length !== H.length) continue; var pv = plainN(c[p]), qv = plainN(c[q]), dv = k >= 0 ? parseFloat(c[k]) : null; if (!(pv > 0) || SHIP_W.test(DK.norm(c.join(' '))) || TOTAL_RE.test(DK.norm(c[0] || ''))) { L[i] = cut(c); continue; }
      var tv = t >= 0 ? plainN(c[t]) : null; F[i].per = per; if (dv > 0) { F[i].d = dv; c[p] = String(Math.round(pv * dv * 1e4) / 1e4); if (tv !== null && qv > 0 && Math.abs(tv - pv * qv) < 0.02 && dv !== 1) c[t] = String(Math.round(tv * dv * 100) / 100); } L[i] = cut(c); }
    L[hd] = cut(H);
  }
  var M_NAME = ['يناير|كانون الثاني|jan|january|جنوری', 'فبراير|شباط|feb|february|فروری', 'مارس|اذار|mar|march|مارچ', 'ابريل|نيسان|apr|april|اپریل', 'مايو|ايار|may|مئی', 'يونيو|حزيران|jun|june|جون', 'يوليو|تموز|jul|july|جولائی', 'اغسطس|اب|aug|august|اگست', 'سبتمبر|ايلول|sep|sept|september|ستمبر', 'اكتوبر|تشرين الاول|oct|october|اکتوبر', 'نوفمبر|تشرين الثاني|nov|november|نومبر', 'ديسمبر|كانون الاول|dec|december|دسمبر'].map(function (x) { return new RegExp('(?:^|[^\\p{L}])(?:' + UR(x) + ')[\\s\\/.,\\-]*(\\d{4})', 'iu'); });
  /** A date written any usual way, as «yyyy-mm-dd»: the end of the month where only the month is given (or its start, for a limit the buyer sets). */
  function dateIn(t, start) {
    t = DK.latinDigits(String(t || '')); var m, y, mo, d = null;
    if ((m = t.match(/(?:^|\D)(20\d\d)[\/.\-](\d{1,2})(?:[\/.\-](\d{1,2}))?(?!\d)/))) { y = +m[1]; mo = +m[2]; d = m[3] ? +m[3] : null; }
    else if ((m = t.match(/(?:^|\D)(\d{1,2})[\/.\-](\d{1,2})[\/.\-](20\d\d)(?!\d)/))) { y = +m[3]; mo = +m[2]; d = +m[1]; if (mo > 12 && d <= 12) { mo = +m[1]; d = +m[2]; } }
    else if ((m = t.match(/(?:^|\D)(\d{1,2})\s*[\/.\-]\s*(20\d\d)(?!\d)/))) { y = +m[2]; mo = +m[1]; }
    else { var n = DK.norm(t); M_NAME.some(function (r, i) { var x = n.match(r); if (x) { y = +x[1]; mo = i + 1; var b = n.slice(0, x.index + 1).match(/(\d{1,2})\s*(?:من\s*)?$/); if (b && +b[1] <= 31) d = +b[1]; } return !!x; }); if (!y && (m = n.match(/(?:شهر|month)\s*(\d{1,2})\s*(?:سنه|عام|of|\/)?\s*(20\d\d)/))) { y = +m[2]; mo = +m[1]; } if (!y && (m = n.match(/(?:^|\D)(20[2-4]\d)(?!\d)/))) { y = +m[1]; mo = start && !/(نهايه|اخر|end)/.test(n) ? 1 : 12; } }
    if (!y || !(mo >= 1 && mo <= 12) || d !== null && !(d >= 1 && d <= 31)) return null; if (d === null) d = start ? 1 : new Date(Date.UTC(y, mo, 0)).getUTCDate();
    return y + '-' + (mo < 10 ? '0' : '') + mo + '-' + (d < 10 ? '0' : '') + d;
  }
  var X_WORD = /(?:تاريخ\s+)?(?:ال)?(?:صلاحي(?:[ةه]|ته|تها|تهم)|[إا]نتها(?:ء|ئه|ئها|ؤه|ؤها)|تنتهي|ينتهي|صالحة?|صالح)|\bexp(?:iry|ires?|iration|\.)?\b|best before|\bbb[ed]?\b|use by|shelf life|میعاد|ایکسپائری/iu, X_OFFER = /(عرض|اسعار|السعر|quot|offer|price|validity of)/;
  function lifeIn(t, start, today) {
    var w = t.search(X_WORD); if (w < 0) return null; var s = t.slice(w), dt = dateIn(s, start); if (dt) return dt; var pre = dateIn(t.slice(Math.max(0, w - 24), w), start); if (pre) return pre;
    var n = DK.norm(DK.latinDigits(s)), m = n.match(/(\d{1,3})\s*(شهر|اشهر|شهرا|months?|سنه|سنوات|سنين|years?|يوم|يوما|ايام|days?)/), k = 0, u = ''; if (m) { k = +m[1]; u = m[2]; } else if ((m = n.match(/(سنتين|سنه|شهرين)/))) { k = m[1] === 'سنه' ? 1 : 2; u = m[1] === 'شهرين' ? 'شهر' : 'سنه'; } else return null;
    var d = new Date((today || new Date()).getTime()); if (/^(?:سن|year)/.test(u)) d.setUTCFullYear(d.getUTCFullYear() + k); else if (/^(?:يوم|ايام|day)/.test(u)) d.setUTCDate(d.getUTCDate() + k); else d.setUTCMonth(d.getUTCMonth() + k); return d.toISOString().slice(0, 10);
  }
  var R_EXP = new RegExp('[(\\-–—،,|]*\\s*(?:و)?(?:' + X_WORD.source + ')[^،,;؛|)=]*?(?:\\d{1,4}[\\/.\\-]\\d{1,4}(?:[\\/.\\-]\\d{1,4})?|(?:\\d{1,2}\\s+)?\\p{L}+\\s+20\\d\\d|20\\d\\d|\\d{1,3}\\s*(?:شهرا?ً?|[أا]شهر|سنوات|سنة|سنه|months?|years?|يوما?ً?|[أا]يام|days?)|سنتين|سنة|شهرين)\\s*[)]?', 'iu');
  var R_MOQ = /[(\-–—،,]*\s*(?:و)?(?:(?:ال)?(?:حد\s+)?(?:ال)?(?:أقل|اقل|أدنى|ادنى|ادني)\s*(?:حد\s*)?(?:ل|لل|ال)?(?:كمي[ةه]|طلبي[ةه]|طلب|عدد)?(?:\s*(?:لكل|لل|من كل)\s*(?:صنف|بند|نوع))?|\bmoq\b|min(?:imum|\.)?\s*(?:order(?:\s*(?:qty|quantity))?|qty|quantity))\s*(?:هو|هي|is|of|:|=|-)?\s*(\d[\d,]*)\s*(\p{L}[\p{L}.]*)?\s*[)]?/iu;
  /** Every line of a quote with its side words taken off: { text, F: [{ per, d, lump, moq, exp }] }. */
  function sideFacts(text, today) {
    var L = DK.latinDigits(vatShort(text || '')).replace(/٫/g, '.').split(/\r?\n/), S = L.slice(), F = L.map(function () { return {}; }), all = null, whole = null, last = -1, allExp = null, allMoq = null, minSum = null;
    L.forEach(function (l, i) {
      l = priceWords(l); var cells = /[\t|]/.test(l), n = DK.norm(l), ex = l.match(R_EXP);
      if (ex && !X_OFFER.test(n)) { var dt = lifeIn(ex[0], false, today); if (dt) { var rest = (l.slice(0, ex.index) + ' ' + l.slice(ex.index + ex[0].length)).trim(); if (/\d/.test(rest) && /\p{L}/u.test(rest)) { F[i].exp = dt; l = rest; } else { if (/(جميع|كل|كافه|all)/.test(n) || last < 0) allExp = dt; else F[last].exp = F[last].exp || dt; l = ''; F[i].gone = true; } } }
      var mq = l.match(R_MOQ); if (mq && !SHIP_W.test(DK.norm(l)) && !DISC_W.test(DK.norm(l)) && !X_FREE.test(DK.norm(l))) {
        var money0 = /^(?:ريال|ريالات|ر|sar|sr)/i.test(mq[2] || '') || /(قيم|value|amount)/i.test(mq[0]), qv = +mq[1].replace(/,/g, ''), r2 = (l.slice(0, mq.index) + ' ' + l.slice(mq.index + mq[0].length)).trim(), own = /\d/.test(r2) && /\p{L}/u.test(r2);
        if (money0) { if (!own) { minSum = qv; l = ''; F[i].gone = true; } } else if (own) { F[i].moq = qv; F[i].moqU = mq[2] || ''; l = r2; } else { allMoq = { q: qv, u: mq[2] || '' }; l = ''; F[i].gone = true; } }
      if (!cells && !/\d/.test(l) && new RegExp('(?:اسعار|السعر|ايجار|تاجير|rates?|prices?)[^\\d]*(?:يومي|باليوم|لليوم|في اليوم|لكل يوم|per day|daily|a day)', 'i').test(DK.norm(l))) { all = 'day'; }
      if (!cells) { var q0 = l.match(R_DUR); if (q0 && figures(l).length === 1 && /(مده|فتره|لمده|duration|rental period|event)/.test(DK.norm(l)) && !R_NOPER.test(DK.norm(l))) whole = { u: puOf(q0[3]), d: +q0[2] }; }
      if (l) l = periodOf(l, F[i], cells); L[i] = l; if (/\d/.test(l) && /\p{L}/u.test(l)) last = i;
    });
    periodTable(L, F);
    F.forEach(function (f, i) { if (all && !f.per && !f.lump && /\d/.test(L[i]) && !R_LUMP.test(DK.norm(L[i]))) f.per = all; if (whole && !f.d && !f.lump) f.lump = whole; if (allExp && !f.exp) f.exp = allExp; if (allMoq && !f.moq) { f.moq = allMoq.q; f.moqU = allMoq.u; f.moqAll = true; } if (L[i] !== S[i]) f.src = S[i]; });
    return { text: L.join('\n'), F: F, minSum: minSum };
  }
  /** The time the prices are for: which spans the buyer has to give (prices per day beside prices for the event), and by how much a line is multiplied. */
  function periodsAsked(quotes, known) {
    var by = {}, others = false; quotes.forEach(function (pv) { ((pv && pv.lines) || []).forEach(function (l) { if (!l.proof && l.kind !== 'cand') return; if (l.per) { (by[l.per] = by[l.per] || []).push(l.d || 0); } else others = true; }); });
    return Object.keys(by).filter(function (u) { if (known && known[u] > 0) return false; var v = by[u]; if (v[0] > 0 && v.every(function (x) { return x === v[0]; })) return false; return !(u === 'month' && !others && Object.keys(by).length === 1 && v.every(function (x) { return !x; })); });
  }
  function sayDate(v) { var m = String(v).match(/^(\d{4})-(\d\d)-(\d\d)$/); return m ? +m[3] + '/' + +m[2] + '/' + m[1] : v; } // 31/3/2027: a date with dashes is turned round between Arabic words
  function periodHint(quotes, u) { var h = null; quotes.forEach(function (pv) { ((pv && pv.lines) || []).forEach(function (l) { if (h) return; if (l.per === u && l.d) h = l.d; else if (l.lump && l.lump.u === u) h = l.lump.d; }); }); return h; }
  function periodBy(l, known) { return !l.per ? 1 : known && known[l.per] > 0 ? known[l.per] / (l.d || 1) : 1; }
  /** The limits the buyer writes in the list: «الصلاحية لا تقل عن 6/2027» beside an item or on a line of its own. */
  function limitsIn(t, today) { t = DK.latinDigits(String(t || '')); if (!X_WORD.test(t) || X_OFFER.test(DK.norm(t))) return null; return lifeIn(t, true, today); }
  function proveQuote(input, opts) {
    var uc = unchat(input), side = sideFacts(uc.text, (opts || {}).today), r = proveQuote0(side.text, Object.assign({}, opts || {}, { chat: uc.chat, asked: [(opts || {}).needs, askedOf(uc.others)] })); r.chat = uc.chat ? { name: uc.name, others: uc.others } : null;
    r.lines.forEach(function (l, k) { var f = side.F[l.i] || {}; ['per', 'd', 'lump', 'exp', 'src'].forEach(function (x) { if (f[x]) l[x] = f[x]; }); if (f.moq && (l.proof || l.kind === 'cand') && !(f.moqAll && f.moqU && l.read && l.read.unit && sayUnit(f.moqU) && sayUnit(l.read.unit) && sayUnit(f.moqU) !== sayUnit(l.read.unit))) l.moq = f.moq; });
    r.minSum = side.minSum; return r;
  }
  function proveQuote0(input, opts) {
    var raws = upright(csvRows(DK.latinDigits(vatShort(input || '')).split(/\r?\n/)));
    if (opts.style) return proveCore(raws, opts, opts.style, 'buyer');
    var pre = proveCore(raws, opts, 'dot', null), money = pre.cellRaws.money, qty = pre.cellRaws.qty;
    var mc = DK.readColumn(money);
    if (!mc.conflict && mc.votes.dot && !mc.votes.comma) return proveCore(raws, opts, 'dot', 'money');
    if (!mc.conflict && mc.votes.comma && !mc.votes.dot) return proveCore(raws, opts, 'comma', 'money');
    // a line's own arithmetic settles it too: «12 × 460 = 5,520» holds only when the comma groups thousands. A line that holds both ways
    // (3 × 1.200 = 3.600) says nothing, and lines that disagree leave the question to the buyer.
    if (!mc.conflict) {
      var tri = {}, vote = { dot: 0, comma: 0 };
      [pre, proveCore(raws, opts, 'comma', null)].forEach(function (r) { r.lines.forEach(function (l) { if (l.tri) tri[l.i] = l.tri; }); });
      Object.keys(tri).forEach(function (k) {
        if (!/^\d+$/.test(DK.latinDigits(String(tri[k][0])).trim())) return; // a quantity may be written «2.5» in a quote that prices «1.200»: only a whole one tells
        var ok = ['dot', 'comma'].filter(function (st) { var v = tri[k].map(function (t) { var r = DK.readTyped(t, { style: st }); return r.value; }); return v[0] > 0 && v[1] > 0 && v[2] > 0 && Math.abs(v[0] * v[1] - v[2]) <= PROOF_TOL; });
        if (ok.length === 1) vote[ok[0]]++;
      });
      if (vote.dot && !vote.comma) return proveCore(raws, opts, 'dot', 'proof');
      if (vote.comma && !vote.dot) return proveCore(raws, opts, 'comma', 'proof');
      // «16,200» as a line total: no price list prints three decimals after a comma, so the comma groups thousands. The dot stays a question
      // («1.200» may be 1,200 or 1.2 with three decimals)
      if (!vote.dot && !vote.comma) {
        var norm3 = function (t) { return DK.latinDigits(String(t)).replace(/٬/g, ',').replace(/٫/g, '.').trim(); }, tots = Object.keys(tri).map(function (k) { return norm3(tri[k][2]); }), all = money.map(norm3);
        if (tots.some(function (t) { return /^\d{1,3}(,\d{3})+$/.test(t); }) && !all.some(function (t) { return /,\d{1,2}$/.test(t) || /\.\d{3}(\.|$)/.test(t); })) return proveCore(raws, opts, 'dot', 'grouping');
      }
    }
    // rows of plain whole numbers under «2,176»: they add to it in one reading only, so the quote has answered the question itself
    var fit = pre.lines.concat().some(function (l) { return l.proof; }) ? ['dot', 'comma'].map(function (st) { return st === 'dot' ? pre : proveCore(raws, opts, 'comma', null); }).filter(function (r) { return r.settled; }) : [];
    if (!mc.conflict && fit.length === 1) return proveCore(raws, opts, fit[0] === pre ? 'dot' : 'comma', 'proof');
    var amb = money.concat(qty).map(function (t) { return DK.readTyped(t); }).filter(function (r) { return r.ambiguous; })[0];
    var res = proveCore(raws, opts, null, null);
    if (amb) res.needStyle = { raw: amb.raw, dot: amb.dot, comma: amb.comma, conflict: !!mc.conflict };
    if (res.needStyle) { res.settled = false; res.asks = res.lines.filter(function (l) { return l.kind === 'cand' && !l.settled && (res.priceless || []).indexOf(l.i) < 0; }).map(function (l) { return l.i; }); res.left = []; }
    return res;
  }
  /** «دريل شحن 18 فولت», «بطاقات خصم», «Net bag»: goods whose name holds a word of charges. The row has to prove itself (quantity × price = total), and its
   *  name may not start as a charge or a sum does; a discount or a net total never comes in twos. */
  var CHARGE_1 = /^(?:رسوم|رسم|اجور|اجره|تكلفه|تكاليف|مصاريف|مصروفات|قيمه|مبلغ|سعر|بدل|خدمه|خدمات|شامل|غير|مع|بدون|fees?|charges?|costs?|less|plus|add|incl|including|excl|after|before|بعد|قبل|فیس|چارجز)(?=\s|$)/;
  function goodsRow(w, n) {
    if (n.length < 3 || !(n[0] > 0 && n[1] > 0) || Math.abs(n[0] * n[1] - n[2]) > Math.max(0.011, 0.0051 * n[0])) return false;
    if (/(^|\s)(الاجمالي|اجمالي|المجموع|مجموع|الصافي|صافي|total|subtotal|grand|ضريبه|الضريبه|vat|tax|کل|ٹوٹل|ٹیکس)(?=\s|$)/.test(w) || CHARGE_1.test(w) || !/\s/.test(w)) return false;
    var lead = w.split(' ')[0]; return NOT_ITEM.test(lead) ? /^(net|discount|خصم|sub)$/.test(lead) && n[0] >= 2 && n[1] !== 1 : true;
  }
  /** Lines of two figures («ثلاجة - 1 - 4,800») print no total of their own, but the quote does. Each may be a unit price or already the line's total: where
   *  exactly one way of reading them all adds to a total the quote prints, that is what they say. «للحبة», "each" and the like say it on the line. */
  var OPT = /(^|[\s(])(اختياري|اختياريه|optional|اختیاری)(?=[\s)]|$)/;
  var PERW = /^(?:لل|لكل\s*|\/\s*|per\s*|each$)/i;
  var TWO = null, EACH = /(للحبه|للقطعه|للوحده|للمتر|للكرتون|الحبه|للواحد|لكل|each|per |\/ ?(?:pc|pcs|unit|each|m))/;
  function sumProof(out, amounts, cellRaws, ev) {
    if (!TWO) TWO = new RegExp('^(.*\\p{L}.*?)(?:[\\s\\-–—:،]+|[,.]\\s+)(\\d[\\d,]*)(?![.,]?\\d)\\s*(?:(?!(?:x|at|per|each|price|unit|sar|sr|ب|بسعر|سعر|السعر|ريال)(?![\\p{L}]))(\\p{L}[\\p{L}.]*))?\\s*(?:[×x*@\\-–—:،,]|بسعر|السعر|سعر|بـ|ب|at|price|\\s)*\\s*' + CUR_T + '\\s*(\\d[\\d.,]*)(?![.,]?\\d)\\s*' + CUR_T + '\\s*((?:لل|لكل |\\/ ?|per |each)\\p{L}*)?\\s*$', 'iu');
    var L = out.filter(function (l) { return l.kind === 'cand' && !l.proof; }); if (!L.length || L.length > 40) return; var done = out.filter(function (l) { return l.proof; }).reduce(function (s, l) { return s + l.read.total; }, 0);
    var two = L.map(function (l) { if (cellsOf(l.raw)) return null; if (l.two) return l.two.q === Math.floor(l.two.q) ? { l: l, name: l.two.name, q: l.two.q, unit: l.two.unit, p: l.two.p, raw: [String(l.two.q), String(l.two.p)], each: false } : null; var m = DK.latinDigits(l.raw).match(TWO), q, p; if (!m || /^(?:x|at|per|each|price|sar|sr|ب|بسعر|سعر|السعر|مم|سم|mm|cm|kg|كجم|كيلو|لتر|inch|بوصه|بوصة|v|w|واط|فولت|شعلات|شعله)$/i.test(m[3] || '')) return null; q = strictNum(m[2]); p = strictNum(m[4]); if (!(q > 0) || !(p > 0) || q !== Math.floor(q)) return null; return { l: l, name: m[1], q: q, unit: m[3] || '', p: p, raw: [m[2], m[4]], each: EACH.test(DK.norm(l.raw)) || !!m[5] }; });
    if (two.some(function (x) { return !x; })) return; var free = two.filter(function (x) { return !x.each && x.q !== 1; }); if (free.length > 12) return;
    var T = []; amounts.forEach(function (a) { if (/ضريبه|vat|tax|ٹیکس/.test(a.words) && !/اجمالي|مجموع|total|شامل|بعد|قبل|بدون|incl|excl|before|کل/.test(a.words) || DISC_W.test(a.words) || SHIP_W.test(a.words)) return; var adj = 0; amounts.forEach(function (x) { if (x.i >= a.i) return; if (SHIP_W.test(x.words)) adj += x.n; else if (DISC_W.test(x.words) && !X_NET.test(x.words)) adj -= Math.abs(x.n); }); var sh = 0; out.forEach(function (l) { if (l.shift && a.i < l.shiftAt) sh += l.shift; }); T.push([a.n, adj + sh], [a.n, sh]); });
    if (!T.length) return; var fixed = done + two.filter(function (x) { return free.indexOf(x) < 0; }).reduce(function (s, x) { return s + x.q * x.p; }, 0), tol = 0.0051 * two.length + PROOF_TOL, hits = [];
    for (var b = 0; b < (1 << free.length); b++) { var s = fixed; free.forEach(function (x, k) { s += (b >> k) & 1 ? x.p : x.q * x.p; }); if (T.some(function (t) { return Math.abs(s + t[1] - t[0]) <= tol || Math.abs((s + t[1]) * (1 + VAT) - t[0]) <= tol + 0.01; })) hits.push(b); }
    if (hits.length !== 1) return;
    two.forEach(function (x) { var k = free.indexOf(x), tot = k >= 0 && (hits[0] >> k) & 1, l = x.l; cellRaws.qty.push(x.raw[0]); cellRaws.money.push(x.raw[1]); l.name = x.name.replace(/[\s\-–—:،,@]+$/, '').replace(/^\s*\d{1,2}\s*[).\-]\s+/, '').replace(/[\s\-–—:،,]+(?:عدد|العدد|الكميه|الكمية|كمية|qty|quantity)$/i, '').trim(); l.read = { name: l.name, qty: x.q, price: tot ? x.p / x.q : x.p, total: tot ? x.p : x.q * x.p, unit: x.unit }; l.proof = 'sum'; l.how = 'unit'; }); ev.qf++;
  }
  function proveCore(raws, opts, style, by) {
    QSTYLE = style;
    var out = [], head = null, order = { known: false, by: null, qtyFirst: null }, ev = { qf: 0, pf: 0 }, amounts = [], cellRaws = { money: [], qty: [] };
    raws.forEach(function (raw, i) {
      var line = { i: i, raw: raw, kind: 'text', proof: null };
      out.push(line);
      if (!/\p{L}|\d/u.test(raw) || /^\s*\d{1,2}:\d{2}(?::\d{2})?\s*(?:ص|م|am|pm)?\s*[✓✔]*\s*$/i.test(raw)) { line.kind = 'blank'; return; } // the time of a message is no item
      var cells = cellsOf(raw), normAll = DK.norm(raw);
      // a line of terms (delivery days, payment, warranty, validity) is read for the terms, never offered as an item
      if ((META_HEAD.test(normAll) || META_UR.test(normAll)) && (TERMS_T.test(normAll) || !/\d/.test(raw))) { line.kind = 'terms'; return; }
      if (cells) {
        var cs = cells.map(function (c) { return String(c).trim(); });
        // «Item: Yoga mat | Qty: 10 | Rate: 40 | Amount: 400»: every cell says what it is
        var role = {}, LC = [['q', L_QTY], ['p', L_PRICE], ['t', L_TOTAL]]; cs.forEach(function (c) { LC.some(function (z) { var m1 = c.match(new RegExp('^(?:' + z[1] + ')\\s*[:：=]\\s*(.+)$', 'iu')); if (m1 && !role[z[0]]) { role[z[0]] = numCell(m1[1]); return true; } return false; }); });
        if (role.q && role.p && role.q.n > 0 && role.p.n > 0) {
          var ln = cs.filter(function (c) { return /\p{L}/u.test(c) && !LC.some(function (z) { return new RegExp('^(?:' + z[1] + ')\\s*[:：=]', 'iu').test(c); }); }).map(function (c) { return c.replace(/^(?:item|description|product|service|البند|الصنف|البيان|الوصف|المنتج|الخدمة)\s*[:：]\s*/i, ''); }).join(' ').replace(/^\s*\d{1,2}\s*[).\-]\s*/, '').trim();
          if (/\p{L}/u.test(ln) && !NOT_ITEM.test(DK.norm(ln))) {
            var lt = role.t ? role.t.n : role.q.n * role.p.n; line.kind = 'cand'; line.name = ln; cellRaws.qty.push(role.q.raw); cellRaws.money.push(role.p.raw); if (role.t) { cellRaws.money.push(role.t.raw); line.tri = [role.q.raw, role.p.raw, role.t.raw]; }
            line.read = { name: ln, qty: role.q.n, price: role.p.n, total: lt, unit: role.q.unit || '' }; if (Math.abs(role.q.n * role.p.n - lt) <= PROOF_TOL) { line.proof = role.t ? 'line' : 'row'; line.how = 'label'; ev.qf++; } return;
          }
        }
        var hn = cs.map(function (c) { return DK.norm(c); });
        // a header row names the columns
        var hq = hn.findIndex(function (c) { return H_QTY.test(c); }), hp = hn.findIndex(function (c) { return H_PRICE.test(c); }), ht = hn.findIndex(function (c) { return H_TOTAL.test(c); });
        if (hq >= 0 && hp >= 0 && cs.every(function (c) { return numCell(c) === null; })) { head = { q: hq, p: hp, t: ht, d: hn.findIndex(function (c) { return H_DISC.test(c); }), u: hn.findIndex(function (c) { return H_UNIT.test(c); }) }; line.kind = 'header'; return; }
        var nums = []; cs.forEach(function (c, k) { var v = numCell(c); if (v) nums.push({ k: k, v: v }); });
        if (!head && nums.length > 2) nums = nums.filter(function (z) { var u = z.v.unit && sayUnit(z.v.unit); return !(u && SIZE_UNITS[u]); }); // «180 سم» in a column of its own is the size
        var firstNum = nums.length ? nums[0].k : cs.length;
        // the name is the text before the quantity column (a row number in front is not the name)
        var cut = head ? Math.min(head.q, head.p, head.u >= 0 ? head.u : 99) : nums.length >= 3 ? nums[nums.length - 3].k : firstNum;
        var name = cs.slice(0, cut).filter(function (c) { return /\p{L}/u.test(c); }).join(' ').replace(/\s+/g, ' ').trim();
        if (!name) { var late = DK.norm(cs.filter(function (c) { return /\p{L}/u.test(c); }).join(' ')); if (late && nums.length && (NOT_ITEM.test(late) || TOTAL_RE.test(late))) name = cs.filter(function (c) { return /\p{L}/u.test(c); }).join(' '); } // «||||المجموع|25,085»
        line.name = name;
        if ((NOT_ITEM.test(DK.norm(name)) || TOTAL_RE.test(DK.norm(name))) && !goodsRow(DK.norm(name), nums.slice(-3).map(function (z) { return z.v.n; }))) { line.kind = 'meta'; if (nums.length) cellRaws.money.push(nums[nums.length - 1].v.raw); if (nums.length) amounts.push({ i: i, words: DK.norm(name), n: nums[nums.length - 1].v.n }); return; }
        if (!name || nums.length < 2) { line.kind = name ? 'cand' : 'text'; return; }
        var q, p, t, how = null;
        if (head && head.t >= 0) {
          var at = function (k) { return nums.filter(function (z) { return z.k === k; })[0] || null; };
          q = at(head.q); p = at(head.p); t = at(head.t); how = 'header';
        } else if (!head && nums.length >= 3) {
          var L3 = nums.slice(-3); q = L3[0]; p = L3[1]; t = L3[2];
          // which of the two is the quantity: a unit word on it, a text column after it, or a currency mark on the other
          var between = cs.slice(L3[0].k + 1, L3[1].k).some(function (c) { return /\p{L}/u.test(c); });
          if (PERW.test(L3[0].v.unit || '')) { how = 'unit'; ev.pf++; var sw0 = q; q = p; p = sw0; }
          else if ((L3[0].v.unit && !L3[0].v.cur) || between || (L3[1].v.cur && !L3[0].v.cur)) { how = 'unit'; ev.qf++; }
          else if (/^\d+$/.test(L3[0].v.raw) && /\.\d\d$/.test(L3[1].v.raw) && /\.\d\d$/.test(L3[2].v.raw)) { how = 'unit'; ev.qf++; } // «12 | 1.10 | 13.20»: money is written to the halala, a count is not
          else if (/^\d+$/.test(L3[1].v.raw) && /\.\d\d$/.test(L3[0].v.raw) && /\.\d\d$/.test(L3[2].v.raw)) { how = 'unit'; ev.pf++; var sw2 = q; q = p; p = sw2; }
          else if ((L3[1].v.unit && !L3[1].v.cur) || (L3[0].v.cur && !L3[1].v.cur)) { how = 'unit'; ev.pf++; var sw = q; q = p; p = sw; }
        }
        line.kind = 'cand';
        if (q && p && t) {
          cellRaws.qty.push(q.v.raw); cellRaws.money.push(p.v.raw, t.v.raw); line.tri = [q.v.raw, p.v.raw, t.v.raw];
          var unitTxt = q.v.unit || (head ? (head.u >= 0 && /\p{L}/u.test(cs[head.u] || '') ? cs[head.u] : '') : cs.slice(q.k + 1, p.k).filter(function (c) { return /\p{L}/u.test(c); }).join(' ')) || '';
          line.read = { name: name, qty: q.v.n, price: p.v.n, total: t.v.n, unit: unitTxt.trim() };
          if (q.v.n > 0 && p.v.n > 0 && Math.abs(q.v.n * p.v.n - t.v.n) <= PROOF_TOL) { line.proof = 'line'; line.how = how; }
          else if (head && head.d >= 0 && q.v.n > 0 && p.v.n > 0) { // a discount of its own on the row: 50 × 95 less 5% = 4,512.50, so one costs 90.25
            var dm = /^(\d+(?:[.,]\d+)?)\s*([%٪])?$/.exec((cs[head.d] || '').trim()), dv = dm ? +dm[1].replace(',', '.') : 0; if (dv > 0 && [q.v.n * p.v.n * (1 - dv / 100), dm[2] ? NaN : q.v.n * p.v.n - dv, dm[2] ? NaN : q.v.n * (p.v.n - dv)].some(function (x) { return Math.abs(x - t.v.n) <= PROOF_TOL; })) { line.proof = 'line'; line.how = how; line.was = p.v.n; line.read.price = t.v.n / q.v.n; }
          }
        }
        return;
      }
      // text: «… qty [unit] × price = total»: only the number nearest the × may be the quantity, with nothing but a unit word between
      var tx = DK.latinDigits(raw), m = null;
      var tail = tx.match(new RegExp('^(.*\\p{L}.*?)\\s*[×x*]\\s*(\\d[\\d.,٫٬]*)\\s*' + CUR_T + '\\s*=\\s*(\\d[\\d.,٫٬]*)\\s*' + CUR_T + '\\s*$', 'iu'));
      if (tail) { var near = tail[1].match(/^(.*\p{L}.*?)\s+(\d[\d.,٫٬]*)\s*(\p{L}[^\s×*=@]*(?:\s+\p{L}[^\s×*=@]*)*)?\s*$/u); if (near) m = [null, near[1], near[2], near[3] || '', tail[2], tail[3]]; }
      // the same line without the ×: «كرسي 12 حبة 350 = 4,200». The word between the two numbers has to be a unit the reader knows
      if (!m) {
        var bare = tx.match(new RegExp('^(.*\\p{L}.*?)\\s+(\\d[\\d.,٫٬]*)\\s*(\\p{L}[^\\s×*=@\\d]*)\\s+(?:[@بـ]\\s*)?' + CUR_T + '\\s*(\\d[\\d.,٫٬]*)\\s*' + CUR_T + '\\s*=\\s*(\\d[\\d.,٫٬]*)\\s*' + CUR_T + '\\s*$', 'iu'));
        if (bare && isUnitTok(bare[3])) m = [null, bare[1], bare[2], bare[3], bare[4], bare[5]];
      }
      // «Lunch buffet – 80 pax @ SAR 102.00 ... SAR 8,160.00»: the last three figures, with nothing between them but a unit, a mark or «سعر», and the third is the first two multiplied
      if (!m) {
        var lo = tx.match(new RegExp('^(.*\\p{L}.*?)(?:[\\s\\-–—:،]+|[,.]\\s+)(\\d[\\d.,]*)(?![.,]?\\d)\\s*(?:(?!(?:x|at|per|each|price|unit|sar|sr|ب|بسعر|سعر|السعر|ريال)(?![\\p{L}]))(\\p{L}[\\p{L}.]*))?\\s*(?:[×x*@\\-–—:،,]|بسعر|السعر|سعر|بـ|ب|at|price|unit price|\\s)*\\s*' + CUR_T + '\\s*(\\d[\\d.,]*)(?![.,]?\\d)\\s*' + CUR_T + '\\s*(?:(?:لل|لكل |\\/ ?|per |each)\\p{L}*)?\\s*(?:[=.…\\-–—:،,]|الاجمالي|الإجمالي|المجموع|total|amount|\\s)+' + CUR_T + '\\s*(\\d[\\d.,]*)(?![.,]?\\d)\\s*' + CUR_T + '\\s*$', 'iu'));
        if (lo && !/^(?:x|at|per|each|price|total|sar|sr|ب|بسعر|سعر|السعر)$/i.test(lo[3] || '')) { var l3 = [lo[2], lo[4], lo[5]].map(function (x) { return strictNum(x.replace(/[.,]+$/, '')); }); if (l3.every(function (v) { return v > 0; }) && Math.abs(l3[0] * l3[1] - l3[2]) <= PROOF_TOL) m = [null, lo[1], lo[2], lo[3] || (/(?:عدد|العدد|الكمية|الكميه|qty|quantity)\s*[:\-]?\s*$/i.test(lo[1]) || /@|سعر|\bat\b|price|each|لل(?:حب|قطع|وحد|متر)/i.test(tx.slice(lo[1].length, tx.lastIndexOf(lo[5]))) ? 'x' : ''), lo[4], lo[5]]; }
      }
      // «الاسمنت ب 16 ريال الكيس تبغى 200 كيس = 3200»: two figures, their product after «=»; the one with the money word is the price
      if (!m) {
        var eq = /^(.*?\p{L}.*?)=\s*(?:SAR|SR|ريال)?\s*(\d[\d.,]*)\s*(?:ر\.?\s?س\.?|ريال|SAR|SR)?\s*$/iu.exec(tx), fg = eq && figures(eq[1]).filter(function (f) { return !f.inBrackets; }), T3 = eq && strictNum(eq[2].replace(/[.,]+$/, ''));
        if (fg && fg.length === 2 && T3 > 0 && Math.abs(fg[0].n * fg[1].n - T3) <= PROOF_TOL) {
          var mny = fg.map(function (f) { return /^\s*(?:ر\.?\s?س|ريال|SAR|SR)/i.test(eq[1].slice(f.end)) || /(?:SAR|SR|(?:^|\s)بسعر|(?:^|\s)ب|@)\s*$/i.test(eq[1].slice(0, f.at)); });
          if (mny[0] !== mny[1]) { var fq = fg[mny[0] ? 1 : 0], fp = fg[mny[0] ? 0 : 1], uw = /^\s*(\p{L}[\p{L}.]*)/u.exec(eq[1].slice(fq.end)), nm0 = eq[1].slice(0, fg[0].at).replace(/(?:\s|^)(?:ب|بسعر|سعر|السعر|@|at|for)\s*$/i, '').trim(); if (/\p{L}/u.test(nm0)) m = [null, nm0, fq.raw, uw && isUnitTok(uw[1]) ? uw[1] : 'x', fp.raw, eq[2]]; }
        }
      }
      // «500 كيس أسمنت 50 كجم 17.25 8,625», «10 mats at 42 = 420»: the quantity opens the line, and the last two figures are its price and total
      if (!m) {
        var qf = tx.match(new RegExp('^\\s*(\\d[\\d,]*(?:\\.\\d+)?)\\s*(?:[×x*]\\s*)?(?![).\\-])(\\p{L}.*?)[\\s:،,\\-–—@]+' + CUR_T + '\\s*(\\d[\\d.,٫٬]*)\\s*' + CUR_T + '\\s*(?:=|\\s|[-–—|])\\s*' + CUR_T + '\\s*(\\d[\\d.,٫٬]*)\\s*' + CUR_T + '\\s*$', 'iu'));
        if (qf) {
          var q3 = [qf[1], qf[3], qf[4]].map(strictNum), ok3 = q3.every(function (v) { return v > 0; }) && Math.abs(q3[0] * q3[1] - q3[2]) <= PROOF_TOL, qn3 = qf[2].replace(/\s*[×x*]\s*$/i, '').replace(/[\s:،,\-–—]+(?:بسعر|سعر|السعر|ب|بـ|at|@|price|each)$/i, '').trim(), uw3 = qn3.match(/^(\p{L}[\p{L}.]*(?:\s+(?:مكعب|مربع))?)\s+(?:of\s+)?(.*\p{L}.*)$/u);
          if (style === null && !ok3) ok3 = [{ style: 'dot' }, { style: 'comma' }].some(function (o) { var v = [qf[1], qf[3], qf[4]].map(function (t) { return DK.readTyped(t, o).value; }); return v[0] > 0 && Math.abs(v[0] * v[1] - v[2]) <= PROOF_TOL; });
          if (ok3) m = [null, uw3 && isUnitTok(uw3[1].split(/\s/)[0]) ? uw3[2] : qn3, qf[1], uw3 && isUnitTok(uw3[1].split(/\s/)[0]) ? uw3[1] : 'x', qf[3], qf[4]];
        }
      }
      // «6.90 للعلبة × 150»: the word says that the first figure is the price
      if (m && PERW.test(String(m[3] || '').trim())) { m = [null, m[1], m[4], String(m[3]).trim().replace(PERW, ''), m[2], m[5]]; if (!m[3]) m[3] = 'x'; }
      var nameT = m ? m[1].replace(/[\s\-–—:،,@]+$/, '').replace(/^\s*\d{1,2}\s*[).\-]\s+/, '').replace(/[\s\-–—:،,]+(?:عدد|العدد|الكميه|الكمية|كمية|qty|quantity)$/i, '').trim() : '';
      var lb = !m && labelLine(raw);
      if (lb && NOT_ITEM.test(DK.norm(lb.name))) lb = null;
      if (!lb && NOT_ITEM.test(normAll) && !(m && !NOT_ITEM.test(DK.norm(nameT)))) {
        line.kind = 'meta';
        if (TOTAL_SAID.test(normAll)) { var tc = clauses(raw), own = tc.filter(function (c) { var w = DK.norm(DK.latinDigits(c)); return TOTAL_SAID.test(w) || !(SHIP_W.test(w) && X_FREE.test(w)); }); if (own.length < tc.length && own.some(function (c) { return TOTAL_SAID.test(DK.norm(c)) && /\d/.test(c); })) { tx = DK.latinDigits(own.join(' ')); normAll = DK.norm(tx); } }
        if (TOTAL_SAID.test(normAll) && /[%٪]|percent/.test(tx)) tx = noRate(tx); var nn = tx.match(/(\d[\d.,٫٬]*)\s*(?:ر\.?\s?س\.?|ريال|ریال|SAR|SR)?\s*$/i), v = nn && strictNum(nn[1]); if (nn && !(DISC_W.test(normAll) || SHIP_W.test(normAll))) cellRaws.money.push(nn[1]);
        // «Total 27,100 including VAT»: the one figure of a total line, wherever it stands
        if (!nn && TOTAL_SAID.test(normAll) && figures(tx).length === 1) { var o1 = figures(tx)[0]; cellRaws.money.push(o1.raw); v = strictNum(o1.raw); }
        else if (!nn && TOTAL_RE.test(normAll.replace(/\d.*$/, '').trim())) { var one = figures(tx); if (one.length === 1 && !/%/.test(tx)) { cellRaws.money.push(one[0].raw); v = strictNum(one[0].raw); } }
        if (v !== null && v !== undefined) amounts.push({ i: i, words: normAll, n: v }); return;
      }
      line.kind = !m && !lb && DOC_LINE.test(normAll) ? 'doc' : /\d/.test(raw) ? 'cand' : 'text';
      if (lb) { cellRaws.qty.push(String(lb.qty)); line.tri = lb.raws; line.name = lb.name; line.read = { name: lb.name, qty: lb.qty, price: lb.price, total: lb.total, unit: lb.unit }; line.proof = 'line'; line.how = 'label'; ev.qf++; }
      if (m) {
        cellRaws.qty.push(m[2]); cellRaws.money.push(m[4], m[5]); line.tri = [m[2], m[4], m[5]];
        var qv = strictNum(m[2]), pv = strictNum(m[4]), tv = strictNum(m[5]), u = (m[3] || '').trim(), kn = u === 'x'; if (kn) u = '';
        if (qv !== null && pv !== null && tv !== null) {
          line.name = nameT; line.read = { name: nameT, qty: qv, price: pv, total: tv, unit: u };
          if (u || kn) ev.qf++;
          if (qv > 0 && pv > 0 && Math.abs(qv * pv - tv) <= PROOF_TOL) { line.proof = 'line'; line.how = u || kn ? 'unit' : null; }
        }
      }
      // «سائل جلي 5 لتر × 6 = 207»: the quantity and the line's total, with no unit price. The figure before the × is a size («5 لتر») or a pack
      // («علبة 100»); a bare one there would be a price that doesn't multiply out, which stays a question
      if (!line.proof && !lb && line.kind === 'cand') {
        var qt = tx.match(new RegExp('^(.*\\p{L}.*?)\\s*[×x*]\\s*(\\d[\\d.,٫٬]*)\\s*(\\p{L}+)?\\s*=\\s*' + CUR_T + '\\s*(\\d[\\d.,٫٬]*)\\s*' + CUR_T + '\\s*$', 'iu'));
        if (qt && (!qt[3] || isUnitTok(qt[3]))) {
          var qn = qt[1].trim(), endN = qn.match(/(?:^|\s)(\S+)\s+\d[\d.,]*$/), Nq = strictNum(qt[2]), Tq = strictNum(qt[4]);
          if ((!/\d$/.test(qn) || endN && CONTAINERS[unitKey(endN[1])]) && Nq > 0 && Tq > 0) line.qt = { name: qn.replace(/^\s*(?:[-•*▪●]\s*|\d{1,2}\s*[).\-]\s+)/, '').replace(/[\s\-–—:،,@]+$/, ''), n: Nq, total: Tq, unit: qt[3] || '' };
          cellRaws.money.push(qt[4]); line.tri = [qt[2], '', qt[4]];
        }
      }
      // the line says it in words: «500 حبة، الحبة بـ 0.48»
      if (!line.proof && !lb && !line.qt && line.kind === 'cand' && style !== 'comma') {
        var sy = say(raw), aq = sy && !sy.ok ? askedFor(sy, opts.asked || []) : null; if (aq > 0) { sy = Object.assign({}, sy, { q: aq, ok: true }); line.asked = true; }
        if (sy && sy.ok && !NOT_ITEM.test(DK.norm(sy.name))) {
          if (sy.per || sy.t !== null || sy.q === 1 || sy.p / sy.q < 0.0095) { // 500 pieces are not sold for 0.48 in all: that is the price of one
            line.name = sy.name; line.read = { name: sy.name, qty: sy.q, price: sy.p, total: sy.t !== null ? sy.t : Math.round(sy.q * sy.p * 100) / 100, unit: sy.unit }; line.proof = 'said'; line.how = 'said'; }
          else line.two = sy;
        }
      }
    });
    // a count is whole: 207 for 6 can only be 6 at 34.50, and the lines beside it, written the same way, say the same
    var qts = out.filter(function (l) { return l.qt; });
    if (qts.length) {
      var whole = function (v) { return Math.abs(v - Math.round(v)) < 1e-9; };
      var isQ = qts.some(function (l) { return whole(l.qt.n) && !whole(l.qt.total / l.qt.n); }), isP = qts.some(function (l) { return !whole(l.qt.n) && whole(l.qt.total / l.qt.n); });
      qts.forEach(function (l) { var z = l.qt; if (isP && isQ || !isQ && !whole(z.n) && !isP) return; l.name = z.name; l.read = isP ? { name: z.name, qty: z.total / z.n, price: z.n, total: z.total, unit: z.unit } : { name: z.name, qty: z.n, price: z.total / z.n, total: z.total, unit: z.unit }; l.proof = 'row'; if (isQ || isP || z.unit) { l.how = 'unit'; ev.qf++; } });
    }
    var corrAsk = corrections(out, opts.chat, opts.corr);
    if (!opts.plain) sumProof(out, amounts, cellRaws, ev);
    // «4 حبات بـ 22» does not say whether 22 is for one or for all four: the quote says it once for all its prices, or the buyer does
    var each = opts.each || (raws.some(function (r) { return !/\d/.test(r) && ALL_EACH.test(DK.norm(r)); }) ? 'unit' : null), twos = out.filter(function (l) { return l.two && !l.proof && l.kind === 'cand'; });
    if (each) twos.forEach(function (l) { var z = l.two; l.name = z.name; l.read = each === 'line' ? { name: z.name, qty: z.q, price: z.p / z.q, total: z.p, unit: z.unit } : { name: z.name, qty: z.q, price: z.p, total: Math.round(z.q * z.p * 100) / 100, unit: z.unit }; l.proof = 'said'; l.how = 'said'; });
    // the quote's order: a header, or evidence that only ever points one way, or the buyer's answer
    if (head) order = { known: true, by: 'header', qtyFirst: head.q < head.p };
    else if (opts.qtyFirst !== undefined && opts.qtyFirst !== null) order = { known: true, by: 'buyer', qtyFirst: !!opts.qtyFirst };
    else if ((ev.qf && !ev.pf) || (ev.pf && !ev.qf)) order = { known: true, by: 'unit', qtyFirst: true };
    if (opts.noOpt) out.forEach(function (l) { if (l.proof && OPT.test(DK.norm(l.raw))) { l.proof = null; l.optional = true; } });
    // whole counts in one column and halalas in the other («4 | 19.5 | 78»): the second is the price, as every price list orders them
    if (!order.known) { var bare = out.filter(function (l) { return l.proof && !l.how && l.read; }), frac = function (v) { return Math.abs(v - Math.round(v)) > 1e-9; }; if (bare.length > 1 && bare.every(function (l) { return !frac(l.read.qty); }) && bare.some(function (l) { return frac(l.read.price); })) order = { known: true, by: 'cents', qtyFirst: true }; }
    var proven = out.filter(function (l) { return l.proof; });
    if (opts.qtyFirst === false && !head) proven.forEach(function (l) { if (!l.how && l.read) { var a = l.read.qty; l.read.qty = l.read.price; l.read.price = a; } });
    // «سلك 6.90 × 150» beside lines that name their quantity first: halalas before a whole count look like a price, so that line is asked about
    if (order.known && order.by === 'unit' && opts.qtyFirst === undefined && proven.some(function (l) { return !l.how && l.tri && /\.\d\d$/.test(l.tri[0]) && /^\d+$/.test(String(l.tri[1]))
      && Math.abs(l.read.qty - Math.round(l.read.qty)) > 1e-9; })) { proven.forEach(function (l) { if (!l.how && !(l.tri && /\.\d\d$/.test(l.tri[0]) && /^\d+$/.test(String(l.tri[1])))) l.how = 'unit'; }); order = { known: false, by: null, qtyFirst: null }; }
    var needOrder = !order.known && proven.some(function (l) { return !l.how && Math.abs(l.read.qty - l.read.price) > 1e-9; });
    proven.forEach(function (l) { l.settled = !needOrder || !!l.how; });
    var sum = proven.filter(function (l) { return l.settled; }).reduce(function (s, l) { return s + l.read.total; }, 0), nP = proven.length;
    var shipInc = false, tol = Math.max(PROOF_TOL, 0.0051 * nP), match = null, gap = null, targets = [];
    amounts.forEach(function (a) {
      if (/ضريبه|vat|tax|ٹیکس/.test(a.words) && !/اجمالي|مجموع|total|شامل|بعد|incl|کل/.test(a.words)) return; // the VAT amount alone
      // «الإجمالي شامل التوصيل والضريبة 1,242» is a total, and not the delivery charge
      if (/خصم|discount|تخفيض|رعایت|توصيل|delivery|shipping|نقل|شحن|کرایہ|ڈیلیوری/.test(a.words) && !(TOTAL_SAID.test(a.words) && /(شامل(ه)?|بعد|مع|incl\w*|including|with|after) (ال)?(خصم|discount|توصيل|delivery|shipping|نقل|شحن|ضريب|vat|tax)/.test(a.words))) return;
      // «35.300» under rows that add to 35,300: the rows prove that the dot parts thousands (31 Dec 2026)
      if (sum > 0 && /(^|[^\d.,])\d{1,3}\.\d{3}(?![\d.,])/.test(DK.latinDigits(String((out.find(function (l) { return l.i === a.i; }) || {}).raw || ''))) && [1, 1 + VAT].some(function (k) { return Math.abs(sum * k - a.n * 1000) <= tol + 0.01; })) a.n = Math.round(a.n * 1000);
      // delivery and discount lines printed above the total count toward it (never as items)
      var adj = 0; out.forEach(function (l) { if (l.shift && l.settled && a.i < l.shiftAt) adj += l.shift; }); amounts.forEach(function (x) { if (x.i >= a.i) return; if (/توصيل|delivery|shipping|نقل|شحن|کرایہ|ڈیلیوری/.test(x.words)) adj += x.n; else if (/خصم|discount|تخفيض|رعایت/.test(x.words)) adj -= Math.abs(x.n); });
      var shp = 0; amounts.forEach(function (x) { if (x.i < a.i && SHIP_W.test(x.words) && !TOTAL_SAID.test(x.words)) shp += x.n; });
      // «568, VAT 85.20, delivery 35, total 688.20»: the delivery is added after the VAT, so 35 is what is paid for it
      if (shp > 0 && sum > 0 && (!match || match.basis === 'same') && !(Math.abs((sum + adj) * (1 + VAT) - a.n) <= tol + 0.01) && Math.abs((sum + adj - shp) * (1 + VAT) + shp - a.n) <= tol + 0.01) { match = { n: a.n, basis: 'vat', i: a.i, adj: adj, inc: true, ex: false, shipInc: true }; shipInc = true; }
      targets.push({ n: a.n, adj: adj, ship: shp, inc: /شامل|بعد|incl|with vat|سمیت/.test(a.words) });
      [[1, 'same'], [1 + VAT, 'vat']].forEach(function (f) { if (!match && Math.abs(Math.round((sum + adj) * f[0] * 100) / 100 - a.n) <= tol + (f[0] > 1 ? 0.01 : 0)) match = { n: a.n, basis: f[1], i: a.i, adj: adj, inc: INC_TOTAL.test(a.words), ex: EXC_TOTAL.test(a.words) || /\+\s*(?:15\s*[%٪]?\s*)?(?:vat|tax|(?:ال)?ضريبة|(?:ال)?ضريبه)/i.test((out[a.i] || {}).raw || '') }; });
      // «المجموع 1,192» then «الإجمالي شامل الضريبة 1,370.80»: the second says the rows are before VAT
      if (match && match.basis === 'same' && !match.inc && a.i > match.i && Math.abs(Math.round((sum + adj) * (1 + VAT) * 100) / 100 - a.n) <= tol + 0.01) match = { n: match.n, basis: 'vat', i: match.i, adj: match.adj, inc: false, ex: true };
      if (gap === null || Math.abs(a.n - sum - adj) < Math.abs(gap)) gap = a.n - sum - adj;
    });
    // the VAT line itself says what the prices are: 85.20 under rows of 568 is 15% on top of them, 74.09 is what they already hold
    if (match && match.basis === 'same' && !match.inc && !match.ex) amounts.forEach(function (a) { if (!/ضريبه|(?:ال)?قيمه (?:ال)?مضافه|vat|tax|ٹیکس/.test(a.words) || TOTAL_SAID.test(a.words) || match.inc || match.ex) return; var g = sum + match.adj; if (Math.abs(g * VAT - a.n) <= 0.02) match.ex = true; else if (Math.abs(g * VAT / (1 + VAT) - a.n) <= 0.02) match.inc = true; });
    // an item whose price comes later («السعر عند الطلب», «price on request», TBC) is listed as having no price, never dropped (quality 2026-12-26)
    var PRICE_LATER = /(عند طلب|حسب طلب|يحدد لاحقا|تحدد لاحقا|لاحقا|بعد معاينه|غير مسعر|بدون سعر|بلا سعر|on request|upon request|price tbc|\btbc\b|\btba\b|\bpoa\b|call for price|to be quoted|not quoted|بعد میں|درخواست پر)/;
    var priceless = out.filter(function (l) { return !l.settled && !l.proof && l.kind !== 'terms' && l.kind !== 'header' && /\p{L}/u.test(l.raw) && PRICE_LATER.test(DK.norm(String(l.raw))); }).map(function (l) { return l.i; });
    var cands = out.filter(function (l) { return l.kind === 'cand' && !l.settled && priceless.indexOf(l.i) < 0; });
    // every other line with a figure that is not a total, a VAT, a discount or delivery line, nor a line of terms, is shown to the buyer as
    // not read: nothing drops out of a quote unseen (critic 2026-12-26: two paint lines fell out with no warning)
    var unread = out.filter(function (l) {
      if ((l.kind !== 'text' && l.kind !== 'meta') || !/\d/.test(l.raw) || priceless.indexOf(l.i) >= 0) return false;
      var w = DK.norm(String(l.raw).replace(/\t/g, ' ')).trim().replace(/^\d+\s+/, '');
      if (amounts.some(function (a) { return a.i === l.i && a.words.search(TOTAL_SAID) === 0; })) return false; // a total under another name («المبلغ المطلوب») was read as one
      return !SUMMARY_START.test(w) && !/^\s*net\s*[:=]?\s*(?:sar|sr)?\s*[\d.,]+\s*(?:sar|sr)?\s*$/i.test(DK.latinDigits(String(l.raw).replace(/[\t|]/g, ' '))) && !readMeta(l.raw, {});
    }).map(function (l) { return l.i; });
    // «(optional)» rows that the printed total leaves out: the quote is proven by the rest, and they are listed apart
    if (!match && !opts.noOpt && targets.length && proven.some(function (l) { return OPT.test(DK.norm(l.raw)); })) { var o2 = {}; for (var ok in opts) o2[ok] = opts[ok]; o2.noOpt = true; var alt = proveCore(raws, o2, style, by); if (alt.settled) return alt; }
    var settled = !!match && !needOrder && proven.every(function (l) { return l.settled; }) && nP > 0;
    // a settled quote has nothing left to ask: its other lines are listed apart («لم نضفها»), one tap adds one
    return { lines: out, cellRaws: cellRaws, numStyle: style, numStyleBy: by, order: order, needOrder: needOrder, sum: sum, total: match, settled: settled, shipInc: shipInc, gap: match ? 0 : gap, hasTotal: targets.length > 0, targets: targets,
      needEach: each ? [] : twos.map(function (l) { return l.i; }), corrAsk: corrAsk, corrs: out.filter(function (l) { return l.corr && l.corr.sure; }).map(function (l) { return l.i; }),
      amounts: amounts, asks: settled ? [] : cands.map(function (l) { return l.i; }), left: settled ? cands.map(function (l) { return l.i; }) : [], unread: unread, priceless: priceless };
  }

  function sample(key, lang) {
    var sm = SAMPLES[key] || SAMPLES.build, L = langOf(lang);
    return sm.suppliers.map(function (sp) { var text = sp.text[L].join('\n'), q = parseQuote(text); return { name: sp.name[L], mode: sp.mode, text: text, items: q.items, meta: Object.assign({ vatIncluded: false }, q.meta), skipped: q.skipped }; });
  }

  return { VAT: VAT, say: say, unchat: unchat, vatBasis: vatBasis, proveQuote: proveQuote, currencyOf: currencyOf, noSign: noSign, shortSigns: shortSigns, extrasOf: extrasOf, periodsAsked: periodsAsked, periodHint: periodHint, periodBy: periodBy, limitsIn: limitsIn, dateIn: dateIn, sayDate: sayDate, priceWords: priceWords, discAmount: discAmount, shipOf: shipOf, clearMatch: clearMatch, otherSpec: otherSpec, unlike: unlike, variants: variants, kinds: kinds, hardKinds: hardKinds, cardsFor: cardsFor, otherSize: otherSize, twinFor: twinFor, prefer: prefer, park: park, takeOver: takeOver, maybeSame: maybeSame, parseNeeds: parseNeeds, needScore: needScore, unprefer: unprefer, worthSplit: worthSplit, arDays: arDays, arMonths: arMonths, extrasNote: extrasNote, reachesTotal: reachesTotal, numCell: numCell, tokens: tokens, features: features, matchScore: matchScore, contents: contents, parseLine: parseLine, labelLine: labelLine, figures: figures, printedTotal: printedTotal, parseText: parseText, parseRows: parseRows, parseQuote: parseQuote,
    align: align, relink: relink, split: split, compare: compare, negotiation: negotiation, negotiationText: negotiationText, insights: insights, memo: memo, money: money, median: median,
    SAMPLES: SAMPLES, sample: sample };
});
