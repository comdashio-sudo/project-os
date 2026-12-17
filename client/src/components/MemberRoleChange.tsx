import React from "react";
import { Button, Select } from "@/components/ds";
import { pickLanguage, type Language } from "@/lib/language";
import { getOperationalRoleName } from "@/lib/operationalRolePresentation";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";

// Owner's order 15-12: the company manager changes one of a member's roles on this project to another (a project manager becomes a planning engineer), in one step.
// The roles offered are the invitation's own (projects.team.invitableRoles), in the same two groups; the server decides the scope and every check. Several people may
// hold the same role, so no role is hidden because someone already has it.
const text = {
  ar: { companyPlanning: "دور التخطيط بالشركة لا يمنح قراءة المشروع وحده. للوصول لهذا المشروع فقط اختر مهندس تخطيط المشروع.", change: "تغيير الدور", to: "الدور الجديد", save: "احفظ الدور", saving: "جارٍ الحفظ…", cancel: "إلغاء", company: "على الشركة كلها", same: "اختر دورًا غير الحالي.", from: "الدور الحالي" },
  en: { companyPlanning: "Company planning alone does not grant project access. Select Project Planning Engineer for this project only.", change: "Change role", to: "New role", save: "Save role", saving: "Saving…", cancel: "Cancel", company: "company-wide", same: "Choose a role other than the current one.", from: "Current role" },
  ur: { companyPlanning: "کمپنی کا منصوبہ ساز خود بخود منصوبہ نہیں دیکھ سکتا۔ اس منصوبے کا کردار منتخب کریں۔", change: "کردار بدلیں", to: "نیا کردار", save: "کردار محفوظ کریں", saving: "محفوظ ہو رہا ہے…", cancel: "منسوخ", company: "پوری کمپنی پر", same: "موجودہ کے علاوہ کوئی کردار چنیں۔", from: "موجودہ کردار" },
};

export function MemberRoleChange({ tenantId, projectId, assignmentId, current, language, onChanged }: {
  tenantId: string; projectId: string; assignmentId: string; current: { roleId: string; code: string; name: string }; language: Language; onChanged: () => void;
}) {
  const t = pickLanguage(language, text);
  const [open, setOpen] = React.useState(false);
  const [roleId, setRoleId] = React.useState("");
  const roles = trpc.projects.team.invitableRoles.useQuery({ tenantId, projectId }, { enabled: open });
  const change = trpc.projects.team.changeRole.useMutation({ onSuccess: () => { setOpen(false); setRoleId(""); onChanged(); } });
  const listed = (roles.data ?? []).map(role => ({ ...role, label: getOperationalRoleName(role, language) }));
  const options = (["project", "company"] as const).flatMap(scope => listed.filter(role => role.scope === scope && role.id !== current.roleId).sort((a, b) => a.label.localeCompare(b.label, language))
    .map(role => ({ value: role.id, label: role.scope === "company" ? `${role.label} · ${t.company}` : role.label })));
  if (!open) return <Button type="button" variant="ghost" size="sm" className="min-h-[44px]" data-change-role={assignmentId} onClick={() => { change.reset(); setOpen(true); }}>{t.change}</Button>;
  return (
    <div className="flex w-full flex-wrap items-end gap-2 rounded-lg border border-border p-2" data-role-change-form={assignmentId}>
      <p className="w-full text-xs text-muted-foreground">{t.from}: {getOperationalRoleName(current, language)}</p>
      {((listed.find(r => r.id === roleId)?.code ?? current.code) === "PLANNING_ENGINEER") && <div className="my-2 text-sm" role="status">
        {t.companyPlanning}
        {listed.filter(r => r.code === "PROJECT_PLANNING_ENGINEER" && r.scope === "project" && r.id !== current.roleId).map(r => <Button type="button" key={r.id} variant="secondary" onClick={() => setRoleId(r.id)}>{r.label}</Button>)}
      </div>}
      <div className="min-w-[14rem] flex-1"><Select aria-label={t.to} placeholder={t.to} options={options} value={roleId || undefined} onValueChange={setRoleId} /></div>
      <Button type="button" className="min-h-11" disabled={!roleId} loading={change.isPending} onClick={() => change.mutate({ tenantId, projectId, assignmentId, roleId })}>{change.isPending ? t.saving : t.save}</Button>
      <Button type="button" variant="ghost" className="min-h-11" onClick={() => setOpen(false)}>{t.cancel}</Button>
      {roles.error ? <p role="alert" className="w-full text-sm font-medium text-destructive">{getLocalizedProjectError(roles.error, language)}</p> : null}
      {change.error ? <p role="alert" className="w-full text-sm font-medium text-destructive" data-role-change-error>{getLocalizedProjectError(change.error, language)}</p> : null}
    </div>
  );
}
