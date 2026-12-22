import { CheckedForm } from "@/components/CheckedForm";
import { Badge, Button, Card, Field, Select, TextInput } from "@/components/ds";
import { formatDateTime } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import React, { useState } from "react";
import { storeMoney } from "./money";

// D126 journey (2026-12-22): the three things between a visitor's trial and the first collected sale, on the store owner's screen.
//   1. trial requests: a visitor's phone identity waits for the owner's review (no free phone check exists, decision M79). Before this section no screen
//      listed them, so every visitor stayed at «under review» for ever. Approve or refuse; the number itself never leaves the server, only the e-mail.
//   2. the last trials: who tried which tool, when it ended, and whether they bought it since — the people to follow up.
//   3. activate after a bank transfer (D-37): the owner types the customer's e-mail, the item and the transfer reference from his bank statement; the server
//      takes the price from the store, refuses a reference it already recorded, and opens only that item's tools.
// Whether he may is decided on the SERVER on every call (users.role = 'admin'); this section only shows what the server answers.
export function StoreAdminSales({ prices }: { prices: { sku: string; name: { ar: string; en: string }; amountHalalas: number | null; tools: string[] }[] }) {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "ar";
  const t = pickLanguage(language, {
    ar: { pending: "طلبات التجربة", pendingLine: "زائر أدخل رقم جواله ليجرّب أداة. وافق ليبدأ تجربته، أو ارفض. يُحفظ أثر الرقم المشفّر فقط.", none: "لا شيء الآن.", approve: "وافق", reject: "ارفض", accounts: "الحسابات", trials: "آخر التجارب", trialsLine: "من جرّب، ومتى انتهت تجربته، وهل اشترى بعدها.", ended: "انتهت", running: "جارية", bought: "اشترى", notBought: "لم يشترِ", bank: "تفعيل بعد تحويل بنكي", bankLine: "بعد أن ترى المبلغ في حسابك البنكي: اكتب بريد العميل في داشيو والمنتج ومرجع التحويل. السعر من المتجر، ولا يُسجَّل المرجع نفسه مرتين.", email: "بريد العميل في داشيو", item: "المنتج", ref: "مرجع التحويل", record: "فعّل الشراء", recording: "نسجّل…", recorded: (total: string) => `فُعّل. المسجَّل ${total} شاملاً الضريبة، والتصدير مفتوح لحساب العميل.`, history: "التحويلات المسجّلة" },
    en: { pending: "Trial requests", pendingLine: "A visitor entered a mobile number to try a tool. Approve to start their trial, or refuse. Only the number's encrypted trace is kept.", none: "Nothing now.", approve: "Approve", reject: "Refuse", accounts: "Accounts", trials: "Recent trials", trialsLine: "Who tried, when their trial ended, and whether they bought since.", ended: "Ended", running: "Running", bought: "Bought", notBought: "Not bought", bank: "Activate after a bank transfer", bankLine: "Once you see the money in your bank account: type the customer's DASHIO e-mail, the item and the transfer reference. The price comes from the store, and the same reference is never recorded twice.", email: "Customer's DASHIO e-mail", item: "Item", ref: "Transfer reference", record: "Activate the purchase", recording: "Recording…", recorded: (total: string) => `Activated. Recorded ${total} including VAT; export is open for the customer's account.`, history: "Recorded transfers" },
    ur: { pending: "ٹرائل کی درخواستیں", pendingLine: "ایک زائر نے ٹول آزمانے کے لیے موبائل نمبر دیا۔ منظور کریں تو ٹرائل شروع ہوگا، یا رد کریں۔ صرف نمبر کا خفیہ نشان رکھا جاتا ہے۔", none: "ابھی کچھ نہیں۔", approve: "منظور", reject: "رد", accounts: "اکاؤنٹس", trials: "حالیہ ٹرائل", trialsLine: "کس نے آزمایا، ٹرائل کب ختم ہوا، اور کیا بعد میں خریدا۔", ended: "ختم", running: "جاری", bought: "خریدا", notBought: "نہیں خریدا", bank: "بینک منتقلی کے بعد فعال کریں", bankLine: "جب رقم آپ کے بینک میں نظر آئے: گاہک کی داشیو ای میل، پروڈکٹ اور منتقلی کا حوالہ لکھیں۔ قیمت اسٹور سے آتی ہے، اور ایک حوالہ دو بار درج نہیں ہوتا۔", email: "گاہک کی داشیو ای میل", item: "پروڈکٹ", ref: "منتقلی کا حوالہ", record: "خریداری فعال کریں", recording: "درج ہو رہا ہے…", recorded: (total: string) => `فعال۔ ${total} ٹیکس سمیت درج؛ گاہک کے اکاؤنٹ کے لیے ایکسپورٹ کھلا ہے۔`, history: "درج شدہ منتقلیاں" },
  });
  const utils = trpc.useUtils();
  const pending = trpc.productTrials.pendingIdentities.useQuery(undefined, { retry: false });
  const trials = trpc.productTrials.recentTrials.useQuery(undefined, { retry: false });
  const transfers = trpc.storeCommerce.bankTransfers.useQuery(undefined, { retry: false });
  const review = trpc.productTrials.reviewIdentity.useMutation({ onSuccess: () => { void utils.productTrials.pendingIdentities.invalidate(); } });
  const sellable = prices.filter(price => price.amountHalalas !== null && price.tools.length > 0);
  const [form, setForm] = useState({ email: "", sku: sellable[0]?.sku ?? "", transferRef: "" });
  const record = trpc.storeCommerce.recordBankTransfer.useMutation({ onSuccess: () => { setForm(current => ({ ...current, email: "", transferRef: "" })); void utils.storeCommerce.bankTransfers.invalidate(); void utils.productTrials.recentTrials.invalidate(); } });
  const nameOf = (sku: string | null) => prices.find(price => price.sku === sku)?.name[lang] ?? sku ?? "";
  const now = Date.now();
  return (
    <>
      <section className="flex flex-col gap-3" aria-label={t.pending} data-section="admin-trial-requests">
        <div><h2 className="text-xl font-semibold">{t.pending}</h2><p className="text-sm text-muted-foreground">{t.pendingLine}</p></div>
        {pending.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(pending.error, language)}</p> : null}
        {(pending.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">{t.none}</p> : (
          <div className="grid gap-3 md:grid-cols-2">
            {pending.data!.map(item => (
              <Card key={item.identityId} className="flex flex-col gap-2 p-4" data-trial-request={item.identityId}>
                <p className="text-sm" dir="ltr">{item.emails.join(" · ") || "—"}</p>
                <p className="text-xs text-muted-foreground">{formatDateTime(item.createdAt, language)} · {t.accounts}: {item.accounts}</p>
                <div className="flex gap-2">
                  <Button type="button" data-cta="approve-identity" disabled={review.isPending} onClick={() => review.mutate({ identityId: item.identityId, approve: true })}>{t.approve}</Button>
                  <Button type="button" variant="secondary" data-cta="reject-identity" disabled={review.isPending} onClick={() => review.mutate({ identityId: item.identityId, approve: false })}>{t.reject}</Button>
                </div>
              </Card>
            ))}
          </div>
        )}
        {review.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(review.error, language)}</p> : null}
      </section>

      <section className="flex flex-col gap-3" aria-label={t.trials} data-section="admin-recent-trials">
        <div><h2 className="text-xl font-semibold">{t.trials}</h2><p className="text-sm text-muted-foreground">{t.trialsLine}</p></div>
        {(trials.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">{t.none}</p> : (
          <ul className="flex flex-col gap-1 text-sm">{trials.data!.map(item => (
            <li key={`${item.product}-${item.startedAt}-${item.email}`} className="flex flex-wrap items-center gap-2 border-b border-border py-1.5" data-trial={item.product}>
              <span dir="ltr">{item.email ?? "—"}</span><span>· {item.product}</span><span>· {formatDateTime(item.startedAt, language)}</span>
              <Badge tone="neutral">{new Date(item.endsAt).getTime() > now ? t.running : t.ended}</Badge>
              <Badge tone={item.paid ? "success" : "neutral"}>{item.paid ? t.bought : t.notBought}</Badge>
            </li>
          ))}</ul>
        )}
      </section>

      <section className="flex flex-col gap-3" aria-label={t.bank} data-section="admin-bank-transfer">
        <div><h2 className="text-xl font-semibold">{t.bank}</h2><p className="text-sm text-muted-foreground">{t.bankLine}</p></div>
        <Card className="p-4">
          <CheckedForm serverError={record.error} className="flex flex-col gap-3 md:flex-row md:items-end" aria-label={t.bank} onSubmit={(event: React.FormEvent) => { event.preventDefault(); record.mutate({ email: form.email.trim(), sku: form.sku, transferRef: form.transferRef.trim() }); }}>
            <Field label={t.email}>{props => <TextInput {...props} type="email" data-field="buyer-email" dir="ltr" autoComplete="off" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} />}</Field>
            <Field label={t.item}>{props => <Select {...props} value={form.sku} onValueChange={value => setForm({ ...form, sku: value })} options={sellable.map(price => ({ value: price.sku, label: `${price.name[lang]} · ${storeMoney(price.amountHalalas as number, language)}` }))} />}</Field>
            <Field label={t.ref}>{props => <TextInput {...props} data-field="transfer-ref" dir="ltr" autoComplete="off" maxLength={40} value={form.transferRef} onChange={event => setForm({ ...form, transferRef: event.target.value })} />}</Field>
            <Button type="submit" data-cta="record-bank-transfer" disabled={record.isPending || !form.email.trim() || !form.sku || form.transferRef.trim().length < 4}>{record.isPending ? t.recording : t.record}</Button>
          </CheckedForm>
          {record.data ? <p role="status" className="mt-3 text-sm font-semibold" data-recorded>{t.recorded(storeMoney(record.data.totalHalalas, language))}</p> : null}
        </Card>
        <h3 className="text-base font-semibold">{t.history}</h3>
        {(transfers.data ?? []).length === 0 ? <p className="text-sm text-muted-foreground">{t.none}</p> : (
          <ul className="flex flex-col gap-1 text-sm">{transfers.data!.map(item => (
            <li key={item.ref} className="border-b border-border py-1.5" data-transfer={item.ref}><span dir="ltr">{item.ref}</span> · <span dir="ltr">{item.email ?? "—"}</span> · {nameOf(item.sku)} · {storeMoney((item.netHalalas ?? 0) + (item.vatHalalas ?? 0), language)} · {formatDateTime(item.paidAt, language)}</li>
          ))}</ul>
        )}
      </section>
    </>
  );
}
