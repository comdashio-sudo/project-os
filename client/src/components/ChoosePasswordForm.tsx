import React from "react";
import { Button, Field, TextInput } from "@/components/ds";
import { authErrorText, authPost, PASSWORD_MAX, PASSWORD_MIN } from "@/lib/authRequest";
import { pickLanguage, type Language } from "@/lib/language";

// Q-79: the first sign-in of an account a manager created with a temporary password. Nothing else of the site opens before this: the server opens no session
// for a temporary password. The temporary password proves who is asking, the new one replaces it, and only then the session starts.
const text = {
  ar: { title: "اختر كلمة مرورك الجديدة", help: "دخلت بكلمة مرور مؤقتة أعطاك إياها مدير الحساب. اختر كلمة مرور خاصة بك لتكمل.", fresh: "كلمة المرور الجديدة", again: "أعد كتابتها", save: "حفظ والمتابعة", saving: "جارٍ الحفظ…", short: `كلمة المرور من ${PASSWORD_MIN} أحرف على الأقل.`, mismatch: "كلمتا المرور غير متطابقتين.", same: "اختر كلمة مرور مختلفة عن المؤقتة." },
  en: { title: "Choose your new password", help: "You signed in with a temporary password your account manager gave you. Choose a password of your own to continue.", fresh: "New password", again: "Type it again", save: "Save and continue", saving: "Saving…", short: `The password must be at least ${PASSWORD_MIN} characters.`, mismatch: "The two passwords are not the same.", same: "Choose a password different from the temporary one." },
  ur: { title: "اپنا نیا پاس ورڈ چنیں", help: "آپ اس عارضی پاس ورڈ سے داخل ہوئے جو اکاؤنٹ مینیجر نے دیا۔ جاری رکھنے کے لیے اپنا پاس ورڈ چنیں۔", fresh: "نیا پاس ورڈ", again: "دوبارہ لکھیں", save: "محفوظ کریں اور جاری رکھیں", saving: "محفوظ ہو رہا ہے…", short: `پاس ورڈ کم از کم ${PASSWORD_MIN} حروف کا ہو۔`, mismatch: "دونوں پاس ورڈ ایک جیسے نہیں۔", same: "عارضی پاس ورڈ سے مختلف پاس ورڈ چنیں۔" },
};

export function ChoosePasswordForm({ email, temporaryPassword, next, language }: { email: string; temporaryPassword: string; next: string; language: Language }) {
  const t = pickLanguage(language, text);
  const [fresh, setFresh] = React.useState(""); const [again, setAgain] = React.useState("");
  const [freshProblem, setFreshProblem] = React.useState<string | null>(null); const [againProblem, setAgainProblem] = React.useState<string | null>(null);
  const [serverProblem, setServerProblem] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    // checked when the button is pressed (never by disabling it): the message says what is wrong, beside the field
    const first = fresh.length < PASSWORD_MIN || fresh.length > PASSWORD_MAX || !fresh.trim() ? t.short : fresh === temporaryPassword ? t.same : null;
    const second = !first && again !== fresh ? t.mismatch : null;
    setFreshProblem(first); setAgainProblem(second); setServerProblem(null);
    if (first || second) return;
    setBusy(true);
    const result = await authPost("/api/auth/password/change-temporary", { email, password: temporaryPassword, newPassword: fresh });
    if (result.ok) { window.location.assign(next); return; }
    setBusy(false);
    setServerProblem(authErrorText(result.code ?? "default", language));
  };
  return (
    <form onSubmit={submit} method="post" className="mt-5 grid gap-4" noValidate data-method="choose-password">
      <h2 className="text-lg font-semibold">{t.title}</h2>
      <p className="text-sm text-muted-foreground">{t.help}</p>
      <Field label={t.fresh} required error={freshProblem ?? undefined}>
        {props => <TextInput {...props} type="password" autoComplete="new-password" maxLength={PASSWORD_MAX} dir="ltr" value={fresh} onChange={event => setFresh(event.target.value)} className="min-h-[52px] text-base" />}
      </Field>
      <Field label={t.again} required error={againProblem ?? undefined}>
        {props => <TextInput {...props} type="password" autoComplete="new-password" maxLength={PASSWORD_MAX} dir="ltr" value={again} onChange={event => setAgain(event.target.value)} className="min-h-[52px] text-base" />}
      </Field>
      {serverProblem ? <p role="alert" className="text-sm font-medium text-destructive">{serverProblem}</p> : null}
      <Button type="submit" size="lg" className="w-full" loading={busy}>{busy ? t.saving : t.save}</Button>
    </form>
  );
}
