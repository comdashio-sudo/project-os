// Q-81 (4) (I3 02-12): «add a column» — the project's own columns for its activities: a name and a type (text, number, date). Each is shown as its own column
// in the activities export, and the next schedule import reads a column with that name beside the template's columns (it never takes the name of one).
// Whoever may import the schedule adds and deletes them; deleting one says first how many values go with it. Every check is the server's.
import React, { useState } from "react";
import { Button, Select, TextInput, formatNumber } from "@/components/ds";
import { LoadingState } from "@/components/ScreenStates";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { pickLanguage, type Language } from "@/lib/language";
import { useCan } from "@/lib/permissions";
import { trpc } from "@/lib/trpc";
import type { CustomFieldType } from "@shared/customFields";

const text = {
  ar: {
    title: "أعمدة مضافة للأنشطة", hint: "عمود تضيفه أنت يظهر في تصدير الأنشطة، ويقرؤه استيراد الجدول الزمني التالي إذا حمل الملف عمودًا بالاسم نفسه. لا يحل محل أعمدة القالب الأساسية.",
    unitTitle: "أعمدة مضافة للوحدات", unitHint: "عمود تضيفه للوحدات يظهر في ملف «الوحدات بأعمدتها»، ويقرؤه استيراد مواقع الوحدات (PMC) التالي إذا حمل الملف عمودًا بالاسم نفسه. لا يحل محل أعمدة القالب الأساسية.", download: "تنزيل الوحدات بأعمدتها",
    empty: "لا أعمدة مضافة بعد.", name: "اسم العمود", type: "النوع", add: "إضافة عمود", remove: "حذف العمود", values: (count: number) => `قيم محفوظة: ${formatNumber(count)}`,
    types: { text: "نص", number: "رقم", date: "تاريخ" } as Record<CustomFieldType, string>, added: "أُضيف العمود.", removed: "حُذف العمود وقيمه، وسُجّل ذلك في سجل التدقيق.",
    ask: (label: string, count: number) => `حذف العمود «${label}»؟ سيُحذف معه ${formatNumber(count)} من القيم المحفوظة.`,
  },
  en: {
    title: "Columns added to activities", hint: "A column you add is shown in the activities export, and the next schedule import reads it when the file has a column with the same name. It never replaces the template's own columns.",
    unitTitle: "Columns added to units", unitHint: "A column you add to units is shown in the «units with their columns» file, and the next PMC unit-locations import reads it when the file has a column with the same name. It never replaces the template's own columns.", download: "Download the units with their columns",
    empty: "No added columns yet.", name: "Column name", type: "Type", add: "Add column", remove: "Delete column", values: (count: number) => `Saved values: ${formatNumber(count)}`,
    types: { text: "Text", number: "Number", date: "Date" } as Record<CustomFieldType, string>, added: "The column was added.", removed: "The column and its values were deleted and recorded in the audit log.",
    ask: (label: string, count: number) => `Delete the column «${label}»? ${formatNumber(count)} saved value(s) will be deleted with it.`,
  },
  ur: {
    title: "سرگرمیوں میں شامل کالم", hint: "آپ کا شامل کیا ہوا کالم سرگرمیوں کی برآمد میں دکھتا ہے، اور اگلی شیڈول درآمد اسے پڑھتی ہے اگر فائل میں اسی نام کا کالم ہو۔ یہ سانچے کے بنیادی کالموں کی جگہ نہیں لیتا۔",
    unitTitle: "یونٹس میں شامل کالم", unitHint: "یونٹس میں شامل کیا گیا کالم «یونٹس اپنے کالموں کے ساتھ» فائل میں دکھتا ہے، اور اگلی PMC یونٹ مقامات کی درآمد اسے پڑھتی ہے اگر فائل میں اسی نام کا کالم ہو۔ یہ سانچے کے بنیادی کالموں کی جگہ نہیں لیتا۔", download: "یونٹس اپنے کالموں کے ساتھ ڈاؤن لوڈ کریں",
    empty: "ابھی کوئی شامل کالم نہیں۔", name: "کالم کا نام", type: "قسم", add: "کالم شامل کریں", remove: "کالم حذف کریں", values: (count: number) => `محفوظ قدریں: ${formatNumber(count)}`,
    types: { text: "متن", number: "عدد", date: "تاریخ" } as Record<CustomFieldType, string>, added: "کالم شامل ہو گیا۔", removed: "کالم اور اس کی قدریں حذف ہو گئیں اور آڈٹ لاگ میں درج ہوئیں۔",
    ask: (label: string, count: number) => `کالم «${label}» حذف کریں؟ اس کے ساتھ ${formatNumber(count)} محفوظ قدریں حذف ہوں گی۔`,
  },
};

export function CustomColumnsPanel({ tenantId, projectId, language, entity = "activity" }: { tenantId: string; projectId: string; language: Language;
  /** Q-81 (4): the activities' columns (read by the schedule import) or, batch 5, the units' (read by the PMC unit-locations import). */
  entity?: "activity" | "unit" }) {
  const t = pickLanguage(language, text);
  const utils = trpc.useUtils();
  const list = trpc.customFields.list.useQuery({ tenantId, projectId, entity }, { enabled: Boolean(tenantId && projectId) });
  // who may import that entity, as the server checks: the schedule import's permission (either of its two) for activities, the PMC importer's for units
  const canSchedule = useCan("project.schedule.manage", projectId);
  const canWbs = useCan("project.wbs.manage", projectId);
  const canPmc = useCan("project.pmc.manage", projectId);
  const canManage = entity === "unit" ? canPmc : canSchedule || canWbs;
  const download = trpc.pmc.exportUnits.useMutation({ onSuccess: result => { const link = document.createElement("a"); link.href = `data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,${result.base64}`; link.download = result.fileName; link.rel = "noopener"; document.body.appendChild(link); link.click(); link.remove(); } });
  const [label, setLabel] = useState("");
  const [dataType, setDataType] = useState<CustomFieldType>("text");
  const [message, setMessage] = useState<string | null>(null);
  const refresh = () => { void utils.customFields.list.invalidate(); };
  const create = trpc.customFields.create.useMutation({ onSuccess: () => { setLabel(""); setMessage(t.added); refresh(); } });
  const remove = trpc.customFields.delete.useMutation({ onSuccess: () => { setMessage(t.removed); refresh(); } });
  const failure = create.error ?? remove.error ?? download.error;
  const fields = list.data ?? [];

  return (
    <section className="flex flex-col gap-3 rounded-[var(--radius)] border border-border bg-card p-4" aria-label={entity === "unit" ? t.unitTitle : t.title} data-custom-columns={entity}>
      <div><h2 className="text-base font-semibold">{entity === "unit" ? t.unitTitle : t.title}</h2><p className="mt-1 text-sm text-muted-foreground">{entity === "unit" ? t.unitHint : t.hint}</p></div>
      {message ? <p role="status" className="text-sm">{message}</p> : null}
      {failure ? <p role="alert" className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(failure, language)}</p> : null}
      {list.isLoading ? <LoadingState isArabic={language === "ar"} label={t.title} shape="list" rows={2} /> : null}
      {list.error ? <p role="alert" className="text-sm text-danger-soft-foreground">{getLocalizedProjectError(list.error, language)}</p> : null}
      {list.data && !fields.length ? <p className="text-sm text-muted-foreground">{t.empty}</p> : null}
      {fields.length ? (
        <ul className="divide-y rounded-[var(--radius)] border border-border">
          {fields.map(field => (
            <li key={field.id} className="flex flex-wrap items-center justify-between gap-2 p-2 text-sm" data-custom-column={field.id}>
              <span><bdi className="font-medium">{field.label}</bdi> · {t.types[field.dataType]} · <span className="text-muted-foreground">{t.values(field.values)}</span></span>
              {canManage ? <Button size="md" variant="secondary" disabled={remove.isPending} onClick={() => { setMessage(null); if (window.confirm(t.ask(field.label, field.values))) remove.mutate({ tenantId, projectId, fieldId: field.id }); }}>{t.remove}</Button> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {entity === "unit" && canPmc ? <div><Button size="md" variant="secondary" loading={download.isPending} onClick={() => { setMessage(null); download.mutate({ tenantId, projectId, locale: language }); }} data-units-download>{t.download}</Button></div> : null}
      {canManage ? (
        <form noValidate className="flex flex-wrap items-end gap-2" onSubmit={event => { event.preventDefault(); setMessage(null); create.mutate({ tenantId, projectId, entity, label, dataType }); }}>
          <TextInput aria-label={t.name} placeholder={t.name} value={label} maxLength={80} onChange={event => setLabel(event.target.value)} className="w-full sm:w-56" />
          <Select aria-label={t.type} value={dataType} onValueChange={value => setDataType(value as CustomFieldType)} options={(["text", "number", "date"] as const).map(value => ({ value, label: t.types[value] }))} className="w-full sm:w-36" />
          <Button size="md" type="submit" loading={create.isPending}>{t.add}</Button>
        </form>
      ) : null}
    </section>
  );
}
