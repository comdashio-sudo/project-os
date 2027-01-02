export type BilingualMessage = {
  ar: string;
  en: string;
  /** Urdu. Where a message has no Urdu translation yet, the value is the English text, listed as open in docs/TRANSLATION_REVIEW.md. */
  ur: string;
};

export const projectErrorMessages = {
  // Q-80 (2): a member's permissions on one project
  PROJECT_OS_MEMBER_NOT_ON_PROJECT: {
    ar: "هذا العضو غير مُسند إلى هذا المشروع.",
    en: "This member is not placed on this project.",
    ur: "یہ رکن اس پروجیکٹ پر مقرر نہیں ہے۔",
  },
  PROJECT_OS_PERMISSION_OVERRIDE_NOT_ALLOWED: {
    ar: "لا تُمنح هذه الصلاحية لعضو في مشروع (صلاحيات الشركة والدعوة وبيانات الموظفين والرواتب خارج هذه الشاشة).",
    en: "This permission cannot be given to a member on a project (company, invitation, staff and payroll permissions are outside this screen).",
    ur: "یہ اجازت کسی پروجیکٹ پر رکن کو نہیں دی جا سکتی (کمپنی، دعوت، عملے اور تنخواہ کی اجازتیں اس اسکرین سے باہر ہیں)۔",
  },
  PROJECT_OS_PERMISSION_OVERRIDE_EXCEEDS_GRANTOR: {
    ar: "لا تستطيع منح صلاحية لا تملكها أنت في هذا المشروع.",
    en: "You cannot give a permission you do not hold on this project.",
    ur: "آپ وہ اجازت نہیں دے سکتے جو اس پروجیکٹ پر آپ کے پاس نہیں ہے۔",
  },
  PROJECT_OS_PERMISSION_OVERRIDE_CONFLICT: {
    ar: "لا تُضاف الصلاحية وتُسحب في الوقت نفسه.",
    en: "A permission cannot be added and taken away at the same time.",
    ur: "ایک اجازت ایک ساتھ دی اور واپس نہیں لی جا سکتی۔",
  },
  PROJECT_OS_AUTH_REQUIRED: {
    ar: "يلزم تسجيل الدخول لمتابعة هذه العملية.",
    en: "You must sign in to continue this operation.",
    ur: "اس عمل کو جاری رکھنے کے لیے لاگ ان کرنا ضروری ہے۔",
  },
  PROJECT_OS_TENANT_ACCESS_DENIED: {
    ar: "لا تملك وصولاً إلى مساحة العمل المطلوبة.",
    en: "You do not have access to the requested workspace.",
    ur: "آپ کو مطلوبہ ورک اسپیس تک رسائی حاصل نہیں ہے۔",
  },
  PROJECT_OS_PRODUCT_NOT_ENTITLED: {
    ar: "لا تتضمن حزمة مساحة العمل هذا المستوى التشغيلي.",
    en: "This workspace package does not include the requested operating level.",
    ur: "اس ورک اسپیس پیکج میں مطلوبہ آپریشنل سطح شامل نہیں ہے۔",
  },
  PROJECT_OS_PERMISSION_DENIED: {
    ar: "لا تملك الصلاحية المطلوبة لإتمام هذه العملية.",
    en: "You do not have the required permission to complete this operation.",
    ur: "اس عمل کو مکمل کرنے کے لیے درکار صلاحیت آپ کے پاس نہیں ہے۔",
  },
  PROJECT_OS_SERVICE_UNAVAILABLE: {
    ar: "الخدمة غير متاحة مؤقتًا. أعد المحاولة بعد قليل.",
    en: "The service is temporarily unavailable. Try again shortly.",
    ur: "سروس عارضی طور پر دستیاب نہیں ہے۔ کچھ دیر بعد دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_TENANT_NOT_FOUND: {
    ar: "الشركة المطلوبة غير متاحة.",
    en: "The requested company is not available.",
    ur: "مطلوبہ کمپنی دستیاب نہیں ہے۔",
  },
  PROJECT_OS_TENANT_OWNER_REQUIRED: {
    ar: "هذه العملية لمالك الشركة وحده.",
    en: "Only the company owner can do this.",
    ur: "یہ کام صرف کمپنی کا مالک کر سکتا ہے۔",
  },
  PROJECT_OS_DELETION_EXPORT_REQUIRED: {
    ar: "نزّل نسخة من بيانات الشركة أولًا؛ لا يُسمح بالحذف النهائي إلا بعد تصدير أُجري خلال الأيام السبعة الماضية.",
    en: "Download a copy of the company's data first: permanent deletion is allowed only after an export made in the last seven days.",
    ur: "پہلے کمپنی کے ڈیٹا کی ایک نقل ڈاؤن لوڈ کریں۔ مستقل حذف صرف اس صورت میں ممکن ہے جب پچھلے سات دنوں میں ایکسپورٹ کیا گیا ہو۔",
  },
  PROJECT_OS_DELETION_CONFIRMATION_INVALID: {
    ar: "رمز تأكيد الحذف غير صالح لهذه الشركة أو لهذا المستخدم. اطلب الحذف من جديد.",
    en: "The deletion confirmation code is not valid for this company or this person. Request the deletion again.",
    ur: "اس کمپنی یا اس شخص کے لیے حذف کی تصدیق کا کوڈ درست نہیں ہے۔ حذف کی درخواست دوبارہ کریں۔",
  },
  PROJECT_OS_DELETION_CONFIRMATION_EXPIRED: {
    ar: "انتهت مهلة رمز تأكيد الحذف (15 دقيقة). اطلب الحذف من جديد.",
    en: "The deletion confirmation code has expired (15 minutes). Request the deletion again.",
    ur: "حذف کی تصدیق کے کوڈ کی مدت ختم ہو چکی ہے (15 منٹ)۔ حذف کی درخواست دوبارہ کریں۔",
  },
  PROJECT_OS_TEMPLATE_REMOVAL_NOT_PENDING: {
    ar: "هذا الاقتراح لم يعد بانتظار القرار (قُرّر سابقًا أو ليس لشركتك). حدّث الصفحة.",
    en: "This proposal is no longer waiting for a decision (it was decided already, or it is not your company's). Refresh the page.",
    ur: "یہ تجویز اب فیصلے کی منتظر نہیں (پہلے طے ہو چکی یا آپ کی کمپنی کی نہیں)۔ صفحہ تازہ کریں۔",
  },
  PROJECT_OS_DELETION_IN_PROGRESS: {
    ar: "حذف هذه الشركة جارٍ الآن في عملية أخرى. انتظر خمس دقائق ثم أعد المحاولة إن لم يكتمل.",
    en: "Deletion of this company is already running in another operation. Wait five minutes and try again if it has not finished.",
    ur: "اس کمپنی کا حذف کسی دوسرے عمل میں پہلے ہی جاری ہے۔ پانچ منٹ انتظار کریں، اور اگر وہ مکمل نہ ہوا ہو تو دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_DELETION_NAME_MISMATCH: {
    ar: "الاسم المكتوب لا يطابق اسم الشركة تمامًا. لم يُحذف شيء.",
    en: "The name you typed does not exactly match the company name. Nothing was deleted.",
    ur: "آپ کا لکھا ہوا نام کمپنی کے نام سے بالکل مطابق نہیں۔ کچھ حذف نہیں ہوا۔",
  },
  PROJECT_OS_TENANT_SCHEMA_UNCLASSIFIED: {
    ar: "تعذّر التصدير أو الحذف: في قاعدة البيانات جدول لم يُصنَّف بعد ضمن بيانات الشركة. لم يُغيَّر شيء؛ أبلغ الدعم.",
    en: "The export or deletion cannot run: the database has a table that is not yet classified as company data. Nothing was changed; contact support.",
    ur: "ایکسپورٹ یا حذف نہیں چل سکتا: ڈیٹا بیس میں ایک جدول ہے جو ابھی کمپنی کے ڈیٹا کے طور پر درجہ بند نہیں ہوا۔ کچھ تبدیل نہیں ہوا؛ سپورٹ سے رابطہ کریں۔",
  },
  PROJECT_OS_SITE_LOCATION_INVALID: {
    ar: "إحداثيات الموقع غير صحيحة: خط العرض بين -90 و90 وخط الطول بين -180 و180، ويُدخلان معًا أو يُتركان فارغين معًا.",
    en: "The site coordinates are not valid: latitude between -90 and 90 and longitude between -180 and 180, both given or both left empty.",
    ur: "سائٹ کے نقاط درست نہیں: عرض البلد -90 سے 90 اور طول البلد -180 سے 180 کے درمیان، دونوں ایک ساتھ دیں یا دونوں خالی چھوڑیں۔",
  },
  PROJECT_OS_PROJECT_NOT_FOUND: {
    ar: "المشروع المطلوب غير متاح ضمن مساحة العمل هذه.",
    en: "The requested project is not available in this workspace.",
    ur: "مطلوبہ پروجیکٹ اس ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_PROJECT_PROFILE_INVALID: {
    ar: "بيانات المشروع غير صالحة: تحقّق من أيام العمل، وأن بداية الدوام قبل نهايته، وأن بادئة الترقيم أحرف لاتينية كبيرة وأرقام وشرطات.",
    en: "The project details are not valid: check the working days, that the start of the working day is before its end, and that the report prefix uses capital letters, digits and hyphens.",
    ur: "پروجیکٹ کی تفصیلات درست نہیں ہیں: کام کے دن چیک کریں، یہ کہ کام کا آغاز اختتام سے پہلے ہو، اور رپورٹ کا سابقہ بڑے لاطینی حروف، ہندسوں اور ڈیش پر مشتمل ہو۔",
  },
  PROJECT_OS_PROJECT_MAIN_CONTRACTOR_EXISTS: {
    ar: "للمشروع مقاول رئيسي فعّال بالفعل. أوقف المقاول الحالي أو سجّل هذه الشركة مقاول باطن.",
    en: "The project already has an active main contractor. Deactivate the current one or add this company as a subcontractor.",
    ur: "اس پروجیکٹ کا ایک فعال مرکزی ٹھیکیدار پہلے سے موجود ہے۔ موجودہ کو غیر فعال کریں یا اس کمپنی کو ذیلی ٹھیکیدار کے طور پر شامل کریں۔",
  },
  PROJECT_OS_PROJECT_COMPANY_NOT_FOUND: {
    ar: "الشركة المطلوبة غير مسجّلة في هذا المشروع.",
    en: "The requested company is not registered on this project.",
    ur: "مطلوبہ کمپنی اس پروجیکٹ میں درج نہیں ہے۔",
  },
  PROJECT_OS_PROJECT_LOGO_TYPE_INVALID: {
    ar: "الشعار يجب أن يكون صورة PNG أو JPEG أو SVG.",
    en: "The logo must be a PNG, JPEG or SVG image.",
    ur: "لوگو PNG، JPEG یا SVG تصویر ہونا چاہیے۔",
  },
  PROJECT_OS_PROJECT_LOGO_TOO_LARGE: {
    ar: "حجم الشعار يتجاوز 2 ميغابايت.",
    en: "The logo is larger than 2 MB.",
    ur: "لوگو کا سائز 2 MB سے زیادہ ہے۔",
  },
  PROJECT_OS_PROJECT_LOGO_UNSAFE: {
    ar: "ملف SVG يحتوي على شيفرة أو روابط تنفيذية، فلا يُقبل شعارًا. احفظه من جديد صورةً بسيطة أو استعمل PNG.",
    en: "The SVG file contains script or active links, so it is not accepted as a logo. Save it again as a plain image, or use PNG.",
    ur: "SVG فائل میں اسکرپٹ یا فعال روابط ہیں، اس لیے اسے لوگو کے طور پر قبول نہیں کیا جاتا۔ اسے سادہ تصویر کے طور پر دوبارہ محفوظ کریں یا PNG استعمال کریں۔",
  },
  PROJECT_OS_OWNER_ROLE_CHANGE_FORBIDDEN: {
    ar: "دور مالك الشركة لا يُغيَّر من هنا، ولا يُعطى بتغيير دور.",
    en: "The company owner's role is not changed here, and it is not given by changing a role.",
    ur: "کمپنی کے مالک کا کردار یہاں تبدیل نہیں ہوتا، اور کردار بدل کر دیا بھی نہیں جاتا۔",
  },
  PROJECT_OS_TRIAL_PHONE_INVALID: { ar: "رقم الجوال غير صحيح. اكتبه بصيغة 05xxxxxxxx أو بالرمز الدولي.", en: "The mobile number is not valid. Write it as 05xxxxxxxx or with the country code.", ur: "موبائل نمبر درست نہیں۔ اسے 05xxxxxxxx یا ملکی کوڈ کے ساتھ لکھیں۔" },
  PROJECT_OS_TRIAL_IDENTITY_ALREADY_SET: { ar: "هذا الحساب مربوط برقم جوال آخر للتجربة، ولا يُغيَّر.", en: "This account is already tied to another mobile number for trials, and it does not change.", ur: "یہ اکاؤنٹ ٹرائل کے لیے پہلے ہی کسی اور نمبر سے جڑا ہے، اور یہ نہیں بدلتا۔" },
  PROJECT_OS_TRIAL_IDENTITY_NOT_FOUND: { ar: "طلب التجربة هذا غير موجود.", en: "This trial request does not exist.", ur: "یہ ٹرائل درخواست موجود نہیں۔" },
  PROJECT_OS_TRIAL_IDENTITY_REQUIRED: { ar: "أضف رقم جوالك أولاً لتبدأ التجربة.", en: "Add your mobile number first to start the trial.", ur: "ٹرائل شروع کرنے کے لیے پہلے اپنا موبائل نمبر شامل کریں۔" },
  PROJECT_OS_TRIAL_IDENTITY_PENDING: { ar: "رقمك قيد المراجعة، وتبدأ التجربة بعد الموافقة.", en: "Your number is being reviewed; the trial starts after approval.", ur: "آپ کا نمبر زیر جائزہ ہے؛ منظوری کے بعد ٹرائل شروع ہوگا۔" },
  PROJECT_OS_TRIAL_IDENTITY_REJECTED: { ar: "تعذّر قبول هذا الرقم للتجربة. تواصل مع فريق داشيو من الدعم.", en: "This number could not be accepted for a trial. Contact the DASHIO team from Support.", ur: "یہ نمبر ٹرائل کے لیے قبول نہ ہو سکا۔ سپورٹ سے رابطہ کریں۔" },
  PROJECT_OS_TRIAL_PREVIEW_ONLY: { ar: "التجربة للمعاينة فقط. التصدير والتنزيل والمشاركة تُفتح بعد الشراء.", en: "The trial is preview only. Export, download and sharing open after purchase.", ur: "ٹرائل صرف جھلک کے لیے ہے۔ ایکسپورٹ، ڈاؤن لوڈ اور شیئرنگ خریداری کے بعد کھلتے ہیں۔" },
  PROJECT_OS_TRIAL_RESULT_LIMIT: { ar: "استعملت التجربة كل ملفاتها (25 ملفاً). النتائج مقفلة حتى الشراء، ولم يُخصم شيء.", en: "The trial has used all its files (25). Results are locked until purchase, and nothing was charged.", ur: "ٹرائل نے اپنی سب فائلیں (25) استعمال کر لیں۔ نتائج خریداری تک بند ہیں، اور کچھ نہیں کاٹا گیا۔" },
  PROJECT_OS_TRIAL_EXPIRED: { ar: "انتهت التجربة. النتائج مقفلة حتى الشراء، ولم يُخصم شيء.", en: "The trial has ended. Results are locked until purchase, and nothing was charged.", ur: "ٹرائل ختم ہو گیا۔ نتائج خریداری تک بند ہیں، اور کچھ نہیں کاٹا گیا۔" },
  PROJECT_OS_TRIAL_ALREADY_USED: { ar: "استُعملت تجربة هذه الأداة من حساب آخر لنفس الشخص.", en: "This tool's trial was already used from another account of the same person.", ur: "اس ٹول کا ٹرائل اسی شخص کے دوسرے اکاؤنٹ سے استعمال ہو چکا ہے۔" },
  PROJECT_OS_PRODUCT_NOT_PURCHASED: { ar: "هذه العملية تحتاج شراء الأداة.", en: "This operation needs the tool to be bought.", ur: "اس عمل کے لیے ٹول خریدنا ضروری ہے۔" },
  PROJECT_OS_CAMPAIGN_AUDIENCE_REQUIRED: { ar: "اختر مشتري أداة واحدة على الأقل.", en: "Choose the buyers of at least one tool.", ur: "کم از کم ایک ٹول کے خریدار چنیں۔" },
  PROJECT_OS_CAMPAIGN_ITEMS_INVALID: { ar: "اختر منتجاً واحداً على الأقل من المتجر.", en: "Choose at least one product from the store.", ur: "اسٹور سے کم از کم ایک پروڈکٹ چنیں۔" },
  PROJECT_OS_CAMPAIGN_NO_RECIPIENTS: { ar: "لا أحد يستقبل هذه الدعوة: لا مشتري وافق على الرسائل، أو يملك كل ما تعرضه.", en: "Nobody receives this invitation: no buyer agreed to messages, or they already own everything it offers.", ur: "یہ دعوت کسی کو نہیں جاتی: کسی خریدار نے پیغامات کی اجازت نہیں دی، یا ان کے پاس سب کچھ پہلے سے ہے۔" },
  PROJECT_OS_CAMPAIGN_TEXT_REQUIRED: { ar: "اكتب العنوان والنص بالعربية والإنجليزية.", en: "Write the subject and the message in Arabic and in English.", ur: "عنوان اور پیغام عربی اور انگریزی میں لکھیں۔" },
  PROJECT_OS_MAIL_NOT_CONFIGURED: { ar: "البريد غير مهيأ على هذا الخادم، فلم يُرسل شيء.", en: "Mail is not set up on this server, so nothing was sent.", ur: "اس سرور پر میل ترتیب نہیں، اس لیے کچھ نہیں بھیجا گیا۔" },
  PROJECT_OS_OFFER_ALREADY_USED: { ar: "استعملت هذا العرض من قبل. العرض مرة واحدة لكل شخص.", en: "You already used this offer. It is once per person.", ur: "آپ یہ پیشکش پہلے استعمال کر چکے ہیں۔ یہ ہر شخص کے لیے ایک بار ہے۔" },
  PROJECT_OS_OFFER_CODE_INVALID: { ar: "رمز العرض من 3 إلى 40 حرفاً إنجليزياً أو رقماً أو شرطة.", en: "An offer code is 3 to 40 letters, digits or dashes.", ur: "پیشکش کوڈ 3 سے 40 حروف، اعداد یا ڈیش ہوتا ہے۔" },
  PROJECT_OS_OFFER_CODE_TAKEN: { ar: "هذا الرمز مستعمل في عرض آخر.", en: "Another offer already uses this code.", ur: "یہ کوڈ کسی دوسری پیشکش میں استعمال ہو رہا ہے۔" },
  PROJECT_OS_OFFER_DATES_INVALID: { ar: "نهاية العرض يجب أن تكون بعد بدايته.", en: "The offer must end after it starts.", ur: "پیشکش شروع ہونے کے بعد ختم ہونی چاہیے۔" },
  PROJECT_OS_OFFER_FULL: { ar: "اكتمل عدد المستفيدين من هذا العرض. السعر المعروض الآن بلا العرض.", en: "This offer has reached its number of people. The price shown now is without it.", ur: "یہ پیشکش اپنی تعداد تک پہنچ گئی۔ اب دکھائی گئی قیمت اس کے بغیر ہے۔" },
  PROJECT_OS_OFFER_ITEMS_REQUIRED: { ar: "اختر منتجاً واحداً على الأقل للعرض.", en: "Choose at least one product for the offer.", ur: "پیشکش کے لیے کم از کم ایک پروڈکٹ چنیں۔" },
  PROJECT_OS_OFFER_ITEM_UNKNOWN: { ar: "أحد المنتجات المختارة ليس في المتجر.", en: "One of the chosen products is not in the store.", ur: "چنی گئی ایک پروڈکٹ اسٹور میں نہیں۔" },
  PROJECT_OS_OFFER_NOT_FOUND: { ar: "هذا العرض غير موجود.", en: "This offer does not exist.", ur: "یہ پیشکش موجود نہیں۔" },
  PROJECT_OS_OFFER_PEOPLE_BELOW_USED: { ar: "لا يقل عدد الأشخاص عن من استفاد منه فعلاً.", en: "The number of people cannot go below those who already used it.", ur: "افراد کی تعداد استعمال کرنے والوں سے کم نہیں ہو سکتی۔" },
  PROJECT_OS_OFFER_PEOPLE_INVALID: { ar: "عدد الأشخاص رقم صحيح أكبر من صفر.", en: "The number of people is a whole number above zero.", ur: "افراد کی تعداد صفر سے بڑا مکمل عدد ہے۔" },
  PROJECT_OS_OFFER_TITLE_REQUIRED: { ar: "اكتب اسم العرض بالعربية والإنجليزية.", en: "Write the offer's name in Arabic and in English.", ur: "پیشکش کا نام عربی اور انگریزی میں لکھیں۔" },
  PROJECT_OS_OFFER_VALUE_INVALID: { ar: "الخصم أكبر من صفر، والنسبة لا تزيد على 100%.", en: "The discount is above zero, and a percentage is at most 100%.", ur: "رعایت صفر سے زیادہ ہو، اور فیصد 100% سے زیادہ نہیں۔" },
  // the owner's free-access codes (server/storeAccessCodes.ts)
  PROJECT_OS_ACCESS_CODE_WRONG: { ar: "هذا الكود غير صحيح. انسخه كما وصلك وجرّب مرة أخرى.", en: "This code is not right. Copy it as you received it and try again.", ur: "یہ کوڈ درست نہیں۔ جیسا ملا ویسا ہی کاپی کر کے دوبارہ کوشش کریں۔" },
  PROJECT_OS_ACCESS_CODE_TOO_MANY: { ar: "محاولات كثيرة. انتظر عشر دقائق ثم جرّب.", en: "Too many tries. Wait ten minutes, then try again.", ur: "بہت زیادہ کوششیں۔ دس منٹ انتظار کر کے کوشش کریں۔" },
  PROJECT_OS_ACCESS_CODE_USED_BY_YOU: { ar: "استعملت هذا الكود من قبل. الكود مرة واحدة لكل شخص.", en: "You already used this code. It works once per person.", ur: "آپ یہ کوڈ پہلے استعمال کر چکے ہیں۔ یہ ہر شخص کے لیے ایک بار ہے۔" },
  PROJECT_OS_ACCESS_CODE_STOPPED: { ar: "أوقف المتجر هذا الكود.", en: "The store has stopped this code.", ur: "اسٹور نے یہ کوڈ بند کر دیا ہے۔" },
  PROJECT_OS_ACCESS_CODE_EXPIRED: { ar: "انتهى موعد استعمال هذا الكود.", en: "This code's last day has passed.", ur: "اس کوڈ کی آخری تاریخ گزر چکی ہے۔" },
  PROJECT_OS_ACCESS_CODE_FULL: { ar: "اكتمل عدد من يستعملون هذا الكود.", en: "This code has reached its number of people.", ur: "یہ کوڈ اپنی تعداد تک پہنچ چکا ہے۔" },
  PROJECT_OS_ACCESS_ALREADY_OPEN: { ar: "هذه الأداة مفتوحة لك الآن. لم يُستهلك الكود، فاستعمله بعد أن تنتهي مدتك.", en: "This tool is already open for you. The code was not used up: use it after your period ends.", ur: "یہ ٹول آپ کے لیے پہلے سے کھلا ہے۔ کوڈ خرچ نہیں ہوا، اپنی مدت ختم ہونے پر استعمال کریں۔" },
  PROJECT_OS_ACCESS_CODE_NOT_FOUND: { ar: "هذا الكود غير موجود في قائمتك.", en: "This code is not in your list.", ur: "یہ کوڈ آپ کی فہرست میں نہیں۔" },
  PROJECT_OS_ACCESS_CODE_UNREADABLE: { ar: "تعذّر عرض هذا الكود. أوقفه وأنشئ كوداً جديداً.", en: "This code cannot be shown. Stop it and make a new one.", ur: "یہ کوڈ دکھایا نہیں جا سکتا۔ اسے بند کر کے نیا بنائیں۔" },
  PROJECT_OS_ACCESS_CODE_PRODUCT: { ar: "اختر أداة من متجر داشيو.", en: "Choose a tool from the DASHIO store.", ur: "داشیو اسٹور سے ایک ٹول چنیں۔" },
  PROJECT_OS_ACCESS_CODE_LENGTH: { ar: "المدة من يوم إلى 366 يوماً، أو من شهر إلى 24 شهراً.", en: "The length is 1 to 366 days, or 1 to 24 months.", ur: "مدت 1 سے 366 دن، یا 1 سے 24 ماہ۔" },
  PROJECT_OS_ACCESS_CODE_PEOPLE: { ar: "عدد الأشخاص من 1 إلى 1000.", en: "The number of people is 1 to 1000.", ur: "افراد کی تعداد 1 سے 1000۔" },
  PROJECT_OS_ACCESS_CODE_DATE: { ar: "اختر آخر يوم لاستعمال الكود بعد اليوم وخلال سنة.", en: "Choose a last day for the code after today and within a year.", ur: "کوڈ کی آخری تاریخ آج کے بعد اور ایک سال کے اندر چنیں۔" },
  PROJECT_OS_STORE_ADMIN_REQUIRED: { ar: "هذه الشاشة لمالك المتجر وحده.", en: "This screen is for the store owner only.", ur: "یہ اسکرین صرف اسٹور کے مالک کے لیے ہے۔" },
  // the marketing worker publishing for its customer (server/storePublishing.ts)
  PROJECT_OS_PUBLISHING_OFF: { ar: "النشر من هنا لم يُفتح بعد.", en: "Publishing from here is not open yet.", ur: "یہاں سے پوسٹ کرنا ابھی شروع نہیں ہوا۔" },
  PROJECT_OS_PUBLISHING_NOT_YOURS: { ar: "هذه الصفحة لمشتركي مغناطيس في شهرهم المدفوع.", en: "This page is for Magnet subscribers during their paid month.", ur: "یہ صفحہ مقناطیس کے سبسکرائبرز کے لیے ان کے ادا شدہ مہینے میں ہے۔" },
  PROJECT_OS_PUBLISHING_APP_NOT_PAID: { ar: "هذا التطبيق ليس في اشتراكك. اشترك فيه أولاً، ثم اربط حسابك.", en: "This app is not in your subscription. Subscribe to it first, then link your account.", ur: "یہ ایپ آپ کی سبسکرپشن میں نہیں۔ پہلے اسے سبسکرائب کریں، پھر اکاؤنٹ منسلک کریں۔" },
  PROJECT_OS_PUBLISHING_AFTER_MONTH: { ar: "موعد المنشور بعد نهاية شهرك المدفوع. اختر موعداً قبلها، أو جدّد اشتراكك.", en: "This post's time is after your paid month ends. Choose an earlier time, or renew.", ur: "اس پوسٹ کا وقت آپ کے ادا شدہ مہینے کے بعد ہے۔ پہلے کا وقت چنیں یا تجدید کریں۔" },
  PROJECT_OS_SERVICE_APPS_REQUIRED: { ar: "اختر التطبيقات التي دفع لها العميل، بالعدد الذي في الباقة.", en: "Choose the apps this order pays for, as many as its package has.", ur: "وہ ایپس چنیں جن کے لیے یہ آرڈر ہے، پیکج کی تعداد کے مطابق۔" },
  PROJECT_OS_PUBLISHING_ALREADY_LINKED: { ar: "الحساب مربوط بالفعل.", en: "This account is already linked.", ur: "یہ اکاؤنٹ پہلے سے منسلک ہے۔" },
  PROJECT_OS_PUBLISHING_NO_POST: { ar: "لم نجد هذا المنشور.", en: "We could not find this post.", ur: "یہ پوسٹ نہیں ملی۔" },
  PROJECT_OS_PUBLISHING_NO_CUSTOMER: { ar: "لا يوجد عميل بهذا البريد.", en: "There is no customer with this e-mail.", ur: "اس ای میل سے کوئی گاہک نہیں ہے۔" },
  PROJECT_OS_PUBLISHING_PICTURE: { ar: "الصورة غير صالحة. نقبل JPG أو PNG حتى 4 ميجابايت.", en: "This picture can't be used. Use a JPG or PNG up to 4 MB.", ur: "یہ تصویر استعمال نہیں ہو سکتی۔ 4 MB تک JPG یا PNG استعمال کریں۔" },
  PROJECT_OS_PUBLISHING_PICTURE_SHAPE: { ar: "إنستغرام يقص صورة بهذا الطول. استعمل صورة بمقاس 4:5.", en: "Instagram would cut a picture this tall. Use a 4:5 picture.", ur: "انسٹاگرام اتنی لمبی تصویر کاٹ دے گا۔ 4:5 کی تصویر استعمال کریں۔" },
  PROJECT_OS_PUBLISHING_TIME_PASSED: { ar: "فات موعد هذا المنشور. اختر موعداً جديداً ثم وافق.", en: "This post's time has passed. Choose a new time, then approve.", ur: "اس پوسٹ کا وقت گزر گیا۔ نیا وقت چنیں، پھر منظور کریں۔" },
  PROJECT_OS_PUBLISHING_TIME_FAR: { ar: "اختر موعداً خلال 60 يوماً.", en: "Choose a time within 60 days.", ur: "60 دن کے اندر کا وقت چنیں۔" },
  PROJECT_OS_PUBLISHING_VIDEO: { ar: "الفيديو غير صالح. نقبل ملف MP4 حتى 50 ميجابايت.", en: "This video can't be used. Use an MP4 file up to 50 MB.", ur: "یہ ویڈیو استعمال نہیں ہو سکتی۔ 50 MB تک MP4 فائل استعمال کریں۔" },
  PROJECT_OS_PUBLISHING_CHOOSE_KIDS: { ar: "اختر هل الفيديو موجّه للأطفال، ثم وافق.", en: "Say whether the video is made for children, then approve.", ur: "بتائیں کہ ویڈیو بچوں کے لیے ہے یا نہیں، پھر منظور کریں۔" },
  PROJECT_OS_PUBLISHING_CHOOSE_AUDIENCE: { ar: "اختر من يرى المنشور على تيك توك، ثم وافق.", en: "Choose who can see the post on TikTok, then approve.", ur: "چنیں کہ ٹک ٹاک پر پوسٹ کون دیکھے، پھر منظور کریں۔" },
  PROJECT_OS_PUBLISHING_CHANGED: { ar: "تغيّر المنشور بعد أن رأيته. راجعه ثم وافق.", en: "The post changed after you saw it. Check it, then approve.", ur: "آپ کے دیکھنے کے بعد پوسٹ بدل گئی۔ دیکھ کر منظور کریں۔" },
  PROJECT_OS_PUBLISHING_JOIN_INSTAGRAM: { ar: "اربط حسابك على إنستغرام أولاً.", en: "Link your Instagram account first.", ur: "پہلے اپنا انسٹاگرام اکاؤنٹ منسلک کریں۔" },
  PROJECT_OS_PUBLISHING_JOIN_TIKTOK: { ar: "اربط حسابك على تيك توك أولاً.", en: "Link your TikTok account first.", ur: "پہلے اپنا ٹک ٹاک اکاؤنٹ منسلک کریں۔" },
  PROJECT_OS_PUBLISHING_JOIN_FACEBOOK: { ar: "اربط صفحتك على فيسبوك أولاً.", en: "Link your Facebook Page first.", ur: "پہلے اپنا فیس بک پیج منسلک کریں۔" },
  PROJECT_OS_PUBLISHING_JOIN_YOUTUBE: { ar: "اربط قناتك على يوتيوب أولاً.", en: "Link your YouTube channel first.", ur: "پہلے اپنا یوٹیوب چینل منسلک کریں۔" },
  PROJECT_OS_PUBLISHING_BUSY: { ar: "المنشور في طريقه الآن. أعد المحاولة بعد خمس دقائق.", en: "The post is being handed over now. Try again in five minutes.", ur: "پوسٹ ابھی بھیجی جا رہی ہے۔ پانچ منٹ بعد دوبارہ کوشش کریں۔" },
  PROJECT_OS_PUBLISHING_ALREADY_OUT: { ar: "نُشر المنشور، فلا يمكن إيقافه من هنا. يمكنك حذفه من حسابك.", en: "The post is already out, so it can't be stopped here. You can delete it on your account.", ur: "پوسٹ شائع ہو چکی ہے، یہاں سے نہیں رک سکتی۔ آپ اسے اپنے اکاؤنٹ سے حذف کر سکتے ہیں۔" },
  PROJECT_OS_PUBLISHING_TRY_AGAIN: { ar: "خدمة النشر لم ترد. أعد المحاولة بعد دقيقة.", en: "The publishing service did not answer. Try again in a minute.", ur: "پوسٹ کرنے والی سروس نے جواب نہیں دیا۔ ایک منٹ بعد دوبارہ کوشش کریں۔" },
  PROJECT_OS_PUBLISHING_OUR_SIDE: { ar: "تعطل النشر من عندنا، وليس من حسابك. وصلنا الخبر ونصلحه.", en: "Publishing is down on our side, not your account. We know and are fixing it.", ur: "پوسٹ کرنا ہماری طرف سے رکا ہے، آپ کے اکاؤنٹ سے نہیں۔ ہمیں خبر ہے اور ٹھیک کر رہے ہیں۔" },
  PROJECT_OS_STORE_CODE_INVALID: { ar: "رمز منتج غير صالح.", en: "A product code is not valid.", ur: "پروڈکٹ کوڈ درست نہیں۔" },
  PROJECT_OS_STORE_SELLER_NOT_SET: { ar: "الدفع بالبطاقة غير متاح الآن: لم تُكتمل بيانات البائع التي تُطبع على الفاتورة الضريبية.", en: "Card payment is not available now: the seller's details printed on the tax invoice are not complete.", ur: "کارڈ سے ادائیگی ابھی دستیاب نہیں: ٹیکس انوائس پر چھپنے والی فروخت کنندہ کی تفصیلات مکمل نہیں۔" },
  PROJECT_OS_STORE_INVOICE_NOT_FOUND: { ar: "لم نجد هذه الفاتورة في حسابك.", en: "This invoice is not in your account.", ur: "یہ انوائس آپ کے اکاؤنٹ میں نہیں ملی۔" },
  PROJECT_OS_MOYASAR_RECORD_FAILED: { ar: "تعذّر تسجيل إشعار الدفع الآن، وسيعيد Moyasar إرساله.", en: "The payment notice could not be recorded now; Moyasar will send it again.", ur: "ادائیگی کی اطلاع ابھی درج نہیں ہو سکی؛ Moyasar اسے دوبارہ بھیجے گا۔" },
  PROJECT_OS_SERVICE_PAYMENTS_OFF: { ar: "دفع الخدمات من المتجر غير مفعّل بعد.", en: "Paying for services in the store is not switched on yet.", ur: "اسٹور میں خدمات کی ادائیگی ابھی فعال نہیں۔" },
  PROJECT_OS_SERVICE_SCOPE_REQUIRED: { ar: "اكتب نطاق العمل المتفق عليه (10 أحرف على الأقل).", en: "Write the agreed scope of work (at least 10 characters).", ur: "طے شدہ کام کا دائرہ لکھیں (کم از کم 10 حروف)۔" },
  PROJECT_OS_SERVICE_SPEED_INVALID: { ar: "اختر سرعة التنفيذ: عادي أو مستعجل.", en: "Choose the speed: normal or urgent.", ur: "رفتار منتخب کریں: عام یا فوری۔" },
  PROJECT_OS_SERVICE_LAUNCH_ENDED: { ar: "انتهت أماكن هذا العرض، فلم يعد يُطلب.", en: "This offer's places are taken, so it can no longer be ordered.", ur: "اس پیشکش کی جگہیں پوری ہو چکی ہیں، اس لیے اب اسے آرڈر نہیں کیا جا سکتا۔" },
  PROJECT_OS_SERVICE_NO_URGENT: { ar: "هذه الخدمة بسعر واحد وسرعة واحدة، فلا تُطلب مستعجلة.", en: "This service has one price and one speed, so it cannot be ordered urgent.", ur: "اس سروس کی ایک ہی قیمت اور ایک ہی رفتار ہے، اس لیے اسے فوری آرڈر نہیں کیا جا سکتا۔" },
  PROJECT_OS_SERVICE_DELIVERY_DATE_INVALID: { ar: "موعد التسليم يجب أن يكون اليوم أو بعده.", en: "The delivery date must be today or later.", ur: "ترسیل کی تاریخ آج یا اس کے بعد ہونی چاہیے۔" },
  PROJECT_OS_SERVICE_NOT_FOUND: { ar: "هذه ليست خدمة في المتجر.", en: "This is not a service in the store.", ur: "یہ اسٹور میں کوئی خدمت نہیں۔" },
  PROJECT_OS_SERVICE_PRICE_FIXED: { ar: "لهذه الخدمة سعر في المتجر، فلا يُكتب لها عرض سعر.", en: "This service has a store price, so no quote is typed for it.", ur: "اس خدمت کی اسٹور میں قیمت ہے، اس لیے کوٹیشن نہیں لکھی جاتی۔" },
  PROJECT_OS_SERVICE_QUOTE_REQUIRED: { ar: "اكتب عرض السعر المتفق عليه قبل الضريبة.", en: "Type the agreed quote before VAT.", ur: "ٹیکس سے پہلے طے شدہ کوٹیشن لکھیں۔" },
  PROJECT_OS_SERVICE_BUYER_NOT_FOUND: { ar: "لا حساب بهذا البريد. اطلب من المشتري أن يسجّل الدخول مرة أولاً.", en: "No account has this e-mail. Ask the buyer to sign in once first.", ur: "اس ای میل کا کوئی اکاؤنٹ نہیں۔ خریدار سے پہلے ایک بار سائن ان کرنے کو کہیں۔" },
  PROJECT_OS_SERVICE_ORDER_NOT_FOUND: { ar: "لم نجد طلب الخدمة هذا في حسابك.", en: "We could not find this service order in your account.", ur: "یہ خدمت کا آرڈر آپ کے اکاؤنٹ میں نہیں ملا۔" },
  PROJECT_OS_SERVICE_ORDER_NOT_PAYABLE: { ar: "هذا الطلب مدفوع أو موقوف، فلا يُدفع مرة أخرى.", en: "This order is paid or stopped, so it cannot be paid again.", ur: "یہ آرڈر ادا شدہ یا روکا ہوا ہے، دوبارہ ادا نہیں ہو سکتا۔" },
  PROJECT_OS_SERVICE_ORDER_NOT_CANCELLABLE: { ar: "لا يوقف إلا طلب لم يُدفع. الطلب المدفوع يُسترد من لوحة ميسر.", en: "Only an unpaid order can be stopped. A paid one is refunded from Moyasar's dashboard.", ur: "صرف غیر ادا شدہ آرڈر روکا جا سکتا ہے۔ ادا شدہ کی واپسی میسر کے ڈیش بورڈ سے ہوتی ہے۔" },
  PROJECT_OS_SERVICE_TRANSFER_OFF: { ar: "التحويل البنكي انتهى بتفعيل الدفع عبر ميسر.", en: "Bank transfer ended when payment through Moyasar opened.", ur: "میسر کے ذریعے ادائیگی کھلنے پر بینک ٹرانسفر ختم ہو گیا۔" },
  PROJECT_OS_SERVICE_TRANSFER_NAME_REQUIRED: { ar: "اكتب اسم صاحب الحساب واسم البنك.", en: "Type the account holder's name and the bank's name.", ur: "اکاؤنٹ ہولڈر اور بینک کا نام لکھیں۔" },
  PROJECT_OS_SERVICE_TRANSFER_IBAN_INVALID: { ar: "رقم الآيبان غير صحيح. تأكد منه: يبدأ بـ SA ويليه 22 رقماً.", en: "The IBAN is not valid. Check it: SA followed by 22 digits.", ur: "IBAN درست نہیں۔ SA کے بعد 22 ہندسے ہونے چاہئیں۔" },
  PROJECT_OS_SERVICE_TRANSFER_REF_REQUIRED: { ar: "اكتب مرجع التحويل من كشف حسابك.", en: "Type the transfer's reference from your bank statement.", ur: "اپنے بینک اسٹیٹمنٹ سے ٹرانسفر کا حوالہ لکھیں۔" },
  PROJECT_OS_MOYASAR_NOT_CONFIGURED: { ar: "الدفع بالبطاقة غير متاح الآن. استعمل طريقة الدفع الظاهرة في صفحة المنتج.", en: "Card payment is not available now. Use the way to pay shown on the product page.", ur: "کارڈ سے ادائیگی ابھی دستیاب نہیں۔ پروڈکٹ صفحے پر دکھایا گیا طریقہ استعمال کریں۔" },
  PROJECT_OS_MOYASAR_AMOUNT_TOO_SMALL: { ar: "المبلغ أقل من الحد الأدنى للدفع بالبطاقة (ريال واحد).", en: "The amount is below the card payment minimum (1 SAR).", ur: "رقم کارڈ ادائیگی کی کم از کم حد (1 ریال) سے کم ہے۔" },
  PROJECT_OS_MOYASAR_INTENT_NOT_FOUND: { ar: "لم نجد طلب الدفع هذا في حسابك.", en: "We could not find this payment in your account.", ur: "یہ ادائیگی آپ کے اکاؤنٹ میں نہیں ملی۔" },
  PROJECT_OS_STORE_NOT_SELF_SERVE: { ar: "هذه خدمة تُطلب من الفريق ولا تُشترى مباشرة.", en: "This service is requested from the team, not bought directly.", ur: "یہ سروس ٹیم سے طلب کی جاتی ہے، براہ راست نہیں خریدی جاتی۔" },
  PROJECT_OS_STORE_PRICE_INVALID: { ar: "السعر رقم بالهللات أكبر من صفر.", en: "The price is an amount above zero.", ur: "قیمت صفر سے زیادہ رقم ہو۔" },
  PROJECT_OS_STORE_PRICE_NOT_FOUND: { ar: "هذا المنتج غير موجود في المتجر.", en: "This product is not in the store.", ur: "یہ پروڈکٹ اسٹور میں نہیں۔" },
  PROJECT_OS_STORE_QUOTE_ONLY: { ar: "هذا المنتج بعرض سعر، تواصل معنا.", en: "This product is on quote. Contact us.", ur: "یہ پروڈکٹ قیمت پر بات سے ہے۔ ہم سے رابطہ کریں۔" },
  PROJECT_OS_STORE_BUYER_NOT_FOUND: { ar: "لا يوجد حساب داشيو واحد بهذا البريد. تأكد من البريد الذي سجّل به العميل.", en: "There is no single DASHIO account with this e-mail. Check the e-mail the customer signed in with.", ur: "اس ای میل سے داشیو کا ایک اکاؤنٹ نہیں ملا۔ گاہک کی سائن اِن ای میل دیکھیں۔" },
  PROJECT_OS_STORE_TRANSFER_REF_INVALID: { ar: "مرجع التحويل من 4 إلى 40 حرفاً إنجليزياً أو رقماً أو شرطة.", en: "The transfer reference is 4 to 40 letters, digits or dashes.", ur: "منتقلی کا حوالہ 4 سے 40 حروف، اعداد یا ڈیش ہو۔" },
  PROJECT_OS_STORE_TRANSFER_ALREADY_RECORDED: { ar: "هذا التحويل مسجّل من قبل، ولم يُسجَّل مرة ثانية.", en: "This transfer is already recorded; nothing was recorded twice.", ur: "یہ منتقلی پہلے سے درج ہے؛ دوبارہ درج نہیں ہوئی۔" },
  PROJECT_OS_STORE_LEAD_TOO_MANY: { ar: "أرسلت طلبات كثيرة في وقت قصير. حاول بعد عشر دقائق.", en: "Too many requests in a short time. Try again in ten minutes.", ur: "کم وقت میں بہت زیادہ درخواستیں۔ دس منٹ بعد کوشش کریں۔" },
  PROJECT_OS_STORE_LEAD_BAD_PHONE: { ar: "اكتب رقم جوال صحيحاً، مثل 05xxxxxxxx.", en: "Enter a valid mobile number, such as 05xxxxxxxx.", ur: "درست موبائل نمبر لکھیں، جیسے 05xxxxxxxx۔" },
  PROJECT_OS_STORE_SAMPLE_CLOSED: { ar: "انتهى عرض العينة المجانية. يمكنك طلب الخدمة بسعرها.", en: "The free sample offer has ended. You can order the service at its price.", ur: "مفت نمونے کی پیشکش ختم ہو گئی۔ آپ سروس اس کی قیمت پر منگوا سکتے ہیں۔" },
  PROJECT_OS_STORE_LEAD_NOT_SENT: { ar: "لم يصل طلبك الآن. راسلنا على TikTok ‎@dashio.sa ونرد عليك.", en: "Your request did not go through just now. Message us on TikTok @dashio.sa and we will reply.", ur: "آپ کی درخواست ابھی نہیں پہنچی۔ TikTok پر ‎@dashio.sa کو پیغام بھیجیں۔" },
  PROJECT_OS_TEST_PAYMENT_DISABLED: { ar: "الدفع التجريبي غير متاح في هذه البيئة.", en: "Test payment is not available in this environment.", ur: "اس ماحول میں ٹیسٹ ادائیگی دستیاب نہیں۔" },
  PROJECT_OS_PROFILE_IMAGE_INVALID: {
    ar: "الملف ليس صورة PNG أو JPEG أو WebP سليمة.",
    en: "The file is not a valid PNG, JPEG or WebP picture.",
    ur: "فائل درست PNG، JPEG یا WebP تصویر نہیں ہے۔",
  },
  PROJECT_OS_PROFILE_IMAGE_TOO_LARGE: {
    ar: "الصورة أكبر من 150 كيلوبايت. اختر صورة أصغر.",
    en: "The picture is larger than 150 KB. Choose a smaller one.",
    ur: "تصویر 150 KB سے بڑی ہے۔ چھوٹی تصویر چنیں۔",
  },
  PROJECT_OS_PROJECT_PROFILE_CONFLICT: {
    ar: "حفظ شخص آخر هذه البيانات في اللحظة نفسها. أعد تحميل الصفحة ثم احفظ من جديد.",
    en: "Someone else saved this at the same moment. Reload the page and save again.",
    ur: "کسی اور نے اسی لمحے یہ محفوظ کیا۔ صفحہ دوبارہ لوڈ کریں اور پھر محفوظ کریں۔",
  },
  PROJECT_OS_REFERENCE_NAME_MISSING: {
    ar: "الاسم مطلوب. اكتب اسم الدور أو نوع المعدة ثم احفظ.",
    en: "A name is required. Enter the role name or the equipment type, then save.",
    ur: "نام ضروری ہے۔ کردار کا نام یا مشینری کی قسم لکھیں، پھر محفوظ کریں۔",
  },
  PROJECT_OS_LABOUR_ROLE_EXISTS: {
    ar: "في هذا المشروع دور عمالة بالاسم نفسه. اختر اسمًا آخر أو عدّل الدور الموجود.",
    en: "This project already has a labour role with the same name. Choose another name or edit the existing role.",
    ur: "اس پروجیکٹ میں اسی نام کا مزدور کردار پہلے سے موجود ہے۔ کوئی اور نام چنیں یا موجودہ کردار میں ترمیم کریں۔",
  },
  PROJECT_OS_LABOUR_ROLE_NOT_FOUND: {
    ar: "دور العمالة المطلوب غير موجود في هذا المشروع.",
    en: "The requested labour role was not found in this project.",
    ur: "مطلوبہ مزدور کردار اس پروجیکٹ میں نہیں ملا۔",
  },
  PROJECT_OS_EQUIPMENT_PLATE_EXISTS: {
    ar: "رقم اللوحة أو المقاس مسجّل لمعدة أخرى في هذا المشروع.",
    en: "This plate number or size is already registered to another machine on this project.",
    ur: "یہ پلیٹ نمبر یا سائز اس پروجیکٹ میں کسی اور مشین کے نام درج ہے۔",
  },
  PROJECT_OS_EQUIPMENT_NOT_FOUND: {
    ar: "المعدة المطلوبة غير موجودة في هذا المشروع.",
    en: "The requested equipment was not found in this project.",
    ur: "مطلوبہ مشینری اس پروجیکٹ میں نہیں ملی۔",
  },
  PROJECT_OS_EQUIPMENT_OWNER_NOT_ON_PROJECT: {
    ar: "مالك المعدة يجب أن يكون شركة مسجّلة في هذا المشروع. أضف الشركة إلى المشروع أولًا.",
    en: "The equipment owner must be a company registered on this project. Add the company to the project first.",
    ur: "مشینری کا مالک اس پروجیکٹ میں درج کمپنی ہونا چاہیے۔ پہلے کمپنی کو پروجیکٹ میں شامل کریں۔",
  },
  PROJECT_OS_SITE_ACTIVITY_QUANTITY_REQUIRED: {
    ar: "النشاط المقيس بالمتر الطولي أو المربع أو بالقطعة يحتاج كميته الكلية، وهي أكبر من صفر.",
    en: "An activity measured in linear metres, square metres or pieces needs its total quantity, greater than zero.",
    ur: "میٹر، مربع میٹر یا عدد میں ناپی جانے والی سرگرمی کے لیے کل مقدار ضروری ہے، جو صفر سے زیادہ ہو۔",
  },
  PROJECT_OS_PROJECT_APPROVER_NOT_ON_PROJECT: {
    ar: "لا يمكن إسناد خطوة الاعتماد إلى شخص بلا دور في هذا المشروع. أضِفه إلى المشروع بدور أولًا.",
    en: "An approval step cannot be given to someone with no role on this project. Add them to the project with a role first.",
    ur: "منظوری کا مرحلہ ایسے شخص کو نہیں دیا جا سکتا جس کا اس پروجیکٹ میں کوئی کردار نہ ہو۔ پہلے انہیں کسی کردار کے ساتھ پروجیکٹ میں شامل کریں۔",
  },
  PROJECT_OS_WBS_SCOPE_MISMATCH: {
    ar: "بند WBS المحدد لا يتبع للمشروع المطلوب.",
    en: "The selected WBS item does not belong to the requested project.",
    ur: "منتخب کردہ WBS آئٹم مطلوبہ پروجیکٹ سے تعلق نہیں رکھتا۔",
  },
  PROJECT_OS_ACTIVITY_SCHEDULE_INVALID: {
    ar: "لا يمكن أن يسبق تاريخ نهاية النشاط تاريخ بدايته المخطط.",
    en: "An activity's planned finish date cannot be earlier than its planned start date.",
    ur: "کسی سرگرمی کی منصوبہ بند اختتامی تاریخ اس کی منصوبہ بند ابتدائی تاریخ سے پہلے نہیں ہو سکتی۔",
  },
  PROJECT_OS_SELF_PRIVILEGE_CHANGE_FORBIDDEN: {
    ar: "لا يمكنك تعديل عضويتك أو امتيازاتك من خلال هذا المسار.",
    en: "You cannot change your own membership or privileges through this path.",
    ur: "آپ اس راستے سے اپنی رکنیت یا اپنی صلاحیتیں تبدیل نہیں کر سکتے۔",
  },
  PROJECT_OS_MEMBERSHIP_STATUS_TRANSITION_INVALID: {
    ar: "انتقال حالة العضوية المطلوب غير مسموح.",
    en: "The requested membership status transition is not allowed.",
    ur: "رکنیت کی درخواست کردہ حیثیت کی تبدیلی کی اجازت نہیں ہے۔",
  },
  PROJECT_OS_LAST_TENANT_OWNER_DEACTIVATION_FORBIDDEN: {
    ar: "لا يمكن تعطيل آخر مالك نشط للمؤسسة.",
    en: "The last active tenant owner cannot be deactivated.",
    ur: "آخری فعال کمپنی مالک کو غیر فعال نہیں کیا جا سکتا۔",
  },
  PROJECT_OS_INVALID_SCOPE: {
    ar: "حدد نطاقًا صالحًا للدور المطلوب إسناده.",
    en: "Select a valid scope for the role assignment.",
    ur: "کردار کی تفویض کے لیے درست دائرہ منتخب کریں۔",
  },
  PROJECT_OS_USER_NOT_FOUND: {
    ar: "لا يمكن العثور على المستخدم المحدد.",
    en: "The selected user could not be found.",
    ur: "منتخب کردہ صارف نہیں ملا۔",
  },
  PROJECT_OS_ROLE_NOT_FOUND: {
    ar: "الدور المحدد غير متاح ضمن هذه الشركة.",
    en: "The selected role is not available in this organization.",
    ur: "منتخب کردہ کردار اس تنظیم میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_ROLE_CODE_EXISTS: {
    ar: "رمز الدور مستخدم بالفعل ضمن هذه الشركة.",
    en: "This role code is already in use in this organization.",
    ur: "یہ کردار کا کوڈ اس تنظیم میں پہلے ہی استعمال ہو رہا ہے۔",
  },
  PROJECT_OS_INVALID_ROLE_PERMISSIONS: {
    ar: "يجب أن تنتمي جميع الصلاحيات المختارة إلى منتج الدور المحدد وأن تكون موجودة في الكتالوج.",
    en: "Every selected permission must exist in the catalog and belong to the selected role product.",
    ur: "منتخب کردہ ہر صلاحیت کیٹلاگ میں موجود ہونی چاہیے اور منتخب کردہ کردار کی پروڈکٹ سے تعلق رکھتی ہو۔",
  },
  PROJECT_OS_SYSTEM_ROLE_IMMUTABLE: {
    ar: "لا يمكن تعديل دور يديره النظام.",
    en: "A system-managed role cannot be modified.",
    ur: "سسٹم کے زیرِ انتظام کردار میں ترمیم نہیں کی جا سکتی۔",
  },
  PROJECT_OS_MEMBER_NOT_FOUND: {
    ar: "العضوية المحددة غير متاحة ضمن هذه الشركة.",
    en: "The selected membership is not available in this organization.",
    ur: "منتخب کردہ رکنیت اس تنظیم میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_ROLE_ASSIGNMENT_EXISTS: {
    ar: "الدور والنطاق المحددان مسندان بالفعل إلى هذه العضوية.",
    en: "This role and scope are already assigned to the selected membership.",
    ur: "یہ کردار اور دائرہ منتخب کردہ رکنیت کو پہلے ہی تفویض کیا جا چکا ہے۔",
  },
  PROJECT_OS_TIME_ENTRY_INVALID: {
    ar: "ساعات العمل بين صفر و24 ساعة، ونسبة التقدم بين 0 و100.",
    en: "Hours worked must be above zero and at most 24, and progress between 0 and 100.",
    ur: "کام کے گھنٹے صفر سے زیادہ اور زیادہ سے زیادہ 24 ہوں، اور پیش رفت 0 اور 100 کے درمیان ہو۔",
  },
  PROJECT_OS_TIME_ENTRY_ASSIGNMENT_INVALID: {
    ar: "الإسناد غير متاح أو لا يغطي هذا اليوم.",
    en: "The assignment is not available or does not cover that day.",
    ur: "یہ تفویض دستیاب نہیں ہے یا اس دن پر لاگو نہیں ہوتی۔",
  },
  PROJECT_OS_CLIENT_REQUEST_REUSED: {
    ar: "معرّف الطلب مستخدم لعملية أخرى. أعد المحاولة من البداية.",
    en: "That request identifier belongs to a different operation. Start the entry again.",
    ur: "یہ درخواست کا شناختی نمبر کسی دوسرے عمل کا ہے۔ اندراج دوبارہ شروع کریں۔",
  },
  PROJECT_OS_CLIENT_REQUEST_IN_PROGRESS: {
    ar: "هذا الطلب قيد التنفيذ أو لم يُعرف مآله. تحقق من السجل قبل إعادة الإرسال.",
    en: "This request is still running, or its outcome is not known. Check the record before sending it again.",
    ur: "یہ درخواست ابھی جاری ہے، یا اس کا نتیجہ معلوم نہیں۔ دوبارہ بھیجنے سے پہلے ریکارڈ دیکھ لیں۔",
  },
  PROJECT_OS_TEAM_ENTRIES_COUNT_INVALID: {
    ar: "أدخل ساعات موظف واحد على الأقل، وبحد أقصى 200 في المرة الواحدة.",
    en: "Enter the hours of at least one person, and no more than 200 at a time.",
    ur: "کم از کم ایک فرد کے گھنٹے درج کریں، اور ایک وقت میں 200 سے زیادہ نہیں۔",
  },
  PROJECT_OS_TEAM_ENTRY_DUPLICATE: {
    ar: "الإسناد نفسه مكرر في الورقة.",
    en: "The same assignment appears twice on the sheet.",
    ur: "شیٹ میں ایک ہی تفویض دو بار آئی ہے۔",
  },
  PROJECT_OS_INVOICE_NOT_FOUND: {
    ar: "الفاتورة المطلوبة غير متاحة ضمن هذا المشروع.",
    en: "The requested invoice is not available in this project.",
    ur: "درخواست کردہ انوائس اس پروجیکٹ میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_INVOICE_TRANSITION_INVALID: {
    ar: "لا يمكن نقل الفاتورة إلى هذه الحالة من حالتها الحالية: المسودة تصدر أو تلغى، والصادرة تُسدَّد أو تلغى، والمسدَّدة لا تتغير.",
    en: "The invoice cannot move to that status from its current one: a draft is issued or voided, an issued invoice is paid or voided, a paid invoice does not change.",
    ur: "انوائس اپنی موجودہ حیثیت سے اس حیثیت میں نہیں جا سکتی۔ مسودہ جاری یا منسوخ ہو سکتا ہے، جاری انوائس ادا شدہ یا منسوخ ہو سکتی ہے، اور ادا شدہ انوائس تبدیل نہیں ہوتی۔",
  },
  PROJECT_OS_INVOICE_PAID_DATE_INVALID: {
    ar: "تاريخ السداد لا يسبق تاريخ الفاتورة ولا يكون في المستقبل البعيد.",
    en: "The payment date cannot be before the invoice date or far in the future.",
    ur: "ادائیگی کی تاریخ انوائس کی تاریخ سے پہلے یا بہت دور مستقبل میں نہیں ہو سکتی۔",
  },
  PROJECT_OS_LABOUR_SETTINGS_INVALID: {
    ar: "إعدادات التكلفة غير صالحة: نسب موجبة معقولة، ساعات اليوم بين 1 و24، ويوم عمل واحد على الأقل بلا تكرار.",
    en: "The cost settings are not valid: sensible positive rates, 1 to 24 hours a day, and at least one working day with no repeats.",
    ur: "لاگت کی ترتیبات درست نہیں: شرحیں مثبت اور معقول ہوں، روزانہ 1 سے 24 گھنٹے، اور کم از کم ایک کام کا دن ہو جس میں دہرائے بغیر اندراج ہو۔",
  },
  PROJECT_OS_SEPARATION_OF_DUTIES_CONFLICT: {
    ar: "لا يمكن جمع هذين الدورين المتعارضين للمستخدم نفسه ضمن نطاق متداخل.",
    en: "The same user cannot hold these conflicting roles in overlapping scopes.",
    ur: "ایک ہی صارف آپس میں متصادم یہ کردار ایک ساتھ ایسے دائروں میں نہیں رکھ سکتا جو آپس میں ملتے ہوں۔",
  },
  PROJECT_OS_EMPLOYEE_NOT_FOUND: {
    ar: "بطاقة الموظف المحددة غير متاحة ضمن مساحة العمل الحالية.",
    en: "The selected employee record is unavailable in the current workspace.",
    ur: "منتخب کردہ ملازم کا ریکارڈ موجودہ ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_EMPLOYEE_NUMBER_EXISTS: {
    ar: "الرقم الوظيفي مستخدم بالفعل ضمن مساحة العمل هذه.",
    en: "This employee number is already in use in this workspace.",
    ur: "یہ ملازم نمبر اس ورک اسپیس میں پہلے ہی استعمال ہو رہا ہے۔",
  },
  // Q-17 (205-5, G-147): the direct manager of an employee
  PROJECT_OS_EMPLOYEE_MANAGER_SELF: {
    ar: "لا يكون الموظف مديرًا مباشرًا لنفسه.",
    en: "An employee cannot be their own direct manager.",
    ur: "کوئی ملازم اپنا براہِ راست مینیجر خود نہیں ہو سکتا۔",
  },
  PROJECT_OS_EMPLOYEE_MANAGER_INVALID: {
    ar: "المدير المباشر يجب أن يكون موظفًا نشطًا في الشركة نفسها.",
    en: "The direct manager must be an active employee of the same company.",
    ur: "براہِ راست مینیجر اسی کمپنی کا فعال ملازم ہونا چاہیے۔",
  },
  PROJECT_OS_EMPLOYEE_MANAGER_LOOP: {
    ar: "هذا الاختيار يجعل الموظف مديرًا لمديره، فيدور خط التبعية على نفسه.",
    en: "This choice would make the employee their own manager's manager: the reporting line would loop.",
    ur: "اس انتخاب سے ملازم اپنے ہی مینیجر کا مینیجر بن جائے گا اور رپورٹنگ لائن دائرے میں گھوم جائے گی۔",
  },
  PROJECT_OS_EMPLOYEE_LINKED_USER_INVALID: {
    ar: "يمكن ربط بطاقة الموظف بحساب عضو في مساحة العمل فقط.",
    en: "An employee record can only be linked to a workspace member account.",
    ur: "ملازم کا ریکارڈ صرف ورک اسپیس کے رکن کے اکاؤنٹ سے جوڑا جا سکتا ہے۔",
  },
  PROJECT_OS_EMPLOYEE_LINKED_USER_EXISTS: {
    ar: "الحساب المحدد مرتبط بالفعل ببطاقة موظف ضمن مساحة العمل.",
    en: "The selected account is already linked to an employee record in this workspace.",
    ur: "منتخب کردہ اکاؤنٹ اس ورک اسپیس میں کسی ملازم کے ریکارڈ سے پہلے ہی جڑا ہوا ہے۔",
  },
  PROJECT_OS_EMPLOYEE_ALREADY_ARCHIVED: {
    ar: "بطاقة الموظف مؤرشفة بالفعل ولا يمكن إنهاء خدمتها مرة أخرى.",
    en: "This employee record is already archived and cannot be terminated again.",
    ur: "یہ ملازم کا ریکارڈ پہلے ہی محفوظ شدہ ہے اور دوبارہ ختم نہیں کیا جا سکتا۔",
  },
  PROJECT_OS_EMPLOYMENT_CONTRACT_NOT_FOUND: {
    ar: "عقد العمل المحدد غير متاح لهذه البطاقة ضمن مساحة العمل.",
    en: "The selected employment contract is unavailable for this employee in the workspace.",
    ur: "منتخب کردہ ملازمتی معاہدہ اس ورک اسپیس میں اس ملازم کے لیے دستیاب نہیں ہے۔",
  },
  PROJECT_OS_EMPLOYMENT_CONTRACT_DATES_INVALID: {
    ar: "لا يمكن أن يسبق تاريخ نهاية العقد أو نهاية التجربة تاريخ بداية العقد.",
    en: "A contract or probation end date cannot be earlier than the contract start date.",
    ur: "معاہدے یا آزمائشی مدت کی اختتامی تاریخ معاہدے کی ابتدائی تاریخ سے پہلے نہیں ہو سکتی۔",
  },
  PROJECT_OS_ROLE_ASSIGNMENT_NOT_FOUND: {
    ar: "إسناد الدور المحدد غير متاح ضمن هذه الشركة.",
    en: "The selected role assignment is not available in this organization.",
    ur: "منتخب کردہ کردار کی تفویض اس تنظیم میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_MEMBER_ALREADY_EXISTS: {
    ar: "للمستخدم المحدد عضوية قائمة ضمن هذه الشركة.",
    en: "The selected user already has a membership in this organization.",
    ur: "منتخب کردہ صارف کی اس تنظیم میں پہلے ہی رکنیت موجود ہے۔",
  },
  PROJECT_OS_INVITATION_ALREADY_PENDING: {
    ar: "توجد دعوة معلقة لهذا البريد على هذا النطاق نفسه. تجدها في «دعوات بانتظار القبول»: أعد إرسالها أو ألغها.",
    en: "A pending invitation for this email already stands on this same scope. Find it under «Invitations waiting»: resend it or cancel it.",
    ur: "اس ای میل کی دعوت اسی دائرے پر پہلے سے زیرِ التوا ہے۔ اسے «زیر التوا دعوتیں» میں دیکھیں: دوبارہ بھیجیں یا منسوخ کریں۔",
  },
  PROJECT_OS_INVITATION_PENDING_OTHER_SCOPE: {
    ar: "لهذا البريد دعوة معلقة على نطاق آخر في الشركة (مشروع آخر أو الشركة كلها)، فلا تظهر في قائمة هذا المشروع. يلغيها أو يعيد إرسالها من يملك الدعوة على ذلك النطاق أو مدير الشركة، ثم تُرسل الدعوة من هنا.",
    en: "This email has a pending invitation on another scope of the organization (another project, or the whole company), so it is not in this project's list. Whoever may invite on that scope, or the company manager, cancels or resends it; then invite from here.",
    ur: "اس ای میل کی دعوت کمپنی کے کسی اور دائرے (دوسرے پروجیکٹ یا پوری کمپنی) پر زیرِ التوا ہے، اس لیے اس پروجیکٹ کی فہرست میں نہیں۔ اُس دائرے پر دعوت کا اختیار رکھنے والا یا کمپنی مینیجر اسے منسوخ کرے یا دوبارہ بھیجے؛ پھر یہاں سے مدعو کریں۔",
  },
  PROJECT_OS_INVITATION_NOT_FOUND: {
    ar: "لم نجد هذه الدعوة في الشركة الحالية.",
    en: "This invitation was not found in the current organization.",
    ur: "یہ دعوت موجودہ تنظیم میں نہیں ملی۔",
  },
  PROJECT_OS_PLATFORM_OWNER_ONLY: {
    ar: "هذا الإجراء لمالك المنصة وحده.",
    en: "Only the platform owner can do this.",
    ur: "یہ کام صرف پلیٹ فارم کا مالک کر سکتا ہے۔",
  },
  PROJECT_OS_PROJECT_NAME_MISMATCH: {
    ar: "الاسم المكتوب لا يطابق اسم المشروع. اكتبه كما يظهر تمامًا.",
    en: "The typed name does not match the project's name. Type it exactly as shown.",
    ur: "لکھا گیا نام منصوبے کے نام سے نہیں ملتا۔ بالکل ویسا ہی لکھیں جیسا دکھایا گیا ہے۔",
  },
  PROJECT_OS_PROJECT_ALREADY_REMOVED: {
    ar: "هذا المشروع أُزيل من القائمة مسبقًا.",
    en: "This project was already removed from the list.",
    ur: "یہ منصوبہ پہلے ہی فہرست سے ہٹایا جا چکا ہے۔",
  },
  PROJECT_OS_PROJECT_REMOVED: {
    ar: "هذا المشروع أُزيل من القائمة ولا يُفتح حتى يستعيده مالك المنصة من «المشاريع المُزالة».",
    en: "This project was removed from the list and cannot be opened until the platform owner restores it from «Removed projects».",
    ur: "یہ منصوبہ فہرست سے ہٹا دیا گیا ہے اور جب تک پلیٹ فارم کا مالک «ہٹائے گئے منصوبے» سے بحال نہ کرے، نہیں کھلے گا۔",
  },
  PROJECT_OS_PROJECT_NOT_REMOVED: {
    ar: "هذا المشروع ليس مُزالًا، فلا شيء يُستعاد.",
    en: "This project is not removed, so there is nothing to restore.",
    ur: "یہ منصوبہ ہٹایا نہیں گیا، اس لیے بحال کرنے کو کچھ نہیں۔",
  },
  PROJECT_OS_INVITATION_NOT_PENDING: {
    ar: "هذه الدعوة لم تعد معلّقة (قُبلت أو انتهت). أنشئ دعوة جديدة إن لزم.",
    en: "This invitation is no longer pending (accepted or ended). Create a new one if needed.",
    ur: "یہ دعوت اب زیرِ التوا نہیں رہی (قبول ہو چکی یا ختم)۔ ضرورت ہو تو نئی دعوت بنائیں۔",
  },
  PROJECT_OS_INVITATION_INVALID_OR_EXPIRED: {
    ar: "رابط الدعوة غير صالح أو انتهت صلاحيته.",
    en: "The invitation link is invalid or has expired.",
    ur: "دعوت کا لنک درست نہیں ہے یا اس کی مدت ختم ہو چکی ہے۔",
  },
  PROJECT_OS_INVITATION_EMAIL_MISMATCH: {
    ar: "يجب تسجيل الدخول بالبريد الذي استلم الدعوة.",
    en: "Sign in with the email address that received this invitation.",
    ur: "اس ای میل پتے سے لاگ ان کریں جس پر یہ دعوت آئی تھی۔",
  },
  PROJECT_OS_PORTFOLIO_NOT_FOUND: {
    ar: "المحفظة المحددة غير متاحة ضمن هذه الشركة.",
    en: "The selected portfolio is not available in this organization.",
    ur: "منتخب کردہ پورٹ فولیو اس تنظیم میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_PROGRAM_NOT_FOUND: {
    ar: "البرنامج المحدد غير متاح ضمن هذه الشركة.",
    en: "The selected program is not available in this organization.",
    ur: "منتخب کردہ پروگرام اس تنظیم میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_PROGRAM_PORTFOLIO_MISMATCH: {
    ar: "المحفظة المحددة لا تتطابق مع محفظة البرنامج.",
    en: "The selected portfolio does not match the program's portfolio.",
    ur: "منتخب کردہ پورٹ فولیو پروگرام کے پورٹ فولیو سے مطابقت نہیں رکھتا۔",
  },
  PROJECT_OS_LIFECYCLE_TRANSITION_INVALID: {
    ar: "انتقال دورة حياة المشروع المحدد غير مسموح من مرحلته الحالية.",
    en: "The selected project lifecycle transition is not allowed from its current stage.",
    ur: "منتخب کردہ پروجیکٹ کی لائف سائیکل تبدیلی اپنے موجودہ مرحلے سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_CONTRACT_NOT_FOUND: {
    ar: "العقد المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected contract is not available in the current project and workspace.",
    ur: "منتخب کردہ معاہدہ موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_CONTRACT_DATES_INVALID: {
    ar: "لا يمكن أن يسبق تاريخ انتهاء العقد تاريخ بدايته.",
    en: "A contract end date cannot be earlier than its start date.",
    ur: "معاہدے کی اختتامی تاریخ اس کی ابتدائی تاریخ سے پہلے نہیں ہو سکتی۔",
  },
  PROJECT_OS_DOCUMENT_NOT_FOUND: {
    ar: "المستند المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected document is not available in the current project and workspace.",
    ur: "منتخب کردہ دستاویز موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_DOCUMENT_CONTENT_INVALID: {
    ar: "محتوى الملف غير صالح أو يتجاوز حد الحجم المسموح.",
    en: "The file content is invalid or exceeds the permitted size limit.",
    ur: "فائل کا مواد درست نہیں ہے یا مقررہ سائز کی حد سے بڑا ہے۔",
  },
  PROJECT_OS_DOCUMENT_WORKFLOW_TRANSITION_INVALID: {
    ar: "انتقال حالة المستند المحدد غير مسموح من حالته الحالية.",
    en: "The selected document-status transition is not allowed from its current status.",
    ur: "منتخب کردہ دستاویز کی حیثیت کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_MASTER_PLAN_CODE_EXISTS: {
    ar: "رمز الخطة الرئيسية مستخدم بالفعل ضمن هذا المشروع.",
    en: "This Master Plan code is already in use in this project.",
    ur: "ماسٹر پلان کا یہ کوڈ اس پروجیکٹ میں پہلے ہی استعمال ہو رہا ہے۔",
  },
  PROJECT_OS_MASTER_PLAN_NOT_FOUND: {
    ar: "الخطة الرئيسية المحددة غير متاحة ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected Master Plan is not available in the current project and workspace.",
    ur: "منتخب کردہ ماسٹر پلان موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_MASTER_PLAN_VERSION_NOT_FOUND: {
    ar: "إصدار الخطة الرئيسية المحدد غير متاح ضمن المشروع الحالي.",
    en: "The selected Master Plan version is not available in the current project.",
    ur: "منتخب کردہ ماسٹر پلان کا ورژن موجودہ پروجیکٹ میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_MASTER_PLAN_PARENT_NOT_FOUND: {
    ar: "الكيان المكاني الأب المحدد غير متاح ضمن إصدار الخطة الرئيسية الحالي.",
    en: "The selected parent spatial entity is not available in the current Master Plan version.",
    ur: "منتخب کردہ اوپر کی مکانی اکائی ماسٹر پلان کے موجودہ ورژن میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_MASTER_PLAN_PARENT_CYCLE: {
    ar: "لا يمكن أن يحتوي ملف الكيانات المكانية على دورة في علاقات الكيان الأب.",
    en: "The spatial-entity file cannot contain a cycle in parent-entity relationships.",
    ur: "مکانی اکائیوں کی فائل میں اوپر کی اکائی کے تعلق میں دائرہ نہیں ہو سکتا۔",
  },
  PROJECT_OS_MASTER_PLAN_GEOMETRY_INVALID: {
    ar: "حدود الكيان المكاني يجب أن تقع بالكامل داخل مخطط 100×100 وأن يكون له عرض وارتفاع موجبان.",
    en: "The spatial entity must fit inside the 100×100 plan and have positive width and height.",
    ur: "مکانی اکائی 100×100 کے پلان میں سمانی چاہیے، اور اس کی چوڑائی اور لمبائی مثبت ہونی چاہیے۔",
  },
  PROJECT_OS_MASTER_PLAN_PROGRESS_INVALID: {
    ar: "يجب أن تكون نسبة تقدم الكيان المكاني بين 0 و100.",
    en: "A spatial entity progress percentage must be between 0 and 100.",
    ur: "مکانی اکائی کی پیش رفت کی فیصد 0 اور 100 کے درمیان ہونی چاہیے۔",
  },
  PROJECT_OS_MASTER_PLAN_SOURCE_INVALID: {
    ar: "ملف أصل الخطة الرئيسية يجب أن يكون PNG أو JPG أو WEBP أو PDF وباسم ونوع ملف صالحين.",
    en: "The Master Plan source must be a PNG, JPG, WEBP, or PDF file with a valid file name and type.",
    ur: "ماسٹر پلان کا ماخذ درست نام اور قسم کے ساتھ PNG، JPG، WEBP یا PDF فائل ہونا چاہیے۔",
  },
  PROJECT_OS_MASTER_PLAN_MAPPING_VALIDATION_FAILED: {
    ar: "تعذر تطبيق ملف الربط لأن الأعمدة أو القيم لا تحقق قالب الخطة الرئيسية.",
    en: "The mapping file could not be applied because its columns or values do not satisfy the Master Plan template.",
    ur: "میپنگ فائل لاگو نہیں ہو سکی کیونکہ اس کے کالم یا قدریں ماسٹر پلان کے ٹیمپلیٹ پر پورا نہیں اترتیں۔",
  },
  PROJECT_OS_MASTER_PLAN_SPATIAL_IMPORT_VALIDATION_FAILED: {
    ar: "تعذر إنشاء الكيانات من الملف لأن الأعمدة أو الهندسة أو القيم لا تحقق قالب الكيانات المكانية.",
    en: "Spatial entities could not be created because the file columns, geometry, or values do not satisfy the spatial-entity template.",
    ur: "مکانی اکائیاں نہیں بن سکیں کیونکہ فائل کے کالم، جیومیٹری یا قدریں مکانی اکائی کے ٹیمپلیٹ پر پورا نہیں اترتیں۔",
  },
  PROJECT_OS_MASTER_PLAN_DRAWING_NOT_FOUND: {
    ar: "لا يوجد رسم محفوظ لنسخة الخطة الرئيسية المحددة بعد. ارفع ملف الرسم أولًا.",
    en: "No saved drawing exists for the selected Master Plan version yet. Upload the drawing file first.",
    ur: "ماسٹر پلان کے منتخب ورژن کے لیے ابھی تک کوئی محفوظ ڈرائنگ موجود نہیں۔ پہلے ڈرائنگ کی فائل اپ لوڈ کریں۔",
  },
  PROJECT_OS_MASTER_PLAN_DRAWING_LAYOUT_INVALID: {
    ar: "تخطيط الرسم غير صالح: يجب أن يكون لكل شكل مرجع فريد، وثلاث نقاط على الأقل بإحداثيات رقمية، وعنوان لا يتجاوز 120 حرفًا.",
    en: "The drawing layout is invalid: every shape needs a unique reference, at least three numeric points, and a label of at most 120 characters.",
    ur: "ڈرائنگ کا خاکہ درست نہیں: ہر شکل کا منفرد حوالہ، کم از کم تین عددی نقطے، اور 120 حروف تک کا لیبل ہونا چاہیے۔",
  },
  PROJECT_OS_MASTER_PLAN_CALIBRATION_SAME_POINTS: {
    ar: "نقطتا المعايرة متطابقتان. اختر نقطتين متباعدتين على الرسم.",
    en: "The two calibration points are the same. Pick two points apart on the drawing.",
    ur: "انشانکن کے دونوں نقطے ایک ہی ہیں۔ ڈرائنگ پر دو الگ نقطے منتخب کریں۔",
  },
  PROJECT_OS_MASTER_PLAN_CALIBRATION_BAD_DISTANCE: {
    ar: "المسافة الحقيقية يجب أن تكون رقمًا أكبر من صفر ولا تتجاوز 100,000 متر.",
    en: "The real distance must be a number above zero and at most 100,000 metres.",
    ur: "اصل فاصلہ صفر سے زیادہ اور زیادہ سے زیادہ 100,000 میٹر ہونا چاہیے۔",
  },
  PROJECT_OS_MASTER_PLAN_CALIBRATION_BAD_POINT: {
    ar: "إحداثيات نقطة المعايرة غير صالحة.",
    en: "A calibration point has invalid coordinates.",
    ur: "انشانکن کے نقطے کے نقاط درست نہیں۔",
  },
  PROJECT_OS_MASTER_PLAN_DRAWING_POLYGON_NOT_FOUND: {
    ar: "هذا الشكل غير موجود في الرسم المحفوظ لهذه النسخة.",
    en: "This shape is not in the saved drawing of this version.",
    ur: "یہ شکل اس ورژن کی محفوظ ڈرائنگ میں موجود نہیں ہے۔",
  },
  PROJECT_OS_MASTER_PLAN_DRAWING_POLYGON_LINKED: {
    ar: "لا يمكن حذف شكل ما زال مرتبطًا بوحدة. ألغِ الربط أولًا.",
    en: "A shape that is still linked to a unit cannot be removed. Unlink it first.",
    ur: "وہ شکل جو ابھی کسی یونٹ سے جڑی ہے، ہٹائی نہیں جا سکتی۔ پہلے اس کا جوڑ ختم کریں۔",
  },
  PROJECT_OS_MASTER_PLAN_DRAWING_FILE_INVALID: {
    ar: "الملف ليس رسمًا مقبولًا (PDF أو PNG أو JPEG أو DXF نصي)، أو لا يمكن قراءة صفحاته.",
    en: "The file is not an accepted drawing (PDF, PNG, JPEG or text DXF), or its pages cannot be read.",
    ur: "یہ فائل قابلِ قبول ڈرائنگ نہیں (PDF، PNG، JPEG یا متنی DXF)، یا اس کے صفحات نہیں پڑھے جا سکتے۔",
  },
  PROJECT_OS_MASTER_PLAN_DRAWING_SAVE_CONFLICT: {
    ar: "حُفظ الرسم من شاشة أخرى في اللحظة نفسها، فلم يُحفظ شيء من هذا الحفظ. أعد فتح الصفحة ثم احفظ مرة أخرى.",
    en: "The drawing was saved from another screen at the same moment, so nothing of this save was kept. Reopen the page and save again.",
    ur: "ڈرائنگ اسی لمحے کسی دوسری اسکرین سے محفوظ ہوئی، اس لیے اس بار کچھ محفوظ نہیں ہوا۔ صفحہ دوبارہ کھولیں اور پھر محفوظ کریں۔",
  },
  PROJECT_OS_MASTER_PLAN_LINK_EXISTS: {
    ar: "هذا الشكل مرتبط بوحدة بالفعل. ألغِ الربط الحالي قبل ربطه من جديد.",
    en: "This shape is already linked to a unit. Unlink it before linking it again.",
    ur: "یہ شکل پہلے ہی ایک یونٹ سے جڑی ہوئی ہے۔ دوبارہ جوڑنے سے پہلے اس کا جوڑ ختم کریں۔",
  },
  PROJECT_OS_MASTER_PLAN_UNIT_ALREADY_LINKED: {
    ar: "هذه الوحدة مرتبطة بشكل آخر في هذا الرسم. ألغِ ذلك الربط أولًا.",
    en: "This unit is already linked to another shape in this drawing. Unlink that first.",
    ur: "یہ یونٹ اس ڈرائنگ کی ایک اور شکل سے پہلے ہی جڑا ہوا ہے۔ پہلے وہ جوڑ ختم کریں۔",
  },
  PROJECT_OS_MASTER_PLAN_UNIT_NOT_FOUND: {
    ar: "الوحدة المحددة ليست وحدة في نسخة الخطة الرئيسية لهذا الرسم.",
    en: "The selected item is not a unit of this drawing's Master Plan version.",
    ur: "منتخب کردہ آئٹم اس ڈرائنگ کے ماسٹر پلان ورژن کا یونٹ نہیں ہے۔",
  },
  PROJECT_OS_MASTER_PLAN_LINK_NOT_FOUND: {
    ar: "لا يوجد ربط مؤكَّد لهذا الشكل لإلغائه.",
    en: "This shape has no confirmed link to remove.",
    ur: "اس شکل کا کوئی تصدیق شدہ جوڑ موجود نہیں جسے ہٹایا جائے۔",
  },
  PROJECT_OS_MASTER_PLAN_ENTITY_CODE_EXISTS: {
    ar: "يوجد رمز كيان مكاني مستخدم بالفعل ضمن إصدار الخطة الرئيسية المحدد.",
    en: "A spatial-entity code in the file already exists in the selected Master Plan version.",
    ur: "فائل میں مکانی اکائی کا ایک کوڈ منتخب ماسٹر پلان ورژن میں پہلے ہی موجود ہے۔",
  },
  PROJECT_OS_MASTER_PLAN_WBS_ACTIVITY_MISMATCH: {
    ar: "النشاط المحدد في ملف الكيان لا يتبع لعنصر WBS المحدد في الصف نفسه.",
    en: "The activity in the spatial-entity file does not belong to the WBS item selected in the same row.",
    ur: "مکانی اکائی کی فائل میں موجود سرگرمی اس قطار میں منتخب کردہ WBS آئٹم سے تعلق نہیں رکھتی۔",
  },
  PROJECT_OS_MASTER_PLAN_ENTITY_NOT_FOUND: {
    ar: "لا يتطابق أحد رموز الوحدات في الملف مع كيان مكاني ضمن إصدار الخطة الرئيسية المحدد.",
    en: "A unit code in the file does not match a spatial entity in the selected Master Plan version.",
    ur: "فائل میں یونٹ کا ایک کوڈ منتخب ماسٹر پلان ورژن کی کسی مکانی اکائی سے نہیں ملتا۔",
  },
  PROJECT_OS_LICENSING_ADMIN_REQUIRED: {
    ar: "تتطلب إدارة التراخيص صلاحية مسؤول المنصة.",
    en: "Licensing management requires platform-administrator access.",
    ur: "لائسنس کا انتظام کرنے کے لیے پلیٹ فارم ایڈمنسٹریٹر کی رسائی درکار ہے۔",
  },
  PROJECT_OS_SYNC_RUN_NOT_FOUND: {
    ar: "تعذّر إغلاق تشغيل المزامنة لأن سجله غير موجود. لم يُسجَّل لها حالة؛ أعد المحاولة.",
    en: "The sync run could not be closed because its record is missing. No status was recorded for it; try again.",
    ur: "مطابقت کا رن بند نہ ہو سکا کیونکہ اس کا ریکارڈ موجود نہیں۔ اس کی کوئی حالت درج نہیں ہوئی؛ دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_MFA_ENROLMENT_CHANGED: {
    ar: "تغيّر مفتاح التفعيل المعروض عن المخزَّن (فتحتَ الصفحة في مكان آخر؟). أعد تحميل الصفحة وامسح الرمز المعروض الآن، ثم أدخل الرمز الجديد.",
    en: "The key shown on this screen is not the one stored (did you open the page somewhere else?). Reload the page, scan the code it shows now, then enter the new code.",
    ur: "اس اسکرین پر دکھائی گئی کلید محفوظ شدہ کلید سے مختلف ہے (کیا آپ نے صفحہ کہیں اور کھولا؟)۔ صفحہ دوبارہ لوڈ کریں، اب دکھایا گیا کوڈ اسکین کریں، پھر نیا کوڈ درج کریں۔",
  },
  PROJECT_OS_MFA_POSTPONE_USED: {
    ar: "استُعمل التأجيل من قبل في هذا المتصفح وانتهت مدته. فعّل التحقق بخطوتين للمتابعة.",
    en: "The postponement was already used in this browser and has ended. Set up two-step verification to continue.",
    ur: "اس براؤزر میں مؤخر کرنے کی سہولت پہلے استعمال ہو چکی اور ختم ہو گئی۔ جاری رکھنے کے لیے دو مرحلوں کی تصدیق فعال کریں۔",
  },
  PROJECT_OS_MFA_POSTPONE_NOT_ALLOWED: {
    ar: "التأجيل لمالك المنصة وحده.",
    en: "Postponing is for the platform owner only.",
    ur: "مؤخر کرنا صرف پلیٹ فارم کے مالک کے لیے ہے۔",
  },
  // D-82: password sign-in (the screen in D-83 says these beside the field)
  PROJECT_OS_AUTH_CREDENTIALS_INVALID: {
    ar: "البريد أو كلمة المرور غير صحيحة.",
    en: "The e-mail address or the password is wrong.",
    ur: "ای میل یا پاس ورڈ غلط ہے۔",
  },
  PROJECT_OS_AUTH_PASSWORD_WEAK: {
    ar: "كلمة المرور قصيرة أو ضعيفة: 8 أحرف على الأقل.",
    en: "The password is too short or too weak: at least 8 characters.",
    ur: "پاس ورڈ چھوٹا یا کمزور ہے: کم از کم 8 حروف۔",
  },
  // Q-79: a member's account created by a manager with a temporary password
  PROJECT_OS_ADMIN_USER_CREATION_NOT_CONFIGURED: {
    ar: "إنشاء حساب بكلمة مرور غير مُفعَّل بعد: يحتاج المالك إلى إضافة مفتاح الخادم SUPABASE_SERVICE_ROLE_KEY في إعدادات Vercel (الخطوات في ملف OWNER_ACTIONS). الدعوة العادية بالرابط تعمل كما هي.",
    en: "Creating an account with a password is not switched on yet: the owner must add the server key SUPABASE_SERVICE_ROLE_KEY in the Vercel settings (steps in OWNER_ACTIONS). The ordinary invitation by link works as before.",
    ur: "پاس ورڈ کے ساتھ اکاؤنٹ بنانا ابھی فعال نہیں: مالک کو Vercel کی سیٹنگز میں سرور کی SUPABASE_SERVICE_ROLE_KEY شامل کرنی ہوگی (مراحل OWNER_ACTIONS میں)۔ لنک والی عام دعوت پہلے کی طرح کام کرتی ہے۔",
  },
  PROJECT_OS_ADMIN_USER_UNAVAILABLE: {
    ar: "تعذّر الوصول إلى خدمة الدخول لإنشاء الحساب. لم يُنشأ شيء؛ أعد المحاولة بعد قليل.",
    en: "The sign-in service could not be reached to create the account. Nothing was created; try again shortly.",
    ur: "اکاؤنٹ بنانے کے لیے سائن اِن سروس تک رسائی نہ ہو سکی۔ کچھ نہیں بنا؛ تھوڑی دیر بعد دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_MEMBERSHIP_NOT_FOUND: {
    ar: "لم تُعثر على العضوية المطلوبة في هذه الشركة.",
    en: "The requested membership was not found in this company.",
    ur: "اس کمپنی میں مطلوبہ رکنیت نہیں ملی۔",
  },
  PROJECT_OS_PASSWORD_RESET_SHARED_ACCOUNT: {
    ar: "هذا الشخص عضو في شركة أخرى أيضًا، فلا يمكن لمدير هذه الشركة تعيين كلمة مرور لحسابه.",
    en: "This person also belongs to another company, so a manager of this company cannot set a password for the account.",
    ur: "یہ شخص کسی اور کمپنی کا بھی رکن ہے، اس لیے اس کمپنی کا مینیجر اس کے اکاؤنٹ کا پاس ورڈ مقرر نہیں کر سکتا۔",
  },
  PROJECT_OS_PASSWORD_ALREADY_CHOSEN: {
    ar: "اختار هذا الشخص كلمة مروره بنفسه، فلا يمكن تعيين كلمة مرور مؤقتة جديدة له.",
    en: "This person has chosen their own password, so a new temporary one cannot be set.",
    ur: "اس شخص نے اپنا پاس ورڈ خود چن لیا ہے، اس لیے نیا عارضی پاس ورڈ نہیں دیا جا سکتا۔",
  },
  // D-79: storage inside the database
  PROJECT_OS_STORAGE_FILE_TOO_LARGE: {
    ar: "الملف أكبر من 5 ميغابايت، وهو الحد الحالي للتخزين. صغّر الملف أو قسّمه ثم أعد الرفع.",
    en: "The file is larger than 5 MB, the current storage limit. Make it smaller or split it, then upload again.",
    ur: "فائل 5 میگابائٹ سے بڑی ہے، جو موجودہ اسٹوریج کی حد ہے۔ فائل چھوٹی کریں یا تقسیم کریں، پھر دوبارہ اپ لوڈ کریں۔",
  },
  PROJECT_OS_STORAGE_QUOTA_EXCEEDED: {
    ar: "امتلأت مساحة ملفات الشركة (100 ميغابايت). احذف ملفات لم تعد تلزم، أو اطلب من مالك المنصة تفعيل التخزين الخارجي.",
    en: "The company's file space is full (100 MB). Remove files you no longer need, or ask the platform owner to switch on external storage.",
    ur: "کمپنی کی فائلوں کی جگہ بھر گئی ہے (100 میگابائٹ)۔ غیر ضروری فائلیں حذف کریں، یا پلیٹ فارم کے مالک سے بیرونی اسٹوریج فعال کرنے کو کہیں۔",
  },
  PROJECT_OS_STORAGE_NOT_FOUND: {
    ar: "الملف غير موجود: ربما حُذف. افتح الصفحة من جديد.",
    en: "The file is not there: it may have been removed. Open the page again.",
    ur: "فائل موجود نہیں: شاید حذف ہو گئی ہو۔ صفحہ دوبارہ کھولیں۔",
  },
  PROJECT_OS_STORAGE_LINK_INVALID: {
    ar: "رابط الملف غير صالح أو انتهت مدته. افتح الصفحة من جديد.",
    en: "The file link is invalid or has expired. Open the page again.",
    ur: "فائل کا لنک درست نہیں یا اس کی مدت ختم ہو گئی ہے۔ صفحہ دوبارہ کھولیں۔",
  },
  PROJECT_OS_REPORT_PERIOD_INVALID: {
    ar: "الفترة غير صالحة: اختر تاريخًا صحيحًا لبداية الأسبوع أو يومًا من الشهر.",
    en: "The period is invalid: choose a real date for the start of the week or a day of the month.",
    ur: "مدت درست نہیں: ہفتے کے آغاز کے لیے یا مہینے کے کسی دن کی درست تاریخ منتخب کریں۔",
  },
  PROJECT_OS_WEEKLY_REPORT_PHOTO_NOT_FOUND: {
    ar: "صورة مختارة ليست من صور التقارير اليومية لهذا المشروع، فلم يُحفظ شيء.",
    en: "A chosen photo is not one of this project's daily-report photos, so nothing was saved.",
    ur: "منتخب کردہ تصویر اس پروجیکٹ کی روزانہ رپورٹ کی تصاویر میں سے نہیں، اس لیے کچھ محفوظ نہیں ہوا۔",
  },
  PROJECT_OS_WEEKLY_REPORT_PHOTOS_TOO_MANY: {
    ar: "اختر 24 صورة على الأكثر للتقرير الأسبوعي.",
    en: "Choose at most 24 photos for the weekly report.",
    ur: "ہفتہ وار رپورٹ کے لیے زیادہ سے زیادہ 24 تصاویر منتخب کریں۔",
  },
  PROJECT_OS_WEEKLY_REPORT_EXISTS: {
    ar: "حُفظ تقرير لهذا الأسبوع للتو من مكان آخر. أعد فتحه ثم احفظ.",
    en: "A report for this week was just saved elsewhere. Open it again, then save.",
    ur: "اس ہفتے کی رپورٹ ابھی کہیں اور محفوظ ہوئی ہے۔ اسے دوبارہ کھولیں، پھر محفوظ کریں۔",
  },
  PROJECT_OS_MFA_REQUIRED: {
    ar: "شركتك تشترط التحقق بخطوتين. أدخل رمز تطبيق المصادقة (أو رمز استرداد) لمتابعة العمل.",
    en: "Your company requires two-step verification. Enter the code from your authenticator app (or a recovery code) to continue.",
    ur: "آپ کی کمپنی دو مرحلوں کی تصدیق لازمی کرتی ہے۔ جاری رکھنے کے لیے آتھنٹیکیٹر ایپ کا کوڈ (یا ریکوری کوڈ) درج کریں۔",
  },
  PROJECT_OS_MFA_SETTING_NOT_READY: {
    ar: "قاعدة البيانات لم تُحدَّث بعد لهذا الإعداد. اطلب من مالك المنصة تطبيق آخر ترحيلة ثم أعد المحاولة.",
    en: "The database has not been updated for this setting yet. Ask the platform owner to apply the latest migration, then try again.",
    ur: "اس ترتیب کے لیے ڈیٹا بیس ابھی اپ ڈیٹ نہیں ہوا۔ پلیٹ فارم کے مالک سے تازہ ترین مائیگریشن لاگو کرنے کو کہیں، پھر دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_MFA_REQUIRED_BY_COMPANY: {
    ar: "لا يمكن إيقاف التحقق بخطوتين: شركة أنت عضو فيها تشترطه. يوقفه مدير تلك الشركة من إعداداتها.",
    en: "Two-step verification cannot be switched off: a company you belong to requires it. That company's administrator can switch it off in its settings.",
    ur: "دو مرحلوں کی تصدیق بند نہیں کی جا سکتی: آپ جس کمپنی کے رکن ہیں وہ اسے لازمی کرتی ہے۔ اس کمپنی کا منتظم اسے اس کی ترتیبات سے بند کر سکتا ہے۔",
  },
  PROJECT_OS_MFA_CODE_INVALID: {
    ar: "الرمز غير صحيح أو سبق استعماله. أدخل الرمز الحالي من التطبيق، أو رمز استرداد لم يُستعمل.",
    en: "That code is wrong or was already used. Enter the current code from the app, or a recovery code that has not been used.",
    ur: "کوڈ غلط ہے یا پہلے استعمال ہو چکا ہے۔ ایپ کا موجودہ کوڈ یا ایسا ریکوری کوڈ درج کریں جو استعمال نہیں ہوا۔",
  },
  PROJECT_OS_MFA_LOCKED: {
    ar: "محاولات خاطئة كثيرة. انتظر 15 دقيقة ثم حاول من جديد.",
    en: "Too many wrong attempts. Wait 15 minutes and try again.",
    ur: "بہت زیادہ غلط کوششیں۔ 15 منٹ انتظار کریں اور دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_MFA_NOT_ENROLLED: {
    ar: "لم يُفعَّل التحقق بخطوتين لحسابك بعد. ابدأ التفعيل أولًا.",
    en: "Two-step verification is not set up for your account yet. Start the setup first.",
    ur: "آپ کے اکاؤنٹ کے لیے دو مرحلوں کی تصدیق ابھی فعال نہیں۔ پہلے سیٹ اپ شروع کریں۔",
  },
  PROJECT_OS_MFA_ALREADY_ENROLLED: {
    ar: "التحقق بخطوتين مُفعَّل لحسابك. أدخل رمزك للمتابعة.",
    en: "Two-step verification is already set up for your account. Enter your code to continue.",
    ur: "آپ کے اکاؤنٹ کے لیے دو مرحلوں کی تصدیق پہلے سے فعال ہے۔ جاری رکھنے کے لیے کوڈ درج کریں۔",
  },
  PROJECT_OS_COMPANY_CREATION_OWNER_ONLY: {
    ar: "إنشاء الشركات لمالك المنصة وحده. اطلب من مالك المنصة إنشاء شركتك أو دعوتك إلى شركة قائمة.",
    en: "Only the platform owner creates companies. Ask the platform owner to create your company or to invite you to an existing one.",
    ur: "کمپنیاں صرف پلیٹ فارم کا مالک بناتا ہے۔ پلیٹ فارم کے مالک سے اپنی کمپنی بنوائیں یا کسی موجودہ کمپنی میں دعوت مانگیں۔",
  },
  PROJECT_OS_INVITATION_ROLE_NOT_ALLOWED: {
    ar: "هذا الدور لا يُمنح من دعوة المشروع: اختر دورًا للمشروع لا يحمل صلاحيات الشركة أو الدعوة أو بيانات الموظفين والرواتب، أو اطلب من مدير الشركة.",
    en: "This role cannot be given from a project invitation: choose a project role without company, invitation, or staff and pay permissions, or ask the company manager.",
    ur: "یہ کردار پروجیکٹ کی دعوت سے نہیں دیا جا سکتا: کمپنی، دعوت یا عملے اور تنخواہ کی اجازت کے بغیر پروجیکٹ کا کردار چنیں، یا کمپنی کے مینیجر سے کہیں۔",
  },
  PROJECT_OS_BOQ_COLUMNS_MISSING: {
    ar: "الملف يحتاج الأعمدة: رقم البند، وصف البند، الوحدة، الكمية، سعر الوحدة. نزّل القالب واملأه.",
    en: "The file needs the columns: Item no., Description, Unit, Quantity, Unit rate. Download the template and fill it in.",
    ur: "فائل میں یہ کالم چاہییں: آئٹم نمبر، تفصیل، اکائی، مقدار، شرح۔ سانچہ ڈاؤن لوڈ کر کے بھریں۔",
  },
  PROJECT_OS_BOQ_TOO_MANY_ROWS: {
    ar: "جدول الكميات يقبل حتى 5000 بند في الملف الواحد.",
    en: "The bill of quantities accepts up to 5000 items in one file.",
    ur: "مقداروں کا جدول ایک فائل میں زیادہ سے زیادہ 5000 آئٹم لیتا ہے۔",
  },
  PROJECT_OS_BOQ_ROWS_INVALID: {
    ar: "في الملف بنود مرفوضة. صحّحها كما في تقرير التحقق ثم ارفعه مرة أخرى.",
    en: "Some items of the file were refused. Correct them as the check report shows, then upload it again.",
    ur: "فائل کے کچھ آئٹم رد ہوئے۔ جانچ رپورٹ کے مطابق درست کر کے دوبارہ اپ لوڈ کریں۔",
  },
  PROJECT_OS_BOQ_EMPTY: {
    ar: "الملف لا يحوي أي بند.",
    en: "The file has no item in it.",
    ur: "فائل میں کوئی آئٹم نہیں۔",
  },
  PROJECT_OS_LABOUR_COLUMNS_MISSING: {
    ar: "الملف يحتاج عمودي «الشهر» و«العمالة» (و«المهنة» اختياري). نزّل القالب واملأه.",
    en: "The file needs the columns «Month» and «Workers» («Trade» is optional). Download the template and fill it in.",
    ur: "فائل میں «مہینہ» اور «مزدور» کالم چاہییں («پیشہ» اختیاری)۔ سانچہ ڈاؤن لوڈ کر کے بھریں۔",
  },
  PROJECT_OS_LABOUR_TOO_MANY_ROWS: {
    ar: "العمالة المخططة تقبل حتى 3000 صف.",
    en: "The planned labour accepts up to 3000 rows.",
    ur: "منصوبہ بند افرادی قوت زیادہ سے زیادہ 3000 قطاریں لیتی ہے۔",
  },
  PROJECT_OS_LABOUR_ROWS_INVALID: {
    ar: "في الملف صفوف مرفوضة. صحّحها كما في تقرير التحقق ثم ارفعه مرة أخرى.",
    en: "Some rows of the file were refused. Correct them as the check report shows, then upload it again.",
    ur: "فائل کی کچھ قطاریں رد ہوئیں۔ جانچ رپورٹ کے مطابق درست کر کے دوبارہ اپ لوڈ کریں۔",
  },
  PROJECT_OS_LABOUR_EMPTY: {
    ar: "الملف لا يحوي أي صف.",
    en: "The file has no row in it.",
    ur: "فائل میں کوئی قطار نہیں۔",
  },
  PROJECT_OS_CASHFLOW_COLUMNS_MISSING: {
    ar: "الملف يحتاج عمودين: «الشهر» و«النسبة». نزّل القالب واملأه.",
    en: "The file needs two columns: «Month» and «Percent». Download the template and fill it in.",
    ur: "فائل میں دو کالم چاہییں: «مہینہ» اور «فیصد»۔ سانچہ ڈاؤن لوڈ کر کے بھریں۔",
  },
  PROJECT_OS_CASHFLOW_TOO_MANY_MONTHS: {
    ar: "التدفق النقدي يقبل حتى 240 شهرًا.",
    en: "The cash flow accepts up to 240 months.",
    ur: "نقد بہاؤ میں زیادہ سے زیادہ 240 مہینے ہو سکتے ہیں۔",
  },
  PROJECT_OS_CASHFLOW_ROWS_INVALID: {
    ar: "في الملف صفوف مرفوضة. صحّحها كما في تقرير التحقق ثم ارفعه مرة أخرى.",
    en: "Some rows of the file were refused. Correct them as the check report shows, then upload it again.",
    ur: "فائل کی کچھ قطاریں رد ہوئیں۔ جانچ رپورٹ کے مطابق درست کر کے دوبارہ اپ لوڈ کریں۔",
  },
  PROJECT_OS_CASHFLOW_EMPTY: {
    ar: "الملف لا يحوي أي شهر.",
    en: "The file has no month in it.",
    ur: "فائل میں کوئی مہینہ نہیں۔",
  },
  PROJECT_OS_CASHFLOW_TOTAL_NOT_100: {
    ar: "مجموع النسب الشهرية يجب أن يساوي 100%. الفرق ظاهر في تقرير التحقق.",
    en: "The monthly shares must total 100%. The difference is shown in the check report.",
    ur: "ماہانہ حصوں کا مجموعہ 100% ہونا چاہیے۔ فرق جانچ رپورٹ میں دکھایا گیا ہے۔",
  },
  PROJECT_OS_CONTRACT_VALUE_INVALID: {
    ar: "قيمة العقد يجب أن تكون رقمًا أكبر من صفر.",
    en: "The contract value must be a number greater than zero.",
    ur: "معاہدے کی قدر صفر سے بڑا نمبر ہونی چاہیے۔",
  },
  PROJECT_OS_COMMERCIAL_PLAN_NOT_FOUND: {
    ar: "الخطة التجارية المحددة غير متاحة أو غير نشطة.",
    en: "The selected commercial plan is unavailable or inactive.",
    ur: "منتخب کردہ کمرشل پلان دستیاب نہیں یا غیر فعال ہے۔",
  },
  PROJECT_OS_LICENSE_NOT_FOUND: {
    ar: "الرخصة المحددة غير متاحة ضمن مساحة العمل هذه.",
    en: "The selected license is unavailable in this workspace.",
    ur: "منتخب کردہ لائسنس اس ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_LICENSE_TRANSITION_INVALID: {
    ar: "انتقال حالة الرخصة المحدد غير مسموح من حالتها الحالية.",
    en: "The selected license-status transition is not allowed from its current status.",
    ur: "منتخب کردہ لائسنس کی حیثیت کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_LICENSE_FEATURE_NOT_AVAILABLE: {
    ar: "لا تتضمن الرخصة النشطة الميزة المطلوبة.",
    en: "The active license does not include the required feature.",
    ur: "فعال لائسنس میں درکار خصوصیت شامل نہیں ہے۔",
  },
  PROJECT_OS_LICENSE_LIMIT_EXCEEDED: {
    ar: "تم بلوغ الحد المسموح لهذه الميزة في الرخصة النشطة.",
    en: "The active license limit for this feature has been reached.",
    ur: "اس خصوصیت کے لیے فعال لائسنس کی حد پوری ہو چکی ہے۔",
  },
  PROJECT_OS_LICENSE_SEAT_LIMIT_EXCEEDED: {
    ar: "تم بلوغ عدد المقاعد المسموح به في الرخصة النشطة.",
    en: "The active license seat limit has been reached.",
    ur: "فعال لائسنس کی نشستوں کی حد پوری ہو چکی ہے۔",
  },
  PROJECT_OS_SIGNUP_EMAIL_REQUIRED: {
    ar: "يتطلب إنشاء مساحة عمل ذاتية بريدًا موثقًا في جلسة الحساب الحالية.",
    en: "Self-service workspace creation requires an email address on the current authenticated account.",
    ur: "خود سے ورک اسپیس بنانے کے لیے موجودہ تصدیق شدہ اکاؤنٹ پر ای میل پتا ہونا ضروری ہے۔",
  },
  PROJECT_OS_SIGNUP_RATE_LIMITED: {
    ar: "تم بلوغ الحد المؤقت لمحاولات إنشاء مساحات العمل. حاول لاحقًا.",
    en: "The temporary workspace-creation limit has been reached. Try again later.",
    ur: "ورک اسپیس بنانے کی عارضی حد پوری ہو چکی ہے۔ بعد میں دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_WORKSPACE_SLUG_EXISTS: {
    ar: "الاسم المختصر لمساحة العمل مستخدم بالفعل. اختر اسمًا مختصرًا آخر.",
    en: "This workspace slug is already in use. Choose a different workspace slug.",
    ur: "یہ مختصر نام پہلے سے استعمال ہو رہا ہے۔ کوئی اور مختصر نام منتخب کریں۔",
  },
  PROJECT_OS_WORKSPACE_SLUG_REQUIRED: {
    ar: "أدخل الاسم المختصر لمساحة العمل.",
    en: "Enter the workspace short name.",
    ur: "ورک اسپیس کا مختصر نام درج کریں۔",
  },
  PROJECT_OS_WORKSPACE_SLUG_TOO_SHORT: {
    ar: "الاسم المختصر يجب أن يكون ٣ أحرف على الأقل.",
    en: "The short name must be at least 3 characters.",
    ur: "مختصر نام کم از کم 3 حروف کا ہونا چاہیے۔",
  },
  PROJECT_OS_WORKSPACE_SLUG_TOO_LONG: {
    ar: "الاسم المختصر طويل جدًا، وحده الأقصى ١٢٠ حرفًا.",
    en: "The short name is too long. It can be 120 characters at most.",
    ur: "مختصر نام بہت لمبا ہے۔ زیادہ سے زیادہ 120 حروف ہو سکتے ہیں۔",
  },
  PROJECT_OS_WORKSPACE_SLUG_FORMAT: {
    ar: "استعمل أحرفًا إنجليزية صغيرة وأرقامًا وشرطة فقط، مثل: fanaa.",
    en: "Use only lowercase English letters, digits and dashes, for example: fanaa.",
    ur: "صرف چھوٹے انگریزی حروف، ہندسے اور ڈیش استعمال کریں، مثلاً: fanaa۔",
  },
  PROJECT_OS_FIELD_REQUIRED: {
    ar: "هذا الحقل مطلوب.",
    en: "This field is required.",
    ur: "یہ فیلڈ ضروری ہے۔",
  },
  PROJECT_OS_FIELD_NUMBER_INVALID: {
    ar: "أدخل رقمًا صحيحًا.",
    en: "Enter a valid number.",
    ur: "درست عدد درج کریں۔",
  },
  PROJECT_OS_FIELD_TOO_SHORT: {
    ar: "النص أقصر من الحد الأدنى المطلوب.",
    en: "The value is shorter than the minimum.",
    ur: "قدر کم از کم حد سے چھوٹی ہے۔",
  },
  PROJECT_OS_FIELD_OUT_OF_RANGE: {
    ar: "القيمة خارج الحدود المسموحة.",
    en: "The value is outside the allowed range.",
    ur: "قدر اجازت شدہ حد سے باہر ہے۔",
  },
  PROJECT_OS_FIELD_STEP_MISMATCH: {
    ar: "القيمة لا تطابق خطوة الحقل (مثلًا عدد صحيح حيث لا تُقبل الكسور).",
    en: "The value does not fit the field's step (for example a whole number where fractions are not allowed).",
    ur: "قدر خانے کے مرحلے سے میل نہیں کھاتی (مثلاً جہاں کسر قبول نہیں وہاں پورا عدد)۔",
  },
  PROJECT_OS_FIELD_DATE_INVALID: {
    ar: "أدخل تاريخًا صحيحًا.",
    en: "Enter a valid date.",
    ur: "درست تاریخ درج کریں۔",
  },
  PROJECT_OS_FIELD_EMAIL_INVALID: {
    ar: "أدخل عنوان بريد إلكتروني صحيحًا.",
    en: "Enter a valid email address.",
    ur: "درست ای میل پتہ درج کریں۔",
  },
  PROJECT_OS_INPUT_INVALID: {
    ar: "تحقق من الحقل المحدد ثم أعد المحاولة.",
    en: "Check the field that is marked and try again.",
    ur: "نشان زدہ فیلڈ چیک کریں اور دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_SELF_SERVICE_SIGNUP_UNAVAILABLE: {
    ar: "تعذر إنشاء مساحة العمل الآن. لم تُنشأ أي بيانات. أعد المحاولة لاحقًا أو تواصل مع الدعم إذا استمر الخطأ.",
    en: "The workspace could not be created now. No data was created. Try again later or contact support if the error persists.",
    ur: "ابھی ورک اسپیس نہیں بن سکا۔ کوئی ڈیٹا نہیں بنایا گیا۔ بعد میں دوبارہ کوشش کریں، یا خرابی برقرار رہے تو سپورٹ سے رابطہ کریں۔",
  },
  PROJECT_OS_BILLING_SUBSCRIPTION_NOT_FOUND: {
    ar: "الاشتراك المحدد غير متاح ضمن مساحة العمل الحالية.",
    en: "The selected subscription is unavailable in the current workspace.",
    ur: "منتخب کردہ سبسکرپشن موجودہ ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_PAYMENT_CONFIRMATION_INVALID: {
    ar: "لا يمكن تأكيد سجل الدفع اليدوي المحدد في حالته الحالية.",
    en: "The selected manual payment record cannot be confirmed in its current state.",
    ur: "منتخب کردہ دستی ادائیگی کا ریکارڈ اپنی موجودہ حیثیت میں تصدیق نہیں ہو سکتا۔",
  },
  PROJECT_OS_SUPPORT_TICKET_NOT_FOUND: {
    ar: "تذكرة الدعم المحددة غير متاحة ضمن مساحة العمل الحالية.",
    en: "The selected support ticket is unavailable in the current workspace.",
    ur: "منتخب کردہ سپورٹ ٹکٹ موجودہ ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_SUPPORT_SOURCE_DOCUMENT_NOT_ALLOWED: {
    ar: "لا يمكن استخدام هذا المستند كمصدر للمعرفة؛ يجب أن يكون مستندًا معتمدًا ضمن مساحة العمل.",
    en: "This document cannot be used as a knowledge source; it must be an approved document in the workspace.",
    ur: "یہ دستاویز بطور علمی ماخذ استعمال نہیں ہو سکتی؛ یہ ورک اسپیس کی منظور شدہ دستاویز ہونی چاہیے۔",
  },
  PROJECT_OS_RFI_NOT_FOUND: {
    ar: "طلب المعلومات المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected RFI is not available in the current project and workspace.",
    ur: "منتخب کردہ RFI موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_RFI_TRANSITION_INVALID: {
    ar: "انتقال حالة طلب المعلومات المحدد غير مسموح من حالته الحالية.",
    en: "The selected RFI-status transition is not allowed from its current status.",
    ur: "منتخب کردہ RFI کی حیثیت کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_NCR_NOT_FOUND: {
    ar: "سجل عدم المطابقة المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected NCR is not available in the current project and workspace.",
    ur: "منتخب کردہ NCR موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_NCR_TRANSITION_INVALID: {
    ar: "انتقال حالة عدم المطابقة المحدد غير مسموح من حالته الحالية.",
    en: "The selected NCR-status transition is not allowed from its current status.",
    ur: "منتخب کردہ NCR کی حیثیت کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_HSE_OBSERVATION_NOT_FOUND: {
    ar: "ملاحظة HSE المحددة غير متاحة ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected HSE observation is not available in the current project and workspace.",
    ur: "منتخب کردہ HSE مشاہدہ موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_HSE_TRANSITION_INVALID: {
    ar: "انتقال حالة ملاحظة HSE المحدد غير مسموح من حالتها الحالية.",
    en: "The selected HSE-observation transition is not allowed from its current status.",
    ur: "منتخب کردہ HSE مشاہدے کی حیثیت کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_FIELD_REPORT_NOT_FOUND: {
    ar: "التقرير الميداني المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected field report is not available in the current project and workspace.",
    ur: "منتخب کردہ فیلڈ رپورٹ موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_FIELD_REPORT_TRANSITION_INVALID: {
    ar: "انتقال حالة التقرير الميداني المحدد غير مسموح من حالته الحالية.",
    en: "The selected field-report transition is not allowed from its current status.",
    ur: "منتخب کردہ فیلڈ رپورٹ کی حیثیت کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_FIELD_REPORT_WORKFORCE_INVALID: {
    ar: "عدد العاملين في التقرير الميداني يجب أن يكون عددًا صحيحًا بين صفر و100000.",
    en: "The field-report workforce count must be a whole number between 0 and 100000.",
    ur: "فیلڈ رپورٹ میں افرادی قوت کی تعداد 0 اور 100000 کے درمیان کا پورا عدد ہونی چاہیے۔",
  },
  PROJECT_OS_QUALITY_INSPECTION_NOT_FOUND: {
    ar: "فحص الجودة المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected quality inspection is not available in the current project and workspace.",
    ur: "منتخب کردہ معیار کا معائنہ موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_QUALITY_INSPECTION_TRANSITION_INVALID: {
    ar: "انتقال حالة فحص الجودة المحدد غير مسموح من حالته الحالية.",
    en: "The selected quality-inspection transition is not allowed from its current status.",
    ur: "منتخب کردہ معیار کے معائنے کی حیثیت کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_PURCHASE_ORDER_NOT_FOUND: {
    ar: "أمر الشراء المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected purchase order is not available in the current project and workspace.",
    ur: "منتخب کردہ خریداری کا آرڈر موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_PURCHASE_ORDER_TRANSITION_INVALID: {
    ar: "انتقال حالة أمر الشراء المحدد غير مسموح من حالته الحالية.",
    en: "The selected purchase-order transition is not allowed from its current status.",
    ur: "منتخب کردہ خریداری کے آرڈر کی حیثیت کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_PURCHASE_ORDER_REFERENCE_INVALID: {
    ar: "العقد أو الالتزام المحدد لا يطابق الشركة والمشروع الحاليين.",
    en: "The selected contract or commitment does not belong to the current tenant and project.",
    ur: "منتخب کردہ معاہدہ یا وعدہ موجودہ کمپنی اور پروجیکٹ سے تعلق نہیں رکھتا۔",
  },
  PROJECT_OS_CONTROL_LINK_REFERENCE_INVALID: {
    ar: "سجل المصدر أو الهدف المحدد لا يطابق الشركة والمشروع الحاليين.",
    en: "The selected source or target record does not belong to the current tenant and project.",
    ur: "منتخب کردہ ماخذ یا ہدف کا ریکارڈ موجودہ کمپنی اور پروجیکٹ سے تعلق نہیں رکھتا۔",
  },
  PROJECT_OS_CONTROL_LINK_SELF_REFERENCE: {
    ar: "لا يمكن ربط السجل بنفسه.",
    en: "A record cannot be linked to itself.",
    ur: "کوئی ریکارڈ خود اپنے ساتھ نہیں جوڑا جا سکتا۔",
  },
  PROJECT_OS_CONTROL_LINK_DUPLICATE: {
    ar: "الرابط المحدد موجود بالفعل ضمن المشروع.",
    en: "The selected record link already exists in this project.",
    ur: "منتخب کردہ ریکارڈ کا جوڑ اس پروجیکٹ میں پہلے ہی موجود ہے۔",
  },
  PROJECT_OS_CHANGE_REQUEST_NOT_FOUND: {
    ar: "طلب التغيير المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected change request is not available in the current project and workspace.",
    ur: "منتخب کردہ تبدیلی کی درخواست موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_CHANGE_REQUEST_TRANSITION_INVALID: {
    ar: "انتقال حالة طلب التغيير المحدد غير مسموح من حالته الحالية.",
    en: "The selected change-request transition is not allowed from its current status.",
    ur: "منتخب کردہ تبدیلی کی درخواست کی حیثیت کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_ISSUE_NOT_FOUND: {
    ar: "القضية المحددة غير متاحة ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected issue is not available in the current project and workspace.",
    ur: "منتخب کردہ مسئلہ موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_ACTION_NOT_FOUND: {
    ar: "الإجراء المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected action is not available in the current project and workspace.",
    ur: "منتخب کردہ اقدام موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_ESCALATION_TRANSITION_INVALID: {
    ar: "انتقال حالة التصعيد المحدد غير مسموح من حالته الحالية.",
    en: "The selected escalation transition is not allowed from its current status.",
    ur: "منتخب کردہ اضافہ (اسکیلیشن) کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_ESCALATION_NOT_ELIGIBLE: {
    ar: "لا يستوفي هذا السجل شروط التصعيد في حالته الحالية.",
    en: "This record does not meet the escalation conditions in its current state.",
    ur: "یہ ریکارڈ اپنی موجودہ حالت میں اضافے کی شرائط پوری نہیں کرتا۔",
  },
  PROJECT_OS_RESOURCE_ALLOCATION_EXCEEDS_PLAN: {
    ar: "لا يمكن أن تتجاوز وحدات المورد المخصصة وحداته المخططة.",
    en: "Allocated resource units cannot exceed planned resource units.",
    ur: "مختص وسائل کی اکائیاں منصوبہ بند وسائل کی اکائیوں سے زیادہ نہیں ہو سکتیں۔",
  },
  PROJECT_OS_RESOURCE_NOT_FOUND: {
    ar: "المورد المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected resource is not available in the current project and workspace.",
    ur: "منتخب کردہ وسیلہ موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_ASSIGNMENT_NOT_FOUND: {
    ar: "الإسناد المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected assignment is not available in the current project and workspace.",
    ur: "منتخب کردہ تفویض موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_ATTENDANCE_APPROVAL_REQUIRED: {
    ar: "يلزم اعتماد حضور الموظف بحالة حاضر في هذا اليوم قبل تسجيل ساعات العمل.",
    en: "Approved present attendance for this day is required before work hours can be recorded.",
    ur: "کام کے گھنٹے درج کرنے سے پہلے اس دن کی منظور شدہ حاضری درکار ہے۔",
  },
  PROJECT_OS_ATTENDANCE_DAY_EXISTS: {
    ar: "يوجد سجل حضور لهذا الموظف في التاريخ المحدد بالفعل.",
    en: "An attendance record already exists for this employee on the selected date.",
    ur: "منتخب تاریخ پر اس ملازم کا حاضری کا ریکارڈ پہلے ہی موجود ہے۔",
  },
  PROJECT_OS_ATTENDANCE_TRANSITION_INVALID: {
    ar: "انتقال حالة الحضور المطلوب غير مسموح من حالته الحالية.",
    en: "The requested attendance transition is not allowed from its current status.",
    ur: "درخواست کردہ حاضری کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_TIME_ENTRY_DAY_EXISTS: {
    ar: "يوجد سجل ساعات لهذا الإسناد في التاريخ المحدد بالفعل.",
    en: "A work-hours entry already exists for this assignment on the selected date.",
    ur: "منتخب تاریخ پر اس تفویض کے لیے کام کے گھنٹوں کا اندراج پہلے ہی موجود ہے۔",
  },
  PROJECT_OS_TIME_ENTRY_TRANSITION_INVALID: {
    ar: "انتقال حالة ساعات العمل المطلوب غير مسموح من حالته الحالية.",
    en: "The requested work-hours transition is not allowed from its current status.",
    ur: "درخواست کردہ کام کے گھنٹوں کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_IMPORT_TEMPLATE_NOT_READY: {
    ar: "لا يُحفظ القالب إلا بعد تحليل ناجح للملف بأعمدة مكتملة.",
    en: "A template can be saved only after the file was analysed successfully with every required column.",
    ur: "سانچہ صرف اس وقت محفوظ ہوتا ہے جب فائل کا تجزیہ تمام لازمی کالموں کے ساتھ کامیاب ہو جائے۔",
  },
  PROJECT_OS_IMPORT_TEMPLATE_NAME_TAKEN: {
    ar: "هذا الاسم مستعمل لقالب من نوع استيراد آخر في الشركة. اختر اسمًا آخر.",
    en: "This name is already used by a template of another import type in this company. Choose another name.",
    ur: "یہ نام اس کمپنی میں کسی دوسری درآمدی قسم کے سانچے کے لیے پہلے سے استعمال ہو رہا ہے۔ کوئی اور نام منتخب کریں۔",
  },
  PROJECT_OS_IMPORT_TEMPLATE_NOT_FOUND: {
    ar: "القالب غير موجود في هذه الشركة.",
    en: "The template does not exist in this company.",
    ur: "یہ سانچہ اس کمپنی میں موجود نہیں ہے۔",
  },
  PROJECT_OS_PERFORMANCE_EMPLOYEE_LINK_REQUIRED: {
    ar: "يلزم ربط حسابك ببطاقة موظف نشطة لعرض مؤشراتك الفردية.",
    en: "Your account must be linked to an active employee record to view individual indicators.",
    ur: "انفرادی اشاریے دیکھنے کے لیے آپ کا اکاؤنٹ کسی فعال ملازم کے ریکارڈ سے جڑا ہونا چاہیے۔",
  },
  PROJECT_OS_PERFORMANCE_SELF_ONLY: {
    ar: "لا يمكن عرض مؤشرات موظف آخر هنا. تُعرض مؤشراتك، ومؤشرات من يتبعك مباشرة إن كنت تدير الأداء في هذا المشروع.",
    en: "Another employee's indicators cannot be viewed here. You see your own, and those of the people who report to you directly if you manage performance on this project.",
    ur: "یہاں کسی دوسرے ملازم کے اشاریے نہیں دیکھے جا سکتے۔ آپ اپنے اشاریے دیکھتے ہیں، اور اگر آپ اس منصوبے میں کارکردگی کا انتظام کرتے ہیں تو اپنے براہِ راست ماتحتوں کے بھی۔",
  },
  PROJECT_OS_PERFORMANCE_EXCLUSION_REASON_REQUIRED: {
    ar: "أدخل سببًا موثقًا وواضحًا لاستبعاد هذا السجل من المؤشر.",
    en: "Enter a clear documented reason before excluding this record from the indicator.",
    ur: "اس ریکارڈ کو اشاریے سے خارج کرنے سے پہلے واضح اور دستاویزی وجہ لکھیں۔",
  },
  PROJECT_OS_PERFORMANCE_SOURCE_NOT_FOUND: {
    ar: "السجل المطلوب استبعاده غير متاح ضمن مؤشر هذا الموظف والمشروع.",
    en: "The record selected for exclusion is not available in this employee's project indicator.",
    ur: "خارج کرنے کے لیے منتخب کردہ ریکارڈ اس ملازم کے پروجیکٹ اشاریے میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_PERFORMANCE_SOURCE_ALREADY_EXCLUDED: {
    ar: "هذا السجل مستبعد بالفعل بسبب موثق.",
    en: "This record already has a documented exclusion.",
    ur: "اس ریکارڈ کا دستاویزی اخراج پہلے ہی ہو چکا ہے۔",
  },
  PROJECT_OS_PERFORMANCE_OBJECTION_STATEMENT_INVALID: {
    ar: "اكتب اعتراضًا واضحًا لا يقل عن 20 حرفًا قبل الإرسال.",
    en: "Write a clear objection of at least 20 characters before submitting it.",
    ur: "جمع کرنے سے پہلے کم از کم 20 حروف پر مشتمل واضح اعتراض لکھیں۔",
  },
  PROJECT_OS_PERFORMANCE_SELF_SERVICE_REQUIRED: {
    ar: "لا يمكن تقديم الاعتراض إلا من الموظف صاحب المؤشر.",
    en: "Only the employee who owns this indicator can submit an objection.",
    ur: "اعتراض صرف وہ ملازم جمع کر سکتا ہے جس کا یہ اشاریہ ہے۔",
  },
  PROJECT_OS_PERFORMANCE_OBJECTION_NOT_FOUND: {
    ar: "الاعتراض المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected objection is not available in the current project and workspace.",
    ur: "منتخب کردہ اعتراض موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_PERFORMANCE_OBJECTION_TRANSITION_INVALID: {
    ar: "انتقال حالة الاعتراض المطلوب غير مسموح من حالته الحالية.",
    en: "The requested objection transition is not allowed from its current status.",
    ur: "درخواست کردہ اعتراض کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_PERFORMANCE_RESOLUTION_REQUIRED: {
    ar: "أدخل ملاحظة معالجة واضحة قبل إغلاق الاعتراض أو رفضه.",
    en: "Enter a clear resolution note before resolving or rejecting an objection.",
    ur: "اعتراض حل کرنے یا مسترد کرنے سے پہلے واضح فیصلے کا نوٹ لکھیں۔",
  },
  PROJECT_OS_MATERIAL_CODE_EXISTS: {
    ar: "رمز المادة مستخدم بالفعل ضمن مساحة العمل هذه.",
    en: "This material code is already in use in this workspace.",
    ur: "یہ مادّے کا کوڈ اس ورک اسپیس میں پہلے ہی استعمال ہو رہا ہے۔",
  },
  PROJECT_OS_MATERIAL_NOT_FOUND: {
    ar: "المادة المحددة غير متاحة ضمن مساحة العمل هذه.",
    en: "The selected material is not available in this workspace.",
    ur: "منتخب کردہ مادّہ اس ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_WAREHOUSE_CODE_EXISTS: {
    ar: "رمز المستودع مستخدم بالفعل ضمن هذا المشروع.",
    en: "This warehouse code is already in use in this project.",
    ur: "یہ گودام کا کوڈ اس پروجیکٹ میں پہلے ہی استعمال ہو رہا ہے۔",
  },
  PROJECT_OS_WAREHOUSE_NOT_FOUND: {
    ar: "المستودع المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected warehouse is not available in the current project and workspace.",
    ur: "منتخب کردہ گودام موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_WAREHOUSE_INACTIVE: {
    ar: "لا يمكن تسجيل حركة على مستودع غير نشط.",
    en: "An inventory movement cannot be recorded for an inactive warehouse.",
    ur: "غیر فعال گودام میں اسٹاک کی نقل و حرکت درج نہیں کی جا سکتی۔",
  },
  PROJECT_OS_INVENTORY_DELTA_INVALID: {
    ar: "كمية حركة المخزون لا تتوافق مع نوع الاستلام أو الصرف أو التعديل.",
    en: "The inventory quantity does not match the selected receipt, issue, or adjustment type.",
    ur: "اسٹاک کی مقدار منتخب وصولی، اجرا یا ایڈجسٹمنٹ کی قسم سے مطابقت نہیں رکھتی۔",
  },
  PROJECT_OS_INVENTORY_TRANSFER_SAME_PROJECT: {
    ar: "المشروع المصدر والمشروع الوجهة واحد؛ استعمل التحويل بين مستودعات المشروع.",
    en: "The source and destination project are the same; use the transfer between the project's own warehouses.",
    ur: "ماخذ اور منزل کا پروجیکٹ ایک ہی ہے؛ پروجیکٹ کے اپنے گوداموں کے درمیان منتقلی استعمال کریں۔",
  },
  PROJECT_OS_MATERIAL_ISSUE_NOT_FOUND: {
    ar: "عملية الصرف المطلوب الإرجاع منها غير موجودة في هذا المشروع.",
    en: "The issue being returned from does not exist in this project.",
    ur: "جس اجرا سے واپسی ہو رہی ہے وہ اس پروجیکٹ میں موجود نہیں ہے۔",
  },
  PROJECT_OS_MATERIAL_RETURN_EXCEEDS_ISSUE: {
    ar: "الكمية المرجعة أكبر مما بقي من الصرف الأصلي.",
    en: "The returned quantity is more than what remains of the original issue.",
    ur: "واپس کی گئی مقدار اصل اجرا میں باقی رہنے والی مقدار سے زیادہ ہے۔",
  },
  PROJECT_OS_MATERIAL_RETURN_QUANTITY_INVALID: {
    ar: "أدخل كمية إرجاع موجبة.",
    en: "Enter a positive quantity to return.",
    ur: "واپس کرنے کے لیے مثبت مقدار درج کریں۔",
  },
  PROJECT_OS_PMC_ACTIVITY_MODEL_MISMATCH: {
    ar: "هذا النشاط يتبع نموذجًا غير نموذج الوحدة المختارة.",
    en: "This activity belongs to a different model than the chosen unit.",
    ur: "یہ سرگرمی منتخب یونٹ سے مختلف ماڈل کی ہے۔",
  },
  PROJECT_OS_PMC_ACTIVITY_NOT_LINKED_TO_WBS: {
    ar: "هذا النشاط غير مربوط ببند WBS، فلا يمكن تحميل تكلفة عليه. اربطه أولًا.",
    en: "This activity is not linked to a WBS item, so no cost can be charged to it. Link it first.",
    ur: "یہ سرگرمی کسی WBS آئٹم سے نہیں جڑی، اس لیے اس پر لاگت درج نہیں ہو سکتی۔ پہلے اسے جوڑیں۔",
  },
  PROJECT_OS_STOCKTAKE_DUPLICATE_MATERIAL: {
    ar: "مادة مذكورة أكثر من مرة في الجرد؛ لكل مادة سطر واحد.",
    en: "A material appears more than once in the count; give each material one line.",
    ur: "ایک مادّہ گنتی میں ایک سے زیادہ بار آیا ہے؛ ہر مادّے کو ایک ہی قطار دیں۔",
  },
  PROJECT_OS_STOCKTAKE_EMPTY: {
    ar: "الجرد بلا أسطر؛ أضف مادة واحدة على الأقل.",
    en: "The count has no lines; add at least one material.",
    ur: "گنتی میں کوئی قطار نہیں ہے؛ کم از کم ایک مادّہ شامل کریں۔",
  },
  PROJECT_OS_DECISION_OWNER_INVALID: {
    ar: "مالك القرار يجب أن يكون عضوًا نشطًا في الشركة.",
    en: "The decision owner must be an active member of the company.",
    ur: "فیصلے کا مالک کمپنی کا فعال رکن ہونا چاہیے۔",
  },
  PROJECT_OS_DECISION_NOT_FOUND: {
    ar: "القرار غير موجود في هذا المشروع.",
    en: "The decision is not on this project.",
    ur: "یہ فیصلہ اس پروجیکٹ میں موجود نہیں۔",
  },
  PROJECT_OS_DECISION_TRANSITION_INVALID: {
    ar: "لا تصح هذه الخطوة من حالة القرار الحالية (مسودة ← رفع ← اعتماد أو رفض ← تنفيذ، ولا رجوع).",
    en: "This step is not allowed from the decision's current state (draft → submitted → approved or rejected → implemented, no going back).",
    ur: "فیصلے کی موجودہ حالت سے یہ قدم درست نہیں (مسودہ ← پیش ← منظور یا مسترد ← نافذ، واپسی نہیں)۔",
  },
  PROJECT_OS_DECISION_OWNER_REQUIRED: {
    ar: "حدّد مالك القرار قبل رفعه.",
    en: "Name the decision owner before submitting it.",
    ur: "پیش کرنے سے پہلے فیصلے کا مالک مقرر کریں۔",
  },
  PROJECT_OS_DECISION_OWNER_ONLY: {
    ar: "لا يعتمد القرار أو يرفضه إلا مالكه.",
    en: "Only the decision owner can approve or reject it.",
    ur: "صرف فیصلے کا مالک اسے منظور یا مسترد کر سکتا ہے۔",
  },
  PROJECT_OS_DECISION_REASON_REQUIRED: {
    ar: "سبب الرفض إلزامي.",
    en: "A reason is required to reject.",
    ur: "مسترد کرنے کی وجہ لازمی ہے۔",
  },
  PROJECT_OS_DECISION_TEXT_REQUIRED: {
    ar: "اكتب نص القرار.",
    en: "Write the decision's text.",
    ur: "فیصلے کا متن لکھیں۔",
  },
  PROJECT_OS_ACTION_OWNER_ONLY: {
    ar: "لا يُنجز المهمة إلا صاحبها.",
    en: "Only the action's owner can mark it done.",
    ur: "صرف کام کا مالک ہی اسے مکمل کر سکتا ہے۔",
  },
  PROJECT_OS_ACTION_NOT_OPEN: {
    ar: "المهمة ليست مفتوحة (منجزة أو ملغاة).",
    en: "The action is not open (already done or cancelled).",
    ur: "یہ کام کھلا نہیں ہے (مکمل یا منسوخ)۔",
  },
  PROJECT_OS_ACTION_OWNER_INVALID: {
    ar: "صاحب المهمة يجب أن يكون عضوًا نشطًا في الشركة.",
    en: "The action's owner must be an active member of the company.",
    ur: "کام کا مالک کمپنی کا فعال رکن ہونا چاہیے۔",
  },
  PROJECT_OS_UNDO_BATCH_NOT_FOUND: {
    ar: "لا يوجد حفظ بهذا المعرّف في هذا المشروع يمكن التراجع عنه.",
    en: "There is no save with this id on this project to undo.",
    ur: "اس پروجیکٹ میں اس شناخت کے ساتھ کوئی محفوظ کردہ عمل نہیں جسے واپس لیا جا سکے۔",
  },
  PROJECT_OS_ENTRY_NOT_FOUND: {
    ar: "لا يوجد إدخال بهذا المعرّف في هذا المشروع.",
    en: "There is no entry with this id on this project.",
    ur: "اس پروجیکٹ میں اس شناخت کے ساتھ کوئی اندراج نہیں۔",
  },
  PROJECT_OS_ENTRY_NOT_YOURS: {
    ar: "تعدّل أو تحذف إدخالاتك أنت خلال 24 ساعة فقط؛ وما سواها لمدير المشروع.",
    en: "You can edit or delete only your own entries of the last 24 hours; anything else is for the project manager.",
    ur: "آپ صرف پچھلے 24 گھنٹوں کے اپنے اندراجات میں ترمیم یا حذف کر سکتے ہیں؛ باقی پروجیکٹ مینیجر کے لیے ہے۔",
  },
  PROJECT_OS_ENTRY_NOT_LATEST: {
    ar: "هذا الإدخال ليس آخر تغيير على خليته: احذف التغييرات الأحدث أولاً أو اخترها معه.",
    en: "This entry is not its cell's latest change: delete the newer changes first, or choose them with it.",
    ur: "یہ اندراج اپنے خانے کی آخری تبدیلی نہیں: پہلے نئی تبدیلیاں حذف کریں یا انہیں ساتھ منتخب کریں۔",
  },
  PROJECT_OS_ENTRY_ALREADY_REVERSED: {
    ar: "حُذف هذا الإدخال أو عُدّل من قبل.",
    en: "This entry has already been deleted or edited.",
    ur: "یہ اندراج پہلے ہی حذف یا ترمیم ہو چکا ہے۔",
  },
  PROJECT_OS_ENTRY_SAME_STATUS: {
    ar: "الحالة الجديدة هي الحالة الحالية نفسها.",
    en: "The new status is the same as the current one.",
    ur: "نئی حالت موجودہ حالت جیسی ہی ہے۔",
  },
  PROJECT_OS_TRIAL_NAME_MISMATCH: {
    ar: "اكتب اسم المشروع كما هو تماماً للتأكيد.",
    en: "Type the project's name exactly as it is to confirm.",
    ur: "تصدیق کے لیے پروجیکٹ کا نام بالکل ویسا ہی لکھیں۔",
  },
  PROJECT_OS_TRIAL_SAME: {
    ar: "المشروع على هذه الحالة أصلاً.",
    en: "The project is already in this state.",
    ur: "پروجیکٹ پہلے ہی اسی حالت میں ہے۔",
  },
  PROJECT_OS_TRIAL_HAS_APPROVALS: {
    ar: "في المشروع مستخلص أعمال مقاول باطن مُقدَّم أو معتمد: لا تُمسح بيانات مشروع عليه اعتمادات. ألغِ المستخلص أو ارفضه أولاً.",
    en: "The project has a subcontract work confirmation submitted or approved: the data of a project with approvals is not wiped. Cancel or reject the confirmation first.",
    ur: "پروجیکٹ میں ذیلی ٹھیکیدار کی کام کی تصدیق جمع یا منظور شدہ ہے: منظوریوں والے پروجیکٹ کا ڈیٹا صاف نہیں ہوتا۔ پہلے تصدیق منسوخ یا مسترد کریں۔",
  },
  PROJECT_OS_PROJECT_NOT_TRIAL: {
    ar: "حذف بيانات التجربة متاح في مشروع تجريبي فقط.",
    en: "Wiping the trial data is available in a trial project only.",
    ur: "آزمائشی ڈیٹا صاف کرنا صرف آزمائشی پروجیکٹ میں دستیاب ہے۔",
  },
  PROJECT_OS_TRIAL_CHANGED: {
    ar: "تغيّرت البيانات أثناء الحذف ولم يُحفظ شيء. أعد المحاولة.",
    en: "The data changed during the wipe and nothing was saved. Try again.",
    ur: "صاف کرنے کے دوران ڈیٹا بدل گیا اور کچھ محفوظ نہیں ہوا۔ دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_ENTRY_STATUS_INVALID: {
    ar: "اختر حالة من القائمة.",
    en: "Choose a status from the list.",
    ur: "فہرست سے حالت منتخب کریں۔",
  },
  PROJECT_OS_ENTRIES_CHOSEN_INVALID: {
    ar: "اختر من صف واحد إلى 500 صف.",
    en: "Choose between 1 and 500 rows.",
    ur: "1 سے 500 قطاریں منتخب کریں۔",
  },
  PROJECT_OS_ENTRIES_DATE_INVALID: {
    ar: "التاريخ غير صالح.",
    en: "The date is not valid.",
    ur: "تاریخ درست نہیں۔",
  },
  PROJECT_OS_REPORT_ENTRY_FIELD_INVALID: {
    ar: "هذا الحقل لا يُعدَّل من الجدول.",
    en: "This field cannot be edited from the table.",
    ur: "یہ خانہ جدول سے تبدیل نہیں ہوتا۔",
  },
  PROJECT_OS_REPORT_ENTRY_VALUE_INVALID: {
    ar: "القيمة خارج حدودها: رقم موجب للأعداد والساعات (حتى 24) والنسبة (حتى 100)، ونص حتى 5000 حرف.",
    en: "The value is out of range: a positive number for counts, hours (up to 24) and the percentage (up to 100), and text up to 5,000 characters.",
    ur: "قدر حد سے باہر ہے: تعداد، گھنٹوں (24 تک) اور فیصد (100 تک) کے لیے مثبت عدد، اور 5000 حروف تک متن۔",
  },
  PROJECT_OS_REPORT_ENTRY_SAME_VALUE: {
    ar: "القيمة الجديدة هي القيمة الحالية نفسها.",
    en: "The new value is the same as the current one.",
    ur: "نئی قدر موجودہ قدر جیسی ہی ہے۔",
  },
  PROJECT_OS_UNDO_NOT_YOURS: {
    ar: "لا يتراجع عن الحفظ إلا من حفظه؛ صحّح بحفظ جديد.",
    en: "Only the person who saved it can undo a save; correct it with a new save.",
    ur: "محفوظ کرنے والا ہی اسے واپس لے سکتا ہے؛ نئی محفوظ کاری سے درست کریں۔",
  },
  PROJECT_OS_UNDO_EXPIRED: {
    ar: "انتهت مدة التراجع (15 دقيقة من الحفظ)؛ صحّح بحفظ جديد.",
    en: "The undo window (15 minutes after the save) has passed; correct it with a new save.",
    ur: "واپسی کی مدت (محفوظ کرنے کے 15 منٹ بعد تک) ختم ہو گئی؛ نئی محفوظ کاری سے درست کریں۔",
  },
  PROJECT_OS_UNDO_ALREADY_DONE: {
    ar: "تم التراجع عن هذا الحفظ من قبل؛ لا تراجع ثانٍ.",
    en: "This save has already been undone; it cannot be undone twice.",
    ur: "یہ محفوظ کاری پہلے ہی واپس لی جا چکی ہے؛ دوبارہ واپسی نہیں۔",
  },
  PROJECT_OS_PMC_CELL_CHANGED_SINCE_OPENED: {
    ar: "غيّر مستخدم آخر هذا البند بعد أن فتحتَ الصفحة، فلم يُحفظ تعديلك. حدّث الصفحة لترى حالته الحالية ثم عدّل.",
    en: "Another user changed this item after you opened the page, so your edit was not saved. Refresh to see its current status, then edit.",
    ur: "آپ کے صفحہ کھولنے کے بعد کسی اور صارف نے یہ آئٹم بدل دیا، اس لیے آپ کی تبدیلی محفوظ نہیں ہوئی۔ موجودہ حالت دیکھنے کے لیے صفحہ تازہ کریں، پھر تبدیلی کریں۔",
  },
  PROJECT_OS_UNDO_CELLS_CONFIRMED: {
    ar: "بعض فلل هذا الحفظ دخلت إثبات أعمال مقاول مُرسَلًا أو معتمدًا، فلا يُتراجع عنه: التراجع يترك مطالبة بلا إنجاز. صحّح الإنجاز بحفظ جديد بعد معالجة الإثبات.",
    en: "Some villas of this save are in a subcontractor's work confirmation that is submitted or approved, so it is not undone: undoing it would leave a claim with no progress behind it. Correct the progress by a new save once the confirmation is dealt with.",
    ur: "اس محفوظ کردہ کے کچھ ولاز ٹھیکیدار کے بھیجے گئے یا منظور شدہ کام کی تصدیق میں ہیں، اس لیے اسے واپس نہیں کیا جاتا: واپسی دعوے کو بغیر پیش رفت کے چھوڑ دے گی۔ تصدیق نمٹنے کے بعد نئی محفوظ کاری سے پیش رفت درست کریں۔",
  },
  PROJECT_OS_UNDO_CELLS_CHANGED: {
    ar: "تغيّرت فلل من هذا الحفظ بعده، فلا تراجع؛ صحّح بحفظ جديد.",
    en: "Villas of this save changed after it, so it cannot be undone; correct it with a new save.",
    ur: "اس محفوظ کاری کے بعد اس کے ولاز بدل گئے، اس لیے واپسی نہیں؛ نئی محفوظ کاری سے درست کریں۔",
  },
  PROJECT_OS_STOCKTAKE_QUICK_STOPPED: {
    ar: "الجرد السريع موقوف؛ سجّل الجرد من «الجرد بالاعتماد» في صفحة المستودع، فيعتمده شخص غير الذي فتحه.",
    en: "The quick count is stopped; record the count through «Approved stocktake» on the warehouse page, approved by someone other than the person who opened it.",
    ur: "فوری گنتی بند ہے؛ گنتی گودام کے صفحے پر «منظور شدہ گنتی» سے درج کریں، جسے کھولنے والے کے علاوہ کوئی اور منظور کرے۔",
  },
  PROJECT_OS_STOCKTAKE_QUANTITY_INVALID: {
    ar: "الكمية المعدودة يجب أن تكون صفرًا أو أكثر.",
    en: "A counted quantity must be zero or more.",
    ur: "گنی گئی مقدار صفر یا اس سے زیادہ ہونی چاہیے۔",
  },
  PROJECT_OS_MATERIAL_NOT_APPROVED: {
    ar: "هذه المادة لم يعتمد الاستشاري تسليمها، وسياسة الشركة تمنع صرفها.",
    en: "This material's approval submittal has not been approved, and the company's policy blocks issuing it.",
    ur: "اس مادّے کی منظوری کی جمع شدہ دستاویز ابھی منظور نہیں ہوئی، اور کمپنی کی پالیسی اس کے اجرا کو روکتی ہے۔",
  },
  PROJECT_OS_POLICY_CODES_INVALID: {
    ar: "رموز القبول غير صالحة؛ استعمل رموزًا من حرف إلى أربعة (أحرف وأرقام).",
    en: "The acceptance codes are not valid; use codes of one to four letters or digits.",
    ur: "قبولیت کے کوڈ درست نہیں ہیں؛ ایک سے چار حروف یا ہندسوں کے کوڈ استعمال کریں۔",
  },
  PROJECT_OS_QC_NOT_ACCEPTED: {
    ar: "لا يُحتسب النشاط مكتملًا قبل قبول فحص الجودة لهذه الوحدة وهذا النشاط، وسياسة الشركة تمنع ذلك.",
    en: "An activity cannot be complete before quality has accepted an inspection of this unit and activity, and the company's policy blocks it.",
    ur: "کسی سرگرمی کو مکمل کرنے سے پہلے اس یونٹ اور سرگرمی کے معائنے کو معیار کی ٹیم نے قبول کرنا ضروری ہے، اور کمپنی کی پالیسی اس کو روکتی ہے۔",
  },
  PROJECT_OS_SITE_REPORT_NOT_YOUR_STEP: {
    ar: "هذه الخطوة من سلسلة اعتماد التقارير مسندة في هذا المشروع إلى شخص آخر.",
    en: "This step of the report approval chain is assigned to someone else on this project.",
    ur: "رپورٹ کی منظوری کے سلسلے کا یہ مرحلہ اس پروجیکٹ میں کسی اور کے سپرد ہے۔",
  },
  PROJECT_OS_SITE_REPORT_STEP_OUT_OF_ORDER: {
    ar: "لا تتم هذه الخطوة الآن: الترتيب أعدّه ثم راجعه ثم اعتمده، والتقرير ليس عند هذه الخطوة.",
    en: "This step cannot be taken now: the order is prepare, then review, then approve, and the report is not at this step.",
    ur: "یہ مرحلہ ابھی نہیں ہو سکتا: ترتیب تیاری، پھر جائزہ، پھر منظوری ہے، اور رپورٹ اس مرحلے پر نہیں ہے۔",
  },
  PROJECT_OS_SITE_REPORT_LABOUR_TOO_MANY: {
    ar: "عدد العمالة في خلية واحدة أكثر من 5000: راجع الرقم (غالبًا زيادة صفر).",
    en: "A labour cell holds more than 5,000 people: check the figure (often an extra zero).",
    ur: "ایک خانے میں 5,000 سے زیادہ مزدور ہیں؛ عدد جانچیں (اکثر ایک صفر زیادہ ہوتا ہے)۔",
  },
  PROJECT_OS_SITE_REPORT_EQUIPMENT_TOO_MANY: {
    ar: "عدد المعدّات لآلة واحدة أكثر من 1000: راجع الرقم.",
    en: "A machine count is above 1,000: check the figure.",
    ur: "ایک مشین کی تعداد 1,000 سے زیادہ ہے؛ عدد جانچیں۔",
  },
  PROJECT_OS_SITE_REPORT_TEMPERATURE_RANGE: {
    ar: "درجة الحرارة خارج المعقول (من -20 إلى 70 مئوية): راجع الرقم.",
    en: "The temperature is out of range (-20 to 70 °C): check the figure.",
    ur: "درجہ حرارت حد سے باہر ہے (-20 سے 70 °C)؛ عدد جانچیں۔",
  },
  PROJECT_OS_SITE_REPORT_LABOUR_DUPLICATE: {
    ar: "خلية العمالة نفسها (الشركة والدور والوردية) مكررة في التقرير. اجمعها في سطر واحد.",
    en: "The same labour cell (company, role and shift) appears twice in the report. Put it on one row.",
    ur: "رپورٹ میں ایک ہی مزدور خانہ (کمپنی، کردار اور شفٹ) دو بار ہے۔ اسے ایک قطار میں رکھیں۔",
  },
  PROJECT_OS_SITE_REPORT_EQUIPMENT_DUPLICATE: {
    ar: "المعدة نفسها مكررة في التقرير. اكتب عددها وساعاتها في سطر واحد.",
    en: "The same machine appears twice in the report. Enter its count and hours on one row.",
    ur: "رپورٹ میں ایک ہی مشین دو بار ہے۔ اس کی تعداد اور گھنٹے ایک قطار میں لکھیں۔",
  },
  PROJECT_OS_SITE_REPORT_REFERENCE_NOT_FOUND: {
    ar: "شركة أو دور عمالة أو معدة في التقرير ليست من قوائم هذا المشروع.",
    en: "A company, labour role or machine in the report is not in this project's lists.",
    ur: "رپورٹ میں کوئی کمپنی، مزدور کردار یا مشین اس پروجیکٹ کی فہرستوں میں نہیں ہے۔",
  },
  PROJECT_OS_SITE_REPORT_DATE_FIXED: {
    ar: "يوم التقرير لا يتغير بعد حفظه. لتقرير يوم آخر أنشئ تقريرًا جديدًا.",
    en: "A saved report's day does not change. For another day, start a new report.",
    ur: "محفوظ رپورٹ کا دن نہیں بدلتا۔ کسی اور دن کے لیے نئی رپورٹ شروع کریں۔",
  },
  PROJECT_OS_SITE_REPORT_COPY_WHICH: {
    ar: "لليوم السابق أكثر من تقرير: اختر التقرير الذي تنسخ منه.",
    en: "The previous day has more than one report: choose the one to copy from.",
    ur: "پچھلے دن کی ایک سے زیادہ رپورٹس ہیں: وہ رپورٹ منتخب کریں جس سے نقل کرنی ہے۔",
  },
  PROJECT_OS_SITE_REPORT_SAVE_WHICH: {
    ar: "لك أكثر من تقرير لهذا اليوم، والحفظ لم يحدّد أيّها. حدّث الصفحة وافتح التقرير المقصود من «تقارير حديثة» ثم احفظه.",
    en: "You have more than one report for this day and the save did not say which. Reload the page, open the report from «Recent reports» and save it.",
    ur: "اس دن کی آپ کی ایک سے زیادہ رپورٹس ہیں اور محفوظ کرتے وقت یہ نہیں بتایا گیا کہ کون سی۔ صفحہ دوبارہ لوڈ کریں، «حالیہ رپورٹس» سے مطلوبہ رپورٹ کھولیں اور محفوظ کریں۔",
  },
  PROJECT_OS_SITE_REPORT_EXISTS: {
    ar: "لك تقرير لهذا اليوم بالفعل، فلا يُنسخ فوقه. افتح التقرير الموجود.",
    en: "You already have a report for this day, so nothing is copied over it. Open the existing report.",
    ur: "اس دن کی آپ کی رپورٹ پہلے سے موجود ہے، اس لیے اس پر کچھ نقل نہیں ہوگا۔ موجودہ رپورٹ کھولیں۔",
  },
  PROJECT_OS_SITE_REPORT_NOTHING_TO_COPY: {
    ar: "لا تقرير سابق لك في هذا المشروع يُنسخ منه.",
    en: "You have no earlier report on this project to copy from.",
    ur: "اس پروجیکٹ میں آپ کی کوئی پچھلی رپورٹ نہیں جس سے نقل کیا جائے۔",
  },
  PROJECT_OS_SITE_REPORT_DATE_FUTURE: {
    ar: "لا يُكتب تقرير يومي بتاريخ مستقبلي.",
    en: "A daily report cannot be dated in the future.",
    ur: "روزانہ رپورٹ کی تاریخ مستقبل کی نہیں ہو سکتی۔",
  },
  PROJECT_OS_SITE_REPORT_DATE_INVALID: {
    ar: "تاريخ التقرير غير صالح.",
    en: "The report date is not valid.",
    ur: "رپورٹ کی تاریخ درست نہیں ہے۔",
  },
  PROJECT_OS_SITE_REPORT_EMPTY: {
    ar: "التقرير فارغ؛ أضف بندًا أو ملخصًا قبل الإرسال.",
    en: "The report is empty; add a line or a summary before sending.",
    ur: "رپورٹ خالی ہے؛ بھیجنے سے پہلے ایک قطار یا خلاصہ شامل کریں۔",
  },
  PROJECT_OS_SITE_REPORT_LINE_INVALID: {
    ar: "بند التقرير ناقص: العمالة والمعدات تحتاج اسمًا وعددًا موجبًا، وبند العمل يحتاج وصفًا أو حالة.",
    en: "A report line is incomplete: labour and equipment need a name and a positive number, and a work line needs a description or a status.",
    ur: "رپورٹ کی ایک قطار نامکمل ہے: افرادی قوت اور آلات کے لیے نام اور مثبت عدد درکار ہے، اور کام کی قطار کے لیے تفصیل یا حیثیت ضروری ہے۔",
  },
  PROJECT_OS_SITE_REPORT_CORRECTION_NOT_SENT: {
    ar: "التقرير ما زال بيد معدّه؛ عدّله مباشرة. التصحيح يُسجَّل فقط على تقرير أُرسل أو اعتُمد.",
    en: "The report is still in its preparer's hands; edit it directly. A correction is recorded only on a report that was sent or approved.",
    ur: "رپورٹ ابھی تیار کنندہ کے پاس ہے؛ اسے براہِ راست درست کریں۔ تصحیح صرف بھیجی یا منظور شدہ رپورٹ پر درج ہوتی ہے۔",
  },
  PROJECT_OS_SITE_REPORT_CORRECTION_EMPTY: {
    ar: "اكتب ما الذي يُصحَّح وما الصحيح.",
    en: "Write what is being corrected and what is right.",
    ur: "لکھیں کہ کیا درست کیا جا رہا ہے اور صحیح کیا ہے۔",
  },
  PROJECT_OS_PERIOD_FROM_REQUIRED: {
    ar: "حدّد بداية الفترة.",
    en: "Give the start of the period.",
    ur: "مدت کا آغاز بتائیں۔",
  },
  PROJECT_OS_PERIOD_INVERTED: {
    ar: "نهاية الفترة قبل بدايتها.",
    en: "The end of the period is before its start.",
    ur: "مدت کا اختتام اس کے آغاز سے پہلے ہے۔",
  },
  PROJECT_OS_PMC_SCOPE_ENGINEER_NOT_SET: {
    ar: "لا مهندس مسؤول مُسمّى لهذا البلوك أو هذه المرحلة.",
    en: "No engineer in charge is named for this block or phase.",
    ur: "اس بلاک یا مرحلے کے لیے کوئی ذمہ دار انجینئر نامزد نہیں۔",
  },
  PROJECT_OS_PMC_SCOPE_UNKNOWN: {
    ar: "هذا البلوك أو هذه المرحلة غير موجودة في المشروع.",
    en: "This block or phase does not exist in the project.",
    ur: "یہ بلاک یا مرحلہ اس پروجیکٹ میں موجود نہیں ہے۔",
  },
  PROJECT_OS_PMC_SCOPE_ENGINEER_NOT_A_MEMBER: {
    ar: "المهندس المختار ليس عضوًا فعّالًا في الشركة.",
    en: "The chosen engineer is not an active member of the company.",
    ur: "منتخب انجینئر کمپنی کا فعال رکن نہیں ہے۔",
  },
  // owner's order 2026-12-20: the manpower sheet import into a daily report (server/manpowerImport.ts)
  PROJECT_OS_MANPOWER_FILE_INVALID: {
    ar: "تعذّر قراءة ملف القوى العاملة: لم يُعثر على جدول العمالة المباشرة أو غير المباشرة، أو فيه خلايا غير صالحة. راجع المعاينة.",
    en: "The manpower file could not be read: no direct or indirect manpower table was found, or it has invalid cells. Check the preview.",
    ur: "افرادی قوت کی فائل نہیں پڑھی جا سکی: براہِ راست یا بالواسطہ افرادی قوت کا جدول نہیں ملا، یا اس میں غلط خانے ہیں۔ پیش منظر دیکھیں۔",
  },
  PROJECT_OS_MANPOWER_FILE_TOO_LARGE: {
    ar: "ملف القوى العاملة أكبر من 3 ميجابايت.",
    en: "The manpower file is larger than 3 MB.",
    ur: "افرادی قوت کی فائل 3 MB سے بڑی ہے۔",
  },
  PROJECT_OS_MANPOWER_UNMATCHED: {
    ar: "في الملف مهن أو شركات لا تطابق قوائم المشروع. اختر لكل منها: ربطها بموجود، أو إضافتها، أو تخطيها.",
    en: "The file has roles or companies that do not match the project's lists. For each, map it to an existing one, add it, or skip it.",
    ur: "فائل میں ایسے پیشے یا کمپنیاں ہیں جو منصوبے کی فہرستوں سے نہیں ملتیں۔ ہر ایک کے لیے: موجودہ سے جوڑیں، شامل کریں، یا چھوڑ دیں۔",
  },
  PROJECT_OS_MANPOWER_CHOICE_INVALID: {
    ar: "أحد الاختيارات يشير إلى مهنة أو شركة ليست في هذا المشروع أو ليست من الفئة نفسها.",
    en: "A choice names a role or company that is not on this project, or not of the same category.",
    ur: "ایک انتخاب ایسے پیشے یا کمپنی کا ہے جو اس منصوبے میں نہیں، یا اسی زمرے کا نہیں۔",
  },
  PROJECT_OS_MANPOWER_ADD_NOT_ALLOWED: {
    ar: "إضافة مهنة أو شركة إلى قوائم المشروع تتطلب صلاحية إدارة المشروع. اربطها بموجود أو تخطَّها.",
    en: "Adding a role or a company to the project's lists needs the project-management permission. Map it to an existing one or skip it.",
    ur: "منصوبے کی فہرستوں میں پیشہ یا کمپنی شامل کرنے کے لیے پروجیکٹ مینجمنٹ کی اجازت درکار ہے۔ موجودہ سے جوڑیں یا چھوڑ دیں۔",
  },
  PROJECT_OS_MANPOWER_ROLE_NAME_TAKEN: {
    ar: "اسم المهنة مستعمل في المشروع (في الفئة الأخرى أو لمهنة معطّلة)، فلا تُضاف مرة ثانية. اربطها بمهنة موجودة أو تخطَّها.",
    en: "The role's name is already used on the project (in the other category, or by an inactive role), so it cannot be added again. Map it or skip it.",
    ur: "اس پیشے کا نام منصوبے میں پہلے سے استعمال ہے (دوسرے زمرے میں یا غیر فعال پیشے کے لیے)، اس لیے دوبارہ شامل نہیں ہو سکتا۔ جوڑیں یا چھوڑ دیں۔",
  },
  PROJECT_OS_MANPOWER_DATE_MISMATCH: {
    ar: "تاريخ الملف لا يطابق تاريخ التقرير. اختر صراحةً الاستيراد إلى يوم التقرير المفتوح.",
    en: "The file's date does not match the report's date. Choose explicitly to import into the open report's day.",
    ur: "فائل کی تاریخ رپورٹ کی تاریخ سے نہیں ملتی۔ واضح طور پر کھلی رپورٹ کے دن میں درآمد کا انتخاب کریں۔",
  },
  // owner's order 2026-12-20: the daily report document (Word / PDF) import into a daily report (server/dailyReportDocumentImport.ts)
  PROJECT_OS_DAILY_DOC_FILE_INVALID: {
    ar: "تعذّر قراءة الملف تقريرًا يوميًا: ليس Word (docx) ولا PDF، أو لم يُعثر فيه على أقسام التقرير، أو فيه قيم غير صالحة. راجع المعاينة.",
    en: "The file could not be read as a daily report: it is not Word (docx) or PDF, no report sections were found, or it holds invalid values. Check the preview.",
    ur: "فائل روزانہ رپورٹ کے طور پر نہیں پڑھی جا سکی: یہ Word (docx) یا PDF نہیں، رپورٹ کے حصے نہیں ملے، یا اس میں غلط قدریں ہیں۔ پیش منظر دیکھیں۔",
  },
  PROJECT_OS_DAILY_DOC_FILE_TOO_LARGE: {
    ar: "ملف التقرير أكبر من المسموح (20 ميجابايت).",
    en: "The report file is larger than allowed (20 MB).",
    ur: "رپورٹ کی فائل اجازت سے بڑی ہے (20 MB)۔",
  },
  PROJECT_OS_INVEST_INPUT_INVALID: {
    ar: "بعض أرقام الدراسة غير ممكنة. صحّح الحقول المعلّمة ثم احسب.",
    en: "Some of the study's figures are impossible. Correct the marked fields, then calculate.",
    ur: "مطالعے کے کچھ اعداد ممکن نہیں۔ نشان زدہ خانے درست کریں، پھر حساب کریں۔",
  },
  PROJECT_OS_INVEST_FILE_EMPTY: {
    ar: "الملف فارغ. اختر دراسة الجدوى بصيغة Excel أو CSV أو PDF.",
    en: "The file is empty. Choose the feasibility study as Excel, CSV or PDF.",
    ur: "فائل خالی ہے۔ فزیبلٹی اسٹڈی Excel، CSV یا PDF میں منتخب کریں۔",
  },
  PROJECT_OS_INVEST_FILE_TOO_LARGE: {
    ar: "الملف أكبر من 3 ميغابايت. احفظ ورقة الافتراضات وحدها وأعد المحاولة.",
    en: "The file is larger than 3 MB. Save the assumptions sheet on its own and try again.",
    ur: "فائل 3 میگابائٹ سے بڑی ہے۔ مفروضات والی شیٹ الگ محفوظ کر کے دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_INVEST_FILE_UNSUPPORTED: {
    ar: "هذه الصيغة لا تُقرأ. ارفع ملف Excel (‎.xlsx) أو CSV أو PDF.",
    en: "This format cannot be read. Upload an Excel (.xlsx), CSV or PDF file.",
    ur: "یہ فارمیٹ نہیں پڑھا جا سکتا۔ Excel (.xlsx)، CSV یا PDF فائل اپ لوڈ کریں۔",
  },
  PROJECT_OS_INVEST_FILE_UNREADABLE: {
    ar: "تعذرت قراءة الملف. قد يكون تالفاً أو محمياً بكلمة مرور أو صورة ممسوحة.",
    en: "The file could not be read. It may be damaged, password-protected or a scanned image.",
    ur: "فائل نہیں پڑھی جا سکی۔ ہو سکتا ہے خراب ہو، پاس ورڈ سے محفوظ ہو یا اسکین شدہ تصویر ہو۔",
  },
  PROJECT_OS_INVEST_ACTUALS_INVALID: {
    ar: "بعض الأرقام الفعلية لا تصح لهذه الدراسة. صحّح الحقول المعلَّمة.",
    en: "Some of the actual figures cannot be true of this study. Fix the marked fields.",
    ur: "کچھ اصل اعداد اس مطالعے کے لیے درست نہیں۔ نشان زدہ خانے درست کریں۔",
  },
  PROJECT_OS_INVEST_STUDY_NOT_FOUND: {
    ar: "لم نجد هذه الدراسة في دراساتك المحفوظة.",
    en: "This study is not among your saved studies.",
    ur: "یہ مطالعہ آپ کے محفوظ مطالعوں میں نہیں ملا۔",
  },
  PROJECT_OS_INVEST_STUDY_LIMIT: {
    ar: "وصلت إلى 50 دراسة محفوظة. احذف دراسة قديمة ثم احفظ.",
    en: "You have 50 saved studies. Delete an old one, then save.",
    ur: "آپ کے 50 محفوظ مطالعے ہیں۔ کوئی پرانا حذف کریں، پھر محفوظ کریں۔",
  },
  PROJECT_OS_INVEST_CHECK_LIMIT: {
    ar: "لهذه الدراسة 120 متابعة، وهو الحد. احفظها كدراسة جديدة لتكمل.",
    en: "This study has 120 follow-ups, the limit. Save it as a new study to continue.",
    ur: "اس مطالعے کے 120 جائزے ہیں، جو حد ہے۔ جاری رکھنے کے لیے اسے نئے مطالعے کے طور پر محفوظ کریں۔",
  },
  PROJECT_OS_INVEST_EXPORT_LOCKED: {
    ar: "تصدير النتائج يُفتح بعد تأكيد الدفع من الخادم، ولم يُخصم أي مبلغ.",
    en: "Exporting the results opens once the server confirms payment; nothing was charged.",
    ur: "نتائج کی برآمد سرور پر ادائیگی کی تصدیق کے بعد کھلتی ہے؛ کچھ وصول نہیں ہوا۔",
  },
  PROJECT_OS_COLLECTIONS_TRIAL_UNAVAILABLE: {
    ar: "تجربة وكيل التحصيل غير متاحة الآن.",
    en: "The Collections Agent trial isn't available right now.",
    ur: "کلیکشنز ایجنٹ کی آزمائش ابھی دستیاب نہیں۔",
  },
  PROJECT_OS_COLLECTIONS_TRIAL_ENDED: {
    ar: "انتهت تجربتك. لم يُخصم أي مبلغ.",
    en: "Your trial has ended. Nothing was charged.",
    ur: "آپ کی آزمائش ختم ہو گئی۔ کچھ وصول نہیں ہوا۔",
  },
  PROJECT_OS_COLLECTIONS_EXPORT_NEEDS_PAYMENT: {
    ar: "التصدير يحتاج تأكيد الدفع.",
    en: "Export needs a confirmed payment.",
    ur: "ایکسپورٹ کے لیے ادائیگی کی تصدیق درکار ہے۔",
  },
  PROJECT_OS_COLLECTIONS_FILE_TOO_LARGE: {
    ar: "الملفات أكبر من 3 ميجابايت مجتمعة.",
    en: "The files are larger than 3 MB together.",
    ur: "فائلیں مل کر 3 MB سے بڑی ہیں۔",
  },
  PROJECT_OS_COLLECTIONS_FILE_EMPTY: {
    ar: "الملف فارغ.",
    en: "The file is empty.",
    ur: "فائل خالی ہے۔",
  },
  PROJECT_OS_COLLECTIONS_NOTHING_TO_READ: {
    ar: "اختر ملف Excel أو CSV، أو الصق الجدول، أو أضف فاتورة.",
    en: "Choose an Excel or CSV file, paste the sheet, or add an invoice.",
    ur: "Excel یا CSV فائل منتخب کریں، شیٹ چسپاں کریں، یا انوائس شامل کریں۔",
  },
  PROJECT_OS_COLLECTIONS_SHEET_UNREADABLE: {
    ar: "تعذّرت قراءة ملف Excel. احفظه بصيغة xlsx أو CSV وأعد المحاولة.",
    en: "The Excel file couldn't be read. Save it as xlsx or CSV and try again.",
    ur: "Excel فائل نہیں پڑھی جا سکی۔ اسے xlsx یا CSV میں محفوظ کر کے دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_COLLECTIONS_NOTHING_IMPORTED: {
    ar: "لم تُستورد أي فاتورة من الملف.",
    en: "No invoice was imported from the file.",
    ur: "فائل سے کوئی انوائس درآمد نہیں ہوئی۔",
  },
  PROJECT_OS_ZDE_TRIAL_UNAVAILABLE: {
    ar: "التجربة غير متاحة الآن.",
    en: "The trial isn't available right now.",
    ur: "آزمائش ابھی دستیاب نہیں۔",
  },
  // D126 (#867): the document engine's answers to the Autopilot (POST /api/engine/documents/read)
  PROJECT_OS_ENGINE_READ: {
    ar: "قُرئ المستند.",
    en: "The document was read.",
    ur: "دستاویز پڑھ لی گئی۔",
  },
  PROJECT_OS_ENGINE_UNAUTHORIZED: {
    ar: "رُفض الطلب: مفتاح محرك المستندات غير صحيح أو غير مضبوط.",
    en: "Refused: the document engine key is wrong or not set.",
    ur: "مسترد: دستاویز انجن کی کلید غلط ہے یا سیٹ نہیں۔",
  },
  PROJECT_OS_ENGINE_BAD_REQUEST: {
    ar: "الطلب ناقص: يلزم اسم الملف ومحتواه.",
    en: "The request is incomplete: the file name and its content are required.",
    ur: "درخواست نامکمل ہے: فائل کا نام اور مواد ضروری ہیں۔",
  },
  PROJECT_OS_ENGINE_FAILED: {
    ar: "تعذّرت قراءة المستند الآن. جرّب مرة أخرى بعد قليل.",
    en: "The document could not be read just now. Try again shortly.",
    ur: "دستاویز ابھی نہیں پڑھی جا سکی۔ تھوڑی دیر بعد دوبارہ کوشش کریں۔",
  },
  // owner, 2026-12-23: a tool in OWN_FILE_CLOSED (shared/storeCatalog.ts) reads no buyer's own file or figures until its quality check passes
  PROJECT_OS_OWN_FILE_CLOSED: {
    ar: "نراجع دقة الأداة على ملفات أكثر، ونفتح التجربة على ملفك قريباً. اترك بريدك ونخبرك.",
    en: "We are checking the tool's accuracy on more files, and will open the trial on your own file soon. Leave your e-mail and we will tell you.",
    ur: "ہم ٹول کی درستگی مزید فائلوں پر جانچ رہے ہیں، اور جلد آپ کی اپنی فائل پر ٹرائل کھولیں گے۔ اپنی ای میل چھوڑیں، ہم آپ کو بتائیں گے۔",
  },
  // server/zatcaTry.ts: the e-invoice month checker takes at most 25 MB of files at once
  PROJECT_OS_XML_MONTH_TOO_BIG: {
    ar: "الملفات أكبر من 25 ميغابايت في المرة الواحدة. قسّم الشهر إلى دفعتين.",
    en: "The files are over 25 MB at once. Split the month into two batches.",
    ur: "فائلیں ایک بار میں 25 MB سے بڑی ہیں۔ مہینے کو دو حصوں میں تقسیم کریں۔",
  },
  // server/zatcaMonth.ts: the PDF reader could not load, so no file of the month is judged rather than a PDF called «no XML»
  PROJECT_OS_XML_MONTH_PDF_UNAVAILABLE: {
    ar: "تعذّر فتح ملفات PDF والصور الآن، فلم نفحص الشهر ولم نحكم على أي فاتورة. أعد المحاولة بعد قليل، أو ارفع ملفات XML وحدها.",
    en: "PDF files and photos can't be opened right now, so the month was not checked and no invoice was judged. Try again shortly, or upload the XML files alone.",
    ur: "PDF فائلیں اور تصاویر ابھی نہیں کھل سکتیں، اس لیے مہینہ نہیں جانچا گیا اور کسی انوائس پر فیصلہ نہیں ہوا۔ تھوڑی دیر بعد دوبارہ کوشش کریں، یا صرف XML فائلیں اپ لوڈ کریں۔",
  },
  // coordinator, 2026-12-25: a tool open to try on the buyer's own data but not on sale yet (shared/storeCatalog.ts SALE_HELD)
  PROJECT_OS_SALE_HELD: {
    ar: "البيع لم يُفتح بعد لهذه الأداة. جرّبها الآن مجاناً، واترك بريدك ونخبرك حين يُفتح.",
    en: "Sale has not opened yet for this tool. Try it now, free, and leave your e-mail: we will tell you when it opens.",
    ur: "اس ٹول کی فروخت ابھی شروع نہیں ہوئی۔ اسے ابھی مفت آزمائیں، اور اپنی ای میل چھوڑیں، فروخت شروع ہونے پر ہم آپ کو بتائیں گے۔",
  },
  // server/cvNow.ts: the instant designed CV
  PROJECT_OS_CV_NAME_MISSING: {
    ar: "اكتب اسمك أولاً بلغة هذه النسخة، ثم نزّل الملف.",
    en: "Write your name in this copy's language first, then download the file.",
    ur: "پہلے اس نسخے کی زبان میں اپنا نام لکھیں، پھر فائل ڈاؤن لوڈ کریں۔",
  },
  PROJECT_OS_CV_MAIL_OFF: {
    ar: "تعذّر إرسال البريد الآن. نزّل ملفاتك من الصفحة نفسها.",
    en: "The e-mail can't be sent right now. Download your files from the page itself.",
    ur: "ای میل ابھی نہیں بھیجی جا سکتی۔ اپنی فائلیں اسی صفحے سے ڈاؤن لوڈ کریں۔",
  },
  // server/experimentalExport.ts: a file kind that cannot carry the notice «تجريبي» is held back
  PROJECT_OS_EXPERIMENTAL_KIND_UNKNOWN: {
    ar: "هذا النوع من الملفات لا يُصدَّر من أداة تجريبية. اختر Excel أو PDF.",
    en: "An experimental tool cannot export this kind of file. Choose Excel or PDF.",
    ur: "تجرباتی ٹول اس قسم کی فائل ایکسپورٹ نہیں کرتا۔ Excel یا PDF منتخب کریں۔",
  },
  PROJECT_OS_ZDE_TRIAL_ENDED: {
    ar: "انتهت تجربتك. لم يُخصم أي مبلغ.",
    en: "Your trial has ended. Nothing was charged.",
    ur: "آپ کی آزمائش ختم ہو گئی۔ کچھ وصول نہیں ہوا۔",
  },
  PROJECT_OS_ZDE_EXPORT_NEEDS_PAYMENT: {
    ar: "التصدير يحتاج تأكيد الدفع.",
    en: "Export needs a confirmed payment.",
    ur: "ایکسپورٹ کے لیے ادائیگی کی تصدیق درکار ہے۔",
  },
  PROJECT_OS_ZDE_FILE_TOO_LARGE: {
    ar: "الملف أكبر من 3 ميجابايت.",
    en: "The file is larger than 3 MB.",
    ur: "فائل 3 MB سے بڑی ہے۔",
  },
  PROJECT_OS_ZDE_FILE_EMPTY: {
    ar: "الملف فارغ.",
    en: "The file is empty.",
    ur: "فائل خالی ہے۔",
  },
  PROJECT_OS_ZDE_NO_CLAIM_LINES: {
    ar: "لم تُقرأ أسطر بنود في هذا المستخلص، فلا يُجهَّز ملف TASLEEM Money.",
    en: "No item lines were read in this payment claim, so the TASLEEM Money file can't be prepared.",
    ur: "اس بل میں آئٹم کی سطریں نہیں پڑھی گئیں، اس لیے TASLEEM Money کی فائل تیار نہیں ہو سکتی۔",
  },
  PROJECT_OS_DAILY_DOC_FILE_MISSING: {
    ar: "لم يُرسل ملف التقرير.",
    en: "No report file was sent.",
    ur: "رپورٹ کی فائل نہیں بھیجی گئی۔",
  },
  PROJECT_OS_DAILY_DOC_UNMATCHED: {
    ar: "في الملف شركات أو معدات أو فئات عمالة تنتظر اختيارًا، أو قسم عمالة يخالف الملف دون أن تختار الاستبدال أو الإبقاء. أكمل الاختيارات في المعاينة.",
    en: "The file has companies, machines or labour categories waiting for a choice, or a labour section that differs from the file with no choice to replace or keep it. Complete the choices in the preview.",
    ur: "فائل میں کمپنیاں، مشینیں یا لیبر کے زمرے انتخاب کے منتظر ہیں، یا لیبر کا حصہ فائل سے مختلف ہے اور بدلنے یا رکھنے کا انتخاب نہیں ہوا۔ پیش منظر میں انتخاب مکمل کریں۔",
  },
  PROJECT_OS_DAILY_DOC_CHOICE_INVALID: {
    ar: "أحد الاختيارات يشير إلى شركة أو معدة أو مهنة ليست في هذا المشروع أو ليست من الفئة نفسها.",
    en: "A choice names a company, machine or role that is not on this project, or not of the same category.",
    ur: "ایک انتخاب ایسی کمپنی، مشین یا پیشے کا ہے جو اس منصوبے میں نہیں، یا اسی زمرے کا نہیں۔",
  },
  PROJECT_OS_DAILY_DOC_ADD_NOT_ALLOWED: {
    ar: "إضافة شركة أو معدة أو مهنة إلى قوائم المشروع تتطلب صلاحية إدارة المشروع. اربطها بموجود أو تخطَّها.",
    en: "Adding a company, a machine or a role to the project's lists needs the project-management permission. Map it to an existing one or skip it.",
    ur: "منصوبے کی فہرستوں میں کمپنی، مشین یا پیشہ شامل کرنے کے لیے پروجیکٹ مینجمنٹ کی اجازت درکار ہے۔ موجودہ سے جوڑیں یا چھوڑ دیں۔",
  },
  PROJECT_OS_DAILY_DOC_ROLE_NAME_TAKEN: {
    ar: "اسم المهنة العامة مستعمل في المشروع (في الفئة الأخرى أو لمهنة معطّلة). اربط الفئة بمهنة موجودة.",
    en: "The generic role's name is already used on the project (in the other category, or by an inactive role). Map the category to an existing role.",
    ur: "عام پیشے کا نام منصوبے میں پہلے سے استعمال ہے (دوسرے زمرے میں یا غیر فعال پیشے کے لیے)۔ زمرے کو موجودہ پیشے سے جوڑیں۔",
  },
  PROJECT_OS_DAILY_DOC_DATE_MISMATCH: {
    ar: "تاريخ التقرير في الملف لا يطابق تاريخ التقرير المفتوح. اختر صراحةً الاستيراد إلى يوم التقرير المفتوح.",
    en: "The report date in the file does not match the open report's date. Choose explicitly to import into the open report's day.",
    ur: "فائل میں رپورٹ کی تاریخ کھلی رپورٹ کی تاریخ سے نہیں ملتی۔ واضح طور پر کھلی رپورٹ کے دن میں درآمد کا انتخاب کریں۔",
  },
  PROJECT_OS_SITE_REPORT_LOCKED: {
    ar: "التقرير أُرسل أو اعتُمد ولا يُعدَّل.",
    en: "The report has been sent or approved and cannot be changed.",
    ur: "یہ رپورٹ بھیجی یا منظور کی جا چکی ہے، اس لیے اس میں تبدیلی نہیں ہو سکتی۔",
  },
  PROJECT_OS_SITE_REPORT_NOT_FOUND: {
    ar: "التقرير اليومي غير موجود في هذا المشروع.",
    en: "The daily report does not exist in this project.",
    ur: "یہ روزانہ رپورٹ اس پروجیکٹ میں موجود نہیں ہے۔",
  },
  PROJECT_OS_SITE_REPORT_NOT_SUBMITTED: {
    ar: "التقرير ليس بانتظار المراجعة.",
    en: "The report is not waiting for review.",
    ur: "یہ رپورٹ جائزے کے انتظار میں نہیں ہے۔",
  },
  PROJECT_OS_SITE_REPORT_NOT_YOURS: {
    ar: "هذا التقرير يخص مهندسًا آخر.",
    en: "This report belongs to another engineer.",
    ur: "یہ رپورٹ کسی دوسرے انجینئر کی ہے۔",
  },
  PROJECT_OS_SITE_REPORT_SECTION_NOT_YOURS: {
    ar: "هذا القسم من التقرير اليومي ليس من دورك في المشروع.",
    en: "This section of the daily report is not your role's on this project.",
    ur: "روزانہ رپورٹ کا یہ حصہ اس پروجیکٹ میں آپ کے کردار کا نہیں۔",
  },
  PROJECT_OS_SITE_REPORT_PHOTO_INVALID: {
    ar: "الملف ليس صورة (PNG أو JPEG أو WebP).",
    en: "The file is not an image (PNG, JPEG or WebP).",
    ur: "یہ فائل تصویر نہیں ہے (PNG، JPEG یا WebP درکار ہیں)۔",
  },
  PROJECT_OS_SITE_REPORT_PHOTO_TOO_LARGE: {
    ar: "الصورة أكبر من 10 MB.",
    en: "The photo is larger than 10 MB.",
    ur: "تصویر 10 MB سے بڑی ہے۔",
  },
  PROJECT_OS_SITE_REPORT_REJECT_REASON_REQUIRED: {
    ar: "اكتب سبب الإرجاع ليعرف المهندس ما يصحّحه.",
    en: "Write the reason so the engineer knows what to fix.",
    ur: "وجہ لکھیں تاکہ انجینئر جان سکے کہ کیا درست کرنا ہے۔",
  },
  PROJECT_OS_SITE_REPORT_SELF_REVIEW: {
    ar: "لا تعتمد تقريرًا كتبته أنت؛ يعتمده مدير آخر.",
    en: "You cannot approve a report you wrote; another manager approves it.",
    ur: "آپ وہ رپورٹ منظور نہیں کر سکتے جو آپ نے خود لکھی ہے؛ اسے کوئی دوسرا مینیجر منظور کرے گا۔",
  },
  PROJECT_OS_SITE_REPORT_STATUS_NEEDS_CELL: {
    ar: "الحالة المبلَّغ عنها تحتاج وحدة ونشاطًا معًا.",
    en: "A reported status needs both a unit and an activity.",
    ur: "رپورٹ کی حیثیت کے لیے یونٹ اور سرگرمی دونوں درکار ہیں۔",
  },
  PROJECT_OS_SITE_REPORT_TOO_MANY_PHOTOS: {
    ar: "بلغ التقرير الحد الأقصى من الصور (30).",
    en: "The report has reached its photo limit (30).",
    ur: "رپورٹ اپنی تصاویر کی حد (30) تک پہنچ چکی ہے۔",
  },
  PROJECT_OS_SUBMITTAL_CODES_INVALID: {
    ar: "رموز الرد مكررة أو غير صالحة.",
    en: "The reply codes are duplicated or not valid.",
    ur: "جواب کے کوڈ دہرائے گئے ہیں یا درست نہیں ہیں۔",
  },
  PROJECT_OS_SUBMITTAL_CODES_NEED_BOTH: {
    ar: "يلزم رمز معتمِد فعّال ورمز غير معتمِد فعّال على الأقل.",
    en: "At least one active approving code and one active non-approving code are required.",
    ur: "کم از کم ایک فعال منظوری کا کوڈ اور ایک فعال غیر منظوری کا کوڈ درکار ہے۔",
  },
  PROJECT_OS_SUBMITTAL_DATE_FUTURE: {
    ar: "تاريخ الإرسال في المستقبل.",
    en: "The send date is in the future.",
    ur: "بھیجنے کی تاریخ مستقبل کی ہے۔",
  },
  PROJECT_OS_SUBMITTAL_MATERIAL_REQUIRED: {
    ar: "اعتماد المواد يحتاج تحديد المادة.",
    en: "A material approval needs the material.",
    ur: "مادّے کی منظوری کے لیے مادّہ درکار ہے۔",
  },
  PROJECT_OS_SUBMITTAL_NOT_FOUND: {
    ar: "التسليم غير موجود في هذا المشروع.",
    en: "The submittal does not exist in this project.",
    ur: "یہ جمع شدہ دستاویز اس پروجیکٹ میں موجود نہیں ہے۔",
  },
  PROJECT_OS_SUBMITTAL_NUMBER_EXISTS: {
    ar: "رقم التسليم مستعمل في هذا المشروع؛ لإعادة التقديم استعمل «إعادة تقديم».",
    en: "The submittal number is already used in this project; to resubmit, use the resubmit action.",
    ur: "جمع شدہ دستاویز کا یہ نمبر اس پروجیکٹ میں پہلے ہی استعمال ہو چکا ہے؛ دوبارہ جمع کرنے کے لیے دوبارہ جمع کرنے کا اقدام استعمال کریں۔",
  },
  PROJECT_OS_SUBMITTAL_REPLY_BEFORE_SENT: {
    ar: "تاريخ الرد قبل تاريخ الإرسال.",
    en: "The reply date is before the send date.",
    ur: "جواب کی تاریخ بھیجنے کی تاریخ سے پہلے ہے۔",
  },
  PROJECT_OS_SUBMITTAL_REPLY_CODE_UNKNOWN: {
    ar: "رمز الرد غير معرَّف أو متوقف عند الشركة.",
    en: "The reply code is not one of the company's active codes.",
    ur: "جواب کا کوڈ کمپنی کے فعال کوڈوں میں شامل نہیں ہے۔",
  },
  PROJECT_OS_SUBMITTAL_RESUBMISSION_INVALID: {
    ar: "لا يُعاد تقديم إلا تسليم ردّ عليه الاستشاري برمز غير معتمِد.",
    en: "Only a submittal answered with a non-approving code can be resubmitted.",
    ur: "صرف وہ جمع شدہ دستاویز دوبارہ جمع ہو سکتی ہے جس کا جواب غیر منظوری کے کوڈ سے آیا ہو۔",
  },
  PROJECT_OS_SUBMITTAL_SELF_REPLY: {
    ar: "من أرسل التسليم لا يسجّل ردّه.",
    en: "Whoever sent the submittal does not record its reply.",
    ur: "جس نے جمع شدہ دستاویز بھیجی ہو وہ اس کا جواب درج نہیں کرتا۔",
  },
  PROJECT_OS_SUBMITTAL_TRANSITION_INVALID: {
    ar: "هذا الإجراء غير متاح لحالة التسليم الحالية.",
    en: "That step is not available in the submittal's current state.",
    ur: "یہ قدم جمع شدہ دستاویز کی موجودہ حالت میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_API_EXPORT_UNKNOWN: {
    ar: "نوع التصدير غير معروف.",
    en: "The export type is unknown.",
    ur: "ایکسپورٹ کی قسم معلوم نہیں ہے۔",
  },
  PROJECT_OS_API_KEY_INVALID: {
    ar: "مفتاح الـAPI غير صالح أو ملغى أو منتهٍ.",
    en: "The API key is invalid, revoked or expired.",
    ur: "API کلید درست نہیں، منسوخ شدہ ہے یا اس کی مدت ختم ہو چکی ہے۔",
  },
  PROJECT_OS_API_KEY_NOT_FOUND: {
    ar: "المفتاح غير موجود أو أُلغي مسبقًا.",
    en: "The key does not exist or was already revoked.",
    ur: "یہ کلید موجود نہیں ہے یا پہلے ہی منسوخ ہو چکی ہے۔",
  },
  PROJECT_OS_API_MAPPING_TYPE_UNKNOWN: {
    ar: "نوع الربط غير معروف.",
    en: "The mapping type is unknown.",
    ur: "میپنگ کی قسم معلوم نہیں ہے۔",
  },
  PROJECT_OS_API_PROJECT_UNKNOWN: {
    ar: "المشروع المطلوب غير موجود في شركة هذا المفتاح.",
    en: "The requested project does not exist in this key's company.",
    ur: "درخواست کردہ پروجیکٹ اس کلید کی کمپنی میں موجود نہیں ہے۔",
  },
  PROJECT_OS_API_RATE_LIMITED: {
    ar: "تجاوز المفتاح حد الطلبات في الدقيقة؛ أعد المحاولة بعد المدة المذكورة.",
    en: "The key exceeded its calls per minute; retry after the stated time.",
    ur: "کلید نے فی منٹ کی اجازت سے زیادہ کالیں کی ہیں؛ بتائے گئے وقت کے بعد دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_API_SCOPES_INVALID: {
    ar: "صلاحيات المفتاح غير صالحة.",
    en: "The key's powers are not valid.",
    ur: "کلید کے اختیارات درست نہیں ہیں۔",
  },
  PROJECT_OS_API_SCOPE_MISSING: {
    ar: "هذا المفتاح لا يملك الصلاحية اللازمة لهذا الطلب.",
    en: "This key lacks the power this call needs.",
    ur: "اس کلید کے پاس یہ کال کرنے کا اختیار نہیں ہے۔",
  },
  PROJECT_OS_API_VALIDATION: {
    ar: "الطلب لا يطابق الشكل الموثّق.",
    en: "The request does not match the documented shape.",
    ur: "درخواست دستاویزی ڈھانچے سے مطابقت نہیں رکھتی۔",
  },
  PROJECT_OS_API_CSV_CONTENT_TYPE: {
    ar: "ملف CSV يُرسل بنوع المحتوى text/csv.",
    en: "A CSV file is sent with the content type text/csv.",
    ur: "CSV فائل text/csv مواد کی قسم کے ساتھ بھیجی جاتی ہے۔",
  },
  PROJECT_OS_API_CSV_ENTITY_UNKNOWN: {
    ar: "نوع السجلات غير معروف لقالب CSV.",
    en: "That record type has no CSV template.",
    ur: "اس قسم کے ریکارڈ کا CSV ٹیمپلیٹ موجود نہیں ہے۔",
  },
  PROJECT_OS_CONNECTION_INACTIVE: {
    ar: "الاتصال معطّل؛ فعّله أولًا.",
    en: "The connection is switched off; switch it on first.",
    ur: "کنکشن بند ہے؛ پہلے اسے آن کریں۔",
  },
  PROJECT_OS_CONNECTION_NOT_FOUND: {
    ar: "الاتصال غير موجود.",
    en: "The connection does not exist.",
    ur: "یہ کنکشن موجود نہیں ہے۔",
  },
  PROJECT_OS_CONNECTION_PUSH_UNSUPPORTED: {
    ar: "هذا الموصل يقرأ فقط ولا يرسل إلى النظام الآخر؛ استعمل واجهة التصدير.",
    en: "This connector reads only and does not write to the other system; use the export API.",
    ur: "یہ کنیکٹر صرف پڑھتا ہے اور دوسرے سسٹم میں نہیں لکھتا؛ ایکسپورٹ API استعمال کریں۔",
  },
  PROJECT_OS_CONNECTION_SYSTEM_UNSUPPORTED: {
    ar: "لا يوجد موصل لهذا النظام.",
    en: "There is no connector for that system.",
    ur: "اس سسٹم کے لیے کوئی کنیکٹر موجود نہیں ہے۔",
  },
  PROJECT_OS_CONNECTION_URL_INVALID: {
    ar: "عنوان النظام غير مقبول (يجب أن يكون https وليس عنوانًا داخليًا).",
    en: "The system address is not accepted (it must be https and not an internal address).",
    ur: "سسٹم کا پتا قبول نہیں کیا گیا (یہ https ہونا چاہیے اور اندرونی پتا نہیں ہونا چاہیے)۔",
  },
  PROJECT_OS_NCR_OPEN_BLOCKS_ACCEPTANCE: {
    ar: "لا يُقبل الفحص: يوجد عدم مطابقة (NCR) مفتوح على هذه الوحدة وهذا النشاط. أغلقه أولًا.",
    en: "The inspection cannot be accepted: an NCR is open on this unit and activity. Close it first.",
    ur: "معائنہ قبول نہیں ہو سکتا: اس یونٹ اور سرگرمی پر NCR کھلا ہوا ہے۔ پہلے اسے بند کریں۔",
  },
  PROJECT_OS_WEBHOOK_EVENTS_INVALID: {
    ar: "أنواع الأحداث غير معروفة.",
    en: "The event types are not known.",
    ur: "واقعات کی قسمیں معلوم نہیں ہیں۔",
  },
  PROJECT_OS_WEBHOOK_NOT_FOUND: {
    ar: "نقطة الـWebhook غير موجودة.",
    en: "The webhook endpoint does not exist.",
    ur: "ویب ہُک اینڈ پوائنٹ موجود نہیں ہے۔",
  },
  PROJECT_OS_WEBHOOK_URL_INVALID: {
    ar: "عنوان الـWebhook غير صالح.",
    en: "The webhook address is not valid.",
    ur: "ویب ہُک کا پتا درست نہیں ہے۔",
  },
  PROJECT_OS_WEBHOOK_URL_NOT_HTTPS: {
    ar: "عنوان الـWebhook يجب أن يبدأ بـhttps.",
    en: "The webhook address must start with https.",
    ur: "ویب ہُک کا پتا https سے شروع ہونا چاہیے۔",
  },
  PROJECT_OS_WEBHOOK_URL_PRIVATE: {
    ar: "عنوان الـWebhook يشير إلى شبكة داخلية أو خاصة ولا يُقبل.",
    en: "The webhook address points inside a private network and is not accepted.",
    ur: "ویب ہُک کا پتا نجی نیٹ ورک کے اندر ہے اور قبول نہیں کیا جاتا۔",
  },
  PROJECT_OS_RESERVATION_NO_APPROVED_SHARE: {
    ar: "لا حصة معتمدة لهذه المادة في هذه الفيلا: لا بند BOQ مرتبط بالمادة بكمية لنموذج الفيلا، فلا يُسمح بالحجز.",
    en: "No approved share of this material for this villa: no BOQ item linked to the material carries a quantity for the villa's model, so it cannot be reserved.",
    ur: "اس ولا کے لیے اس مواد کا کوئی منظور شدہ حصہ نہیں: مواد سے منسلک کسی BOQ آئٹم میں ولا کے ماڈل کی مقدار نہیں، اس لیے ریزرو نہیں ہو سکتا۔",
  },
  PROJECT_OS_RESERVATION_OVER_SHARE: {
    ar: "الكمية تتجاوز ما بقي من حصة الفيلا المعتمدة (المصروف والمحجوز محسوبان).",
    en: "The quantity exceeds what is left of the villa's approved share (issued and reserved counted).",
    ur: "مقدار ولا کے منظور شدہ حصے کے باقی سے زیادہ ہے (جاری اور ریزرو شمار ہیں)۔",
  },
  PROJECT_OS_RESERVATION_OVER_STOCK: {
    ar: "الكمية تتجاوز الرصيد الحر في المستودع (الرصيد ناقص الحجوزات المفتوحة).",
    en: "The quantity exceeds the free stock in the warehouse (on hand less open reservations).",
    ur: "مقدار گودام کے آزاد اسٹاک سے زیادہ ہے (موجود ناقص کھلے ریزرویشن)۔",
  },
  PROJECT_OS_PRODUCTIVITY_PERIOD_INVALID: {
    ar: "بداية الفترة بعد نهايتها.",
    en: "The period starts after it ends.",
    ur: "مدت کا آغاز اس کے اختتام کے بعد ہے۔",
  },
  PROJECT_OS_PRODUCTIVITY_SETTING_INVALID: {
    ar: "اختر وحدة قياس، واجعل المستهدف رقمًا موجبًا أو اتركه فارغًا.",
    en: "Pick a unit, and make each target a positive number or leave it empty.",
    ur: "اکائی منتخب کریں، اور ہر ہدف مثبت عدد رکھیں یا خالی چھوڑ دیں۔",
  },
  PROJECT_OS_PRODUCTIVITY_UNIT_CHANGE_NEEDS_CONFIRM: {
    ar: "لهذا النشاط كميات في تقارير يومية سابقة سُجّلت بالوحدة الحالية. تغيير الوحدة يحتاج تأكيدًا صريحًا، وسيُسجَّل في التدقيق.",
    en: "This activity has quantities in earlier daily reports, written in the current unit. Changing the unit needs an explicit confirmation, and it is audited.",
    ur: "اس سرگرمی کی مقداریں پچھلی روزانہ رپورٹس میں موجودہ اکائی میں درج ہیں۔ اکائی بدلنے کے لیے واضح تصدیق درکار ہے، اور یہ آڈٹ میں درج ہوگا۔",
  },
  PROJECT_OS_PRODUCTIVITY_ACTIVITY_NOT_FOUND: {
    ar: "هذا النشاط غير موجود في جدول أوزان المشروع.",
    en: "This activity is not in the project's weights table.",
    ur: "یہ سرگرمی منصوبے کے وزن کی جدول میں نہیں ہے۔",
  },
  PROJECT_OS_COST_REVENUE_FILE_EMPTY: {
    ar: "الملف فارغ.",
    en: "The file is empty.",
    ur: "فائل خالی ہے۔",
  },
  PROJECT_OS_COST_REVENUE_FILE_TOO_LARGE: {
    ar: "الملف أكبر من 3 ميغابايت.",
    en: "The file is larger than 3 MB.",
    ur: "فائل 3 MB سے بڑی ہے۔",
  },
  PROJECT_OS_COST_REVENUE_WORKBOOK_INVALID: {
    ar: "تعذّر فتح الملف كمصنف Excel (xlsx) سليم.",
    en: "The file could not be opened as a valid Excel (xlsx) workbook.",
    ur: "فائل کو درست Excel (xlsx) کے طور پر نہیں کھولا جا سکا۔",
  },
  PROJECT_OS_COST_REVENUE_SHEET_NOT_RECOGNISED: {
    ar: "لم نجد في الملف ورقة تكلفة (رأس فيه الوصف والمبلغ وبنود بكميات).",
    en: "No cost sheet was found in the file (a header with description and amount, and items with quantities).",
    ur: "فائل میں لاگت کی شیٹ نہیں ملی (تفصیل اور رقم کا عنوان اور مقداروں والے آئٹمز)۔",
  },
  PROJECT_OS_COST_REVENUE_PREVIEW_STALE: {
    ar: "تغيّر الملف أو الأرقام أو بنية WBS منذ المعاينة. أعد المعاينة قبل الحفظ.",
    en: "The file, the figures or the WBS changed since the preview. Preview again before saving.",
    ur: "پیش نظارہ کے بعد فائل، اعداد یا WBS بدل گئے۔ محفوظ کرنے سے پہلے دوبارہ پیش نظارہ کریں۔",
  },
  PROJECT_OS_COST_REVENUE_DUPLICATE_FILE: {
    ar: "هذا الملف نفسه محفوظ سابقًا في هذا المشروع. لم يُكتب شيء.",
    en: "This same file is already saved in this project. Nothing was written.",
    ur: "یہی فائل اس پروجیکٹ میں پہلے سے محفوظ ہے۔ کچھ نہیں لکھا گیا۔",
  },
  PROJECT_OS_COST_REVENUE_TOTALS_MISMATCH: {
    ar: "أرقام الملف لا تطابق الأرقام المعتمدة (Precast وNon-Precast والإجمالي). لم يُحفظ شيء؛ راجع التحقق في المعاينة.",
    en: "The file's figures do not match the approved figures (Precast, Non-Precast, total). Nothing was saved; see the check in the preview.",
    ur: "فائل کے اعداد منظور شدہ اعداد (Precast، Non-Precast، کل) سے نہیں ملتے۔ کچھ محفوظ نہیں ہوا؛ پیش نظارہ میں جانچ دیکھیں۔",
  },
  PROJECT_OS_COST_REVENUE_IMPORT_NOT_FOUND: {
    ar: "هذا الاستيراد غير موجود في هذا المشروع.",
    en: "This import is not in this project.",
    ur: "یہ درآمد اس پروجیکٹ میں نہیں ہے۔",
  },
  PROJECT_OS_COST_REVENUE_UNDO_NOT_CURRENT: {
    ar: "يُلغى الاستيراد الحالي فقط. هذا استيراد أُلغي أو استُبدل.",
    en: "Only the current import can be undone. This one is undone or replaced.",
    ur: "صرف موجودہ درآمد واپس لی جا سکتی ہے۔ یہ واپس یا تبدیل ہو چکی ہے۔",
  },
  PROJECT_OS_COST_REVENUE_IMPORT_NOT_CURRENT: {
    ar: "هذا ليس الاستيراد الحالي للمشروع. حدّث الصفحة.",
    en: "This is not the project's current import. Refresh the page.",
    ur: "یہ پروجیکٹ کی موجودہ درآمد نہیں ہے۔ صفحہ تازہ کریں۔",
  },
  PROJECT_OS_COST_REVENUE_LINE_NOT_FOUND: {
    ar: "هذا السطر غير موجود في الاستيراد الحالي.",
    en: "This line is not in the current import.",
    ur: "یہ لائن موجودہ درآمد میں نہیں ہے۔",
  },
  PROJECT_OS_COST_REVENUE_VAT_RATE_REQUIRED: {
    ar: "أدخل نسبة الضريبة قبل الحفظ (0 مقبول): لا تُفترض نسبة.",
    en: "Enter the VAT rate before saving (0 is accepted): no rate is assumed.",
    ur: "محفوظ کرنے سے پہلے VAT کی شرح درج کریں (0 قبول ہے): کوئی شرح فرض نہیں کی جاتی۔",
  },
  PROJECT_OS_COST_REVENUE_EXCEPTION_NEEDS_NOTE: {
    ar: "اعتماد استثناء يحتاج سببًا مكتوبًا (3 أحرف على الأقل).",
    en: "Approving an exception needs a written reason (at least 3 characters).",
    ur: "استثنا کی منظوری کے لیے تحریری وجہ (کم از کم 3 حروف) ضروری ہے۔",
  },
  PROJECT_OS_COST_REVENUE_WBS_NOT_IN_PROJECT: {
    ar: "بند WBS المختار ليس من هذا المشروع.",
    en: "The chosen WBS item is not in this project.",
    ur: "منتخب WBS آئٹم اس پروجیکٹ کا نہیں ہے۔",
  },
  PROJECT_OS_RESERVATION_QUANTITY_INVALID: {
    ar: "أدخل كمية حجز موجبة.",
    en: "Enter a positive quantity to reserve.",
    ur: "ریزرو کے لیے مثبت مقدار درج کریں۔",
  },
  PROJECT_OS_RESERVATION_NOT_FOUND: {
    ar: "الحجز غير موجود في هذا المشروع.",
    en: "The reservation does not exist in this project.",
    ur: "یہ ریزرویشن اس منصوبے میں موجود نہیں۔",
  },
  PROJECT_OS_RESERVATION_CLOSED: {
    ar: "هذا الحجز مغلق: لا كمية مفتوحة فيه.",
    en: "This reservation is closed: nothing in it is open.",
    ur: "یہ ریزرویشن بند ہے: اس میں کچھ کھلا نہیں۔",
  },
  PROJECT_OS_RELEASE_QUANTITY_INVALID: {
    ar: "كمية الإلغاء يجب أن تكون موجبة ولا تتجاوز الجزء المفتوح من الحجز.",
    en: "The quantity to release must be positive and no more than the reservation's open part.",
    ur: "منسوخ کی جانے والی مقدار مثبت اور ریزرویشن کے کھلے حصے سے زیادہ نہ ہو۔",
  },
  PROJECT_OS_ISSUE_OVER_RESERVATION: {
    ar: "الصرف يتجاوز الجزء المفتوح من الحجز.",
    en: "The issue exceeds the reservation's open part.",
    ur: "اجراء ریزرویشن کے کھلے حصے سے زیادہ ہے۔",
  },
  PROJECT_OS_ISSUE_RESERVATION_MISMATCH: {
    ar: "الحجز لا يخص هذا المستودع أو هذه المادة أو هذه الفيلا.",
    en: "The reservation is not for this warehouse, material or villa.",
    ur: "یہ ریزرویشن اس گودام، مواد یا ولا کا نہیں۔",
  },
  PROJECT_OS_ISSUE_RESERVED_STOCK: {
    ar: "الكمية محجوزة لفلل أخرى: الصرف بلا حجز لا يتجاوز الرصيد الحر. اصرف مقابل حجز الفيلا أو ألغِ جزءًا من الحجوزات.",
    en: "The quantity is reserved for other villas: an issue without a reservation cannot exceed the free stock. Issue against the villa's reservation or release part of the reservations.",
    ur: "مقدار دوسرے ولاز کے لیے ریزرو ہے: بغیر ریزرویشن اجراء آزاد اسٹاک سے زیادہ نہیں ہو سکتا۔",
  },
  PROJECT_OS_MATERIAL_BOQ_LINK_INVALID: {
    ar: "اختر مادة وبند BOQ نشطًا من هذا المشروع، ومعاملًا موجبًا.",
    en: "Choose a material and an active BOQ item of this project, and a positive factor.",
    ur: "اس منصوبے کا مواد اور فعال BOQ آئٹم، اور مثبت ضارب منتخب کریں۔",
  },
  PROJECT_OS_INVENTORY_INSUFFICIENT_STOCK: {
    ar: "لا يمكن أن تؤدي الحركة إلى رصيد مخزون سالب.",
    en: "The movement cannot result in a negative stock balance.",
    ur: "یہ نقل و حرکت اسٹاک کا بقایا توازن منفی نہیں کر سکتی۔",
  },
  PROJECT_OS_MATERIAL_ISSUE_AMOUNT_INVALID: {
    ar: "أدخل كمية صرف موجبة (وتكلفة وحدة موجبة إن أدخلتها).",
    en: "Enter a positive issued quantity (and a positive unit cost if you enter one).",
    ur: "جاری کی گئی مثبت مقدار درج کریں (اور اگر قیمت درج کریں تو وہ بھی مثبت ہو)۔",
  },
  PROJECT_OS_MATERIAL_ISSUE_ACTIVITY_WBS_MISMATCH: {
    ar: "النشاط المحدد لا يتبع بند WBS المختار.",
    en: "The selected activity does not belong to the selected WBS item.",
    ur: "منتخب سرگرمی منتخب WBS آئٹم سے تعلق نہیں رکھتی۔",
  },
  PROJECT_OS_SUPPLIER_CODE_EXISTS: {
    ar: "رمز المورد مستخدم بالفعل ضمن مساحة العمل هذه.",
    en: "This supplier code is already in use in this workspace.",
    ur: "یہ سپلائر کوڈ اس ورک اسپیس میں پہلے ہی استعمال ہو رہا ہے۔",
  },
  PROJECT_OS_SUPPLIER_NOT_FOUND: {
    ar: "المورد المحدد غير متاح ضمن مساحة العمل هذه.",
    en: "The selected supplier is not available in this workspace.",
    ur: "منتخب کردہ سپلائر اس ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_SUPPLIER_INACTIVE: {
    ar: "لا يمكن إنشاء طلب توريد لمورد غير نشط.",
    en: "A procurement requisition cannot be created for an inactive supplier.",
    ur: "غیر فعال سپلائر کے لیے خریداری کی درخواست نہیں بنائی جا سکتی۔",
  },
  PROJECT_OS_REQUISITION_NUMBER_EXISTS: {
    ar: "رقم طلب المواد مستخدم بالفعل ضمن هذا المشروع.",
    en: "This procurement requisition number is already in use in this project.",
    ur: "خریداری کی درخواست کا یہ نمبر اس پروجیکٹ میں پہلے ہی استعمال ہو چکا ہے۔",
  },
  PROJECT_OS_REQUISITION_NOT_FOUND: {
    ar: "طلب المواد المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected procurement requisition is not available in the current project and workspace.",
    ur: "منتخب کردہ خریداری کی درخواست موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_REQUISITION_TRANSITION_INVALID: {
    ar: "انتقال حالة طلب المواد المحدد غير مسموح من حالته الحالية.",
    en: "The requested procurement requisition transition is not allowed from its current status.",
    ur: "درخواست کردہ خریداری کی درخواست کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_REQUISITION_ISSUE_INVALID: {
    ar: "يجب أن يكون صرف طلب المواد بحركة صرف سالبة فقط.",
    en: "A material request can only be linked to a negative issue movement.",
    ur: "مواد کی درخواست کو صرف منفی اجرا کی نقل و حرکت سے جوڑا جا سکتا ہے۔",
  },
  PROJECT_OS_REQUISITION_MATERIAL_MISMATCH: {
    ar: "المادة المصروفة لا تطابق مادة طلب المواد المحدد.",
    en: "The issued material does not match the selected material request.",
    ur: "جاری کیا گیا مادّہ منتخب مواد کی درخواست کے مادّے سے مطابقت نہیں رکھتا۔",
  },
  PROJECT_OS_REQUISITION_NOT_ISSUABLE: {
    ar: "لا يمكن صرف هذا الطلب قبل اعتماده أو بعد إغلاقه.",
    en: "This request cannot be issued before approval or after closure.",
    ur: "منظوری سے پہلے یا بند ہونے کے بعد یہ درخواست جاری نہیں کی جا سکتی۔",
  },
  PROJECT_OS_REQUISITION_ISSUE_EXCEEDS_REQUEST: {
    ar: "كمية الصرف تتجاوز الكمية المطلوبة في طلب المواد.",
    en: "The issue quantity exceeds the quantity requested.",
    ur: "جاری کی گئی مقدار درخواست کی گئی مقدار سے زیادہ ہے۔",
  },
  PROJECT_OS_REQUISITION_CLOSURE_NOT_FULFILLED: {
    ar: "لا يمكن إغلاق طلب المواد قبل صرف كامل كميته المطلوبة.",
    en: "A material request cannot be closed until its full requested quantity is issued.",
    ur: "مواد کی درخواست اس وقت تک بند نہیں ہو سکتی جب تک پوری درخواست کی گئی مقدار جاری نہ ہو جائے۔",
  },
  PROJECT_OS_REQUISITION_UNIT_MISMATCH: {
    ar: "وحدة قياس الطلب لا تطابق وحدة المادة المعتمدة.",
    en: "The request unit of measure does not match the approved material unit.",
    ur: "درخواست کی پیمائش کی اکائی منظور شدہ مادّے کی اکائی سے مطابقت نہیں رکھتی۔",
  },
  PROJECT_OS_REQUISITION_PURCHASE_ORDER_LINK_INVALID: {
    ar: "لا يمكن ربط أمر شراء إلا بطلب مواد معتمد غير مصروف.",
    en: "A purchase order can only be linked to an approved, unissued material request.",
    ur: "خریداری کا آرڈر صرف منظور شدہ اور ابھی جاری نہ ہونے والی مواد کی درخواست سے جوڑا جا سکتا ہے۔",
  },
  PROJECT_OS_REQUISITION_PURCHASE_ORDER_ALREADY_LINKED: {
    ar: "هذا الطلب مرتبط بالفعل بأمر شراء ولا يمكن ربطه مرة أخرى.",
    en: "This request is already linked to a purchase order and cannot be linked again.",
    ur: "یہ درخواست پہلے ہی ایک خریداری کے آرڈر سے جڑی ہوئی ہے اور دوبارہ نہیں جوڑی جا سکتی۔",
  },
  PROJECT_OS_PURCHASE_ORDER_NOT_LINKABLE: {
    ar: "أمر الشراء المحدد ليس في حالة تسمح بربطه بطلب المواد.",
    en: "The selected purchase order is not in a state that allows linking to a material request.",
    ur: "منتخب خریداری کا آرڈر ایسی حالت میں نہیں ہے جو مواد کی درخواست سے جوڑنے کی اجازت دے۔",
  },
  PROJECT_OS_GRN_QUANTITY_INVALID: {
    ar: "أدخل كمية مقبولة أو مرفوضة واحدة على الأقل بقيم غير سالبة.",
    en: "Enter at least one accepted or rejected quantity using non-negative values.",
    ur: "کم از کم ایک قبول یا مسترد شدہ مقدار درج کریں، جو منفی نہ ہو۔",
  },
  PROJECT_OS_GRN_REJECTION_EVIDENCE_REQUIRED: {
    ar: "الكمية المرفوضة تتطلب فحص جودة وNCR من المشروع نفسه.",
    en: "A rejected quantity requires a quality inspection and NCR from the same project.",
    ur: "مسترد شدہ مقدار کے لیے اسی پروجیکٹ کا معیار کا معائنہ اور NCR درکار ہے۔",
  },
  PROJECT_OS_GRN_REJECTION_EVIDENCE_NOT_ALLOWED: {
    ar: "لا تسجل أدلة رفض عندما تكون كمية الرفض صفرًا.",
    en: "Rejection evidence cannot be recorded when the rejected quantity is zero.",
    ur: "جب مسترد شدہ مقدار صفر ہو تو مسترد ہونے کا ثبوت درج نہیں ہو سکتا۔",
  },
  PROJECT_OS_GRN_PURCHASE_ORDER_NOT_ISSUED: {
    ar: "يجب أن يكون أمر الشراء صادرًا قبل تسجيل استلام المواد.",
    en: "The purchase order must be issued before recording a goods receipt.",
    ur: "وصولی کا ریکارڈ درج کرنے سے پہلے خریداری کا آرڈر جاری ہونا چاہیے۔",
  },
  PROJECT_OS_GRN_QUALITY_EVIDENCE_INVALID: {
    ar: "فحص الجودة المحدد غير مقبول كدليل لكمية مرفوضة.",
    en: "The selected quality inspection is not valid evidence for a rejected quantity.",
    ur: "منتخب معیار کا معائنہ مسترد مقدار کے لیے درست ثبوت نہیں ہے۔",
  },
  PROJECT_OS_GRN_NCR_EVIDENCE_INVALID: {
    ar: "حالة عدم المطابقة المحددة غير مفتوحة لمعالجة الكمية المرفوضة.",
    en: "The selected NCR is not open for the rejected quantity.",
    ur: "منتخب NCR مسترد مقدار کے لیے کھلا نہیں ہے۔",
  },
  PROJECT_OS_CLAIM_NOT_FOUND: {
    ar: "المطالبة المحددة غير متاحة ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected claim is not available in the current project and workspace.",
    ur: "منتخب کردہ دعویٰ موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_CLAIM_TRANSITION_INVALID: {
    ar: "انتقال حالة المطالبة المحدد غير مسموح من حالتها الحالية.",
    en: "The selected claim-status transition is not allowed from its current status.",
    ur: "منتخب کردہ دعوے کی حیثیت کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_CLAIM_APPROVAL_AMOUNT_REQUIRED: {
    ar: "يلزم إدخال قيمة معتمدة عند اعتماد المطالبة.",
    en: "An approved amount is required when approving a claim.",
    ur: "دعوے کی منظوری کے وقت منظور شدہ رقم درکار ہے۔",
  },
  PROJECT_OS_CLAIM_APPROVAL_EXCEEDS_CLAIM: {
    ar: "لا يمكن أن تتجاوز القيمة المعتمدة قيمة المطالبة المطلوبة.",
    en: "The approved amount cannot exceed the claimed amount.",
    ur: "منظور شدہ رقم دعوے کی رقم سے زیادہ نہیں ہو سکتی۔",
  },
  PROJECT_OS_ADVISOR_UNAVAILABLE: {
    ar: "تعذر إنشاء النصيحة الاستشارية الآن. لا يغير ذلك أي بيانات للمشروع.",
    en: "The advisory could not be generated now. No project data was changed.",
    ur: "مشورہ ابھی تیار نہیں ہو سکا۔ پروجیکٹ کا کوئی ڈیٹا تبدیل نہیں ہوا۔",
  },
  PROJECT_OS_ACTIVITY_NOT_FOUND: {
    ar: "النشاط غير موجود في هذا المشروع.",
    en: "The activity was not found in this project.",
    ur: "یہ سرگرمی اس پروجیکٹ میں نہیں ملی۔",
  },
  PROJECT_OS_ACTIVITY_WBS_MISMATCH: {
    ar: "النشاط لا يتبع بند العمل المختار.",
    en: "The activity does not belong to the selected work item.",
    ur: "یہ سرگرمی منتخب کام کے آئٹم سے تعلق نہیں رکھتی۔",
  },
  PROJECT_OS_ASSIGNMENT_WINDOW_INVALID: {
    ar: "فترة الإسناد غير صالحة: يجب ألا تسبق النهاية البداية.",
    en: "The assignment window is invalid: the end must not be before the start.",
    ur: "تفویض کا دورانیہ درست نہیں: اختتام ابتدا سے پہلے نہیں ہو سکتا۔",
  },
  PROJECT_OS_ATTENDANCE_NOT_FOUND: {
    ar: "سجل الحضور غير موجود.",
    en: "The attendance record was not found.",
    ur: "حاضری کا ریکارڈ نہیں ملا۔",
  },
  PROJECT_OS_AUTH_FAILED: {
    ar: "تعذّر تسجيل الدخول. حاول مرة أخرى.",
    en: "Sign-in failed. Please try again.",
    ur: "لاگ ان ناکام ہوا۔ دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_AUTH_RATE_LIMITED: {
    ar: "محاولات كثيرة. انتظر قليلًا ثم أعد المحاولة.",
    en: "Too many attempts. Wait a moment and try again.",
    ur: "بہت زیادہ کوششیں۔ کچھ دیر انتظار کریں اور دوبارہ کوشش کریں۔",
  },
  // The /field-records page's registers: a number already used in the project is the user's input (409 with its own message), never a 500 (I3 03-12)
  PROJECT_OS_FIELD_REPORT_NUMBER_EXISTS: {
    ar: "رقم التقرير الميداني مستعمل في هذا المشروع. اختر رقمًا آخر.",
    en: "This field report number is already used in this project. Choose another number.",
    ur: "یہ فیلڈ رپورٹ نمبر اس پروجیکٹ میں پہلے ہی استعمال ہو رہا ہے۔ کوئی دوسرا نمبر منتخب کریں۔",
  },
  PROJECT_OS_INSPECTION_NUMBER_EXISTS: {
    ar: "رقم فحص الجودة مستعمل في هذا المشروع. اختر رقمًا آخر.",
    en: "This quality inspection number is already used in this project. Choose another number.",
    ur: "یہ کوالٹی معائنہ نمبر اس پروجیکٹ میں پہلے ہی استعمال ہو رہا ہے۔ کوئی دوسرا نمبر منتخب کریں۔",
  },
  PROJECT_OS_HSE_NUMBER_EXISTS: {
    ar: "رقم ملاحظة HSE مستعمل في هذا المشروع. اختر رقمًا آخر.",
    en: "This HSE observation number is already used in this project. Choose another number.",
    ur: "یہ HSE مشاہدہ نمبر اس پروجیکٹ میں پہلے ہی استعمال ہو رہا ہے۔ کوئی دوسرا نمبر منتخب کریں۔",
  },
  PROJECT_OS_RFI_NUMBER_EXISTS: {
    ar: "رقم طلب المعلومات مستعمل في هذا المشروع. اختر رقمًا آخر.",
    en: "This RFI number is already used in this project. Choose another number.",
    ur: "یہ RFI نمبر اس پروجیکٹ میں پہلے ہی استعمال ہو رہا ہے۔ کوئی دوسرا نمبر منتخب کریں۔",
  },
  PROJECT_OS_NCR_NUMBER_EXISTS: {
    ar: "رقم حالة عدم المطابقة مستعمل في هذا المشروع. اختر رقمًا آخر.",
    en: "This NCR number is already used in this project. Choose another number.",
    ur: "یہ NCR نمبر اس پروجیکٹ میں پہلے ہی استعمال ہو رہا ہے۔ کوئی دوسرا نمبر منتخب کریں۔",
  },
  PROJECT_OS_CHANGE_NUMBER_EXISTS: {
    ar: "رقم طلب التغيير مستعمل في هذا المشروع. اختر رقمًا آخر.",
    en: "This change request number is already used in this project. Choose another number.",
    ur: "یہ تبدیلی کی درخواست کا نمبر اس پروجیکٹ میں پہلے ہی استعمال ہو رہا ہے۔ کوئی دوسرا نمبر منتخب کریں۔",
  },
  PROJECT_OS_WBS_CODE_EXISTS: {
    ar: "رمز بند هيكل تجزئة العمل مستعمل في هذا المشروع. اختر رمزًا آخر.",
    en: "This WBS code is already used in this project. Choose another code.",
    ur: "WBS کا یہ کوڈ اس پروجیکٹ میں پہلے ہی استعمال ہو رہا ہے۔ کوئی دوسرا کوڈ منتخب کریں۔",
  },
  PROJECT_OS_ACTIVITY_CODE_EXISTS: {
    ar: "رمز النشاط مستعمل في هذا المشروع. اختر رمزًا آخر.",
    en: "This activity code is already used in this project. Choose another code.",
    ur: "سرگرمی کا یہ کوڈ اس پروجیکٹ میں پہلے ہی استعمال ہو رہا ہے۔ کوئی دوسرا کوڈ منتخب کریں۔",
  },
  PROJECT_OS_RESOURCE_CODE_EXISTS: {
    ar: "رمز المورد مستعمل في هذا المشروع. اختر رمزًا آخر.",
    en: "This resource code is already used in this project. Choose another code.",
    ur: "وسیلے کا یہ کوڈ اس پروجیکٹ میں پہلے ہی استعمال ہو رہا ہے۔ کوئی دوسرا کوڈ منتخب کریں۔",
  },
  PROJECT_OS_CONTRACT_CODE_EXISTS: {
    ar: "رمز العقد مستعمل في هذا المشروع. اختر رمزًا آخر.",
    en: "This contract code is already used in this project. Choose another code.",
    ur: "معاہدے کا یہ کوڈ اس پروجیکٹ میں پہلے ہی استعمال ہو رہا ہے۔ کوئی دوسرا کوڈ منتخب کریں۔",
  },
  PROJECT_OS_COMMITMENT_CODE_EXISTS: {
    ar: "رمز الالتزام مستعمل في هذا المشروع. اختر رمزًا آخر.",
    en: "This commitment code is already used in this project. Choose another code.",
    ur: "وابستگی کا یہ کوڈ اس پروجیکٹ میں پہلے ہی استعمال ہو رہا ہے۔ کوئی دوسرا کوڈ منتخب کریں۔",
  },
  PROJECT_OS_RISK_CODE_EXISTS: {
    ar: "رمز الخطر مستعمل في هذا المشروع. اختر رمزًا آخر.",
    en: "This risk code is already used in this project. Choose another code.",
    ur: "خطرے کا یہ کوڈ اس پروجیکٹ میں پہلے ہی استعمال ہو رہا ہے۔ کوئی دوسرا کوڈ منتخب کریں۔",
  },
  // Q-28 (P-117): the safety register
  PROJECT_OS_SAFETY_DATE_IN_FUTURE: { ar: "تاريخ الحادث بعد يوم الموقع. أدخل تاريخًا وقع فعلًا.", en: "The incident date is after the site day. Enter a date that has happened.", ur: "واقعے کی تاریخ سائٹ کے دن کے بعد ہے۔ ایسی تاریخ درج کریں جو گزر چکی ہو۔" },
  PROJECT_OS_SAFETY_LOST_DAYS_INVALID: { ar: "أيام العمل الضائعة تُسجَّل للإصابة المضيّعة للوقت أو الوفاة فقط.", en: "Lost days are recorded only for a lost-time injury or a fatality.", ur: "ضائع دن صرف وقت ضائع کرنے والی چوٹ یا موت کے لیے درج ہوتے ہیں۔" },
  PROJECT_OS_SAFETY_NUMBER_EXISTS: { ar: "هذا الرقم مستعمل في سجل السلامة لهذا المشروع. اختر رقمًا آخر.", en: "This number is already used in this project's safety register. Choose another number.", ur: "یہ نمبر اس پروجیکٹ کے حفاظتی رجسٹر میں پہلے سے استعمال ہو رہا ہے۔ کوئی دوسرا نمبر منتخب کریں۔" },
  PROJECT_OS_SAFETY_INCIDENT_NOT_FOUND: { ar: "الحادث غير موجود في هذا المشروع.", en: "This incident does not exist in this project.", ur: "یہ واقعہ اس پروجیکٹ میں موجود نہیں ہے۔" },
  PROJECT_OS_SAFETY_INCIDENT_CLOSED: { ar: "هذا الحادث مغلق ولا يُعدَّل.", en: "This incident is closed and cannot be changed.", ur: "یہ واقعہ بند ہے اور اس میں تبدیلی نہیں ہو سکتی۔" },
  PROJECT_OS_SAFETY_TRANSITION_INVALID: { ar: "لا يمكن نقل الحادث إلى هذه الحالة من حالته الحالية.", en: "The incident cannot move to this status from its current one.", ur: "واقعہ اپنی موجودہ حالت سے اس حالت میں منتقل نہیں ہو سکتا۔" },
  PROJECT_OS_SAFETY_CORRECTIVE_ACTION_REQUIRED: { ar: "اكتب الإجراء التصحيحي قبل إغلاق الحادث.", en: "Write the corrective action before closing the incident.", ur: "واقعہ بند کرنے سے پہلے اصلاحی اقدام لکھیں۔" },
  PROJECT_OS_SAFETY_PERMIT_WINDOW_INVALID: { ar: "نهاية صلاحية التصريح يجب أن تكون بعد بدايتها.", en: "The permit must end after it starts.", ur: "اجازت نامے کا اختتام اس کے آغاز کے بعد ہونا چاہیے۔" },
  PROJECT_OS_SAFETY_PERMIT_NOT_FOUND: { ar: "التصريح غير موجود في هذا المشروع.", en: "This permit does not exist in this project.", ur: "یہ اجازت نامہ اس پروجیکٹ میں موجود نہیں ہے۔" },
  PROJECT_OS_SAFETY_PERMIT_CLOSED: { ar: "هذا التصريح مغلق أو ملغى من قبل.", en: "This permit is already closed or cancelled.", ur: "یہ اجازت نامہ پہلے ہی بند یا منسوخ ہو چکا ہے۔" },
  // Q-27 (P-115): the project risk register
  PROJECT_OS_RISK_NOT_FOUND: {
    ar: "الخطر غير موجود في هذا المشروع.",
    en: "This risk does not exist in this project.",
    ur: "یہ خطرہ اس پروجیکٹ میں موجود نہیں ہے۔",
  },
  PROJECT_OS_RISK_CLOSED: {
    ar: "هذا الخطر مغلق ولا يُعدَّل. سجّل خطرًا جديدًا إن عاد.",
    en: "This risk is closed and cannot be changed. Register a new risk if it returns.",
    ur: "یہ خطرہ بند ہے اور اس میں تبدیلی نہیں ہو سکتی۔ اگر یہ دوبارہ سامنے آئے تو نیا خطرہ درج کریں۔",
  },
  PROJECT_OS_RISK_OWNER_INVALID: {
    ar: "مالك الخطر يجب أن يكون عضوًا فعّالًا في الشركة نفسها.",
    en: "The risk owner must be an active member of this company.",
    ur: "خطرے کا مالک اسی کمپنی کا فعال رکن ہونا چاہیے۔",
  },
  PROJECT_OS_RISK_ALREADY_CONVERTED: {
    ar: "هذا الخطر تحوّل إلى قضية من قبل.",
    en: "This risk has already been turned into an issue.",
    ur: "یہ خطرہ پہلے ہی ایک مسئلے میں تبدیل ہو چکا ہے۔",
  },
  PROJECT_OS_ISSUE_CODE_EXISTS: {
    ar: "رمز القضية مستعمل في هذا المشروع. اختر رمزًا آخر.",
    en: "This issue code is already used in this project. Choose another code.",
    ur: "مسئلے کا یہ کوڈ اس پروجیکٹ میں پہلے ہی استعمال ہو رہا ہے۔ کوئی دوسرا کوڈ منتخب کریں۔",
  },
  PROJECT_OS_BOQ_CODE_EXISTS: {
    ar: "رمز بند جدول الكميات مستعمل في هذا المشروع.",
    en: "This BOQ item code is already used in this project.",
    ur: "BOQ آئٹم کا یہ کوڈ اس پروجیکٹ میں پہلے ہی استعمال ہو رہا ہے۔",
  },
  PROJECT_OS_CERTIFICATE_NUMBER_EXISTS: {
    ar: "رقم المستخلص مستعمل في هذا المشروع.",
    en: "This certificate number is already used in this project.",
    ur: "سرٹیفکیٹ کا یہ نمبر اس پروجیکٹ میں پہلے ہی استعمال ہو چکا ہے۔",
  },
  PROJECT_OS_REQUISITION_REQUIRED_AT_PAST: {
    ar: "تاريخ الحاجة مضى. اختر اليوم أو تاريخًا قادمًا.",
    en: "The date the material is needed has passed. Choose today or a later date.",
    ur: "ضرورت کی تاریخ گزر چکی ہے۔ آج یا آنے والی تاریخ منتخب کریں۔",
  },
  PROJECT_OS_CERTIFICATE_OPEN_EXISTS: {
    ar: "لهذا العقد من الباطن مستخلص لم يُعتمد بعد. اعتمده أو ألغه قبل إنشاء مستخلص جديد، حتى لا تُطالب الكمية نفسها مرتين.",
    en: "This subcontract already has a certificate that is not approved yet. Approve or cancel it before creating a new one, so the same quantity is not claimed twice.",
    ur: "اس ذیلی ٹھیکے کا ایک سرٹیفکیٹ ابھی منظور نہیں ہوا۔ نیا سرٹیفکیٹ بنانے سے پہلے اسے منظور یا منسوخ کریں، تاکہ ایک ہی مقدار دو بار نہ مانگی جائے۔",
  },
  PROJECT_OS_CERTIFICATE_NOT_FOUND: {
    ar: "المستخلص غير موجود في هذا المشروع.",
    en: "The certificate was not found in this project.",
    ur: "یہ سرٹیفکیٹ اس پروجیکٹ میں نہیں ملا۔",
  },
  PROJECT_OS_CERTIFICATE_SELF_APPROVAL: {
    ar: "لا يعتمد المستخلص من أعدّه أو أرسله. يعتمده شخص آخر يملك صلاحية الالتزامات (فصل المهام).",
    en: "A certificate is not approved by the person who prepared or submitted it. Someone else who manages commitments approves it (separation of duties).",
    ur: "سرٹیفکیٹ وہ شخص منظور نہیں کرتا جس نے اسے تیار یا جمع کیا۔ اسے کوئی اور شخص منظور کرے جس کے پاس وابستگیوں کا اختیار ہو (فرائض کی علیحدگی)۔",
  },
  PROJECT_OS_CERTIFICATE_TRANSITION_INVALID: {
    ar: "لا يمكن نقل المستخلص إلى هذه الحالة من حالته الحالية. المسار: مسودة ← مُرسَل ← معتمد ← مدفوع، والإلغاء قبل الاعتماد فقط.",
    en: "The certificate cannot move to this status from its current one. The path is draft → submitted → approved → paid, and it can be cancelled only before approval.",
    ur: "سرٹیفکیٹ اپنی موجودہ حالت سے اس حالت میں نہیں جا سکتا۔ راستہ: مسودہ ← جمع شدہ ← منظور شدہ ← ادا شدہ، اور منسوخی صرف منظوری سے پہلے۔",
  },
  PROJECT_OS_DASHBOARD_OWNER_NOT_FOUND: {
    ar: "لا مستلم مؤهل لهذا التنبيه في الشركة.",
    en: "No eligible recipient for this alert was found in the company.",
    ur: "کمپنی میں اس الرٹ کا کوئی اہل وصول کنندہ نہیں ملا۔",
  },
  PROJECT_OS_EMPLOYEE_CAPACITY_EXCEEDED: {
    ar: "الإسناد يتجاوز طاقة الموظف في هذه الفترة.",
    en: "The assignment exceeds the employee's capacity for this period.",
    ur: "یہ تفویض اس مدت کے لیے ملازم کی گنجائش سے زیادہ ہے۔",
  },
  PROJECT_OS_EMPLOYEE_NOT_ACTIVE: {
    ar: "الموظف غير فعّال.",
    en: "The employee is not active.",
    ur: "ملازم فعال نہیں ہے۔",
  },
  PROJECT_OS_EXPORT_FILE_TOO_LARGE: {
    ar: "ملف التصدير أكبر من الحد المسموح (10 ميغابايت).",
    en: "The export file is larger than the allowed limit (10 MB).",
    ur: "ایکسپورٹ فائل اجازت شدہ حد (10 MB) سے بڑی ہے۔",
  },
  PROJECT_OS_GRN_COMMITMENT_INSUFFICIENT: {
    ar: "قيمة الاستلام تتجاوز الرصيد المفتوح من الالتزام.",
    en: "The receipt value exceeds the open balance of the commitment.",
    ur: "وصولی کی قیمت وعدے کے کھلے بقایا سے زیادہ ہے۔",
  },
  PROJECT_OS_GRN_COMMITMENT_INVALID: {
    ar: "التزام أمر الشراء غير معتمد أو بعملة مختلفة.",
    en: "The purchase order's commitment is not approved or is in a different currency.",
    ur: "خریداری کے آرڈر کا وعدہ منظور شدہ نہیں یا مختلف کرنسی میں ہے۔",
  },
  PROJECT_OS_GRN_PURCHASE_ORDER_COMMITMENT_REQUIRED: {
    ar: "أمر الشراء بلا التزام؛ اربطه بالتزام قبل تسجيل الاستلام.",
    en: "The purchase order has no commitment; link one before recording a receipt.",
    ur: "خریداری کے آرڈر کا کوئی وعدہ نہیں ہے؛ وصولی درج کرنے سے پہلے ایک وعدہ جوڑیں۔",
  },
  PROJECT_OS_GRN_UNIT_COST_INVALID: {
    ar: "تكلفة الوحدة يجب أن تكون رقمًا أكبر من صفر.",
    en: "The unit cost must be a number above zero.",
    ur: "اکائی کی لاگت صفر سے زیادہ عدد ہونی چاہیے۔",
  },
  PROJECT_OS_IMPORT_WBS_PARENT_UNRESOLVED: {
    ar: "رمز الأب في عمود «رمز الأب» ليس رمز WBS في الملف ولا في هذا المشروع. صحّحه أو اتركه فارغًا ليُستنتج الأب من الرمز.",
    en: "A code in the «Parent Code» column is not a WBS code of the file or of this project. Correct it, or leave it empty to derive the parent from the code.",
    ur: "«Parent Code» کالم کا ایک کوڈ نہ فائل میں WBS کوڈ ہے نہ اس پروجیکٹ میں۔ اسے درست کریں، یا خالی چھوڑیں تاکہ بالائی کوڈ خود کوڈ سے اخذ ہو۔",
  },
  PROJECT_OS_IMPORT_WBS_PARENT_CYCLE: {
    ar: "الآباء في الملف تصنع حلقة (عنصر أبٌ لأحد آبائه). لم يُستورد شيء؛ صحّح عمود «رمز الأب».",
    en: "The parents in the file make a loop (an item is the parent of one of its own parents). Nothing was imported; correct the «Parent Code» column.",
    ur: "فائل میں بالائی کوڈ ایک دائرہ بناتے ہیں (ایک آئٹم اپنے ہی کسی بالائی کا بالائی ہے)۔ کچھ درآمد نہیں ہوا؛ «Parent Code» کالم درست کریں۔",
  },
  PROJECT_OS_IMPORT_DUPLICATE_DETECTED: {
    ar: "هذا الملف نفسه مستورد سابقًا في هذا المشروع بنوع الاستيراد نفسه. الملف نفسه بنوع استيراد آخر أو في مشروع آخر مقبول.",
    en: "This same file was already imported into this project with this same kind of import. The same file with another kind of import, or into another project, is accepted.",
    ur: "یہی فائل اس پروجیکٹ میں اسی قسم کی درآمد کے ساتھ پہلے درآمد ہو چکی ہے۔ یہی فائل کسی دوسری قسم کی درآمد یا دوسرے پروجیکٹ میں قبول ہے۔",
  },
  PROJECT_OS_CONSULTANT_EXPORT_NOT_RECOGNISED: {
    ar: "لم نتعرّف على هذا الملف كتصدير من نظام الاستشاري (نبحث عن صف فيه Zone وBlock وUnit وVilla Type، ثم الأنشطة ورقم WIR لكل نشاط).",
    en: "This file was not recognised as the consultant's export (we look for a row with Zone, Block, Unit and Villa Type, then the activities with a WIR number each).",
    ur: "اس فائل کو مشیر کے نظام کی برآمد کے طور پر نہیں پہچانا گیا (ہم Zone، Block، Unit اور Villa Type والی قطار اور ہر سرگرمی کا WIR نمبر تلاش کرتے ہیں)۔",
  },
  PROJECT_OS_SITE_WORKBOOK_NOT_RECOGNISED: {
    ar: "لم نتعرّف على هذا الملف كملف الموقع القديم (نبحث عن ورقة Weights وورقة Progress أو Progress Log).",
    en: "This file was not recognised as the site's old workbook (we look for a Weights sheet and a Progress or Progress Log sheet).",
    ur: "اس فائل کو سائٹ کی پرانی ورک بک کے طور پر نہیں پہچانا گیا (ہم Weights اور Progress یا Progress Log شیٹ تلاش کرتے ہیں)۔",
  },
  PROJECT_OS_SITE_LEGACY_ALREADY_IMPORTED: {
    ar: "سجل الموقع القديم استُورد من قبل في هذا المشروع، ولا يُستورد مرتين.",
    en: "The site's old record was already imported into this project; it is imported only once.",
    ur: "سائٹ کا پرانا ریکارڈ اس پروجیکٹ میں پہلے ہی درآمد ہو چکا ہے؛ یہ صرف ایک بار درآمد ہوتا ہے۔",
  },
  PROJECT_OS_PROGRESS_COMPUTED_FROM_PMC: {
    ar: "تقدّم هذا البند محسوب من خلايا الفلل في PMC (أنشطته المربوطة)، فلا يُدخَل يدويًا. حدّث الإنجاز من «تحديث الإنجاز» أو التقرير اليومي.",
    en: "This item's progress is computed from the villas' PMC cells (its linked activities), so it is not entered by hand. Update progress from the progress update or the daily report.",
    ur: "اس آئٹم کی پیش رفت PMC میں ولاز کے خانوں (اس کی منسلک سرگرمیوں) سے نکالی جاتی ہے، اس لیے ہاتھ سے درج نہیں ہوتی۔ پیش رفت «پیش رفت اپ ڈیٹ» یا روزانہ رپورٹ سے اپ ڈیٹ کریں۔",
  },
  PROJECT_OS_PROGRESS_LOG_DATE_INVALID: {
    ar: "تاريخ السجل غير صالح: اكتب التاريخ بالشكل سنة-شهر-يوم، وليكن «من» قبل «إلى» أو مثله.",
    en: "The log's date is not valid: write it as year-month-day, with «from» on or before «to».",
    ur: "لاگ کی تاریخ درست نہیں: سال-مہینہ-دن کی شکل میں لکھیں، اور «سے» «تک» سے پہلے یا برابر ہو۔",
  },
  PROJECT_OS_PROGRESS_LOG_SOURCE_INVALID: {
    ar: "مصدر الإدخال غير معروف في سجل الإنجاز.",
    en: "This source of entry is not known in the progress log.",
    ur: "پیش رفت لاگ میں اندراج کا یہ ذریعہ معلوم نہیں۔",
  },
  PROJECT_OS_COMPLETION_FILTER_INVALID: {
    ar: "تصفية تقرير الإنجاز غير صالحة: اكتب رقم الفيلا رقمًا، واختر الحالة من القائمة.",
    en: "The completion report's filter is not valid: write the villa as a number and choose the status from the list.",
    ur: "تکمیل رپورٹ کا فلٹر درست نہیں: ولا نمبر کے طور پر لکھیں اور حالت فہرست سے منتخب کریں۔",
  },
  PROJECT_OS_STALL_THRESHOLD_INVALID: {
    ar: "حد التوقف عدد أيام عمل من 1 إلى 60.",
    en: "The stall threshold is a number of working days from 1 to 60.",
    ur: "رکاوٹ کی حد 1 سے 60 تک کام کے دنوں کی تعداد ہے۔",
  },
  PROJECT_OS_SITE_UPDATE_CONFIRM_COUNT: {
    ar: "لم يُحفظ شيء بعد: هذا التحديث يشمل أكثر من 100 فيلا، فأكّد عددها أولًا.",
    en: "Nothing was saved yet: this update covers more than 100 villas, so confirm their number first.",
    ur: "ابھی کچھ محفوظ نہیں ہوا: یہ اپ ڈیٹ 100 سے زیادہ ولاز پر ہے، پہلے ان کی تعداد کی تصدیق کریں۔",
  },
  PROJECT_OS_SITE_UPDATE_INVALID: {
    ar: "لم يُحفظ شيء: في الإدخال ما يجب تصحيحه (فيلا غير موجودة، أو تاريخ في المستقبل، أو حقل ناقص، أو نشاط لا ينطبق على نموذج الفيلا). التفاصيل تحت النموذج.",
    en: "Nothing was saved: something in the entry must be corrected (a villa that does not exist, a date in the future, a missing field, or an activity that does not apply to the villa's type). The details are under the form.",
    ur: "کچھ محفوظ نہیں ہوا: اندراج میں کچھ درست کرنا ہے (غیر موجود ولا، مستقبل کی تاریخ، خالی خانہ، یا ایسی سرگرمی جو ولا کی قسم پر لاگو نہیں)۔ تفصیل فارم کے نیچے ہے۔",
  },
  PROJECT_OS_PMC_SITE_ACTIVITY_NOT_FOUND: {
    ar: "نشاط الموقع غير موجود في هذا المشروع.",
    en: "The site activity was not found in this project.",
    ur: "سائٹ کی سرگرمی اس پروجیکٹ میں نہیں ملی۔",
  },
  PROJECT_OS_PMC_DIFFERENCE_CHANGED: {
    ar: "تغيّر بعض الفروقات منذ فتحت الشاشة (عولج أو تغيّرت حالته)، فلم يُطبَّق شيء. حدّث القائمة ثم أعد الاختيار.",
    en: "Some differences changed since the screen was opened (handled or changed state), so nothing was applied. Refresh the list and choose again.",
    ur: "اسکرین کھلنے کے بعد کچھ فرق بدل گئے، اس لیے کچھ لاگو نہیں ہوا۔ فہرست تازہ کریں اور دوبارہ منتخب کریں۔",
  },
  PROJECT_OS_PMC_DIFFERENCE_NOT_FOUND: {
    ar: "اختر فرقًا واحدًا على الأقل.",
    en: "Choose at least one difference.",
    ur: "کم از کم ایک فرق منتخب کریں۔",
  },
  PROJECT_OS_IMPORT_DISCARD_NOT_ALLOWED: {
    ar: "لا يمكن حذف هذه المحاولة: هي مستورَدة فعلًا أو قيد المعالجة. للمستورَد استعمل «تراجع عن هذا الاستيراد».",
    en: "This attempt cannot be deleted: it was already imported or is being processed. For an imported one use \"Roll back this import\".",
    ur: "اس کوشش کو حذف نہیں کیا جا سکتا: یہ درآمد ہو چکی ہے یا عمل میں ہے۔ درآمد شدہ کے لیے \"اس درآمد کو واپس کریں\" استعمال کریں۔",
  },
  PROJECT_OS_IMPORT_ROLLBACK_NOT_COMPLETED: {
    ar: "التراجع ممكن فقط عن استيراد مُكتمل لم يُتراجع عنه من قبل.",
    en: "Only a completed import that has not been rolled back can be rolled back.",
    ur: "صرف مکمل درآمد کو واپس کیا جا سکتا ہے جسے پہلے واپس نہ کیا گیا ہو۔",
  },
  PROJECT_OS_IMPORT_ROLLBACK_MODULE_UNSUPPORTED: {
    ar: "لا يمكن التراجع عن هذا النوع من الاستيراد (الأرصدة الافتتاحية سجل حركات مخزون لا يُمحى).",
    en: "This kind of import cannot be rolled back (opening balances are a stock-movement ledger that is never erased).",
    ur: "اس قسم کی درآمد واپس نہیں کی جا سکتی (ابتدائی بیلنس اسٹاک حرکات کا ریکارڈ ہے جو مٹایا نہیں جاتا)۔",
  },
  PROJECT_OS_MEETING_NOT_FOUND: {
    ar: "الاجتماع غير موجود في هذا المشروع.",
    en: "The meeting is not in this project.",
    ur: "یہ میٹنگ اس پروجیکٹ میں نہیں ہے۔",
  },
  PROJECT_OS_MEETING_ISSUED: {
    ar: "صدر محضر هذا الاجتماع، فلا يُضاف إليه شيء. سجّل ما يلزم في الاجتماع التالي.",
    en: "The minutes of this meeting are issued, so nothing is added to them. Record it in the next meeting.",
    ur: "اس میٹنگ کی کارروائی جاری ہو چکی ہے، اس میں کچھ شامل نہیں ہوتا۔ اگلی میٹنگ میں درج کریں۔",
  },
  PROJECT_OS_MEETING_ATTENDEE_INVALID: {
    ar: "أحد الحضور المختارين ليس عضوًا نشطًا في هذه الشركة.",
    en: "One of the attendees chosen is not an active member of this company.",
    ur: "منتخب حاضرین میں سے ایک اس کمپنی کا فعال رکن نہیں۔",
  },
  PROJECT_OS_SCHEDULE_BASELINE_REASON_REQUIRED: {
    ar: "اكتب سبب اعتماد خط الأساس الجديد (خمسة أحرف على الأقل).",
    en: "Write why this becomes the new baseline (at least five characters).",
    ur: "نیا بنیادی منصوبہ منظور کرنے کی وجہ لکھیں (کم از کم پانچ حروف)۔",
  },
  PROJECT_OS_SCHEDULE_BASELINE_NOT_IMPORT: {
    ar: "يُعتمد خط أساس جديد من استيراد P6 كامل فقط، لا من تحديث أنشطة.",
    en: "Only a full P6 import can become the new baseline, not an activity update.",
    ur: "صرف مکمل P6 درآمد نیا بنیادی منصوبہ بن سکتی ہے، سرگرمیوں کی تازہ کاری نہیں۔",
  },
  PROJECT_OS_SCHEDULE_ALREADY_BASELINE: {
    ar: "هذا الاستيراد هو خط الأساس الحالي.",
    en: "This import is already the baseline.",
    ur: "یہ درآمد پہلے ہی بنیادی منصوبہ ہے۔",
  },
  PROJECT_OS_SCHEDULE_SNAPSHOT_NOT_FOUND: {
    ar: "إحدى لقطتي المقارنة غير موجودة في هذا المشروع.",
    en: "One of the two snapshots to compare is not in this project.",
    ur: "موازنے کے دو اسنیپ شاٹس میں سے ایک اس پروجیکٹ میں نہیں۔",
  },
  PROJECT_OS_SCHEDULE_ROLLBACK_NO_SNAPSHOT: {
    ar: "هذا التحديث أُكّد قبل حفظ لقطات الجدول الزمني، فلا توجد قيم سابقة دقيقة لإعادتها. استورد تحديثًا صحيحًا فوقه بدل التراجع.",
    en: "This update was confirmed before schedule snapshots were kept, so there are no exact previous values to put back. Import a correct update over it instead.",
    ur: "یہ تازہ کاری شیڈول اسنیپ شاٹس محفوظ ہونے سے پہلے تصدیق ہوئی تھی، اس لیے واپس رکھنے کے لیے درست پچھلی قدریں نہیں۔ واپسی کے بجائے درست تازہ کاری اوپر درآمد کریں۔",
  },
  PROJECT_OS_SCHEDULE_ROLLBACK_NOT_LATEST: {
    ar: "بعد هذا التحديث استيراد أو تحديث آخر للجدول الزمني. تراجع عن الأحدث أولًا.",
    en: "Another schedule import or update came after this one. Undo the latest one first.",
    ur: "اس کے بعد شیڈول کی ایک اور درآمد یا تازہ کاری ہوئی ہے۔ پہلے تازہ ترین کو واپس کریں۔",
  },
  PROJECT_OS_SCHEDULE_ROLLBACK_CHANGED_SINCE: {
    ar: "بعض الأنشطة التي غيّرها هذا التحديث عُدّلت بعده، فالتراجع يمحو عملًا لاحقًا. لم يُغيَّر شيء.",
    en: "Some activities this update changed were edited after it, so undoing it would erase later work. Nothing was changed.",
    ur: "اس تازہ کاری سے بدلی گئی کچھ سرگرمیاں بعد میں دوبارہ بدلی گئیں، اس لیے واپسی بعد کا کام مٹا دے گی۔ کچھ نہیں بدلا۔",
  },
  PROJECT_OS_CLIENT_CLOCK_AHEAD: {
    ar: "ساعة هذا الهاتف متقدمة على الوقت الحقيقي، فلا يمكن التحقق من أن ما حفظته لا يمحو عملًا أحدث. صحّح ساعة الهاتف ثم احفظ من جديد.",
    en: "This phone's clock is ahead of the real time, so it cannot be checked that what you kept does not erase newer work. Correct the phone's clock, then save again.",
    ur: "اس فون کی گھڑی اصل وقت سے آگے ہے، اس لیے جانچ نہیں ہو سکتی کہ آپ کا محفوظ کیا نئے کام کو نہ مٹائے۔ فون کی گھڑی درست کریں پھر دوبارہ محفوظ کریں۔",
  },
  PROJECT_OS_SITE_REPORT_CHANGED_SINCE: {
    ar: "حُفظ تقرير هذا اليوم بعد أن حفظتَ نسختك على الهاتف دون اتصال، فلم تُرسل نسختك حتى لا تمحو الأحدث. افتح التقرير وأضف ما ينقصه ثم احذف النسخة المحفوظة.",
    en: "This day's report was saved after you kept your version on the phone offline, so yours was not sent, to avoid erasing the newer one. Open the report, add what is missing, then discard the kept version.",
    ur: "اس دن کی رپورٹ آپ کے آف لائن محفوظ کرنے کے بعد محفوظ ہوئی، اس لیے آپ کا نسخہ نہیں بھیجا گیا تاکہ نیا نہ مٹے۔ رپورٹ کھولیں، جو کمی ہو شامل کریں، پھر محفوظ نسخہ حذف کریں۔",
  },
  PROJECT_OS_IMPORT_ROLLBACK_HAS_UPDATES: {
    ar: "هذا الاستيراد عدّل صفوفًا كانت موجودة، ولم تُحفظ قيمها السابقة، فلا يمكن إعادتها. استورد النسخة الصحيحة فوقه بدل التراجع.",
    en: "This import changed rows that already existed and their previous values were not kept, so they cannot be restored. Import the correct version over it instead.",
    ur: "اس درآمد نے پہلے سے موجود قطاریں بدلی تھیں اور ان کی پچھلی قدریں محفوظ نہیں، اس لیے بحال نہیں ہو سکتیں۔ واپسی کے بجائے درست نسخہ اوپر درآمد کریں۔",
  },
  PROJECT_OS_IMPORT_ROLLBACK_IN_USE: {
    ar: "لا يمكن التراجع: عناصر أنشأها هذا الاستيراد صارت مستعملة في مكان آخر (ولم يُحذف شيء).",
    en: "Cannot roll back: items this import created are now used elsewhere (nothing was deleted).",
    ur: "واپسی ممکن نہیں: اس درآمد کی بنائی ہوئی چیزیں اب کہیں اور استعمال ہو رہی ہیں (کچھ حذف نہیں ہوا)۔",
  },
  PROJECT_OS_IMPORT_ROLLBACK_CELLS_CHANGED: {
    ar: "تغيّرت فلل من هذا الملف بعد استيراده (حفظ أو اعتماد تقرير أو استلام جودة أو استيراد آخر)، فلم يُحذف شيء؛ الفلل مذكورة أدناه. صحّحها بتحديث جديد.",
    en: "Villas of this file changed after it was imported (a save, a report's approval, a QC receipt or another import), so nothing was undone; the villas are listed below. Correct them with a new update.",
    ur: "اس فائل کے کچھ ولاز درآمد کے بعد بدل گئے (محفوظ کاری، رپورٹ کی منظوری، معیار کی وصولی یا دوسری درآمد)، اس لیے کچھ واپس نہیں ہوا؛ ولاز نیچے درج ہیں۔ نئی اپ ڈیٹ سے درست کریں۔",
  },
  PROJECT_OS_IMPORT_ROLLBACK_CELLS_CONFIRMED: {
    ar: "بعض فلل هذا الملف دخلت إثبات أعمال مقاول مُرسَلًا أو معتمدًا، فلم يُحذف شيء: الحذف يترك مطالبة بلا إنجاز. الفلل مذكورة أدناه.",
    en: "Some villas of this file are in a subcontractor's work confirmation that is submitted or approved, so nothing was undone: undoing it would leave a claim with no progress behind it. The villas are listed below.",
    ur: "اس فائل کے کچھ ولاز ٹھیکیدار کے بھیجے گئے یا منظور شدہ کام کی تصدیق میں ہیں، اس لیے کچھ واپس نہیں ہوا: واپسی دعوے کو بغیر پیش رفت کے چھوڑ دے گی۔ ولاز نیچے درج ہیں۔",
  },
  PROJECT_OS_IMPORT_ROLLBACK_NOT_NAMED: {
    ar: "استُورد هذا الملف قبل أن تحمل سجلات الاستيراد اسمه، فلا يُعرف بدقة ما كتبه؛ لم يُحذف شيء. صحّح الحالات بتحديث جديد أو بملف حالة جديد.",
    en: "This file was imported before import records carried its name, so what it wrote cannot be told exactly; nothing was undone. Correct the statuses with a new update or a new status file.",
    ur: "یہ فائل اس وقت درآمد ہوئی جب درآمد کے ریکارڈ میں اس کا نام نہیں ہوتا تھا، اس لیے اس نے کیا لکھا ٹھیک معلوم نہیں؛ کچھ واپس نہیں ہوا۔ نئی اپ ڈیٹ یا نئی حالت فائل سے درست کریں۔",
  },
  PROJECT_OS_IMPORT_ROLLBACK_INCOMPLETE_RECORD: {
    ar: "سجل هذا الاستيراد لا يطابق البيانات الحالية (صف أنشأه غير موجود)، فلم يُحذف شيء.",
    en: "This import's record no longer matches the data (a row it created is gone), so nothing was deleted.",
    ur: "اس درآمد کا ریکارڈ موجودہ ڈیٹا سے مطابقت نہیں رکھتا، اس لیے کچھ حذف نہیں ہوا۔",
  },
  PROJECT_OS_UPLOAD_TYPE_INVALID: {
    ar: "نوع الملف غير مقبول لهذا الرفع.",
    en: "This file type is not accepted for this upload.",
    ur: "اس اپ لوڈ کے لیے یہ فائل کی قسم قبول نہیں ہے۔",
  },
  PROJECT_OS_IMPORT_CONTEXT_REQUIRED: {
    ar: "اختر إصدار الخطة الرئيسية الذي يخصه الملف قبل الرفع.",
    en: "Choose the master-plan version the file belongs to before uploading.",
    ur: "اپ لوڈ سے پہلے منتخب کریں کہ فائل ماسٹر پلان کے کس ورژن سے متعلق ہے۔",
  },
  PROJECT_OS_IMPORT_NOTHING_TO_CONFIRM: {
    ar: "الملف سليم لكنه لا يغيّر شيئًا: المشروع يحمل هذه البيانات بالفعل.",
    en: "The file is valid but changes nothing: the project already holds this data.",
    ur: "فائل درست ہے مگر اس سے کچھ تبدیل نہیں ہوتا: پروجیکٹ میں یہ ڈیٹا پہلے سے موجود ہے۔",
  },
  PROJECT_OS_IMPORT_VERSION_CONFLICT: {
    ar: "تغيّر صف واحد على الأقل في المنصة منذ تصدير الملف، أو أُعيد ترميزه في الملف. صدِّر الملف من جديد وأعد تطبيق تعديلاتك، فلا يُكتب شيء فوق عمل أحدث.",
    en: "At least one row changed in the platform since this file was exported, or was re-keyed in the file. Export again and re-apply your edits; nothing is written over newer work.",
    ur: "فائل کی برآمد کے بعد پلیٹ فارم میں کم از کم ایک قطار تبدیل ہو چکی ہے، یا فائل میں دوبارہ درج کی گئی ہے۔ دوبارہ ایکسپورٹ کریں اور اپنی تبدیلیاں دوبارہ لاگو کریں؛ نئے کام پر کچھ نہیں لکھا جاتا۔",
  },
  PROJECT_OS_IMPORT_DIFF_CHANGED: {
    ar: "تغيّرت الفروق منذ أن راجعتها. راجع المعاينة من جديد ثم أكّد.",
    en: "The differences changed since you reviewed them. Review the preview again, then confirm.",
    ur: "آپ کے جائزے کے بعد فرق بدل چکے ہیں۔ پیش نظارہ دوبارہ دیکھیں، پھر تصدیق کریں۔",
  },
  PROJECT_OS_IMPORT_DIFF_UNAVAILABLE: {
    ar: "معاينة الفروق غير متاحة قبل نجاح التحقق من الملف.",
    en: "The difference preview is not available until the file passes validation.",
    ur: "فائل کی توثیق کامیاب ہونے تک فرق کا پیش نظارہ دستیاب نہیں ہے۔",
  },
  PROJECT_OS_IMPORT_GRID_UNAVAILABLE: {
    ar: "جدول المراجعة متاح لملف PMC ينتظر تأكيدك فقط: ارفع الملف أو انتظر انتهاء تحليله.",
    en: "The review table is available only for a PMC file waiting for your confirmation: upload the file or wait for its analysis to finish.",
    ur: "جائزے کی جدول صرف اس PMC فائل کے لیے دستیاب ہے جو آپ کی تصدیق کی منتظر ہو: فائل اپ لوڈ کریں یا اس کے تجزیے کے ختم ہونے کا انتظار کریں۔",
  },
  PROJECT_OS_CUSTOM_FIELD_INVALID: {
    ar: "اكتب اسمًا للعمود (حتى 80 حرفًا) واختر نوعه: نص أو رقم أو تاريخ.",
    en: "Give the column a name (up to 80 characters) and choose its type: text, number or date.",
    ur: "کالم کا نام لکھیں (80 حروف تک) اور اس کی قسم چنیں: متن، عدد یا تاریخ۔",
  },
  PROJECT_OS_CUSTOM_FIELD_RESERVED: {
    ar: "هذا الاسم عمود أساسي في قالب الأنشطة؛ اختر اسمًا آخر حتى لا يختلط به.",
    en: "This name is one of the activities template's own columns; choose another so the two are not confused.",
    ur: "یہ نام سرگرمیوں کے سانچے کا اپنا کالم ہے؛ کوئی اور نام چنیں تاکہ دونوں میں الجھن نہ ہو۔",
  },
  PROJECT_OS_CUSTOM_FIELD_DUPLICATE: {
    ar: "في المشروع عمود بهذا الاسم من قبل.",
    en: "The project already has a column with this name.",
    ur: "منصوبے میں اس نام کا کالم پہلے سے موجود ہے۔",
  },
  PROJECT_OS_CUSTOM_FIELD_LIMIT: {
    ar: "بلغ المشروع الحد الأعلى للأعمدة المضافة (20). احذف عمودًا لا تحتاجه ثم أضف الجديد.",
    en: "The project has reached the most added columns (20). Delete one you do not need, then add the new one.",
    ur: "منصوبہ شامل کیے گئے کالموں کی حد (20) تک پہنچ گیا ہے۔ غیر ضروری کالم حذف کریں پھر نیا شامل کریں۔",
  },
  PROJECT_OS_CUSTOM_FIELD_NOT_FOUND: {
    ar: "هذا العمود غير موجود في المشروع (ربما حُذف من قبل).",
    en: "This column is not in the project (it may already have been deleted).",
    ur: "یہ کالم منصوبے میں نہیں (شاید پہلے ہی حذف ہو چکا ہے)۔",
  },
  PROJECT_OS_IMPORT_VERSION_UNAVAILABLE: {
    ar: "التعديل كنسخة جديدة متاح لاستيراد مؤكَّد فقط؛ المحاولة التي لم تُؤكَّد تُصحَّح في جدولها.",
    en: "Editing as a new version is available only for a confirmed import; an unconfirmed attempt is corrected in its own table.",
    ur: "نئے ورژن کے طور پر ترمیم صرف تصدیق شدہ درآمد کے لیے دستیاب ہے؛ غیر تصدیق شدہ کوشش اپنی جدول میں درست کی جاتی ہے۔",
  },
  PROJECT_OS_IMPORT_VERSION_UNSUPPORTED: {
    ar: "هذا الملف لا يُعدَّل هنا (ملف جدول زمني XER أو مصنف بأكثر من ورقة): عدّله في برنامجه واستبدله بملف جديد.",
    en: "This file cannot be edited here (an XER schedule or a workbook of several sheets): edit it in its own program and replace it with a new file.",
    ur: "یہ فائل یہاں ترمیم نہیں ہو سکتی (XER شیڈول یا کئی شیٹس والی ورک بک): اسے اس کے اپنے پروگرام میں ترمیم کریں اور نئی فائل سے بدلیں۔",
  },
  PROJECT_OS_IMPORT_VERSION_NO_CHANGES: {
    ar: "لم تعدّل شيئًا بعد: غيّر خلية أو احذف صفًا أو أضف صفًا ثم احفظ.",
    en: "You have not changed anything yet: change a cell, remove a row or add one, then save.",
    ur: "آپ نے ابھی کچھ نہیں بدلا: کوئی خانہ بدلیں، قطار حذف کریں یا شامل کریں، پھر محفوظ کریں۔",
  },
  PROJECT_OS_IMPORT_VERSION_EDIT_INVALID: {
    ar: "بعض التعديلات تشير إلى صف أو عمود ليس في هذا الاستيراد. أعد فتح الجدول وحاول مرة أخرى.",
    en: "Some edits name a row or a column that is not in this import. Open the table again and retry.",
    ur: "کچھ ترامیم ایسی قطار یا کالم کی طرف اشارہ کرتی ہیں جو اس درآمد میں نہیں۔ جدول دوبارہ کھولیں اور پھر کوشش کریں۔",
  },
  PROJECT_OS_WORKBOOK_NOT_RECOGNISED: {
    ar: "هذا الملف ليس كراسة بيانات المشروع من داشيو (أو من إصدار آخر). نزّل الكراسة من المنصة واملأها ثم ارفعها.",
    en: "This file is not the Dashio project workbook (or is from another version). Download the workbook from the platform, fill it in and upload it.",
    ur: "یہ فائل Dashio کی پروجیکٹ ورک بک نہیں ہے (یا کسی اور ورژن کی ہے)۔ پلیٹ فارم سے ورک بک ڈاؤن لوڈ کریں، بھریں اور اپ لوڈ کریں۔",
  },
  PROJECT_OS_IMPORT_FILE_INVALID: {
    ar: "الملف غير صالح أو غير مقروء.",
    en: "The file is invalid or unreadable.",
    ur: "فائل درست نہیں یا پڑھی نہیں جا سکتی۔",
  },
  PROJECT_OS_IMPORT_FILE_UNAVAILABLE: {
    ar: "تعذّر قراءة الملف المرفوع من التخزين.",
    en: "The uploaded file could not be read from storage.",
    ur: "اپ لوڈ کی گئی فائل اسٹوریج سے نہیں پڑھی جا سکی۔",
  },
  PROJECT_OS_IMPORT_FILE_TOO_LARGE: {
    ar: "حجم الملف أكبر من الحد المسموح به وهو 50 MB.",
    en: "The file is larger than the 50 MB limit.",
    ur: "فائل 50 MB کی حد سے بڑی ہے۔",
  },
  PROJECT_OS_SMART_IMPORT_FORMAT_UNSUPPORTED: {
    ar: "هذا النوع من الملفات لا يُقرأ هنا. المقبول: Excel وCSV وXER، وPDF وصور المسح عند تفعيل القراءة الذكية.",
    en: "This file type cannot be read here. Accepted: Excel, CSV and XER, and PDF or scanned images when smart reading is on.",
    ur: "This file type cannot be read here. Accepted: Excel, CSV and XER, and PDF or scanned images when smart reading is on.",
  },
  PROJECT_OS_SMART_IMPORT_KIND_INVALID: {
    ar: "نوع الملف غير معروف. اختر نوعًا من القائمة.",
    en: "The file type is not recognised. Pick one from the list.",
    ur: "The file type is not recognised. Pick one from the list.",
  },
  PROJECT_OS_SMART_IMPORT_NO_IMPORTER: {
    ar: "هذا النوع (المستخلص أو التقرير اليومي) يُتعرَّف عليه لكن لا يوجد له استيراد بعد. لم يُكتب شيء.",
    en: "This type (payment certificate or daily report) is recognised but has no importer yet. Nothing was written.",
    ur: "This type (payment certificate or daily report) is recognised but has no importer yet. Nothing was written.",
  },
  PROJECT_OS_SMART_IMPORT_NO_TABLE: {
    ar: "لم أجد جدولًا في الملف. تأكد من أنه يحوي سطر عناوين وصفوف بيانات.",
    en: "No table was found in the file. Check that it has a header row and data rows.",
    ur: "No table was found in the file. Check that it has a header row and data rows.",
  },
  PROJECT_OS_SMART_IMPORT_REQUIRED_UNMAPPED: {
    ar: "بقي عمود مطلوب بلا مقابل. اربطه بعمود من الملف ثم اعتمد.",
    en: "A required field has no column. Map it to a column of the file, then approve.",
    ur: "A required field has no column. Map it to a column of the file, then approve.",
  },
  PROJECT_OS_SMART_IMPORT_NOTHING_TO_IMPORT: {
    ar: "لا يوجد صف صالح للاستيراد بعد استبعاد الصفوف الناقصة. لم يُكتب شيء.",
    en: "No row is valid for import once the incomplete ones are set aside. Nothing was written.",
    ur: "No row is valid for import once the incomplete ones are set aside. Nothing was written.",
  },
  PROJECT_OS_SMART_READING_DISABLED: {
    ar: "هذا النوع يحتاج تفعيل القراءة الذكية.",
    en: "This type needs smart reading to be turned on.",
    ur: "This type needs smart reading to be turned on.",
  },
  PROJECT_OS_SMART_READING_CAP_REACHED: {
    ar: "بلغت الشركة سقف القراءة الذكية لهذا الشهر. يُستأنف مطلع الشهر القادم أو يرفعه المالك.",
    en: "The company reached this month's smart-reading cap. It resumes next month, or the owner can raise it.",
    ur: "The company reached this month's smart-reading cap. It resumes next month, or the owner can raise it.",
  },
  PROJECT_OS_SMART_READING_UNREADABLE: {
    ar: "تعذّرت قراءة جدول من هذا الملف. جرّب ملفًا أوضح أو Excel.",
    en: "A table could not be read from this file. Try a clearer file or Excel.",
    ur: "A table could not be read from this file. Try a clearer file or Excel.",
  },
  PROJECT_OS_SMART_IMPORT_KIND_NOT_DETECTED: {
    ar: "الملف ليس بشكل النوع المختار. اختر نوعًا آخر أو دع النظام يتعرّف عليه. لم يُكتب شيء.",
    en: "The file does not have the shape of the chosen type. Pick another type or let the system recognise it. Nothing was written.",
    ur: "فائل منتخب کردہ قسم کی شکل میں نہیں ہے۔ کوئی اور قسم منتخب کریں یا نظام کو اسے پہچاننے دیں۔ کچھ بھی محفوظ نہیں کیا گیا۔",
  },
  PROJECT_OS_MATRIX_NOT_RECOGNISED: {
    ar: "لم يُتعرَّف على شكل مصفوفة إنجاز الوحدات في هذا الملف. لم يُكتب شيء.",
    en: "The unit-completion matrix shape was not recognised in this file. Nothing was written.",
    ur: "The unit-completion matrix shape was not recognised in this file. Nothing was written.",
  },
  TRACKER_VILLA_MISSING: {
    ar: "صف في ملف المتابعة بلا رقم فيلا. لم يُكتب شيء.",
    en: "A row of the tracker has no villa number. Nothing was written.",
    ur: "ٹریکر کی ایک قطار میں ولا نمبر نہیں ہے۔ کچھ محفوظ نہیں ہوا۔",
  },
  TRACKER_VILLA_DUPLICATE: {
    ar: "رقم الفيلا مكرر في ملف المتابعة. لكل فيلا صف واحد.",
    en: "The villa number appears twice in the tracker. Each villa has one row.",
    ur: "ٹریکر میں ولا نمبر دو بار آیا ہے۔ ہر ولا کی ایک ہی قطار ہوتی ہے۔",
  },
  TRACKER_STATUS_UNKNOWN: {
    ar: "حالة غير مفهومة في خلية نشاط. المقبول: Completed أو On going أو فارغ.",
    en: "An activity cell holds a status that is not understood. Accepted: Completed, On going or empty.",
    ur: "سرگرمی کے خانے میں ناقابلِ فہم حالت ہے۔ قابلِ قبول: Completed، On going یا خالی۔",
  },
  TRACKER_SERIAL_TAKEN: {
    ar: "الرقم التسلسلي لفيلا جديدة مستعمل لفيلا أخرى في المشروع.",
    en: "The serial number of a new villa is already used by another villa on the project.",
    ur: "نئے ولا کا سیریل نمبر پروجیکٹ میں کسی اور ولا کے لیے استعمال ہو چکا ہے۔",
  },
  TRACKER_MODEL_UNKNOWN: {
    ar: "نموذج الفيلا غير معروف في كتالوج أنشطة المشروع. استورد التقرير الشهري (المصفوفة) أولًا.",
    en: "The villa's model is not in the project's activity catalogue. Import the monthly report (the matrix) first.",
    ur: "ولا کا ماڈل پروجیکٹ کی سرگرمیوں کی فہرست میں نہیں ہے۔ پہلے ماہانہ رپورٹ (میٹرکس) درآمد کریں۔",
  },
  TRACKER_ACTIVITY_NOT_IN_CATALOGUE: {
    ar: "عمود نشاط في ملف المتابعة لا يطابق اسم أي نشاط لهذا النموذج في الكتالوج.",
    en: "An activity column of the tracker matches no activity name of this model in the catalogue.",
    ur: "ٹریکر کا ایک سرگرمی کالم فہرست میں اس ماڈل کی کسی سرگرمی کے نام سے نہیں ملتا۔",
  },
  EQUIPMENT_COUNT_WITH_PLATE: {
    ar: "صف برقم لوحة أو مقاس يمثّل معدة واحدة، فلا يكون عدده أكبر من 1.",
    en: "A row with a plate or size is one machine, so its count cannot be above 1.",
    ur: "پلیٹ یا سائز والی قطار ایک مشین ہے، اس لیے اس کی تعداد 1 سے زیادہ نہیں ہو سکتی۔",
  },
  PROJECT_OS_EQUIPMENT_IMPORT_NOT_RECOGNISED: {
    ar: "لم يُعثر على عمود «النوع» في الملف. الأعمدة: النوع، العدد، الطراز، اللوحة أو المقاس.",
    en: "No «Type» column was found in the file. The columns are: Type, Count, Model, Plate or size.",
    ur: "فائل میں «Type» کالم نہیں ملا۔ کالم یہ ہیں: Type، Count، Model، Plate or size۔",
  },
  MATRIX_WEIGHTS_NOT_100: {
    ar: "أوزان الأنشطة لا يبلغ مجموعها 100%. صحّح الصف الذي يحمل الأوزان في الملف ثم أعد الرفع.",
    en: "The activity weights do not total 100%. Correct the weights row in the file and upload again.",
    ur: "The activity weights do not total 100%. Correct the weights row in the file and upload again.",
  },
  MATRIX_ORACLE_CODE_DUPLICATE: {
    ar: "كود Oracle مكرر بين وحدتين في الملف.",
    en: "The same Oracle code appears on two units in the file.",
    ur: "The same Oracle code appears on two units in the file.",
  },
  MATRIX_ORACLE_CODE_ALREADY_USED: {
    ar: "كود Oracle مستعمل لوحدة أخرى في المشروع.",
    en: "The Oracle code is already used by another unit in the project.",
    ur: "The Oracle code is already used by another unit in the project.",
  },
  MATRIX_ORACLE_CODE_CHANGE_BLOCKED: {
    ar: "وحدة لها كود Oracle مختلف عمّا في الملف؛ لا يُغيَّر كود الربط بصمت.",
    en: "A unit already has a different Oracle code than the file's; the linking code is never changed silently.",
    ur: "A unit already has a different Oracle code than the file's; the linking code is never changed silently.",
  },
  PROJECT_OS_SCHEDULE_UPDATE_NOT_RECOGNISED: {
    ar: "لم يُتعرَّف على تحديث أنشطة في هذا الملف: يلزم عمود «Activity ID» وعمود «(*)Start» أو «(*)Finish».",
    en: "No activity update was recognised in this file: it needs an «Activity ID» column and a «(*)Start» or «(*)Finish» column.",
    ur: "No activity update was recognised in this file: it needs an «Activity ID» column and a «(*)Start» or «(*)Finish» column.",
  },
  PROJECT_OS_IMPORT_JOB_FAILED: {
    ar: "تعذّر إكمال المعالجة لسبب غير متوقع. لم يُحفظ شيء؛ أعد المحاولة، وإن تكرر فتواصل مع الدعم.",
    en: "Processing could not finish because of an unexpected problem. Nothing was saved; try again, and contact support if it repeats.",
    ur: "غیر متوقع مسئلے کی وجہ سے کارروائی مکمل نہ ہو سکی۔ کچھ محفوظ نہیں ہوا؛ دوبارہ کوشش کریں، اور مسئلہ بار بار ہو تو سپورٹ سے رابطہ کریں۔",
  },
  PROJECT_OS_IMPORT_JOB_STALLED: {
    ar: "توقفت المعالجة قبل اكتمالها ولم تنجح إعادة تشغيلها. لم يُحفظ شيء؛ أعد المحاولة.",
    en: "Processing stopped before it finished and could not be restarted. Nothing was saved; try again.",
    ur: "مکمل ہونے سے پہلے کارروائی رک گئی اور دوبارہ شروع نہیں ہو سکی۔ کچھ محفوظ نہیں ہوا؛ دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_IMPORT_UPLOAD_KEY_INVALID: {
    ar: "مرجع الملف المرفوع لا يخص هذا المشروع.",
    en: "The uploaded file reference does not belong to this project.",
    ur: "اپ لوڈ کی گئی فائل کا حوالہ اس پروجیکٹ کا نہیں ہے۔",
  },
  PROJECT_OS_IMPORT_UPLOAD_MISSING: {
    ar: "لم يصل الملف إلى التخزين. أعد رفعه.",
    en: "The file did not reach storage. Upload it again.",
    ur: "فائل اسٹوریج تک نہیں پہنچی۔ اسے دوبارہ اپ لوڈ کریں۔",
  },
  PROJECT_OS_IMPORT_FORMAT_INVALID: {
    ar: "صيغة الملف غير مدعومة.",
    en: "The file format is not supported.",
    ur: "فائل کا فارمیٹ معاون نہیں ہے۔",
  },
  PROJECT_OS_IMPORT_SHEET_AMBIGUOUS: {
    ar: "أكثر من ورقة في الملف فيها أعمدة هذا الملف: احذف الورقة الزائدة أو أبقِ الجدول في ورقة واحدة.",
    en: "More than one sheet in the file holds this file's columns: remove the extra sheet or keep the table on one sheet.",
    ur: "فائل کی ایک سے زیادہ شیٹس میں اس فائل کے کالم ہیں: زائد شیٹ حذف کریں یا جدول ایک ہی شیٹ پر رکھیں۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_NOT_APPROVED: {
    ar: "لا يُسحب إلى المستخلص إلا إثبات أعمال معتمد.",
    en: "Only an approved work confirmation can be pulled into a certificate.",
    ur: "صرف منظور شدہ کام کی تصدیق ہی بل میں شامل کی جا سکتی ہے۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_ALREADY_PULLED: {
    ar: "هذا الإثبات سُحب إلى مستخلص من قبل؛ لا يُسحب مرتين.",
    en: "This confirmation is already in a certificate; it cannot be pulled twice.",
    ur: "یہ تصدیق پہلے ہی ایک بل میں شامل ہے؛ اسے دو بار شامل نہیں کیا جا سکتا۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_HISTORICAL: {
    ar: "إثبات فيه أعمال تاريخية (اعتُمدت قبل المنصة) لا يُسحب إلى مستخلص.",
    en: "A confirmation with historical work (approved before the platform) cannot be pulled into a certificate.",
    ur: "تاریخی کام (پلیٹ فارم سے پہلے منظور شدہ) والی تصدیق بل میں شامل نہیں کی جا سکتی۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_UNIT_NOT_PRICED: {
    ar: "نشاط في أسطر الوحدات (فيلا × نشاط × نسبة) غير مربوط ببند جدول كميات في هذا العقد؛ اربطه ببنده وكميته للفيلا الواحدة، أو أضف الوحدات يدويًا ببندها.",
    en: "An activity in the unit lines (villa × activity × percent) is not linked to a BOQ item in this subcontract; link it to its item and the quantity per villa, or add the units by hand against their item.",
    ur: "یونٹ لائنوں (ولا × سرگرمی × فیصد) کی ایک سرگرمی اس ذیلی معاہدے میں کسی BOQ آئٹم سے منسلک نہیں؛ اسے اس کے آئٹم اور فی ولا مقدار سے منسلک کریں، یا یونٹس ہاتھ سے ان کے آئٹم پر شامل کریں۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_UNIT_OVER_BOQ: {
    ar: "أسطر الوحدات المسحوبة تتجاوز بها كمية بند جدول الكميات المعتمدة (مع ما صُدِّق قبلًا)؛ راجع كمية الفيلا الواحدة في ربط النشاط بالبند، ولم يُنشأ المستخلص.",
    en: "The unit lines pulled would take a BOQ item past its quantity (with what was certified before); check the quantity per villa in the activity's link to the item. No certificate was created.",
    ur: "کھینچی گئی یونٹ لائنیں BOQ آئٹم کو اس کی مقدار سے آگے لے جائیں گی (پہلے تصدیق شدہ سمیت)؛ سرگرمی کے آئٹم سے ربط میں فی ولا مقدار دیکھیں۔ کوئی سرٹیفکیٹ نہیں بنا۔",
  },
  PROJECT_OS_ACTIVITY_BOQ_LINKS_INVALID: {
    ar: "ربط الأنشطة ببنود جدول الكميات غير صالح: نشاط مكرر، أو كمية غير موجبة، أو نشاط أو بند ليس من هذا المشروع.",
    en: "The activity-to-BOQ links are not valid: an activity twice, a quantity that is not positive, or an activity or item not of this project.",
    ur: "سرگرمیوں کا BOQ آئٹمز سے ربط درست نہیں: ایک سرگرمی دو بار، غیر مثبت مقدار، یا ایسی سرگرمی یا آئٹم جو اس منصوبے کا نہیں۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_NOTHING_TO_PULL: {
    ar: "لا أسطر في المستخلص: أضف بندًا أو اسحب إثباتًا بكمية غير صفرية.",
    en: "The certificate has no lines: add an item or pull a confirmation with a non-zero quantity.",
    ur: "بل میں کوئی لائن نہیں: کوئی آئٹم شامل کریں یا غیر صفر مقدار والی تصدیق شامل کریں۔",
  },
  PROJECT_OS_CERTIFICATE_LINE_TWICE: {
    ar: "البند نفسه مكتوب يدويًا ومسحوب من إثبات؛ اختر أحدهما حتى لا تُطالب بالكمية مرتين.",
    en: "The same item is typed by hand and pulled from a confirmation; keep one so the quantity is not claimed twice.",
    ur: "ایک ہی آئٹم ہاتھ سے بھی لکھا گیا اور تصدیق سے بھی آیا؛ ایک رکھیں تاکہ مقدار دو بار نہ مانگی جائے۔",
  },
  PROJECT_OS_IMPORT_EDITS_INVALID: {
    ar: "التصحيحات غير صالحة: الخلية نفسها أو الصف نفسه مكرر.",
    en: "The corrections are not valid: the same cell or the same row appears twice.",
    ur: "درستیاں درست نہیں: ایک ہی خانہ یا ایک ہی قطار دو بار ہے۔",
  },
  PROJECT_OS_IMPORT_EDITS_NOT_ALLOWED: {
    ar: "تصحيح الخلايا في المعاينة متاح لملفات PMC (الفلل والأنشطة والأوزان والحالات والطلبات وخط الأساس) فقط؛ صحّح هذا الملف في Excel ثم ارفعه.",
    en: "Correcting cells in the preview is available for PMC files only (villas, activities, weights, statuses, requests, baseline); correct this file in Excel and upload it again.",
    ur: "پیش نظارہ میں خانوں کی درستی صرف PMC فائلوں (ولاز، سرگرمیاں، اوزان، حالتیں، درخواستیں، بیس لائن) کے لیے ہے؛ اس فائل کو Excel میں درست کر کے دوبارہ اپ لوڈ کریں۔",
  },
  PROJECT_OS_IMPORT_MAPPING_INVALID: {
    ar: "ربط الأعمدة غير صالح.",
    en: "The column mapping is invalid.",
    ur: "کالموں کی میپنگ درست نہیں ہے۔",
  },
  PROJECT_OS_IMPORT_MODULE_INVALID: {
    ar: "نوع الاستيراد غير معروف.",
    en: "The import type is not recognised.",
    ur: "درآمد کی قسم پہچانی نہیں گئی۔",
  },
  PROJECT_OS_IMPORT_NOT_CONFIRMABLE: {
    ar: "لا يمكن اعتماد هذا الاستيراد في حالته الحالية.",
    en: "This import cannot be confirmed in its current state.",
    ur: "یہ درآمد اپنی موجودہ حالت میں تصدیق نہیں ہو سکتی۔",
  },
  PROJECT_OS_IMPORT_NOT_FOUND: {
    ar: "عملية الاستيراد غير موجودة.",
    en: "The import was not found.",
    ur: "درآمد نہیں ملی۔",
  },
  PROJECT_OS_IMPORT_VALIDATION_FAILED: {
    ar: "الملف لم يجتز الفحص؛ راجع تقرير الأخطاء ولم يُحفظ شيء.",
    en: "The file did not pass validation; see the error report. Nothing was saved.",
    ur: "فائل توثیق میں ناکام رہی؛ خرابی کی رپورٹ دیکھیں۔ کچھ محفوظ نہیں ہوا۔",
  },
  PROJECT_OS_INVENTORY_TRANSFER_QUANTITY_INVALID: {
    ar: "كمية التحويل يجب أن تكون أكبر من صفر.",
    en: "The transfer quantity must be above zero.",
    ur: "منتقلی کی مقدار صفر سے زیادہ ہونی چاہیے۔",
  },
  PROJECT_OS_INVENTORY_TRANSFER_SAME_WAREHOUSE: {
    ar: "مستودع المصدر والوجهة متطابقان.",
    en: "The source and destination warehouses are the same.",
    ur: "ماخذ اور منزل کا گودام ایک ہی ہے۔",
  },
  PROJECT_OS_INVOICE_NUMBER_EXISTS: {
    ar: "رقم الفاتورة مستعمل في هذا المشروع.",
    en: "This invoice number is already used in this project.",
    ur: "انوائس کا یہ نمبر اس پروجیکٹ میں پہلے ہی استعمال ہو چکا ہے۔",
  },
  PROJECT_OS_LABOR_RESOURCE_REQUIRED: {
    ar: "يجب أن يكون المورد المختار من نوع عمالة.",
    en: "The selected resource must be a labour resource.",
    ur: "منتخب وسیلہ لیبر کا وسیلہ ہونا چاہیے۔",
  },
  PROJECT_OS_MASTER_PLAN_RULES_INVALID: {
    ar: "قواعد الخطة الرئيسية غير صالحة.",
    en: "The master plan rules are invalid.",
    ur: "ماسٹر پلان کے قواعد درست نہیں ہیں۔",
  },
  PROJECT_OS_MASTER_PLAN_RULE_SAVE_FAILED: {
    ar: "تعذّر حفظ قاعدة الخطة الرئيسية.",
    en: "The master plan rule could not be saved.",
    ur: "ماسٹر پلان کا قاعدہ محفوظ نہیں ہو سکا۔",
  },
  PROJECT_OS_NOTIFICATION_NOT_FOUND: {
    ar: "التنبيه غير موجود.",
    en: "The notification was not found.",
    ur: "اطلاع نہیں ملی۔",
  },
  PROJECT_OS_OPERATIONAL_ROLE_CATALOG_INVALID: {
    ar: "كتالوج الأدوار التشغيلية غير مكتمل؛ تواصل مع الدعم.",
    en: "The operational role catalogue is incomplete; contact support.",
    ur: "آپریشنل کرداروں کا کیٹلاگ نامکمل ہے؛ سپورٹ سے رابطہ کریں۔",
  },
  PROJECT_OS_PAYROLL_ALLOCATION_EXCEEDS_COST: {
    ar: "مجموع التخصيصات يتجاوز تكلفة الراتب.",
    en: "The allocations exceed the payroll cost.",
    ur: "مختص رقمیں تنخواہ کی لاگت سے زیادہ ہیں۔",
  },
  PROJECT_OS_PAYROLL_AMOUNT_INVALID: {
    ar: "مبلغ الراتب غير صالح.",
    en: "The payroll amount is invalid.",
    ur: "تنخواہ کی رقم درست نہیں ہے۔",
  },
  PROJECT_OS_PAYROLL_APPROVER_SEPARATION: {
    ar: "لا يعتمد مسير الرواتب من أنشأه.",
    en: "A payroll run cannot be approved by the person who created it.",
    ur: "تنخواہ کا رن وہ شخص منظور نہیں کر سکتا جس نے اسے بنایا ہو۔",
  },
  PROJECT_OS_PAYROLL_ENTRY_NOT_FOUND: {
    ar: "بند الراتب غير موجود.",
    en: "The payroll entry was not found.",
    ur: "تنخواہ کا اندراج نہیں ملا۔",
  },
  PROJECT_OS_PAYROLL_NOT_APPROVED: {
    ar: "مسير الرواتب غير معتمد بعد.",
    en: "The payroll run is not approved yet.",
    ur: "تنخواہ کا رن ابھی منظور نہیں ہوا۔",
  },
  PROJECT_OS_PAYROLL_PERIOD_EXISTS: {
    ar: "يوجد مسير رواتب لهذه الفترة.",
    en: "A payroll run already exists for this period.",
    ur: "اس مدت کے لیے تنخواہ کا رن پہلے ہی موجود ہے۔",
  },
  PROJECT_OS_PAYROLL_PERIOD_INVALID: {
    ar: "فترة الرواتب غير صالحة.",
    en: "The payroll period is invalid.",
    ur: "تنخواہ کی مدت درست نہیں ہے۔",
  },
  PROJECT_OS_PAYROLL_RUN_NOT_FOUND: {
    ar: "مسير الرواتب غير موجود.",
    en: "The payroll run was not found.",
    ur: "تنخواہ کا رن نہیں ملا۔",
  },
  PROJECT_OS_PAYROLL_STRUCTURE_INVALID: {
    ar: "هيكل الراتب غير صالح.",
    en: "The salary structure is invalid.",
    ur: "تنخواہ کا ڈھانچہ درست نہیں ہے۔",
  },
  PROJECT_OS_PAYROLL_TRANSITION_INVALID: {
    ar: "لا يمكن نقل المسير إلى هذه الحالة من حالته الحالية.",
    en: "The payroll run cannot move to that status from its current one.",
    ur: "تنخواہ کا رن اپنی موجودہ حیثیت سے اس حیثیت میں نہیں جا سکتا۔",
  },
  PROJECT_OS_PMC_ACTIVITY_NOT_FOUND: {
    ar: "نشاط الفحص غير موجود.",
    en: "The inspection activity was not found.",
    ur: "معائنے کی سرگرمی نہیں ملی۔",
  },
  PROJECT_OS_PMC_GROUP_NOT_FOUND: {
    ar: "مجموعة الأوزان غير موجودة في هذا المشروع.",
    en: "The weight group was not found in this project.",
    ur: "وزن کا گروپ اس منصوبے میں نہیں ملا۔",
  },
  PROJECT_OS_PMC_STAGE_LINK_INVALID: {
    ar: "لم يُحفظ الربط: مرحلة ليست في الجدول الحالي، أو ربط «بداية/نهاية» بأكثر من مرحلة واحدة.",
    en: "The links were not saved: a stage is not in the current schedule, or a start/end link names more than one stage.",
    ur: "ربط محفوظ نہیں ہوا: کوئی مرحلہ موجودہ شیڈول میں نہیں، یا آغاز/اختتام کا ربط ایک سے زیادہ مرحلوں کا نام لیتا ہے۔",
  },
  PROJECT_OS_PMC_ACTIVITY_LINK_INVALID: {
    ar: "لم يُحفظ ربط الأنشطة: نشاط ليس في جدول هذا المشروع، أو بند ليس في ملف الأوزان، أو منطقة أو بلوك أو فيلا غير موجودة، أو نطاق بلا قيم.",
    en: "The activity links were not saved: an activity is not in this project's schedule, an item is not in the weights file, a zone, block or villa does not exist, or a scope has no values.",
    ur: "سرگرمیوں کا ربط محفوظ نہیں ہوا: کوئی سرگرمی اس منصوبے کے شیڈول میں نہیں، کوئی آئٹم وزن کی فائل میں نہیں، کوئی زون، بلاک یا ولا موجود نہیں، یا کسی دائرے کی قدریں نہیں۔",
  },
  PROJECT_OS_SCHEDULE_WORKS_CHANGED: {
    ar: "تغيّرت الأعمال أو الجدول بعد المعاينة، فلم يُحدَّث أي نشاط. اعرض المعاينة من جديد ثم أكّد.",
    en: "The works or the schedule changed after the preview, so no activity was updated. Show the preview again, then confirm.",
    ur: "پیش نظارہ کے بعد کام یا شیڈول بدل گیا، اس لیے کوئی سرگرمی تازہ نہیں ہوئی۔ پیش نظارہ دوبارہ دیکھیں اور پھر تصدیق کریں۔",
  },
  PROJECT_OS_SCHEDULE_WORKS_DATE_NOT_ALLOWED: {
    ar: "لم يُحدَّث الجدول: تاريخ فعلي أُرسل لنشاط لا يطلبه (التاريخ موجود في الجدول فيبقى كما هو، أو النسبة لا تستدعيه)، أو التاريخ غير صالح.",
    en: "The schedule was not updated: an actual date was sent for an activity that does not ask for one (the schedule already holds it and it is kept, or the percent does not call for it), or the date is not valid.",
    ur: "شیڈول تازہ نہیں ہوا: ایسی سرگرمی کے لیے اصل تاریخ بھیجی گئی جسے اس کی ضرورت نہیں (تاریخ شیڈول میں پہلے سے ہے اور برقرار رہتی ہے، یا فیصد اس کا تقاضا نہیں کرتا)، یا تاریخ درست نہیں۔",
  },
  PROJECT_OS_SCHEDULE_WORKS_DATE_IN_FUTURE: {
    ar: "لم يُحدَّث الجدول: التاريخ الفعلي لا يكون بعد اليوم.",
    en: "The schedule was not updated: an actual date cannot be after today.",
    ur: "شیڈول تازہ نہیں ہوا: اصل تاریخ آج کے بعد کی نہیں ہو سکتی۔",
  },
  PROJECT_OS_SCHEDULE_WORKS_DATE_BEFORE_PROJECT: {
    ar: "لم يُحدَّث الجدول: التاريخ الفعلي أسبق من بداية المشروع المخططة بأكثر من 90 يومًا.",
    en: "The schedule was not updated: the actual date is more than 90 days before the project's planned start.",
    ur: "شیڈول تازہ نہیں ہوا: اصل تاریخ منصوبے کے طے شدہ آغاز سے 90 دن سے زیادہ پہلے ہے۔",
  },
  PROJECT_OS_SCHEDULE_WORKS_FINISH_BEFORE_START: {
    ar: "لم يُحدَّث الجدول: النهاية الفعلية قبل البداية الفعلية، أو نهاية بلا بداية فعلية.",
    en: "The schedule was not updated: the actual finish is before the actual start, or a finish was given with no actual start.",
    ur: "شیڈول تازہ نہیں ہوا: اصل اختتام اصل آغاز سے پہلے ہے، یا اصل آغاز کے بغیر اختتام دیا گیا۔",
  },
  PROJECT_OS_SCHEDULE_WORKS_UPDATE_NOT_FOUND: {
    ar: "لم يُعثر على هذا التحديث من الأعمال في هذا المشروع.",
    en: "This update from the works was not found in this project.",
    ur: "کام سے یہ تازہ کاری اس منصوبے میں نہیں ملی۔",
  },
  PROJECT_OS_SCHEDULE_WORKS_ALREADY_REVERTED: {
    ar: "استُعيدت القيم السابقة لهذا التحديث من قبل؛ لا يُستعاد مرتين.",
    en: "This update's previous values were restored already; an update is restored only once.",
    ur: "اس تازہ کاری کی پچھلی قدریں پہلے ہی بحال ہو چکی ہیں؛ ایک تازہ کاری صرف ایک بار بحال ہوتی ہے۔",
  },
  PROJECT_OS_SCHEDULE_WORKS_REVERT_NOTHING: {
    ar: "لا نشاط يمكن استعادته: كل أنشطة هذا التحديث تغيّرت بعده أو لم تعد في الجدول.",
    en: "No activity can be restored: every activity of this update changed after it or is no longer in the schedule.",
    ur: "کوئی سرگرمی بحال نہیں ہو سکتی: اس تازہ کاری کی ہر سرگرمی بعد میں بدل گئی یا اب شیڈول میں نہیں۔",
  },
  PROJECT_OS_SCHEDULE_WORKS_REVERT_CHANGED: {
    ar: "تغيّر الجدول بعد معاينة الاستعادة، فلم يُستعد شيء. اعرض المعاينة من جديد ثم أكّد.",
    en: "The schedule changed after the restore preview, so nothing was restored. Show the preview again, then confirm.",
    ur: "بحالی کے پیش نظارہ کے بعد شیڈول بدل گیا، اس لیے کچھ بحال نہیں ہوا۔ پیش نظارہ دوبارہ دیکھیں اور پھر تصدیق کریں۔",
  },
  PROJECT_OS_PMC_ACTIVITY_NOT_IN_UNIT_MODEL: {
    ar: "النشاط ليس من نموذج هذه الوحدة.",
    en: "The activity is not part of this unit's model.",
    ur: "یہ سرگرمی اس یونٹ کے ماڈل کا حصہ نہیں ہے۔",
  },
  PROJECT_OS_EVM_EV_EXCEEDS_BAC: {
    ar: "القيمة المكتسبة (EV) لا تتجاوز الميزانية عند الإنجاز (BAC): صحّح الرقمين.",
    en: "Earned value (EV) cannot exceed the budget at completion (BAC): correct the two figures.",
    ur: "حاصل شدہ قدر (EV) تکمیل پر بجٹ (BAC) سے زیادہ نہیں ہو سکتی؛ دونوں اعداد درست کریں۔",
  },
  PROJECT_OS_EVM_CPI_NOT_POSITIVE: {
    ar: "هذه الطريقة تقسم على مؤشر أداء التكلفة (CPI)، وهو صفر هنا: أدخل التكلفة الفعلية (AC) والقيمة المكتسبة (EV) أكبر من صفر، أو اختر طريقة أخرى.",
    en: "This method divides by the cost performance index (CPI), which is zero here: enter actual cost (AC) and earned value (EV) above zero, or pick another method.",
    ur: "یہ طریقہ لاگت کارکردگی اشاریہ (CPI) پر تقسیم کرتا ہے جو یہاں صفر ہے؛ حقیقی لاگت (AC) اور حاصل شدہ قدر (EV) صفر سے زیادہ دیں یا دوسرا طریقہ چنیں۔",
  },
  PROJECT_OS_EVM_CPI_SPI_NOT_POSITIVE: {
    ar: "هذه الطريقة تقسم على CPI وSPI معًا، وأحدهما صفر هنا: أدخل التكلفة الفعلية والقيمة المخططة والمكتسبة أكبر من صفر، أو اختر طريقة أخرى.",
    en: "This method divides by both CPI and SPI, and one of them is zero here: enter actual cost, planned value and earned value above zero, or pick another method.",
    ur: "یہ طریقہ CPI اور SPI دونوں پر تقسیم کرتا ہے اور ان میں سے ایک صفر ہے؛ حقیقی لاگت، منصوبہ بند قدر اور حاصل شدہ قدر صفر سے زیادہ دیں یا دوسرا طریقہ چنیں۔",
  },
  PROJECT_OS_EVM_INVALID: {
    ar: "أرقام الحساب غير صالحة: راجعها وأعد المحاولة.",
    en: "The figures cannot be calculated: check them and try again.",
    ur: "ان اعداد سے حساب نہیں ہو سکتا؛ انہیں جانچ کر دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_PMC_IMPORT_FILE_CHANGED: {
    ar: "تغيّر الملف منذ المعاينة؛ أعد رفعه ومعاينته.",
    en: "The file changed since the preview; upload and preview it again.",
    ur: "پیش نظارہ کے بعد فائل بدل گئی ہے؛ اسے دوبارہ اپ لوڈ کرکے پیش نظارہ دیکھیں۔",
  },
  PROJECT_OS_PMC_IMPORT_HISTORICAL_STATUS_ONLY: {
    ar: "خيار «استيراد تاريخي» لملف حالات الأنشطة وحده؛ ألغِ اختياره أو اختر نوع الحالات.",
    en: "«Historical import» is for the activity-status file only; untick it or choose the status kind.",
    ur: "«تاریخی امپورٹ» صرف سرگرمیوں کی حالت والی فائل کے لیے ہے؛ اسے ہٹائیں یا حالت کی قسم منتخب کریں۔",
  },
  PROJECT_OS_PMC_INSPECTION_ALREADY_ANSWERED: {
    ar: "طلب الفحص أُجيب عنه سابقًا.",
    en: "The inspection request has already been answered.",
    ur: "معائنے کی درخواست کا جواب پہلے ہی دیا جا چکا ہے۔",
  },
  PROJECT_OS_PMC_INSPECTION_CODE_DUPLICATE: {
    ar: "رمز طلب الفحص مستعمل.",
    en: "The inspection request code is already used.",
    ur: "معائنے کی درخواست کا یہ کوڈ پہلے ہی استعمال ہو چکا ہے۔",
  },
  PROJECT_OS_PMC_INSPECTION_ACTIVE_DUPLICATE: {
    ar: "يوجد طلب فحص نشط لنفس الفيلا والنشاط؛ انتظر الرد عليه أو أعده قبل تقديم طلب جديد.",
    en: "An active inspection request already covers this villa and activity; wait for its reply or return it before filing a new one.",
    ur: "اسی ولا اور سرگرمی کے لیے معائنے کی ایک فعال درخواست موجود ہے؛ نئی درخواست سے پہلے اس کے جواب کا انتظار کریں۔",
  },
  PROJECT_OS_PMC_INSPECTION_NOT_AT_RESULT_STEP: {
    ar: "طلب الفحص ليس في خطوة النتيجة.",
    en: "The inspection request is not at the result step.",
    ur: "معائنے کی درخواست نتیجے کے مرحلے پر نہیں ہے۔",
  },
  PROJECT_OS_PMC_INSPECTION_NOT_FOUND: {
    ar: "طلب الفحص غير موجود.",
    en: "The inspection request was not found.",
    ur: "معائنے کی درخواست نہیں ملی۔",
  },
  PROJECT_OS_PMC_INSPECTION_STEP_NOT_ACTIVE: {
    ar: "خطوة طلب الفحص غير فعّالة.",
    en: "The inspection request step is not active.",
    ur: "معائنے کی درخواست کا مرحلہ فعال نہیں ہے۔",
  },
  PROJECT_OS_PMC_INSPECTION_UNITS_REQUIRED: {
    ar: "اختر وحدة واحدة على الأقل لطلب الفحص.",
    en: "Select at least one unit for the inspection request.",
    ur: "معائنے کی درخواست کے لیے کم از کم ایک یونٹ منتخب کریں۔",
  },
  PROJECT_OS_PMC_PLAN_DIMENSIONS_INVALID: {
    ar: "أبعاد صورة المخطط غير صالحة.",
    en: "The site plan image dimensions are invalid.",
    ur: "سائٹ پلان کی تصویر کے طول و عرض درست نہیں ہیں۔",
  },
  PROJECT_OS_PMC_PLAN_FILE_INVALID: {
    ar: "ملف المخطط غير صالح.",
    en: "The site plan file is invalid.",
    ur: "سائٹ پلان کی فائل درست نہیں ہے۔",
  },
  PROJECT_OS_PMC_PLAN_FORMAT_UNSUPPORTED: {
    ar: "صيغة المخطط غير مدعومة.",
    en: "The site plan format is not supported.",
    ur: "سائٹ پلان کا فارمیٹ معاون نہیں ہے۔",
  },
  PROJECT_OS_PMC_SCREEN_UNKNOWN: {
    ar: "شاشة PMC غير معروفة.",
    en: "Unknown PMC screen.",
    ur: "پی ایم سی کی نامعلوم اسکرین۔",
  },
  PROJECT_OS_PMC_STATUS_CODE_DUPLICATE: {
    ar: "رمز الحالة مستعمل.",
    en: "The status code is already used.",
    ur: "حیثیت کا یہ کوڈ پہلے ہی استعمال ہو چکا ہے۔",
  },
  PROJECT_OS_PMC_STATUS_FACTORS_INVALID: {
    ar: "معاملات الحالات غير صالحة: يجب ألا تتناقص بتقدّم الحالة وأن تكون بين 0 و1.",
    en: "The status factors are invalid: they must not decrease as the status advances and must be between 0 and 1.",
    ur: "حیثیت کے عوامل درست نہیں: حیثیت آگے بڑھنے کے ساتھ کم نہیں ہو سکتے اور 0 اور 1 کے درمیان ہونے چاہئیں۔",
  },
  PROJECT_OS_PMC_BLOCK_NOT_FOUND: {
    ar: "البلوك غير موجود في هذا المشروع.",
    en: "The block was not found in this project.",
    ur: "یہ بلاک اس پروجیکٹ میں نہیں ملا۔",
  },
  PROJECT_OS_PMC_MODEL_NOT_FOUND: {
    ar: "النموذج غير موجود: لا أنشطة معرّفة له في هذا المشروع.",
    en: "The model was not found: no activities are defined for it in this project.",
    ur: "ماڈل نہیں ملا: اس پروجیکٹ میں اس کی کوئی سرگرمی متعین نہیں۔",
  },
  PROJECT_OS_PMC_UNIT_RANGE_INVALID: {
    ar: "نطاق الوحدات غير صالح: يجب أن يبدأ من 1 فأكثر، وألا تكون نهايته قبل بدايته، وألا يتجاوز 500 وحدة في المرة.",
    en: "The unit range is invalid: it must start at 1 or more, not end before it starts, and cover at most 500 units at a time.",
    ur: "یونٹس کی حد درست نہیں: یہ 1 یا اس سے زیادہ سے شروع ہو، شروع سے پہلے ختم نہ ہو، اور ایک بار میں زیادہ سے زیادہ 500 یونٹس ہوں۔",
  },
  PROJECT_OS_PMC_ACTIVITY_CHANGED: {
    ar: "تغيّرت أنشطة هذا الرمز أثناء الحفظ؛ لم يُحفظ شيء. أعد المحاولة.",
    en: "The activities of this code changed while saving; nothing was saved. Try again.",
    ur: "محفوظ کرتے وقت اس کوڈ کی سرگرمیاں بدل گئیں؛ کچھ محفوظ نہیں ہوا۔ دوبارہ کوشش کریں۔",
  },
  // owner's order 2026-12-20: the monthly weights report (server/pmcWeightsReport.ts)
  PROJECT_OS_WEIGHTS_REPORT_DATE_INVALID: {
    ar: "تاريخ التقرير غير صحيح. اختر يومًا بالصيغة سنة-شهر-يوم.",
    en: "The report date is not valid. Choose a day as year-month-day.",
    ur: "رپورٹ کی تاریخ درست نہیں۔ سال-مہینہ-دن کی شکل میں دن منتخب کریں۔",
  },
  PROJECT_OS_WEIGHTS_REPORT_MONTH_INVALID: {
    ar: "الشهر غير صحيح. اختر شهرًا بالصيغة سنة-شهر.",
    en: "The month is not valid. Choose a month as year-month.",
    ur: "مہینہ درست نہیں۔ سال-مہینہ کی شکل میں مہینہ منتخب کریں۔",
  },
  PROJECT_OS_WEIGHTS_REPORT_MONTH_NOT_ENDED: {
    ar: "لم ينتهِ هذا الشهر بعد بتوقيت الرياض؛ يُحفظ تقريره بعد آخر يوم فيه. صدّر تقرير اليوم بزر «تصدير Excel».",
    en: "This month has not ended yet in Riyadh; its report is kept after its last day. Export today's report with «Export Excel».",
    ur: "یہ مہینہ ریاض کے وقت کے مطابق ابھی ختم نہیں ہوا؛ اس کی رپورٹ آخری دن کے بعد محفوظ ہوتی ہے۔ آج کی رپورٹ «Excel برآمد» سے برآمد کریں۔",
  },
  PROJECT_OS_NAHEDH_DATE_REQUIRED: {
    ar: "لم نجد تاريخ ملف ناهض (لا في اسم الورقة ولا في رأسها). اختر تاريخ التقرير ثم أعد المعاينة.",
    en: "The Nahedh file's date was not found (neither in the sheet's name nor in its header). Choose the report date and preview again.",
    ur: "ناہض فائل کی تاریخ نہیں ملی (نہ شیٹ کے نام میں نہ اس کے سرخی میں)۔ رپورٹ کی تاریخ منتخب کریں اور دوبارہ پیش نظارہ کریں۔",
  },
  PROJECT_OS_NAHEDH_DATE_IN_FUTURE: {
    ar: "تاريخ التقرير بعد اليوم بتوقيت الرياض. اختر تاريخ الملف أو تاريخًا قبله.",
    en: "The report date is after today in Riyadh. Choose the file's date or an earlier one.",
    ur: "رپورٹ کی تاریخ ریاض کے وقت کے مطابق آج کے بعد ہے۔ فائل کی تاریخ یا اس سے پہلے کی تاریخ منتخب کریں۔",
  },
  PROJECT_OS_NAHEDH_BILLING_SOURCE: {
    ar: "تعذّر فتح ملف ناهض الأصلي لهذا التقرير المحفوظ. أعد استيراد ملف ناهض لهذا الشهر واختر «استبدال تقرير الشهر».",
    en: "The original Nahedh file of this stored report could not be opened. Import the month's Nahedh file again and choose «Replace the month's report».",
    ur: "اس محفوظ رپورٹ کی اصل ناہض فائل نہیں کھل سکی۔ اس مہینے کی ناہض فائل دوبارہ درآمد کریں اور «مہینے کی رپورٹ تبدیل کریں» منتخب کریں۔",
  },
  PROJECT_OS_NAHEDH_BILLING_CONTRACT: {
    ar: "لا قيمة عقد لهذا المشروع. اكتب قيمة العقد ثم أعد المحاولة.",
    en: "This project has no contract value. Type the contract value, then try again.",
    ur: "اس منصوبے کی معاہدے کی قیمت موجود نہیں۔ معاہدے کی قیمت لکھیں، پھر دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_NAHEDH_RATIO_DIFFERS: {
    ar: "نسبة إنجاز فيلا أو أكثر في التقرير لا تساوي نسبتها في ملف ناهض، فلا يُحفظ التقرير. راجع قائمة الفروق في المعاينة.",
    en: "The progress of one or more villas in the report does not equal its ratio in the Nahedh file, so the report is not stored. Check the list of differences in the preview.",
    ur: "رپورٹ میں ایک یا زیادہ ولاز کی پیش رفت ناہض فائل میں ان کی شرح کے برابر نہیں، اس لیے رپورٹ محفوظ نہیں ہوئی۔ پیش نظارہ میں فرق کی فہرست دیکھیں۔",
  },
  PROJECT_OS_NAHEDH_TABLE_NOT_RECOGNISED: {
    ar: "لم نتعرّف على جدول الأوزان في هذا الملف. ارفع ملف تقرير الأوزان الشهري (Excel) الذي فيه صف أوزان البنود وصف أرقام WIR.",
    en: "No weights table was recognised in this file. Upload the monthly weights report (Excel) with the row of item weights and the row of WIR numbers.",
    ur: "اس فائل میں اوزان کی جدول نہیں پہچانی گئی۔ ماہانہ اوزان کی رپورٹ (Excel) اپ لوڈ کریں جس میں اشیاء کے اوزان اور WIR نمبروں کی قطاریں ہوں۔",
  },
  PROJECT_OS_NAHEDH_TABLE_WIR: {
    ar: "جدول الأوزان فيه بنود بلا رقم WIR أو رقم WIR مكرر. أكمل صف أرقام WIR ثم ارفعه.",
    en: "The weights table has items without a WIR number, or a repeated one. Complete the row of WIR numbers, then upload it.",
    ur: "اوزان کی جدول میں کچھ اشیاء کا WIR نمبر نہیں یا دہرایا گیا ہے۔ WIR نمبروں کی قطار مکمل کر کے اپ لوڈ کریں۔",
  },
  PROJECT_OS_NAHEDH_TABLE_NOT_100: {
    ar: "مجموع أوزان البنود في جدول الأوزان لا يساوي 100%. صحّح الأوزان ثم ارفعه.",
    en: "The item weights of the weights table do not add up to 100%. Correct the weights, then upload it.",
    ur: "اوزان کی جدول میں اشیاء کے اوزان کا مجموعہ 100% نہیں۔ اوزان درست کر کے اپ لوڈ کریں۔",
  },
  PROJECT_OS_NAHEDH_MONTH_STORED: {
    ar: "حُفظ لهذا الشهر تقرير من ملف ناهض آخر. التقرير الشهري واحد لكل مصدر؛ اختر «استبدال تقرير الشهر» ليحل هذا الملف محله.",
    en: "A report from another Nahedh file is already stored for this month. There is one monthly report per source; choose «Replace the month's report» to use this file instead.",
    ur: "اس مہینے کے لیے ایک اور ناہض فائل سے رپورٹ پہلے سے محفوظ ہے۔ ہر ماخذ کی ایک ماہانہ رپورٹ ہوتی ہے؛ محفوظ رپورٹ «محفوظ رپورٹیں» سے ڈاؤن لوڈ کریں۔",
  },
  PROJECT_OS_WEIGHTS_REPORT_NOT_FOUND: {
    ar: "تقرير هذا الشهر غير موجود في هذا المشروع.",
    en: "This month's report is not in this project.",
    ur: "اس مہینے کی رپورٹ اس پروجیکٹ میں موجود نہیں۔",
  },
  PROJECT_OS_PMC_UNITS_EXIST: {
    ar: "بعض أرقام هذا النطاق موجودة في المشروع؛ لم تُنشأ أي وحدة. اختر نطاقًا لا يتداخل معها.",
    en: "Some numbers in this range already exist in the project; no unit was created. Choose a range that does not overlap them.",
    ur: "اس حد کے کچھ نمبر پروجیکٹ میں پہلے سے موجود ہیں؛ کوئی یونٹ نہیں بنا۔ ایسی حد منتخب کریں جو ان سے نہ ٹکرائے۔",
  },
  PROJECT_OS_PMC_WEIGHTS_INCOMPLETE: {
    ar: "يجب إرسال وزن كل نشاط من أنشطة النموذج، ولا شيء من غيره.",
    en: "Send a weight for every activity of the model, and nothing else.",
    ur: "ماڈل کی ہر سرگرمی کا وزن بھیجیں، اور اس کے سوا کچھ نہیں۔",
  },
  PROJECT_OS_PMC_WEIGHTS_NOT_100: {
    ar: "مجموع أوزان أنشطة النموذج يجب أن يكون 100% تمامًا؛ لم يُحفظ شيء.",
    en: "The model's activity weights must total exactly 100%; nothing was saved.",
    ur: "ماڈل کی سرگرمیوں کے وزن کا مجموعہ ٹھیک 100% ہونا چاہیے؛ کچھ محفوظ نہیں ہوا۔",
  },
  PROJECT_OS_PMC_UNIT_NOT_FOUND: {
    ar: "الوحدة غير موجودة.",
    en: "The unit was not found.",
    ur: "یونٹ نہیں ملا۔",
  },
  PROJECT_OS_PMC_VERIFICATION_STATUS_INACTIVE: {
    ar: "حالة التحقق غير فعّالة.",
    en: "The verification status is not active.",
    ur: "تصدیق کی حیثیت فعال نہیں ہے۔",
  },
  PROJECT_OS_PMC_VERIFICATION_STATUS_NOT_FOUND: {
    ar: "حالة التحقق غير موجودة.",
    en: "The verification status was not found.",
    ur: "تصدیق کی حیثیت نہیں ملی۔",
  },
  PROJECT_OS_REORDER_LEVEL_INVALID: {
    ar: "حد إعادة الطلب يجب أن يكون أكبر من صفر.",
    en: "The reorder level must be above zero.",
    ur: "دوبارہ آرڈر کی سطح صفر سے زیادہ ہونی چاہیے۔",
  },
  PROJECT_OS_SALARY_STRUCTURE_NOT_FOUND: {
    ar: "هيكل الراتب غير موجود.",
    en: "The salary structure was not found.",
    ur: "تنخواہ کا ڈھانچہ نہیں ملا۔",
  },
  PROJECT_OS_SCHEDULE_FORMAT_INVALID: {
    ar: "صيغة ملف الجدول غير مدعومة.",
    en: "The schedule file format is not supported.",
    ur: "شیڈول فائل کا فارمیٹ معاون نہیں ہے۔",
  },
  PROJECT_OS_SUBCONTRACT_CODE_EXISTS: {
    ar: "رمز عقد المقاول من الباطن مستعمل.",
    en: "The subcontract code is already used.",
    ur: "ذیلی ٹھیکے کا یہ کوڈ پہلے ہی استعمال ہو چکا ہے۔",
  },
  PROJECT_OS_SUBCONTRACT_NOT_FOUND: {
    ar: "عقد المقاول من الباطن غير موجود.",
    en: "The subcontract was not found.",
    ur: "ذیلی ٹھیکہ نہیں ملا۔",
  },
  PROJECT_OS_TIME_ENTRY_NOT_FOUND: {
    ar: "إدخال الوقت غير موجود.",
    en: "The time entry was not found.",
    ur: "کام کے گھنٹوں کا اندراج نہیں ملا۔",
  },
  PROJECT_OS_WBS_NOT_FOUND: {
    ar: "بند العمل غير موجود في هذا المشروع.",
    en: "The work item was not found in this project.",
    ur: "یہ کام کا آئٹم اس پروجیکٹ میں نہیں ملا۔",
  },
  PROJECT_OS_GRN_WAREHOUSE_REQUIRED: {
    ar: "اختر المستودع الذي يدخله هذا الاستلام، أو سجّله «توريدًا مباشرًا للموقع» إن لم يمرّ بمستودع.",
    en: "Choose the warehouse this receipt goes into, or record it as a direct delivery to site if it never passes through a warehouse.",
    ur: "وہ گودام منتخب کریں جس میں یہ وصولی جائے گی، یا اگر یہ کبھی گودام سے نہیں گزرتی تو اسے براہِ راست سائٹ پر سپلائی کے طور پر درج کریں۔",
  },
  PROJECT_OS_GRN_WAREHOUSE_NOT_ALLOWED: {
    ar: "التوريد المباشر للموقع لا يدخل مستودعًا؛ أزل المستودع أو غيّر نوع الاستلام إلى «يدخل المستودع».",
    en: "A direct delivery to site does not enter a warehouse; remove the warehouse or change the receipt to \"into the warehouse\".",
    ur: "براہِ راست سائٹ پر سپلائی گودام میں داخل نہیں ہوتی؛ گودام ہٹائیں، یا وصولی کو “گودام میں” میں تبدیل کریں۔",
  },
  PROJECT_OS_INVENTORY_UNIT_COST_INVALID: {
    ar: "تكلفة الوحدة يجب أن تكون موجبة، ولا تُدخَل مع حركة تُخرج مخزونًا (الإخراج يُقيَّم بالمتوسط المرجّح).",
    en: "The unit cost must be positive, and is not entered with a movement that takes stock out (outgoing stock is valued at the weighted average).",
    ur: "اکائی کی لاگت مثبت ہونی چاہیے، اور اسے ایسی نقل و حرکت کے ساتھ درج نہیں کیا جاتا جو اسٹاک نکالتی ہو (باہر جانے والا اسٹاک اوسط قیمت پر لگایا جاتا ہے)۔",
  },
  PROJECT_OS_MATERIAL_ISSUE_COST_REQUIRED: {
    ar: "هذا المخزون بلا سعر مسجَّل، فلا يوجد متوسط يُصرف به. أدخل تكلفة الوحدة لهذا الصرف.",
    en: "This stock has no recorded price, so there is no average to issue it at. Enter the unit cost for this issue.",
    ur: "اس اسٹاک کی کوئی قیمت درج نہیں، اس لیے اس کا اوسط نہیں ہے جس پر اسے جاری کیا جائے۔ اس اجرا کے لیے اکائی کی لاگت درج کریں۔",
  },
  PROJECT_OS_PAYROLL_AUTO_ALREADY_ALLOCATED: {
    ar: "تكلفة هذا الراتب موزَّعة على المشاريع بالفعل. لتعديل حصة استعمل «تعديل الحصة» مع ذكر السبب.",
    en: "This pay has already been allocated to projects. To change a share use \"adjust share\" and give the reason.",
    ur: "یہ تنخواہ پہلے ہی پروجیکٹوں میں مختص ہو چکی ہے۔ حصہ تبدیل کرنے کے لیے “حصہ ایڈجسٹ کریں” استعمال کریں اور وجہ لکھیں۔",
  },
  PROJECT_OS_PAYROLL_AUTO_NO_HOURS: {
    ar: "لا ساعات معتمدة لهذا الموظف في فترة المسير، فلا أساس للتوزيع بالساعات. اعتمد الساعات أولًا أو وزّع يدويًا.",
    en: "This employee has no approved hours in the payroll period, so there is nothing to share the cost by. Approve the hours first or allocate by hand.",
    ur: "اس ملازم کے تنخواہ کی مدت میں منظور شدہ گھنٹے نہیں ہیں، اس لیے لاگت بانٹنے کی بنیاد نہیں ہے۔ پہلے گھنٹے منظور کریں یا خود مختص کریں۔",
  },
  PROJECT_OS_PAYROLL_ADJUSTMENT_REASON_REQUIRED: {
    ar: "اكتب سبب تعديل الحصة (5 أحرف على الأقل). يُحفظ مع القيمة قبل التعديل وبعده.",
    en: "Give the reason for adjusting the share (at least 5 characters). It is kept with the value before and after.",
    ur: "حصے کی ایڈجسٹمنٹ کی وجہ لکھیں (کم از کم 5 حروف)۔ یہ پہلے اور بعد کی قدر کے ساتھ محفوظ ہوتی ہے۔",
  },
  PROJECT_OS_PAYROLL_ADJUSTMENT_NO_CHANGE: {
    ar: "القيمة الجديدة تساوي القيمة الحالية؛ لا شيء يُعدَّل.",
    en: "The new amount equals the current one; there is nothing to adjust.",
    ur: "نئی رقم موجودہ رقم کے برابر ہے؛ ایڈجسٹ کرنے کے لیے کچھ نہیں ہے۔",
  },
  PROJECT_OS_PAYROLL_ALLOCATION_NOT_FOUND: {
    ar: "حصة الراتب المطلوبة غير موجودة في هذه الشركة.",
    en: "The pay allocation was not found in this company.",
    ur: "تنخواہ کا یہ مختص اس کمپنی میں نہیں ملا۔",
  },
  PROJECT_OS_CONTRACT_SUPPLIER_REQUIRED: {
    ar: "العقد مع مورد: اختر المورد من سجل الموردين.",
    en: "A contract with a supplier needs the supplier chosen from the supplier register.",
    ur: "سپلائر کے ساتھ معاہدے کے لیے سپلائر کا انتخاب سپلائر رجسٹر سے کرنا ہوگا۔",
  },
  PROJECT_OS_CONTRACT_COUNTERPARTY_KIND_MISMATCH: {
    ar: "اخترتَ موردًا من السجل لكن نوع الطرف المقابل ليس «مورد».",
    en: "A supplier was chosen from the register but the counterparty type is not \"supplier\".",
    ur: "رجسٹر سے سپلائر منتخب کیا گیا ہے مگر فریق کی قسم “سپلائر” نہیں ہے۔",
  },
  PROJECT_OS_STRATEGY_ASSUMPTION_APPROVED_LOCKED: {
    ar: "الافتراض معتمد ولا يُعدَّل مباشرة؛ قدّم طلب تغيير يعتمده شخص آخر.",
    en: "This assumption is approved and cannot be edited directly; submit a change request for someone else to approve.",
    ur: "یہ مفروضہ منظور شدہ ہے اور براہ راست تبدیل نہیں ہوتا؛ تبدیلی کی درخواست دیں جسے کوئی اور منظور کرے۔",
  },
  PROJECT_OS_STRATEGY_ASSUMPTION_CODE_EXISTS: {
    ar: "في الشركة افتراض بهذا الرمز.",
    en: "The company already has an assumption with this code.",
    ur: "کمپنی میں اس کوڈ کا مفروضہ پہلے سے موجود ہے۔",
  },
  PROJECT_OS_STRATEGY_ASSUMPTION_NOT_APPROVED: {
    ar: "طلب التغيير لافتراض معتمد فقط؛ المسودة تُعدَّل مباشرة.",
    en: "A change request is only for an approved assumption; a draft is edited directly.",
    ur: "تبدیلی کی درخواست صرف منظور شدہ مفروضے کے لیے ہے؛ مسودہ براہ راست تبدیل ہوتا ہے۔",
  },
  PROJECT_OS_STRATEGY_ASSUMPTION_NOT_DRAFT: {
    ar: "هذا الإجراء للمسودة فقط.",
    en: "This action is for a draft only.",
    ur: "یہ عمل صرف مسودے کے لیے ہے۔",
  },
  PROJECT_OS_STRATEGY_ASSUMPTION_NOT_FOUND: {
    ar: "الافتراض غير موجود في هذه الشركة.",
    en: "The assumption was not found in this company.",
    ur: "یہ مفروضہ اس کمپنی میں نہیں ملا۔",
  },
  PROJECT_OS_STRATEGY_ASSUMPTION_NOT_PENDING: {
    ar: "الافتراض ليس بانتظار الاعتماد.",
    en: "The assumption is not awaiting approval.",
    ur: "یہ مفروضہ منظوری کا منتظر نہیں ہے۔",
  },
  PROJECT_OS_STRATEGY_ASSUMPTION_RETIRED: {
    ar: "الافتراض متوقف بالفعل.",
    en: "The assumption is already retired.",
    ur: "یہ مفروضہ پہلے ہی موقوف ہے۔",
  },
  PROJECT_OS_STRATEGY_CHANGE_ALREADY_PENDING: {
    ar: "لهذا الافتراض طلب تغيير بانتظار القرار؛ يُبَتّ فيه أولًا.",
    en: "This assumption already has a change request awaiting a decision; decide it first.",
    ur: "اس مفروضے کی ایک تبدیلی کی درخواست فیصلے کی منتظر ہے؛ پہلے اس کا فیصلہ کریں۔",
  },
  PROJECT_OS_STRATEGY_CHANGE_REASON_REQUIRED: {
    ar: "اكتب سبب التغيير.",
    en: "Write the reason for the change.",
    ur: "تبدیلی کی وجہ لکھیں۔",
  },
  PROJECT_OS_STRATEGY_COLLECTED_AT_FUTURE: {
    ar: "تاريخ جمع المعلومة لم يأتِ بعد. اختر اليوم أو تاريخًا مضى.",
    en: "The date the information was gathered is in the future. Choose today or an earlier date.",
    ur: "معلومات جمع کرنے کی تاریخ ابھی نہیں آئی۔ آج یا گزری ہوئی تاریخ منتخب کریں۔",
  },
  PROJECT_OS_STRATEGY_COMPETITOR_EXISTS: {
    ar: "في الشركة منافس بهذا الاسم.",
    en: "The company already has a competitor with this name.",
    ur: "کمپنی میں اس نام کا حریف پہلے سے موجود ہے۔",
  },
  PROJECT_OS_STRATEGY_COMPETITOR_NOT_FOUND: {
    ar: "المنافس غير موجود في هذه الشركة.",
    en: "The competitor was not found in this company.",
    ur: "یہ حریف اس کمپنی میں نہیں ملا۔",
  },
  PROJECT_OS_STRATEGY_SOURCE_REQUIRED: {
    ar: "اذكر مصدر المعلومة: رابطًا أو ملاحظة.",
    en: "Name the source of the information: a link or a note.",
    ur: "معلومات کا ماخذ بتائیں: لنک یا نوٹ۔",
  },
  PROJECT_OS_STRATEGY_SWOT_EVIDENCE_REQUIRED: {
    ar: "نقطة SWOT تحتاج نصها والدليل عليها.",
    en: "A SWOT point needs its statement and the evidence behind it.",
    ur: "SWOT نکتے کے لیے اس کا متن اور اس کا ثبوت ضروری ہے۔",
  },
  PROJECT_OS_STRATEGY_SWOT_NOT_FOUND: {
    ar: "نقطة SWOT غير موجودة في هذه الشركة.",
    en: "The SWOT point was not found in this company.",
    ur: "یہ SWOT نکتہ اس کمپنی میں نہیں ملا۔",
  },
  PROJECT_OS_STRATEGY_DECIDED_AT_FUTURE: {
    ar: "تاريخ النتيجة لم يأتِ بعد. اختر اليوم أو تاريخًا مضى.",
    en: "The outcome date is in the future. Choose today or an earlier date.",
    ur: "نتیجے کی تاریخ ابھی نہیں آئی۔ آج یا گزری ہوئی تاریخ منتخب کریں۔",
  },
  PROJECT_OS_STRATEGY_OPPORTUNITY_CODE_EXISTS: {
    ar: "في الشركة فرصة بهذا الرمز.",
    en: "The company already has an opportunity with this code.",
    ur: "کمپنی میں اس کوڈ کا موقع پہلے سے موجود ہے۔",
  },
  PROJECT_OS_STRATEGY_OPPORTUNITY_DECIDED: {
    ar: "حُسمت نتيجة هذه الفرصة، فأرقامها لا تُعدَّل لأن منها تُحسب نسبة الفوز الفعلية.",
    en: "This opportunity's outcome is decided; its figures are not edited because the actual win rate is computed from them.",
    ur: "اس موقع کا نتیجہ طے ہو چکا ہے؛ اس کے اعداد تبدیل نہیں ہوتے کیونکہ اصل جیت کی شرح انہی سے نکلتی ہے۔",
  },
  PROJECT_OS_STRATEGY_OPPORTUNITY_NOT_FOUND: {
    ar: "الفرصة غير موجودة في هذه الشركة.",
    en: "The opportunity was not found in this company.",
    ur: "یہ موقع اس کمپنی میں نہیں ملا۔",
  },
  PROJECT_OS_STRATEGY_GOAL_NOT_FOUND: {
    ar: "الهدف غير موجود في هذه الشركة.",
    en: "The goal was not found in this company.",
    ur: "یہ ہدف اس کمپنی میں نہیں ملا۔",
  },
  PROJECT_OS_STRATEGY_GOAL_CODE_EXISTS: {
    ar: "رمز الهدف مستعمل في هذه الشركة.",
    en: "This goal code is already used in this company.",
    ur: "یہ ہدف کوڈ اس کمپنی میں پہلے سے استعمال ہے۔",
  },
  PROJECT_OS_STRATEGY_GOAL_RETIRED: {
    ar: "الهدف متوقف؛ لا يُعدَّل.",
    en: "The goal is retired; it is not edited.",
    ur: "ہدف موقوف ہے؛ اس میں ترمیم نہیں ہوتی۔",
  },
  PROJECT_OS_STRATEGY_INITIATIVE_NOT_FOUND: {
    ar: "المبادرة غير موجودة في هذه الشركة.",
    en: "The initiative was not found in this company.",
    ur: "یہ اقدام اس کمپنی میں نہیں ملا۔",
  },
  PROJECT_OS_STRATEGY_INITIATIVE_CODE_EXISTS: {
    ar: "رمز المبادرة مستعمل في هذه الشركة.",
    en: "This initiative code is already used in this company.",
    ur: "یہ اقدام کوڈ اس کمپنی میں پہلے سے استعمال ہے۔",
  },
  PROJECT_OS_STRATEGY_OWNER_NOT_MEMBER: {
    ar: "مسؤول المبادرة ليس عضوًا نشطًا في هذه الشركة.",
    en: "The initiative's owner is not an active member of this company.",
    ur: "اقدام کا ذمہ دار اس کمپنی کا فعال رکن نہیں ہے۔",
  },
  PROJECT_OS_STRATEGY_VARIANCE_NOT_FOUND: {
    ar: "الانحراف غير موجود في هذه الشركة.",
    en: "The variance was not found in this company.",
    ur: "یہ فرق اس کمپنی میں نہیں ملا۔",
  },
  PROJECT_OS_STRATEGY_VARIANCE_DECIDED: {
    ar: "حُسم قرار هذا الانحراف من قبل؛ القرار نهائي.",
    en: "A decision on this variance was already taken; it is final.",
    ur: "اس فرق پر فیصلہ پہلے ہو چکا ہے؛ یہ حتمی ہے۔",
  },
  PROJECT_OS_STRATEGY_NO_ACTUAL: {
    ar: "لا فرص حُسمت (فوز أو خسارة) في هذه الفترة، فلا قيمة فعلية لها بعد.",
    en: "No opportunity was won or lost in this period, so there is no actual value for it yet.",
    ur: "اس مدت میں کوئی موقع جیتا یا ہارا نہیں گیا، اس لیے ابھی کوئی اصل قدر نہیں۔",
  },
  PROJECT_OS_STRATEGY_ACTUAL_SOURCE_INVALID: {
    ar: "الفعلي من خط الفرص (نسبة الفوز) لافتراض بوحدة النسبة المئوية فقط؛ أدخل الفعلي يدويًا مع عدد العناصر.",
    en: "The actual from the pipeline (the win rate) is only for a percent assumption; enter the actual by hand with how many items it rests on.",
    ur: "پائپ لائن سے اصل (جیت کی شرح) صرف فیصد والے مفروضے کے لیے ہے؛ اصل قدر ہاتھ سے عناصر کی تعداد کے ساتھ درج کریں۔",
  },
  PROJECT_OS_STRATEGY_PERIOD_INVALID: {
    ar: "الفترة غير صالحة: نهايتها قبل بدايتها أو بعد اليوم.",
    en: "The period is not valid: it ends before it starts, or after today.",
    ur: "مدت درست نہیں: یہ شروع ہونے سے پہلے یا آج کے بعد ختم ہوتی ہے۔",
  },
  PROJECT_OS_STRATEGY_WINNER_ONLY_WHEN_LOST: {
    ar: "المنافس الفائز وقيمته تُذكر فقط حين تكون النتيجة «خسارة».",
    en: "The winning competitor and its value are given only when the outcome is «lost».",
    ur: "جیتنے والا حریف اور اس کی قیمت صرف اس وقت درج ہوتی ہے جب نتیجہ «ہار» ہو۔",
  },
  PROJECT_OS_STRATEGY_MARKET_SOURCE_REQUIRED: {
    ar: "مؤشر السوق يحتاج مصدرًا: رابطًا أو ملاحظة بمكان المعلومة.",
    en: "A market indicator needs a source: a link or a note saying where the figure came from.",
    ur: "مارکیٹ کے اشاریے کے لیے ماخذ ضروری ہے: لنک یا نوٹ کہ یہ عدد کہاں سے آیا۔",
  },
  PROJECT_OS_STRATEGY_NO_PENDING_CHANGE: {
    ar: "لا طلب تغيير بانتظار القرار لهذا الافتراض.",
    en: "This assumption has no change request awaiting a decision.",
    ur: "اس مفروضے کی کوئی تبدیلی کی درخواست فیصلے کی منتظر نہیں۔",
  },
  PROJECT_OS_STRATEGY_SOURCE_URL_INVALID: {
    ar: "رابط المصدر عنوان يبدأ بـ https://.",
    en: "The source link is an address starting with https://.",
    ur: "ماخذ کا لنک https:// سے شروع ہونے والا پتہ ہونا چاہیے۔",
  },
  PROJECT_OS_STRATEGY_SELF_APPROVAL: {
    ar: "من أعدّ الافتراض أو طلب تغييره لا يعتمده؛ يعتمده شخص آخر.",
    en: "Whoever prepared the assumption or requested its change cannot approve it; someone else must.",
    ur: "جس نے مفروضہ تیار کیا یا اس کی تبدیلی مانگی وہ اسے منظور نہیں کر سکتا؛ کوئی اور منظور کرے۔",
  },
  PROJECT_OS_STRATEGY_VALUE_INVALID: {
    ar: "قيم السيناريوهات الثلاثة أرقام.",
    en: "The three scenario values must be numbers.",
    ur: "تینوں منظرناموں کی قدریں عدد ہونی چاہئیں۔",
  },
  PROJECT_OS_STOCKTAKE_ALREADY_OPEN: {
    ar: "لهذا المستودع جرد مفتوح لم يُعتمد بعد؛ أكمله أو اعتمده قبل فتح جرد جديد.",
    en: "This warehouse already has a stocktake being counted; finish or approve it before opening another.",
    ur: "اس گودام کی ایک گنتی ابھی کھلی ہے؛ نئی کھولنے سے پہلے اسے مکمل یا منظور کریں۔",
  },
  PROJECT_OS_STOCKTAKE_COUNT_INVALID: {
    ar: "الكمية المعدودة رقم لا يقل عن صفر.",
    en: "A counted quantity is a number of zero or more.",
    ur: "گنی گئی مقدار صفر یا اس سے زیادہ عدد ہونی چاہیے۔",
  },
  PROJECT_OS_STOCKTAKE_EMPTY_WAREHOUSE: {
    ar: "لا مواد في هذا المستودع بعد، فلا شيء يُجرد.",
    en: "Nothing has moved in this warehouse yet, so there is nothing to count.",
    ur: "اس گودام میں ابھی کوئی مواد نہیں، اس لیے گنتی کے لیے کچھ نہیں۔",
  },
  PROJECT_OS_STOCKTAKE_LINE_NOT_FOUND: {
    ar: "سطر الجرد غير موجود في هذا المستند.",
    en: "That line is not on this stocktake.",
    ur: "یہ سطر اس گنتی میں نہیں ہے۔",
  },
  PROJECT_OS_STOCKTAKE_NOT_FOUND: {
    ar: "مستند الجرد غير موجود في هذا المشروع.",
    en: "That stocktake is not in this project.",
    ur: "یہ گنتی اس پروجیکٹ میں نہیں ہے۔",
  },
  PROJECT_OS_STOCKTAKE_NOT_FULLY_COUNTED: {
    ar: "لا يُعتمد الجرد قبل عدّ كل سطوره.",
    en: "A stocktake can be approved only when every line is counted.",
    ur: "گنتی تب منظور ہو سکتی ہے جب ہر سطر گنی جا چکی ہو۔",
  },
  PROJECT_OS_STOCKTAKE_NOT_OPEN: {
    ar: "هذا الجرد معتمد، فلا يُعدَّل ولا يُعتمد مرة أخرى.",
    en: "This stocktake is already approved; it cannot be changed or approved again.",
    ur: "یہ گنتی پہلے ہی منظور ہے؛ اسے بدلا یا دوبارہ منظور نہیں کیا جا سکتا۔",
  },
  PROJECT_OS_STOCKTAKE_NUMBER_EXISTS: {
    ar: "رقم الجرد مستعمل في هذا المشروع.",
    en: "That stocktake number is already used in this project.",
    ur: "یہ گنتی نمبر اس پروجیکٹ میں پہلے سے استعمال ہے۔",
  },
  PROJECT_OS_STOCKTAKE_SAME_APPROVER: {
    ar: "من فتح الجرد لا يعتمده: يعتمده شخص آخر يملك صلاحية المخزون.",
    en: "The person who opened the stocktake cannot approve it: someone else with inventory permission must.",
    ur: "جس نے گنتی کھولی وہ اسے منظور نہیں کر سکتا: انوینٹری کی اجازت والا کوئی اور منظور کرے۔",
  },
  PROJECT_OS_INVENTORY_REASON_REQUIRED: {
    ar: "اكتب سبب التحويل أو التسوية (3 أحرف على الأقل).",
    en: "Give the reason for the transfer or adjustment (at least 3 characters).",
    ur: "منتقلی یا ایڈجسٹمنٹ کی وجہ لکھیں (کم از کم 3 حروف)۔",
  },
  PROJECT_OS_PAYROLL_ALLOCATION_TIME_COSTED: {
    ar: "ساعات هذا الموظف في فترة المسير محتسبة تكلفتها فعلًا عبر إدخالات الوقت المعتمدة؛ تخصيص الراتب نفسه يعدّ التكلفة مرتين.",
    en: "This employee's hours in the payroll period were already costed through approved time entries; allocating the same pay would count the cost twice.",
    ur: "اس ملازم کے گھنٹے تنخواہ کی مدت میں منظور شدہ کام کے گھنٹوں کے ذریعے پہلے ہی لاگت میں شامل ہو چکے ہیں؛ اسی تنخواہ کو مختص کرنے سے لاگت دو بار شمار ہو جائے گی۔",
  },
  PROJECT_OS_TIME_ENTRY_PAYROLL_ALLOCATED: {
    ar: "راتب هذا الموظف في هذه الفترة مخصَّص للمشاريع من مسير الرواتب؛ اعتماد ساعاته يعدّ التكلفة مرتين.",
    en: "This employee's pay for the period is already allocated to projects from payroll; approving these hours would count the cost twice.",
    ur: "اس ملازم کی اس مدت کی تنخواہ پہلے ہی تنخواہ سے پروجیکٹوں میں مختص ہو چکی ہے؛ ان گھنٹوں کی منظوری سے لاگت دو بار شمار ہو جائے گی۔",
  },
  PROJECT_OS_SIGNUP_EMAIL_NOT_VERIFIED: {
    ar: "أكّد بريدك الإلكتروني أولًا: سجّل الدخول برمز يصلك على بريدك أو بحساب Google ثم أعد إنشاء مساحة العمل.",
    en: "Verify your email first: sign in with the code sent to your address or with Google, then create the workspace again.",
    ur: "پہلے ای میل کی تصدیق کریں: اپنے پتے پر بھیجے گئے کوڈ یا Google سے لاگ ان کریں، پھر ورک اسپیس دوبارہ بنائیں۔",
  },
  PROJECT_OS_PURCHASE_ORDER_SUPPLIER_REQUIRED: {
    ar: "اختر المورد من سجل الموردين أو اكتب اسم المورد.",
    en: "Choose the supplier from the supplier register or type the supplier's name.",
    ur: "سپلائر رجسٹر سے سپلائر منتخب کریں یا سپلائر کا نام لکھیں۔",
  },
  PROJECT_OS_RATE_LIMITED: {
    ar: "تجاوزت عدد الطلبات المسموح به في الدقيقة. انتظر قليلًا ثم أعد المحاولة.",
    en: "You have sent more requests than allowed per minute. Wait a moment and try again.",
    ur: "آپ نے فی منٹ کی اجازت سے زیادہ درخواستیں بھیجی ہیں۔ کچھ دیر انتظار کریں اور دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_SERVER_ERROR: {
    ar: "حدث خطأ في الخادم وسُجّل لدى فريق التشغيل. أعد المحاولة بعد قليل.",
    en: "A server error occurred and was recorded for the operations team. Try again shortly.",
    ur: "سرور پر خرابی پیش آئی اور آپریشنز ٹیم کے لیے ریکارڈ کی گئی۔ کچھ دیر بعد دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_REQUEST_TIMEOUT: {
    ar: "استغرق الطلب وقتًا أطول من المسموح فأُوقف. أعد المحاولة، وإن تكرر فضيّق ما تطلبه (فترة أقصر أو تصفية).",
    en: "The request took longer than allowed and was stopped. Try again, and if it happens again, ask for less (a shorter period or a filter).",
    ur: "درخواست میں اجازت سے زیادہ وقت لگا اس لیے روک دی گئی۔ دوبارہ کوشش کریں، اور اگر پھر ہو تو کم مانگیں (چھوٹی مدت یا فلٹر)۔",
  },
  PROJECT_OS_REQUEST_TOO_LARGE: {
    ar: "حجم البيانات المرسلة أكبر من الحد المسموح به.",
    en: "The data sent is larger than allowed.",
    ur: "بھیجا گیا ڈیٹا اجازت شدہ حد سے بڑا ہے۔",
  },
  PROJECT_OS_NOT_FOUND: {
    ar: "العنوان المطلوب غير موجود.",
    en: "The requested address does not exist.",
    ur: "درخواست کردہ پتا موجود نہیں ہے۔",
  },
  PROJECT_OS_REQUEST_FAILED: {
    ar: "تعذر إتمام الطلب. تحقق من البيانات ثم أعد المحاولة.",
    en: "We could not complete the request. Check the details and try again.",
    ur: "ہم درخواست مکمل نہیں کر سکے۔ تفصیلات دیکھ کر دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_DESIGN_DUPLICATE: {
    ar: "الرقم المدخل مستعمل من قبل في هذا المشروع (رقم مخطط أو مراجعة أو إحالة أو ملاحظة أو تقديم).",
    en: "That number is already used in this project (drawing, revision, transmittal, comment or submittal).",
    ur: "یہ نمبر اس پروجیکٹ میں پہلے ہی استعمال ہو چکا ہے (ڈرائنگ، ریویژن، ترسیلہ، تبصرہ یا جمع شدہ دستاویز)۔",
  },
  PROJECT_OS_DESIGN_DRAWING_NOT_FOUND: {
    ar: "المخطط المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected drawing is not available in the current project and workspace.",
    ur: "منتخب کردہ ڈرائنگ موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_DESIGN_REVISION_NOT_FOUND: {
    ar: "مراجعة المخطط المحددة غير متاحة ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected drawing revision is not available in the current project and workspace.",
    ur: "منتخب کردہ ڈرائنگ ریویژن موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_DESIGN_DRAWING_CANCELLED: {
    ar: "المخطط ملغى؛ لا تُجرى عليه عمليات جديدة.",
    en: "The drawing is cancelled; no new operations are allowed on it.",
    ur: "ڈرائنگ منسوخ ہو چکی ہے؛ اس پر کوئی نیا کام نہیں ہو سکتا۔",
  },
  PROJECT_OS_DESIGN_DRAWING_APPROVED: {
    ar: "المخطط معتمد للتنفيذ؛ أصدر مراجعة جديدة قبل إضافة ملاحظات عليه.",
    en: "The drawing is approved for construction; issue a new revision before adding comments to it.",
    ur: "ڈرائنگ تعمیر کے لیے منظور ہو چکی ہے؛ اس پر تبصرے شامل کرنے سے پہلے نیا ریویژن جاری کریں۔",
  },
  PROJECT_OS_DESIGN_APPROVAL_STATE_INVALID: {
    ar: "لا يُعتمد المخطط إلا وهو قيد المراجعة (أي بعد إرساله في إحالة).",
    en: "A drawing can be approved only while it is under review (after it has been sent in a transmittal).",
    ur: "ڈرائنگ صرف اس وقت منظور ہو سکتی ہے جب وہ زیرِ جائزہ ہو (ترسیلہ میں بھیجے جانے کے بعد)۔",
  },
  PROJECT_OS_DESIGN_OPEN_COMMENTS: {
    ar: "لا يُعتمد المخطط وفيه ملاحظات مراجعة لم تُغلق على مراجعته الحالية.",
    en: "A drawing cannot be approved while review comments on its current revision are not closed.",
    ur: "جب تک اس کے موجودہ ریویژن پر جائزے کے تبصرے بند نہ ہوں، ڈرائنگ منظور نہیں ہو سکتی۔",
  },
  PROJECT_OS_DESIGN_SELF_APPROVAL: {
    ar: "من أصدر المراجعة لا يعتمدها؛ يلزم شخص آخر يملك صلاحية الاعتماد.",
    en: "Whoever issued the revision cannot approve it; another person with approval authority is needed.",
    ur: "جس نے ریویژن جاری کیا وہ اسے منظور نہیں کر سکتا؛ منظوری کا اختیار رکھنے والا کوئی اور شخص درکار ہے۔",
  },
  PROJECT_OS_DESIGN_TRANSMITTAL_NOT_FOUND: {
    ar: "الإحالة المحددة غير متاحة ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected transmittal is not available in the current project and workspace.",
    ur: "منتخب کردہ ترسیلہ موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_DESIGN_TRANSMITTAL_EMPTY: {
    ar: "اختر مخططًا واحدًا على الأقل لتضمينه في الإحالة.",
    en: "Select at least one drawing revision to include in the transmittal.",
    ur: "ترسیلہ میں شامل کرنے کے لیے کم از کم ایک ڈرائنگ ریویژن منتخب کریں۔",
  },
  PROJECT_OS_DESIGN_TRANSMITTAL_TRANSITION_INVALID: {
    ar: "انتقال حالة الإحالة غير مسموح من حالتها الحالية.",
    en: "That transmittal-status transition is not allowed from its current status.",
    ur: "ترسیلہ کی یہ حیثیت کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_DESIGN_COMMENT_NOT_FOUND: {
    ar: "ملاحظة المراجعة المحددة غير متاحة ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected review comment is not available in the current project and workspace.",
    ur: "منتخب کردہ جائزے کا تبصرہ موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_DESIGN_COMMENT_TRANSITION_INVALID: {
    ar: "انتقال حالة الملاحظة غير مسموح من حالتها الحالية.",
    en: "That comment-status transition is not allowed from its current status.",
    ur: "تبصرے کی یہ حیثیت کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_DESIGN_COMMENT_RESPONSE_REQUIRED: {
    ar: "اكتب ردًّا على الملاحظة قبل تسجيله.",
    en: "Write a response to the comment before recording it.",
    ur: "ریکارڈ کرنے سے پہلے تبصرے کا جواب لکھیں۔",
  },
  PROJECT_OS_DESIGN_SELF_CLOSE: {
    ar: "من ردّ على الملاحظة لا يغلقها؛ يلزم شخص آخر يملك صلاحية الاعتماد.",
    en: "Whoever answered a comment cannot close it; another person with approval authority is needed.",
    ur: "جس نے تبصرے کا جواب دیا ہو وہ اسے بند نہیں کر سکتا؛ منظوری کا اختیار رکھنے والا کوئی اور شخص درکار ہے۔",
  },
  PROJECT_OS_DESIGN_SUBMITTAL_NOT_FOUND: {
    ar: "التقديم المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected submittal is not available in the current project and workspace.",
    ur: "منتخب کردہ جمع شدہ دستاویز موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_DESIGN_SUBMITTAL_TRANSITION_INVALID: {
    ar: "انتقال حالة التقديم غير مسموح من حالته الحالية.",
    en: "That submittal-status transition is not allowed from its current status.",
    ur: "جمع شدہ دستاویز کی یہ حیثیت کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_DESIGN_REPLY_CODE_REQUIRED: {
    ar: "اختر رمز رد الاستشاري (A أو B أو C أو D).",
    en: "Choose the consultant's reply code (A, B, C or D).",
    ur: "مشیر کا جواب کا کوڈ منتخب کریں (A، B، C یا D)۔",
  },
  PROJECT_OS_DESIGN_SELF_REPLY: {
    ar: "من أرسل التقديم لا يسجّل رد الاستشاري عليه؛ يلزم شخص آخر يملك صلاحية الاعتماد.",
    en: "Whoever sent the submittal cannot record the consultant's reply to it; another person with approval authority is needed.",
    ur: "جس نے جمع شدہ دستاویز بھیجی ہو وہ مشیر کا جواب درج نہیں کر سکتا؛ منظوری کا اختیار رکھنے والا کوئی اور شخص درکار ہے۔",
  },
  PROJECT_OS_DESIGN_RESUBMISSION_INVALID: {
    ar: "لا يُعاد تقديم إلا ما ردّ عليه الاستشاري بالرمز C أو D.",
    en: "Only a submittal the consultant answered with C or D can be resubmitted.",
    ur: "صرف وہ جمع شدہ دستاویز دوبارہ جمع ہو سکتی ہے جس کا مشیر نے C یا D سے جواب دیا ہو۔",
  },
  PROJECT_OS_TENDER_DUPLICATE: {
    ar: "الرمز المدخل مستعمل من قبل في هذا المشروع (حزمة مناقصة أو عقد أو التزام).",
    en: "That code is already used in this project (tender package, contract or commitment).",
    ur: "یہ کوڈ اس پروجیکٹ میں پہلے ہی استعمال ہو چکا ہے (ٹینڈر پیکیج، معاہدہ یا وعدہ)۔",
  },
  PROJECT_OS_TENDER_NOT_FOUND: {
    ar: "حزمة المناقصة المحددة غير متاحة ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected tender package is not available in the current project and workspace.",
    ur: "منتخب کردہ ٹینڈر پیکیج موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_TENDER_SUPPLIER_NOT_FOUND: {
    ar: "المورد المحدد غير موجود في سجل الموردين أو غير نشط.",
    en: "The selected supplier is not in the supplier register or is not active.",
    ur: "منتخب کردہ سپلائر سپلائر رجسٹر میں نہیں ہے یا فعال نہیں ہے۔",
  },
  PROJECT_OS_TENDER_INVITATION_CLOSED: {
    ar: "لا تُضاف دعوات بعد إغلاق باب العروض أو الترسية أو الإلغاء.",
    en: "Invitations cannot be added once bidding is closed, awarded or cancelled.",
    ur: "بولی بند، ٹھیکہ دیے گئے یا منسوخ ہونے کے بعد دعوت نامے شامل نہیں کیے جا سکتے۔",
  },
  PROJECT_OS_TENDER_TRANSITION_INVALID: {
    ar: "انتقال حالة المناقصة غير مسموح من حالتها الحالية.",
    en: "That tender-status transition is not allowed from its current status.",
    ur: "ٹینڈر کی یہ حیثیت کی تبدیلی اپنی موجودہ حیثیت سے اجازت یافتہ نہیں ہے۔",
  },
  PROJECT_OS_TENDER_NO_INVITEES: {
    ar: "ادعُ موردًا واحدًا على الأقل قبل فتح باب العروض.",
    en: "Invite at least one supplier before opening the tender.",
    ur: "ٹینڈر کھولنے سے پہلے کم از کم ایک سپلائر کو دعوت دیں۔",
  },
  PROJECT_OS_TENDER_NOT_OPEN: {
    ar: "باب العروض غير مفتوح؛ لا تُدخل العروض ولا تُعدَّل ولا تُسحب إلا والمناقصة مفتوحة.",
    en: "Bidding is not open; bids can be entered, revised or withdrawn only while the tender is open.",
    ur: "بولی کھلی نہیں ہے؛ بولیاں صرف اس وقت درج، ترمیم یا واپس لی جا سکتی ہیں جب ٹینڈر کھلا ہو۔",
  },
  PROJECT_OS_TENDER_NOT_CLOSED: {
    ar: "هذه العملية لا تتم إلا بعد إغلاق باب العروض وقبل الترسية.",
    en: "This operation is possible only after bidding is closed and before the award.",
    ur: "یہ کارروائی صرف اس وقت ممکن ہے جب بولی بند ہو چکی ہو اور ٹھیکہ دینے سے پہلے کا وقت ہو۔",
  },
  PROJECT_OS_TENDER_NOT_INVITED: {
    ar: "هذا المورد غير مدعو إلى هذه المناقصة.",
    en: "This supplier was not invited to this tender.",
    ur: "اس سپلائر کو اس ٹینڈر کی دعوت نہیں دی گئی تھی۔",
  },
  PROJECT_OS_TENDER_BID_EXISTS: {
    ar: "لهذا المورد عرض مسجل في هذه المناقصة؛ عدّله بدل إدخال عرض ثانٍ.",
    en: "This supplier already has a bid in this tender; revise it instead of entering a second one.",
    ur: "اس سپلائر کی اس ٹینڈر میں پہلے ہی ایک بولی ہے؛ دوسری بولی درج کرنے کے بجائے اسے ترمیم کریں۔",
  },
  PROJECT_OS_TENDER_BID_NOT_FOUND: {
    ar: "العرض المحدد غير متاح ضمن المشروع ومساحة العمل الحاليين.",
    en: "The selected bid is not available in the current project and workspace.",
    ur: "منتخب کردہ بولی موجودہ پروجیکٹ اور ورک اسپیس میں دستیاب نہیں ہے۔",
  },
  PROJECT_OS_TENDER_BID_STATE_INVALID: {
    ar: "حالة العرض لا تسمح بهذه العملية (مسحوب أو مستبعد).",
    en: "The bid's status does not allow this operation (withdrawn or disqualified).",
    ur: "بولی کی حیثیت اس کارروائی کی اجازت نہیں دیتی (واپس لی گئی یا نااہل قرار دی گئی)۔",
  },
  PROJECT_OS_TENDER_REASON_REQUIRED: {
    ar: "اكتب سبب الاستبعاد.",
    en: "Write the reason for the disqualification.",
    ur: "نااہلی کی وجہ لکھیں۔",
  },
  PROJECT_OS_TENDER_ADJUSTMENT_SIGN: {
    ar: "إشارة المبلغ لا تناسب نوع التسوية: الخصم سالب، وثغرة النطاق والاستثناء موجبان، والتصحيح بأي إشارة.",
    en: "The amount's sign does not fit the adjustment kind: a discount is negative, a scope gap or exclusion is positive, a correction may be either.",
    ur: "رقم کا نشان ایڈجسٹمنٹ کی قسم سے مطابقت نہیں رکھتا: رعایت منفی ہوتی ہے، جبکہ دائرہ کار کی کمی یا اخراج مثبت ہوتا ہے، اور اصلاح دونوں میں سے کچھ بھی ہو سکتی ہے۔",
  },
  PROJECT_OS_TENDER_ADJUSTMENT_NOT_FOUND: {
    ar: "بند التسوية المحدد غير متاح.",
    en: "The selected adjustment is not available.",
    ur: "منتخب کردہ ایڈجسٹمنٹ دستیاب نہیں ہے۔",
  },
  PROJECT_OS_TENDER_BID_NOT_ELIGIBLE: {
    ar: "لا تُرسى المناقصة على عرض مسحوب أو مستبعد.",
    en: "A tender cannot be awarded to a withdrawn or disqualified bid.",
    ur: "ٹھیکہ واپس لی گئی یا نااہل قرار دی گئی بولی کو نہیں دیا جا سکتا۔",
  },
  PROJECT_OS_TENDER_SELF_AWARD: {
    ar: "من أدخل عروض هذه المناقصة لا يرسّيها؛ يلزم شخص آخر يملك صلاحية الترسية.",
    en: "Whoever entered this tender's bids cannot award it; another person with award authority is needed.",
    ur: "جس نے اس ٹینڈر کی بولیاں درج کی ہوں وہ اسے ٹھیکہ نہیں دے سکتا؛ ٹھیکہ دینے کا اختیار رکھنے والا کوئی اور شخص درکار ہے۔",
  },
  PROJECT_OS_TENDER_JUSTIFICATION_REQUIRED: {
    ar: "بأقل من عرضين صالحين للمقارنة يلزم تسبيب كتابي للترسية (10 أحرف على الأقل).",
    en: "With fewer than two comparable bids a written justification (at least 10 characters) is required to award.",
    ur: "دو سے کم قابلِ موازنہ بولیوں کی صورت میں ٹھیکہ دینے کے لیے تحریری جواز (کم از کم 10 حروف) درکار ہے۔",
  },
  PROJECT_OS_CURRENCY_NOT_SAR: {
    ar: "في الإصدار الأول تُسجَّل كل المبالغ بالريال السعودي (SAR) وحده. اختر SAR.",
    en: "In this first version every amount is recorded in the Saudi riyal (SAR) only. Choose SAR.",
    ur: "اس پہلے ورژن میں ہر رقم صرف سعودی ریال (SAR) میں درج ہوتی ہے۔ SAR منتخب کریں۔",
  },
  PROJECT_OS_PAYMENT_SELF_APPROVAL_FORBIDDEN: {
    ar: "من أعدّ الدفعة لا يعتمدها. يعتمدها شخص آخر يحمل صلاحية الاعتماد.",
    en: "The person who prepared a payment cannot approve it. Another person with approval permission must approve it.",
    ur: "جس شخص نے ادائیگی تیار کی ہو وہ اسے منظور نہیں کر سکتا۔ منظوری کی اجازت رکھنے والا کوئی اور شخص اسے منظور کرے۔",
  },
  PROJECT_OS_TENDER_CURRENCY_NOT_SAR: {
    ar: "عروض المناقصات وحزمها بالريال السعودي (SAR) وحده في الإصدار الأول. اختر SAR.",
    en: "Tender packages and bids are in the Saudi riyal (SAR) only in this first version. Choose SAR.",
    ur: "اس پہلے ورژن میں ٹینڈر پیکیج اور بولیاں صرف سعودی ریال (SAR) میں ہیں۔ SAR منتخب کریں۔",
  },
  PROJECT_OS_VISION_NOT_AVAILABLE: {
    ar: "قراءة المخطط بالذكاء الاصطناعي غير مفعّلة في هذه البيئة.",
    en: "Drawing reading with AI is not enabled in this environment.",
    ur: "اس ماحول میں AI سے ڈرائنگ پڑھنا فعال نہیں ہے۔",
  },
  PROJECT_OS_VISION_IMAGE_INVALID: {
    ar: "الصورة يجب أن تكون ملف PNG أو JPEG صالحًا بترميز base64.",
    en: "The image must be a valid PNG or JPEG file encoded as base64.",
    ur: "تصویر base64 میں انکوڈ شدہ درست PNG یا JPEG فائل ہونی چاہیے۔",
  },
  PROJECT_OS_VISION_IMAGE_TOO_LARGE: {
    ar: "حجم الصورة يتجاوز 3 ميجابايت. اقتطع المخطط أو اضغطه ثم أعد المحاولة.",
    en: "The image is larger than 3 MB. Crop or compress the drawing and try again.",
    ur: "تصویر 3 MB سے بڑی ہے۔ ڈرائنگ کو کاٹیں یا دبائیں اور دوبارہ کوشش کریں۔",
  },
  PROJECT_OS_VISION_OUTPUT_INVALID: {
    ar: "تعذّر قراءة اقتراحات النموذج، ولم يُحفظ شيء.",
    en: "The suggestions could not be read. Nothing was saved.",
    ur: "تجاویز پڑھی نہیں جا سکیں۔ کچھ محفوظ نہیں ہوا۔",
  },
  PROJECT_OS_VISION_PROVIDER_FAILED: {
    ar: "فشل طلب قراءة المخطط لدى مزود الخدمة، ولم يُحفظ شيء.",
    en: "The drawing reading request failed at the provider. Nothing was saved.",
    ur: "فراہم کنندہ کے پاس ڈرائنگ پڑھنے کی درخواست ناکام رہی۔ کچھ محفوظ نہیں ہوا۔",
  },
  PROJECT_OS_MASTER_PLAN_CALIBRATION_INVALID: {
    ar: "أدخل عرض منطقة الخطة وطولها بالأمتار معًا، وكلاهما رقم موجب لا يتجاوز 100000.",
    en: "Enter the plan area's width and length in metres together; both must be positive and at most 100000.",
    ur: "پلان کے رقبے کی چوڑائی اور لمبائی میٹر میں ایک ساتھ درج کریں؛ دونوں مثبت اور زیادہ سے زیادہ 100000 ہونی چاہئیں۔",
  },
  PROJECT_OS_MASTER_PLAN_ROTATION_INVALID: {
    ar: "زاوية التدوير غير صالحة.",
    en: "The rotation angle is not valid.",
    ur: "گردش کا زاویہ درست نہیں ہے۔",
  },
  PROJECT_OS_MASTER_PLAN_NOTHING_TO_CHANGE: {
    ar: "لم تُحدَّد أي قيمة للتعديل.",
    en: "Nothing was given to change.",
    ur: "تبدیل کرنے کے لیے کچھ نہیں دیا گیا۔",
  },
  PROJECT_OS_MASTER_PLAN_SNAPSHOT_NOT_FOUND: {
    ar: "العرض المحفوظ المحدد غير متاح لك.",
    en: "The selected saved view is not available to you.",
    ur: "منتخب کردہ محفوظ منظر آپ کے لیے دستیاب نہیں ہے۔",
  },
  PROJECT_OS_MASTER_PLAN_SNAPSHOT_NOT_OWNER: {
    ar: "وحده من حفظ العرض يقرر مشاركته.",
    en: "Only the person who saved the view decides whether it is shared.",
    ur: "صرف وہی شخص فیصلہ کرتا ہے کہ محفوظ منظر کو شیئر کیا جائے جس نے اسے محفوظ کیا ہو۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_BOQ_NOT_FOUND: {
    ar: "بند الكميات غير موجود في هذا المشروع.",
    en: "The BOQ item was not found in this project.",
    ur: "یہ BOQ آئٹم اس پروجیکٹ میں نہیں ملا۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_CORRECTION_INVALID: {
    ar: "التصحيح يجب أن يشير إلى سطر معتمد من إثبات المقاول نفسه، للوحدة والنشاط أو بند الكميات نفسه.",
    en: "A correction must refer to an approved line of the same subcontract, for the same unit and activity or the same BOQ item.",
    ur: "تصحیح کو اسی ذیلی معاہدے کی کسی منظور شدہ سطر کا حوالہ دینا چاہیے، اسی یونٹ اور سرگرمی یا اسی BOQ آئٹم کے لیے۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_CORRECTION_BELOW_ZERO: {
    ar: "التصحيح يتجاوز ما أُثبت لهذا المقاول: لا يمكن أن يقل المجموع عن صفر.",
    en: "The correction takes back more than was confirmed for this subcontract: the total cannot go below zero.",
    ur: "یہ تصحیح اس ذیلی معاہدے کے لیے تصدیق شدہ مقدار سے زیادہ واپس لیتی ہے: مجموعہ صفر سے کم نہیں ہو سکتا۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_DUPLICATE: {
    ar: "هذه الوحدة وهذا النشاط مُثبَتان لهذا المقاول بما يتجاوز 100% مع إثبات سابق غير ملغى. راجع الإثباتات السابقة، أو صحّح بإثبات تصحيح.",
    en: "This unit and activity would be confirmed for this subcontractor past 100% together with an earlier confirmation that is not cancelled. Check the earlier confirmations, or correct with a correction line.",
    ur: "یہ یونٹ اور سرگرمی اس ٹھیکیدار کے لیے پہلے کی غیر منسوخ تصدیق کے ساتھ 100% سے زیادہ ہو جائیں گی۔ پہلے کی تصدیقات دیکھیں، یا تصحیح کی سطر سے درست کریں۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_LINES_REQUIRED: {
    ar: "أضف سطرًا واحدًا على الأقل: وحدة ونشاطًا ونسبة، أو بند كميات وكمية.",
    en: "Add at least one line: a unit, an activity and a percent, or a BOQ item and a quantity.",
    ur: "کم از کم ایک سطر شامل کریں: یونٹ، سرگرمی اور فیصد، یا BOQ آئٹم اور مقدار۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_LINE_INVALID: {
    ar: "النسبة بين 0 و100، والكمية أكبر من صفر.",
    en: "A percent is above 0 and at most 100; a quantity is above zero.",
    ur: "فیصد 0 سے زیادہ اور زیادہ سے زیادہ 100 ہو؛ مقدار صفر سے زیادہ ہو۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_NOT_FOUND: {
    ar: "إثبات الأعمال غير موجود في هذا المشروع.",
    en: "The work confirmation was not found in this project.",
    ur: "کام کی تصدیق اس پروجیکٹ میں نہیں ملی۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_NUMBER_EXISTS: {
    ar: "في المشروع إثبات بهذا الرقم.",
    en: "The project already has a confirmation with this number.",
    ur: "پروجیکٹ میں اس نمبر کی تصدیق پہلے سے موجود ہے۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_OVER_BOQ: {
    ar: "مجموع الكميات المُثبتة لهذا البند يتجاوز كميته في جدول الكميات.",
    en: "The quantities confirmed for this item would exceed its BOQ quantity.",
    ur: "اس آئٹم کی تصدیق شدہ مقدار اس کی BOQ مقدار سے زیادہ ہو جائے گی۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_OVER_COMPLETE: {
    ar: "مجموع ما أُثبت لهذه الوحدة وهذا النشاط عبر كل المقاولين يتجاوز 100%.",
    en: "Across all subcontractors, this unit and activity would be confirmed past 100%.",
    ur: "تمام ٹھیکیداروں میں اس یونٹ اور سرگرمی کی تصدیق 100% سے زیادہ ہو جائے گی۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_PERIOD_INVALID: {
    ar: "نهاية الفترة قبل بدايتها.",
    en: "The period ends before it starts.",
    ur: "مدت شروع ہونے سے پہلے ختم ہوتی ہے۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_REASON_REQUIRED: {
    ar: "اكتب سبب الرفض ليصحح المُعِدّ إثباته.",
    en: "Write the reason for the rejection so the preparer can correct it.",
    ur: "مسترد کرنے کی وجہ لکھیں تاکہ تیار کرنے والا درست کر سکے۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_SELF_APPROVAL: {
    ar: "لا يعتمد الإثبات من أعدّه. يعتمده شخص آخر يملك صلاحية الالتزامات (فصل المهام).",
    en: "A confirmation is not approved by the person who prepared it. Someone else who manages commitments approves it (separation of duties).",
    ur: "تصدیق وہ شخص منظور نہیں کرتا جس نے اسے تیار کیا۔ اسے کوئی اور شخص منظور کرے جس کے پاس وابستگیوں کا اختیار ہو (فرائض کی علیحدگی)۔",
  },
  PROJECT_OS_WORK_CONFIRMATION_TRANSITION_INVALID: {
    ar: "لا يمكن نقل الإثبات إلى هذه الحالة من حالته الحالية. المسار: مسودة ← مُرسَل ← معتمد أو مرفوض، والإلغاء قبل الاعتماد فقط.",
    en: "The confirmation cannot move to this status from its current one. The path is draft → submitted → approved or rejected, and it can be cancelled only before approval.",
    ur: "تصدیق اپنی موجودہ حالت سے اس حالت میں نہیں جا سکتی۔ راستہ: مسودہ ← جمع شدہ ← منظور یا مسترد، اور منسوخی صرف منظوری سے پہلے۔",
  },
  // owner's order D126 (2026-12-21): the in-product DASHIO Autopilot preview (server/autopilotPreview.ts)
  PROJECT_OS_AUTOPILOT_FILE_MISSING: {
    ar: "لم يُرسل ملف للمعاينة.",
    en: "No file was sent for the preview.",
    ur: "پیش منظر کے لیے کوئی فائل نہیں بھیجی گئی۔",
  },
  PROJECT_OS_AUTOPILOT_FILE_TOO_LARGE: {
    ar: "الملف أكبر من حد المعاينة (3 ميجابايت).",
    en: "The file is larger than the preview limit (3 MB).",
    ur: "فائل پیش منظر کی حد (3 MB) سے بڑی ہے۔",
  },
  PROJECT_OS_AUTOPILOT_PREVIEW_FAILED: {
    ar: "تعذّرت معاينة الملف. لم يُحفظ شيء. جرّب ملفاً آخر بصيغة Word أو Excel أو CSV.",
    en: "The file could not be previewed. Nothing was saved. Try another Word, Excel or CSV file.",
    ur: "فائل کا پیش منظر نہیں بن سکا۔ کچھ محفوظ نہیں ہوا۔ کوئی اور Word، Excel یا CSV فائل آزمائیں۔",
  },
} as const satisfies Record<string, BilingualMessage>;

export type ProjectErrorCode = keyof typeof projectErrorMessages;

export function getProjectError(codeOrMessage: string): { code: ProjectErrorCode; messages: BilingualMessage } {
  if (codeOrMessage in projectErrorMessages) {
    const code = codeOrMessage as ProjectErrorCode;
    return { code, messages: projectErrorMessages[code] };
  }

  if (codeOrMessage === "Please login (10001)") {
    return { code: "PROJECT_OS_AUTH_REQUIRED", messages: projectErrorMessages.PROJECT_OS_AUTH_REQUIRED };
  }
  if (codeOrMessage.includes("not licensed")) {
    return { code: "PROJECT_OS_PRODUCT_NOT_ENTITLED", messages: projectErrorMessages.PROJECT_OS_PRODUCT_NOT_ENTITLED };
  }
  if (codeOrMessage.includes("membership") || codeOrMessage.includes("Tenant scope")) {
    return { code: "PROJECT_OS_TENANT_ACCESS_DENIED", messages: projectErrorMessages.PROJECT_OS_TENANT_ACCESS_DENIED };
  }
  if (codeOrMessage.includes("permission") || codeOrMessage.includes("Role scope")) {
    return { code: "PROJECT_OS_PERMISSION_DENIED", messages: projectErrorMessages.PROJECT_OS_PERMISSION_DENIED };
  }

  return { code: "PROJECT_OS_REQUEST_FAILED", messages: projectErrorMessages.PROJECT_OS_REQUEST_FAILED };
}
