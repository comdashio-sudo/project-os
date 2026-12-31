// A ready tool sold once by bank transfer (coordinator, 2026-12-31: Menu Profit first, after quality passed it). Its page says in three lines how the full version is
// bought today: leave an e-mail, receive the transfer details, and the version opens in the account of that e-mail once the transfer is recorded (/store-admin). No bank
// account is shown here, nothing opens by itself, and the page never speaks of a subscription: it is paid once. Its own file, so only the product page loads it.
import { STORE_CONTACT } from "./contact";

export const ONCE_BY_TRANSFER: readonly string[] = ["MENU_PROFIT"];
type Lang = "ar" | "en" | "ur";
export const ONCE_WORDS: Readonly<Record<Lang, { buy: string; fact: string; trial: string; title: string; steps: readonly string[]; form: string; pay: string }>> = {
  ar: {
    buy: "اطلب النسخة الكاملة", fact: "النسخة الكاملة تدفعها مرة واحدة",
    trial: "تفتح الأداة في متصفحك فوراً على أرقام مثال، بلا تسجيل ولا بطاقة ولا مدة محددة. اكتب أرقامك مكانها وترى نتيجتك، وتبقى أرقامك على جهازك. ملفات Excel والحفظ والطباعة وما زاد على خمسة أطباق في النسخة الكاملة. التحليل قواعد وإحصاءات واضحة، وليس نموذج ذكاء اصطناعي لغوياً.",
    title: "كيف تأخذ النسخة الكاملة",
    steps: ["اترك اسمك وبريدك هنا، ولا تدفع شيئاً الآن.", "نكتب لك خلال يوم عمل واحد، ونرسل المبلغ شاملاً الضريبة وبيانات التحويل البنكي.", "حين نسجّل وصول تحويلك تُفتح النسخة الكاملة في حسابك. تنشئ الحساب مجاناً في المتجر بالبريد نفسه."],
    form: `اترك اسمك وبريدك، أو راسلنا على TikTok ${STORE_CONTACT.inText}.`,
    pay: "بتحويل بنكي مرة واحدة. اترك بريدك في هذه الصفحة، ونرسل لك المبلغ وبيانات التحويل خلال يوم عمل واحد. لا يُفتح شيء قبل أن نسجّل وصول التحويل.",
  },
  en: {
    buy: "Ask for the full version", fact: "The full version is paid once",
    trial: "The tool opens in your browser straight away on example figures, with no sign-up, no card and no time limit. Type your own figures in their place and see your result; they stay on your device. Excel files, saving, printing and more than five dishes are in the full version. The analysis is clear rules and statistics, not a language AI model.",
    title: "How to get the full version",
    steps: ["Leave your name and e-mail here, and pay nothing now.", "We write to you within one business day with the amount including VAT and the bank transfer details.", "Once we record that your transfer arrived, the full version opens in your account. You make the account in the store, free, with the same e-mail."],
    form: `Leave your name and e-mail, or message us on TikTok ${STORE_CONTACT.inText}.`,
    pay: "By one bank transfer. Leave your e-mail on this page and we send you the amount and the transfer details within one business day. Nothing opens before we record that the transfer arrived.",
  },
  ur: {
    buy: "مکمل ورژن منگوائیں", fact: "مکمل ورژن کی ادائیگی ایک بار",
    trial: "ٹول فوراً آپ کے براؤزر میں مثالی اعداد پر کھلتا ہے، بغیر سائن اپ، کارڈ یا وقت کی حد کے۔ ان کی جگہ اپنے اعداد لکھیں اور اپنا نتیجہ دیکھیں؛ آپ کے اعداد آپ کے آلے پر رہتے ہیں۔ Excel فائلیں، محفوظ کرنا، پرنٹ اور پانچ سے زیادہ ڈشیں مکمل ورژن میں ہیں۔ تجزیہ واضح اصولوں اور شماریات سے ہوتا ہے، یہ لسانی AI ماڈل نہیں۔",
    title: "مکمل ورژن کیسے لیں",
    steps: ["یہاں اپنا نام اور ای میل چھوڑیں، ابھی کچھ ادا نہ کریں۔", "ہم ایک کاروباری دن میں ٹیکس سمیت رقم اور بینک ٹرانسفر کی تفصیل لکھ کر بھیجتے ہیں۔", "ٹرانسفر پہنچنے کا اندراج ہوتے ہی مکمل ورژن آپ کے اکاؤنٹ میں کھل جاتا ہے۔ اکاؤنٹ اسٹور میں اسی ای میل سے مفت بنتا ہے۔"],
    form: `اپنا نام اور ای میل چھوڑیں، یا TikTok ${STORE_CONTACT.inText} پر پیغام بھیجیں۔`,
    pay: "ایک بار بینک ٹرانسفر سے۔ اس صفحے پر اپنا ای میل چھوڑیں، ہم ایک کاروباری دن میں رقم اور ٹرانسفر کی تفصیل بھیجتے ہیں۔ ٹرانسفر پہنچنے کے اندراج سے پہلے کچھ نہیں کھلتا۔",
  },
};
