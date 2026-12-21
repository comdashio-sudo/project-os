import { visibleActivityCode } from "@shared/activityCodes";
import React, { useMemo, useState } from "react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { pickLanguage, type Language } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { SourceNotice } from "@/components/SectionResilience";
import { draftFromSiteMessage, replyTemplate, type SiteMessageDraft } from "@shared/siteMessageDraft";

// Q-95 (owner's orders 09-12 and 10-12 01:48): paste a site WhatsApp message or a consultant's update by hand → a draft tied to the project's villas,
// activity and inspection request → a person reviews it and opens the progress screen with those values, where the save is theirs. Nothing is sent or
// received through an API, nothing is saved from here, and the reply is a template the person copies and sends themselves.
const TEXT = {
  ar: { title: "لصق رسالة واتساب من الموقع", intro: "الصق نص الرسالة. تُستخرج مسودة لمراجعتك، ولا يُحفظ أو يُرسل شيء تلقائيًا.", message: "نص الرسالة", draft: "المسودة", villas: "الفلل", activity: "النشاط", status: "الحالة", request: "طلب الفحص", none: "—", open: "افتح تحديث الإنجاز بهذه القيم", qc: "طلب فحص: سجّله من شاشة استلام QC", copy: "انسخ الرد", copied: "نُسخ. أرسله بنفسك من واتساب.", duplicate: "لُصقت هذه الرسالة من قبل في هذه الجلسة.", review: "راجع قبل المتابعة:",
    statuses: { IN_PROGRESS: "جارٍ", UNDER_REVIEW: "جاهز للاستلام", COMPLETE: "مكتمل" },
    issues: { NO_VILLA: "لم يُذكر رقم فيلا.", NO_ACTIVITY: "لم يُعرف النشاط.", SEVERAL_ACTIVITIES: "أكثر من نشاط محتمل — اختر واحدًا في الشاشة.", NO_STATUS: "لم تُعرف الحالة.", SEVERAL_STATUSES: "أكثر من حالة في الرسالة.", UNKNOWN_VILLA: "فلل غير موجودة في المشروع:", UNKNOWN_REQUEST: "طلب فحص غير موجود في المشروع:", DUPLICATE_VILLA: "فيلا مكررة في الرسالة (حُسبت مرة واحدة)." } },
  en: { title: "Paste a WhatsApp message from site", intro: "Paste the message text. A draft is drawn for you to review; nothing is saved or sent automatically.", message: "Message text", draft: "Draft", villas: "Villas", activity: "Activity", status: "Status", request: "Inspection request", none: "—", open: "Open the progress update with these values", qc: "Inspection request: record it from the QC receipt screen", copy: "Copy the reply", copied: "Copied. Send it yourself from WhatsApp.", duplicate: "This message was already pasted in this session.", review: "Review before going on:",
    statuses: { IN_PROGRESS: "In progress", UNDER_REVIEW: "Ready for inspection", COMPLETE: "Complete" },
    issues: { NO_VILLA: "No villa number named.", NO_ACTIVITY: "The activity was not recognised.", SEVERAL_ACTIVITIES: "More than one possible activity — choose one on the screen.", NO_STATUS: "The status was not recognised.", SEVERAL_STATUSES: "More than one status in the message.", UNKNOWN_VILLA: "Villas the project does not have:", UNKNOWN_REQUEST: "An inspection request the project does not have:", DUPLICATE_VILLA: "A villa repeated in the message (counted once)." } },
  ur: { title: "سائٹ سے واٹس ایپ پیغام چسپاں کریں", intro: "پیغام کا متن چسپاں کریں۔ آپ کے جائزے کے لیے مسودہ بنتا ہے؛ خودکار طور پر کچھ محفوظ یا ارسال نہیں ہوتا۔", message: "پیغام کا متن", draft: "مسودہ", villas: "ولاز", activity: "سرگرمی", status: "حالت", request: "معائنہ درخواست", none: "—", open: "ان اقدار کے ساتھ پیش رفت کی تازہ کاری کھولیں", qc: "معائنہ درخواست: QC وصولی کی اسکرین سے درج کریں", copy: "جواب کاپی کریں", copied: "کاپی ہو گیا۔ خود واٹس ایپ سے بھیجیں۔", duplicate: "یہ پیغام اس سیشن میں پہلے چسپاں ہو چکا ہے۔", review: "آگے بڑھنے سے پہلے جائزہ لیں:",
    statuses: { IN_PROGRESS: "جاری", UNDER_REVIEW: "معائنے کے لیے تیار", COMPLETE: "مکمل" },
    issues: { NO_VILLA: "کوئی ولا نمبر نہیں۔", NO_ACTIVITY: "سرگرمی پہچانی نہیں گئی۔", SEVERAL_ACTIVITIES: "ایک سے زیادہ ممکنہ سرگرمیاں۔", NO_STATUS: "حالت پہچانی نہیں گئی۔", SEVERAL_STATUSES: "پیغام میں ایک سے زیادہ حالتیں۔", UNKNOWN_VILLA: "منصوبے میں موجود نہ ہونے والے ولاز:", UNKNOWN_REQUEST: "منصوبے میں موجود نہ ہونے والی معائنہ درخواست:", DUPLICATE_VILLA: "پیغام میں ولا دہرایا گیا (ایک بار شمار)۔" } },
};

export function SiteMessageDraftCard({ tenantId, projectId, language }: { tenantId: string; projectId: string; language: Language }) {
  const t = pickLanguage(language, TEXT);
  const context = trpc.pmc.siteMessageContext.useQuery({ tenantId, projectId }, { enabled: Boolean(tenantId && projectId), staleTime: 60_000 });
  const [text, setText] = useState("");
  const [seen, setSeen] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const draft: SiteMessageDraft | null = useMemo(() => (text.trim() && context.data ? draftFromSiteMessage(text, context.data) : null), [text, context.data]);
  const repeated = Boolean(draft && seen.includes(draft.fingerprint));
  const note = (fingerprint: string) => setSeen(previous => (previous.includes(fingerprint) ? previous : [...previous, fingerprint]));
  const progressHref = draft && draft.villas.length && draft.activity && draft.status && draft.status !== "UNDER_REVIEW"
    ? `/m/${tenantId}/${projectId}/progress?${new URLSearchParams({ villa: draft.villas.join(","), activity: draft.activity.code, status: draft.status }).toString().replaceAll("%2C", ",")}`
    : null;
  const lang = language === "en" ? "en" : language === "ur" ? "ur" : "ar";

  return (
    <details data-site-message className="rounded-[var(--radius)] border border-border bg-card p-3">
      <summary className="min-h-11 cursor-pointer text-sm font-semibold">{t.title}</summary>
      <p className="mt-1 text-xs text-muted-foreground">{t.intro}</p>
      <SourceNotice query={context} isArabic={language === "ar"} title={t.title} />
      <Label htmlFor="site-message" className="mt-2 block">{t.message}</Label>
      <textarea id="site-message" dir="auto" rows={4} value={text} onChange={event => { setText(event.target.value); setCopied(false); }} className="mt-1 w-full rounded-[var(--radius)] border border-input bg-background p-2 text-sm" />
      {draft ? <div data-site-message-draft className="mt-2 space-y-2 text-sm">
        <p className="font-semibold">{t.draft}</p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt className="text-muted-foreground">{t.villas}</dt><dd data-draft-villas className="tabular-nums">{draft.villas.length ? draft.villas.join("، ") : t.none}</dd>
          <dt className="text-muted-foreground">{t.activity}</dt><dd data-draft-activity>{draft.activity ? (visibleActivityCode(draft.activity.code) ? `${draft.activity.name} (${visibleActivityCode(draft.activity.code)})` : draft.activity.name) : t.none}</dd>
          <dt className="text-muted-foreground">{t.status}</dt><dd data-draft-status>{draft.status ? t.statuses[draft.status] : t.none}</dd>
          <dt className="text-muted-foreground">{t.request}</dt><dd data-draft-request>{draft.requestCode ?? t.none}</dd>
        </dl>
        {repeated ? <p role="status" data-draft-duplicate className="text-warning">{t.duplicate}</p> : null}
        {draft.issues.length ? <div role="status" data-draft-issues className="rounded-[var(--radius)] bg-muted p-2">
          <p className="font-medium">{t.review}</p>
          <ul className="list-disc ps-5">{draft.issues.map(issue => <li key={issue} data-draft-issue={issue}>{t.issues[issue]}{issue === "UNKNOWN_VILLA" ? ` ${draft.unknownVillas.join("، ")}` : issue === "UNKNOWN_REQUEST" ? ` ${draft.unknownRequest}` : issue === "SEVERAL_ACTIVITIES" ? ` (${draft.activityCandidates.map(item => item.code).join("، ")})` : ""}</li>)}</ul>
        </div> : null}
        <div className="flex flex-wrap gap-2">
          {progressHref ? <Link href={progressHref} onClick={() => note(draft.fingerprint)} data-draft-open className="inline-flex min-h-11 items-center rounded-[var(--radius)] bg-primary px-3 text-sm font-medium text-primary-foreground">{t.open}</Link> : null}
          {draft.status === "UNDER_REVIEW" ? <Link href={`/m/${tenantId}/${projectId}/qc`} onClick={() => note(draft.fingerprint)} data-draft-qc className="inline-flex min-h-11 items-center rounded-[var(--radius)] border border-border px-3 text-sm font-medium">{t.qc}</Link> : null}
          <Button type="button" variant="outline" className="min-h-11" data-draft-copy onClick={() => { void navigator.clipboard?.writeText(replyTemplate(draft, lang, context.data?.projectName ?? "")); setCopied(true); note(draft.fingerprint); }}>{t.copy}</Button>
        </div>
        {copied ? <p role="status" className="text-xs text-muted-foreground">{t.copied}</p> : null}
      </div> : null}
    </details>
  );
}
