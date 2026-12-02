// Q-82 batch 4 (the owner, 02-12): «حذف كل بيانات التجربة» in the entries page, for the project manager only. A project is first marked as a trial (the name
// typed); in a trial project, «delete all trial data» asks the server for a count first, then puts every villa activity back to «not started» and every QC
// receipt to «not received» after the name is typed again. The server decides everything (server/trialProject.ts): who, whether the project is a trial,
// whether an approval holds it; this panel only shows the counts and sends the typed name.
import React, { useState } from "react";
import { Badge, Button, Field, Modal, TextInput } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";

type Counts = { cells: number; qcReceived: number; dailyReportsKept: number; siteRecordsKept: number; confirmationsBlocking: number };
const text = {
  ar: {
    title: "بيانات التجربة", trial: "مشروع تجريبي", real: "مشروع فعلي",
    realIntro: "حذف كل بيانات التجربة متاح في مشروع مُعلَّم تجريبياً فقط. علّم المشروع تجريبياً إن كان لتجربة النظام.",
    trialIntro: "في المشروع التجريبي يمكنك إعادة كل الفلل إلى «لم يبدأ» وكل استلامات QC إلى «غير مستلَم» دفعة واحدة. لا يُمسح شيء من السجل: كل إعادة حفظٌ جديد يبقى أثره.",
    mark: "تعليم المشروع تجريبياً", clear: "إزالة علامة التجربة", wipe: "حذف كل بيانات التجربة",
    markTitle: "تعليم المشروع تجريبياً", clearTitle: "إزالة علامة التجربة", wipeTitle: "حذف كل بيانات التجربة",
    typeName: (name: string) => `للتأكيد اكتب اسم المشروع: ${name}`, nameLabel: "اسم المشروع", cancel: "إلغاء", confirm: "تأكيد", confirmWipe: "احذف بيانات التجربة",
    goes: (c: Counts) => `يعود ${c.cells} بنداً إلى «لم يبدأ» و${c.qcReceived} استلام QC إلى «غير مستلَم».`,
    kept: (c: Counts) => `يبقى كما هو: ${c.dailyReportsKept} تقريراً يومياً و${c.siteRecordsKept} سجلاً ميدانياً، وسجل التدقيق كاملاً.`,
    blocked: (n: number) => `لا يمكن الحذف: في المشروع ${n} مستخلص مقاول باطن مُقدَّم أو معتمد.`,
    marked: "عُلِّم المشروع تجريبياً.", cleared: "أُزيلت علامة التجربة.", wiped: (c: Counts) => `حُذفت بيانات التجربة: عاد ${c.cells} بنداً و${c.qcReceived} استلام QC.`,
  },
  en: {
    title: "Trial data", trial: "Trial project", real: "Live project",
    realIntro: "Deleting all trial data is available in a project marked as a trial only. Mark the project as a trial if it is for trying the system.",
    trialIntro: "In a trial project you can put every villa back to «not started» and every QC receipt to «not received» at once. Nothing is erased from the log: each return is a new save whose trace stays.",
    mark: "Mark the project as a trial", clear: "Clear the trial mark", wipe: "Delete all trial data",
    markTitle: "Mark the project as a trial", clearTitle: "Clear the trial mark", wipeTitle: "Delete all trial data",
    typeName: (name: string) => `To confirm, type the project's name: ${name}`, nameLabel: "Project name", cancel: "Cancel", confirm: "Confirm", confirmWipe: "Delete the trial data",
    goes: (c: Counts) => `${c.cells} activities go back to «not started» and ${c.qcReceived} QC receipts to «not received».`,
    kept: (c: Counts) => `Kept as they are: ${c.dailyReportsKept} daily reports, ${c.siteRecordsKept} site records, and the whole audit log.`,
    blocked: (n: number) => `Cannot delete: the project has ${n} subcontract work confirmations submitted or approved.`,
    marked: "The project is marked as a trial.", cleared: "The trial mark is cleared.", wiped: (c: Counts) => `Trial data deleted: ${c.cells} activities and ${c.qcReceived} QC receipts went back.`,
  },
  ur: {
    title: "آزمائشی ڈیٹا", trial: "آزمائشی پروجیکٹ", real: "حقیقی پروجیکٹ",
    realIntro: "تمام آزمائشی ڈیٹا حذف کرنا صرف آزمائشی نشان زدہ پروجیکٹ میں دستیاب ہے۔ اگر پروجیکٹ نظام آزمانے کے لیے ہے تو اسے آزمائشی نشان زد کریں۔",
    trialIntro: "آزمائشی پروجیکٹ میں آپ تمام ولاز کو «شروع نہیں» اور تمام کیو سی وصولیوں کو «وصول نہیں» پر ایک ساتھ لوٹا سکتے ہیں۔ لاگ سے کچھ نہیں مٹتا: ہر واپسی ایک نیا محفوظ اندراج ہے جس کا نشان رہتا ہے۔",
    mark: "پروجیکٹ کو آزمائشی نشان زد کریں", clear: "آزمائشی نشان ہٹائیں", wipe: "تمام آزمائشی ڈیٹا حذف کریں",
    markTitle: "پروجیکٹ کو آزمائشی نشان زد کریں", clearTitle: "آزمائشی نشان ہٹائیں", wipeTitle: "تمام آزمائشی ڈیٹا حذف کریں",
    typeName: (name: string) => `تصدیق کے لیے پروجیکٹ کا نام لکھیں: ${name}`, nameLabel: "پروجیکٹ کا نام", cancel: "منسوخ", confirm: "تصدیق", confirmWipe: "آزمائشی ڈیٹا حذف کریں",
    goes: (c: Counts) => `${c.cells} سرگرمیاں «شروع نہیں» پر اور ${c.qcReceived} کیو سی وصولیاں «وصول نہیں» پر لوٹیں گی۔`,
    kept: (c: Counts) => `جوں کے توں رہیں گے: ${c.dailyReportsKept} روزانہ رپورٹیں، ${c.siteRecordsKept} سائٹ ریکارڈ، اور مکمل آڈٹ لاگ۔`,
    blocked: (n: number) => `حذف نہیں ہو سکتا: پروجیکٹ میں ${n} ذیلی ٹھیکیدار کی کام کی تصدیقات جمع یا منظور شدہ ہیں۔`,
    marked: "پروجیکٹ آزمائشی نشان زد ہو گیا۔", cleared: "آزمائشی نشان ہٹ گیا۔", wiped: (c: Counts) => `آزمائشی ڈیٹا حذف ہو گیا: ${c.cells} سرگرمیاں اور ${c.qcReceived} کیو سی وصولیاں لوٹ گئیں۔`,
  },
};

type Ask = { kind: "mark" | "clear" } | { kind: "wipe"; counts: Counts };

export default function TrialData({ tenantId, projectId }: { tenantId: string; projectId: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [typed, setTyped] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const utils = trpc.useUtils();
  const query = trpc.pmc.trialProject.useQuery({ tenantId, projectId }, { enabled: Boolean(tenantId && projectId) });
  const setTrial = trpc.pmc.setTrialProject.useMutation();
  const wipe = trpc.pmc.wipeTrialData.useMutation();
  const status = query.data;
  if (query.isError) return <p role="alert" className="text-sm text-destructive" data-trial-data="error">{getLocalizedProjectError(query.error, language)}</p>; // a failed read is never shown as «no panel»
  if (!status?.manager) return null; // the project manager's panel; the server refuses anyone else anyway
  const close = () => { setAsk(null); setTyped(""); };
  const finish = (message: string) => { close(); setNotice(message); void utils.pmc.invalidate(); };
  const matches = typed.trim().normalize("NFC") === status.name.trim().normalize("NFC");
  const error = setTrial.error ?? wipe.error;
  const blocking = status.counts.confirmationsBlocking;

  const askWipe = async () => {
    setNotice(null);
    const counts = await wipe.mutateAsync({ tenantId, projectId, dryRun: true }).catch(() => null);
    if (counts) setAsk({ kind: "wipe", counts });
  };
  const confirm = async () => {
    if (!ask) return;
    if (ask.kind === "wipe") {
      const result = await wipe.mutateAsync({ tenantId, projectId, confirmName: typed }).catch(() => null);
      if (result?.written) finish(t.wiped(result)); else close();
    } else {
      const result = await setTrial.mutateAsync({ tenantId, projectId, isTrial: ask.kind === "mark", confirmName: typed }).catch(() => null);
      if (result) finish(ask.kind === "mark" ? t.marked : t.cleared); else close();
    }
  };
  const title = ask ? { mark: t.markTitle, clear: t.clearTitle, wipe: t.wipeTitle }[ask.kind] : "";

  return (
    <section className="flex flex-col gap-3 rounded-[var(--radius)] border border-border bg-card p-4" data-trial-data={status.isTrial ? "trial" : "live"} aria-labelledby="trial-data-title">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="trial-data-title" className="text-base font-semibold">{t.title}</h2>
        <Badge tone={status.isTrial ? "warning" : "neutral"}>{status.isTrial ? t.trial : t.real}</Badge>
      </div>
      <p className="text-sm text-muted-foreground">{status.isTrial ? t.trialIntro : t.realIntro}</p>
      {status.isTrial ? <p className="text-sm" data-trial-counts>{t.goes(status.counts)}</p> : null}
      {blocking ? <p className="text-sm text-destructive" role="alert">{t.blocked(blocking)}</p> : null}
      <div className="flex flex-wrap gap-2">
        {status.isTrial ? <>
          <Button variant="danger" disabled={Boolean(blocking)} loading={wipe.isPending && !ask} onClick={() => void askWipe()} data-trial-wipe>{t.wipe}</Button>
          <Button variant="ghost" onClick={() => { setNotice(null); setAsk({ kind: "clear" }); }}>{t.clear}</Button>
        </> : <Button variant="secondary" disabled={Boolean(blocking)} onClick={() => { setNotice(null); setAsk({ kind: "mark" }); }} data-trial-mark>{t.mark}</Button>}
      </div>
      {notice ? <p role="status" className="text-sm text-success">{notice}</p> : null}
      {error && !ask ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(error, language)}</p> : null}
      <Modal open={ask !== null} onOpenChange={open => { if (!open) close(); }} title={title} line={ask?.kind === "wipe" ? t.goes(ask.counts) : undefined}>
        <div className="flex flex-col gap-3">
          {ask?.kind === "wipe" ? <p className="text-sm text-muted-foreground">{t.kept(ask.counts)}</p> : null}
          <Field label={t.typeName(status.name)}>{props => <TextInput {...props} aria-label={t.nameLabel} value={typed} autoComplete="off" onChange={event => setTyped(event.target.value)} />}</Field>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>{t.cancel}</Button>
            <Button variant={ask?.kind === "mark" ? "primary" : "danger"} disabled={!matches} loading={setTrial.isPending || wipe.isPending} onClick={() => void confirm()}>{ask?.kind === "wipe" ? t.confirmWipe : t.confirm}</Button>
          </div>
        </div>
      </Modal>
    </section>
  );
}
