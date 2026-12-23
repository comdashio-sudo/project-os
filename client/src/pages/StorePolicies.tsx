import { LanguageToggle } from "@/components/LanguageToggle";
import { DirectionProvider } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { useDropFirstPaint } from "@/components/store/firstPaint";
import { PAYMENT } from "@shared/storeMarketing";
import React from "react";
import { Link } from "wouter";
import "./Products.store.css";
import "@/components/store/liveShift.css";

// The store's policies in one public page: who sells, prices and VAT, refunds and privacy (Moyasar reviews these, and how to reach the seller, before it
// enables live payments). The wording is the owner's, approved on 2026-12-23 («نعم حط موافقتي على السياسة»): a change of meaning goes back to him.
// What describes card payment (the payment section, the price held for 30 minutes, refunds to the same card) shows only once the store takes card payments
// (PAYMENT.online in shared/storeMarketing.ts), so the page never promises what the store does not do yet.
// The seller's name, registration, VAT number and contact come from his own settings on the server (storeCommerce.seller); one he has not set reads
// «not published yet», never a made-up value. The page is drawn at build time with the store (client/src/ssr/storeEntry.tsx); the details arrive live.
type Item = string | { text: string; card: true };
type Section = { title: string; items: Item[]; card?: true };
const card = (text: string) => ({ text, card: true as const });
const text = (item: Item) => (typeof item === "string" ? item : item.text);
const shown = (item: Item | Section) => !(typeof item === "object" && item.card) || PAYMENT.online;

export default function StorePolicies() {
  const { language } = useLanguage();
  useDropFirstPaint();
  const seller = trpc.storeCommerce.seller.useQuery(undefined, { staleTime: 300_000 });
  const s = seller.data;
  const t = pickLanguage(language, {
    ar: { home: "الصفحة الرئيسية", title: "سياسات المتجر", lede: "الشراء والدفع والاسترداد والخصوصية في متجر داشيو.", unset: "لم يُنشر بعد", seller: "البائع", cr: "السجل التجاري", vat: "الرقم الضريبي", email: "البريد", phone: "الهاتف", store: "العودة إلى المتجر", failed: "تعذّرت قراءة بيانات البائع الآن. حدّث الصفحة.",
      sections: [
        { title: "الأسعار والضريبة", items: ["كل سعر في المتجر يظهر قبل ضريبة القيمة المضافة 15% ومعها، ويُعرض المجموع شاملاً الضريبة قبل الدفع.", card("السعر الذي تدفعه هو ما يحسبه الخادم لحظة الضغط على «ادفع»، ويبقى ثابتاً لهذا الطلب 30 دقيقة.")] },
        { card: true, title: "الدفع", items: ["الدفع بالبطاقة (مدى، Visa، Mastercard) يتم في نموذج بوابة الدفع Moyasar نفسه، ولا تمر بيانات بطاقتك على خوادمنا ولا نحفظها.", "يُفتح المنتج في حسابك فور تأكيد بوابة الدفع، لا قبل ذلك."] },
        { title: "الاسترداد", items: ["إن لم تستعمل الأداة ولم تنزّل أي ملف منها خلال سبعة أيام من الشراء، نردّ المبلغ كاملاً عند طلبك.", "بعد أول استعمال، ولو ملفاً واحداً أو سحباً واحداً من الحصة، لا يُستردّ المبلغ، إلا إن تعطلت الخدمة من جانبنا فنردّ ما يقابل المدة المتبقية.", "الاشتراك الشهري لا يُجدَّد تلقائياً، ولا يُخصم منك شيء بعد دفعتك؛ تجدّده أنت بدفعة جديدة إن أردت. والمدة المدفوعة تبقى لك حتى نهايتها، ولا يُردّ ما بقي منها إلا في الحالتين أعلاه: سبعة أيام دون أي استعمال، أو تعطل الخدمة من جانبنا.", "الخدمات التي ننفذها لك (تحديث جدول P6 ولوحة Power BI ودراسة الجدوى والأتمتة): نردّ المبلغ كاملاً قبل بدء التنفيذ، ولا استرداد بعده إلا إن كان الخلل منا. ويبدأ التنفيذ حين نؤكد لك كتابةً أننا استلمنا ملفاتك وبدأنا العمل، ونسجّل وقت ذلك.", "إن خُصم المبلغ مرتين للطلب نفسه نردّ الخصم الزائد كاملاً بعد التحقق، دون أن تطلب ذلك.", card("يُردّ المبلغ إلى البطاقة نفسها، ومدة ظهوره في حسابك يحددها البنك المصدر لها."), "اطلب الاسترداد من البريد أدناه، ونردّ بقرار مكتوب خلال يوم عمل واحد."] },
        { title: "الخصوصية", items: ["نجمع ما يلزم لتقديم الخدمة فقط: بريدك للدخول، ورقم جوالك لتجربة واحدة لكل شخص، والملفات التي ترفعها لتعالجها الأداة.", "لا نرسل لك عروضاً إلا إن اخترت ذلك بنفسك، ويمكنك الإلغاء بضغطة من أي رسالة.", "لا نبيع بياناتك، ولا نشاركها إلا مع مزودي الخدمة اللازمين لتشغيلها (الاستضافة والبريد وبوابة الدفع)."] },
      ] as Section[] },
    en: { home: "Home", title: "Store policies", lede: "Buying, paying, refunds and privacy in the DASHIO store.", unset: "Not published yet", seller: "Seller", cr: "Commercial registration", vat: "VAT number", email: "E-mail", phone: "Phone", store: "Back to the store", failed: "The seller's details could not be read now. Refresh the page.",
      sections: [
        { title: "Prices and VAT", items: ["Every price in the store is shown before and with the 15% VAT, and the total including VAT is shown before you pay.", card("What you pay is what the server computes when you press «Pay», and it stays fixed for that order for 30 minutes.")] },
        { card: true, title: "Payment", items: ["Card payments (mada, Visa, Mastercard) happen in the payment gateway Moyasar's own form; your card details never pass through or stay on our servers.", "The product opens in your account as soon as the payment gateway confirms the payment, not before."] },
        { title: "Refunds", items: ["If you haven't used the tool or downloaded any file from it within seven days of the purchase, we refund the full amount on request.", "After the first use, even a single file or a single draw on your quota, the amount is not refundable, unless the service fails on our side; then we refund the remaining period.", "A monthly subscription does not renew by itself, and nothing is charged after your payment; you renew it with a new payment if you wish. The paid period stays yours to its end, and what is left of it is not refunded except in the two cases above: seven days with no use at all, or the service failing on our side.", "Services we do for you (a P6 schedule update, a Power BI dashboard, a feasibility study, an automation): a full refund before the work starts, none after it unless the fault is ours. The work starts when we confirm to you in writing that we received your files and began, and we record that time.", "If the same order is charged twice, we refund the extra charge in full once verified, without you having to ask.", card("Refunds go back to the card that paid; how long they take to appear is set by the bank that issued it."), "Ask for a refund at the e-mail below; we answer with a written decision within one business day."] },
        { title: "Privacy", items: ["We collect only what the service needs: your e-mail to sign in, your mobile number for one trial per person, and the files you upload for the tool to process.", "We send you offers only if you chose to receive them, and every message lets you stop them in one click.", "We don't sell your data, and we share it only with the providers the service needs to run (hosting, e-mail and the payment gateway)."] },
      ] as Section[] },
    ur: { home: "ہوم", title: "اسٹور کی پالیسیاں", lede: "داشیو اسٹور میں خریداری، ادائیگی، رقم کی واپسی اور رازداری۔", unset: "ابھی شائع نہیں ہوا", seller: "فروخت کنندہ", cr: "کمرشل رجسٹریشن", vat: "ٹیکس نمبر", email: "ای میل", phone: "فون", store: "اسٹور پر واپس", failed: "فروخت کنندہ کی تفصیلات ابھی نہیں پڑھی جا سکیں۔ صفحہ ریفریش کریں۔",
      sections: [
        { title: "قیمتیں اور ٹیکس", items: ["اسٹور میں ہر قیمت 15% ٹیکس سے پہلے اور ٹیکس سمیت دکھائی جاتی ہے، اور ادائیگی سے پہلے کل رقم ٹیکس سمیت دکھائی جاتی ہے۔", card("آپ وہی رقم ادا کرتے ہیں جو «ادائیگی» دبانے کے وقت سرور حساب کرتا ہے، اور یہ اس آرڈر کے لیے 30 منٹ تک برقرار رہتی ہے۔")] },
        { card: true, title: "ادائیگی", items: ["کارڈ سے ادائیگی (مدی، Visa، Mastercard) ادائیگی گیٹ وے Moyasar کے اپنے فارم میں ہوتی ہے؛ آپ کے کارڈ کی تفصیلات ہمارے سرورز سے نہیں گزرتیں اور نہ محفوظ ہوتی ہیں۔", "ادائیگی گیٹ وے کی تصدیق ہوتے ہی پروڈکٹ آپ کے اکاؤنٹ میں کھل جاتی ہے، اس سے پہلے نہیں۔"] },
        { title: "رقم کی واپسی", items: ["اگر آپ نے خریداری کے سات دن کے اندر ٹول استعمال نہیں کیا اور کوئی فائل ڈاؤن لوڈ نہیں کی تو درخواست پر پوری رقم واپس کی جاتی ہے۔", "پہلے استعمال کے بعد، چاہے ایک فائل ہو یا کوٹے سے ایک بار استعمال، رقم واپس نہیں ہوتی، سوائے اس کے کہ سروس ہماری طرف سے بند ہو جائے، تب باقی مدت کی رقم واپس ہوتی ہے۔", "ماہانہ سبسکرپشن خود بخود تجدید نہیں ہوتی، اور آپ کی ادائیگی کے بعد کچھ نہیں کٹتا؛ چاہیں تو نئی ادائیگی سے تجدید کریں۔ ادا شدہ مدت اپنے اختتام تک آپ کی رہتی ہے، اور اس کا باقی حصہ واپس نہیں ہوتا سوائے اوپر کی دو صورتوں کے: سات دن بغیر کسی استعمال کے، یا سروس کا ہماری طرف سے بند ہونا۔", "وہ خدمات جو ہم آپ کے لیے انجام دیتے ہیں (P6 شیڈول اپ ڈیٹ، Power BI ڈیش بورڈ، فزیبلٹی اسٹڈی، آٹومیشن): کام شروع ہونے سے پہلے پوری رقم واپس، اس کے بعد نہیں سوائے اس کے کہ غلطی ہماری ہو۔ کام تب شروع ہوتا ہے جب ہم آپ کو تحریری طور پر بتائیں کہ آپ کی فائلیں مل گئیں اور کام شروع ہو گیا، اور ہم اس کا وقت درج کرتے ہیں۔", "اگر ایک ہی آرڈر کی رقم دو بار کٹ جائے تو تصدیق کے بعد اضافی رقم پوری واپس کی جاتی ہے، آپ کے کہے بغیر۔", card("رقم اسی کارڈ پر واپس جاتی ہے؛ اکاؤنٹ میں ظاہر ہونے کا وقت کارڈ جاری کرنے والا بینک طے کرتا ہے۔"), "واپسی کی درخواست نیچے دی گئی ای میل پر بھیجیں؛ ہم ایک کاروباری دن میں تحریری فیصلہ دیتے ہیں۔"] },
        { title: "رازداری", items: ["ہم صرف وہی جمع کرتے ہیں جو سروس کو چاہیے: سائن ان کے لیے آپ کی ای میل، ہر شخص کی ایک آزمائش کے لیے موبائل نمبر، اور وہ فائلیں جو آپ ٹول کے لیے اپ لوڈ کرتے ہیں۔", "ہم آپ کو پیشکشیں صرف تب بھیجتے ہیں جب آپ خود چنیں، اور ہر پیغام میں ایک کلک سے انہیں روکا جا سکتا ہے۔", "ہم آپ کا ڈیٹا نہیں بیچتے، اور صرف سروس چلانے کے لیے ضروری فراہم کنندگان (ہوسٹنگ، ای میل اور ادائیگی گیٹ وے) کے ساتھ شیئر کرتے ہیں۔"] },
      ] as Section[] },
  });
  const failed = seller.isError;
  // while the details are on their way (and in the copy drawn at build time) a quiet bar holds the place, not «not published yet»
  const fact = (label: string, value: string | null | undefined) => (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-1">
      <dt style={{ color: "var(--sl-mute)" }}>{label}</dt>
      {seller.isSuccess ? <dd dir="auto" className="font-semibold" data-unset={value ? undefined : ""}>{value ?? t.unset}</dd> : <dd aria-hidden="true" data-pending style={{ width: 140, height: 14, borderRadius: 8, background: "var(--sl-plane)" }} />}
    </div>
  );
  return (
    <DirectionProvider direction="a">
      <main className="store-live min-h-screen">
        <header className="sl-top"><div className="sl-wrap">
          <Link href="/" aria-label={t.home} className="sl-brand"><img src="/brand/icon-primary.svg" alt="" width={36} height={36} /><span dir="ltr">Dashio</span></Link>
          <div className="sl-actions"><LanguageToggle dark /></div>
        </div></header>
        <div className="sl-wrap" style={{ maxWidth: 820, paddingBlock: "clamp(32px,6vw,72px) 96px" }}>
          <h1 className="sl-h2">{t.title}</h1>
          <p className="sl-h2-line">{t.lede}</p>
          <div className="flex flex-col gap-4" style={{ marginTop: 28 }}>
            <section data-seller aria-label={t.seller} className="flex flex-col gap-3 rounded-2xl p-5" style={{ background: "var(--sl-deep)", border: "1px solid var(--sl-line)" }}>
              {failed ? <p role="alert" style={{ color: "var(--sl-alert)" }}>{t.failed}</p> : null}
              <dl className="flex flex-col gap-2 text-[15px]">{fact(t.seller, s?.name)}{fact(t.cr, s?.cr)}{fact(t.vat, s?.vat)}{fact(t.email, s?.email)}{fact(t.phone, s?.phone)}</dl>
            </section>
            {t.sections.filter(shown).map(section => (
              <section key={section.title} data-policy className="flex flex-col gap-2 rounded-2xl p-5" style={{ background: "var(--sl-deep)", border: "1px solid var(--sl-line)" }}>
                <h2 className="text-lg font-bold">{section.title}</h2>
                <ul className="flex list-disc flex-col gap-1.5 ps-5 text-[15px] leading-7" style={{ color: "var(--sl-soft)" }}>{section.items.filter(shown).map(item => <li key={text(item)}>{text(item)}</li>)}</ul>
              </section>
            ))}
          </div>
          <p style={{ marginTop: 28 }}><Link href="/products" className="sl-btn sl-btn-ghost" data-cta="back-to-store">{t.store}</Link></p>
        </div>
      </main>
    </DirectionProvider>
  );
}
