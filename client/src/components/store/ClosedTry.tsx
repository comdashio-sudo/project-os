import { useAuth } from "@/_core/hooks/useAuth";
import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { EXPERIMENTAL_WORDS, TOOL_SKU, toolFromSlug } from "@shared/storeCatalog";
import React, { useEffect } from "react";

// Owner, 2026-12-23 («لا يوجد قبول لاي خطأ»): a tool in OWN_FILE_CLOSED (shared/storeCatalog.ts) takes no buyer's own file or figures yet. Its trial page
// sends the visitor, before any sign-in, to the tool's own page at its form: the ready example is there, said to be one, with the line and the form.
// Owner, 2026-12-24 («اجعله يعمل عندما اسحب الكود انا»): the one exception is his own account with a code of his (server/storeAccessCodes.ts ownerPreviewOpen).
// The server decides it and refuses anyone else on every call; here his page opens under a line that stays on the screen and on paper.
export function ClosedTry({ slug, children }: { slug: string; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const { language } = useLanguage();
  const tool = toolFromSlug(slug);
  const owner = user?.role === "admin" && tool !== null;
  const access = trpc.productTrials.access.useQuery({ product: (tool?.id ?? "ZERO_DATA_ENTRY") as keyof typeof TOOL_SKU }, { enabled: owner, retry: false });
  const waiting = loading || (owner && !access.data && !access.error);
  const open = owner && access.data?.experimental === true;
  useEffect(() => { if (!waiting && !open) window.location.replace(`/products/${slug}#lead`); }, [waiting, open, slug]);
  if (!open) return null;
  return (
    <>
      <p role="note" data-experimental className="sticky top-0 z-50 bg-warning-soft px-4 py-2 text-center text-sm font-semibold text-warning-soft-foreground">{EXPERIMENTAL_WORDS[language === "en" || language === "ur" ? language : "ar"]}</p>
      {children}
    </>
  );
}
