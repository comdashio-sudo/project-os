// Owner 2026-12-21 («لوحات الاستيراد مرتبة»): the report's two imports — the site's manpower workbook (Excel) and the whole daily report (Word / PDF) — behind ONE
// «Import» button at the top of the report. The button opens a short menu; a choice opens that import in place (its own panel, unchanged); closing it brings the menu
// back. Nothing here imports: ManpowerImport and DocumentImport do, with the save's permission (server/manpowerImport.ts, server/dailyReportDocumentImport.ts).
import React, { useRef, useState } from "react";
import { useDismiss } from "@/hooks/useDismiss";
import { ChevronDown, FileSpreadsheet, FileText, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";

const text = {
  ar: { open: "استيراد", hint: "استورد ملفات الموقع إلى هذا التقرير.", manpower: "تقرير القوى العاملة (Excel)", document: "التقرير اليومي (Word / PDF)" },
  en: { open: "Import", hint: "Bring the site's files into this report.", manpower: "Manpower report (Excel)", document: "Daily report (Word / PDF)" },
  ur: { open: "درآمد", hint: "سائٹ کی فائلیں اس رپورٹ میں لائیں۔", manpower: "افرادی قوت کی رپورٹ (Excel)", document: "روزانہ رپورٹ (Word / PDF)" },
};

export type ImportKind = "manpower" | "document";

/** The «Import» menu; `render` draws the chosen import, opened, with the close that returns to the menu. */
export function ReportImports({ render }: { render: (kind: ImportKind, close: () => void) => React.ReactNode }) {
  const t = pickLanguage(useLanguage().language, text);
  const [menu, setMenu] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const [kind, setKind] = useState<ImportKind | null>(null);
  useDismiss(root, menu && !kind, () => setMenu(false), { inline: true });
  const close = () => { setKind(null); setMenu(false); };
  if (kind) return <div className="min-w-0 flex-1" data-report-import-open={kind}>{render(kind, close)}</div>;
  return (
    <div ref={root} className="space-y-2" data-report-imports-menu>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="outline" className="min-h-11 gap-2" aria-expanded={menu} aria-controls="report-imports-choices" onClick={() => setMenu(open => !open)} data-report-imports-toggle>
          <Upload className="h-4 w-4" aria-hidden="true" />{t.open}<ChevronDown className={`h-4 w-4 transition-transform ${menu ? "rotate-180" : ""}`} aria-hidden="true" />
        </Button>
        <p className="text-xs text-muted-foreground">{t.hint}</p>
      </div>
      {menu && (
        <ul id="report-imports-choices" className="grid gap-2 sm:grid-cols-2" data-report-imports-choices>
          <li><Button type="button" variant="secondary" className="min-h-11 w-full justify-start gap-2" onClick={() => setKind("manpower")} data-import-choice="manpower"><FileSpreadsheet className="h-4 w-4 shrink-0" aria-hidden="true" />{t.manpower}</Button></li>
          <li><Button type="button" variant="secondary" className="min-h-11 w-full justify-start gap-2" onClick={() => setKind("document")} data-import-choice="document"><FileText className="h-4 w-4 shrink-0" aria-hidden="true" />{t.document}</Button></li>
        </ul>
      )}
    </div>
  );
}
