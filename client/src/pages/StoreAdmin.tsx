import { CheckedForm } from "@/components/CheckedForm";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Badge, Button, Card, Checkbox, DirectionProvider, Field, PageIntro, Select, TextArea, TextInput } from "@/components/ds";
import { formatDateTime } from "@/components/ds/format";
import { storeMoney, unitLabel } from "@/components/store/money";
import { StoreAdminSales } from "@/components/store/StoreAdminSales";
import { StoreAdminPosts } from "@/components/store/StoreAdminPosts";
import { StoreAdminServiceOrders } from "@/components/store/StoreAdminServiceOrders";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { vatOf } from "@shared/storeVat";
import React, { useState } from "react";
import { Link } from "wouter";
import "./Products.store.css";

// Owner's orders 2026-12-21 (D126-STORE): the store owner's own screen. He edits a price, creates or changes an offer (percent or fixed, on one or more
// items, two moments, an optional code, a number of people), and invites past buyers who agreed to hear from us. Whether he may is decided on the SERVER
// (users.role = 'admin', read on every call); this page only shows what the server answers. Every change lands in the log at the bottom.
const TOOLS = ["ZERO_DATA_ENTRY", "AUTOPILOT", "INVEST"] as const;
const toHalalas = (text: string) => { const value = Number(text.trim().replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x660))); return Number.isFinite(value) && value > 0 ? Math.round(value * 100) : null; };
const localInput = (iso: string) => { const d = new Date(iso); const pad = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };

export default function StoreAdmin() {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : "ar";
  const t = pickLanguage(language, {
    ar: { codes: "أكواد الاشتراك المجاني", title: "إدارة المتجر", summary: "الأسعار والعروض والدعوات. كل تغيير يُسجَّل باسمك ووقته، ويسري على عمليات الشراء الجديدة فقط.", store: "المتجر", prices: "الأسعار", pricesLine: "بالريال قبل ضريبة 15%. اترك الحقل فارغاً ليصير المنتج «بعرض سعر».", save: "احفظ", saved: "حُفظ", vat: "الضريبة", total: "الإجمالي", offers: "العروض", newOffer: "عرض جديد", titleAr: "اسم العرض بالعربية", titleEn: "اسم العرض بالإنجليزية", kind: "نوع الخصم", percent: "نسبة %", fixed: "مبلغ ثابت (ريال)", value: "قيمة الخصم", items: "المنتجات المشمولة", starts: "يبدأ", ends: "ينتهي", code: "رمز (اختياري)", people: "عدد الأشخاص (اختياري)", showSeats: "أظهر المقاعد المتبقية في المتجر", active: "مفعّل", create: "أنشئ العرض", creating: "ننشئ…", used: (u: number, m: number | null) => m === null ? `استفاد ${u}` : `استفاد ${u} من ${m}، بقي ${Math.max(0, m - u)}`, live: "يعمل الآن", notLive: "لا يعمل الآن", on: "أوقف", off: "فعّل", invites: "الدعوات", invitesLine: (o: number, w: number) => `وافق على الرسائل ${o} مشترٍ، وألغى ${w}. لا تصل الدعوة إلا لمن وافق، ولا تعرض عليه ما يملكه، وفيها رابط إلغاء بضغطة.`, audience: "مَن اشترى", promote: "ما تعرضه عليهم", subjectAr: "العنوان بالعربية", subjectEn: "العنوان بالإنجليزية", bodyAr: "النص بالعربية", bodyEn: "النص بالإنجليزية", preview: "اعرض المعاينة", reaches: (n: number) => `تصل إلى ${n} ${n === 1 ? "شخص" : "أشخاص"}.`, send: (n: number) => `أرسل إلى ${n}`, sending: "نرسل…", sent: (n: number) => `أُرسلت إلى ${n}.`, log: "سجل التغييرات", none: "لا شيء بعد.", denied: "هذه الشاشة لمالك المتجر وحده." },
    en: { codes: "Free access codes", title: "Store admin", summary: "Prices, offers and invitations. Every change is logged with your name and time, and applies to new purchases only.", store: "Store", prices: "Prices", pricesLine: "In SAR before the 15% VAT. Leave a field empty to make the product «on quote».", save: "Save", saved: "Saved", vat: "VAT", total: "Total", offers: "Offers", newOffer: "New offer", titleAr: "Offer name in Arabic", titleEn: "Offer name in English", kind: "Discount type", percent: "Percent %", fixed: "Fixed amount (SAR)", value: "Discount", items: "Products included", starts: "Starts", ends: "Ends", code: "Code (optional)", people: "Number of people (optional)", showSeats: "Show the seats left in the store", active: "On", create: "Create the offer", creating: "Creating…", used: (u: number, m: number | null) => m === null ? `${u} used it` : `${u} of ${m} used it, ${Math.max(0, m - u)} left`, live: "Running now", notLive: "Not running now", on: "Switch off", off: "Switch on", invites: "Invitations", invitesLine: (o: number, w: number) => `${o} buyers agreed to messages and ${w} withdrew. An invitation reaches only those who agreed, never offers what they own, and carries a one-click unsubscribe.`, audience: "Who bought", promote: "What to offer them", subjectAr: "Subject in Arabic", subjectEn: "Subject in English", bodyAr: "Message in Arabic", bodyEn: "Message in English", preview: "Preview", reaches: (n: number) => `Reaches ${n} ${n === 1 ? "person" : "people"}.`, send: (n: number) => `Send to ${n}`, sending: "Sending…", sent: (n: number) => `Sent to ${n}.`, log: "Change log", none: "Nothing yet.", denied: "This screen is for the store owner only." },
    ur: { codes: "مفت رسائی کے کوڈ", title: "اسٹور انتظام", summary: "قیمتیں، پیشکشیں اور دعوتیں۔ ہر تبدیلی آپ کے نام اور وقت کے ساتھ درج ہوتی ہے اور صرف نئی خریداری پر لاگو ہوتی ہے۔", store: "اسٹور", prices: "قیمتیں", pricesLine: "15% VAT سے پہلے ریال میں۔ خانہ خالی چھوڑیں تو پروڈکٹ «قیمت پر بات» ہوگی۔", save: "محفوظ", saved: "محفوظ ہو گیا", vat: "ٹیکس", total: "کل", offers: "پیشکشیں", newOffer: "نئی پیشکش", titleAr: "پیشکش کا نام عربی میں", titleEn: "پیشکش کا نام انگریزی میں", kind: "رعایت کی قسم", percent: "فیصد %", fixed: "مقررہ رقم (ریال)", value: "رعایت", items: "شامل پروڈکٹس", starts: "شروع", ends: "ختم", code: "کوڈ (اختیاری)", people: "افراد کی تعداد (اختیاری)", showSeats: "اسٹور میں باقی نشستیں دکھائیں", active: "فعال", create: "پیشکش بنائیں", creating: "بن رہی ہے…", used: (u: number, m: number | null) => m === null ? `${u} نے استعمال کی` : `${m} میں سے ${u} نے استعمال کی، ${Math.max(0, m - u)} باقی`, live: "ابھی جاری", notLive: "ابھی جاری نہیں", on: "بند کریں", off: "چالو کریں", invites: "دعوتیں", invitesLine: (o: number, w: number) => `${o} خریداروں نے اجازت دی اور ${w} نے واپس لی۔`, audience: "کس نے خریدا", promote: "انہیں کیا پیش کریں", subjectAr: "عنوان عربی میں", subjectEn: "عنوان انگریزی میں", bodyAr: "پیغام عربی میں", bodyEn: "پیغام انگریزی میں", preview: "پیش نظارہ", reaches: (n: number) => `${n} افراد تک پہنچتی ہے۔`, send: (n: number) => `${n} کو بھیجیں`, sending: "بھیجا جا رہا ہے…", sent: (n: number) => `${n} کو بھیجی گئی۔`, log: "تبدیلیوں کا ریکارڈ", none: "ابھی کچھ نہیں۔", denied: "یہ اسکرین صرف اسٹور کے مالک کے لیے ہے۔" },
  });
  const utils = trpc.useUtils();
  const overview = trpc.storeCommerce.adminOverview.useQuery(undefined, { retry: false });
  const refresh = () => { void utils.storeCommerce.adminOverview.invalidate(); void utils.storeCommerce.storefront.invalidate(); };
  const data = overview.data?.allowed ? overview.data : undefined;

  // prices
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const setPrice = trpc.storeCommerce.setPrice.useMutation({ onSuccess: refresh });

  // a new offer
  const now = Date.now();
  const blank = { titleAr: "", titleEn: "", kind: "percent" as "percent" | "fixed", value: "", skus: [] as string[], startsAt: localInput(new Date(now).toISOString()), endsAt: localInput(new Date(now + 7 * 86_400_000).toISOString()), code: "", maxPeople: "", showSeatsLeft: true, active: true };
  const [draft, setDraft] = useState(blank);
  const createOffer = trpc.storeCommerce.createOffer.useMutation({ onSuccess: () => { setDraft(blank); refresh(); } });
  const updateOffer = trpc.storeCommerce.updateOffer.useMutation({ onSuccess: refresh });
  const offerValue = draft.kind === "percent" ? Number(draft.value) : toHalalas(draft.value) ?? 0;

  // an invitation
  const [campaign, setCampaign] = useState({ audienceTools: [] as (typeof TOOLS)[number][], promoteSkus: [] as string[], subjectAr: "", subjectEn: "", bodyAr: "", bodyEn: "" });
  const [previewOn, setPreviewOn] = useState(false);
  const campaignInput = { ...campaign, offerId: null };
  const preview = trpc.storeCommerce.previewCampaign.useQuery(campaignInput, { enabled: previewOn, retry: false });
  const send = trpc.storeCommerce.sendCampaign.useMutation({ onSuccess: refresh });
  const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter(item => item !== value) : [...list, value]);

  if (overview.error || overview.data?.allowed === false) {
    return (
      <DirectionProvider direction="a"><main className="store-c min-h-screen bg-background text-foreground"><div className="mx-auto max-w-3xl px-4 py-8">
        <p role="alert" className="text-base font-semibold">{t.denied}</p><Link href="/products" className="text-primary underline">{t.store}</Link>
      </div></main></DirectionProvider>
    );
  }
  const name = (sku: string) => data?.prices.find(p => p.sku === sku)?.name[lang] ?? sku;
  return (
    <DirectionProvider direction="a">
      <main className="store-c min-h-screen bg-background text-foreground" data-page="store-admin">
        <header className="sticky top-0 z-10 border-b border-border bg-background/95"><div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 md:px-8">
          <Link href="/products" className="flex items-center gap-2.5"><img src="/brand/icon-primary.svg" alt="" width={32} height={32} className="rounded-[10px] ring-1 ring-border" /><span dir="ltr" className="text-lg font-bold">Dashio</span></Link>
          <LanguageToggle dark />
        </div></header>
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-6 md:px-8">
          <PageIntro title={t.title} summary={t.summary} />
          <Link href="/store-admin/codes" className="inline-flex min-h-11 w-fit items-center rounded-md border border-input bg-card px-4 text-sm font-semibold" data-cta="access-codes">{t.codes}</Link>
          {data ? <StoreAdminSales prices={data.prices} /> : null}
          {data ? <StoreAdminServiceOrders prices={data.prices} /> : null}
          {data ? <StoreAdminPosts /> : null}

          <section className="flex flex-col gap-3" aria-label={t.prices} data-section="admin-prices">
            <div><h2 className="text-xl font-semibold">{t.prices}</h2><p className="text-sm text-muted-foreground">{t.pricesLine}</p></div>
            <div className="grid gap-3 md:grid-cols-2">
              {(data?.prices ?? []).map(price => {
                const text = drafts[price.sku] ?? (price.amountHalalas === null ? "" : String(price.amountHalalas / 100));
                const halalas = text.trim() === "" ? null : toHalalas(text);
                const invalid = text.trim() !== "" && halalas === null;
                return (
                  <Card key={price.sku} className="flex flex-col gap-2 p-4" data-admin-price={price.sku}>
                    <div className="flex flex-wrap items-baseline justify-between gap-2"><h3 className="text-base font-semibold">{price.name[lang]}</h3><span className="text-sm text-muted-foreground">{unitLabel(price.unit, language)}</span></div>
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                      <Field label={`${t.prices} (${lang === "en" ? "SAR" : "ريال"})`}>{props => <TextInput {...props} dir="ltr" inputMode="decimal" invalid={invalid} value={text} onChange={event => setDrafts({ ...drafts, [price.sku]: event.target.value })} />}</Field>
                      <Button type="button" disabled={invalid || halalas === price.amountHalalas || setPrice.isPending} onClick={() => setPrice.mutate({ sku: price.sku, amountHalalas: halalas })}>{t.save}</Button>
                    </div>
                    {halalas !== null ? <p className="text-sm text-muted-foreground">{t.vat} {storeMoney(vatOf(halalas), language)} · {t.total} {storeMoney(halalas + vatOf(halalas), language)}</p> : null}
                  </Card>
                );
              })}
            </div>
            {setPrice.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(setPrice.error, language)}</p> : null}
          </section>

          <section className="flex flex-col gap-3" aria-label={t.offers} data-section="admin-offers">
            <h2 className="text-xl font-semibold">{t.offers}</h2>
            {(data?.offers ?? []).length === 0 ? <p className="text-sm text-muted-foreground">{t.none}</p> : null}
            <div className="grid gap-3 md:grid-cols-2">
              {(data?.offers ?? []).map(offer => (
                <Card key={offer.id} className="flex flex-col gap-2 p-4" data-admin-offer={offer.id}>
                  <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="text-base font-semibold">{offer.title[lang]}</h3><Badge tone={offer.live ? "success" : "neutral"}>{offer.live ? t.live : t.notLive}</Badge></div>
                  <p className="text-sm">{offer.kind === "percent" ? `${offer.value}%` : storeMoney(offer.value, language)} · {offer.skus.map(name).join(lang === "en" ? ", " : "، ")}</p>
                  <p className="text-sm text-muted-foreground">{formatDateTime(offer.startsAt, language)} – {formatDateTime(offer.endsAt, language)}{offer.code ? <> · <span dir="ltr">{offer.code}</span></> : null}</p>
                  <p className="text-sm font-semibold" data-used>{t.used(offer.used, offer.maxPeople)}</p>
                  <div><Button variant="secondary" type="button" disabled={updateOffer.isPending} onClick={() => updateOffer.mutate({ id: offer.id, titleAr: offer.title.ar, titleEn: offer.title.en, kind: offer.kind, value: offer.value, skus: offer.skus, startsAt: offer.startsAt, endsAt: offer.endsAt, code: offer.code, maxPeople: offer.maxPeople, showSeatsLeft: offer.showSeatsLeft, active: !offer.active })}>{offer.active ? t.on : t.off}</Button></div>
                </Card>
              ))}
            </div>
            {updateOffer.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(updateOffer.error, language)}</p> : null}
            <Card className="p-4"><CheckedForm serverError={createOffer.error} className="flex flex-col gap-3" aria-label={t.newOffer} onSubmit={(event: React.FormEvent) => { event.preventDefault(); createOffer.mutate({ titleAr: draft.titleAr, titleEn: draft.titleEn, kind: draft.kind, value: offerValue, skus: draft.skus, startsAt: new Date(draft.startsAt).toISOString(), endsAt: new Date(draft.endsAt).toISOString(), code: draft.code.trim() || null, maxPeople: draft.maxPeople.trim() ? Number(draft.maxPeople) : null, showSeatsLeft: draft.showSeatsLeft, active: draft.active }); }}>
              <h3 className="text-base font-semibold">{t.newOffer}</h3>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label={t.titleAr}>{props => <TextInput {...props} value={draft.titleAr} maxLength={160} onChange={event => setDraft({ ...draft, titleAr: event.target.value })} />}</Field>
                <Field label={t.titleEn}>{props => <TextInput {...props} dir="ltr" value={draft.titleEn} maxLength={160} onChange={event => setDraft({ ...draft, titleEn: event.target.value })} />}</Field>
                <Field label={t.kind}>{props => <Select id={props.id} aria-label={t.kind} value={draft.kind} onValueChange={value => setDraft({ ...draft, kind: value as "percent" | "fixed" })} options={[{ value: "percent", label: t.percent }, { value: "fixed", label: t.fixed }]} />}</Field>
                <Field label={t.value}>{props => <TextInput {...props} dir="ltr" inputMode="decimal" value={draft.value} onChange={event => setDraft({ ...draft, value: event.target.value })} />}</Field>
                <Field label={t.starts}>{props => <TextInput {...props} type="datetime-local" dir="ltr" value={draft.startsAt} onChange={event => setDraft({ ...draft, startsAt: event.target.value })} />}</Field>
                <Field label={t.ends}>{props => <TextInput {...props} type="datetime-local" dir="ltr" value={draft.endsAt} onChange={event => setDraft({ ...draft, endsAt: event.target.value })} />}</Field>
                <Field label={t.code}>{props => <TextInput {...props} dir="ltr" value={draft.code} maxLength={40} onChange={event => setDraft({ ...draft, code: event.target.value })} />}</Field>
                <Field label={t.people}>{props => <TextInput {...props} dir="ltr" inputMode="numeric" value={draft.maxPeople} onChange={event => setDraft({ ...draft, maxPeople: event.target.value })} />}</Field>
              </div>
              <fieldset className="flex flex-col gap-2"><legend className="text-sm font-medium">{t.items}</legend>
                <div className="grid gap-2 sm:grid-cols-2">{(data?.prices ?? []).map(price => <Checkbox key={price.sku} checked={draft.skus.includes(price.sku)} onCheckedChange={() => setDraft({ ...draft, skus: toggle(draft.skus, price.sku) })}>{price.name[lang]}</Checkbox>)}</div>
              </fieldset>
              <Checkbox checked={draft.showSeatsLeft} onCheckedChange={value => setDraft({ ...draft, showSeatsLeft: value })}>{t.showSeats}</Checkbox>
              <Checkbox checked={draft.active} onCheckedChange={value => setDraft({ ...draft, active: value })}>{t.active}</Checkbox>
              <div><Button type="submit" disabled={createOffer.isPending}>{createOffer.isPending ? t.creating : t.create}</Button></div>
              {createOffer.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(createOffer.error, language)}</p> : null}
            </CheckedForm></Card>
          </section>

          <section className="flex flex-col gap-3" aria-label={t.invites} data-section="admin-invites">
            <div><h2 className="text-xl font-semibold">{t.invites}</h2><p className="text-sm text-muted-foreground">{t.invitesLine(data?.consent.optedIn ?? 0, data?.consent.withdrawn ?? 0)}</p></div>
            <Card className="flex flex-col gap-3 p-4">
              <fieldset className="flex flex-col gap-2"><legend className="text-sm font-medium">{t.audience}</legend>
                <div className="flex flex-wrap gap-3">{TOOLS.map(tool => <Checkbox key={tool} checked={campaign.audienceTools.includes(tool)} onCheckedChange={() => { setPreviewOn(false); setCampaign({ ...campaign, audienceTools: toggle(campaign.audienceTools, tool) }); }}>{tool === "ZERO_DATA_ENTRY" ? "Zero Data Entry" : tool === "AUTOPILOT" ? "Autopilot" : "Invest"}</Checkbox>)}</div>
              </fieldset>
              <fieldset className="flex flex-col gap-2"><legend className="text-sm font-medium">{t.promote}</legend>
                <div className="grid gap-2 sm:grid-cols-2">{(data?.prices ?? []).map(price => <Checkbox key={price.sku} checked={campaign.promoteSkus.includes(price.sku)} onCheckedChange={() => { setPreviewOn(false); setCampaign({ ...campaign, promoteSkus: toggle(campaign.promoteSkus, price.sku) }); }}>{price.name[lang]}</Checkbox>)}</div>
              </fieldset>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label={t.subjectAr}>{props => <TextInput {...props} value={campaign.subjectAr} maxLength={160} onChange={event => { setPreviewOn(false); setCampaign({ ...campaign, subjectAr: event.target.value }); }} />}</Field>
                <Field label={t.subjectEn}>{props => <TextInput {...props} dir="ltr" value={campaign.subjectEn} maxLength={160} onChange={event => { setPreviewOn(false); setCampaign({ ...campaign, subjectEn: event.target.value }); }} />}</Field>
                <Field label={t.bodyAr}>{props => <TextArea {...props} value={campaign.bodyAr} maxLength={2000} onChange={event => { setPreviewOn(false); setCampaign({ ...campaign, bodyAr: event.target.value }); }} />}</Field>
                <Field label={t.bodyEn}>{props => <TextArea {...props} dir="ltr" value={campaign.bodyEn} maxLength={2000} onChange={event => { setPreviewOn(false); setCampaign({ ...campaign, bodyEn: event.target.value }); }} />}</Field>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" type="button" onClick={() => setPreviewOn(true)}>{t.preview}</Button>
                {previewOn && preview.data ? <Button type="button" data-cta="send-campaign" disabled={preview.data.recipients === 0 || send.isPending} onClick={() => send.mutate(campaignInput)}>{send.isPending ? t.sending : t.send(preview.data.recipients)}</Button> : null}
              </div>
              {previewOn && preview.data ? <p role="status" className="text-sm font-semibold">{t.reaches(preview.data.recipients)}</p> : null}
              {previewOn && preview.data?.sample ? <pre className="max-h-72 overflow-auto whitespace-pre-wrap rounded-[var(--radius)] border border-border bg-muted p-3 text-sm" data-sample>{preview.data.sample.subject}{"\n\n"}{preview.data.sample.text}</pre> : null}
              {preview.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(preview.error, language)}</p> : null}
              {send.data ? <p role="status" className="text-sm font-semibold">{t.sent(send.data.sent)}</p> : null}
              {send.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(send.error, language)}</p> : null}
            </Card>
          </section>

          <section className="flex flex-col gap-2" aria-label={t.log} data-section="admin-log">
            <h2 className="text-xl font-semibold">{t.log}</h2>
            {(data?.log ?? []).length === 0 ? <p className="text-sm text-muted-foreground">{t.none}</p> : (
              <ul className="flex flex-col gap-1 text-sm">{data!.log.map(entry => <li key={`${entry.entityId}-${entry.at}-${entry.action}`} className="border-b border-border py-1.5"><b>{entry.actor}</b> · {formatDateTime(entry.at, language)} · {entry.entity} {entry.entity === "price" ? name(entry.entityId) : ""} · {entry.action}{entry.entity === "price" ? ` · ${JSON.stringify(entry.before)} → ${JSON.stringify(entry.after)}` : ""}</li>)}</ul>
            )}
          </section>
        </div>
      </main>
    </DirectionProvider>
  );
}
