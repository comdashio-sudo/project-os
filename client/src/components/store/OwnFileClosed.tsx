import React from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { OWN_FILE_CLOSED_LINE } from "@shared/storeCatalog";
import { LeadForm } from "./LeadForm";

// Owner, 2026-12-23 («اي خطأ يحرق المتجر بالكامل… لا يوجد قبول لاي خطأ»): where a tool is in OWN_FILE_CLOSED (shared/storeCatalog.ts), the place that took
// the buyer's own file or figures shows this instead: the line, and the form to leave a number. The page keeps its ready example, said to be one.
export function OwnFileClosed({ tool, example = true }: { tool: string; example?: boolean }) {
  const { language } = useLanguage();
  const lang = language === "en" || language === "ur" ? language : "ar";
  const exampleLine = { ar: "ما تراه هنا مثال جاهز على بيانات اصطناعية.", en: "What you see here is a ready example on made-up data.", ur: "یہاں جو نظر آتا ہے وہ فرضی ڈیٹا پر تیار مثال ہے۔" }[lang];
  return (
    <section className="sl-panel" id="lead" data-own-file="closed" data-tool={tool} aria-label={OWN_FILE_CLOSED_LINE[lang]}>
      <p className="sl-h2-line" role="note" data-own-file-line>{example ? <><b>{exampleLine}</b> </> : null}{OWN_FILE_CLOSED_LINE[lang]}</p>
      <LeadForm product={tool} compact heading="h3" />
    </section>
  );
}
