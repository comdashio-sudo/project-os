// The assistant's written answers to the common questions, in one place: the page (/assistant) and the reply to a private message (shared/messageReply.ts) say the same words.
import type { AnswerId } from "./salesAssistant";

export const ASSISTANT_ANSWERS: Readonly<Record<"ar" | "en" | "ur", Readonly<Record<AnswerId, string>>>> = {
  ar: {
    hello: "أهلاً بك. ماذا تريد أن ننجز لك؟", thanks: "على الرحب. إن احتجت شيئاً آخر فاكتبه هنا.",
    price: "لكل خدمة سعر مكتوب شامل الضريبة، تراه قبل أن تطلب. قل لي ماذا تحتاج لأريك سعره.",
    pay: "لا تدفع شيئاً الآن. نكتب لك النطاق والسعر والموعد، وبعد أن توافق كتابةً ونؤكد طلبك تدفع بتحويل بنكي. لا نعطي رقم حساب في هذه المحادثة.",
    refund: "يعود المبلغ كاملاً قبل بدء التنفيذ، ولا استرداد بعده إلا إن كان الخلل منا.", time: "من يوم عمل واحد إلى عشرة حسب الخدمة والسرعة، تُحسب من وصول الدفع وملفاتك كاملة.",
    privacy: "نأخذ ما يلزم لتنفيذ طلبك فقط، ولا نبيع بياناتك. وتكفينا عينة بلا أسماء حساسة لنبدأ.", free: "لا تدفع شيئاً حتى توافق على سعر مكتوب، وتجربة أدواتنا المفتوحة مجانية. قل لي ماذا تحتاج.", discount: "الأسعار المكتوبة هي المعتمدة، ولا أستطيع تغييرها ولا الوعد بخصم.",
    human: "اترك اسمك وبريدك هنا، ونرد عليك خلال يوم عمل واحد.", bot: "أنا مساعد آلي، ولست شخصاً. أختار لك من خدماتنا المكتوبة، وطلبك نقرؤه نحن.",
    samples: "لكل خدمة نموذج ببيانات مختلقة. قل لي ماذا تحتاج لأفتح لك نموذجه.", revisions: "مع كل خدمة جولتا تعديل ضمن النطاق المكتوب.", files: "لا ترفع شيئاً الآن. ترسل ملفاتك رداً على رسالتنا بعد أن نتفق على النطاق.",
    order: "لا أرى الطلبات من هنا. اترك بريدك واكتب متى أرسلت طلبك، ونرد عليك خلال يوم عمل واحد.",
  },
  en: {
    hello: "Welcome. What do you want done?", thanks: "You are welcome. If you need anything else, write it here.",
    price: "Every service has a written price with VAT, which you see before you order. Tell me what you need and I show you its price.",
    pay: "You pay nothing now. We write you the scope, the price and the date, and once you agree in writing and we confirm your order you pay by bank transfer. We never give an account number in this chat.",
    refund: "The full amount comes back before the work starts, and none after it unless the fault is ours.", time: "One to ten working days, by service and speed, counted from when your payment and all your files have arrived.",
    privacy: "We take only what your order needs, and we do not sell your data. A sample without sensitive names is enough to start.", free: "You pay nothing until you agree to a written price, and our open tools are free to try. Tell me what you need.", discount: "The written prices are the approved ones. I cannot change them or promise a discount.",
    human: "Leave your name and e-mail here, and we answer within one business day.", bot: "I am an automatic assistant, not a person. I pick from our written services, and we read your order ourselves.",
    samples: "Every service has a sample on made-up data. Tell me what you need and I open its sample.", revisions: "Every service comes with two revision rounds within the written scope.", files: "Nothing to upload now. You send your files as a reply to our e-mail once we agree on the scope.",
    order: "I cannot see orders from here. Leave your e-mail and write when you sent your order, and we answer within one business day.",
  },
  ur: {
    hello: "خوش آمدید۔ آپ کیا کروانا چاہتے ہیں؟", thanks: "خوشی ہوئی۔ کچھ اور چاہیے تو یہاں لکھیں۔",
    price: "ہر سروس کی قیمت ٹیکس سمیت لکھی ہے، جو آپ آرڈر سے پہلے دیکھتے ہیں۔ بتائیں کیا چاہیے، میں قیمت دکھاتا ہوں۔",
    pay: "ابھی کچھ ادا نہ کریں۔ ہم دائرہ، قیمت اور تاریخ لکھ کر دیتے ہیں، اور آپ کی تحریری منظوری اور ہماری آرڈر کی تصدیق کے بعد بینک ٹرانسفر سے ادائیگی ہوتی ہے۔ اس چیٹ میں ہم اکاؤنٹ نمبر نہیں دیتے۔",
    refund: "کام شروع ہونے سے پہلے پوری رقم واپس، اس کے بعد نہیں سوائے اس کے کہ غلطی ہماری ہو۔", time: "سروس اور رفتار کے مطابق ایک سے دس کاروباری دن، ادائیگی اور تمام فائلیں پہنچنے سے۔",
    privacy: "ہم صرف وہی لیتے ہیں جو آپ کے آرڈر کو چاہیے، اور آپ کا ڈیٹا نہیں بیچتے۔ شروع کے لیے حساس ناموں کے بغیر نمونہ کافی ہے۔", free: "لکھی ہوئی قیمت منظور کرنے تک کچھ ادا نہیں کرنا، اور ہمارے کھلے ٹولز آزمانا مفت ہے۔ بتائیں کیا چاہیے۔", discount: "لکھی ہوئی قیمتیں ہی منظور شدہ ہیں۔ میں انہیں بدل نہیں سکتا اور نہ رعایت کا وعدہ کر سکتا ہوں۔",
    human: "اپنا نام اور ای میل یہاں چھوڑیں، ہم ایک کاروباری دن میں جواب دیتے ہیں۔", bot: "میں خودکار معاون ہوں، کوئی شخص نہیں۔ میں ہماری لکھی خدمات میں سے چنتا ہوں، اور آپ کا آرڈر ہم خود پڑھتے ہیں۔",
    samples: "ہر سروس کا فرضی ڈیٹا پر نمونہ ہے۔ بتائیں کیا چاہیے، میں اس کا نمونہ کھولتا ہوں۔", revisions: "ہر سروس کے ساتھ لکھے ہوئے دائرے میں دو بار ترمیم ہے۔", files: "ابھی کچھ اپ لوڈ نہ کریں۔ دائرہ طے ہونے کے بعد فائلیں ہماری ای میل کے جواب میں بھیجتے ہیں۔",
    order: "میں یہاں سے آرڈر نہیں دیکھ سکتا۔ اپنی ای میل چھوڑیں اور لکھیں آرڈر کب بھیجا تھا، ہم ایک کاروباری دن میں جواب دیتے ہیں۔",
  },
};
