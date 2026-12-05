// Owner's order 05-12 22:57 (3): the platform owner removes a project from the company's list and restores it. Nothing is deleted. Shown to the platform owner
// only; the server refuses everyone else whatever this screen shows (server/projectRemoval.ts).
import React, { useState } from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/components/ds";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";

const text = {
  ar: { remove: "إزالة من القائمة", cancel: "إلغاء", what: "المشروع", code: "الرمز", id: "المعرّف", company: "الشركة", holds: "يحتوي", units: "فلل", cells: "خانات فيلا × بند", imports: "ملفات مستوردة", reports: "تقارير يومية", members: "أعضاء على المشروع", effect: "يختفي المشروع من قوائم المشاريع واللوحات لكل المستخدمين. لا يُحذف أي شيء، ويمكن استعادته من «المشاريع المُزالة».", typeName: "اكتب اسم المشروع كما يظهر للتأكيد", reason: "السبب (اختياري)", confirm: "أزِل المشروع من القائمة", removedTitle: "المشاريع المُزالة", restore: "استعادة", removedOn: "أُزيل في", done: "أُزيل المشروع من القائمة.", restored: "استُعيد المشروع." },
  en: { remove: "Remove from the list", cancel: "Cancel", what: "Project", code: "Code", id: "ID", company: "Company", holds: "Holds", units: "villas", cells: "villa × item cells", imports: "imported files", reports: "daily reports", members: "project members", effect: "The project disappears from the project lists and dashboards for every user. Nothing is deleted; it can be restored from «Removed projects».", typeName: "Type the project's name exactly as shown to confirm", reason: "Reason (optional)", confirm: "Remove the project from the list", removedTitle: "Removed projects", restore: "Restore", removedOn: "Removed on", done: "The project was removed from the list.", restored: "The project was restored." },
  ur: { remove: "فہرست سے ہٹائیں", cancel: "منسوخ", what: "منصوبہ", code: "کوڈ", id: "شناخت", company: "کمپنی", holds: "شامل", units: "ولاز", cells: "ولا × آئٹم خانے", imports: "درآمد شدہ فائلیں", reports: "روزانہ رپورٹیں", members: "منصوبے کے اراکین", effect: "منصوبہ سب صارفین کی فہرستوں اور ڈیش بورڈز سے غائب ہو جائے گا۔ کچھ حذف نہیں ہوتا؛ «ہٹائے گئے منصوبے» سے بحال کیا جا سکتا ہے۔", typeName: "تصدیق کے لیے منصوبے کا نام بالکل ویسا لکھیں", reason: "وجہ (اختیاری)", confirm: "منصوبہ فہرست سے ہٹائیں", removedTitle: "ہٹائے گئے منصوبے", restore: "بحال کریں", removedOn: "ہٹایا گیا", done: "منصوبہ فہرست سے ہٹا دیا گیا۔", restored: "منصوبہ بحال ہو گیا۔" },
};

export function usePlatformOwner() { const { user } = useAuth(); return user?.role === "admin"; }

export function RemoveProject({ tenantId, projectId, onDone }: { tenantId: string; projectId: string; onDone: () => void }) {
  const { language } = useLanguage(); const t = pickLanguage(language, text);
  const [open, setOpen] = useState(false); const [typed, setTyped] = useState(""); const [reason, setReason] = useState("");
  const preview = trpc.projects.removal.preview.useQuery({ tenantId, projectId }, { enabled: open });
  const remove = trpc.projects.removal.remove.useMutation({ onSuccess: () => { setOpen(false); onDone(); } });
  if (!open) return <Button type="button" variant="outline" className="mt-3 min-h-11" onClick={() => setOpen(true)} data-remove-project>{t.remove}</Button>;
  const p = preview.data?.project; const h = preview.data?.holds;
  const matches = Boolean(p) && typed.trim() === p!.name.trim();
  return (
    <div className="mt-3 space-y-3 rounded-xl border border-destructive/40 p-3 text-sm" data-remove-panel>
      {preview.error ? <p role="alert" className="text-destructive">{getLocalizedProjectError(preview.error, language)}</p> : null}
      {p && h ? <>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          <dt className="text-muted-foreground">{t.what}</dt><dd className="font-semibold">{p.name}</dd>
          <dt className="text-muted-foreground">{t.code}</dt><dd><bdi>{p.code}</bdi></dd>
          <dt className="text-muted-foreground">{t.id}</dt><dd dir="ltr" className="break-all font-mono text-xs" data-remove-project-id>{p.id}</dd>
          <dt className="text-muted-foreground">{t.company}</dt><dd>{p.companyName}</dd>
          <dt className="text-muted-foreground">{t.holds}</dt><dd>{h.units} {t.units} · {h.cells} {t.cells} · {h.imports} {t.imports} · {h.dailyReports} {t.reports} · {h.projectMembers} {t.members}</dd>
        </dl>
        <p>{t.effect}</p>
        <div><Label htmlFor={`remove-name-${projectId}`}>{t.typeName}</Label><Input id={`remove-name-${projectId}`} value={typed} onChange={event => setTyped(event.target.value)} className="mt-1" /></div>
        <div><Label htmlFor={`remove-reason-${projectId}`}>{t.reason}</Label><Input id={`remove-reason-${projectId}`} value={reason} onChange={event => setReason(event.target.value)} maxLength={500} className="mt-1" /></div>
        {remove.error ? <p role="alert" className="text-destructive">{getLocalizedProjectError(remove.error, language)}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="destructive" className="min-h-11" disabled={!matches || remove.isPending} onClick={() => remove.mutate({ tenantId, projectId, typedName: typed, reason: reason.trim() || undefined })} data-confirm-remove>{t.confirm}</Button>
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => setOpen(false)}>{t.cancel}</Button>
        </div>
      </> : null}
    </div>
  );
}

export function RemovedProjects({ tenantId, onDone }: { tenantId: string; onDone: () => void }) {
  const { language } = useLanguage(); const t = pickLanguage(language, text);
  const removed = trpc.projects.removal.removed.useQuery({ tenantId });
  const restore = trpc.projects.removal.restore.useMutation({ onSuccess: () => { void removed.refetch(); onDone(); } });
  if (!removed.data?.length && !removed.error) return null;
  return (
    <section className="mt-6 rounded-2xl border border-border bg-card p-4" data-removed-projects>
      <h2 className="text-base font-semibold">{t.removedTitle}</h2>
      {removed.error ? <p role="alert" className="text-destructive">{getLocalizedProjectError(removed.error, language)}</p> : null}
      {restore.error ? <p role="alert" className="text-destructive">{getLocalizedProjectError(restore.error, language)}</p> : null}
      <ul className="mt-2 divide-y divide-border">
        {(removed.data ?? []).map(project => (
          <li key={project.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <span><bdi>{project.code}</bdi> · {project.name} · <span dir="ltr" className="font-mono text-xs">{project.id}</span>{project.removedAt ? <> · {t.removedOn} {formatDate(project.removedAt, language)}</> : null}</span>
            <Button type="button" variant="secondary" className="min-h-11" disabled={restore.isPending} onClick={() => restore.mutate({ tenantId, projectId: project.id })} data-restore-project>{t.restore}</Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
