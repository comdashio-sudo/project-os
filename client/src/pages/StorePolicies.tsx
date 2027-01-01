import { LanguageToggle } from "@/components/LanguageToggle";
import { DirectionProvider } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { STORE_CONTACT, STORE_INSTAGRAM, STORE_MAIL } from "@/components/store/contact";
import { StoreTitle } from "@/components/store/LiveStage";
import { useDropFirstPaint } from "@/components/store/firstPaint";
import { usePageSeo } from "@/components/store/pageSeo";
import { PAYMENT } from "@shared/storeMarketing";
import React from "react";
import { StoreWay } from "@/components/store/StoreWay";
import { Link } from "wouter";
import "./Products.store.css";
import "@/components/store/liveShift.css";

// The store's policies in one public page: who sells, prices and VAT, refunds and privacy (Moyasar reviews these, and how to reach the seller, before it
// enables live payments). The wording is the owner's, approved on 2026-12-23 («نعم حط موافقتي على السياسة»): a change of meaning goes back to him.
// What describes card payment (the payment section, the price held for 30 minutes, refunds to the same card) shows only once the store takes card payments
// (PAYMENT.online in shared/storeMarketing.ts), so the page never promises what the store does not do yet.
// The seller's name, registration, VAT number and contact come from his own settings on the server (storeCommerce.seller); one he has not set is left out
// entirely (owner, 2026-12-23 «انشره»: published before the seller's name; no placeholder and no company name until he gives them). The approved way to
// reach the store (its TikTok messages, components/store/contact.ts) always shows. Drawn at build time (scripts/lib/storePages.mjs DRAWN_PAGES).
// Two switches (coordinator 2026-12-23, from Moyasar's terms, article 5 clause 11). The sections of terms of sale, delivery and a reply time for complaints
// are on (POLICY_ADDITIONS_APPROVED): the owner approved the services payment line on 2026-12-24 13:58 («نعم، اعتمد النص») and the rest on 2026-12-24 17:30
// («موافق»). Terms of sale name «the seller above», so that section shows only once the seller's name has arrived from his settings, never beside an empty
// seller. The line that card payment through Moyasar is being activated goes on only when the activation request is sent (MOYASAR_APPLICATION_SENT), never
// before, and gives way to the payment section once cards are on.
export const POLICY_ADDITIONS_APPROVED = true;
export const MOYASAR_APPLICATION_SENT = false;
type Item = string | { text: string; card: true } | { text: string; transfer: boolean };
type Section = { title: string; items: Item[]; card?: true; draft?: true; applying?: true; seller?: true };
const card = (text: string) => ({ text, card: true as const });
const text = (item: Item) => (typeof item === "string" ? item : item.text);
// the services' payment line (owner, 2026-12-25: «نعم، للخدمات فقط» and «وعند تفعيل ميسر الغيه من كل مكان»): a bank transfer only until card payment
// through Moyasar is live; then Moyasar alone. Off with PAYMENT.online (in the drawn page too) or the server's own switch (servicesByTransfer)
const byTransfer = (serverSays: boolean | undefined) => !PAYMENT.online && serverSays !== false;
const transfer = (text: string, viaTransfer: boolean) => ({ text, transfer: viaTransfer });
const shown = (item: Item | Section, sellerNamed = false, viaTransfer = true) => {
  if (typeof item === "object" && "transfer" in item) return item.transfer === viaTransfer;
  if (typeof item === "object" && "draft" in item && item.draft && !POLICY_ADDITIONS_APPROVED) return false;
  if (typeof item === "object" && "seller" in item && item.seller && !sellerNamed) return false;
  if (typeof item === "object" && "applying" in item && item.applying) return MOYASAR_APPLICATION_SENT && !PAYMENT.online;
  return !(typeof item === "object" && item.card) || PAYMENT.online;
};

export default function StorePolicies() {
  const { language } = useLanguage();
  useDropFirstPaint();
  // the tab's title and description in the visitor's language, from the page's own HTML (search words, shared/storeSeo.ts)
  usePageSeo(language);
  const seller = trpc.storeCommerce.seller.useQuery(undefined, { staleTime: 300_000 });
  const s = seller.data;
  const t = pickLanguage(language, {
    ar: { home: "الصفحة الرئيسية", title: "سياسات المتجر", lede: "الشراء والدفع والاسترداد والخصوصية في متجر داشيو.", contact: "التواصل مع المتجر", tiktok: "رسائل تيك توك", failed: "تعذّرت قراءة بقية بيانات التواصل الآن. حدّث الصفحة.", seller: "البائع", cr: "السجل التجاري", vat: "الرقم الضريبي", email: "البريد", phone: "الهاتف", store: "العودة إلى المتجر",
      sections: [
        { title: "الأسعار والضريبة", items: ["كل سعر في المتجر يظهر قبل ضريبة القيمة المضافة 15% ومعها، ويُعرض المجموع شاملاً الضريبة قبل الدفع.", card("السعر الذي تدفعه هو ما يحسبه الخادم لحظة الضغط على «ادفع»، ويبقى ثابتاً لهذا الطلب 30 دقيقة.")] },
        { card: true, title: "الدفع", items: ["الدفع بالبطاقة (مدى، Visa، Mastercard) يتم في نموذج بوابة الدفع Moyasar نفسه، ولا تمر بيانات بطاقتك على خوادمنا ولا نحفظها.", "يُفتح المنتج في حسابك فور تأكيد بوابة الدفع، لا قبل ذلك."] },
        { title: "الاسترداد", items: ["جرّب قبل أن تدفع: الأداة التي تظهر في صفحتها «جرّب» تُجرَّب مجاناً على ملفك أو على مثال جاهز قبل الشراء، فتعرف ما تحصل عليه.", "إن لم تستعمل الأداة ولم تنزّل أي ملف منها خلال سبعة أيام من الشراء، نردّ المبلغ كاملاً عند طلبك.", "بعد أول استعمال، ولو ملفاً واحداً أو سحباً واحداً من الحصة، لا يُستردّ المبلغ، إلا إن تعطلت الخدمة من جانبنا فنردّ ما يقابل المدة المتبقية.", "الاشتراك الشهري لا يُجدَّد تلقائياً، ولا يُخصم منك شيء بعد دفعتك؛ تجدّده أنت بدفعة جديدة إن أردت. والمدة المدفوعة تبقى لك حتى نهايتها، ولا يُردّ ما بقي منها إلا في الحالتين أعلاه: سبعة أيام دون أي استعمال، أو تعطل الخدمة من جانبنا.", "الخدمات التي ننفذها لك (تحديث جدول P6 ولوحة Power BI ودراسة الجدوى والأتمتة): نردّ المبلغ كاملاً قبل بدء التنفيذ، ولا استرداد بعده إلا إن كان الخلل منا. ويبدأ التنفيذ حين نؤكد لك كتابةً أننا استلمنا ملفاتك وبدأنا العمل، ونسجّل وقت ذلك.", "إن خُصم المبلغ مرتين للطلب نفسه نردّ الخصم الزائد كاملاً بعد التحقق، دون أن تطلب ذلك.", card("يُردّ المبلغ إلى البطاقة نفسها، ومدة ظهوره في حسابك يحددها البنك المصدر لها."), "اطلب الاسترداد بالتواصل معنا من الوسائل أعلاه، ونردّ بقرار مكتوب خلال يوم عمل واحد."] },
        { title: "الخصوصية", items: ["نجمع ما يلزم لتقديم الخدمة فقط: بريدك للدخول، ورقم جوالك لتجربة واحدة لكل شخص، والملفات التي ترفعها لتعالجها الأداة.", "لا نرسل لك عروضاً إلا إن اخترت ذلك بنفسك، ويمكنك الإلغاء بضغطة من أي رسالة.", `لا نبيع بياناتك، ولا نشاركها إلا مع مزودي الخدمة اللازمين لتشغيلها (الاستضافة والبريد${PAYMENT.online ? " وبوابة الدفع" : ""}).`] },
            { draft: true, seller: true, title: "شروط البيع", items: ["البائع المذكور أعلاه هو المسؤول عن البيع وخدمة العملاء وحل أي خلاف.", "تشتري بحساب داشيو باسمك، ويظهر الإجمالي شاملاً الضريبة قبل الدفع.", "الاشتراك الشهري لشهر من تاريخ الدفع ولا يتجدد تلقائياً، والمنتج لمرة واحدة بلا تاريخ انتهاء، والاستخدام لصاحب الحساب."] },
      { draft: true, title: "التسليم", items: ["الأدوات الرقمية تُفتح في حسابك فور تأكيد الدفع، ويُذكر ذلك في الفاتورة.", transfer("إلى أن يُفعَّل الدفع عبر ميسر، تُدفع الخدمات المنفّذة بتحويل بنكي. نتفق كتابياً على نطاق العمل وموعد التسليم قبل الدفع، ويبدأ العمل بعد تأكيد الدفع واستلام ملفاتك.", true), transfer("تُدفع الخدمات المنفّذة إلكترونياً عبر ميسر بعد تفعيل الدفع. نتفق كتابياً على نطاق العمل وموعد التسليم قبل الدفع، ويبدأ العمل بعد تأكيد الدفع واستلام ملفاتك.", false)] },
      { draft: true, title: "الشكاوى", items: ["نرد كتابياً على كل شكوى خلال يوم عمل واحد."] },
      { applying: true, title: "طرق الدفع", items: ["الدفع بالبطاقة عبر ميسر، قيد التفعيل."] },
      ] as Section[] },
    en: { home: "Home", title: "Store policies", lede: "Buying, paying, refunds and privacy in the DASHIO store.", contact: "Contact the store", tiktok: "TikTok messages", failed: "The rest of the contact details could not be read now. Refresh the page.", seller: "Seller", cr: "Commercial registration", vat: "VAT number", email: "E-mail", phone: "Phone", store: "Back to the store",
      sections: [
        { title: "Prices and VAT", items: ["Every price in the store is shown before and with the 15% VAT, and the total including VAT is shown before you pay.", card("What you pay is what the server computes when you press «Pay», and it stays fixed for that order for 30 minutes.")] },
        { card: true, title: "Payment", items: ["Card payments (mada, Visa, Mastercard) happen in the payment gateway Moyasar's own form; your card details never pass through or stay on our servers.", "The product opens in your account as soon as the payment gateway confirms the payment, not before."] },
        { title: "Refunds", items: ["Try before you pay: a tool whose page shows «Try» can be tried for free on your file or on a ready example before you buy, so you know what you get.", "If you haven't used the tool or downloaded any file from it within seven days of the purchase, we refund the full amount on request.", "After the first use, even a single file or a single draw on your quota, the amount is not refundable, unless the service fails on our side; then we refund the remaining period.", "A monthly subscription does not renew by itself, and nothing is charged after your payment; you renew it with a new payment if you wish. The paid period stays yours to its end, and what is left of it is not refunded except in the two cases above: seven days with no use at all, or the service failing on our side.", "Services we do for you (a P6 schedule update, a Power BI dashboard, a feasibility study, an automation): a full refund before the work starts, none after it unless the fault is ours. The work starts when we confirm to you in writing that we received your files and began, and we record that time.", "If the same order is charged twice, we refund the extra charge in full once verified, without you having to ask.", card("Refunds go back to the card that paid; how long they take to appear is set by the bank that issued it."), "Ask for a refund through the contact details above; we answer with a written decision within one business day."] },
        { title: "Privacy", items: ["We collect only what the service needs: your e-mail to sign in, your mobile number for one trial per person, and the files you upload for the tool to process.", "We send you offers only if you chose to receive them, and every message lets you stop them in one click.", `We don't sell your data, and we share it only with the providers the service needs to run (hosting${PAYMENT.online ? ", e-mail and the payment gateway" : " and e-mail"}).`] },
            { draft: true, seller: true, title: "Terms of sale", items: ["The seller named above is responsible for the sale, for customer service and for settling any dispute.", "You buy with a DASHIO account in your name, and the total including VAT is shown before you pay.", "A monthly subscription lasts one month from the payment and does not renew by itself; a one-off product has no end date; use is for the account holder."] },
      { draft: true, title: "Delivery", items: ["Digital tools open in your account as soon as the payment is confirmed, and the invoice says so.", transfer("Until payment through Moyasar opens, done-for-you services are paid by bank transfer. We agree the scope of work and the delivery date in writing before you pay, and work starts once the payment is confirmed and we have your files.", true), transfer("Done-for-you services are paid online through Moyasar once payment opens. We agree the scope of work and the delivery date in writing before you pay, and work starts once the payment is confirmed and we have your files.", false)] },
      { draft: true, title: "Complaints", items: ["We answer every complaint in writing within one business day."] },
      { applying: true, title: "Payment methods", items: ["Card payment through Moyasar, being activated."] },
      ] as Section[] },
    ur: { home: "ہوم", title: "اسٹور کی پالیسیاں", lede: "داشیو اسٹور میں خریداری، ادائیگی، رقم کی واپسی اور رازداری۔", contact: "اسٹور سے رابطہ", tiktok: "ٹک ٹاک پیغامات", failed: "رابطے کی باقی تفصیلات ابھی نہیں پڑھی جا سکیں۔ صفحہ ریفریش کریں۔", seller: "فروخت کنندہ", cr: "کمرشل رجسٹریشن", vat: "ٹیکس نمبر", email: "ای میل", phone: "فون", store: "اسٹور پر واپس",
      sections: [
        { title: "قیمتیں اور ٹیکس", items: ["اسٹور میں ہر قیمت 15% ٹیکس سے پہلے اور ٹیکس سمیت دکھائی جاتی ہے، اور ادائیگی سے پہلے کل رقم ٹیکس سمیت دکھائی جاتی ہے۔", card("آپ وہی رقم ادا کرتے ہیں جو «ادائیگی» دبانے کے وقت سرور حساب کرتا ہے، اور یہ اس آرڈر کے لیے 30 منٹ تک برقرار رہتی ہے۔")] },
        { card: true, title: "ادائیگی", items: ["کارڈ سے ادائیگی (مدی، Visa، Mastercard) ادائیگی گیٹ وے Moyasar کے اپنے فارم میں ہوتی ہے؛ آپ کے کارڈ کی تفصیلات ہمارے سرورز سے نہیں گزرتیں اور نہ محفوظ ہوتی ہیں۔", "ادائیگی گیٹ وے کی تصدیق ہوتے ہی پروڈکٹ آپ کے اکاؤنٹ میں کھل جاتی ہے، اس سے پہلے نہیں۔"] },
        { title: "رقم کی واپسی", items: ["ادائیگی سے پہلے آزمائیں: جس ٹول کے صفحے پر «آزمائیں» ہو، اسے خریدنے سے پہلے اپنی فائل یا تیار مثال پر مفت آزمایا جا سکتا ہے۔", "اگر آپ نے خریداری کے سات دن کے اندر ٹول استعمال نہیں کیا اور کوئی فائل ڈاؤن لوڈ نہیں کی تو درخواست پر پوری رقم واپس کی جاتی ہے۔", "پہلے استعمال کے بعد، چاہے ایک فائل ہو یا کوٹے سے ایک بار استعمال، رقم واپس نہیں ہوتی، سوائے اس کے کہ سروس ہماری طرف سے بند ہو جائے، تب باقی مدت کی رقم واپس ہوتی ہے۔", "ماہانہ سبسکرپشن خود بخود تجدید نہیں ہوتی، اور آپ کی ادائیگی کے بعد کچھ نہیں کٹتا؛ چاہیں تو نئی ادائیگی سے تجدید کریں۔ ادا شدہ مدت اپنے اختتام تک آپ کی رہتی ہے، اور اس کا باقی حصہ واپس نہیں ہوتا سوائے اوپر کی دو صورتوں کے: سات دن بغیر کسی استعمال کے، یا سروس کا ہماری طرف سے بند ہونا۔", "وہ خدمات جو ہم آپ کے لیے انجام دیتے ہیں (P6 شیڈول اپ ڈیٹ، Power BI ڈیش بورڈ، فزیبلٹی اسٹڈی، آٹومیشن): کام شروع ہونے سے پہلے پوری رقم واپس، اس کے بعد نہیں سوائے اس کے کہ غلطی ہماری ہو۔ کام تب شروع ہوتا ہے جب ہم آپ کو تحریری طور پر بتائیں کہ آپ کی فائلیں مل گئیں اور کام شروع ہو گیا، اور ہم اس کا وقت درج کرتے ہیں۔", "اگر ایک ہی آرڈر کی رقم دو بار کٹ جائے تو تصدیق کے بعد اضافی رقم پوری واپس کی جاتی ہے، آپ کے کہے بغیر۔", card("رقم اسی کارڈ پر واپس جاتی ہے؛ اکاؤنٹ میں ظاہر ہونے کا وقت کارڈ جاری کرنے والا بینک طے کرتا ہے۔"), "واپسی کی درخواست اوپر دیے گئے رابطے کے ذریعے بھیجیں؛ ہم ایک کاروباری دن میں تحریری فیصلہ دیتے ہیں۔"] },
        { title: "رازداری", items: ["ہم صرف وہی جمع کرتے ہیں جو سروس کو چاہیے: سائن ان کے لیے آپ کی ای میل، ہر شخص کی ایک آزمائش کے لیے موبائل نمبر، اور وہ فائلیں جو آپ ٹول کے لیے اپ لوڈ کرتے ہیں۔", "ہم آپ کو پیشکشیں صرف تب بھیجتے ہیں جب آپ خود چنیں، اور ہر پیغام میں ایک کلک سے انہیں روکا جا سکتا ہے۔", `ہم آپ کا ڈیٹا نہیں بیچتے، اور صرف سروس چلانے کے لیے ضروری فراہم کنندگان (ہوسٹنگ${PAYMENT.online ? "، ای میل اور ادائیگی گیٹ وے" : " اور ای میل"}) کے ساتھ شیئر کرتے ہیں۔`] },
            { draft: true, seller: true, title: "فروخت کی شرائط", items: ["اوپر درج فروخت کنندہ خریداری، کسٹمر سروس اور کسی بھی تنازع کے حل کا ذمہ دار ہے۔", "آپ اپنے نام کے داشیو اکاؤنٹ سے خریدتے ہیں، اور ٹیکس سمیت کل رقم ادائیگی سے پہلے دکھائی جاتی ہے۔", "ماہانہ سبسکرپشن ادائیگی سے ایک ماہ کے لیے ہے اور خود بخود تجدید نہیں ہوتی؛ ایک بار کی پروڈکٹ کی کوئی میعاد نہیں؛ استعمال اکاؤنٹ ہولڈر کے لیے ہے۔"] },
      { draft: true, title: "ترسیل", items: ["ڈیجیٹل ٹولز ادائیگی کی تصدیق ہوتے ہی آپ کے اکاؤنٹ میں کھل جاتے ہیں، اور رسید میں یہ لکھا ہوتا ہے۔", transfer("میسر کے ذریعے ادائیگی کھلنے تک، مکمل کی جانے والی خدمات کی ادائیگی بینک ٹرانسفر سے ہوتی ہے۔ ادائیگی سے پہلے ہم کام کا دائرہ اور ترسیل کی تاریخ تحریری طور پر طے کرتے ہیں، اور ادائیگی کی تصدیق اور آپ کی فائلیں ملنے کے بعد کام شروع ہوتا ہے۔", true), transfer("مکمل کی جانے والی خدمات کی ادائیگی، ادائیگی کھلنے کے بعد، میسر کے ذریعے آن لائن ہوتی ہے۔ ادائیگی سے پہلے ہم کام کا دائرہ اور ترسیل کی تاریخ تحریری طور پر طے کرتے ہیں، اور ادائیگی کی تصدیق اور آپ کی فائلیں ملنے کے بعد کام شروع ہوتا ہے۔", false)] },
      { draft: true, title: "شکایات", items: ["ہم ہر شکایت کا تحریری جواب ایک کاروباری دن کے اندر دیتے ہیں۔"] },
      { applying: true, title: "ادائیگی کے طریقے", items: ["Moyasar کے ذریعے کارڈ سے ادائیگی، فعال کی جا رہی ہے۔"] },
      ] as Section[] },
  });
  // only what the owner has set, once it has arrived: nothing at all for the rest (no placeholder, no «not published yet»)
  const fact = (label: string, value: string | null | undefined, ltr = false) => (value ? (
    <div key={label} className="flex flex-wrap justify-between gap-x-4 gap-y-1">
      <dt style={{ color: "var(--sl-mute)" }}>{label}</dt>
      <dd dir={ltr ? "ltr" : "auto"} className="font-semibold">{value}</dd>
    </div>
  ) : null);
  return (
    <DirectionProvider direction="a">
      <main className="store-live min-h-screen">
        <header className="sl-top"><div className="sl-wrap">
          <Link href="/" aria-label={t.home} className="sl-brand"><img src="/brand/icon-primary.svg" alt="" width={36} height={36} /><span dir="ltr">Dashio</span></Link>
          <div className="sl-actions"><LanguageToggle dark /></div>
        </div><StoreWay back="/products" /></header>
        <div className="sl-wrap" style={{ maxWidth: 820, paddingBlock: "clamp(32px,6vw,72px) 96px" }}>
          <StoreTitle className="sl-h2">{t.title}</StoreTitle>
          <p className="sl-h2-line">{t.lede}</p>
          <div className="flex flex-col gap-4" style={{ marginTop: 28 }}>
            <section data-seller aria-label={t.contact} className="flex flex-col gap-3 rounded-2xl p-5" style={{ background: "var(--sl-deep)", border: "1px solid var(--sl-line)" }}>
              <h2 className="text-lg font-bold">{t.contact}</h2>
              {seller.isError ? <p role="alert" style={{ color: "var(--sl-alert)" }}>{t.failed}</p> : null}
              <dl className="flex flex-col gap-2 text-[15px]">
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1" data-contact-tiktok>
                  <dt style={{ color: "var(--sl-mute)" }}>{t.tiktok}</dt>
                  <dd dir="ltr" className="font-semibold"><a href={STORE_CONTACT.url} target="_blank" rel="noopener noreferrer">{STORE_CONTACT.handle}</a></dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1" data-contact-instagram>
                  <dt style={{ color: "var(--sl-mute)" }}>{{ ar: "رسائل إنستغرام", en: "Instagram messages", ur: "انسٹاگرام پیغامات" }[language]}</dt>
                  <dd dir="ltr" className="font-semibold"><a href={STORE_INSTAGRAM.url} target="_blank" rel="noopener noreferrer">{STORE_CONTACT.handle}</a></dd>
                </div>
                <div className="flex flex-wrap justify-between gap-x-4 gap-y-1" data-contact-mail>
                  <dt style={{ color: "var(--sl-mute)" }}>{{ ar: "بريد الطلبات", en: "Orders e-mail", ur: "آرڈرز کی ای میل" }[language]}</dt>
                  <dd dir="ltr" className="font-semibold"><a href={`mailto:${STORE_MAIL}`}>{STORE_MAIL}</a></dd>
                </div>
                {fact(t.seller, s?.name)}{fact(t.cr, s?.cr, true)}{fact(t.vat, s?.vat, true)}{fact(t.email, s?.email, true)}{fact(t.phone, s?.phone, true)}
              </dl>
            </section>
            {t.sections.filter(section => shown(section, Boolean(seller.isSuccess && s?.name))).map(section => (
              <section key={section.title} data-policy className="flex flex-col gap-2 rounded-2xl p-5" style={{ background: "var(--sl-deep)", border: "1px solid var(--sl-line)" }}>
                <h2 className="text-lg font-bold">{section.title}</h2>
                <ul className="flex list-disc flex-col gap-1.5 ps-5 text-[15px] leading-7" style={{ color: "var(--sl-soft)" }}>{section.items.filter(item => shown(item, false, byTransfer(s?.servicesByTransfer))).map(item => <li key={text(item)}>{text(item)}</li>)}</ul>
              </section>
            ))}
          </div>
          <p style={{ marginTop: 28 }}><Link href="/products" className="sl-btn sl-btn-ghost" data-cta="back-to-store">{t.store}</Link></p>
        </div>
      </main>
    </DirectionProvider>
  );
}
