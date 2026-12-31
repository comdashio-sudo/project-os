import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLanguage } from "@/contexts/LanguageContext";
import { FieldError } from "@/components/FieldError";
import { formFieldErrors } from "@/lib/formValidation";
import { loginPath } from "@/const";
import { platformHome } from "@/lib/platformHome";
import { trpc } from "@/lib/trpc";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import React from "react";
import { Link, useSearch } from "wouter";
import { pickLanguage } from "@/lib/language";
import { ErrorState, isRetryable } from "@/components/ScreenStates";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { projectErrorCode } from "@/lib/errorCode";

export default function AcceptInvitation() {
  const { isArabic, language } = useLanguage();
  const search = useSearch();
  const [inviteToken, setInviteToken] = React.useState(() => new URLSearchParams(search).get("token") ?? "");
  const acceptance = trpc.tenant.acceptInvitation.useMutation();
  const me = trpc.auth.me.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  const linkToken = new URLSearchParams(search).get("token") ?? "";
  const signedIn = Boolean(me.data);
  // «Back to workspace» goes to the workspace (or, signed out, the platform's page), never to the site's root, which is the store (owner, 2026-12-27)
  const t = pickLanguage(language, {
    ar: { title: "قبول دعوة الشركة", sub: "سجّل الدخول بالبريد الذي استلم الدعوة، ثم اقبلها بضغطة واحدة لتضاف عضويتك ودورك ضمن الشركة.", token: "رمز القبول", submit: "قبول الدعوة", submitting: "جارٍ قبول الدعوة…", success: "تم قبول الدعوة وتفعيل عضويتك بنجاح.", back: "العودة إلى مساحة العمل", checking: "جارٍ التحقق من جلستك…", signInTitle: "الخطوة الأولى: سجّل الدخول", signInBody: "ادخل بالبريد الذي وصلته عليه الدعوة. يصلك رمز دخول (OTP) إلى بريدك، أو ادخل بكلمة مرورك إن كانت لديك. بعدها تعود إلى هذه الصفحة تلقائيًا.", signIn: "تسجيل الدخول", signedAs: "أنت مسجّل بالبريد", wrongAccount: "إن كان هذا ليس البريد الذي وصلته عليه الدعوة، فسجّل الخروج ثم ادخل بالبريد الصحيح.", start: "ابدأ العمل" },
    en: { title: "Accept organization invitation", sub: "Sign in with the email address that received the invitation, then accept it in one click to add your membership and role.", token: "Acceptance token", submit: "Accept invitation", submitting: "Accepting invitation…", success: "The invitation was accepted and your membership is active.", back: "Back to workspace", checking: "Checking your session…", signInTitle: "Step 1: sign in", signInBody: "Use the email address the invitation was sent to. A sign-in code (OTP) is sent to your inbox, or use your password if you have one. You then come back to this page automatically.", signIn: "Sign in", signedAs: "You are signed in as", wrongAccount: "If this is not the address the invitation was sent to, sign out and sign in with the right one.", start: "Start working" },
    ur: { title: "کمپنی کا دعوت نامہ قبول کریں", sub: "جس ای میل پر دعوت نامہ موصول ہوا ہے اسی سے سائن ان کریں، پھر ایک کلک میں قبول کریں تاکہ آپ کی رکنیت اور کردار شامل ہو جائیں۔", token: "قبولیت کا ٹوکن", submit: "دعوت نامہ قبول کریں", submitting: "دعوت نامہ قبول کیا جا رہا ہے…", success: "دعوت نامہ قبول ہو گیا اور آپ کی رکنیت فعال ہو گئی ہے۔", back: "ورک اسپیس پر واپس جائیں", checking: "آپ کا سیشن چیک کیا جا رہا ہے…", signInTitle: "پہلا مرحلہ: سائن ان کریں", signInBody: "اسی ای میل سے داخل ہوں جس پر دعوت نامہ آیا ہے۔ آپ کے ان باکس میں سائن ان کوڈ (OTP) آئے گا، یا پاس ورڈ ہو تو اس سے داخل ہوں۔ پھر آپ خود بخود اسی صفحے پر لوٹ آئیں گے۔", signIn: "سائن ان", signedAs: "آپ اس ای میل سے سائن ان ہیں", wrongAccount: "اگر یہ وہ ای میل نہیں جس پر دعوت نامہ آیا تھا تو سائن آؤٹ کر کے درست ای میل سے داخل ہوں۔", start: "کام شروع کریں" },
  });
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({});
  // a refusal that is about the invitation (wrong, used, expired, another e-mail) sits under the code field, which keeps what was typed and gets the focus;
  // a network or server failure keeps the retry state below
  const refusedHere = Boolean(acceptance.error && projectErrorCode(acceptance.error));
  React.useEffect(() => {
    if (!acceptance.error || !projectErrorCode(acceptance.error)) return;
    setFieldErrors({ "invite-token": getLocalizedProjectError(acceptance.error, language) });
    document.getElementById("invite-token")?.focus();
  }, [acceptance.error, language]);
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = formFieldErrors(event.currentTarget, language);
    setFieldErrors(errors);
    if (Object.keys(errors).length === 0) acceptance.mutate({ inviteToken: inviteToken.trim() });
  };
  // the link brings the code: it is typed by hand only when the page was opened without it, or after the server refused it
  const showTokenField = !linkToken || refusedHere;
  const signInHref = loginPath(`/invite/accept${inviteToken.trim() ? `?token=${encodeURIComponent(inviteToken.trim())}` : ""}`);
  const header = <CardHeader><ShieldCheck className="h-7 w-7 text-primary" /><h1 data-slot="card-title" className="mt-2 text-2xl font-semibold leading-none">{t.title}</h1><p className="text-sm leading-6 text-muted-foreground">{t.sub}</p></CardHeader>;
  const body = me.isLoading
    ? <CardContent><p role="status" className="text-sm text-muted-foreground">{t.checking}</p></CardContent>
    : me.error
      ? <CardContent><ErrorState isArabic={isArabic} error={me.error} retrying={me.isFetching} onRetry={() => me.refetch()} /></CardContent>
    : !signedIn
      ? <CardContent className="space-y-4" data-invitation-step="sign-in"><h2 className="text-base font-semibold">{t.signInTitle}</h2><p className="text-sm leading-6 text-muted-foreground">{t.signInBody}</p>{!linkToken ? <div className="space-y-2"><Label htmlFor="invite-token">{t.token}</Label><Input id="invite-token" value={inviteToken} onChange={event => setInviteToken(event.target.value)} /></div> : null}<Button asChild><a href={signInHref}>{t.signIn}</a></Button></CardContent>
      : <CardContent><form noValidate className="space-y-4" data-invitation-step="accept" onSubmit={submit}><p className="text-sm text-muted-foreground">{t.signedAs} <bdi className="font-semibold text-foreground">{me.data?.email ?? me.data?.name ?? ""}</bdi></p>{showTokenField ? <div className="space-y-2"><Label htmlFor="invite-token">{t.token}</Label><Input id="invite-token" required minLength={32} value={inviteToken} onChange={event => setInviteToken(event.target.value)} /><FieldError id="invite-token-error" message={fieldErrors["invite-token"]} /></div> : null}{acceptance.isSuccess ? null : <Button type="submit" disabled={acceptance.isPending}>{acceptance.isPending ? t.submitting : t.submit}</Button>}{acceptance.error && !refusedHere ? <ErrorState isArabic={isArabic} error={acceptance.error} retrying={acceptance.isPending} onRetry={acceptance.variables && isRetryable(acceptance.error) ? () => acceptance.mutate(acceptance.variables!) : undefined} /> : null}{acceptance.isSuccess ? <><p role="status" className="flex items-center gap-2 text-sm font-medium text-success-soft-foreground"><CheckCircle2 className="h-4 w-4" />{t.success}</p><Button asChild><Link href="/workspace">{t.start}</Link></Button></> : <p className="text-xs leading-5 text-muted-foreground">{t.wrongAccount}</p>}</form></CardContent>;
  return <main className="min-h-screen bg-muted p-5 sm:p-8"><div className="mx-auto max-w-xl"><Link href={platformHome(signedIn)} className="text-sm font-semibold text-primary" data-back-home>{t.back}</Link><Card className="mt-5">{header}{body}</Card></div></main>;
}
