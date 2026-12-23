import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React from "react";
import { Link } from "wouter";

/** The link to the store's policies page (/policies) in the store's footers: who sells, prices and VAT, refunds and privacy. */
export function PoliciesLink() {
  const { language } = useLanguage();
  return <Link href="/policies" data-cta="policies">{pickLanguage(language, { ar: "سياسات المتجر", en: "Store policies", ur: "اسٹور کی پالیسیاں" })}</Link>;
}
