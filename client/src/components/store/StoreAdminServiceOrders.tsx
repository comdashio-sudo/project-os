import { CheckedForm } from "@/components/CheckedForm";
import { APP_NAMES, APPS_ON, appsFit, appsOf, type PublishApp } from "@shared/publishApps";
import { Badge, Button, Checkbox, Field, Select, TextArea, TextInput } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import React, { useState } from "react";
import { storeMoney } from "./money";

// The store owner's service orders (server/storeServiceOrders.ts; owner, 2026-12-25): after agreeing a service with a buyer in writing, he fixes the order
// here and the buyer pays it in their own account (/pay/order/<id>). Until Moyasar is live he also saves, himself, the account services are paid to, and
// records each transfer that arrives; once Moyasar is live the server hides both. Nothing shows while the server answers that service payment is off.
export function StoreAdminServiceOrders({ prices }: { prices: { sku: string; unit: string; name: { ar: string; en: string }; amountHalalas: number | null }[] }) {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "ar";
  const t = pickLanguage(language, {
    ar: { differs: "الاسم الذي تكتبه ليس اسم البائع في الفاتورة ({seller}). سيرى المشتري اسماً غير اسم البائع، والبيع يبقى بيع البائع ضريبياً ويُسجَّل في دفاتره. يفضَّل حساب البائع نفسه.", title: "طلبات الخدمات", line: "بعد الاتفاق كتابياً مع المشتري على النطاق والموعد: ثبّت الطلب هنا، وأرسل له رابطه. يدفع المبلغ الذي يحدده الخادم، في حسابه.", account: "حساب التحويل للخدمات (حتى يعمل ميسر)", accountLine: "اكتبه بنفسك. يظهر اسم صاحب الحساب كما تكتبه للمشتري في صفحة طلبه غير المدفوع فقط، ولا يظهر في أي صفحة عامة.", saved: "المحفوظ", holder: "اسم صاحب الحساب", bank: "البنك", iban: "الآيبان", save: "حفظ الحساب",
      buyer: "بريد حساب المشتري", service: "الخدمة", speed: "السرعة", normal: "عادي", urgent: "مستعجل", scope: "نطاق العمل المتفق عليه", apps: (min: number, max: number) => min === 0 ? "ننشرها على يوتيوب العميل؟" : max === 1 ? "التطبيق الذي دفع له العميل" : `التطبيقات التي دفع لها العميل: ${max}`, deliver: "موعد التسليم", quote: "عرض السعر قبل الضريبة (للخدمة بعرض سعر فقط)", create: "تثبيت الطلب", link: "رابط الدفع للمشتري",
      orders: "الطلبات", none: "لا طلبات بعد.", ref: "مرجع التحويل من كشف الحساب", received: "وصل التحويل", stop: "إيقاف", awaiting_payment: "بانتظار الدفع", paid: "مدفوع", refunded: "مسترد", cancelled: "موقوف" },
    en: { differs: "The name you type is not the seller on the invoice ({seller}). The buyer will see a name other than the seller's, and the sale stays the seller's for VAT and in its books. The seller's own account is better.", title: "Service orders", line: "After agreeing the scope and the date with the buyer in writing: fix the order here and send them its link. They pay the amount the server sets, in their own account.", account: "Account for service transfers (until Moyasar works)", accountLine: "Type it yourself. The buyer sees the holder's name as you type it, on their own unpaid order only; it is on no public page.", saved: "Saved", holder: "Account holder", bank: "Bank", iban: "IBAN", save: "Save account",
      buyer: "Buyer's account e-mail", service: "Service", speed: "Speed", normal: "Normal", urgent: "Urgent", scope: "Agreed scope of work", apps: (min: number, max: number) => min === 0 ? "Published on the buyer's YouTube?" : max === 1 ? "The app this order pays for" : `The apps this order pays for: ${max}`, deliver: "Delivery date", quote: "Quote before VAT (only for a service on quote)", create: "Fix the order", link: "Buyer's payment link",
      orders: "Orders", none: "No orders yet.", ref: "Transfer reference from your statement", received: "Transfer arrived", stop: "Stop", awaiting_payment: "Awaiting payment", paid: "Paid", refunded: "Refunded", cancelled: "Stopped" },
    ur: { differs: "آپ کا لکھا نام رسید پر فروخت کنندہ ({seller}) کا نہیں۔ خریدار فروخت کنندہ کے علاوہ نام دیکھے گا، اور فروخت ٹیکس اور کھاتوں میں فروخت کنندہ کی ہی رہتی ہے۔ فروخت کنندہ کا اپنا اکاؤنٹ بہتر ہے۔", title: "خدمات کے آرڈر", line: "خریدار کے ساتھ دائرہ اور تاریخ تحریری طور پر طے کرنے کے بعد: آرڈر یہاں طے کریں اور اسے لنک بھیجیں۔ وہ سرور کی مقرر کردہ رقم اپنے اکاؤنٹ میں ادا کرتا ہے۔", account: "خدمات کے ٹرانسفر کا اکاؤنٹ (میسر چلنے تک)", accountLine: "خود لکھیں۔ خریدار اکاؤنٹ ہولڈر کا نام ویسا ہی دیکھتا ہے جیسا آپ لکھیں، صرف اپنے غیر ادا شدہ آرڈر پر۔", saved: "محفوظ", holder: "اکاؤنٹ ہولڈر", bank: "بینک", iban: "IBAN", save: "اکاؤنٹ محفوظ کریں",
      buyer: "خریدار کے اکاؤنٹ کی ای میل", service: "خدمت", speed: "رفتار", normal: "عام", urgent: "فوری", scope: "طے شدہ کام کا دائرہ", apps: (min: number, max: number) => min === 0 ? "گاہک کے یوٹیوب پر شائع کریں؟" : max === 1 ? "وہ ایپ جس کے لیے یہ آرڈر ہے" : `وہ ایپس جن کے لیے یہ آرڈر ہے: ${max}`, deliver: "ترسیل کی تاریخ", quote: "ٹیکس سے پہلے کوٹیشن (صرف کوٹیشن والی خدمت)", create: "آرڈر طے کریں", link: "خریدار کا ادائیگی لنک",
      orders: "آرڈر", none: "ابھی کوئی آرڈر نہیں۔", ref: "اسٹیٹمنٹ سے ٹرانسفر کا حوالہ", received: "ٹرانسفر آ گیا", stop: "روکیں", awaiting_payment: "ادائیگی کا انتظار", paid: "ادا شدہ", refunded: "واپس", cancelled: "روکا گیا" },
  });
  const utils = trpc.useUtils();
  const orders = trpc.storeCommerce.serviceOrders.useQuery(undefined, { retry: false });
  const account = trpc.storeCommerce.transferAccount.useQuery(undefined, { retry: false });
  const services = prices.filter(price => price.unit === "service");
  const [form, setForm] = useState({ buyerEmail: "", sku: services[0]?.sku ?? "", speed: "normal" as "normal" | "urgent", scope: "", deliverBy: "", quote: "", apps: [] as PublishApp[] });
  const [bankForm, setBankForm] = useState({ holder: "", bank: "", iban: "" });
  const [refs, setRefs] = useState<Record<string, string>>({});
  const refresh = () => { void utils.storeCommerce.serviceOrders.invalidate(); };
  const create = trpc.storeCommerce.serviceOrderCreate.useMutation({ onSuccess: () => { setForm(current => ({ ...current, buyerEmail: "", scope: "", quote: "", apps: [] })); refresh(); } });
  const save = trpc.storeCommerce.transferAccountSet.useMutation({ onSuccess: () => { setBankForm({ holder: "", bank: "", iban: "" }); void utils.storeCommerce.transferAccount.invalidate(); } });
  const record = trpc.storeCommerce.serviceTransferRecord.useMutation({ onSuccess: refresh });
  const stop = trpc.storeCommerce.serviceOrderCancel.useMutation({ onSuccess: refresh });
  // service payment off on this server: the section is not shown at all
  if (orders.error?.message === "PROJECT_OS_SERVICE_PAYMENTS_OFF") return null;
  const quoted = services.find(price => price.sku === form.sku)?.amountHalalas === null;
  const need = appsOf(form.sku); // مغناطيس: the apps this order pays for open for the buyer, and no other
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  // the buyer's own payment page for this order, the address the owner sends him
  const payLink = (id: string) => `${origin}/pay/order/${id}`;
  const error = (e: { message?: string } | null) => (e ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(e as never, language)}</p> : null);
  return (
    <section className="flex flex-col gap-4" aria-label={t.title} data-section="admin-service-orders">
      <div><h2 className="text-xl font-semibold">{t.title}</h2><p className="text-sm text-muted-foreground">{t.line}</p></div>
      {account.data?.transfer ? (
        <div className="flex flex-col gap-2 rounded-xl border p-3" data-transfer-account>
          <h3 className="font-semibold">{t.account}</h3>
          <p className="text-sm text-muted-foreground">{t.accountLine}</p>
          {account.data.account ? <p className="text-sm" data-saved>{t.saved}: {account.data.account.holder} · {account.data.account.bank} · ****{account.data.account.ibanLast4}</p> : null}
          <CheckedForm className="flex flex-col gap-2" serverError={save.error} onSubmit={event => { event.preventDefault(); save.mutate(bankForm); }}>
            <Field label={t.holder}>{props => <TextInput {...props} value={bankForm.holder} onChange={event => setBankForm({ ...bankForm, holder: event.target.value })} autoComplete="off" />}</Field>
            {/* coordinator, 2026-12-25: say it plainly before saving when the account is not the seller's (for example a personal account) */}
            {bankForm.holder.trim() && account.data.sellerName && bankForm.holder.trim() !== account.data.sellerName.trim() ? <p role="note" className="text-sm" data-holder-differs>{t.differs.replace("{seller}", account.data.sellerName)}</p> : null}
            <Field label={t.bank}>{props => <TextInput {...props} value={bankForm.bank} onChange={event => setBankForm({ ...bankForm, bank: event.target.value })} autoComplete="off" />}</Field>
            <Field label={t.iban}>{props => <TextInput {...props} dir="ltr" value={bankForm.iban} onChange={event => setBankForm({ ...bankForm, iban: event.target.value })} autoComplete="off" />}</Field>
            <Button type="submit" disabled={save.isPending || !bankForm.holder.trim() || !bankForm.bank.trim() || bankForm.iban.replace(/\s+/g, "").length < 24}>{t.save}</Button>
          </CheckedForm>
        </div>
      ) : null}
      <CheckedForm className="flex flex-col gap-2 rounded-xl border p-3" serverError={create.error} onSubmit={event => {
        event.preventDefault();
        create.mutate({ buyerEmail: form.buyerEmail, sku: form.sku, speed: form.speed, scope: form.scope, deliverBy: form.deliverBy, quoteHalalas: quoted && form.quote ? Math.round(Number(form.quote) * 100) : null, apps: form.apps });
      }}>
        <Field label={t.buyer}>{props => <TextInput {...props} type="email" dir="ltr" value={form.buyerEmail} onChange={event => setForm({ ...form, buyerEmail: event.target.value })} />}</Field>
        <Field label={t.service}>{props => <Select {...props} value={form.sku} onValueChange={sku => setForm({ ...form, sku, apps: [] })} options={services.map(price => ({ value: price.sku, label: `${price.name[lang]}${price.amountHalalas !== null ? ` · ${storeMoney(price.amountHalalas, language)}` : ""}` }))} />}</Field>
        {need && need.from.some(app => APPS_ON.includes(app)) ? <fieldset className="flex flex-col gap-1" data-apps><legend className="text-sm font-medium">{t.apps(need.min, need.max)}</legend>{need.from.filter(app => APPS_ON.includes(app)).map(app => <Checkbox key={app} checked={form.apps.includes(app)} onCheckedChange={on => setForm({ ...form, apps: on ? [...form.apps, app] : form.apps.filter(item => item !== app) })}>{APP_NAMES[app][language]}</Checkbox>)}</fieldset> : null}
        <Field label={t.speed}>{props => <Select {...props} value={form.speed} onValueChange={speed => setForm({ ...form, speed: speed as "normal" | "urgent" })} options={[{ value: "normal", label: t.normal }, { value: "urgent", label: t.urgent }]} />}</Field>
        <Field label={t.scope}>{props => <TextArea {...props} value={form.scope} onChange={event => setForm({ ...form, scope: event.target.value })} />}</Field>
        <Field label={t.deliver}>{props => <TextInput {...props} type="date" value={form.deliverBy} onChange={event => setForm({ ...form, deliverBy: event.target.value })} />}</Field>
        {quoted ? <Field label={t.quote}>{props => <TextInput {...props} inputMode="decimal" dir="ltr" value={form.quote} onChange={event => setForm({ ...form, quote: event.target.value })} />}</Field> : null}
        <Button type="submit" disabled={create.isPending || !appsFit(form.sku, form.apps) || !form.buyerEmail || !form.sku || form.scope.trim().length < 10 || !form.deliverBy}>{t.create}</Button>
        {create.data ? <p className="text-sm" data-pay-link>{t.link}: <span dir="ltr">{origin}{create.data.payPath}</span> · {storeMoney(create.data.totalHalalas, language)}</p> : null}
      </CheckedForm>
      <div className="flex flex-col gap-2">
        <h3 className="font-semibold">{t.orders}</h3>
        {error(orders.error)}{error(record.error)}{error(stop.error)}
        {orders.data && !orders.data.length ? <p className="text-sm text-muted-foreground">{t.none}</p> : null}
        <ul className="flex flex-col gap-2">
          {(orders.data ?? []).map(order => (
            <li key={order.id} className="flex flex-col gap-1 rounded-lg border p-3 text-sm" data-service-order-row={order.status}>
              <div className="flex flex-wrap items-center gap-2"><strong>{order.name[lang]}</strong><Badge tone={order.status === "paid" ? "success" : "neutral"}>{t[order.status as "paid"] ?? order.status}</Badge><span>{storeMoney(order.totalHalalas, language)}</span><span>{t.deliver}: {order.deliverBy}</span>{order.apps.length ? <span data-order-apps>{order.apps.map(app => APP_NAMES[app][language]).join(language === "en" ? ", " : "، ")}</span> : null}</div>
              <span dir="ltr" className="text-muted-foreground">{order.buyerEmail} · {payLink(order.id)}</span>
              {order.status === "awaiting_payment" ? (
                <div className="flex flex-wrap items-end gap-2">
                  {account.data?.transfer ? (<>
                    <TextInput aria-label={t.ref} dir="ltr" value={refs[order.id] ?? ""} onChange={event => setRefs({ ...refs, [order.id]: event.target.value })} />
                    <Button type="button" disabled={record.isPending || (refs[order.id] ?? "").trim().length < 3} onClick={() => record.mutate({ id: order.id, bankRef: refs[order.id] ?? "" })}>{t.received}</Button>
                  </>) : null}
                  <Button type="button" variant="secondary" disabled={stop.isPending} onClick={() => stop.mutate({ id: order.id })}>{t.stop}</Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
