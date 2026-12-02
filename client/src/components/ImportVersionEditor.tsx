// Q-81 (3) (I3 02-12): «Edit» a confirmed import — its rows in a sheet as the importer read them (page by page: a file of 50,000 rows is never sent at
// once), where the person changes cells, removes rows and adds rows, then saves the whole as a NEW version of the file. Saving writes nothing to the
// project: the new version is a new attempt of the same kind, analysed and shown as new / changed / removed on that kind's page, and applied only when the
// person confirms it there. Every check (who may, which company, which state, which rows and columns) is the server's (dataImports.createVersion).
import React, { useState } from "react";
import { Link } from "wouter";
import { RotateCcw, Trash2 } from "lucide-react";
import { Button, TableScroll, TextInput, formatNumber } from "@/components/ds";
import { LoadingState } from "@/components/ScreenStates";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { pickLanguage, type Language } from "@/lib/language";
import { trpc } from "@/lib/trpc";

const text = {
  ar: {
    title: "تعديل الملف المستورد", hint: "عدّل الخلايا واحذف الصفوف أو أضفها، ثم احفظ نسخة جديدة. لا يتغير شيء في المشروع قبل أن تراجع الفروق وتؤكدها في صفحة هذا النوع.",
    row: "الصف", remove: "حذف الصف", restore: "إرجاع الصف", removed: "سيُحذف", add: "إضافة صف", newRows: "صفوف جديدة", drop: "إلغاء الصف الجديد",
    summary: (cells: number, removed: number, added: number) => `خلايا معدّلة: ${formatNumber(cells)} · صفوف محذوفة: ${formatNumber(removed)} · صفوف مضافة: ${formatNumber(added)}`,
    save: "احفظ كنسخة جديدة", cancel: "إلغاء", previous: "السابق", next: "التالي", page: (from: number, to: number, total: number) => `الصفوف ${formatNumber(from)}–${formatNumber(to)} من ${formatNumber(total)}`,
    saved: (name: string) => `حُفظت النسخة الجديدة «⁨${name}⁩» محاولةً تنتظر تأكيدك.`, review: "راجع الفروق وأكّد", search: "ابحث في الجدول",
  },
  en: {
    title: "Edit the imported file", hint: "Change cells, remove or add rows, then save a new version. Nothing in the project changes until you review the differences and confirm them on this kind's page.",
    row: "Row", remove: "Remove row", restore: "Keep row", removed: "Will be removed", add: "Add row", newRows: "New rows", drop: "Drop the new row",
    summary: (cells: number, removed: number, added: number) => `Cells changed: ${formatNumber(cells)} · Rows removed: ${formatNumber(removed)} · Rows added: ${formatNumber(added)}`,
    save: "Save as a new version", cancel: "Cancel", previous: "Previous", next: "Next", page: (from: number, to: number, total: number) => `Rows ${formatNumber(from)}–${formatNumber(to)} of ${formatNumber(total)}`,
    saved: (name: string) => `The new version «⁨${name}⁩» was saved as an attempt waiting for your confirmation.`, review: "Review the differences and confirm", search: "Search the table",
  },
  ur: {
    title: "درآمد شدہ فائل میں ترمیم", hint: "خانے بدلیں، قطاریں حذف یا شامل کریں، پھر نیا ورژن محفوظ کریں۔ منصوبے میں کچھ نہیں بدلتا جب تک آپ اس قسم کے صفحے پر فرق دیکھ کر تصدیق نہ کریں۔",
    row: "قطار", remove: "قطار حذف کریں", restore: "قطار رکھیں", removed: "حذف ہوگی", add: "قطار شامل کریں", newRows: "نئی قطاریں", drop: "نئی قطار ہٹائیں",
    summary: (cells: number, removed: number, added: number) => `بدلے گئے خانے: ${formatNumber(cells)} · حذف قطاریں: ${formatNumber(removed)} · شامل قطاریں: ${formatNumber(added)}`,
    save: "نئے ورژن کے طور پر محفوظ کریں", cancel: "منسوخ", previous: "پچھلا", next: "اگلا", page: (from: number, to: number, total: number) => `قطاریں ${formatNumber(from)}–${formatNumber(to)} از ${formatNumber(total)}`,
    saved: (name: string) => `نیا ورژن «⁨${name}⁩» آپ کی تصدیق کی منتظر کوشش کے طور پر محفوظ ہو گیا۔`, review: "فرق دیکھیں اور تصدیق کریں", search: "جدول میں تلاش کریں",
  },
};
const key = (index: number, field: string) => `${index}:${field}`;

export function ImportVersionEditor({ tenantId, projectId, importId, fileName, pagePath, language, onClose }: {
  tenantId: string; projectId: string; importId: string; fileName: string;
  /** The page of this kind, where the new version is reviewed and confirmed. */
  pagePath: string; language: Language; onClose: () => void;
}) {
  const t = pickLanguage(language, text);
  const utils = trpc.useUtils();
  const [offset, setOffset] = useState(0);
  const [search, setSearch] = useState("");
  const grid = trpc.dataImports.grid.useQuery({ tenantId, projectId, importId, offset, ...(search.trim() ? { search: search.trim() } : {}) });
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [removed, setRemoved] = useState<Set<number>>(() => new Set());
  const [added, setAdded] = useState<Array<Record<string, string>>>([]);
  const [saved, setSaved] = useState<string | null>(null);
  const create = trpc.dataImports.createVersion.useMutation({ onSuccess: result => { setSaved(result.fileName); void utils.dataImports.list.invalidate(); } });
  const page = grid.data;
  const fields = (page?.fields ?? []).filter(field => field.header);
  const changed = Object.keys(drafts);
  const toggle = (index: number) => setRemoved(current => { const next = new Set(current); if (next.has(index)) next.delete(index); else next.add(index); return next; });
  const save = () => create.mutate({ tenantId, projectId, importId, edits: {
    cells: changed.map(entry => { const [index, field] = [Number(entry.slice(0, entry.indexOf(":"))), entry.slice(entry.indexOf(":") + 1)]; return { index, field, value: drafts[entry]! }; }),
    removeRows: Array.from(removed), addRows: added.filter(row => Object.values(row).some(value => value.trim())),
  } });

  return (
    <section className="flex flex-col gap-3 rounded-[var(--radius)] border border-border bg-background p-3" aria-label={t.title} data-version-editor={importId}>
      <div><h3 className="text-sm font-semibold">{t.title}: <bdi>{fileName}</bdi></h3><p className="mt-1 text-sm text-muted-foreground">{t.hint}</p></div>
      {saved ? (
        <div role="status" className="flex flex-col gap-2 text-sm">
          <p>{t.saved(saved)}</p>
          <Link href={pagePath} className="inline-flex min-h-11 w-fit items-center rounded-[var(--radius)] border border-border px-3 hover:bg-muted md:min-h-9" data-version-review>{t.review}</Link>
        </div>
      ) : (
        <>
          <TextInput type="search" aria-label={t.search} placeholder={t.search} value={search} onChange={event => { setSearch(event.target.value); setOffset(0); }} className="max-w-xs" />
          {grid.isLoading ? <LoadingState isArabic={language === "ar"} label={t.title} shape="table" rows={4} /> : null}
          {grid.error ? <p role="alert" className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(grid.error, language)}</p> : null}
          {page ? (
            <TableScroll label={t.title}>
              <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground"><tr><th scope="col" className="p-2 text-start font-medium">{t.row}</th>{fields.map(field => <th key={field.key} scope="col" className="p-2 text-start font-medium"><bdi>{field.header}</bdi></th>)}<th scope="col" className="p-2"><span className="sr-only">{t.remove}</span></th></tr></thead>
                <tbody className="divide-y">
                  {page.rows.map(row => {
                    const gone = removed.has(row.index);
                    return (
                      <tr key={row.index} data-version-row={row.index} data-removed={gone || undefined} className={gone ? "bg-muted text-muted-foreground line-through" : undefined}>
                        <th scope="row" className="p-2 text-start font-normal"><bdi>{row.row}</bdi></th>
                        {fields.map(field => (
                          <td key={field.key} className="p-1">
                            <TextInput aria-label={`${field.header} — ${t.row} ${row.row}`} disabled={gone} value={drafts[key(row.index, field.key)] ?? row.cells[field.key]?.value ?? ""}
                              onChange={event => { const value = event.target.value; setDrafts(current => { const next = { ...current }; if (value === (row.cells[field.key]?.value ?? "")) delete next[key(row.index, field.key)]; else next[key(row.index, field.key)] = value; return next; }); }}
                              className={drafts[key(row.index, field.key)] !== undefined ? "w-20 bg-warning-soft md:w-full md:min-w-[8rem]" : "w-20 md:w-full md:min-w-[8rem]"} />
                          </td>
                        ))}
                        <td className="p-1"><Button size="md" variant="ghost" onClick={() => toggle(row.index)} aria-label={`${gone ? t.restore : t.remove} — ${t.row} ${row.row}`}>{gone ? <RotateCcw className="h-4 w-4 md:hidden" aria-hidden="true" /> : <Trash2 className="h-4 w-4 md:hidden" aria-hidden="true" />}<span className="hidden md:inline">{gone ? t.restore : t.remove}</span></Button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </TableScroll>
          ) : null}
          {page && page.shownTotal > page.pageSize ? (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Button size="md" variant="secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - page.pageSize))}>{t.previous}</Button>
              <span>{t.page(offset + 1, Math.min(offset + page.pageSize, page.shownTotal), page.shownTotal)}</span>
              <Button size="md" variant="secondary" disabled={offset + page.pageSize >= page.shownTotal} onClick={() => setOffset(offset + page.pageSize)}>{t.next}</Button>
            </div>
          ) : null}
          {added.length ? (
            <div className="flex flex-col gap-2" data-version-new-rows>
              <p className="text-sm font-medium">{t.newRows}</p>
              {added.map((row, position) => (
                <div key={position} className="flex flex-wrap items-end gap-2">
                  {fields.map(field => <TextInput key={field.key} aria-label={`${field.header} — ${t.newRows} ${position + 1}`} placeholder={field.header} value={row[field.key] ?? ""} className="w-full sm:w-40"
                    onChange={event => { const value = event.target.value; setAdded(current => current.map((entry, at) => (at === position ? { ...entry, [field.key]: value } : entry))); }} />)}
                  <Button size="md" variant="ghost" onClick={() => setAdded(current => current.filter((_, at) => at !== position))}>{t.drop}</Button>
                </div>
              ))}
            </div>
          ) : null}
          <div className="flex flex-wrap items-center gap-2">
            <Button size="md" variant="secondary" disabled={!fields.length} onClick={() => setAdded(current => [...current, {}])}>{t.add}</Button>
            <span className="text-sm text-muted-foreground" data-version-summary>{t.summary(changed.length, removed.size, added.filter(row => Object.values(row).some(value => value.trim())).length)}</span>
          </div>
          {create.error ? <p role="alert" className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(create.error, language)}</p> : null}
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="md" variant="ghost" onClick={onClose}>{t.cancel}</Button>
            <Button size="md" variant="primary" loading={create.isPending} onClick={save}>{t.save}</Button>
          </div>
        </>
      )}
    </section>
  );
}
