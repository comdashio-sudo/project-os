import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, formatNumber } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { CheckedForm } from "@/components/CheckedForm";
import { SourceNotice } from "@/components/SectionResilience";
import { TableSortScope } from "@/components/ds/DataTable";

// Q-94 (owner's orders 09-12 and 10-12 01:48): reserve a material for a villa against its approved BOQ share and the warehouse's stock, before it is
// issued. A villa without an approved share says «لا حصة معتمدة» and cannot be reserved for (the server refuses too). The share comes from linking the
// material to the BOQ item it is used under (with how much material one BOQ unit takes).
const TEXT = {
  ar: { title: "حجز المواد للفلل", intro: "احجز المادة لفيلا قبل صرفها، مقابل حصتها المعتمدة من BOQ ورصيد المستودع. الحجز المفتوح يمنع صرف الكمية لغيرها.", warehouse: "المستودع", material: "المادة", onHand: "الرصيد", reserved: "محجوز مفتوح", free: "حر", villa: "الفيلا", block: "البلوك", model: "النموذج", share: "الحصة المعتمدة", held: "مصروف + محجوز", remaining: "المتبقي من الحصة", quantity: "الكمية", reserve: "احجز", noShare: "لا حصة معتمدة", noShareHelp: "لا بند BOQ مرتبط بهذه المادة بكمية لنموذج الفيلا، فلا يُسمح بالحجز. اربط المادة ببند BOQ أدناه (صلاحية إدارة WBS/BOQ).", link: "ربط المادة ببند BOQ", boqItem: "بند BOQ", factor: "كمية المادة لكل وحدة BOQ", saveLink: "احفظ الربط", links: "مرتبطة بـ", reservations: "الحجوزات", status: { open: "مفتوح", closed: "مغلق" }, issued: "مصروف", released: "ملغى", open: "مفتوح", release: "ألغِ المفتوح", pick: "اختر المستودع والمادة.", empty: "لا مستودع أو مادة بعد.", none: "لا حجوزات لهذه المادة." },
  en: { title: "Material reservations for villas", intro: "Reserve a material for a villa before issuing it, against its approved BOQ share and the warehouse stock. An open reservation keeps that quantity from being issued to anyone else.", warehouse: "Warehouse", material: "Material", onHand: "On hand", reserved: "Reserved (open)", free: "Free", villa: "Villa", block: "Block", model: "Model", share: "Approved share", held: "Issued + reserved", remaining: "Share left", quantity: "Quantity", reserve: "Reserve", noShare: "No approved share", noShareHelp: "No BOQ item linked to this material carries a quantity for the villa's model, so it cannot be reserved. Link the material to a BOQ item below (WBS/BOQ permission).", link: "Link the material to a BOQ item", boqItem: "BOQ item", factor: "Material per BOQ unit", saveLink: "Save the link", links: "Linked to", reservations: "Reservations", status: { open: "Open", closed: "Closed" }, issued: "Issued", released: "Released", open: "Open", release: "Release the open part", pick: "Choose the warehouse and the material.", empty: "No warehouse or material yet.", none: "No reservations for this material." },
  ur: { title: "ولاز کے لیے مواد کا ریزرویشن", intro: "جاری کرنے سے پہلے ولا کے لیے مواد ریزرو کریں، اس کے منظور شدہ BOQ حصے اور گودام کے اسٹاک کے مقابلے میں۔", warehouse: "گودام", material: "مواد", onHand: "موجود", reserved: "کھلا ریزرو", free: "آزاد", villa: "ولا", block: "بلاک", model: "ماڈل", share: "منظور شدہ حصہ", held: "جاری + ریزرو", remaining: "باقی حصہ", quantity: "مقدار", reserve: "ریزرو کریں", noShare: "کوئی منظور شدہ حصہ نہیں", noShareHelp: "اس مواد سے منسلک کسی BOQ آئٹم میں ولا کے ماڈل کی مقدار نہیں، اس لیے ریزرو نہیں ہو سکتا۔ نیچے مواد کو BOQ آئٹم سے جوڑیں۔", link: "مواد کو BOQ آئٹم سے جوڑیں", boqItem: "BOQ آئٹم", factor: "ہر BOQ اکائی پر مواد", saveLink: "ربط محفوظ کریں", links: "منسلک", reservations: "ریزرویشن", status: { open: "کھلا", closed: "بند" }, issued: "جاری", released: "منسوخ", open: "کھلا", release: "کھلا حصہ منسوخ کریں", pick: "گودام اور مواد منتخب کریں۔", empty: "ابھی کوئی گودام یا مواد نہیں۔", none: "اس مواد کے کوئی ریزرویشن نہیں۔" },
};

export function MaterialReservations({ tenantId, projectId }: { tenantId: string; projectId: string }) {
  const { language, isArabic } = useLanguage();
  const t = pickLanguage(language, TEXT);
  const options = trpc.warehouses.reservationOptions.useQuery({ tenantId, projectId });
  const [pickedWarehouse, setWarehouseId] = useState("");
  const [pickedMaterial, setMaterialId] = useState("");
  // one warehouse or one material: it is already chosen
  const warehouseId = pickedWarehouse || (options.data?.warehouses.length === 1 ? options.data.warehouses[0].id : "");
  const materialId = pickedMaterial || (options.data?.materials.length === 1 ? options.data.materials[0].id : "");
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [link, setLink] = useState({ boqItemId: "", factor: "1" });
  const ready = Boolean(warehouseId && materialId);
  const board = trpc.warehouses.reservationBoard.useQuery({ tenantId, projectId, warehouseId, materialId }, { enabled: ready });
  const refresh = () => { void board.refetch(); void options.refetch(); };
  const reserve = trpc.warehouses.reserveForUnit.useMutation({ onSuccess: () => { setQuantities({}); refresh(); } });
  const release = trpc.warehouses.releaseReservation.useMutation({ onSuccess: refresh });
  const saveLink = trpc.warehouses.saveMaterialBoqLink.useMutation({ onSuccess: refresh });
  const error = reserve.error ?? release.error ?? saveLink.error;
  const n = (value: number | null) => (value === null ? "—" : formatNumber(value, 3));
  if (options.isLoading) return null;
  if (options.error) return <SourceNotice query={options} isArabic={isArabic} title={t.title} />;
  const data = options.data;
  if (!data?.warehouses.length || !data.materials.length) return <section data-material-reservations aria-label={t.title}><h3 className="text-sm font-semibold">{t.title}</h3><p className="text-sm text-muted-foreground">{t.empty}</p></section>;
  const material = data.materials.find(item => item.id === materialId);

  return (
    <section data-material-reservations aria-label={t.title} className="space-y-3 rounded-[var(--radius)] border border-border p-3">
      <div><h3 className="text-sm font-semibold">{t.title}</h3><p className="text-xs text-muted-foreground">{t.intro}</p></div>
      <div className="grid gap-3 md:grid-cols-2">
        <div><Label htmlFor="reservation-warehouse">{t.warehouse}</Label><Select id="reservation-warehouse" value={warehouseId} placeholder="—" onValueChange={setWarehouseId} options={data.warehouses.map(item => ({ value: item.id, label: `${item.code} · ${item.name}` }))} /></div>
        <div><Label htmlFor="reservation-material">{t.material}</Label><Select id="reservation-material" value={materialId} placeholder="—" onValueChange={setMaterialId} options={data.materials.map(item => ({ value: item.id, label: `${item.code} · ${item.description}` }))} /></div>
      </div>
      {!ready ? <p className="text-sm text-muted-foreground">{t.pick}</p> : null}
      {ready ? <SourceNotice query={board} isArabic={isArabic} title={t.title} /> : null}
      {ready && board.data ? <>
        <dl className="grid grid-cols-3 gap-2 text-sm" data-reservation-stock>
          <div className="rounded-[var(--radius)] bg-muted p-2"><dt className="text-xs text-muted-foreground">{t.onHand}</dt><dd className="font-semibold tabular-nums">{n(board.data.onHand)} <span className="text-xs font-normal">{board.data.unitOfMeasure}</span></dd></div>
          <div className="rounded-[var(--radius)] bg-muted p-2"><dt className="text-xs text-muted-foreground">{t.reserved}</dt><dd className="font-semibold tabular-nums">{n(board.data.reservedOpen)}</dd></div>
          <div className="rounded-[var(--radius)] bg-muted p-2"><dt className="text-xs text-muted-foreground">{t.free}</dt><dd className="font-semibold tabular-nums" data-reservation-free>{n(board.data.free)}</dd></div>
        </dl>
        {material?.boqLinks.length ? <p className="text-xs text-muted-foreground">{t.links}: {material.boqLinks.map(item => `${item.boqCode} × ${formatNumber(item.factor, 3)}`).join("، ")}</p> : null}
        {!board.data.hasApprovedShare ? <p role="status" data-no-approved-share className="rounded-[var(--radius)] border border-warning bg-warning-soft p-2 text-sm text-warning-soft-foreground"><strong>{t.noShare}.</strong> {t.noShareHelp}</p> : null}
        <div className="overflow-x-auto">
          <TableSortScope rows={board.data.villas} readers={{ villa: villa => villa.unitNumber, block: villa => villa.blockCode, model: villa => villa.modelCode, share: villa => villa.share, held: villa => villa.held, remaining: villa => villa.remaining }}>{sort => <table className="w-full min-w-[40rem] text-sm">
            <thead><tr className="text-muted-foreground">{([["villa", t.villa], ["block", t.block], ["model", t.model], ["share", t.share], ["held", t.held], ["remaining", t.remaining]] as const).map(([key, header]) => <th key={key} aria-sort={sort.ariaSort(key)} className="p-1 text-start font-medium">{sort.header(key, header)}</th>)}<th className="p-1.5 text-start font-medium">{t.quantity}</th></tr></thead>
            <tbody>{sort.rows.map(villa => (
              <tr key={villa.unitId} data-reservation-villa={villa.unitNumber} className="border-t border-border">
                <td className="p-1.5 tabular-nums">{villa.unitNumber}</td><td className="p-1.5">{villa.blockCode}</td><td className="p-1.5">{villa.modelCode}</td>
                <td className="p-1.5 tabular-nums">{villa.share === null ? <span data-villa-no-share className="text-warning">{t.noShare}</span> : n(villa.share)}</td>
                <td className="p-1.5 tabular-nums">{n(villa.held)}</td><td className="p-1.5 tabular-nums">{n(villa.remaining)}</td>
                <td className="p-1.5">{villa.share === null ? null : <CheckedForm className="flex items-center gap-1" onSubmit={event => { event.preventDefault(); const quantity = Number(quantities[villa.unitId]); if (quantity > 0) reserve.mutate({ tenantId, projectId, warehouseId, materialId, pmcUnitId: villa.unitId, quantity }); }}>
                  <Input aria-label={`${t.quantity} · ${t.villa} ${villa.unitNumber}`} type="number" step="0.001" min="0.001" className="h-11 w-24" value={quantities[villa.unitId] ?? ""} onChange={event => setQuantities({ ...quantities, [villa.unitId]: event.target.value })} />
                  <Button type="submit" className="min-h-11" disabled={reserve.isPending || !(Number(quantities[villa.unitId]) > 0)}>{t.reserve}</Button>
                </CheckedForm>}</td>
              </tr>))}</tbody>
          </table>}</TableSortScope>
        </div>
        <div>
          <h4 className="text-sm font-semibold">{t.reservations}</h4>
          {board.data.reservations.length ? <ul className="space-y-1 text-sm">{board.data.reservations.map(item => (
            <li key={item.id} data-reservation={item.id} className="flex flex-wrap items-center gap-2 border-t border-border py-1.5">
              <span>{t.villa} <bdi className="tabular-nums">{item.unitNumber ?? "—"}</bdi></span>
              <span className="tabular-nums text-muted-foreground">{n(item.reserved)} · {t.issued} {n(item.issued)} · {t.released} {n(item.released)} · {t.open} {n(item.open)}</span>
              <span className="text-xs">{t.status[item.status as "open" | "closed"] ?? item.status}</span>
              {item.status === "open" && item.open > 0 ? <Button type="button" variant="outline" className="min-h-11" disabled={release.isPending} onClick={() => release.mutate({ tenantId, projectId, reservationId: item.id })}>{t.release}</Button> : null}
            </li>))}</ul> : <p className="text-sm text-muted-foreground">{t.none}</p>}
        </div>
        <CheckedForm className="grid gap-2 md:grid-cols-3" data-material-boq-link onSubmit={event => { event.preventDefault(); if (link.boqItemId && Number(link.factor) > 0) saveLink.mutate({ tenantId, projectId, materialId, boqItemId: link.boqItemId, factor: Number(link.factor) }); }}>
          <p className="text-sm font-semibold md:col-span-3">{t.link}</p>
          <div><Label htmlFor="reservation-boq">{t.boqItem}</Label><Select id="reservation-boq" value={link.boqItemId} placeholder="—" onValueChange={value => setLink({ ...link, boqItemId: value })} options={data.boqItems.map(item => ({ value: item.id, label: `${item.code} · ${item.description} (${item.unitOfMeasure})` }))} /></div>
          <div><Label htmlFor="reservation-factor">{t.factor}</Label><Input id="reservation-factor" type="number" step="0.000001" min="0.000001" value={link.factor} onChange={event => setLink({ ...link, factor: event.target.value })} /></div>
          <div className="flex items-end"><Button type="submit" className="min-h-11" disabled={saveLink.isPending || !link.boqItemId}>{t.saveLink}</Button></div>
        </CheckedForm>
      </> : null}
      {error ? <p role="alert" className="text-sm text-destructive">{getLocalizedProjectError(error, isArabic)}</p> : null}
    </section>
  );
}
