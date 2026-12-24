// D127-COLLECT (owner's order 2026-12-21): the Collections Agent's screen. The person brings their receivables (an Excel or CSV sheet, a Google Sheet
// pasted as text, or invoice / claim documents); the server reads them in memory and returns the plan (server/collectionsAgent.ts). Nothing is saved in
// DASHIO. The person's own records (promise to pay, paid, dispute, reminded) stay on this device (localStorage) and go back with each request.
// Nothing is sent from DASHIO: each day's reminders are shown as one batch the person confirms, then each opens in the person's OWN email app or
// WhatsApp with the text filled in, and the person presses send there. The first successful import starts the one-week trial on the server's clock (WEEK_TRIAL_TOOLS);
// export (Excel) opens only once the product is paid, as the server checks; there is no automatic charge.
import { RatingBar } from "@/components/store/RatingBar";
import { CheckoutPanel } from "@/components/store/CheckoutPanel";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { LanguageToggle } from "@/components/LanguageToggle";
import { TryBar } from "@/components/store/StoreNav";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { Badge, Button, Checkbox, FileButton, PageIntro, Segmented, TableScroll, TextArea, TextInput, formatAmount, formatDate } from "@/components/ds";
import { COLLECTIONS_TEXT, type CollectionsText } from "./collectionsText";
import "./Products.store.css"; // the store's navy frame (coordinator's buyer check, 2026-12-23: the try-out flashed white)

const MAX_BYTES = 3 * 1024 * 1024;
const EVENTS_KEY = "dashio.collections.v1.events";
const SENDER_KEY = "dashio.collections.v1.sender";
const toBase64 = (file: File) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] ?? ""); reader.onerror = () => reject(reader.error); reader.readAsDataURL(file); });
const clock = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

type Stage = "polite" | "firm" | "final";
type CollectionEvent =
  | { type: "promise"; itemId: string; date: string; amount?: number | null; at: string }
  | { type: "paid"; itemId: string; amount: number; date: string }
  | { type: "dispute"; itemId: string; date: string; resolved?: boolean }
  | { type: "reminded"; debtor: string; stage: Stage; channel: "email" | "whatsapp"; date: string };
type Access = { state: "unavailable" | "blocked" | "none" | "trial_running" | "trial_ended" | "paid"; trialEndsAt: string | null; exportAllowed: boolean; reason?: string; messages?: { ar: string; en: string; ur: string } };
type Source = "sheet" | "pasted" | "documents";
type DocumentRow = { fileName: string; fileBase64: string; size: number; debtor: string; dueDate: string; email: string; phone: string };

function loadEvents(): CollectionEvent[] {
  try { const value = JSON.parse(window.localStorage.getItem(EVENTS_KEY) ?? "[]"); return Array.isArray(value) ? value : []; } catch { return []; }
}
const STAGE_TONE: Record<Stage, "info" | "warning" | "danger"> = { polite: "info", firm: "warning", final: "danger" };

export default function CollectionsTry() {
  const { language } = useLanguage();
  const t: CollectionsText = pickLanguage(language, COLLECTIONS_TEXT);
  const utils = trpc.useUtils();
  const accessQuery = trpc.collections.access.useQuery(undefined, { retry: false });
  const preview = trpc.collections.preview.useMutation();
  const exporter = trpc.collections.export.useMutation();
  const [source, setSource] = useState<Source>("sheet");
  const [sheet, setSheet] = useState<{ name: string; base64: string; size: number } | null>(null);
  const [pasted, setPasted] = useState("");
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [sender, setSender] = useState(() => (typeof window === "undefined" ? "" : window.localStorage.getItem(SENDER_KEY) ?? ""));
  const [events, setEvents] = useState<CollectionEvent[]>(() => (typeof window === "undefined" ? [] : loadEvents()));
  const [draftLanguage, setDraftLanguage] = useState<"ar" | "en">(language === "ar" ? "ar" : "en");
  const [batchChecked, setBatchChecked] = useState(false);
  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const [promiseFor, setPromiseFor] = useState<{ itemId: string; date: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const started = useRef(false);
  useEffect(() => { const id = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(id); }, []);
  useEffect(() => { window.localStorage.setItem(EVENTS_KEY, JSON.stringify(events)); }, [events]);
  useEffect(() => { window.localStorage.setItem(SENDER_KEY, sender); }, [sender]);

  const access: Access | undefined = (preview.data?.access as Access | undefined) ?? (accessQuery.data as Access | undefined);
  const endsAt = access?.trialEndsAt ? Date.parse(access.trialEndsAt) : null;
  const ended = access?.state === "trial_ended" || (access?.state === "trial_running" && endsAt !== null && endsAt <= now);
  useEffect(() => { if (ended && access?.state === "trial_running") void utils.collections.access.invalidate(); }, [ended, access?.state, utils]);
  const errorText = (error: unknown) => { const code = (error as { message?: string })?.message ?? ""; return t.errors[code] ?? t.errors.other; };
  const blocked = ended || access?.state === "unavailable" || access?.state === "blocked";
  const identityStep = access?.state === "blocked" && /^PROJECT_OS_TRIAL_IDENTITY_(REQUIRED|PENDING)$/.test(access.reason ?? "");

  const request = () => ({
    sheet: source === "sheet" && sheet ? { fileName: sheet.name, fileBase64: sheet.base64 } : null,
    pasted: source === "pasted" && pasted.trim() ? pasted : null,
    documents: source === "documents" ? documents.map(d => ({ fileName: d.fileName, fileBase64: d.fileBase64, debtor: d.debtor, dueDate: d.dueDate || null, email: d.email || null, phone: d.phone || null })) : [],
    events, sender,
  });
  const ready = (source === "sheet" && sheet) || (source === "pasted" && pasted.trim()) || (source === "documents" && documents.length > 0 && documents.every(d => d.debtor.trim()));
  const run = () => { if (!ready || blocked) return; setMessage(null); setBatchChecked(false); started.current = true; preview.mutate(request(), { onError: error => setMessage(errorText(error)) }); };
  // the person's own records change the plan: once it has started, it is planned again with them (nothing is kept on the server)
  useEffect(() => { if (started.current && ready && !blocked && !preview.isPending) preview.mutate(request(), { onError: error => setMessage(errorText(error)) }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [events]);

  const chooseSheet = async (picked: File | null) => {
    if (!picked) return;
    setMessage(null);
    if (picked.size > MAX_BYTES) { setMessage(t.errors.PROJECT_OS_COLLECTIONS_FILE_TOO_LARGE); return; }
    setSheet({ name: picked.name, base64: await toBase64(picked), size: picked.size });
  };
  const addDocument = async (picked: File | null) => {
    if (!picked) return;
    setMessage(null);
    const total = documents.reduce((s, d) => s + d.size, 0) + picked.size;
    if (total > MAX_BYTES) { setMessage(t.errors.PROJECT_OS_COLLECTIONS_FILE_TOO_LARGE); return; }
    if (documents.length >= 10) { setMessage(t.tenDocuments); return; }
    const row: DocumentRow = { fileName: picked.name, fileBase64: await toBase64(picked), size: picked.size, debtor: "", dueDate: "", email: "", phone: "" };
    setDocuments(list => [...list, row]);
  };
  const setDoc = (index: number, patch: Partial<DocumentRow>) => setDocuments(list => list.map((d, i) => (i === index ? { ...d, ...patch } : d)));
  const download = () => {
    exporter.mutate({ ...request(), language }, {
      onError: error => setMessage(errorText(error)),
      onSuccess: out => { const bytes = Uint8Array.from(atob(out.fileBase64), ch => ch.charCodeAt(0)); const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })); const a = document.createElement("a"); a.href = url; a.download = out.fileName; a.click(); URL.revokeObjectURL(url); },
    });
  };

  // the trial's end is not a dead end (coordinator's buyer check 2026-12-23): what was read stays readable, new runs and sending close, and the price and
  // the way to subscribe show at once
  const result = preview.data;
  const locked = ended && access?.state !== "paid";
  const plan = result?.plan ?? null;
  const today = plan?.today ?? "";
  const record = (event: CollectionEvent) => setEvents(list => [...list, event]);
  const money = (n: number, currency: string) => `${formatAmount(n)} ${currency === "SAR" ? t.sar : currency}`;
  const day = (iso: string | null) => (iso ? formatDate(`${iso}T12:00:00Z`, language) : "");

  const batch = useMemo(() => (plan ? plan.board.remind.map(r => ({ ...r, draft: plan.drafts.find(d => d.key === r.key && d.language === draftLanguage) ?? null })) : []), [plan, draftLanguage]);
  const included = batch.filter(b => !excluded.has(b.key) && b.channels.length);
  const openedToday = events.filter((e): e is Extract<CollectionEvent, { type: "reminded" }> => e.type === "reminded" && e.date === today);
  const status = !access ? null : access.state === "unavailable" ? t.errors.PROJECT_OS_COLLECTIONS_TRIAL_UNAVAILABLE : access.state === "blocked" ? access.messages?.[language] ?? t.errors.PROJECT_OS_COLLECTIONS_TRIAL_UNAVAILABLE : access.state === "paid" ? t.paid : ended ? t.trialEnded : access.state === "trial_running" && endsAt ? t.trialRunning(endsAt - now > 3_600_000 ? t.daysHours(Math.floor((endsAt - now) / 86_400_000), Math.floor(((endsAt - now) % 86_400_000) / 3_600_000)) : clock(endsAt - now)) : t.trialNone;
  const skippedCount = result?.import.skipped.length ?? 0;
  const forecastMax = plan ? Math.max(1, ...plan.forecast.weeks.map(w => w.expected)) : 1;
  const bucketTotal = plan ? Math.max(1, Object.values(plan.totals.buckets).reduce((s, n) => s + n, 0)) : 1;
  const nextFour = plan ? plan.forecast.weeks.slice(0, 4).reduce((s, w) => s + w.expected, 0) : 0;

  return (
    <>
      <TryBar productId="COLLECTIONS" />
    <main className="store-c mx-auto min-h-screen w-full max-w-screen-2xl space-y-6 bg-background px-4 py-6 text-foreground md:px-8" data-page="collections-try">
      <header className="space-y-2">
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-start sm:justify-between"><div className="min-w-0 flex-1"><PageIntro title={t.title} summary={t.lede} /></div><LanguageToggle dark /></div>
        <p className="text-sm text-muted-foreground">{t.privacy}</p>
      </header>

      <section className="space-y-4 rounded-[var(--radius-card)] border border-secondary bg-card p-4 md:p-5" data-import>
        {status ? <p className="rounded-[var(--radius)] bg-accent px-3 py-2 text-sm font-medium text-accent-foreground" role="status" data-trial-state={ended ? "trial_ended" : access?.state}>{status}</p> : null}
        {locked ? (
          <div className="space-y-3 rounded-[var(--radius)] border border-primary/40 p-3" data-trial-end>
            <h2 className="text-lg font-semibold">{t.endedTitle}</h2>
            <p className="text-sm">{t.endedLine}</p>
            <CheckoutPanel sku="COLLECTIONS" onBought={() => { void utils.collections.access.invalidate(); }} />
          </div>) : null}
        {identityStep ? <a className="inline-flex min-h-11 items-center font-medium text-primary underline" href="/try/collections">{t.identityLink}</a> : null}
        <h2 className="text-lg font-semibold">{t.step1}</h2>
        <Segmented label={t.step1} value={source} onValueChange={value => setSource(value as Source)} options={[{ value: "sheet", label: t.sources.sheet }, { value: "pasted", label: t.sources.pasted }, { value: "documents", label: t.sources.documents }]} />
        {source === "sheet" ? (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{t.sheetHint}</p>
            <FileButton label={t.chooseSheet} showName={false} accept=".xlsx,.csv,.tsv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" disabled={blocked} onFile={picked => { void chooseSheet(picked); }} />
            <p className="min-w-0 break-words text-sm" dir="auto" data-file>{sheet ? t.received(sheet.name) : t.pickFirst}</p>
          </div>
        ) : null}
        {source === "pasted" ? (
          <div className="space-y-2">
            <p className="text-sm text-muted-foreground">{t.pasteHint}</p>
            <TextArea aria-label={t.sources.pasted} rows={6} value={pasted} onChange={event => setPasted(event.target.value)} dir="auto" disabled={blocked} />
          </div>
        ) : null}
        {source === "documents" ? (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">{t.documentsHint}</p>
            <FileButton label={t.addDocument} showName={false} accept=".docx,.pdf,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" disabled={blocked || documents.length >= 10} onFile={picked => { void addDocument(picked); }} />
            <ul className="space-y-2">{documents.map((d, i) => (
              <li key={i} className="grid gap-2 rounded-[var(--radius)] border border-border p-3 md:grid-cols-5 md:items-end" data-document-row>
                <p className="min-w-0 break-words text-sm font-medium md:col-span-5" dir="auto">{d.fileName}</p>
                <label className="space-y-1 text-sm"><span>{t.debtor}</span><TextInput value={d.debtor} onChange={e => setDoc(i, { debtor: e.target.value })} dir="auto" invalid={!d.debtor.trim()} /></label>
                <label className="space-y-1 text-sm"><span>{t.dueDateOptional}</span><TextInput type="date" value={d.dueDate} onChange={e => setDoc(i, { dueDate: e.target.value })} /></label>
                <label className="space-y-1 text-sm"><span>{t.email}</span><TextInput type="email" value={d.email} onChange={e => setDoc(i, { email: e.target.value })} dir="ltr" /></label>
                <label className="space-y-1 text-sm"><span>{t.whatsapp}</span><TextInput inputMode="tel" value={d.phone} onChange={e => setDoc(i, { phone: e.target.value })} dir="ltr" /></label>
                <Button variant="ghost" onClick={() => setDocuments(list => list.filter((_, j) => j !== i))}>{t.remove}</Button>
              </li>))}</ul>
          </div>
        ) : null}
        <label className="block max-w-md space-y-1 text-sm"><span>{t.sender}</span><TextInput value={sender} onChange={e => setSender(e.target.value)} placeholder={t.senderPlaceholder} dir="auto" /></label>
        <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <Button size="lg" onClick={run} disabled={!ready || blocked} loading={preview.isPending} data-start>{plan ? t.again : t.start}</Button>
          <Button variant="secondary" onClick={download} disabled={!plan || !access?.exportAllowed} loading={exporter.isPending}>{t.exportBtn}</Button>
          {plan && !access?.exportAllowed ? <span className="text-sm text-muted-foreground">{t.exportLocked}</span> : null}
        </div>
        {result ? (
          <p className={`min-w-0 break-words rounded-[var(--radius)] px-3 py-2 text-sm font-medium ${result.import.imported ? "bg-success-soft text-success-soft-foreground" : "bg-danger-soft text-danger-soft-foreground"}`} aria-live="polite" data-imported={result.import.imported}>
            {result.import.imported ? t.imported(result.import.imported, skippedCount) : t.nothingImported}
          </p>) : null}
        {result && result.import.files.some(f => f.columns) ? <p className="text-xs text-muted-foreground" dir="auto">{t.columnsRead(result.import.files.filter(f => f.columns).map(f => Object.entries(f.columns ?? {}).map(([k, v]) => `${t.fields[k] ?? k} ← «${v}»`).join(t.sep)).join(" | "))}</p> : null}
        {skippedCount ? (
          <details className="text-sm"><summary className="cursor-pointer font-medium">{t.skippedTitle(skippedCount)}</summary>
            <ul className="mt-2 space-y-1">{result!.import.skipped.slice(0, 50).map((s, i) => <li key={i} dir="auto">{`${s.row ? t.row(s.row) : s.source}${s.number ? ` (${s.number})` : ""}: ${t.reasons[s.reason] ?? s.reason}`}</li>)}</ul>
          </details>) : null}
      </section>
      {message ? <p className="text-sm text-destructive" role="alert">{message}</p> : null}
      {accessQuery.error && !access ? <p className="text-sm text-destructive" role="alert">{errorText(accessQuery.error)}</p> : null}

      {plan ? (
        <>
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4" data-totals>
            <Metric label={t.totals.open} value={money(plan.totals.open, plan.currency)} detail={t.totals.items(plan.totals.items, plan.totals.debtors)} />
            <Metric label={t.totals.overdue} value={money(plan.totals.overdue, plan.currency)} detail={t.totals.overdueShare(plan.totals.open ? Math.round((plan.totals.overdue / plan.totals.open) * 100) : 0)} tone="warning" />
            <Metric label={t.totals.today} value={String(plan.board.remind.length)} detail={t.totals.todayDetail} tone="accent" />
            <Metric label={t.totals.fourWeeks} value={money(nextFour, plan.currency)} detail={t.totals.estimate} />
          </section>

          <section className="space-y-3 rounded-[var(--radius-card)] border border-border bg-card p-4 md:p-5" data-board>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">{t.board.title(day(today))}</h2>
              <Segmented label={t.board.draftLanguage} value={draftLanguage} onValueChange={value => setDraftLanguage(value as "ar" | "en")} options={[{ value: "ar", label: "العربية" }, { value: "en", label: "English" }]} />
            </div>
            {batch.length ? (
              <div className="space-y-3" data-batch>
                <p className="text-sm">{t.board.batchLead(included.length)}</p>
                <ul className="space-y-2">{batch.map(b => {
                  const draft = b.draft;
                  const on = !excluded.has(b.key) && b.channels.length > 0;
                  return (
                    <li key={b.key} className="space-y-2 rounded-[var(--radius)] border border-border p-3" data-reminder={b.key}>
                      <div className="flex flex-wrap items-center gap-2">
                        <Checkbox checked={on} disabled={!b.channels.length} onCheckedChange={value => setExcluded(set => { const next = new Set(set); if (value) next.delete(b.key); else next.add(b.key); return next; })} aria-label={t.board.include(b.debtor)} />
                        <span className="min-w-0 flex-1 break-words font-medium" dir="auto">{b.debtor}</span>
                        <Badge tone={STAGE_TONE[b.stage]}>{t.stages[b.stage]}</Badge>
                        <span className="tabular-nums">{money(b.amount, b.currency)}</span>
                      </div>
                      {b.reason === "broken_promise" ? <p className="text-xs text-muted-foreground">{t.board.brokenRaised}</p> : null}
                      {!b.channels.length ? <p className="text-sm text-warning-soft-foreground">{t.board.noContact}</p> : null}
                      {draft ? (
                        <details><summary className="cursor-pointer text-sm text-primary">{t.board.showDraft}</summary>
                          <div className="mt-2 space-y-2 rounded-[var(--radius)] bg-muted p-3 text-sm" dir={draftLanguage === "ar" ? "rtl" : "ltr"}>
                            <p className="font-medium">{draft.subject}</p>
                            <pre className="whitespace-pre-wrap break-words font-sans">{draft.email}</pre>
                          </div>
                        </details>) : null}
                      {batchChecked && on && draft && !locked ? (
                        <div className="flex flex-wrap gap-2">
                          {draft.links.email ? <a className="inline-flex min-h-11 items-center rounded-[var(--radius)] bg-primary px-4 text-sm font-medium text-primary-foreground" href={draft.links.email} onClick={() => record({ type: "reminded", debtor: b.debtor, stage: b.stage, channel: "email", date: today })} data-open="email">{t.board.openEmail}</a> : null}
                          {draft.links.whatsapp ? <a className="inline-flex min-h-11 items-center rounded-[var(--radius)] bg-chart-2 px-4 text-sm font-medium text-hero" href={draft.links.whatsapp} target="_blank" rel="noopener noreferrer" onClick={() => record({ type: "reminded", debtor: b.debtor, stage: b.stage, channel: "whatsapp", date: today })} data-open="whatsapp">{t.board.openWhatsapp}</a> : null}
                        </div>) : null}
                    </li>);
                })}</ul>
                <div className="rounded-[var(--radius)] border border-primary/40 bg-accent p-3">
                  <Checkbox checked={batchChecked && !locked} disabled={!included.length || locked} onCheckedChange={setBatchChecked}><span className="text-start text-sm font-medium text-accent-foreground">{t.board.confirm(included.length)}</span></Checkbox>
                  <p className="mt-1 text-xs text-accent-foreground">{t.board.confirmNote}</p>
                </div>
              </div>) : <p className="text-sm text-muted-foreground">{t.board.nothingToday}</p>}
            {openedToday.length ? (
              <div className="space-y-1" data-opened-today>
                <h3 className="text-base font-semibold">{`${t.board.openedToday} (${openedToday.length})`}</h3>
                <ul className="space-y-1">{openedToday.map((e, i) => <li key={i} className="flex flex-wrap items-center gap-2 rounded-[var(--radius)] border border-border px-3 py-2 text-sm"><span className="min-w-0 flex-1 break-words" dir="auto">{e.debtor}</span><Badge tone="success">{t.channels[e.channel]}</Badge><Badge tone={STAGE_TONE[e.stage]}>{t.stages[e.stage]}</Badge></li>)}</ul>
                <p className="text-xs text-muted-foreground">{t.board.openedNote}</p>
              </div>) : null}

            <BoardList title={t.board.promisesToday} rows={plan.board.promisesToday.map(p => ({ key: p.itemId, label: `${p.debtor} · ${p.number}`, value: money(p.amount, p.currency), actions: <Button variant="secondary" onClick={() => record({ type: "paid", itemId: p.itemId, amount: p.amount, date: today })}>{t.actions.paidNow}</Button> }))} />
            <BoardList title={t.board.broken} tone="danger" rows={plan.board.brokenPromises.map(p => ({ key: p.itemId, label: `${p.debtor} · ${p.number}`, value: `${money(p.amount, p.currency)} · ${t.board.promisedOn(day(p.promised))}` }))} />
            <BoardList title={t.board.disputes} tone="warning" rows={plan.board.disputes.map(p => ({ key: p.itemId, label: `${p.debtor} · ${p.number}`, value: money(p.amount, p.currency), actions: <Button variant="secondary" onClick={() => record({ type: "dispute", itemId: p.itemId, date: today, resolved: true })}>{t.actions.resolve}</Button> }))} />
            <BoardList title={t.board.decisions} tone="danger" rows={plan.board.decisions.map(p => ({ key: p.key, label: p.debtor, value: `${money(p.amount, p.currency)} · ${t.board.finalSent(p.finalReminders)}` }))} hint={t.board.decisionHint} />
            <BoardList title={t.board.dueSoon} rows={plan.board.dueSoon.map(p => ({ key: p.itemId, label: `${p.debtor} · ${p.number}`, value: `${money(p.amount, p.currency)} · ${day(p.dueDate)}` }))} />
          </section>

          <section className="space-y-3 rounded-[var(--radius-card)] border border-border bg-card p-4 md:p-5" data-ageing>
            <h2 className="text-lg font-semibold">{t.ageing.title}</h2>
            <ul className="space-y-2">{(["not_due", "d1_30", "d31_60", "d61_90", "d90_plus"] as const).map(bucket => (
              <li key={bucket} className="grid grid-cols-[minmax(5.5rem,auto)_1fr_auto] items-center gap-3 text-sm">
                <span>{t.buckets[bucket]}</span>
                <span className="h-3 overflow-hidden rounded-full bg-muted"><span className={`block h-full rounded-full ${bucket === "not_due" ? "bg-chart-2" : bucket === "d1_30" ? "bg-chart-1" : bucket === "d31_60" ? "bg-warning" : "bg-destructive"}`} style={{ width: `${Math.round((plan.totals.buckets[bucket] / bucketTotal) * 100)}%` }} /></span>
                <span className="tabular-nums">{money(plan.totals.buckets[bucket], plan.currency)}</span>
              </li>))}</ul>
          </section>

          <section className="space-y-3" data-debtors>
            <h2 className="text-lg font-semibold">{t.debtors.title}</h2>
            <ul className="space-y-3">{plan.debtors.filter(d => d.open > 0).map(d => (
              <li key={d.key} className="rounded-[var(--radius)] border border-border bg-card p-3 md:p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 break-words text-base font-semibold" dir="auto">{d.debtor}</span>
                  {d.needsDecision ? <Badge tone="danger">{t.debtors.decision}</Badge> : d.stage ? <Badge tone={STAGE_TONE[d.stage]}>{t.stages[d.stage]}</Badge> : d.paused ? <Badge tone="neutral">{t.debtors.paused[d.paused]}</Badge> : <Badge tone="success">{t.debtors.onTrack}</Badge>}
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
                  <dt className="text-muted-foreground">{t.totals.open}</dt><dd className="tabular-nums">{money(d.open, d.currency)}</dd>
                  <dt className="text-muted-foreground">{t.totals.overdue}</dt><dd className="tabular-nums">{money(d.overdue, d.currency)}</dd>
                  <dt className="text-muted-foreground">{t.debtors.next}</dt><dd>{d.nextReminder ? day(d.nextReminder) : "—"}</dd>
                  <dt className="text-muted-foreground">{t.debtors.last}</dt><dd>{d.lastReminder ? `${day(d.lastReminder.date)} · ${t.channels[d.lastReminder.channel]}` : "—"}</dd>
                </dl>
                <details className="mt-2"><summary className="cursor-pointer text-sm text-primary">{t.debtors.items(d.items.length)}</summary>
                  <TableScroll label={d.debtor}><table className="mt-2 w-full text-sm"><thead><tr>{[t.cols.number, t.cols.due, t.cols.balance, t.cols.status, t.cols.actions].map(h => <th key={h} scope="col" className="border-b border-border px-2 py-2 text-start font-medium text-muted-foreground">{h}</th>)}</tr></thead>
                    <tbody>{d.items.map(item => (
                      <tr key={item.id} data-item={item.id}>
                        <td className="border-b border-border px-2 py-2" dir="auto">{`${item.kind === "claim" ? t.claim : t.invoice} ${item.number}`}</td>
                        <td className="border-b border-border px-2 py-2">{day(item.dueDate)}{item.daysOverdue > 0 ? <span className="block text-xs text-muted-foreground">{t.daysLate(item.daysOverdue)}</span> : null}</td>
                        <td className="border-b border-border px-2 py-2 tabular-nums">{money(item.balance, item.currency)}</td>
                        <td className="border-b border-border px-2 py-2">{t.statuses[item.status]}{item.promise ? <span className="block text-xs text-muted-foreground">{t.board.promisedOn(day(item.promise.date))}</span> : null}</td>
                        <td className="border-b border-border px-2 py-2">{item.status === "paid" ? null : (
                          <div className="flex flex-wrap gap-1">
                            {promiseFor?.itemId === item.id ? (
                              <span className="inline-flex flex-wrap items-center gap-1"><TextInput type="date" aria-label={t.actions.promiseDate} value={promiseFor.date} onChange={e => setPromiseFor({ itemId: item.id, date: e.target.value })} className="w-40" />
                                <Button disabled={!promiseFor.date} onClick={() => { record({ type: "promise", itemId: item.id, date: promiseFor.date, at: new Date().toISOString() }); setPromiseFor(null); }}>{t.actions.save}</Button></span>
                            ) : <Button variant="secondary" onClick={() => setPromiseFor({ itemId: item.id, date: today })}>{t.actions.promise}</Button>}
                            <Button variant="secondary" onClick={() => record({ type: "paid", itemId: item.id, amount: item.balance, date: today })}>{t.actions.paid}</Button>
                            {item.status === "disputed" ? <Button variant="ghost" onClick={() => record({ type: "dispute", itemId: item.id, date: today, resolved: true })}>{t.actions.resolve}</Button> : <Button variant="ghost" onClick={() => record({ type: "dispute", itemId: item.id, date: today })}>{t.actions.dispute}</Button>}
                          </div>)}</td>
                      </tr>))}</tbody></table></TableScroll>
                </details>
              </li>))}</ul>
          </section>

          <section className="space-y-3 rounded-[var(--radius-card)] border border-border bg-card p-4 md:p-5" data-forecast>
            <h2 className="text-lg font-semibold">{t.forecast.title}</h2>
            <p className="text-sm text-muted-foreground">{t.forecast.lead(money(plan.forecast.expectedTotal, plan.forecast.currency))}</p>
            <ul className="space-y-2">{plan.forecast.weeks.map(w => (
              <li key={w.start} className="grid grid-cols-[minmax(6.5rem,auto)_1fr_auto] items-center gap-3 text-sm">
                <span>{day(w.start)}</span>
                <span className="h-3 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-chart-1" style={{ width: `${Math.round((w.expected / forecastMax) * 100)}%` }} /></span>
                <span className="tabular-nums">{money(w.expected, plan.forecast.currency)}</span>
              </li>))}</ul>
            {plan.forecast.later ? <p className="text-sm">{t.forecast.later(money(plan.forecast.later, plan.forecast.currency))}</p> : null}
            {plan.forecast.disputed ? <p className="text-sm">{t.forecast.disputed(money(plan.forecast.disputed, plan.forecast.currency))}</p> : null}
            {plan.forecast.otherCurrencies.length ? <p className="text-sm">{t.forecast.otherCurrencies(plan.forecast.otherCurrencies.join(", "))}</p> : null}
            <p className="text-xs text-muted-foreground">{t.forecast.assumptions}</p>
          </section>

          {plan.board.government.length ? (
            <section className="space-y-3 rounded-[var(--radius-card)] border border-border bg-card p-4 md:p-5" data-government>
              <h2 className="text-lg font-semibold">{t.government.title}</h2>
              <p className="text-sm">{t.government.lead}</p>
              <ul className="space-y-2">{plan.debtors.flatMap(d => d.items).filter(i => i.deadlines && i.status !== "paid").map(i => (
                <li key={i.id} className="rounded-[var(--radius)] border border-border p-3 text-sm">
                  <p className="font-medium" dir="auto">{`${i.debtor} · ${i.number}`}</p>
                  <dl className="mt-1 grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-4">
                    <div><dt className="text-muted-foreground">{t.government.submitted}</dt><dd>{day(i.deadlines!.submitted)}</dd></div>
                    <div><dt className="text-muted-foreground">{t.government.returnBy}</dt><dd>{day(i.deadlines!.returnBy)}</dd></div>
                    <div><dt className="text-muted-foreground">{t.government.approveBy}</dt><dd>{day(i.deadlines!.approveBy)}</dd></div>
                    <div><dt className="text-muted-foreground">{t.government.payBy}</dt><dd className={i.deadlines!.overdue ? "font-medium text-destructive" : undefined}>{day(i.deadlines!.payBy)}{i.deadlines!.overdue ? ` · ${t.government.passed}` : ""}</dd></div>
                  </dl>
                </li>))}</ul>
              <p className="text-xs text-muted-foreground">{plan.art132.effective[language === "ar" ? "ar" : "en"]} {t.government.limit}</p>
              <ul className="text-xs">{plan.art132.sources.map(s => <li key={s.url}><a className="text-primary underline" href={s.url} target="_blank" rel="noopener noreferrer">{s.name[language === "ar" ? "ar" : "en"]}</a></li>)}</ul>
            </section>) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="ghost" onClick={() => { if (window.confirm(t.clearConfirm)) setEvents([]); }}>{t.clear}</Button>
            <span className="text-xs text-muted-foreground">{t.clearNote}</span>
          </div>
        </>
      ) : null}
      {result ? <RatingBar product="COLLECTIONS" /> : null}
    </main>
    </>
  );
}

function Metric({ label, value, detail, tone }: { label: string; value: string; detail?: string; tone?: "warning" | "accent" }) {
  return (
    <div data-metric className={`flex min-w-0 flex-col gap-1 rounded-[var(--radius)] border bg-card p-4 ${tone === "accent" ? "border-chart-2" : tone === "warning" ? "border-warning" : "border-border"}`}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="break-words text-2xl font-semibold tabular-nums leading-tight">{value}</p>
      {detail ? <p className="text-xs text-muted-foreground">{detail}</p> : null}
    </div>
  );
}

function BoardList({ title, rows, tone, hint }: { title: string; rows: Array<{ key: string; label: string; value: string; actions?: React.ReactNode }>; tone?: "danger" | "warning"; hint?: string }) {
  if (!rows.length) return null;
  return (
    <div className="space-y-2" data-board-list>
      <h3 className={`text-base font-semibold ${tone === "danger" ? "text-destructive" : ""}`}>{`${title} (${rows.length})`}</h3>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      <ul className="space-y-1">{rows.map(row => (
        <li key={row.key} className="flex flex-wrap items-center gap-2 rounded-[var(--radius)] border border-border px-3 py-2 text-sm">
          <span className="min-w-0 flex-1 break-words" dir="auto">{row.label}</span><span className="tabular-nums">{row.value}</span>{row.actions}
        </li>))}</ul>
    </div>
  );
}
