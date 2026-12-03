// Q-80 (3): one member's permissions on THIS project, page by page («sees / enters / edits / deletes»). It starts from the member's role, marks every cell the
// manager changed (+ added, − taken away), saves with one button and goes back to the role with another. The server decides everything (batch 2): a page taken
// away is refused there, not only hidden; a code the manager does not hold is refused. The screen mirrors that: a cell the manager cannot give is locked, and a
// cell whose code is the role's only (project.read) is locked too.
import React from "react";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, Checkbox, TableScroll, formatDate } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { MEMBER_PAGE_ROWS, ROLE_ONLY_CODES, overridesFor, type PageAction } from "@shared/memberPagePermissions";

const text = {
  ar: { title: "صلاحيات العضو على هذا المشروع", page: "الصفحة", view: "يرى", enter: "يُدخل", edit: "يعدّل", delete: "يحذف", follows: "يتبع «يُدخل»", roleOnly: "يأتي من الدور ولا يُعدَّل هنا", notYours: "لا تملكها فلا تستطيع منحها", added: "أُضيفت", removed: "سُحبت", save: "حفظ", reset: "رجوع لصلاحيات الدور", saved: "حُفظت الصلاحيات.", wasReset: "عادت الصلاحيات إلى الدور.", shared: "الرمز نفسه يفتح أكثر من صفحة: تغييره يغيّرها كلها.", history: "سجل التغييرات", noHistory: "لم تُغيَّر صلاحيات هذا العضو على المشروع بعد.", changed: "تعديل", resetDone: "رجوع للدور", close: "إغلاق", loading: "جارٍ التحميل…" },
  en: { title: "This member's permissions on this project", page: "Page", view: "Sees", enter: "Enters", edit: "Edits", delete: "Deletes", follows: "Follows «Enters»", roleOnly: "Comes from the role; not changed here", notYours: "You do not hold it, so you cannot give it", added: "added", removed: "taken away", save: "Save", reset: "Back to the role's permissions", saved: "Permissions saved.", wasReset: "Permissions are back to the role.", shared: "The same code opens more than one page: changing it changes them all.", history: "Change history", noHistory: "This member's permissions on the project have not been changed yet.", changed: "Changed", resetDone: "Back to the role", close: "Close", loading: "Loading…" },
  ur: { title: "اس پروجیکٹ پر اس رکن کی اجازتیں", page: "صفحہ", view: "دیکھتا ہے", enter: "درج کرتا ہے", edit: "ترمیم کرتا ہے", delete: "حذف کرتا ہے", follows: "«درج کرتا ہے» کے تابع", roleOnly: "کردار سے آتی ہے؛ یہاں تبدیل نہیں ہوتی", notYours: "یہ آپ کے پاس نہیں، اس لیے آپ نہیں دے سکتے", added: "شامل", removed: "واپس", save: "محفوظ کریں", reset: "کردار کی اجازتوں پر واپس", saved: "اجازتیں محفوظ ہو گئیں۔", wasReset: "اجازتیں کردار پر واپس آ گئیں۔", shared: "ایک ہی کوڈ ایک سے زیادہ صفحے کھولتا ہے: اسے بدلنے سے سب بدل جاتے ہیں۔", history: "تبدیلیوں کا ریکارڈ", noHistory: "اس پروجیکٹ پر اس رکن کی اجازتیں ابھی تبدیل نہیں ہوئیں۔", changed: "تبدیلی", resetDone: "کردار پر واپسی", close: "بند کریں", loading: "لوڈ ہو رہا ہے…" },
};
const ACTIONS: readonly PageAction[] = ["view", "enter", "edit", "delete"];

export function MemberPermissions({ tenantId, projectId, membershipId, memberName, onClose }: { tenantId: string; projectId: string; membershipId: string; memberName: string; onClose?: () => void }) {
  const { language, isRtl } = useLanguage(); const t = pickLanguage(language, text);
  const utils = trpc.useUtils();
  const query = trpc.projects.team.permissions.get.useQuery({ tenantId, projectId, membershipId });
  const [wanted, setWanted] = React.useState<Set<string> | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);
  React.useEffect(() => { if (query.data) setWanted(new Set(query.data.effective)); }, [query.data]);
  const done = (message: string) => { setNotice(message); void utils.projects.team.permissions.get.invalidate({ tenantId, projectId, membershipId }); };
  const save = trpc.projects.team.permissions.save.useMutation({ onSuccess: () => done(t.saved) });
  const reset = trpc.projects.team.permissions.reset.useMutation({ onSuccess: () => done(t.wasReset) });
  const data = query.data;
  const error = save.error ?? reset.error ?? query.error;
  if (!data || !wanted) return <Card><CardBody><p className="text-sm text-muted-foreground">{error ? getLocalizedProjectError(error, language) : t.loading}</p></CardBody></Card>;
  const role = new Set(data.roleCodes);
  const grantable = new Set(data.grantable);
  const { grants, revokes } = overridesFor(data.roleCodes, wanted);
  const pending = JSON.stringify(Array.from(wanted).sort()) !== JSON.stringify([...data.effective].sort());
  const toggle = (code: string, on: boolean) => { setNotice(null); setWanted(current => { const next = new Set(current); if (on) next.add(code); else next.delete(code); return next; }); };
  const cell = (code: string | null, action: PageAction) => {
    // no code: «sees» and «enters» mean the page has no such action («—»); «edits» and «deletes» follow «enters» (the server lets whoever enters correct and remove)
    if (!code) return action === "view" || action === "enter" ? <span className="text-xs text-muted-foreground" data-none="">—</span> : <span className="text-xs text-muted-foreground" title={t.follows} data-follows="">{t.follows}</span>;
    const on = wanted.has(code);
    const roleOnly = ROLE_ONLY_CODES.includes(code);
    // a manager may always take away (revoke); adding needs the code in hand (the server refuses the rest)
    const locked = roleOnly || (!on && !grantable.has(code) && !role.has(code));
    const mark = on && !role.has(code) ? "+" : !on && role.has(code) ? "−" : null;
    return (
      <span className="inline-flex items-center gap-1" data-cell={`${code}`} data-mark={mark ?? ""}>
        <Checkbox checked={on} disabled={locked} onCheckedChange={value => toggle(code, value)} aria-label={`${t[action]} · ${code}`} />
        {mark ? <Badge tone={mark === "+" ? "success" : "danger"}>{mark === "+" ? `+ ${t.added}` : `− ${t.removed}`}</Badge> : null}
        {locked ? <span className="sr-only">{roleOnly ? t.roleOnly : t.notYours}</span> : null}
      </span>
    );
  };
  return (
    <Card data-member-permissions={membershipId}>
      <CardHeader><CardTitle>{t.title} · {memberName}</CardTitle></CardHeader>
      <CardBody className="space-y-3" dir={isRtl ? "rtl" : "ltr"}>
        <p className="text-xs text-muted-foreground">{t.shared} {t.roleOnly}: <bdi dir="ltr">{ROLE_ONLY_CODES.join(", ")}</bdi></p>
        <TableScroll label={t.title}>
          <table className="w-full text-sm" data-permissions-table="">
            <thead className="text-xs text-muted-foreground"><tr><th scope="col" className="p-2 text-start font-medium">{t.page}</th>{ACTIONS.map(action => <th key={action} scope="col" className="p-2 text-start font-medium">{t[action]}</th>)}</tr></thead>
            <tbody className="divide-y divide-border">{MEMBER_PAGE_ROWS.map(row => (
              <tr key={row.page} data-page={row.page}>
                <th scope="row" className="p-2 text-start font-normal">{pickLanguage(language, row.label)}</th>
                {ACTIONS.map(action => <td key={action} className="p-2">{cell(row[action], action)}</td>)}
              </tr>
            ))}</tbody>
          </table>
        </TableScroll>
        <div className="flex flex-wrap items-center gap-2">
          <Button onClick={() => save.mutate({ tenantId, projectId, membershipId, grants, revokes })} disabled={!pending} loading={save.isPending} data-save="">{t.save}</Button>
          <Button variant="secondary" onClick={() => reset.mutate({ tenantId, projectId, membershipId })} disabled={!data.granted.length && !data.revoked.length} loading={reset.isPending} data-reset="">{t.reset}</Button>
          {onClose ? <Button variant="ghost" onClick={onClose}>{t.close}</Button> : null}
        </div>
        {notice ? <p role="status" className="text-sm text-success">{notice}</p> : null}
        {error && (save.error || reset.error) ? <p role="alert" className="text-sm font-medium text-destructive">{getLocalizedProjectError(error, language)}</p> : null}
        <div>
          <h3 className="text-sm font-semibold">{t.history}</h3>
          {!data.history.length ? <p className="text-sm text-muted-foreground">{t.noHistory}</p> : (
            <ul className="divide-y divide-border text-sm" data-history="">{data.history.map((entry, index) => (
              <li key={index} className="py-1">{formatDate(entry.at, language)} · {entry.kind === "reset" ? t.resetDone : t.changed}{entry.granted.length ? <> · + <bdi dir="ltr">{entry.granted.join(", ")}</bdi></> : null}{entry.revoked.length ? <> · − <bdi dir="ltr">{entry.revoked.join(", ")}</bdi></> : null}</li>
            ))}</ul>
          )}
        </div>
      </CardBody>
    </Card>
  );
}
