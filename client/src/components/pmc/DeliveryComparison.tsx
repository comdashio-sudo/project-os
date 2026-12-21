// Owner's order 14-12 («ناهض»): for every villa × item, what has to be delivered, what is CONFIRMED delivered (the consultant's export) and what remains — beside the
// execution status and kept apart from it. «Not delivered» is never mixed with «no proof or link». Search by villa, block and item, «remaining only», and an Excel file
// that is exactly the rows on screen.
import { visibleActivityCode } from "@shared/activityCodes";
import React, { useState } from "react";
import { Badge, Button, Card, CardBody, CardHeader, CardTitle, Checkbox, DataTable, EmptyState, Select, SkeletonRows, TextInput, formatNumber, notify } from "@/components/ds";
import { SourceNotice } from "@/components/SectionResilience";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { DELIVERY_LABEL, SINCE_PREVIOUS_LABEL, type DeliveryStatus } from "@shared/deliveryComparison";
import { EXECUTION_LABEL } from "@shared/executionStatus";

type Scope = { tenantId: string; projectId: string };
const ALL = "__all";
const TONE: Record<DeliveryStatus, "success" | "danger" | "warning" | "neutral"> = { delivered: "success", rejected: "danger", not_delivered: "warning", no_link: "neutral", no_proof: "neutral" };
const TEXT = {
  ar: { title: "التسليم: المطلوب والمسلّم والمتبقي", line: "صف لكل فيلا × بند من نموذجها. المسلّم المؤكد من ملف تسليمات الاستشاري المستورد؛ حالة التنفيذ مستقلة عنه. لا كميات في المصدر، فكل صف تسليم واحد.", villa: "رقم الفيلا", block: "البلوك", item: "كود البند أو كلمة منه", remaining: "المتبقي فقط", all: "الكل", required: "المطلوب", delivered: "المسلّم المؤكد", left: "المتبقي", noProof: "بلا إثبات أو ربط", conflicts: "مسلّم دون تنفيذ مسجّل", execution: "التنفيذ", delivery: "التسليم", on: "تاريخ التسليم", proof: "المرجع", model: "النموذج", itemName: "البند", byItem: "البند نفسه عبر الفلل", doneNotDelivered: "منفّذ ولم يُسلّم", export: "تصدير Excel (مطابق للعرض)", empty: "لا صفوف بهذه الفلاتر", noSource: "لم يُستورد ملف تسليمات بعد، أو لم تُربط أعمدته بالبنود: كل صف «لا ربط بالتسليم».", more: "عرض المزيد", changed: "المتغيّر عن الملف السابق فقط", since: "مقارنة بالملف السابق", source: "المصدر: ملف", previous: "الملف السابق", noPrevious: "لا ملف سابق للمقارنة (كل ملف لقطة تراكمية تُقارن ولا تُجمع)", newly: "سُلّم منذ الملف السابق", noLonger: "لم يعد مسلّمًا" },
  en: { title: "Delivery: required, delivered, remaining", line: "One row per villa × item of its model. Confirmed delivered comes from the imported consultant deliveries file; execution is separate. The source holds no quantities, so each row is one delivery.", villa: "Villa number", block: "Block", item: "Item code or a word of it", remaining: "Remaining only", all: "All", required: "Required", delivered: "Confirmed delivered", left: "Remaining", noProof: "No proof or link", conflicts: "Delivered, not recorded as executed", execution: "Execution", delivery: "Delivery", on: "Delivered on", proof: "Reference", model: "Model", itemName: "Item", byItem: "The same item across villas", doneNotDelivered: "Done, not delivered", export: "Export to Excel (as shown)", empty: "No rows with these filters", noSource: "No deliveries file imported yet, or its columns are not linked to items: every row is «No delivery link».", more: "Show more", changed: "Changed since the previous file only", since: "Against the previous file", source: "Source: file", previous: "Previous file", noPrevious: "No previous file to compare with (each file is a cumulative snapshot: compared, never added)", newly: "Delivered since the previous file", noLonger: "No longer delivered" },
  ur: { title: "حوالگی: مطلوب، حوالے شدہ، باقی", line: "ہر ولا × آئٹم کی ایک قطار۔ تصدیق شدہ حوالگی مشیر کی درآمد شدہ فائل سے؛ عمل درآمد الگ ہے۔", villa: "ولا نمبر", block: "بلاک", item: "آئٹم کوڈ یا اس کا لفظ", remaining: "صرف باقی", all: "سب", required: "مطلوب", delivered: "تصدیق شدہ حوالگی", left: "باقی", noProof: "ثبوت یا ربط نہیں", conflicts: "حوالے مگر عمل درآمد درج نہیں", execution: "عمل درآمد", delivery: "حوالگی", on: "حوالگی کی تاریخ", proof: "حوالہ", model: "ماڈل", itemName: "آئٹم", byItem: "ایک آئٹم تمام ولاز میں", doneNotDelivered: "مکمل، حوالے نہیں", export: "ایکسل میں برآمد (جیسا دکھایا)", empty: "ان فلٹرز سے کوئی قطار نہیں", noSource: "ابھی حوالگی فائل درآمد نہیں ہوئی یا اس کے کالم آئٹمز سے مربوط نہیں۔", more: "مزید دکھائیں", changed: "صرف پچھلی فائل سے تبدیل", since: "پچھلی فائل کے مقابلے", source: "ماخذ: فائل", previous: "پچھلی فائل", noPrevious: "موازنے کے لیے پچھلی فائل نہیں", newly: "پچھلی فائل کے بعد حوالے", noLonger: "اب حوالے نہیں" },
};

function downloadBase64(file: { fileName: string; base64: string }) {
  const bytes = Uint8Array.from(window.atob(file.base64), value => value.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const link = document.createElement("a"); link.href = url; link.download = file.fileName; link.click(); URL.revokeObjectURL(url);
}

export function DeliveryComparison({ scope }: { scope: Scope }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, TEXT); const lang = (language === "en" || language === "ur" ? language : "ar") as "ar" | "en" | "ur";
  const [villa, setVilla] = useState(""); const [block, setBlock] = useState(""); const [item, setItem] = useState(""); const [remainingOnly, setRemainingOnly] = useState(false); const [changedOnly, setChangedOnly] = useState(false); const [limit, setLimit] = useState(200);
  const filter = { ...scope, ...(villa.trim() ? { villa: villa.trim() } : {}), ...(block ? { block } : {}), ...(item.trim() ? { item: item.trim() } : {}), ...(remainingOnly ? { remainingOnly } : {}), ...(changedOnly ? { changedOnly } : {}) };
  const query = trpc.pmcSite.delivery.useQuery({ ...filter, limit }, { enabled: Boolean(scope.tenantId && scope.projectId) });
  const exportFile = trpc.pmcSite.exportDelivery.useMutation({ onSuccess: downloadBase64, onError: error => notify.error(getLocalizedProjectError(error, language)) });
  const data = query.data; const rows = data?.rows ?? [];
  return (
    <div className="flex flex-col gap-5" data-delivery-comparison>
      <SourceNotice query={query} isArabic={language === "ar"} title={t.title} />
      <Card>
        <CardHeader><CardTitle>{t.title}</CardTitle><p className="text-sm text-muted-foreground">{t.line}</p></CardHeader>
        <CardBody className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <TextInput aria-label={t.villa} placeholder={t.villa} dir="ltr" value={villa} onChange={event => { setVilla(event.target.value); setLimit(200); }} />
          <Select aria-label={t.block} value={block || ALL} onValueChange={value => { setBlock(value === ALL ? "" : value); setLimit(200); }} options={[{ value: ALL, label: `${t.block}: ${t.all}` }, ...(data?.blocks ?? []).map(value => ({ value, label: value }))]} />
          <TextInput aria-label={t.item} placeholder={t.item} value={item} onChange={event => { setItem(event.target.value); setLimit(200); }} />
          <label className="flex min-h-11 items-center gap-2 text-sm"><Checkbox aria-label={t.remaining} checked={remainingOnly} onCheckedChange={value => { setRemainingOnly(value === true); setLimit(200); }} data-delivery-remaining-only />{t.remaining}</label>
          <label className="flex min-h-11 items-center gap-2 text-sm"><Checkbox aria-label={t.changed} checked={changedOnly} onCheckedChange={value => { setChangedOnly(value === true); setLimit(200); }} data-delivery-changed-only />{t.changed}</label>
          <Button variant="secondary" loading={exportFile.isPending} onClick={() => exportFile.mutate({ ...filter, language: lang })} data-delivery-export>{t.export}</Button>
        </CardBody>
        {data && <CardBody className="grid grid-cols-2 gap-3 border-t border-border sm:grid-cols-5" data-delivery-totals>
          {([[t.required, data.totals.required], [t.delivered, data.totals.delivered], [t.left, data.totals.remaining], [t.noProof, data.totals.noProofOrLink], [t.conflicts, data.totals.conflicts]] as Array<[string, number]>).map(([label, value]) => <div key={label}><div className="text-xs text-muted-foreground">{label}</div><div className="text-xl font-semibold tabular-nums">{formatNumber(value)}</div></div>)}
        </CardBody>}
        {data && <CardBody className="border-t border-border text-sm" data-delivery-snapshots>
          {data.snapshots.latest ? <p>{t.source} <bdi>{data.snapshots.latest.fileName}</bdi> · <bdi dir="ltr">{String(data.snapshots.latest.importedAt).slice(0, 10)}</bdi>{data.snapshots.previous ? <> — {t.previous}: <bdi>{data.snapshots.previous.fileName}</bdi> · <bdi dir="ltr">{String(data.snapshots.previous.importedAt).slice(0, 10)}</bdi></> : null}</p> : null}
          {data.snapshots.previous ? <p className="text-muted-foreground">{t.newly}: <bdi dir="ltr">{formatNumber(data.sincePrevious.newlyDelivered)}</bdi> · {t.noLonger}: <bdi dir="ltr">{formatNumber(data.sincePrevious.noLongerDelivered)}</bdi></p> : <p className="text-muted-foreground">{t.noPrevious}</p>}
        </CardBody>}
        {data && data.readiness.linkedColumns === 0 && <CardBody className="border-t border-border text-sm text-muted-foreground" data-delivery-no-source>{t.noSource}</CardBody>}
        {query.isLoading ? <CardBody><SkeletonRows rows={6} /></CardBody> : (
          <DataTable caption={t.title} rowKey={row => `${row.villa}|${row.itemCode}`} rows={rows.map(row => ({ ...row }))} empty={<EmptyState title={t.empty} />} columns={[
            { key: "villa", header: t.villa, render: row => <span dir="ltr">{row.villa}</span> },
            { key: "block", header: t.block },
            { key: "modelCode", header: t.model },
            { key: "itemCode", header: t.item, render: row => <span dir="ltr">{visibleActivityCode(row.itemCode) ?? ""}</span> },
            { key: "itemName", header: t.itemName },
            { key: "execution", header: t.execution, render: row => EXECUTION_LABEL[lang][row.execution] },
            { key: "required", header: t.required, numeric: true, render: row => formatNumber(row.required) },
            { key: "delivered", header: t.delivered, numeric: true, render: row => formatNumber(row.delivered) },
            { key: "remaining", header: t.left, numeric: true, render: row => formatNumber(row.remaining) },
            { key: "delivery", header: t.delivery, render: row => <span data-delivery-status={row.delivery}><Badge tone={TONE[row.delivery]}>{DELIVERY_LABEL[lang][row.delivery]}</Badge>{row.conflict ? <Badge tone="danger">{t.conflicts}</Badge> : null}</span> },
            { key: "deliveredOn", header: t.on, render: row => <span dir="ltr">{row.deliveredOn ?? ""}</span> },
            { key: "proof", header: t.proof, render: row => <span dir="ltr">{row.proof ?? ""}</span> },
            { key: "sincePrevious", header: t.since, render: row => row.sincePrevious ? <span data-since-previous={row.sincePrevious}>{SINCE_PREVIOUS_LABEL[lang][row.sincePrevious]}</span> : "" },
          ]} />
        )}
        {data && data.total > rows.length && <CardBody><Button variant="ghost" onClick={() => setLimit(value => value + 200)}>{t.more}</Button></CardBody>}
      </Card>
      {data && data.byItem.length > 0 && <Card>
        <CardHeader><CardTitle>{t.byItem}</CardTitle></CardHeader>
        <DataTable caption={t.byItem} rowKey={row => row.itemCode} rows={data.byItem.map(row => ({ ...row }))} columns={[
          { key: "itemCode", header: t.item, render: row => <span dir="ltr">{visibleActivityCode(row.itemCode) ?? ""}</span> },
          { key: "itemName", header: t.itemName },
          { key: "required", header: t.required, numeric: true, render: row => formatNumber(row.required) },
          { key: "delivered", header: t.delivered, numeric: true, render: row => formatNumber(row.delivered) },
          { key: "remaining", header: t.left, numeric: true, render: row => formatNumber(row.remaining) },
          { key: "doneNotDelivered", header: t.doneNotDelivered, numeric: true, render: row => formatNumber(row.doneNotDelivered) },
          { key: "noProofOrLink", header: t.noProof, numeric: true, render: row => formatNumber(row.noProofOrLink) },
        ]} />
      </Card>}
    </div>
  );
}
