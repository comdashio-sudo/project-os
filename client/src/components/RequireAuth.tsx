import { useAuth } from "@/_core/hooks/useAuth";
import { DashboardLayoutSkeleton } from "@/components/DashboardLayoutSkeleton";
import { StoreSkeleton } from "@/components/ShellSkeleton";
import { loginPath, startLogin } from "@/const";
import { useLanguage } from "@/contexts/LanguageContext";
import { isChunkLoadError } from "@/lib/chunkReload";
import { pickLanguage } from "@/lib/language";
import { ReleaseMessage } from "@/components/ReleaseNotice";
import { failureCode } from "@/components/RouteBoundary";
import { trpc } from "@/lib/trpc";
import React, { Suspense, lazy, useEffect, useRef, useState } from "react";

// Q-73 (4): the two-step gate is its own chunk, fetched once a session exists (the sign-in screen never needs it).
// Q-84: if that chunk is from a release that is gone, say so and wait (never skip the gate, never reload by itself).
function GateFromOldRelease() {
  const { language, isRtl } = useLanguage();
  const [code] = useState(() => failureCode());
  return <main className="mx-auto mt-16 max-w-md px-4"><ReleaseMessage language={language} rtl={isRtl} code={code} onClose={() => undefined} /></main>;
}
const MfaGate = lazy(() => import("@/components/MfaGate").then(
  m => ({ default: m.MfaGate as React.ComponentType<{ children: React.ReactNode }> }),
  error => { if (isChunkLoadError(error)) return { default: (() => <GateFromOldRelease />) as React.ComponentType<{ children: React.ReactNode }> }; throw error; },
));

const expiredCopy = {
  ar: { title: "انتهت جلستك", body: "ما كتبته باقٍ في هذه الصفحة. سجّل الدخول في نافذة جديدة ثم عد إليها لتكمل.", signIn: "سجّل الدخول في نافذة جديدة" },
  en: { title: "Your session has ended", body: "What you typed is still on this page. Sign in in a new window, then come back here to carry on.", signIn: "Sign in in a new window" },
  ur: { title: "آپ کا سیشن ختم ہو گیا", body: "آپ نے جو لکھا وہ اسی صفحے پر موجود ہے۔ نئی ونڈو میں لاگ ان کریں پھر یہاں واپس آ کر جاری رکھیں۔", signIn: "نئی ونڈو میں لاگ ان کریں" },
};

/** Q-84: a session that ends while the person works no longer blanks the page and sends them away (that lost what they typed): the page stays and this
 *  notice offers sign-in in a new window; coming back to this window reads the session again and the notice goes. */
function SessionEndedNotice() {
  const { language, isRtl } = useLanguage();
  const utils = trpc.useUtils();
  const t = pickLanguage(language, expiredCopy);
  useEffect(() => {
    const again = () => { void utils.auth.me.invalidate(); };
    window.addEventListener("focus", again);
    return () => window.removeEventListener("focus", again);
  }, [utils]);
  return (
    <div role="alert" data-session-ended="" dir={isRtl ? "rtl" : "ltr"} className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-lg rounded-2xl border border-border bg-card p-4 text-sm shadow-lg">
      <p className="font-semibold">{t.title}</p>
      <p className="mt-1 text-muted-foreground">{t.body}</p>
      <button type="button" data-session-sign-in="" className="mt-3 min-h-11 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground" onClick={() => window.open(loginPath(`${window.location.pathname}${window.location.search}`), "_blank", "noopener")}>{t.signIn}</button>
    </div>
  );
}

/** The store's own signed-in pages: a tool's try-out (/try/…, /zero-data-entry/try, /zero-data-entry/xml, /collections/try), the free-code page (/redeem) and the card payment page (/pay/…). */
export const isStoreRoute = (path: string) => /^\/(?:try\/|redeem\/?$|pay\/|zero-data-entry\/(?:try|xml)|collections\/try)/.test(path);

export default function RequireAuth({ children }: { children: React.ReactNode }) {
  const { loading, user } = useAuth();
  // once this tab has shown the platform to a signed-in person, losing the session must not take the page away
  const signedInOnce = useRef(false);
  if (user) signedInOnce.current = true;
  const endedMidWork = !loading && !user && signedInOnce.current;

  useEffect(() => {
    if (!loading && !user && !signedInOnce.current) startLogin(); // nothing on screen yet: going to the sign-in page loses nothing
  }, [loading, user]);

  // a store try-out or payment page waits in the store's navy frame, not the dashboard's white one (coordinator's buyer check, 2026-12-23)
  const Waiting = isStoreRoute(typeof window === "undefined" ? "" : window.location.pathname) ? StoreSkeleton : DashboardLayoutSkeleton;
  if (!endedMidWork && (loading || !user)) return <Waiting />;
  // the same tree whether or not the session just ended, so the page under it is not remounted and keeps what was typed
  return <><Suspense fallback={<Waiting />}><MfaGate>{children}</MfaGate></Suspense>{endedMidWork ? <SessionEndedNotice /> : null}</>;
}
