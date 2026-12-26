import { Button } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatDateTime } from "@/components/ds/format";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import React from "react";
import { storeMoney } from "./money";

const TEXT = {
  ar: { title: "فواتيرك", invoice: "فاتورة ضريبية مبسطة", note: "إشعار دائن", amends: "يلغي", download: "تنزيل PDF" },
  en: { title: "Your invoices", invoice: "Simplified tax invoice", note: "Credit note", amends: "Cancels", download: "Download PDF" },
  ur: { title: "آپ کی انوائسز", invoice: "سادہ ٹیکس انوائس", note: "کریڈٹ نوٹ", amends: "منسوخ کرتا ہے", download: "PDF ڈاؤن لوڈ" },
};

function downloadPdf(file: { fileName: string; base64: string }) {
  const bytes = Uint8Array.from(window.atob(file.base64), value => value.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const link = document.createElement("a"); link.href = url; link.download = file.fileName; link.click(); URL.revokeObjectURL(url);
}

/** The signed-in buyer's store tax invoices and credit notes (owner's order 2026-12-23: downloadable from the moment of payment); only one sale's when intentId is given. */
export function StoreInvoices({ intentId }: { intentId?: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, TEXT);
  const lang = language === "en" ? "en" : "ar";
  const list = trpc.storeCommerce.myInvoices.useQuery(undefined, { retry: false });
  const pdf = trpc.storeCommerce.invoicePdf.useMutation({ onSuccess: downloadPdf });
  const rows = (list.data ?? []).filter(row => !intentId || row.intentId === intentId);
  if (!rows.length) return null;
  return (
    <section className="flex flex-col gap-2" data-store-invoices>
      <h2 className="text-sm font-semibold">{t.title}</h2>
      <ul className="flex flex-col gap-2">
        {rows.map(row => (
          <li key={row.id} className="flex flex-wrap items-center justify-between gap-2 text-sm" data-invoice={row.label}>
            <span>{row.kind === "credit_note" ? t.note : t.invoice} {row.label} · {row.item[lang]} · {storeMoney(row.totalHalalas, language)} · {formatDateTime(new Date(row.issuedAt), language)}{row.originalLabel ? ` · ${t.amends} ${row.originalLabel}` : ""}</span>
            <Button type="button" variant="secondary" disabled={pdf.isPending} onClick={() => pdf.mutate({ id: row.id })} data-cta="download-invoice">{t.download}</Button>
          </li>
        ))}
      </ul>
      {pdf.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(pdf.error, language)}</p> : null}
    </section>
  );
}
