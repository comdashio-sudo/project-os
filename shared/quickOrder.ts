// A small service with a fixed scope and one price (coordinator, 2026-12-31): the journey was order, our reply, a written agreement, a transfer, then the work. Now the buyer sees before
// sending what he gets, when, and how he pays; sending it is his agreement to that scope and price, and our confirmation says the same scope, price and time in writing (the store's policy:
// the scope and the delivery time are agreed in writing before payment) and what comes next. A larger or made-to-measure service keeps its written agreement. No account number is written
// here, on a page or in the automatic mail: the mail goes to any address a visitor types.
type Say = Record<"ar" | "en" | "ur", string>;
type Quick = { gets: Say; bring: Say };
const s = (ar: string, en: string, ur: string): Say => ({ ar, en, ur });
export const QUICK_ORDERS: Readonly<Record<string, Quick>> = {
  CV_ONE_LANGUAGE: { gets: s("سيرة بلغة واحدة في نسختين، مصممة ولمواقع التوظيف، وتعديل واحد", "One CV in one language in two copies, designed and for job sites, and one revision", "ایک زبان میں سی وی کی دو نقول، ڈیزائن شدہ اور ملازمت کی سائٹس کے لیے، اور ایک ترمیم"), bring: s("سيرتك الحالية وإعلان الوظيفة إن وُجد", "your current CV, and the job advert if you have one", "اپنی موجودہ سی وی، اور ملازمت کا اشتہار اگر ہو") },
  DECK_SMALL: { gets: s("عرض PowerPoint من 5 إلى 7 شرائح، وجولة تعديل واحدة", "A PowerPoint deck of 5 to 7 slides, and one revision round", "5 سے 7 سلائیڈز کی PowerPoint پریزنٹیشن، اور ایک بار ترمیم"), bring: s("محتوى العرض وصورك", "the deck's content and your pictures", "پریزنٹیشن کا مواد اور تصاویر") },
  INVOICES_TO_EXCEL_30: { gets: s("جدول Excel واحد حتى 30 سطراً، من 5 صفحات مطبوعة على الأكثر، وجولة تعديل واحدة", "One Excel table of up to 30 rows, from 5 printed pages at most, and one revision round", "زیادہ سے زیادہ 5 چھپے صفحات سے 30 سطروں تک کا ایک Excel جدول، اور ایک بار ترمیم"), bring: s("أوراقك", "your papers", "اپنے کاغذات") },
  PRODUCT_PICTURE_ONE: { gets: s("3 صور لمنتج واحد، وجولتا تعديل", "3 pictures of one product, and two revision rounds", "ایک پروڈکٹ کی 3 تصاویر، اور دو بار ترمیم"), bring: s("صور المنتج وسعره", "the product's photos and price", "پروڈکٹ کی تصاویر اور قیمت") },
  VIDEO_AD_ONE: { gets: s("فيديو واحد من 13 إلى 15 ثانية بثلاث نسخ، ومعه نص المنشور، وجولة تعديل واحدة", "One video of 13 to 15 seconds in three versions, with its caption, and one revision round", "13 سے 15 سیکنڈ کی ایک ویڈیو تین نسخوں میں، پوسٹ کے متن کے ساتھ، اور ایک بار ترمیم"), bring: s("صورك والسعر وطريقة الطلب", "your photos, the price and how to order", "اپنی تصاویر، قیمت اور آرڈر کا طریقہ") },
  MENU_TWO_SIDES: { gets: s("منيو من وجهين حتى 30 صنفاً، للطباعة والجوال، وجولتا تعديل", "A two-sided menu of up to 30 dishes, for print and phone, and two revision rounds", "30 کھانوں تک کا دو طرفہ مینو، پرنٹ اور موبائل کے لیے، اور دو بار ترمیم"), bring: s("أصنافك وأسعارك وصورك", "your dishes, prices and photos", "اپنے کھانے، قیمتیں اور تصاویر") },
};
export const quickOrder = (id: string | null | undefined): Quick | null => (id && Object.hasOwn(QUICK_ORDERS, id) ? QUICK_ORDERS[id] : null);

export const QUICK_WORDS = {
  ar: { firstOnly: (now: string, then: string) => `سعر ${now} لأول فيديو لمحلك، والفيديو التالي ${then}.`, gets: "تستلم", when: "الموعد", pay: "الدفع", payLine: (price: string) => `${price}، بتحويل بنكي. نرسل لك بيانات التحويل خلال يوم عمل واحد، ولا تدفع شيئاً قبلها.`,
    agree: "بإرسال الطلب توافق على هذا النطاق والسعر. وإن لم تحوّل المبلغ فلا شيء عليك.", after: "لم تدفع شيئاً بعد. وإن لم تحوّل المبلغ فلا شيء عليك.",
    steps: (bring: string, price: string | null) => ["نؤكد طلبك ونرسل لك بيانات التحويل خلال يوم عمل واحد.", `تحوّل ${price ?? "المبلغ"}، وترسل ${bring} رداً على رسالتنا. لا تحوّل شيئاً قبلها.`],
    begin: "نبدأ حين يصل المبلغ وما طلبناه منك كاملاً، وتستلم خلال المدة المكتوبة أعلاه.", larger: "الخيار الأكبر في هذه الصفحة نكتب لك نطاقه أولاً.", names: ["تطلب بضغطة", "نؤكد وترسل المبلغ", "تستلم عملك"],
    written: "طلبك وهذه الرسالة هما الاتفاق المكتوب على النطاق والسعر والمدة. لا تدفع شيئاً قبل أن تصلك بيانات التحويل، وإن لم تحوّل فلا شيء عليك. ويعود المبلغ كاملاً قبل بدء التنفيذ." },
  en: { firstOnly: (now: string, then: string) => `${now} is for your shop's first video; the next one is ${then}.`, gets: "You receive", when: "When", pay: "Payment", payLine: (price: string) => `${price}, by bank transfer. We send you the transfer details within one business day; pay nothing before that.`,
    agree: "By sending the order you agree to this scope and price. If you do not transfer the amount, you owe nothing.", after: "You have paid nothing yet. If you do not transfer the amount, you owe nothing.",
    steps: (bring: string, price: string | null) => ["We confirm your order and send you the transfer details within one business day.", `You transfer ${price ?? "the amount"} and send ${bring} as a reply to our message. Transfer nothing before it.`],
    begin: "We start when the amount and all we asked you for have arrived, and you receive it in the time written above.", larger: "For the larger choice on this page we write you its scope first.", names: ["You order in one step", "We confirm, you transfer", "You receive your work"],
    written: "Your order and this message are the written agreement on the scope, the price and the time. Pay nothing before the transfer details reach you, and if you do not transfer you owe nothing. The amount is returned in full before the work starts." },
  ur: { firstOnly: (now: string, then: string) => `${now} آپ کی دکان کی پہلی ویڈیو کے لیے ہے، اگلی ${then} میں۔`, gets: "آپ کو ملتا ہے", when: "وقت", pay: "ادائیگی", payLine: (price: string) => `${price}، بینک ٹرانسفر سے۔ ہم ایک کاروباری دن میں ٹرانسفر کی تفصیل بھیجتے ہیں، اس سے پہلے کچھ ادا نہ کریں۔`,
    agree: "آرڈر بھیج کر آپ اس دائرے اور قیمت سے اتفاق کرتے ہیں۔ رقم منتقل نہ کریں تو آپ پر کچھ واجب نہیں۔", after: "آپ نے ابھی کچھ ادا نہیں کیا۔ رقم منتقل نہ کریں تو آپ پر کچھ واجب نہیں۔",
    steps: (bring: string, price: string | null) => ["ہم آپ کے آرڈر کی تصدیق کرتے ہیں اور ایک کاروباری دن میں ٹرانسفر کی تفصیل بھیجتے ہیں۔", `آپ ${price ?? "رقم"} منتقل کرتے ہیں اور ہمارے پیغام کے جواب میں ${bring} بھیجتے ہیں۔ اس سے پہلے کچھ منتقل نہ کریں۔`],
    begin: "رقم اور مانگی گئی چیزیں پوری پہنچنے پر کام شروع ہوتا ہے، اور آپ کو اوپر لکھی مدت میں ملتا ہے۔", larger: "اس صفحے کے بڑے انتخاب کا دائرہ ہم پہلے لکھ کر دیتے ہیں۔", names: ["ایک قدم میں آرڈر", "ہم تصدیق، آپ ٹرانسفر", "آپ کو کام ملتا ہے"],
    written: "آپ کا آرڈر اور یہ پیغام دائرے، قیمت اور مدت پر تحریری اتفاق ہیں۔ ٹرانسفر کی تفصیل پہنچنے سے پہلے کچھ ادا نہ کریں، اور منتقل نہ کریں تو آپ پر کچھ واجب نہیں۔ کام شروع ہونے سے پہلے پوری رقم واپس ہوتی ہے۔" },
} as const;
