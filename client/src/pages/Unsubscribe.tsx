import { DirectionProvider } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import React, { useEffect } from "react";
import { Link, useParams } from "wouter";
import "./Products.store.css";

// D126-STORE: the one-click unsubscribe every invitation carries. Opening the link withdraws the consent at once, without signing in; the answer is the same
// for any link, so it tells nobody whether an address is on the list.
export default function Unsubscribe() {
  const { token } = useParams<{ token: string }>();
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { working: "نوقف رسائل العروض…", done: "أوقفنا رسائل العروض. لن تصلك دعوات أخرى منا.", store: "المتجر" },
    en: { working: "Stopping offer messages…", done: "Offer messages are stopped. You will get no more invitations from us.", store: "Store" },
    ur: { working: "پیشکش کے پیغامات روکے جا رہے ہیں…", done: "پیشکش کے پیغامات روک دیے گئے۔ آپ کو مزید دعوتیں نہیں ملیں گی۔", store: "اسٹور" },
  });
  const unsubscribe = trpc.storeCommerce.unsubscribe.useMutation();
  useEffect(() => { if (token) unsubscribe.mutate({ token: token.slice(0, 64) }); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <DirectionProvider direction="a">
      <main className="store-c flex min-h-screen items-center justify-center bg-background px-4 text-foreground">
        <div className="flex max-w-md flex-col items-center gap-4 text-center">
          <img src="/brand/icon-primary.svg" alt="Dashio" width={48} height={48} className="rounded-[12px] ring-1 ring-border" />
          <p role="status" className="text-lg font-semibold">{unsubscribe.isSuccess ? t.done : t.working}</p>
          <Link href="/products" className="text-primary underline">{t.store}</Link>
        </div>
      </main>
    </DirectionProvider>
  );
}
