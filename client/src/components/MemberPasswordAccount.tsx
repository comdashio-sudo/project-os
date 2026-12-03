import React from "react";
import { Badge, Button, formatDate } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";

// Q-79 (owner's order 02-12): the production site sends no e-mail, so a manager can create a member's account with a temporary password and hand it over
// themselves. The password is shown ONCE, here, and kept nowhere (the server returns it in this one answer). The person chooses their own at the first sign-in.
const text = {
  ar: {
    createNow: "إنشاء الحساب الآن بكلمة مرور", creating: "جارٍ الإنشاء…", instead: "أنشئ الحساب بكلمة مرور بدلاً من ذلك",
    notSent: "لم يُرسل البريد (البريد غير مُعدّ). يمكنك نسخ رابط الدعوة وإرساله، أو إنشاء الحساب الآن بكلمة مرور مؤقتة.",
    created: "أُنشئ الحساب لـ", tempTitle: "كلمة المرور المؤقتة (تظهر هذه المرة فقط)", copy: "نسخ", copied: "تم النسخ", copyMessage: "نسخ رسالة جاهزة للإرسال",
    once: "لا تُحفظ كلمة المرور في أي مكان بعد إغلاق هذه الرسالة. سيختار الشخص كلمة مروره بنفسه عند أول دخول.",
    existed: "هذا البريد له حساب سابق على المنصة: لم تُغيَّر كلمة مروره ولم يُضف إلى الفريق مباشرة. أُنشئت له دعوة يقبلها بنفسه؛ انسخ رابطها وأرسله له.", inviteLink: "رابط الدعوة",
    message: (email: string, password: string, link: string) => `مرحبًا،\nأُنشئ لك حساب في Dashio.\nرابط الدخول: ${link}\nالبريد: ${email}\nكلمة المرور المؤقتة: ${password}\nستختار كلمة مرور جديدة عند أول دخول.`,
    pending: "حساب بكلمة مؤقتة لم يدخل بعد", active: "نشط", lastIn: "آخر دخول", never: "لم يدخل بعد",
    reset: "كلمة مؤقتة جديدة", resetting: "جارٍ التغيير…", resetDone: "كلمة المرور المؤقتة الجديدة (تظهر هذه المرة فقط)",
    suspend: "تعطيل العضو", confirmSuspend: "تعطيل هذا العضو؟ لن يستطيع الدخول إلى الشركة حتى تُعاد عضويته.", close: "إغلاق",
  },
  en: {
    createNow: "Create the account now with a password", creating: "Creating…", instead: "Create the account with a password instead",
    notSent: "The e-mail was not sent (e-mail is not set up). You can copy the invitation link and send it, or create the account now with a temporary password.",
    created: "Account created for", tempTitle: "Temporary password (shown this once only)", copy: "Copy", copied: "Copied", copyMessage: "Copy a ready message to send",
    once: "The password is kept nowhere once you close this message. The person chooses their own password at the first sign-in.",
    existed: "This address already has an account on the platform: its password was not changed and the person was not added to the team directly. An invitation was created for them to accept; copy its link and send it.", inviteLink: "Invitation link",
    message: (email: string, password: string, link: string) => `Hello,\nAn account was created for you on Dashio.\nSign in: ${link}\nE-mail: ${email}\nTemporary password: ${password}\nYou will choose a new password at your first sign-in.`,
    pending: "Temporary password, not signed in yet", active: "Active", lastIn: "Last sign-in", never: "Not signed in yet",
    reset: "New temporary password", resetting: "Changing…", resetDone: "The new temporary password (shown this once only)",
    suspend: "Suspend member", confirmSuspend: "Suspend this member? They cannot enter the company until the membership is restored.", close: "Close",
  },
  ur: {
    createNow: "اکاؤنٹ ابھی پاس ورڈ کے ساتھ بنائیں", creating: "بنایا جا رہا ہے…", instead: "اس کے بجائے پاس ورڈ کے ساتھ اکاؤنٹ بنائیں",
    notSent: "ای میل نہیں بھیجی گئی (ای میل سیٹ اپ نہیں)۔ آپ دعوت کا لنک نقل کر کے بھیج سکتے ہیں، یا ابھی عارضی پاس ورڈ کے ساتھ اکاؤنٹ بنا سکتے ہیں۔",
    created: "اکاؤنٹ بن گیا برائے", tempTitle: "عارضی پاس ورڈ (صرف اسی بار دکھایا جاتا ہے)", copy: "نقل کریں", copied: "نقل ہو گیا", copyMessage: "بھیجنے کے لیے تیار پیغام نقل کریں",
    once: "اس پیغام کو بند کرنے کے بعد پاس ورڈ کہیں محفوظ نہیں رہتا۔ شخص پہلی بار داخل ہو کر اپنا پاس ورڈ خود چنتا ہے۔",
    existed: "اس پتے کا پلیٹ فارم پر اکاؤنٹ پہلے سے ہے: پاس ورڈ نہیں بدلا گیا اور شخص براہِ راست ٹیم میں شامل نہیں ہوا۔ اس کے لیے دعوت بنائی گئی جسے وہ خود قبول کرے گا؛ اس کا لنک نقل کر کے بھیجیں۔", inviteLink: "دعوت کا لنک",
    message: (email: string, password: string, link: string) => `السلام علیکم،\nDashio پر آپ کا اکاؤنٹ بن گیا ہے۔\nداخلہ: ${link}\nای میل: ${email}\nعارضی پاس ورڈ: ${password}\nپہلی بار داخل ہونے پر آپ نیا پاس ورڈ چنیں گے۔`,
    pending: "عارضی پاس ورڈ، ابھی داخل نہیں ہوا", active: "فعال", lastIn: "آخری داخلہ", never: "ابھی داخل نہیں ہوا",
    reset: "نیا عارضی پاس ورڈ", resetting: "بدلا جا رہا ہے…", resetDone: "نیا عارضی پاس ورڈ (صرف اسی بار دکھایا جاتا ہے)",
    suspend: "رکن کو معطل کریں", confirmSuspend: "اس رکن کو معطل کریں؟ رکنیت بحال ہونے تک یہ کمپنی میں داخل نہیں ہو سکے گا۔", close: "بند کریں",
  },
};
export const memberAccountText = text;

function useCopy() {
  const [copied, setCopied] = React.useState<string | null>(null);
  const copy = (key: string, value: string) => { void navigator.clipboard?.writeText(value).then(() => setCopied(key), () => undefined); };
  return { copied, copy };
}

/** The password, once, with «copy» and a ready-to-send message. `onClose` removes it from the screen (and so from memory). */
export function TemporaryPasswordCard({ email, password, title, onClose }: { email: string; password: string; title?: string; onClose: () => void }) {
  const { language } = useLanguage(); const t = pickLanguage(language, text);
  const { copied, copy } = useCopy();
  const link = `${window.location.origin}/login`;
  return (
    <div role="status" className="mt-2 space-y-2 rounded-lg border border-border bg-muted/40 p-3 text-sm" data-temporary-password>
      <p className="font-medium">{title ?? t.tempTitle}</p>
      <p dir="ltr" className="text-xs text-muted-foreground">{email}</p>
      <code dir="ltr" className="block select-all break-all rounded bg-background px-2 py-2 text-base font-semibold tracking-wide" data-temporary-password-value>{password}</code>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="secondary" className="min-h-11" onClick={() => copy("password", password)}>{copied === "password" ? t.copied : t.copy}</Button>
        <Button type="button" variant="secondary" className="min-h-11" onClick={() => copy("message", t.message(email, password, link))}>{copied === "message" ? t.copied : t.copyMessage}</Button>
        <Button type="button" variant="ghost" className="min-h-11" onClick={onClose}>{t.close}</Button>
      </div>
      <p className="text-xs text-muted-foreground">{t.once}</p>
    </div>
  );
}

export type MemberAccountResult = { email: string; temporaryPassword: string | null; accountExisted: boolean; invitation?: { inviteToken: string; emailed: boolean } | null };

/** What the manager sees after the account was made: the one-time password, or the note that an existing account kept its own. */
export function MemberAccountOutcome({ result, onClose }: { result: MemberAccountResult; onClose: () => void }) {
  const { language } = useLanguage(); const t = pickLanguage(language, text);
  if (result.temporaryPassword) return <TemporaryPasswordCard email={result.email} password={result.temporaryPassword} title={`${t.created} ${result.email} — ${t.tempTitle}`} onClose={onClose} />;
  const link = result.invitation ? `${window.location.origin}/invite/accept?token=${result.invitation.inviteToken}` : null;
  return (
    <div role="status" className="mt-2 space-y-2 text-sm" data-account-existed>
      <p>{t.existed}</p>
      {link ? <><p className="text-xs text-muted-foreground">{t.inviteLink}</p><code dir="ltr" className="block break-all rounded bg-muted p-2 text-xs" data-invitation-link>{link}</code><Button type="button" variant="secondary" className="min-h-11" onClick={() => { void navigator.clipboard?.writeText(link); }}>{t.copy}</Button></> : null}
      <Button type="button" variant="ghost" className="min-h-11" onClick={onClose}>{t.close}</Button>
    </div>
  );
}

/** One member's account line on the team page: its status, the last sign-in, and what a manager may do with a temporary password. */
export function MemberAccountLine({ tenantId, membershipId, mustSetPassword, lastSignedIn, email, canManage, canSuspend, onChanged }: { tenantId: string; membershipId: string; mustSetPassword: boolean; lastSignedIn: Date | string | null; email: string | null; canManage: boolean; canSuspend: boolean; onChanged: () => void }) {
  const { language } = useLanguage(); const t = pickLanguage(language, text);
  const [shown, setShown] = React.useState<string | null>(null);
  const reset = trpc.tenant.resetMemberTemporaryPassword.useMutation({ onSuccess: result => { setShown(result.temporaryPassword); onChanged(); } });
  const suspend = trpc.tenant.transitionMembershipStatus.useMutation({ onSuccess: () => onChanged() });
  const last = lastSignedIn && !mustSetPassword ? formatDate(lastSignedIn, language) : t.never;
  return (
    <div className="mt-1 space-y-1 text-xs text-muted-foreground" data-member-account>
      <p className="flex flex-wrap items-center gap-2">
        <Badge tone={mustSetPassword ? "warning" : "success"}>{mustSetPassword ? t.pending : t.active}</Badge>
        <span>{t.lastIn}: <bdi>{last}</bdi></span>
      </p>
      <div className="flex flex-wrap gap-2">
        {mustSetPassword && canManage ? <Button type="button" variant="secondary" className="min-h-11" loading={reset.isPending} onClick={() => { setShown(null); reset.mutate({ tenantId, membershipId }); }}>{reset.isPending ? t.resetting : t.reset}</Button> : null}
        {canSuspend ? <Button type="button" variant="ghost" className="min-h-11" loading={suspend.isPending} onClick={() => { if (window.confirm(t.confirmSuspend)) suspend.mutate({ tenantId, membershipId, nextStatus: "suspended" }); }}>{t.suspend}</Button> : null}
      </div>
      {reset.error ? <p role="alert" className="text-sm font-medium text-destructive">{getLocalizedProjectError(reset.error, language)}</p> : null}
      {suspend.error ? <p role="alert" className="text-sm font-medium text-destructive">{getLocalizedProjectError(suspend.error, language)}</p> : null}
      {shown && email ? <TemporaryPasswordCard email={email} password={shown} title={t.resetDone} onClose={() => setShown(null)} /> : null}
    </div>
  );
}
