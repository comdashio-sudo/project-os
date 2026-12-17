import React from "react";
import { Link, useParams } from "wouter";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, Field, Select, TextInput, formatDate } from "@/components/ds";
import { CheckedForm } from "@/components/CheckedForm";
import { MailFailureReason } from "@/components/MailFailureReason";
import { MemberAccountLine, MemberAccountOutcome, memberAccountText, type MemberAccountResult } from "@/components/MemberPasswordAccount";
import { PageMain, PageTitle } from "@/components/pageFrame";
import { SectionErrorBoundary, SourceNotice } from "@/components/SectionResilience";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getOperationalRoleName } from "@/lib/operationalRolePresentation";
import { useCan, WriteGate } from "@/lib/permissions";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { MemberPermissions } from "@/components/MemberPermissions";
import { MemberRoleChange } from "@/components/MemberRoleChange";
import { useAuth } from "@/_core/hooks/useAuth";

// Q-12 (c): the project's team — the people on this project with their roles, the invitations still waiting, and one form to invite someone onto THIS project with a role.
// The company is the one chosen in the top bar and the project is this page's, so the invitation is always «company → project → role». The server decides everything:
// listing the team takes project.manage or project.team.invite; inviting is tenant.createInvitation with scope «project» — by the company manager, or by whoever holds
// project.team.invite on this project (the planning engineer, the project manager) with a role the server allows — and it e-mails the invitation (#277).
const text = {
  ar: { title: "فريق المشروع", intro: "من يعمل على هذا المشروع وبأي دور. الدعوة من هنا تكون لهذا المشروع داخل الشركة الحالية.", members: "الأعضاء", none: "لا أحد على المشروع بعد.", company: "على الشركة كلها", invited: "دعوة لم تُقبل", pending: "دعوات بانتظار القبول", resend: "إعادة إرسال الدعوة", cancel: "إلغاء الدعوة", cancelSure: "تأكيد الإلغاء", cancelKeep: "تراجع", cancelling: "جارٍ الإلغاء…", expired: "انتهت مدتها", expiredHint: "انتهت مدة الدعوة وما زالت تحجز هذا البريد: أعد إرسالها برابط جديد أو ألغها.", resending: "جارٍ الإرسال…", resent: "أُرسلت الدعوة من جديد، ورابطها السابق لم يعد يعمل.", resentNoMail: "لم يُرسل البريد؛ أرسل الرابط الجديد بنفسك (الرابط السابق لم يعد يعمل):", until: "حتى", invite: "دعوة إلى هذا المشروع", email: "البريد", role: "الدور", pick: "اختر دورًا", send: "إرسال الدعوة", sending: "جارٍ الإرسال…", emailed: "أُرسلت الدعوة إلى البريد.", copy: "لم يُرسل البريد؛ أرسل هذا الرابط بنفسك:", forProject: "لهذا المشروع", forCompany: "على مستوى الشركة", copyLink: "نسخ الرابط", copied: "نُسخ الرابط", whatsapp: "أرسله له بالواتساب أو بأي رسالة؛ الرابط صالح 7 أيام ولا يعمل إلا لبريده.", sameRole: "يمكن أن يحمل أكثر من شخص الدور نفسه: ادعُ كل واحد ببريده.", companyScope: "هذا الدور على مستوى الشركة: الدعوة تكون للشركة كلها لا لهذا المشروع وحده." },
  en: { title: "Project team", intro: "Who works on this project, and as what. An invitation from here is for this project inside the current company.", members: "Members", none: "Nobody is on the project yet.", company: "company-wide", invited: "invitation not accepted", pending: "Invitations waiting", resend: "Resend the invitation", cancel: "Cancel the invitation", cancelSure: "Confirm the cancellation", cancelKeep: "Keep it", cancelling: "Cancelling…", expired: "expired", expiredHint: "This invitation has expired and still holds the address: resend it with a new link, or cancel it.", resending: "Sending…", resent: "The invitation was sent again; its previous link no longer works.", resentNoMail: "No e-mail was sent; send the new link yourself (the previous link no longer works):", until: "until", invite: "Invite to this project", email: "E-mail", role: "Role", pick: "Choose a role", send: "Send the invitation", sending: "Sending…", emailed: "The invitation was e-mailed.", copy: "No e-mail was sent; send this link yourself:", forProject: "For this project", forCompany: "Company-wide", copyLink: "Copy the link", copied: "Link copied", whatsapp: "Send it to them on WhatsApp or in any message; the link is valid for 7 days and works only for their e-mail.", sameRole: "Several people may hold the same role: invite each one with their own e-mail.", companyScope: "This role is company-wide: the invitation is for the whole company, not this project alone." },
  ur: { title: "پروجیکٹ ٹیم", intro: "اس پروجیکٹ پر کون کس کردار میں کام کرتا ہے۔ یہاں سے دعوت موجودہ کمپنی میں اسی پروجیکٹ کے لیے ہوتی ہے۔", members: "اراکین", none: "ابھی کوئی پروجیکٹ پر نہیں۔", company: "پوری کمپنی پر", invited: "دعوت قبول نہیں ہوئی", pending: "زیر التوا دعوتیں", resend: "دعوت دوبارہ بھیجیں", cancel: "دعوت منسوخ کریں", cancelSure: "منسوخی کی تصدیق", cancelKeep: "رہنے دیں", cancelling: "منسوخ ہو رہی ہے…", expired: "میعاد ختم", expiredHint: "اس دعوت کی میعاد ختم ہو چکی ہے اور یہ پتہ اب بھی روکے ہوئے ہے: نئے لنک کے ساتھ دوبارہ بھیجیں یا منسوخ کریں۔", resending: "بھیجا جا رہا ہے…", resent: "دعوت دوبارہ بھیج دی گئی؛ اس کا پچھلا لنک اب کام نہیں کرے گا۔", resentNoMail: "ای میل نہیں بھیجی گئی؛ نیا لنک خود بھیجیں (پچھلا لنک اب کام نہیں کرے گا):", until: "تک", invite: "اس پروجیکٹ میں مدعو کریں", email: "ای میل", role: "کردار", pick: "کردار منتخب کریں", send: "دعوت بھیجیں", sending: "بھیجی جا رہی ہے…", emailed: "دعوت ای میل کر دی گئی۔", copy: "ای میل نہیں بھیجی گئی؛ یہ لنک خود بھیجیں:", forProject: "اس پروجیکٹ کے لیے", forCompany: "کمپنی کی سطح پر", copyLink: "لنک کاپی کریں", copied: "لنک کاپی ہو گیا", whatsapp: "انہیں واٹس ایپ یا کسی بھی پیغام میں بھیجیں؛ لنک 7 دن کے لیے درست ہے اور صرف ان کی ای میل کے لیے کام کرتا ہے۔", sameRole: "ایک ہی کردار کئی لوگ رکھ سکتے ہیں: ہر ایک کو اس کے اپنے ای میل سے مدعو کریں۔", companyScope: "یہ کردار کمپنی کی سطح کا ہے: دعوت پوری کمپنی کے لیے ہے، صرف اس پروجیکٹ کے لیے نہیں۔" },
};

export function InviteForm({ tenantId, projectId }: { tenantId: string; projectId: string }) {
  const { language } = useLanguage(); const t = pickLanguage(language, text);
  const utils = trpc.useUtils();
  const admin = trpc.projects.team.invitableRoles.useQuery({ tenantId, projectId });
  const [email, setEmail] = React.useState(""); const [roleId, setRoleId] = React.useState("");
  const invite = trpc.tenant.createInvitation.useMutation({ onSuccess: () => { setEmail(""); void utils.projects.team.invitations.invalidate(); } });
  // Q-79: the same person, role and scope, but the account is made now with a temporary password (the production site sends no e-mail)
  const [account, setAccount] = React.useState<MemberAccountResult | null>(null);
  const make = trpc.tenant.createMemberWithPassword.useMutation({ onSuccess: result => { setAccount(result); setEmail(""); void utils.projects.team.invitations.invalidate(); void utils.projects.team.list.invalidate(); } });
  const m = pickLanguage(language, memberAccountText);
  const placement = () => (chosen?.scope === "company" ? { tenantId, email, roleId, scopeType: "company" as const } : { tenantId, email, roleId, scopeType: "project" as const, scopeId: projectId });
  // Q-58 (3): the roles in the reader's language, in two groups — this project's roles first, then the company-wide ones the company manager may give
  // (the planning engineer…); the invitation takes the scope the server gave each role
  const listed = (admin.data ?? []).map(role => ({ ...role, label: getOperationalRoleName(role, language) }));
  const roles = (["project", "company"] as const).flatMap(scope => listed.filter(role => role.scope === scope).sort((a, b) => a.label.localeCompare(b.label, language)).map(role => ({ value: role.id, label: role.label, group: scope === "project" ? t.forProject : t.forCompany })));
  const chosen = listed.find(role => role.id === roleId);
  const result = invite.data;
  const link = result ? `${window.location.origin}/invite/accept?token=${result.inviteToken}` : "";
  const [copied, setCopied] = React.useState(false);
  return (
    <Card>
      <CardHeader><CardTitle>{t.invite}</CardTitle></CardHeader>
      <CardBody>
        <SourceNotice query={admin} isArabic={language === "ar"} title={t.role} />
        <CheckedForm className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end" serverError={invite.error ?? make.error} onSubmit={event => { event.preventDefault(); setCopied(false); invite.mutate(chosen?.scope === "company" ? { tenantId, email, roleId, scopeType: "company" } : { tenantId, email, roleId, scopeType: "project", scopeId: projectId }); }}>
          <Field label={t.email} required>{props => <TextInput {...props} name="email" className="md:min-h-11" type="email" dir="ltr" required value={email} onChange={event => setEmail(event.target.value)} />}</Field>
          <Field label={t.role} required>{props => <Select {...props} className="md:min-h-11" placeholder={t.pick} options={roles} value={roleId || undefined} onValueChange={setRoleId} />}</Field>
          <Button type="submit" className="min-h-11 md:min-h-11" loading={invite.isPending} disabled={!roleId}>{invite.isPending ? t.sending : t.send}</Button>
          <Button type="button" variant="secondary" className="min-h-11 sm:col-span-3" loading={make.isPending} disabled={!roleId || !email} onClick={() => { setAccount(null); make.mutate(placement()); }} data-create-with-password>{make.isPending ? m.creating : m.createNow}</Button>
        </CheckedForm>
      {(chosen?.code === "PLANNING_ENGINEER") && <div className="my-2 text-sm" role="status">
        {language === "ar" ? "دور التخطيط بالشركة لا يمنح قراءة المشروع وحده. للوصول لهذا المشروع فقط اختر مهندس تخطيط المشروع." : language === "ur" ? "کمپنی کا منصوبہ ساز خود بخود منصوبہ نہیں دیکھ سکتا۔ اس منصوبے کا کردار منتخب کریں۔" : "Company planning alone does not grant project access. Select Project Planning Engineer for this project only."}
        {listed.filter(r => r.code === "PROJECT_PLANNING_ENGINEER" && r.scope === "project").map(r => <Button type="button" key={r.id} variant="secondary" onClick={() => setRoleId(r.id)}>{r.label}</Button>)}
      </div>}
        <p className="mt-2 text-xs text-muted-foreground" data-same-role-hint>{t.sameRole}</p>
        {chosen?.scope === "company" ? <p className="mt-2 text-sm text-muted-foreground" data-company-scope>{t.companyScope}</p> : null}
        {account ? <MemberAccountOutcome result={account} onClose={() => setAccount(null)} /> : null}
        {result ? (result.emailed ? <p role="status" className="mt-2 text-sm text-success">{t.emailed}</p> : <div role="status" className="mt-2 space-y-2 text-sm" data-invite-link><p>{t.copy}</p><MailFailureReason outcome={result.emailOutcome} failure={result.emailFailure} language={language} /><code dir="ltr" className="block break-all rounded bg-muted p-2 text-xs">{link}</code><div className="flex flex-wrap items-center gap-2"><Button type="button" variant="secondary" className="min-h-11" onClick={() => { void navigator.clipboard?.writeText(link).then(() => setCopied(true), () => setCopied(false)); }}>{copied ? t.copied : t.copyLink}</Button><span className="text-muted-foreground">{t.whatsapp}</span></div><Button type="button" variant="secondary" className="min-h-11" loading={make.isPending} onClick={() => { setAccount(null); make.mutate({ ...placement(), email: result.email }); }} data-create-instead>{m.instead}</Button></div>) : null}
      </CardBody>
    </Card>
  );
}


// A pending invitation whose mail never arrived: «resend» replaces the link (the previous one stops working) and mails it again; when no mail can go, the new link is shown to copy.
function PendingInvitation({ tenantId, item, language }: { tenantId: string; item: { id: string; email: string; roleCode: string; roleName: string; scopeType?: string; expiresAt: Date | string; expired?: boolean }; language: "ar" | "en" | "ur" }) {
  const t = pickLanguage(language, text); const utils = trpc.useUtils();
  const resend = trpc.tenant.resendInvitation.useMutation({ onSuccess: () => { void utils.projects.team.invitations.invalidate(); } });
  const cancel = trpc.tenant.revokeInvitation.useMutation({ onSuccess: () => { void utils.projects.team.invitations.invalidate(); } });
  const [sure, setSure] = React.useState(false);
  const result = resend.data;
  const expired = Boolean(item.expired) && !result;
  const link = result ? `${window.location.origin}/invite/accept?token=${result.inviteToken}` : "";
  const [copiedLink, setCopiedLink] = React.useState("");
  return (
    <li className="py-2 text-sm" data-invitation-row>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span dir="ltr">{item.email}</span>
        <span>{getOperationalRoleName({ code: item.roleCode, name: item.roleName }, language)} · {t.until} {formatDate(result?.expiresAt ?? item.expiresAt, language)}{expired ? <> · <strong className="text-destructive" data-invitation-expired>{t.expired}</strong></> : null} · <span data-invitation-scope={item.scopeType === "company" ? "company" : "project"}>{item.scopeType === "company" ? t.forCompany : t.forProject}</span></span>
        <Button type="button" variant="secondary" size="sm" className="min-h-11" loading={resend.isPending} onClick={() => resend.mutate({ tenantId, invitationId: item.id })} data-resend-invitation>{resend.isPending ? t.resending : t.resend}</Button>
        {sure ? <span className="flex flex-wrap gap-2"><Button type="button" variant="danger" size="sm" className="min-h-11" loading={cancel.isPending} onClick={() => cancel.mutate({ tenantId, invitationId: item.id })} data-cancel-invitation-confirm>{cancel.isPending ? t.cancelling : t.cancelSure}</Button><Button type="button" variant="secondary" size="sm" className="min-h-11" onClick={() => setSure(false)}>{t.cancelKeep}</Button></span>
          : <Button type="button" variant="secondary" size="sm" className="min-h-11" onClick={() => setSure(true)} data-cancel-invitation>{t.cancel}</Button>}
      </div>
      {expired ? <p className="mt-1 text-xs text-muted-foreground">{t.expiredHint}</p> : null}
      {cancel.error ? <p role="alert" className="mt-1 text-sm font-medium text-destructive" data-cancel-error>{getLocalizedProjectError(cancel.error, language)}</p> : null}
      {resend.error ? <p role="alert" className="mt-1 text-sm font-medium text-destructive" data-resend-error>{getLocalizedProjectError(resend.error, language)}</p> : null}
      {result ? (result.emailed ? <p role="status" className="mt-1 text-sm text-success" data-resend-done>{t.resent}</p> : <div role="status" className="mt-1 space-y-1" data-resend-link><p>{t.resentNoMail}</p><MailFailureReason outcome={result.emailOutcome} failure={result.emailFailure} language={language} /><code dir="ltr" className="block break-all rounded bg-muted p-2 text-xs">{link}</code><Button type="button" variant="secondary" className="min-h-11" onClick={() => {
        void navigator.clipboard?.writeText(link).then(() => setCopiedLink(link), () => setCopiedLink(""));
      }}>{copiedLink === link ? t.copied : t.copyLink}</Button></div>) : null}
    </li>
  );
}

export default function ProjectTeam() {
  const { tenantId = "", projectId = "" } = useParams<{ tenantId: string; projectId: string }>();
  const { language, isRtl } = useLanguage(); const t = pickLanguage(language, text);
  const canManageRoles = useCan("tenant.manage");
  const { user } = useAuth();
  const canInviteHere = useCan("project.team.invite", projectId);
  const team = trpc.projects.team.list.useQuery({ tenantId, projectId });
  // Q-80 (3): the company manager or whoever invites on this project opens a member's page-by-page permissions (the server refuses everyone else)
  const canManageMembers = useCan("project.team.invite", projectId) || canManageRoles;
  const [openMember, setOpenMember] = React.useState<string | null>(null);
  const invitations = trpc.projects.team.invitations.useQuery({ tenantId, projectId });
  const isArabic = language === "ar";
  return (
    <PageMain className="py-2 text-foreground" dir={isRtl ? "rtl" : "ltr"}>
      <div className="mx-auto max-w-4xl space-y-4">
        <PageTitle title={t.title} description={t.intro} />
        {canManageRoles && <Link className="inline-flex min-h-11 items-center rounded-lg border border-border px-4 text-sm font-medium text-primary" href={`/tenants/${tenantId}/administration`}>{pickLanguage(language, { ar: "إدارة الأدوار وصلاحيات الأعضاء", en: "Manage roles and member permissions", ur: "کردار اور رکن کی اجازتوں کا انتظام" })}</Link>}
        <WriteGate permission="project.team.invite" projectId={projectId}><SectionErrorBoundary title={t.invite} isArabic={isArabic}><InviteForm tenantId={tenantId} projectId={projectId} /></SectionErrorBoundary></WriteGate>
        <Card>
          <CardHeader><CardTitle>{t.members}</CardTitle></CardHeader>
          <CardBody>
            <SourceNotice query={team} isArabic={isArabic} title={t.members} />
            {team.isSuccess && !team.data.length ? <p className="text-sm text-muted-foreground">{t.none}</p> : null}
            <ul className="divide-y divide-border" data-testid="team-members">
              {(team.data ?? []).map(member => (
                <li key={member.membershipId} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0"><p className="font-medium">{member.name ?? member.email}</p>{member.email ? <p dir="ltr" className="text-xs text-muted-foreground">{member.email}</p> : null}<MemberAccountLine tenantId={tenantId} membershipId={member.membershipId} mustSetPassword={member.mustSetPassword} lastSignedIn={member.lastSignedIn} email={member.email} canManage={canInviteHere} canSuspend={canManageRoles} onChanged={() => { void team.refetch(); }} /></div>
                  <div className="flex flex-wrap items-center gap-1">{member.roles.map(role => <React.Fragment key={`${role.roleId}-${role.scope}`}><Badge tone="neutral">{getOperationalRoleName(role, language)}{role.scope === "company" ? ` · ${t.company}` : ""}</Badge>{canManageRoles && member.userId !== user?.id && role.code !== "TENANT_OWNER" ? <MemberRoleChange tenantId={tenantId} projectId={projectId} assignmentId={role.assignmentId} current={role} language={language} onChanged={() => { void team.refetch(); }} /> : null}</React.Fragment>)}{member.status === "invited" ? <Badge tone="warning">{t.invited}</Badge> : null}
                    {canManageMembers && member.status !== "invited" ? <Button variant="secondary" size="sm" className="min-h-[44px]" data-open-permissions={member.membershipId} aria-expanded={openMember === member.membershipId} onClick={() => setOpenMember(current => (current === member.membershipId ? null : member.membershipId))}>{pickLanguage(language, { ar: "الصلاحيات", en: "Permissions", ur: "اجازتیں" })}</Button> : null}</div>
                  {openMember === member.membershipId ? <div className="w-full"><SectionErrorBoundary title={member.name ?? member.email ?? ""} isArabic={isArabic}><MemberPermissions tenantId={tenantId} projectId={projectId} membershipId={member.membershipId} memberName={member.name ?? member.email ?? ""} onClose={() => setOpenMember(null)} /></SectionErrorBoundary></div> : null}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
        <Card>
          <CardHeader><CardTitle>{t.pending}</CardTitle></CardHeader>
          <CardBody>
            <SourceNotice query={invitations} isArabic={isArabic} title={t.pending} />
            <ul className="divide-y divide-border" data-testid="team-invitations">
              {(invitations.data ?? []).map(item => <PendingInvitation key={item.id} tenantId={tenantId} item={item} language={language} />)}
            </ul>
          </CardBody>
        </Card>
      </div>
    </PageMain>
  );
}
