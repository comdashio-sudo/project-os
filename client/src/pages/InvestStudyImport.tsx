import React, { useState } from "react";
import { CheckCircle2, FileSearch } from "lucide-react";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, FileButton, formatBytes, formatNumber } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import type { ExtractField, Proposal } from "@shared/investExtract";

// DASHIO Invest, step 6 of the feasibility analyst: the buyer already has a study in Excel, CSV or PDF. The server reads it in memory (nothing is
// stored), proposes each figure with where it was found, and one button puts them in the form. Nothing is computed until the buyer presses Calculate.
export const STUDY_MAX_BYTES = 3 * 1024 * 1024;
const ACCEPT = ".xlsx,.csv,.pdf";
const FIELD_COUNT = 12;
const toBase64 = (file: File) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1] ?? ""); reader.onerror = () => reject(reader.error); reader.readAsDataURL(file); });

export function InvestStudyImport({ labels, show, onApply }: {
  labels: Record<ExtractField, string>;
  show: (field: ExtractField, value: number) => string;
  onApply: (values: Partial<Record<ExtractField, number>>) => void;
}) {
  const { language } = useLanguage();
  const t = pickLanguage(language, TEXT);
  const extract = trpc.investSimulator.extract.useMutation();
  const [tooBig, setTooBig] = useState<string | null>(null);
  const [applied, setApplied] = useState<number | null>(null);
  const found = extract.data;

  const pick = async (file: File | null) => {
    setApplied(null); setTooBig(null); extract.reset();
    if (!file) return;
    if (file.size > STUDY_MAX_BYTES) { setTooBig(t.tooBig(formatBytes(file.size), formatBytes(STUDY_MAX_BYTES))); return; }
    extract.mutate({ fileName: file.name, fileBase64: await toBase64(file) });
  };
  const apply = (proposals: Proposal[]) => {
    onApply(Object.fromEntries(proposals.map(p => [p.field, p.value])) as Partial<Record<ExtractField, number>>);
    setApplied(proposals.length);
  };

  return (
    <Card>
      <CardHeader><CardTitle>{t.title}</CardTitle></CardHeader>
      <CardBody className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">{t.summary}</p>
        <FileButton label={t.choose} accept={ACCEPT} onFile={file => { void pick(file); }} disabled={extract.isPending} />
        {extract.isPending ? <p role="status" className="flex items-center gap-2 text-sm text-foreground"><FileSearch className="h-4 w-4" aria-hidden="true" />{t.reading}</p> : null}
        {tooBig ? <p role="alert" className="text-sm text-destructive">{tooBig}</p> : null}
        {extract.error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(extract.error, language) || t.failed}</p> : null}
        {found && found.proposals.length === 0 ? <p role="status" className="text-sm text-foreground">{t.nothing}</p> : null}
        {found && found.proposals.length > 0 ? (
          <div className="flex flex-col gap-3">
            <p role="status" className="flex items-start gap-2 text-sm font-medium text-foreground"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />{t.read(found.proposals.length, FIELD_COUNT)}</p>
            <ul className="divide-y divide-border rounded-[var(--radius)] border border-border">
              {found.proposals.map(p => (
                <li key={p.field} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-3 py-2">
                  <span className="min-w-0 text-sm text-foreground">{labels[p.field]}</span>
                  <span className="flex items-center gap-2">
                    <bdi className="whitespace-nowrap text-sm font-semibold tabular-nums text-foreground">{show(p.field, p.value)}</bdi>
                    {p.check === "converted" ? <Badge tone="info">{t.converted}</Badge> : null}
                    {p.check === "look" ? <Badge tone="warning">{t.look}</Badge> : null}
                  </span>
                  <span className="w-full truncate text-xs text-muted-foreground" dir="auto">{t.from(p.label, p.source)}</span>
                </li>
              ))}
            </ul>
            {found.missing.length ? <p className="text-sm text-muted-foreground">{t.missing(found.missing.map(f => labels[f]).join(t.sep))}</p> : null}
            {applied === null
              ? <Button className="self-start" onClick={() => apply(found.proposals)}>{t.apply}</Button>
              : <p role="status" className="flex items-start gap-2 text-sm font-medium text-foreground"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden="true" />{t.applied(applied)}</p>}
          </div>
        ) : null}
      </CardBody>
    </Card>
  );
}

const AR = {
  title: "عندك دراسة جاهزة؟ نقرأ أرقامها",
  summary: "ارفع ملف Excel أو CSV أو PDF حتى 3 ميجابايت. نقرأ الأرقام في الذاكرة ولا نحفظ الملف، ثم تراجعها قبل الحساب.",
  choose: "اختر ملف الدراسة", reading: "نقرأ الملف…",
  tooBig: (size: string, max: string) => `الملف ${size}، والحد ${max}. صغّره أو احفظ ورقة الأرقام وحدها.`,
  failed: "تعذرت قراءة الملف. جرّب ملفاً آخر.",
  nothing: "لم نجد أرقام دراسة جدوى في هذا الملف. جرّب ملفاً آخر أو أدخل الأرقام في النموذج.",
  read: (n: number, of: number) => `تمت القراءة: وجدنا ${formatNumber(n)} من ${formatNumber(of)} رقماً. راجعها ثم ضعها في النموذج.`,
  from: (label: string, source: string) => `من: «${label}» (${source})`,
  converted: "حوّلناه", look: "راجعه",
  missing: (names: string) => `لم نجد: ${names}. تبقى قيمته الحالية في النموذج.`,
  apply: "ضع الأرقام في النموذج", sep: "، ",
  applied: (n: number) => `${n === 1 ? "وُضع رقم واحد" : n === 2 ? "وُضع رقمان" : n <= 10 ? `وُضعت ${formatNumber(n)} أرقام` : `وُضع ${formatNumber(n)} رقماً`} في النموذج. راجعها ثم اضغط «احسب النتائج».`,
};
const EN: typeof AR = {
  title: "Have a study already? We read its figures",
  summary: "Upload an Excel, CSV or PDF file up to 3 MB. We read the figures in memory and do not keep the file; you check them before calculating.",
  choose: "Choose the study file", reading: "Reading the file…",
  tooBig: (size, max) => `The file is ${size} and the limit is ${max}. Make it smaller or save the figures sheet on its own.`,
  failed: "The file could not be read. Try another file.",
  nothing: "No feasibility figures were found in this file. Try another file or type the figures in the form.",
  read: (n, of) => `Read: ${formatNumber(n)} of ${formatNumber(of)} figures found. Check them, then put them in the form.`,
  from: (label, source) => `From: “${label}” (${source})`,
  converted: "Converted", look: "Check it",
  missing: names => `Not found: ${names}. The current value stays in the form.`,
  apply: "Put the figures in the form", sep: ", ",
  applied: n => `${formatNumber(n)} figures are in the form. Check them, then press Calculate.`,
};
const UR: typeof AR = {
  title: "پہلے سے مطالعہ موجود ہے؟ ہم اس کے اعداد پڑھتے ہیں",
  summary: "3 MB تک Excel، CSV یا PDF فائل اپ لوڈ کریں۔ ہم اعداد میموری میں پڑھتے ہیں اور فائل محفوظ نہیں کرتے؛ حساب سے پہلے آپ انہیں دیکھ لیں۔",
  choose: "مطالعے کی فائل منتخب کریں", reading: "فائل پڑھی جا رہی ہے…",
  tooBig: (size, max) => `فائل ${size} ہے اور حد ${max} ہے۔ اسے چھوٹا کریں یا صرف اعداد والی شیٹ محفوظ کریں۔`,
  failed: "فائل پڑھی نہیں جا سکی۔ کوئی اور فائل آزمائیں۔",
  nothing: "اس فائل میں فزیبلٹی کے اعداد نہیں ملے۔ کوئی اور فائل آزمائیں یا فارم میں اعداد لکھیں۔",
  read: (n, of) => `پڑھ لیا: ${formatNumber(of)} میں سے ${formatNumber(n)} اعداد ملے۔ انہیں دیکھیں، پھر فارم میں ڈالیں۔`,
  from: (label, source) => `ماخذ: «${label}» (${source})`,
  converted: "تبدیل کیا", look: "دیکھ لیں",
  missing: names => `نہیں ملا: ${names}۔ فارم میں موجودہ قدر برقرار رہے گی۔`,
  apply: "اعداد فارم میں ڈالیں", sep: "، ",
  applied: n => `${formatNumber(n)} اعداد فارم میں ڈال دیے گئے۔ انہیں دیکھیں، پھر «حساب کریں» دبائیں۔`,
};
const TEXT = { ar: AR, en: EN, ur: UR };
