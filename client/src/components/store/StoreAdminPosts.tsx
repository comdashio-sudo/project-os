import { CheckedForm } from "@/components/CheckedForm";
import { Button, Checkbox, Field, FileButton, Select, TextArea, TextInput } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { APP_NAMES, PICTURE_APPS, type PictureApp } from "@shared/publishApps";
import React, { useState } from "react";

// The store's owner puts a finished post in front of one customer of مغناطيس (server/storePublishing.ts). Sending it here publishes nothing: it waits in the customer's own page
// (/my-posts) for their approval. A picture goes to the picture apps; YouTube takes one real video file, put straight into our storage by the browser, with a picture as its cover.
const fileText = (file: File) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onerror = () => reject(reader.error); reader.onload = () => resolve(String(reader.result).split(",")[1] ?? ""); reader.readAsDataURL(file); });
const START = { kind: "picture" as "picture" | "video", email: "", caption: "", title: "", at: "", apps: [] as PictureApp[], ai: true };

export function StoreAdminPosts() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "منشور لعميل مغناطيس", line: "يظهر في صفحة العميل «منشوراتي»، ولا يُنشر قبل موافقته.", kind: "النوع", kindPicture: "صورة", kindVideo: "فيديو ليوتيوب", email: "بريد حساب العميل", apps: "التطبيقات", caption: "النص", videoTitle: "عنوان الفيديو", image: "الصورة", cover: "صورة الغلاف", tall: "صورة طولية لتيك توك (اختيارية)", video: "ملف الفيديو MP4", at: "موعد النشر بتوقيت الرياض", ai: "مصنوع بالذكاء الاصطناعي", send: "ضعه أمام العميل", done: "وصل إلى صفحة العميل، وينتظر موافقته.", failed: "لم يصل الملف. حاول مرة ثانية." },
    en: { title: "A post for a Magnet customer", line: "It shows in the customer's «My posts» page and isn't published before they approve it.", kind: "Kind", kindPicture: "Picture", kindVideo: "Video for YouTube", email: "Customer's account e-mail", apps: "Apps", caption: "Text", videoTitle: "Video title", image: "Picture", cover: "Cover picture", tall: "Tall picture for TikTok (optional)", video: "MP4 video file", at: "Publishing time, Riyadh", ai: "Made with AI", send: "Put it in front of the customer", done: "It is in the customer's page, waiting for their approval.", failed: "The file didn't arrive. Try again." },
    ur: { title: "مقناطیس کے گاہک کے لیے پوسٹ", line: "یہ گاہک کے صفحے «میری پوسٹس» میں دکھتی ہے، اور ان کی منظوری سے پہلے شائع نہیں ہوتی۔", kind: "قسم", kindPicture: "تصویر", kindVideo: "یوٹیوب کے لیے ویڈیو", email: "گاہک کے اکاؤنٹ کی ای میل", apps: "ایپس", caption: "متن", videoTitle: "ویڈیو کا عنوان", image: "تصویر", cover: "کور تصویر", tall: "ٹک ٹاک کے لیے لمبی تصویر (اختیاری)", video: "MP4 ویڈیو فائل", at: "شائع ہونے کا وقت، ریاض", ai: "AI سے بنی", send: "گاہک کے سامنے رکھیں", done: "گاہک کے صفحے پر پہنچ گئی، ان کی منظوری کا انتظار ہے۔", failed: "فائل نہیں پہنچی۔ دوبارہ کوشش کریں۔" },
  });
  const [form, setForm] = useState(START), [files, setFiles] = useState<{ image?: File; tall?: File; video?: File }>({}), [turn, setTurn] = useState(0);
  const [note, setNote] = useState<"" | "done" | "failed">(""), [busy, setBusy] = useState(false);
  const prepare = trpc.storePublishing.prepare.useMutation(), prepareVideo = trpc.storePublishing.prepareVideo.useMutation(), place = trpc.storePublishing.videoUpload.useMutation();
  const problem = prepare.error ?? prepareVideo.error ?? place.error, video = form.kind === "video";
  const ready = Boolean(form.email.trim() && form.caption.trim() && form.at && files.image && (video ? files.video && form.title.trim() : form.apps.length));
  const send = async () => {
    const shared = { email: form.email.trim(), caption: form.caption, image: await fileText(files.image!), publishAt: new Date(`${form.at}:00+03:00`).toISOString() };
    if (!video) return prepare.mutateAsync({ ...shared, imageTall: files.tall ? await fileText(files.tall) : null, platforms: form.apps });
    const spot = await place.mutateAsync();
    const put = await fetch(spot.url, { method: "PUT", headers: spot.headers, body: files.video! });
    if (!put.ok) throw new Error("upload");
    return prepareVideo.mutateAsync({ ...shared, key: spot.key, title: form.title, ai: form.ai });
  };
  const submit = (event: React.FormEvent) => {
    event.preventDefault(); if (!ready || busy) return;
    setBusy(true); setNote("");
    send().then(() => { setNote("done"); setForm(now => ({ ...START, kind: now.kind, email: now.email, apps: now.apps })); setFiles({}); setTurn(now => now + 1); }).catch(() => setNote("failed")).finally(() => setBusy(false));
  };
  const pick = (name: "image" | "tall" | "video", label: string, accept: string) => <FileButton key={`${name}-${form.kind}-${turn}`} label={label} accept={accept} onFile={file => setFiles(now => ({ ...now, [name]: file ?? undefined }))} />;
  return (
    <section className="flex flex-col gap-3" data-section="customer-posts">
      <div><h2 className="text-base font-semibold">{t.title}</h2><p className="text-sm text-muted-foreground">{t.line}</p></div>
      <CheckedForm className="flex flex-col gap-3" serverError={problem} aria-label={t.title} onSubmit={submit}>
        <Field label={t.kind}>{props => <Select {...props} value={form.kind} onValueChange={kind => { setForm(now => ({ ...now, kind: kind === "video" ? "video" : "picture" })); setFiles({}); }} options={[{ value: "picture", label: t.kindPicture }, { value: "video", label: t.kindVideo }]} />}</Field>
        <Field label={t.email} required>{props => <TextInput {...props} type="email" dir="ltr" value={form.email} onChange={event => setForm(now => ({ ...now, email: event.target.value }))} />}</Field>
        {video ? null : <fieldset className="flex flex-col gap-1"><legend className="text-sm font-medium">{t.apps}</legend>{PICTURE_APPS.map(app => <Checkbox key={app} checked={form.apps.includes(app)} onCheckedChange={on => setForm(now => ({ ...now, apps: on ? [...now.apps, app] : now.apps.filter(item => item !== app) }))}>{APP_NAMES[app][language]}</Checkbox>)}</fieldset>}
        {video ? pick("video", t.video, "video/mp4") : null}
        {video ? <Field label={t.videoTitle} required>{props => <TextInput {...props} maxLength={100} value={form.title} onChange={event => setForm(now => ({ ...now, title: event.target.value }))} />}</Field> : null}
        {pick("image", video ? t.cover : t.image, "image/jpeg,image/png")}
        {video ? null : pick("tall", t.tall, "image/jpeg,image/png")}
        <Field label={t.caption} required>{props => <TextArea {...props} rows={5} maxLength={2200} value={form.caption} onChange={event => setForm(now => ({ ...now, caption: event.target.value }))} />}</Field>
        <Field label={t.at} required>{props => <TextInput {...props} type="datetime-local" dir="ltr" value={form.at} onChange={event => setForm(now => ({ ...now, at: event.target.value }))} />}</Field>
        {video ? <Checkbox checked={form.ai} onCheckedChange={on => setForm(now => ({ ...now, ai: Boolean(on) }))}>{t.ai}</Checkbox> : null}
        {note === "done" ? <p role="status" className="text-sm">{t.done}</p> : note === "failed" ? <p role="alert" className="text-sm text-destructive">{problem ? getLocalizedProjectError(problem, language) : t.failed}</p> : null}
        <Button type="submit" className="min-h-11" loading={busy} disabled={busy || !ready}>{t.send}</Button>
      </CheckedForm>
    </section>
  );
}
