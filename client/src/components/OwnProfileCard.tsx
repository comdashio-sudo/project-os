import React, { useState } from "react";
import { PenLine, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { FileButton } from "@/components/ds/FileButton";
import { LanguageToggle } from "@/components/LanguageToggle";
import { SignaturePad } from "@/components/SignaturePad";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { photoDataUrl, signatureDataUrl } from "@/lib/profileImage";
import { trpc } from "@/lib/trpc";
import { getProjectError } from "@shared/projectErrors";

// Owner's order 15-12: the settings of one person's own account — photo, signature and language here, the password beside it (OwnPasswordCard) — kept on the
// account (server/userProfile.ts), so they follow the person to any device. The photo is cropped square and shrunk in the browser; the signature is drawn or uploaded.
const text = {
  ar: {
    title: "إعدادات حسابك", hint: "صورتك وتوقيعك ولغتك، محفوظة في حسابك وتتبعك إلى أي جهاز.",
    photo: "الصورة الشخصية", photoHint: "تظهر في ملفك. تُقصّ مربعة وتُصغَّر تلقائيًا.", choosePhoto: "اختر صورة", removePhoto: "احذف الصورة",
    signature: "التوقيع", signatureHint: "ارسم توقيعك بإصبعك أو بالفأرة، أو ارفع صورة له. يُحفظ في حسابك ولا يُستعمل في أي مستند من تلقاء نفسه.", drawSignature: "ارسم توقيعًا", uploadSignature: "ارفع صورة التوقيع", removeSignature: "احذف التوقيع",
    clear: "امسح", saveSignature: "احفظ التوقيع", emptySignature: "ارسم توقيعك أولًا.", padLabel: "مساحة رسم التوقيع", cancel: "إلغاء",
    saved: "تم الحفظ.", readError: "تعذّر قراءة الصورة. اختر ملف صورة PNG أو JPEG أو WebP.", tooLarge: "الصورة كبيرة حتى بعد التصغير. اختر صورة أبسط.", failed: "تعذّر حفظ التغيير. حاول مرة أخرى.", loadFailed: "تعذّر تحميل صورتك وتوقيعك المحفوظين الآن. أعد تحميل الصفحة.",
    language: "اللغة", photoAlt: "صورتك الشخصية", signatureAlt: "توقيعك المحفوظ", none: "لا توجد صورة محفوظة.", noSignature: "لا يوجد توقيع محفوظ.",
  },
  en: {
    title: "Your account settings", hint: "Your photo, signature and language, kept on your account and following you to any device.",
    photo: "Profile photo", photoHint: "Shown on your profile. It is cropped square and shrunk automatically.", choosePhoto: "Choose a photo", removePhoto: "Remove photo",
    signature: "Signature", signatureHint: "Draw your signature with a finger or the mouse, or upload a picture of it. It is kept on your account and is not put on any document by itself.", drawSignature: "Draw a signature", uploadSignature: "Upload a signature picture", removeSignature: "Remove signature",
    clear: "Clear", saveSignature: "Save signature", emptySignature: "Draw your signature first.", padLabel: "Signature drawing area", cancel: "Cancel",
    saved: "Saved.", readError: "The picture could not be read. Choose a PNG, JPEG or WebP image file.", tooLarge: "The picture is still too large after shrinking. Choose a simpler one.", failed: "The change could not be saved. Try again.", loadFailed: "Your saved photo and signature cannot be loaded right now. Reload the page.",
    language: "Language", photoAlt: "Your profile photo", signatureAlt: "Your saved signature", none: "No photo saved.", noSignature: "No signature saved.",
  },
  ur: {
    title: "آپ کے اکاؤنٹ کی ترتیبات", hint: "آپ کی تصویر، دستخط اور زبان آپ کے اکاؤنٹ میں محفوظ ہیں اور ہر آلے پر آپ کے ساتھ جاتی ہیں۔",
    photo: "پروفائل تصویر", photoHint: "آپ کے پروفائل پر دکھائی جاتی ہے۔ خود بخود چوکور کاٹی اور چھوٹی کی جاتی ہے۔", choosePhoto: "تصویر چنیں", removePhoto: "تصویر ہٹائیں",
    signature: "دستخط", signatureHint: "اپنی انگلی یا ماؤس سے دستخط بنائیں، یا اس کی تصویر اپ لوڈ کریں۔ یہ آپ کے اکاؤنٹ میں رہتے ہیں اور خود بخود کسی دستاویز پر نہیں لگتے۔", drawSignature: "دستخط بنائیں", uploadSignature: "دستخط کی تصویر اپ لوڈ کریں", removeSignature: "دستخط ہٹائیں",
    clear: "صاف کریں", saveSignature: "دستخط محفوظ کریں", emptySignature: "پہلے اپنے دستخط بنائیں۔", padLabel: "دستخط بنانے کی جگہ", cancel: "منسوخ",
    saved: "محفوظ ہو گیا۔", readError: "تصویر پڑھی نہیں جا سکی۔ PNG، JPEG یا WebP تصویری فائل چنیں۔", tooLarge: "چھوٹی کرنے کے بعد بھی تصویر بڑی ہے۔ سادہ تصویر چنیں۔", failed: "تبدیلی محفوظ نہیں ہو سکی۔ دوبارہ کوشش کریں۔", loadFailed: "آپ کی محفوظ تصویر اور دستخط ابھی لوڈ نہیں ہو سکتے۔ صفحہ دوبارہ لوڈ کریں۔",
    language: "زبان", photoAlt: "آپ کی پروفائل تصویر", signatureAlt: "آپ کے محفوظ دستخط", none: "کوئی تصویر محفوظ نہیں۔", noSignature: "کوئی دستخط محفوظ نہیں۔",
  },
};

export function OwnProfileCard() {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const utils = trpc.useUtils();
  const details = trpc.userProfile.get.useQuery(undefined, { retry: 1, staleTime: 30_000 });
  const save = trpc.userProfile.save.useMutation({
    onSuccess: data => { utils.userProfile.get.setData(undefined, data); setMessage({ kind: "ok", text: t.saved }); },
    onError: error => {
      const known = error.message.startsWith("PROJECT_OS_") ? getProjectError(error.message) : null;
      setMessage({ kind: "error", text: known ? known.messages[language] ?? known.messages.en : t.failed });
    },
  });
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [drawing, setDrawing] = useState(false);

  const pick = async (file: File | null, kind: "photo" | "signature") => {
    if (!file) return;
    setMessage(null);
    const data = kind === "photo" ? await photoDataUrl(file) : await signatureDataUrl(file);
    if (!data) { setMessage({ kind: "error", text: file.type.startsWith("image/") && file.type !== "image/svg+xml" ? t.tooLarge : t.readError }); return; }
    save.mutate(kind === "photo" ? { avatar: data } : { signature: data });
  };

  const current = details.data;
  return (
    <Card data-own-profile>
      <CardHeader><CardTitle>{t.title}</CardTitle><CardDescription>{t.hint}</CardDescription></CardHeader>
      <CardContent className="space-y-6">
        {details.isError ? <p role="alert" className="text-sm text-destructive">{t.loadFailed}</p> : null}
        {message ? <p role={message.kind === "error" ? "alert" : "status"} className={message.kind === "error" ? "text-sm text-destructive" : "text-sm font-medium"}>{message.text}</p> : null}

        <section className="space-y-2" aria-label={t.photo}>
          <h3 className="text-sm font-semibold">{t.photo}</h3>
          <p className="text-xs text-muted-foreground">{t.photoHint}</p>
          <div className="flex flex-wrap items-center gap-3">
            {current?.avatar ? <img src={current.avatar} alt={t.photoAlt} className="h-20 w-20 rounded-full border border-border object-cover" data-own-avatar /> : <span className="text-sm text-muted-foreground">{t.none}</span>}
            <FileButton label={t.choosePhoto} accept="image/png,image/jpeg,image/webp" showName={false} disabled={save.isPending} onFile={file => void pick(file, "photo")} />
            {current?.avatar ? <Button type="button" variant="ghost" className="min-h-11" disabled={save.isPending} onClick={() => { setMessage(null); save.mutate({ avatar: null }); }}><Trash2 className="me-1.5 h-4 w-4" />{t.removePhoto}</Button> : null}
          </div>
        </section>

        <section className="space-y-2" aria-label={t.signature}>
          <h3 className="text-sm font-semibold">{t.signature}</h3>
          <p className="text-xs text-muted-foreground">{t.signatureHint}</p>
          {current?.signature ? <img src={current.signature} alt={t.signatureAlt} className="h-24 max-w-full rounded-lg border border-border bg-white object-contain p-2" data-own-signature /> : <p className="text-sm text-muted-foreground">{t.noSignature}</p>}
          {drawing ? (
            <>
              <SignaturePad label={t.padLabel} clearLabel={t.clear} saveLabel={t.saveSignature} emptyLabel={t.emptySignature} busy={save.isPending} onSave={data => { setMessage(null); save.mutate({ signature: data }, { onSuccess: () => setDrawing(false) }); }} />
              <Button type="button" variant="ghost" className="min-h-11" onClick={() => setDrawing(false)}>{t.cancel}</Button>
            </>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" className="min-h-11" disabled={save.isPending} onClick={() => { setMessage(null); setDrawing(true); }}><PenLine className="me-1.5 h-4 w-4" />{t.drawSignature}</Button>
              <FileButton label={t.uploadSignature} accept="image/png,image/jpeg,image/webp" showName={false} disabled={save.isPending} onFile={file => void pick(file, "signature")} />
              {current?.signature ? <Button type="button" variant="ghost" className="min-h-11" disabled={save.isPending} onClick={() => { setMessage(null); save.mutate({ signature: null }); }}><Trash2 className="me-1.5 h-4 w-4" />{t.removeSignature}</Button> : null}
            </div>
          )}
        </section>

        <section className="space-y-2" aria-label={t.language}>
          <h3 className="text-sm font-semibold">{t.language}</h3>
          <LanguageToggle showNote />
        </section>
      </CardContent>
    </Card>
  );
}
