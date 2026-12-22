import { Card, DirectionProvider } from "@/components/ds";
import { PageTitle } from "@/components/pageFrame";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import React from "react";
import { Link } from "wouter";
import "./Products.store.css";

// The store's policies in one public page (Moyasar reviews the seller, the prices, the refund policy and how to reach us before it enables live payments).
// DRAFT for the owner's approval (2026-12-23): the wording is his to approve before this page reaches production. The seller's name, registration, VAT
// number and contact come from his own settings on the server (storeCommerce.seller); a value he has not set reads «not published yet», never a made-up one.
type Section = { title: string; items: string[] };
export default function StorePolicies() {
  const { language } = useLanguage();
  const seller = trpc.storeCommerce.seller.useQuery(undefined, { staleTime: 300_000 });
  const s = seller.data;
  const t = pickLanguage(language, {
    ar: { title: "سياسات المتجر", lede: "الشراء والدفع والاسترداد والخصوصية في متجر داشيو.", unset: "لم يُنشر بعد", seller: "البائع", cr: "السجل التجاري", vat: "الرقم الضريبي", email: "البريد", phone: "الهاتف", store: "العودة إلى المتجر", failed: "تعذّرت قراءة بيانات البائع الآن. حدّث الصفحة.",
      sections: [
        { title: "الأسعار والضريبة", items: ["كل سعر في المتجر يظهر قبل ضريبة القيمة المضافة 15% ومعها، ويُعرض المجموع شاملاً الضريبة قبل الدفع.", "السعر الذي تدفعه هو ما يحسبه الخادم لحظة الضغط على «ادفع»، ويبقى ثابتاً لهذا الطلب 30 دقيقة."] },
        { title: "الدفع", items: ["الدفع بالبطاقة (مدى، Visa، Mastercard) يتم في نموذج بوابة الدفع Moyasar نفسه، ولا تمر بيانات بطاقتك على خوادمنا ولا نحفظها.", "يُفتح المنتج في حسابك فور تأكيد بوابة الدفع، لا قبل ذلك."] },
        { title: "الاسترداد", items: ["إن لم تستعمل الأداة ولم تنزّل أي ملف منها خلال سبعة أيام من الشراء، نردّ المبلغ كاملاً عند طلبك.", "بعد الاستعمال لا يُستردّ المبلغ عن المدة الجارية، إلا إن تعطلت الخدمة من جانبنا فنردّ ما يقابل المدة المتبقية.", "إن خُصم المبلغ مرتين للطلب نفسه نردّ الخصم الزائد كاملاً بعد التحقق، دون أن تطلب ذلك.", "يُردّ المبلغ إلى البطاقة نفسها، ومدة ظهوره في حسابك يحددها البنك المصدر لها.", "اطلب الاسترداد من البريد أدناه، ونردّ بقرار مكتوب خلال خمسة أيام عمل."] },
        { title: "الخصوصية", items: ["نجمع ما يلزم لتقديم الخدمة فقط: بريدك للدخول، ورقم جوالك لتجربة واحدة لكل شخص، والملفات التي ترفعها لتعالجها الأداة.", "لا نرسل لك عروضاً إلا إن اخترت ذلك بنفسك، ويمكنك الإلغاء بضغطة من أي رسالة.", "لا نبيع بياناتك، ولا نشاركها إلا مع مزودي الخدمة اللازمين لتشغيلها (الاستضافة والبريد وبوابة الدفع)."] },
      ] as Section[] },
    en: { title: "Store policies", lede: "Buying, paying, refunds and privacy in the DASHIO store.", unset: "Not published yet", seller: "Seller", cr: "Commercial registration", vat: "VAT number", email: "E-mail", phone: "Phone", store: "Back to the store", failed: "The seller's details could not be read now. Refresh the page.",
      sections: [
        { title: "Prices and VAT", items: ["Every price in the store is shown before and with the 15% VAT, and the total including VAT is shown before you pay.", "What you pay is what the server computes when you press «Pay», and it stays fixed for that order for 30 minutes."] },
        { title: "Payment", items: ["Card payments (mada, Visa, Mastercard) happen in the payment gateway Moyasar's own form; your card details never pass through or stay on our servers.", "The product opens in your account as soon as the payment gateway confirms the payment, not before."] },
        { title: "Refunds", items: ["If you haven't used the tool or downloaded any file from it within seven days of the purchase, we refund the full amount on request.", "After use, the running period is not refundable, unless the service fails on our side; then we refund the remaining period.", "If the same order is charged twice, we refund the extra charge in full once verified, without you having to ask.", "Refunds go back to the card that paid; how long they take to appear is set by the bank that issued it.", "Ask for a refund at the e-mail below; we answer with a written decision within five business days."] },
        { title: "Privacy", items: ["We collect only what the service needs: your e-mail to sign in, your mobile number for one trial per person, and the files you upload for the tool to process.", "We send you offers only if you chose to receive them, and every message lets you stop them in one click.", "We don't sell your data, and we share it only with the providers the service needs to run (hosting, e-mail and the payment gateway)."] },
      ] as Section[] },
    ur: { title: "اسٹور کی پالیسیاں", lede: "داشیو اسٹور میں خریداری، ادائیگی، رقم کی واپسی اور رازداری۔", unset: "ابھی شائع نہیں ہوا", seller: "فروخت کنندہ", cr: "کمرشل رجسٹریشن", vat: "ٹیکس نمبر", email: "ای میل", phone: "فون", store: "اسٹور پر واپس", failed: "فروخت کنندہ کی تفصیلات ابھی نہیں پڑھی جا سکیں۔ صفحہ ریفریش کریں۔",
      sections: [
        { title: "قیمتیں اور ٹیکس", items: ["اسٹور میں ہر قیمت 15% ٹیکس سے پہلے اور ٹیکس سمیت دکھائی جاتی ہے، اور ادائیگی سے پہلے کل رقم ٹیکس سمیت دکھائی جاتی ہے۔", "آپ وہی رقم ادا کرتے ہیں جو «ادائیگی» دبانے کے وقت سرور حساب کرتا ہے، اور یہ اس آرڈر کے لیے 30 منٹ تک برقرار رہتی ہے۔"] },
        { title: "ادائیگی", items: ["کارڈ سے ادائیگی (مدی، Visa، Mastercard) ادائیگی گیٹ وے Moyasar کے اپنے فارم میں ہوتی ہے؛ آپ کے کارڈ کی تفصیلات ہمارے سرورز سے نہیں گزرتیں اور نہ محفوظ ہوتی ہیں۔", "ادائیگی گیٹ وے کی تصدیق ہوتے ہی پروڈکٹ آپ کے اکاؤنٹ میں کھل جاتی ہے، اس سے پہلے نہیں۔"] },
        { title: "رقم کی واپسی", items: ["اگر آپ نے خریداری کے سات دن کے اندر ٹول استعمال نہیں کیا اور کوئی فائل ڈاؤن لوڈ نہیں کی تو درخواست پر پوری رقم واپس کی جاتی ہے۔", "استعمال کے بعد جاری مدت کی رقم واپس نہیں ہوتی، سوائے اس کے کہ سروس ہماری طرف سے بند ہو جائے، تب باقی مدت کی رقم واپس ہوتی ہے۔", "اگر ایک ہی آرڈر کی رقم دو بار کٹ جائے تو تصدیق کے بعد اضافی رقم پوری واپس کی جاتی ہے، آپ کے کہے بغیر۔", "رقم اسی کارڈ پر واپس جاتی ہے؛ اکاؤنٹ میں ظاہر ہونے کا وقت کارڈ جاری کرنے والا بینک طے کرتا ہے۔", "واپسی کی درخواست نیچے دی گئی ای میل پر بھیجیں؛ ہم پانچ کاروباری دنوں میں تحریری فیصلہ دیتے ہیں۔"] },
        { title: "رازداری", items: ["ہم صرف وہی جمع کرتے ہیں جو سروس کو چاہیے: سائن ان کے لیے آپ کی ای میل، ہر شخص کی ایک آزمائش کے لیے موبائل نمبر، اور وہ فائلیں جو آپ ٹول کے لیے اپ لوڈ کرتے ہیں۔", "ہم آپ کو پیشکشیں صرف تب بھیجتے ہیں جب آپ خود چنیں، اور ہر پیغام میں ایک کلک سے انہیں روکا جا سکتا ہے۔", "ہم آپ کا ڈیٹا نہیں بیچتے، اور صرف سروس چلانے کے لیے ضروری فراہم کنندگان (ہوسٹنگ، ای میل اور ادائیگی گیٹ وے) کے ساتھ شیئر کرتے ہیں۔"] },
      ] as Section[] },
  });
  const failed = seller.isError;
  const fact = (label: string, value: string | null | undefined) => <div className="flex justify-between gap-3"><dt className="text-muted-foreground">{label}</dt><dd dir="auto" data-unset={value ? undefined : ""}>{value ?? t.unset}</dd></div>;
  return (
    <DirectionProvider direction="a">
      <main className="store-c flex min-h-screen justify-center bg-background px-4 py-10 text-foreground">
        <div className="flex w-full max-w-2xl flex-col gap-4">
          <PageTitle title={t.title} description={t.lede} />
          <Card as="section" className="flex flex-col gap-2 p-5" data-seller>
            {failed ? <p role="alert" className="text-sm text-destructive">{t.failed}</p> : null}
            <dl className="flex flex-col gap-1 text-sm">{fact(t.seller, s?.name)}{fact(t.cr, s?.cr)}{fact(t.vat, s?.vat)}{fact(t.email, s?.email)}{fact(t.phone, s?.phone)}</dl>
          </Card>
          {t.sections.map(section => (
            <Card as="section" key={section.title} className="flex flex-col gap-2 p-5">
              <h2 className="text-lg font-semibold">{section.title}</h2>
              <ul className="flex list-disc flex-col gap-1 ps-5 text-sm">{section.items.map(item => <li key={item}>{item}</li>)}</ul>
            </Card>
          ))}
          <Link href="/products" className="text-primary underline">{t.store}</Link>
        </div>
      </main>
    </DirectionProvider>
  );
}
