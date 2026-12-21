import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { useCan } from "@/lib/permissions";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { TableSortScope } from "@/components/ds/DataTable";
import { FileInput } from "lucide-react";
import React, { useState } from "react";
import { activityItemLabel } from "@shared/activityCodes";

// Q-43 batch 5b (docs/proposals/subcontractor-progress.md §6 «في المستخلص: زر إضافة من الإثباتات المعتمدة»): the approved work confirmations of the chosen
// subcontract that no certificate holds yet, picked and turned into a certificate. Only for whoever may manage commitments (the server checks it again and
// prices every line from BOQ — no price is typed or shown here). A confirmation with a unit line or a historical line is shown with why it cannot be pulled.
const tap = "min-h-[44px]";

const text = {
  ar: {
    title: "من الإثباتات المعتمدة", hint: "اختر إثباتات الكميات المعتمدة لهذا العقد؛ يُنشأ مستخلص بأسطرها مجموعة لكل بند، والسعر من جدول الكميات. كل إثبات يُسحب مرة واحدة.",
    chooseContract: "اختر عقدًا أعلاه لترى إثباتاته المعتمدة.", none: "لا إثبات معتمد غير مسحوب لهذا العقد.", number: "رقم المستخلص", start: "بداية الفترة", end: "نهاية الفترة",
    create: (count: number) => `أنشئ مستخلصًا من ${count} إثبات`, units: "أسطر الفلل تُسعَّر من ربط نشاطها ببند جدول الكميات في هذا العقد؛ نشاط بلا ربط يُرفض سحبه", historical: "فيه أعمال تاريخية: لا تُسحب", created: "أُنشئ المستخلص من الإثباتات", numberShort: "اكتب رقم المستخلص.",
    repeat: "فُوترت من قبل — يُسحب المتبقي فقط:", billedBefore: (pct: string, where: string, left: string) => `فُوتر ${pct}% في ${where}، المتبقي ${left}%`, villa: "فيلا",
  },
  en: {
    title: "From approved confirmations", hint: "Pick the approved quantity confirmations of this contract; a certificate is created with their lines summed per item, priced from the BOQ. Each confirmation is pulled once.",
    chooseContract: "Choose a contract above to see its approved confirmations.", none: "No approved confirmation of this contract is waiting to be pulled.", number: "Certificate number", start: "Period start", end: "Period end",
    create: (count: number) => `Create a certificate from ${count} confirmation${count === 1 ? "" : "s"}`, units: "Villa lines are priced through this contract's link of their activity to a BOQ item; an activity with no link is refused", historical: "Has historical work: not pulled", created: "The certificate was created from the confirmations", numberShort: "Enter the certificate number.",
    repeat: "Billed before — only what remains is pulled:", billedBefore: (pct: string, where: string, left: string) => `${pct}% billed in ${where}, ${left}% remaining`, villa: "Villa",
  },
  ur: {
    title: "منظور شدہ تصدیقات سے", hint: "اس معاہدے کی منظور شدہ مقدار والی تصدیقات چنیں؛ ان کی لائنیں ہر آئٹم کے حساب سے جمع ہو کر بل بنتا ہے، قیمت BOQ سے۔ ہر تصدیق ایک ہی بار شامل ہوتی ہے۔",
    chooseContract: "اس کی منظور شدہ تصدیقات دیکھنے کے لیے اوپر ایک معاہدہ چنیں۔", none: "اس معاہدے کی کوئی منظور شدہ تصدیق شامل ہونے کی منتظر نہیں۔", number: "بل نمبر", start: "مدت کا آغاز", end: "مدت کا اختتام",
    create: (count: number) => `${count} تصدیقات سے بل بنائیں`, units: "ولا لائنوں کی قیمت اس معاہدے میں ان کی سرگرمی کے BOQ آئٹم سے ربط سے لگتی ہے؛ بغیر ربط کی سرگرمی رد ہوتی ہے", historical: "اس میں تاریخی کام ہے: شامل نہیں ہوتا", created: "تصدیقات سے بل بن گیا", numberShort: "بل نمبر لکھیں۔",
    repeat: "پہلے بل ہو چکا — صرف باقی شامل ہوگا:", billedBefore: (pct: string, where: string, left: string) => `${where} میں ${pct}% بل ہوا، باقی ${left}%`, villa: "ولا",
  },
};

type Line = { kind: string; quantity: number | null; boqCode: string | null; unitOfMeasure: string | null; historical: boolean; percent?: number | null; unitNumber?: number | string | null; activityCode?: string | null; activityName?: string | null };
type Confirmation = { id: string; number: string; periodStart: string; periodEnd: string; status: string; certificateId?: string | null; lines: Line[] };

/** Why a confirmation cannot be pulled, or null when it can. Only historical work is held back here; a villa line is priced on the server through the
 *  contract's activity → BOQ link (Q-43 batch 6) and refused there, by name, when its activity has none (Q-92: it was held back here, so no villa could be
 *  billed from this screen). */
export const blockedBy = (row: Confirmation): "historical" | null => (row.lines.some(line => line.historical) ? "historical" : null);
type Eligible = { unitNumber: number | string | null; activityCode: string | null; activityName?: string | null; billed: number; remaining: number; billedIn: string[]; awaiting: string[]; repeat: boolean };

export function PullConfirmationsToCertificate({ tenantId, projectId, subcontractId }: { tenantId: string; projectId: string; subcontractId: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, text);
  const canPull = useCan("project.commitment.manage", projectId);
  const utils = trpc.useUtils();
  const list = trpc.workConfirmations.list.useQuery({ tenantId, projectId, subcontractId }, { enabled: Boolean(canPull && subcontractId) });
  // Q-92: what each villa × activity already billed, to warn before a confirmation bills the same villa again (never a block: the remaining part is billable)
  const eligibility = trpc.workConfirmations.billingEligibility.useQuery({ tenantId, projectId, subcontractId }, { enabled: Boolean(canPull && subcontractId) });
  const [picked, setPicked] = useState<string[]>([]);
  const [number, setNumber] = useState("");
  const [numberShort, setNumberShort] = useState(false);
  const [done, setDone] = useState(false);
  const create = trpc.subcontracts.createCertificate.useMutation({ onSuccess: async () => { setDone(true); setPicked([]); setNumber(""); await Promise.all([utils.subcontracts.listCertificates.invalidate(), utils.workConfirmations.list.invalidate(), utils.workConfirmations.billingEligibility.invalidate()]); } });
  if (!canPull) return null;
  const rows = ((list.data ?? []) as Confirmation[]).filter(row => row.status === "approved" && !row.certificateId);
  const chosen = rows.filter(row => picked.includes(row.id));
  const repeats = ((eligibility.data?.villas ?? []) as Eligible[]).filter(cell => cell.repeat && chosen.some(row => cell.awaiting.includes(row.number)));
  // the period runs from the earliest start to the latest end of what is picked
  const start = chosen.map(row => row.periodStart).sort()[0] ?? "";
  const end = chosen.map(row => row.periodEnd).sort().at(-1) ?? "";
  const submit = () => {
    if (!number.trim()) { setNumberShort(true); return; }
    setNumberShort(false); setDone(false);
    create.mutate({ tenantId, projectId, subcontractId, certificateNumber: number.trim(), periodStart: new Date(`${start}T00:00:00.000Z`), periodEnd: new Date(`${end}T00:00:00.000Z`), lines: [], confirmationIds: chosen.map(row => row.id) });
  };
  return (
    <section className="mt-4 space-y-2 rounded-xl border p-3 text-sm" aria-label={t.title} data-testid="pull-confirmations">
      <p className="flex items-center gap-2 font-semibold"><FileInput className="h-4 w-4" aria-hidden />{t.title}</p>
      <p className="text-xs text-muted-foreground">{t.hint}</p>
      {!subcontractId ? <p className="text-muted-foreground">{t.chooseContract}</p> : list.data && rows.length === 0 ? <p className="text-muted-foreground">{t.none}</p> : null}
      {list.error && <p role="alert" className="text-danger-soft-foreground">{getLocalizedProjectError(list.error, language)}</p>}
      {eligibility.error && <p role="alert" className="text-danger-soft-foreground" data-eligibility-error>{getLocalizedProjectError(eligibility.error, language)}</p>}
      {rows.length > 0 && <ul className="divide-y rounded-lg border">
        {rows.map(row => {
          const blocked = blockedBy(row);
          return (
            <li key={row.id} className="p-2">
              <label className={`flex items-start gap-3 ${tap} ${blocked ? "opacity-60" : "cursor-pointer"}`}>
                <input type="checkbox" className="mt-1 h-5 w-5" disabled={Boolean(blocked)} checked={picked.includes(row.id)} onChange={event => setPicked(current => event.target.checked ? [...current, row.id] : current.filter(id => id !== row.id))} aria-label={row.number} />
                <span className="min-w-0">
                  <span className="font-medium"><bdi>{row.number}</bdi></span> <span className="text-xs text-muted-foreground"><bdi>{row.periodStart}</bdi> – <bdi>{row.periodEnd}</bdi></span>
                  <span className="block text-xs text-muted-foreground">{row.lines.map((line, index) => line.kind === "quantity"
                    ? <bdi key={index} className="me-2">{line.boqCode}: {line.quantity} {line.unitOfMeasure ?? ""}</bdi>
                    : <bdi key={index} className="me-2" data-villa-line>{t.villa} {line.unitNumber} · {activityItemLabel(line.activityCode, line.activityName)}: {line.percent}%</bdi>)}</span>
                  {row.lines.some(line => line.kind === "unit") && <span className="block text-xs text-muted-foreground" data-units-note>{t.units}</span>}
                  {blocked && <span className="block text-xs text-warning-soft-foreground" data-blocked={blocked}>{t.historical}</span>}
                </span>
              </label>
            </li>
          );
        })}
      </ul>}
      {repeats.length > 0 && <div role="status" className="rounded-xl bg-warning-soft px-3 py-2 text-xs text-warning-soft-foreground" data-repeat-warning>
        <p className="font-medium">{t.repeat}</p>
        <ul>{repeats.map(cell => <li key={`${cell.unitNumber}|${cell.activityCode}`}><bdi>{t.villa} {cell.unitNumber} · {activityItemLabel(cell.activityCode, cell.activityName)}</bdi>: {t.billedBefore(String(cell.billed), cell.billedIn.join("، "), String(cell.remaining))}</li>)}</ul>
      </div>}
      {chosen.length > 0 && <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="block flex-1"><span className="text-xs font-medium">{t.number}</span><Input className={`mt-1 ${tap}`} value={number} maxLength={80} onChange={event => setNumber(event.target.value)} /></label>
        <p className="text-xs text-muted-foreground">{t.start}: <bdi>{start}</bdi> · {t.end}: <bdi>{end}</bdi></p>
        <Button type="button" className={tap} disabled={create.isPending} onClick={submit}>{t.create(chosen.length)}</Button>
      </div>}
      {numberShort && <p role="alert" className="text-danger-soft-foreground">{t.numberShort}</p>}
      {done && <p role="status" className="rounded-xl bg-success-soft px-3 py-2 text-success-soft-foreground">{t.created}</p>}
      {create.error && <p role="alert" className="text-danger-soft-foreground">{getLocalizedProjectError(create.error, language)}</p>}
      {subcontractId ? <BillingEligibilityTable data={eligibility.data} /> : null}
    </section>
  );
}

const eligibilityText = {
  ar: { title: "أهلية الفوترة لكل فيلا × بند", villa: "الفيلا", item: "النشاط / البند", approved: "المعتمد", billed: "المفوتر", remaining: "المتبقي", pending: "قيد الاعتماد", none: "لا إثباتات لهذا العقد بعد.", formula: "المتبقي = المعتمد − المفوتر. المستخلص الملغى لا يُحسب مفوترًا." },
  en: { title: "Billing eligibility per villa × item", villa: "Villa", item: "Activity / item", approved: "Approved", billed: "Billed", remaining: "Remaining", pending: "Pending", none: "No confirmations for this contract yet.", formula: "Remaining = approved − billed. A cancelled certificate does not count as billed." },
  ur: { title: "ہر ولا × آئٹم کی بلنگ اہلیت", villa: "ولا", item: "سرگرمی / آئٹم", approved: "منظور", billed: "بل شدہ", remaining: "باقی", pending: "زیرِ منظوری", none: "اس معاہدے کی ابھی کوئی تصدیق نہیں۔", formula: "باقی = منظور − بل شدہ۔ منسوخ بل بل شدہ نہیں گنا جاتا۔" },
};
type EligibilityData = { villas: Array<Eligible & { approved: number; pending: number; activityName: string | null }>; items: Array<{ boqCode: string | null; unitOfMeasure: string | null; approved: number; billed: number; remaining: number; pending: number; repeat: boolean }> };

/** Q-92: approved, billed and remaining for each villa × activity (percent) and each BOQ item (quantity) of the contract. Read only; no money. */
export function BillingEligibilityTable({ data }: { data: EligibilityData | undefined }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, eligibilityText);
  if (!data) return null;
  const rows = [
    ...data.villas.map(cell => ({ key: `v|${cell.unitNumber}|${cell.activityCode}`, villa: String(cell.unitNumber ?? "—"), item: activityItemLabel(cell.activityCode, cell.activityName), unit: "%", ...cell })),
    ...data.items.map(cell => ({ key: `q|${cell.boqCode}`, villa: "—", item: cell.boqCode ?? "—", unit: cell.unitOfMeasure ?? "", ...cell })),
  ];
  return (
    <details className="rounded-lg border p-2" data-billing-eligibility open={rows.length > 0 && rows.length <= 12}>
      <summary className={`cursor-pointer font-medium ${tap} flex items-center`}>{t.title}</summary>
      <p className="text-xs text-muted-foreground">{t.formula}</p>
      {rows.length === 0 ? <p className="text-muted-foreground">{t.none}</p> : (
        <TableSortScope rows={rows} readers={{ villa: row => (row.villa === "—" ? null : row.villa), item: row => row.item, approved: row => row.approved, billed: row => row.billed, remaining: row => row.remaining, pending: row => row.pending || null }}>{sorted => <div className="mt-2 overflow-x-auto">
          <table className="w-full text-xs">
            <thead><tr className="text-muted-foreground"><th aria-sort={sorted.ariaSort("villa")} className="p-1 text-start">{sorted.header("villa", t.villa)}</th><th aria-sort={sorted.ariaSort("item")} className="p-1 text-start">{sorted.header("item", t.item)}</th><th aria-sort={sorted.ariaSort("approved")} className="p-1 text-end">{sorted.header("approved", t.approved)}</th><th aria-sort={sorted.ariaSort("billed")} className="p-1 text-end">{sorted.header("billed", t.billed)}</th><th aria-sort={sorted.ariaSort("remaining")} className="p-1 text-end">{sorted.header("remaining", t.remaining)}</th><th aria-sort={sorted.ariaSort("pending")} className="p-1 text-end">{sorted.header("pending", t.pending)}</th></tr></thead>
            <tbody>{sorted.rows.map(row => (
              <tr key={row.key} className="border-t" data-eligibility-row={row.key} data-repeat={row.repeat ? "" : undefined}>
                <td className="p-1"><bdi>{row.villa}</bdi></td><td className="p-1"><bdi>{row.item}</bdi></td>
                <td className="p-1 text-end tabular-nums"><bdi>{row.approved}{row.unit === "%" ? "%" : ` ${row.unit}`}</bdi></td>
                <td className="p-1 text-end tabular-nums"><bdi>{row.billed}{row.unit === "%" ? "%" : ` ${row.unit}`}</bdi></td>
                <td className={`p-1 text-end tabular-nums ${row.remaining > 0 ? "font-semibold" : ""}`} data-remaining={row.remaining}><bdi>{row.remaining}{row.unit === "%" ? "%" : ` ${row.unit}`}</bdi></td>
                <td className="p-1 text-end tabular-nums text-muted-foreground"><bdi>{row.pending ? `${row.pending}${row.unit === "%" ? "%" : ` ${row.unit}`}` : "—"}</bdi></td>
              </tr>
            ))}</tbody>
          </table>
        </div>}</TableSortScope>
      )}
    </details>
  );
}
