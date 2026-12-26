import type { ServiceWords } from "./storeServices";

// The worked samples of «an AI-built app repaired» (owner's order GPT-V8-AI-SERVICES): a car-wash booking app and a phone-repair shop with two counters. Neither shop
// is real and every name and figure is made up. An AI assistant built both apps from an ordinary request, with no fault planted; the quality check recounted the shop's
// devices, amounts and income days on 2026-12-25. Pictures: client/public/store/samples/app-repair/.
const w = (ar: string, en: string, ur: string): ServiceWords => ({ ar, en, ur });

export const APP_REPAIR_REPORT = { path: "/store/samples/app-repair-before-after.pdf", devices: 475, checks: 12, lost: 0 } as const;
export type AppFault = { id: "publish" | "empty" | "twin" | "income"; name: ServiceWords; saw: ServiceWords; cost: ServiceWords; fix: ServiceWords };
export const appFaultPicture = (id: AppFault["id"], fixed: boolean) => `/store/samples/app-repair/${id}-${fixed ? "after" : "before"}.webp`;
export const APP_FAULTS: readonly AppFault[] = [
  { id: "publish", name: w("نشرته، فتوقف الحجز", "Published, and booking stopped", "شائع کیا تو بکنگ رک گئی"),
    saw: w("تطبيق حجز غسيل سيارات يعمل على جهاز صاحبه، وبعد نشره يفشل كل حجز برسالة «تعذر الاتصال».", "A car-wash booking app worked on its owner's computer. Once published, every booking failed with \"could not connect\".", "کار واش کی بکنگ ایپ مالک کے کمپیوٹر پر چلتی تھی۔ شائع ہونے کے بعد ہر بکنگ ناکام ہوئی۔"),
    cost: w("يحفظ الحجوزات في ملف، والاستضافة لا تسمح بالكتابة فيه.", "It kept bookings in a file, and the hosting does not allow writing to it.", "وہ بکنگ ایک فائل میں محفوظ کرتی تھی، اور ہوسٹنگ اس میں لکھنے نہیں دیتی۔"),
    fix: w("الحجوزات في تخزين دائم وخاص، ولا تظهر «تم الحجز» إلا بعد الحفظ.", "Bookings live in private, lasting storage, and \"booked\" shows only after the save.", "بکنگ نجی اور مستقل اسٹوریج میں، اور تصدیق صرف محفوظ ہونے کے بعد۔") },
  { id: "empty", name: w("الموظف يفتحه فارغاً", "Staff open it and find it empty", "ملازم کھولے تو خالی"),
    saw: w("محل صيانة جوالات فتح كاونتراً ثانياً، ففتح الموظف التطبيق ولم يجد أي جهاز.", "A phone-repair shop opened a second counter. The employee opened the app and found no devices.", "موبائل مرمت کی دکان نے دوسرا کاؤنٹر کھولا، ملازم نے ایپ کھولی تو کوئی ڈیوائس نہیں تھی۔"),
    cost: w("كل كمبيوتر يحفظ بياناته في متصفحه وحده.", "Each computer kept its data in its own browser.", "ہر کمپیوٹر اپنا ڈیٹا صرف اپنے براؤزر میں رکھتا تھا۔"),
    fix: w("سجل واحد يفتحه الجميع بكلمة سر، من الكمبيوتر أو الجوال. جمعنا بيانات الكمبيوترين، وطابقنا كل جهاز وكل مبلغ.", "One record that everyone opens with a password, on a computer or a phone. We joined both computers' data and matched every device and amount.", "ایک ریکارڈ جو سب پاس ورڈ سے کھولتے ہیں، کمپیوٹر یا موبائل پر۔ دونوں کمپیوٹروں کا ڈیٹا ملایا اور ہر ڈیوائس اور رقم کا میل کیا۔") },
  { id: "twin", name: w("زبونان بإيصال واحد", "Two customers, one receipt number", "دو گاہک، ایک رسید نمبر"),
    saw: w("إيصال رقمه 1015 عند زبونين، وكاد جهاز يُسلَّم لغير صاحبه.", "Receipt 1015 was in two customers' hands, and a phone nearly went to the wrong one.", "رسید 1015 دو گاہکوں کے پاس تھی، اور ایک فون غلط شخص کو ملتے ملتے رہ گیا۔"),
    cost: w("كل كمبيوتر يعدّ من البداية وحده، فتكرر 63 رقماً.", "Each computer counted from the start by itself, so 63 numbers repeated.", "ہر کمپیوٹر شروع سے خود گنتا تھا، اس لیے 63 نمبر دہرائے گئے۔"),
    fix: w("الرقم يصدر من مكان واحد. والرقم القديم يبقى ظاهراً، ويسأل التطبيق قبل التسليم.", "Numbers come from one place. The old number still shows, and the app asks before handing a device over.", "نمبر ایک جگہ سے جاری ہوتا ہے۔ پرانا نمبر نظر آتا رہتا ہے، اور ایپ حوالگی سے پہلے پوچھتی ہے۔") },
  { id: "income", name: w("الموظف يرى الدخل ويحذف", "Staff see the income and can delete", "ملازم آمدنی دیکھتا اور حذف کر سکتا ہے"),
    saw: w("كل من يفتح التطبيق يرى دخل اليوم، ويستطيع أن يحذف.", "Anyone who opened the app saw the day's income and could delete records.", "جو بھی ایپ کھولتا، دن کی آمدنی دیکھتا اور حذف کر سکتا تھا۔"),
    cost: w("لا دخول ولا صلاحيات في التطبيق.", "The app had no sign-in and no permissions.", "ایپ میں نہ لاگ اِن تھا نہ اجازتیں۔"),
    fix: w("كلمة سر لصاحب المحل وأخرى للموظف، والمنع من الخادم نفسه وليس بإخفاء الأزرار.", "One password for the owner and one for staff. The server itself refuses, not only the hidden buttons.", "مالک اور ملازم کے الگ پاس ورڈ۔ روک خود سرور لگاتا ہے، صرف بٹن چھپا کر نہیں۔") },
];
