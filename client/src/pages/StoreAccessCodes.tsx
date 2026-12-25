import { CheckedForm } from "@/components/CheckedForm";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Badge, Button, Card, DirectionProvider, Field, PageIntro, Select, TextInput, formatDate, type BadgeTone } from "@/components/ds";
import { accessLength, freeAccessMessage, riyadhDate } from "@/components/store/accessLength";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import React, { useState } from "react";
import { Link } from "wouter";
import "./Products.store.css";
import "./storeAccessCodes.css";

// Owner, 2026-12-24: he makes a free-access code from his phone (which tool, for how long), copies it, sees who used it, and stops it. Whether he may is
// decided on the SERVER (server/storeAccessCodes.ts, users.role = 'admin' on every call); this page only shows what the server answers. The readable code
// lives in this page's state only while it is shown: never in the address, the browser's storage or the query cache.
const DAY = 86_400_000;
const LENGTHS = ["7-day", "1-month", "2-month", "3-month", "6-month", "12-month", "other"] as const;
/** A calendar day in Riyadh (YYYY-MM-DD) as the date field holds it, and that day's last moment there. */
const riyadhDay = (ms: number) => new Date(ms + 3 * 3_600_000).toISOString().slice(0, 10);
const endOfRiyadhDay = (day: string) => new Date(Date.parse(`${day}T00:00:00.000Z`) - 3 * 3_600_000 + DAY - 1);
const whole = (text: string) => { const latin = text.trim().replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x660)); return /^\d{1,4}$/.test(latin) ? Number(latin) : 0; };
const TONES: Record<string, BadgeTone> = { ready: "success", tool_closed: "warning", stopped: "neutral", expired: "neutral", full: "info" };

export default function StoreAccessCodes() {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : language === "ur" ? "ur" : "ar";
  const t = pickLanguage(language, {
    ar: { title: "أكواد الاشتراك المجاني", summary: "اختر الأداة والمدة، وانسخ الكود، وأرسله لمن تريد. يفتح الأداة بلا دفع ولا بطاقة، وينتهي وحده.", admin: "إدارة المتجر", make: "كود جديد", tool: "الأداة", closedMark: "مغلقة الآن", length: "المدة", other: "مدة أخرى", count: "العدد", unit: "الوحدة", day: "أيام", month: "أشهر", people: "كم شخصاً يستعمله", peopleHint: "شخص واحد إن لم تغيّره.", until: "آخر يوم لاستعماله", untilHint: "بعده لا يعمل الكود. من فعّله قبله يكمل مدته.", note: "لمن هذا الكود", noteHint: "تراه أنت وحدك.", create: "أنشئ الكود", creating: "ننشئ…", ready: "الكود جاهز", copy: "انسخ الكود", copyMessage: "انسخ رسالة للعميل", copied: "نُسخ", closedNow: "هذه الأداة مغلقة أمام ملفات العملاء حتى تجتاز فحص الدقة. يمكنك إنشاء الكود الآن، لكنه لا يفتحها قبل ذلك.", allClosed: "كل الأدوات مغلقة الآن أمام ملفات العملاء حتى تجتاز فحص الدقة، والكود لا يفتحها للعميل قبل ذلك. كودك يفتحها لحسابك أنت للتجربة.", list: "أكوادك", none: "لم تنشئ أي كود بعد.", used: (n: number, m: number) => `استعمله ${n} من ${m}`, usable: "يُستعمل حتى", show: "اعرض الكود", hide: "أخفِ", stop: "أوقف الكود", start: "شغّل الكود", stopHint: "إيقاف الكود يمنع استعماله من جديد، ولا يقطع مدة من فعّله.", people2: "من استعمله", ends: "ينتهي", ended: "انتهى", end: "أنهِ اشتراكه", confirmEnd: "تأكيد الإنهاء", keep: "تراجع", scope: "الأكواد لأدوات داشيو. أدوات تسليم والخدمات المنفذة لا تُفتح بها.", states: { ready: "يعمل", tool_closed: "ينتظر فتح الأداة", stopped: "موقوف", expired: "انتهى موعده", full: "اكتمل العدد" }, denied: "هذه الشاشة لمالك المتجر وحده.", store: "المتجر" },
    en: { title: "Free access codes", summary: "Choose a tool and a length, then copy the code. It opens the tool with no payment or card, and ends by itself.", admin: "Store admin", make: "New code", tool: "Tool", closedMark: "closed now", length: "Length", other: "Another length", count: "Number", unit: "Unit", day: "Days", month: "Months", people: "How many people can use it", peopleHint: "One person unless you change it.", until: "Last day to use it", untilHint: "After it the code does not work. Whoever used it before keeps their period.", note: "Who is it for", noteHint: "Only you see this.", create: "Make the code", creating: "Making…", ready: "The code is ready", copy: "Copy the code", copyMessage: "Copy a message for the customer", copied: "Copied", closedNow: "This tool is closed to customers' files until it passes its accuracy check. You can make the code now, but it will not open the tool before that.", allClosed: "Every tool is closed to customers' files now, until it passes its accuracy check. A code does not open them for a customer before that. Your own code opens them on your account, to try.", list: "Your codes", none: "You have not made a code yet.", used: (n: number, m: number) => `${n} of ${m} used it`, usable: "Usable until", show: "Show the code", hide: "Hide", stop: "Stop the code", start: "Start the code", stopHint: "Stopping a code prevents new use. It does not cut short anyone who already used it.", people2: "Who used it", ends: "Ends", ended: "Ended", end: "End their access", confirmEnd: "Confirm", keep: "Keep it", scope: "Codes are for DASHIO's tools. TASLEEM's products and done-for-you services are not opened by them.", states: { ready: "Working", tool_closed: "Waiting for the tool to open", stopped: "Stopped", expired: "Last day passed", full: "Number reached" }, denied: "This screen is for the store owner only.", store: "Store" },
    ur: { title: "مفت رسائی کے کوڈ", summary: "ٹول اور مدت چنیں، کوڈ کاپی کریں اور جسے چاہیں بھیجیں۔ یہ بغیر ادائیگی اور کارڈ کے ٹول کھولتا ہے اور خود ختم ہوتا ہے۔", admin: "اسٹور انتظام", make: "نیا کوڈ", tool: "ٹول", closedMark: "ابھی بند", length: "مدت", other: "دوسری مدت", count: "تعداد", unit: "اکائی", day: "دن", month: "ماہ", people: "کتنے افراد استعمال کریں", peopleHint: "تبدیل نہ کریں تو ایک شخص۔", until: "استعمال کی آخری تاریخ", untilHint: "اس کے بعد کوڈ کام نہیں کرتا۔ جو پہلے استعمال کر چکا وہ اپنی مدت پوری کرتا ہے۔", note: "یہ کوڈ کس کے لیے ہے", noteHint: "صرف آپ دیکھتے ہیں۔", create: "کوڈ بنائیں", creating: "بن رہا ہے…", ready: "کوڈ تیار ہے", copy: "کوڈ کاپی کریں", copyMessage: "گاہک کے لیے پیغام کاپی کریں", copied: "کاپی ہو گیا", closedNow: "یہ ٹول درستگی کی جانچ پاس کرنے تک گاہکوں کی فائلوں کے لیے بند ہے۔ کوڈ ابھی بنا سکتے ہیں، لیکن یہ اس سے پہلے ٹول نہیں کھولتا۔", allClosed: "تمام ٹول ابھی درستگی کی جانچ پاس کرنے تک گاہکوں کی فائلوں کے لیے بند ہیں، اور کوڈ انہیں گاہک کے لیے پہلے نہیں کھولتا۔ آپ کا اپنا کوڈ آزمائش کے لیے آپ کے اکاؤنٹ پر کھولتا ہے۔", list: "آپ کے کوڈ", none: "آپ نے ابھی کوئی کوڈ نہیں بنایا۔", used: (n: number, m: number) => `${m} میں سے ${n} نے استعمال کیا`, usable: "قابل استعمال تا", show: "کوڈ دکھائیں", hide: "چھپائیں", stop: "کوڈ بند کریں", start: "کوڈ چالو کریں", stopHint: "کوڈ بند کرنے سے نیا استعمال رک جاتا ہے، پہلے والوں کی مدت نہیں کٹتی۔", people2: "کس نے استعمال کیا", ends: "ختم", ended: "ختم ہو گیا", end: "رسائی ختم کریں", confirmEnd: "تصدیق", keep: "رہنے دیں", scope: "کوڈ داشیو کے ٹولز کے لیے ہیں۔ تسلیم کی مصنوعات اور خدمات ان سے نہیں کھلتیں۔", states: { ready: "کام کر رہا ہے", tool_closed: "ٹول کھلنے کا انتظار", stopped: "بند", expired: "تاریخ گزر گئی", full: "تعداد پوری" }, denied: "یہ اسکرین صرف اسٹور کے مالک کے لیے ہے۔", store: "اسٹور" },
  });
  const utils = trpc.useUtils();
  const overview = trpc.storeAccess.overview.useQuery(undefined, { retry: false });
  const refresh = () => { void utils.storeAccess.overview.invalidate(); };
  const data = overview.data?.allowed ? overview.data : undefined;
  const blank = { product: "", length: "1-month" as (typeof LENGTHS)[number], count: "1", unit: "month" as "day" | "month", people: "1", until: riyadhDay(Date.now() + 30 * DAY), note: "" };
  const [draft, setDraft] = useState(blank);
  // readable codes on screen now, by id; gone when the page closes
  const [shown, setShown] = useState<Record<string, string>>({});
  const [made, setMade] = useState<string | null>(null);
  const [copied, setCopied] = useState("");
  const [ending, setEnding] = useState("");
  const create = trpc.storeAccess.create.useMutation({ onSuccess: result => { setShown(now => ({ ...now, [result.id]: result.code })); setMade(result.id); setCopied(""); setDraft(now => ({ ...blank, product: now.product })); refresh(); } });
  const reveal = trpc.storeAccess.reveal.useMutation({ onSuccess: result => setShown(now => ({ ...now, [result.id]: result.code })) });
  const setActive = trpc.storeAccess.setActive.useMutation({ onSuccess: refresh });
  const endAccess = trpc.storeAccess.endAccess.useMutation({ onSuccess: () => { setEnding(""); refresh(); } });

  if (overview.error || overview.data?.allowed === false) {
    return (
      <DirectionProvider direction="a"><main className="store-c min-h-screen bg-background text-foreground"><div className="mx-auto max-w-3xl px-4 py-8">
        <p role="alert" className="text-base font-semibold">{overview.error ? getLocalizedProjectError(overview.error, language) : t.denied}</p><Link href="/products" className="text-primary underline">{t.store}</Link>
      </div></main></DirectionProvider>
    );
  }
  const tools = data?.tools ?? [];
  const product = draft.product || tools.find(tool => tool.open)?.id || tools[0]?.id || "";
  const chosen = tools.find(tool => tool.id === product);
  const nameOf = (id: string) => tools.find(tool => tool.id === id)?.name[lang] ?? id;
  const [presetCount, presetUnit] = draft.length === "other" ? [whole(draft.count), draft.unit] : [Number(draft.length.split("-")[0]), draft.length.split("-")[1] as "day" | "month"];
  const copy = (key: string, text: string) => { void navigator.clipboard?.writeText(text).then(() => setCopied(key), () => undefined); };
  type Code = NonNullable<typeof data>["codes"][number];
  const codeBox = (item: Code) => shown[item.id] ? (
    <div className="flex flex-col gap-2 rounded-[var(--radius)] border border-border bg-muted p-3" data-code-shown>
      <code dir="ltr" className="select-all break-all text-center text-xl font-bold ac-code">{shown[item.id]}</code>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button type="button" className="min-h-11" data-cta="copy-code" onClick={() => copy(`${item.id}-code`, shown[item.id])}>{copied === `${item.id}-code` ? t.copied : t.copy}</Button>
        <Button type="button" variant="secondary" className="min-h-11" data-cta="copy-message" onClick={() => copy(`${item.id}-message`, freeAccessMessage({ tool: nameOf(item.product), length: accessLength(item.lengthCount, item.lengthUnit, language), code: shown[item.id], link: `${window.location.origin}/redeem`, until: riyadhDate(item.usableUntil, language) }, language))}>{copied === `${item.id}-message` ? t.copied : t.copyMessage}</Button>
      </div>
    </div>
  ) : null;
  // the list's button is written left to right by its library; in Arabic and Urdu its words start at the right like every other field here
  const side = language === "en" ? undefined : "ac-side";
  const fresh = made ? data?.codes.find(item => item.id === made) : undefined;
  return (
    <DirectionProvider direction="a">
      <main className="store-c min-h-screen bg-background text-foreground" data-page="store-access-codes">
        <header className="sticky top-0 z-10 border-b border-border bg-background/95"><div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/products" className="flex min-h-11 items-center gap-2.5"><img src="/brand/icon-primary.svg" alt="" width={32} height={32} className="rounded-[10px] ring-1 ring-border" /><span dir="ltr" className="text-lg font-bold">Dashio</span></Link>
          <LanguageToggle dark />
        </div></header>
        <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-6">
          <Link href="/store-admin" className="inline-flex min-h-11 w-fit items-center text-sm text-primary underline">{t.admin}</Link>
          <PageIntro title={t.title} summary={t.summary} />
          {data && tools.every(tool => !tool.open) ? <p role="note" className="rounded-[var(--radius)] bg-warning-soft p-3 text-sm font-semibold text-warning-soft-foreground" data-all-closed>{t.allClosed}</p> : null}

          {data ? <Card className="p-4"><CheckedForm serverError={create.error} className="flex flex-col gap-4" aria-label={t.make} data-form="new-code" onSubmit={(event: React.FormEvent) => { event.preventDefault(); create.mutate({ product: product as Parameters<typeof create.mutate>[0]["product"], lengthCount: presetCount, lengthUnit: presetUnit, maxPeople: whole(draft.people), usableUntil: endOfRiyadhDay(draft.until).toISOString(), note: draft.note.trim() }); }}>
            <h2 className="text-xl font-semibold">{t.make}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <Field label={t.tool}>{props => <Select id={props.id} aria-label={t.tool} value={product} onValueChange={value => setDraft({ ...draft, product: value })} className={side} options={tools.map(tool => ({ value: tool.id, label: tool.name[lang], description: tool.open ? undefined : t.closedMark }))} />}</Field>
              <Field label={t.length}>{props => <Select id={props.id} aria-label={t.length} value={draft.length} className={side} onValueChange={value => setDraft({ ...draft, length: value as typeof draft.length })} options={LENGTHS.map(value => ({ value, label: value === "other" ? t.other : accessLength(Number(value.split("-")[0]), value.split("-")[1] as "day" | "month", language) }))} />}</Field>
              {draft.length === "other" ? <>
                <Field label={t.count}>{props => <TextInput {...props} dir="ltr" inputMode="numeric" required maxLength={3} value={draft.count} onChange={event => setDraft({ ...draft, count: event.target.value })} />}</Field>
                <Field label={t.unit}>{props => <Select id={props.id} aria-label={t.unit} value={draft.unit} className={side} onValueChange={value => setDraft({ ...draft, unit: value as "day" | "month" })} options={[{ value: "day", label: t.day }, { value: "month", label: t.month }]} />}</Field>
              </> : null}
              <Field label={t.people} hint={t.peopleHint}>{props => <TextInput {...props} dir="ltr" inputMode="numeric" required maxLength={4} value={draft.people} onChange={event => setDraft({ ...draft, people: event.target.value })} />}</Field>
              <Field label={t.until} hint={t.untilHint}>{props => <><TextInput {...props} type="date" dir="ltr" className="ac-date" required min={riyadhDay(Date.now())} value={draft.until} onChange={event => setDraft({ ...draft, until: event.target.value })} />{/^\d{4}-\d{2}-\d{2}$/.test(draft.until) ? <span className="text-sm font-semibold" data-until-words>{formatDate(draft.until, language)}</span> : null}</>}</Field>
              <Field label={t.note} hint={t.noteHint} optional className="md:col-span-2">{props => <TextInput {...props} maxLength={80} value={draft.note} onChange={event => setDraft({ ...draft, note: event.target.value })} />}</Field>
            </div>
            {chosen && !chosen.open && tools.some(tool => tool.open) ? <p role="note" className="text-sm font-semibold text-warning-soft-foreground" data-tool-closed>{t.closedNow}</p> : null}
            <Button type="submit" className="min-h-11 w-full ac-fit" data-cta="create-code" disabled={create.isPending || !product || !draft.until || presetCount < 1 || whole(draft.people) < 1}>{create.isPending ? t.creating : t.create}</Button>
            {fresh ? <div role="status" className="flex flex-col gap-2" data-new-code><p className="text-sm font-semibold">{t.ready}: {nameOf(fresh.product)}، {accessLength(fresh.lengthCount, fresh.lengthUnit, language)}</p>{codeBox(fresh)}</div> : null}
          </CheckedForm></Card> : null}

          <section className="flex flex-col gap-3" aria-label={t.list} data-section="codes">
            <div><h2 className="text-xl font-semibold">{t.list}</h2><p className="text-sm text-muted-foreground">{t.stopHint}</p></div>
            {data && data.codes.length === 0 ? <p className="text-sm text-muted-foreground">{t.none}</p> : null}
            <div className="grid gap-3 md:grid-cols-2">
              {(data?.codes ?? []).map(item => (
                <Card key={item.id} className="flex flex-col gap-3 p-4" data-access-code={item.id}>
                  <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="text-base font-semibold">{nameOf(item.product)}</h3><Badge tone={TONES[item.state]}>{t.states[item.state]}</Badge></div>
                  <p className="text-sm">{accessLength(item.lengthCount, item.lengthUnit, language)} · {t.used(item.people.length, item.maxPeople)}</p>
                  <p className="text-sm text-muted-foreground">{t.usable} {riyadhDate(item.usableUntil, language)}{item.note ? ` · ${item.note}` : ""}</p>
                  {item.id !== made ? codeBox(item) : null}
                  <div className="flex flex-wrap gap-2">
                    {item.id === made && shown[item.id] ? null : <Button type="button" variant="secondary" className="min-h-11" data-cta="show-code" disabled={reveal.isPending} onClick={() => { if (shown[item.id]) { const { [item.id]: _gone, ...rest } = shown; setShown(rest); } else reveal.mutate({ id: item.id }); }}>{shown[item.id] ? t.hide : t.show}</Button>}
                    <Button type="button" variant="secondary" className="min-h-11" data-cta="toggle-code" disabled={setActive.isPending} onClick={() => setActive.mutate({ id: item.id, active: !item.active })}>{item.active ? t.stop : t.start}</Button>
                  </div>
                  {item.people.length ? <div className="border-t border-border pt-3"><h4 className="text-sm font-semibold">{t.people2}</h4><ul className="flex flex-col">
                    {item.people.map(person => <li key={person.grantId} className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-2 text-sm last:border-b-0" data-person={person.grantId}>
                      <span className="flex min-w-0 flex-col"><bdi className="break-all">{person.email}</bdi><span className="text-muted-foreground">{person.open ? t.ends : t.ended} {riyadhDate(person.endsAt, language)}</span></span>
                      {person.open ? ending === person.grantId
                        ? <span className="flex gap-2"><Button type="button" variant="danger" className="min-h-11" data-cta="confirm-end" disabled={endAccess.isPending} onClick={() => endAccess.mutate({ grantId: person.grantId })}>{t.confirmEnd}</Button><Button type="button" variant="secondary" className="min-h-11" onClick={() => setEnding("")}>{t.keep}</Button></span>
                        : <Button type="button" variant="ghost" className="min-h-11" data-cta="end-access" onClick={() => setEnding(person.grantId)}>{t.end}</Button> : null}
                    </li>)}
                  </ul></div> : null}
                </Card>
              ))}
            </div>
            {[reveal.error, setActive.error, endAccess.error].filter(Boolean).map((error, index) => <p key={index} role="alert" className="text-sm text-destructive">{getLocalizedProjectError(error, language)}</p>)}
          </section>
          <p className="text-sm text-muted-foreground">{t.scope}</p>
        </div>
      </main>
    </DirectionProvider>
  );
}
