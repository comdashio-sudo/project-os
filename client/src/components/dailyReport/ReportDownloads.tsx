// Owner 2026-12-21 («يجب وجود خيار التنزيل من الخارج وبكامل الصيغ المتاحة»): each report in the list downloads in every format the report has — PDF, Word, the
// labour sheet (Excel) and the manpower sheet in the site's layout (Excel) — without opening it. The same server export as inside the report (siteReports.export:
// the read permission, the site section, an audit row per file); the file is saved, never opened in a viewer tab (saveServerFile).
import React, { useRef, useState } from "react";
import { useDismiss } from "@/hooks/useDismiss";
import { ChevronDown, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { saveServerFile } from "./DailyReportDocument";

export const DOWNLOAD_FORMATS = ["pdf", "docx", "xlsx", "manpower"] as const;
export type DownloadFormat = (typeof DOWNLOAD_FORMATS)[number];
const text = {
  ar: { open: "تنزيل", label: (name: string) => `تنزيل التقرير ${name}`, pdf: "PDF", docx: "Word", xlsx: "ورقة العمالة (Excel)", manpower: "القوى العاملة بنفس الشكل (Excel)", busy: "جارٍ التجهيز…", done: (name: string) => `نُزِّل: ${name}`, failed: "تعذّر التنزيل. حاول مجددًا." },
  en: { open: "Download", label: (name: string) => `Download report ${name}`, pdf: "PDF", docx: "Word", xlsx: "Labour sheet (Excel)", manpower: "Manpower, same layout (Excel)", busy: "Preparing…", done: (name: string) => `Downloaded: ${name}`, failed: "The download failed. Try again." },
  ur: { open: "ڈاؤن لوڈ", label: (name: string) => `رپورٹ ${name} ڈاؤن لوڈ کریں`, pdf: "PDF", docx: "ورڈ (Word)", xlsx: "لیبر شیٹ (Excel)", manpower: "افرادی قوت، اسی شکل میں (Excel)", busy: "تیار ہو رہا ہے…", done: (name: string) => `ڈاؤن لوڈ ہوا: ${name}`, failed: "ڈاؤن لوڈ نہیں ہو سکا۔ دوبارہ کوشش کریں۔" },
};

/** One report's download menu in the reports list. */
export function ReportDownloads({ scope, reportId, name }: { scope: { tenantId: string; projectId: string }; reportId: string; name: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useDismiss(root, open, () => setOpen(false));
  const [state, setState] = useState<{ kind: "busy" | "done" | "failed"; name?: string } | null>(null);
  const exporter = trpc.siteReports.export.useMutation();
  const run = async (format: DownloadFormat) => {
    setState({ kind: "busy" });
    try { setState({ kind: "done", name: await saveServerFile(await exporter.mutateAsync({ ...scope, reportId, format, locale: language })) }); setOpen(false); }
    catch { setState({ kind: "failed" }); }
  };
  const menuId = `report-downloads-${reportId}`;
  return (
    <div ref={root} className="relative" data-report-downloads={reportId}>
      <Button type="button" variant="outline" className="min-h-11 gap-1.5" aria-label={t.label(name)} aria-expanded={open} aria-controls={menuId} disabled={state?.kind === "busy"} onClick={() => setOpen(value => !value)} data-report-downloads-toggle>
        <Download className="h-4 w-4" aria-hidden="true" /><span className="max-sm:sr-only">{t.open}</span><ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
      </Button>
      {open && (
        <ul id={menuId} className="absolute end-0 z-30 mt-1 w-64 max-w-[calc(100vw-2rem)] space-y-1 rounded-xl border bg-popover p-1 text-popover-foreground shadow-lg" data-report-downloads-menu>
          {DOWNLOAD_FORMATS.map(format => (
            <li key={format}><Button type="button" variant="ghost" className="min-h-11 w-full justify-start" onClick={() => { void run(format); }} data-download-format={format}>{t[format]}</Button></li>
          ))}
        </ul>
      )}
      {state?.kind === "busy" && <p role="status" className="mt-1 text-xs text-muted-foreground">{t.busy}</p>}
      {state?.kind === "done" && <p role="status" className="mt-1 max-w-48 truncate text-xs text-success-soft-foreground">{t.done(state.name ?? "")}</p>}
      {state?.kind === "failed" && <p role="alert" className="mt-1 text-xs text-danger-soft-foreground">{t.failed}</p>}
    </div>
  );
}
