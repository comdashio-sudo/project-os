// Q-84 (the owner, 03-12: «an error message appears, then goes, and the platform reloads»): when a new release is out and this tab asks for a code
// file the release removed, the platform says so and WAITS. It stays on screen until the person closes it, carries a short code (R-XXXXX, Q-68)
// the server logs too, and reloads only when the person presses «حدّث الآن» — so nothing they typed is lost by an automatic reload.
import React from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage, type Language } from "@/lib/language";
import { RELEASE_EVENT } from "@/lib/chunkReload";
import { failureCode } from "@/components/RouteBoundary";

export const releaseCopy = {
  ar: { title: "صدرت نسخة جديدة من المنصة", body: "تعذّر فتح هذا الجزء لأنه من النسخة السابقة. ما كتبته باقٍ ما لم تحدّث الصفحة؛ احفظه أولًا ثم اضغط «حدّث الآن».", update: "حدّث الآن", close: "إغلاق", code: "رمز للدعم:" },
  en: { title: "A new version of the platform is out", body: "This part could not open because it belongs to the previous version. What you typed stays until you reload; save it first, then press «Update now».", update: "Update now", close: "Close", code: "Code for support:" },
  ur: { title: "پلیٹ فارم کا نیا ورژن جاری ہوا ہے", body: "یہ حصہ پچھلے ورژن کا ہونے کی وجہ سے کھل نہیں سکا۔ آپ نے جو لکھا وہ صفحہ دوبارہ لوڈ کرنے تک محفوظ ہے؛ پہلے اسے محفوظ کریں پھر «ابھی اپ ڈیٹ کریں» دبائیں۔", update: "ابھی اپ ڈیٹ کریں", close: "بند کریں", code: "سپورٹ کے لیے کوڈ:" },
};

/** The message itself, shared by the app-level notice and a page's own boundary. */
export function ReleaseMessage({ language, rtl, code, onClose }: { language: Language; rtl: boolean; code: string; onClose: () => void }) {
  const t = pickLanguage(language, releaseCopy);
  return (
    <div role="alert" data-release-notice="" dir={rtl ? "rtl" : "ltr"} className="rounded-2xl border border-border bg-card p-4 text-sm shadow-lg">
      <p className="font-semibold">{t.title}</p>
      <p className="mt-1 text-muted-foreground">{t.body}</p>
      <p className="mt-2 text-xs">{t.code} <bdi dir="ltr" data-failure-code="" className="font-mono font-semibold">{code}</bdi></p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" data-release-update="" className="min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => window.location.reload()}>{t.update}</button>
        <button type="button" data-release-close="" className="min-h-11 rounded-lg border border-border px-4 text-sm font-semibold" onClick={onClose}>{t.close}</button>
      </div>
    </div>
  );
}

// One message, not two: a page whose own boundary already says it (RouteBoundary) marks the moment, and the app-level notice then stays quiet.
let pageShownAt = 0;
export function notePageShowedReleaseMessage(now = Date.now()) { pageShownAt = now; }
const PAGE_WAIT_MS = 600;

/** App-level: shown when the bundler reports a failed preload (installReleaseNotice) and no page boundary said it. Never reloads by itself. */
export function ReleaseNotice() {
  const { language, isRtl } = useLanguage();
  const [code, setCode] = React.useState<string | null>(null);
  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const show = () => {
      clearTimeout(timer);
      // the preload error comes just before the import fails; give the page's boundary a moment to show its own message
      timer = setTimeout(() => { if (Date.now() - pageShownAt > PAGE_WAIT_MS * 4) setCode(current => current ?? failureCode()); }, PAGE_WAIT_MS);
    };
    window.addEventListener(RELEASE_EVENT, show);
    return () => { clearTimeout(timer); window.removeEventListener(RELEASE_EVENT, show); };
  }, []);
  if (!code) return null;
  return <div className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-lg"><ReleaseMessage language={language} rtl={isRtl} code={code} onClose={() => setCode(null)} /></div>;
}
