import { LanguageToggle } from "@/components/LanguageToggle";
import { RatingBar } from "@/components/store/RatingBar";
import { Badge, Button, Card, DirectionProvider, Field, PageIntro, TextInput, formatRiyadhDateTime } from "@/components/ds";
import { StoreInvoices } from "@/components/store/StoreInvoices";
import { riyadhDate } from "@/components/store/accessLength";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { CheckedForm } from "@/components/CheckedForm";
import { SourceNotice } from "@/components/SectionResilience";
import { TOOL_SKU, WEEK_TRIAL_TOOLS, toolFromSlug, toolSlug, type StoreItem } from "@shared/storeCatalog";
import { HELD_TRIAL_WORDS, heldTrial } from "@shared/storeHeldTrial";
import { CheckoutPanel } from "@/components/store/CheckoutPanel";
import { TryBar } from "@/components/store/StoreNav";
import React, { useEffect, useState } from "react";
import "./Products.store.css";
import "@/components/store/liveShift.css";
import { Link, useParams } from "wouter";

// Owner's order D126 / M79: the one trial screen of every DASHIO tool. It shows what the SERVER decided (server/productTrials.ts): who the person is, whether
// the trial waits for review, how long is left, and that export, download and sharing stay locked until a payment the server confirms. The countdown on screen
// is only a reading of the server's end time; the server alone decides. A tool joins this screen when its builder plugs it into the trial layer.
export default function TryTool() {
  const { slug } = useParams<{ slug: string }>();
  const item: StoreItem | null = toolFromSlug(slug);
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : language === "ur" ? "ur" : "ar";
  const t = pickLanguage(language, {
    ar: { freeEnds: "ينتهي", haveCode: "أدخل كود الاشتراك المجاني", freeOpen: "اشتراكك المجاني يعمل: كل العمليات مفتوحة. ينتهي وحده ولا يُخصم منك شيء.", freeEnded: "انتهى اشتراكك المجاني، ولم يُخصم منك شيء. أعمالك المحفوظة باقية.", paidUntil: "اشتراكك ساري حتى", ended: "انتهت المدة، جدّد", endedLine: "انتهى شهرك المدفوع في", keptLine: "ما حفظته سابقاً يبقى لك، وتفتح الأداة كاملة من جديد بدفعة جديدة.", rulesWeek: "تجربة واحدة لكل شخص: أسبوع كامل من أول نتيجة ناجحة لبياناتك، بوقت الخادم، وحتى 25 ملفاً. معاينة فقط؛ التصدير والتنزيل والمشاركة مقفلة حتى الدفع. لا بطاقة ولا خصم تلقائي.", trialAvailableWeek: "جاهز. يبدأ الأسبوع عند أول نتيجة ناجحة لبياناتك داخل الأداة.", trial_limit_reached: "استعملت التجربة ملفاتها الخمسة والعشرين. النتائج والتصدير مقفلة حتى الدفع، ولم يُخصم شيء.", filesLeft: (n: number) => `بقي ${n} ${n === 1 ? "ملف" : n === 2 ? "ملفان" : n <= 10 ? "ملفات" : "ملفاً"} في التجربة`, days: (n: number) => `${n} ${n === 1 ? "يوم" : n === 2 ? "يومان" : n >= 3 && n <= 10 ? "أيام" : "يوماً"}`, hours: (n: number) => `${n} ${n === 1 ? "ساعة" : n === 2 ? "ساعتان" : n >= 3 && n <= 10 ? "ساعات" : "ساعة"}`, openTool: "افتح الأداة وارفع ملفك", back: "المتجر", missing: "هذه الأداة غير موجودة.", rules: "تجربة واحدة لكل شخص: 30 دقيقة من أول نتيجة ناجحة لبياناتك، بوقت الخادم. معاينة فقط؛ التصدير والتنزيل والمشاركة مقفلة حتى الدفع. لا بطاقة ولا خصم تلقائي.", phone: "رقم الجوال", phoneHint: "يُحفظ أثره المشفّر فقط ليمنع تكرار التجربة، ويراجعه فريق داشيو قبل البدء.", save: "أرسل للمراجعة", phoneHintOpen: "يُحفظ أثره المشفّر فقط ليمنع تكرار التجربة، وتبدأ مباشرة بلا انتظار.", saveOpen: "ابدأ التجربة", saving: "جارٍ الإرسال…", identity_required: "قبل التجربة: رقم جوال واحد لكل شخص.", identity_pending: "رقمك قيد المراجعة. تبدأ تجربتك بعد الموافقة.", identity_rejected: "تعذّر قبول هذا الرقم للتجربة. تواصل مع فريق داشيو من الدعم.", trial_available: "جاهز. تبدأ الدقائق الثلاثون عند أول نتيجة ناجحة لبياناتك داخل الأداة.", trial_active: "التجربة جارية.", trial_expired: "انتهت التجربة. النتائج والتصدير مقفلة حتى الدفع، ولم يُخصم شيء.", trial_used_by_other_account: "استُعملت تجربة هذه الأداة من حساب آخر لنفس الشخص.", paid: "مشتراة: كل العمليات مفتوحة.", left: "المتبقي", ends: "تنتهي", preparing: "الأداة قيد التجهيز وتظهر هنا حين تُربط بالتجربة.", locked: "مقفل", open: "مفتوح", ops: { preview: "المعاينة", export: "التصدير", download: "التنزيل", share: "المشاركة", raw: "البيانات الخام", bulk_api: "السحب الجماعي", storage_link: "روابط الملفات" } },
    en: { freeEnds: "Ends", haveCode: "Enter a free access code", freeOpen: "Your free access is on: every operation is open. It ends by itself and nothing is charged.", freeEnded: "Your free access has ended, and nothing was charged. Your saved work is still there.", paidUntil: "Your subscription runs until", ended: "The period ended, renew", endedLine: "Your paid month ended on", keptLine: "What you saved before stays yours, and a new payment opens the whole tool again.", rulesWeek: "One trial per person: a full week from the first successful result on your own data, by the server's clock, and up to 25 files. Preview only; export, download and sharing stay locked until payment. No card and no automatic charge.", trialAvailableWeek: "Ready. The week starts at the first successful result on your data inside the tool.", trial_limit_reached: "The trial has used its 25 files. Results and export are locked until payment, and nothing was charged.", filesLeft: (n: number) => `${n} ${n === 1 ? "file" : "files"} left in the trial`, days: (n: number) => `${n} ${n === 1 ? "day" : "days"}`, hours: (n: number) => `${n} ${n === 1 ? "hour" : "hours"}`, openTool: "Open the tool and upload your file", back: "Store", missing: "This tool does not exist.", rules: "One trial per person: 30 minutes from the first successful result on your own data, by the server's clock. Preview only; export, download and sharing stay locked until payment. No card and no automatic charge.", phone: "Mobile number", phoneHint: "Only its encrypted trace is kept, to stop repeat trials, and the DASHIO team reviews it before you start.", save: "Send for review", phoneHintOpen: "Only its encrypted trace is kept, to stop repeat trials, and you start straight away with no wait.", saveOpen: "Start the trial", saving: "Sending…", identity_required: "Before the trial: one mobile number per person.", identity_pending: "Your number is being reviewed. Your trial starts after approval.", identity_rejected: "This number could not be accepted for a trial. Contact the DASHIO team from Support.", trial_available: "Ready. The 30 minutes start at the first successful result on your data inside the tool.", trial_active: "Trial running.", trial_expired: "The trial has ended. Results and export are locked until payment, and nothing was charged.", trial_used_by_other_account: "This tool's trial was used from another account of the same person.", paid: "Bought: every operation is open.", left: "Left", ends: "Ends", preparing: "The tool is being prepared and appears here once it is plugged into the trial.", locked: "Locked", open: "Open", ops: { preview: "Preview", export: "Export", download: "Download", share: "Share", raw: "Raw data", bulk_api: "Bulk pull", storage_link: "File links" } },
    ur: { freeEnds: "ختم", haveCode: "مفت رسائی کا کوڈ درج کریں", freeOpen: "آپ کی مفت رسائی چل رہی ہے: تمام عمل کھلے ہیں۔ یہ خود ختم ہوگی اور کچھ وصول نہیں ہوگا۔", freeEnded: "آپ کی مفت رسائی ختم ہو گئی، اور کچھ وصول نہیں ہوا۔ آپ کا محفوظ کام موجود ہے۔", paidUntil: "آپ کی سبسکرپشن اس تاریخ تک ہے", ended: "مدت ختم ہو گئی، تجدید کریں", endedLine: "آپ کا ادا شدہ مہینہ ختم ہوا", keptLine: "جو آپ نے پہلے محفوظ کیا وہ آپ کا رہتا ہے، اور نئی ادائیگی سے پورا ٹول دوبارہ کھل جاتا ہے۔", rulesWeek: "ہر شخص کا ایک ٹرائل: آپ کے اپنے ڈیٹا کے پہلے کامیاب نتیجے سے پورا ایک ہفتہ، سرور کے وقت سے، اور 25 فائلوں تک۔ صرف جھلک؛ ایکسپورٹ، ڈاؤن لوڈ اور شیئرنگ ادائیگی تک بند۔ کوئی کارڈ نہیں، کوئی خودکار کٹوتی نہیں۔", trialAvailableWeek: "تیار۔ ہفتہ ٹول میں آپ کے ڈیٹا کے پہلے کامیاب نتیجے سے شروع ہوگا۔", trial_limit_reached: "ٹرائل نے اپنی 25 فائلیں استعمال کر لیں۔ نتائج اور ایکسپورٹ ادائیگی تک بند ہیں، اور کچھ نہیں کاٹا گیا۔", filesLeft: (n: number) => `ٹرائل میں ${n} فائلیں باقی`, days: (n: number) => `${n} دن`, hours: (n: number) => `${n} گھنٹے`, openTool: "ٹول کھولیں اور اپنی فائل اپ لوڈ کریں", back: "اسٹور", missing: "یہ ٹول موجود نہیں۔", rules: "ہر شخص کا ایک ٹرائل: آپ کے اپنے ڈیٹا کے پہلے کامیاب نتیجے سے 30 منٹ، سرور کے وقت سے۔ صرف جھلک؛ ایکسپورٹ، ڈاؤن لوڈ اور شیئرنگ ادائیگی تک بند۔ کوئی کارڈ نہیں، کوئی خودکار کٹوتی نہیں۔", phone: "موبائل نمبر", phoneHint: "صرف اس کا خفیہ نشان رکھا جاتا ہے تاکہ ٹرائل دہرایا نہ جائے، اور داشیو ٹیم شروع سے پہلے جائزہ لیتی ہے۔", save: "جائزے کے لیے بھیجیں", phoneHintOpen: "صرف اس کا خفیہ نشان رکھا جاتا ہے تاکہ ٹرائل دہرایا نہ جائے، اور آپ بغیر انتظار فوراً شروع کرتے ہیں۔", saveOpen: "ٹرائل شروع کریں", saving: "بھیجا جا رہا ہے…", identity_required: "ٹرائل سے پہلے: ہر شخص کا ایک موبائل نمبر۔", identity_pending: "آپ کا نمبر زیر جائزہ ہے۔ منظوری کے بعد ٹرائل شروع ہوگا۔", identity_rejected: "یہ نمبر ٹرائل کے لیے قبول نہ ہو سکا۔ سپورٹ سے داشیو ٹیم سے رابطہ کریں۔", trial_available: "تیار۔ 30 منٹ ٹول میں آپ کے ڈیٹا کے پہلے کامیاب نتیجے سے شروع ہوں گے۔", trial_active: "ٹرائل جاری ہے۔", trial_expired: "ٹرائل ختم ہو گیا۔ نتائج اور ایکسپورٹ ادائیگی تک بند ہیں، اور کچھ نہیں کاٹا گیا۔", trial_used_by_other_account: "اس ٹول کا ٹرائل اسی شخص کے دوسرے اکاؤنٹ سے استعمال ہو چکا۔", paid: "خریدا گیا: ہر عمل کھلا ہے۔", left: "باقی", ends: "ختم", preparing: "ٹول تیاری میں ہے اور ٹرائل سے جڑنے پر یہاں ظاہر ہوگا۔", locked: "بند", open: "کھلا", ops: { preview: "جھلک", export: "ایکسپورٹ", download: "ڈاؤن لوڈ", share: "شیئر", raw: "خام ڈیٹا", bulk_api: "بلک", storage_link: "فائل لنکس" } },
  });
  const product = (item?.id ?? "ZERO_DATA_ENTRY") as keyof typeof TOOL_SKU;
  // open for its trial week and not sold yet: no checkout, a way to be told instead
  const trying = Boolean(item && heldTrial(item.id));
  const W = HELD_TRIAL_WORDS;
  // a ready solution runs in the browser on made-up data with no server trial (drizzle/0086): its own page is the trial
  useEffect(() => { if (item?.staticPath) window.location.replace(item.staticPath); }, [item?.staticPath]);
  const access = trpc.productTrials.access.useQuery({ product }, { enabled: Boolean(item), refetchInterval: 30_000 });
  const register = trpc.productTrials.registerIdentity.useMutation({ onSuccess: () => access.refetch() });
  const [phone, setPhone] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id); }, []);
  const state = access.data?.state;
  // owner's decision 2026-12-22: a tool in OPEN_TRIAL_TOOLS starts at the phone number, with no review (server/productTrials.ts)
  const open = access.data?.reviewRequired === false;
  // free access opened by the owner's code (server/storeAccessCodes.ts): everything is open like a purchase, until the server's end time
  const freeUntil = state === "paid" ? access.data?.freeUntil ?? null : null;
  const endsAt = access.data?.trialEndsAt ? new Date(access.data.trialEndsAt) : null;
  const leftMs = state === "trial_active" && endsAt ? Math.max(0, endsAt.getTime() - now) : 0;
  // owner's decision 2026-12-22: Zero Data Entry's trial is a week (server/productTrials.ts trialLengthMs), so a long trial counts days and hours, not seconds
  // before the server answers, the page already knows the length from the shared list, so it never says «30 minutes» and then «a week» (2026-12-23)
  const week = access.data ? access.data.trialLengthMs > 60 * 60 * 1000 : WEEK_TRIAL_TOOLS.includes(product);
  const clockText = leftMs >= 60 * 60 * 1000
    ? `${t.days(Math.floor(leftMs / 86_400_000))} ${t.hours(Math.floor((leftMs % 86_400_000) / 3_600_000))}`
    : `${Math.floor(leftMs / 60000)}:${String(Math.floor((leftMs % 60000) / 1000)).padStart(2, "0")}`;
  return (
    <DirectionProvider direction="a">
      <main className="store-c min-h-screen bg-background text-foreground">
        <header className="border-b border-border bg-background"><div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3"><Link href="/products" className="flex items-center gap-2.5"><img src="/brand/icon-primary.svg" alt="" width={32} height={32} className="rounded-[10px] ring-1 ring-border" /><span dir="ltr" className="text-lg font-bold">Dashio</span></Link><LanguageToggle dark /></div></header>
        {item ? <TryBar productId={item.id} /> : null}
        <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-6">
          {item ? null : <Link href="/products" className="text-sm text-primary underline">{t.back}</Link>}
          {!item ? <p role="alert" className="text-sm">{t.missing}</p> : (
            <>
              <PageIntro title={item.name[lang]} summary={item.benefit[lang]} />
              {freeUntil ? null : <p className="text-sm text-muted-foreground" data-trial-rules={week ? "week" : "thirty-minutes"}>{trying ? W.rules[lang] : week ? t.rulesWeek : t.rules}</p>}
              <SourceNotice query={access} isArabic={language === "ar"} title={item.name[lang]} />
              {state ? (
                <Card as="section" className="flex flex-col gap-3 p-4" data-trial-state={state}>
                  <p className="text-sm font-semibold" role="status">{freeUntil ? t.freeOpen : trying && state === "trial_available" ? W.ready[lang] : trying && state === "trial_expired" ? W.ended[lang] : trying && state === "trial_limit_reached" ? W.used[lang] : state === "trial_available" && week ? t.trialAvailableWeek : t[state]}</p>
                  {/* owner, 2026-12-23 («لا يُجدَّد تلقائياً»): a paid month shows its end; after it, «the period ended, renew», and the checkout below takes the renewal */}
                  {state === "paid" || access.data?.subscriptionEnded ? <StoreInvoices /> : null}
                  {state === "paid" && access.data?.paidUntil ? <p className="text-sm" data-paid-until>{t.paidUntil}: {formatRiyadhDateTime(new Date(access.data.paidUntil), language)}</p> : null}
                  {state !== "paid" && access.data?.subscriptionEnded ? <div className="flex flex-col gap-1" data-subscription-ended><p className="text-sm font-semibold">{t.ended}</p><p className="text-sm">{t.endedLine} {access.data.paidUntil ? formatRiyadhDateTime(new Date(access.data.paidUntil), language) : ""}. {t.keptLine}</p></div> : null}
                  {freeUntil ? <p className="text-sm" data-free-until>{t.freeEnds}: {riyadhDate(freeUntil, language)}</p> : null}
                  {access.data?.freeEnded ? <p className="text-sm" data-free-ended>{t.freeEnded}</p> : null}
                  {state === "trial_active" && endsAt ? <p className="text-sm" dir={week ? undefined : "ltr"} data-countdown>{t.left}: {clockText} · {t.ends}: {formatRiyadhDateTime(endsAt, language)}</p> : null}
                  {state === "trial_active" && week && !trying ? <p className="text-sm" data-files-left>{t.filesLeft(access.data?.resultsLeft ?? 0)}</p> : null}
                  {state === "identity_required" ? (
                    <CheckedForm className="flex flex-col gap-3 sm:flex-row sm:items-end" serverError={register.error} onSubmit={event => { event.preventDefault(); register.mutate({ phone }); }}>
                      <Field label={t.phone} hint={open ? t.phoneHintOpen : t.phoneHint}>{props => <TextInput {...props} inputMode="tel" dir="ltr" autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value)} />}</Field>
                      <Button type="submit" disabled={register.isPending || phone.trim().length < 6}>{register.isPending ? t.saving : open ? t.saveOpen : t.save}</Button>
                    </CheckedForm>
                  ) : null}
                  {item.screenPath && (state === "trial_available" || state === "trial_active" || state === "paid") ? <Link href={item.screenPath} data-cta="open-tool" className="inline-flex min-h-11 w-fit items-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground">{t.openTool}</Link> : null}
                  <ul className="flex flex-wrap gap-2" aria-label="operations">
                    {(Object.keys(t.ops) as (keyof typeof t.ops)[]).map(op => <li key={op}><Badge tone={access.data?.allowed[op] ? "success" : "neutral"}>{t.ops[op]}: {access.data?.allowed[op] ? t.open : t.locked}</Badge></li>)}
                  </ul>
                </Card>
              ) : null}
              {state && state !== "paid" && state !== "identity_required" && state !== "identity_pending" && state !== "identity_rejected" ? trying ? <Card as="section" className="flex flex-col gap-3 p-4" data-sale="not-open"><p className="text-sm font-semibold">{W.title[lang]}</p>{state === "trial_expired" || state === "trial_limit_reached" ? null : <p className="text-sm">{W.line[lang]}</p>}<a href={`/products/${toolSlug(product)}#lead`} data-cta="tell-me" className="inline-flex min-h-11 w-fit items-center text-sm text-primary underline">{W.tell[lang]}</a></Card> : <CheckoutPanel sku={TOOL_SKU[product]} onBought={() => { void access.refetch(); }} /> : null}
              {state && state !== "paid" ? <Link href="/redeem" data-cta="have-code" className="inline-flex min-h-11 w-fit items-center text-sm text-primary underline">{t.haveCode}</Link> : null}
              {item.status === "preparing" ? <p className="text-sm text-muted-foreground">{t.preparing}</p> : null}
              {state === "trial_active" || state === "paid" ? <RatingBar product={product} /> : null}
            </>
          )}
        </div>
      </main>
    </DirectionProvider>
  );
}
