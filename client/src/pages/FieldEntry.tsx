import { useCan, usePermissionsLoading } from "@/lib/permissions";
import { Select, formatNumber } from "@/components/ds";
import { riyalLabel } from "@/lib/profitabilityView";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/contexts/LanguageContext";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { isNetworkError, reviveDates, type QueueItem, type SendResult } from "@/lib/offlineQueue";
import { useOfflineQueue, type KeepOffline } from "@/lib/useOfflineQueue";
import { trpc } from "@/lib/trpc";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";
import { getProjectError } from "@shared/projectErrors";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { FieldShell } from "@/components/FieldShell";
import { Link, useParams } from "wouter";
import { SourceNotice } from "@/components/SectionResilience";
import { isRefusal, isRetryable, useFailureCode } from "@/components/ScreenStates";
import { FailureCode } from "@/components/FailureCode";
import { type Language, pickLanguage } from "@/lib/language";

// Phone entry for the two things a site engineer does all day: log progress and
// issue material. Built for speed: every control is at least 44px, the screen
// guesses what it can (last unit cost, last warehouse and work item), and a
// save needs three taps: pick, choose, save.
const text = {
  ar: {
    title: "الإدخال الميداني", back: "العودة إلى لوحة المشروع", notAllowed: "دورك لا يتيح تسجيل التقدم ولا صرف المواد من هذه الشاشة.", progress: "تسجيل تقدم", issue: "صرف مادة", loading: "جارٍ التحميل…", retry: "إعادة المحاولة",
    pickItem: "اختر بند العمل", nowAt: "التقدم الآن", never: "لم يُسجَّل", save: "حفظ", saving: "جارٍ الحفظ…", saved: "تم الحفظ", another: "تسجيل آخر", noWbs: "لا بنود عمل في هذا المشروع بعد.", plus5: "+5", minus5: "−5",
    issueToUnit: "صرف إلى وحدة ونشاط (بحث أو QR)", workConfirmation: "إثبات أعمال مقاول", pickMaterial: "اختر المادة", quantity: "الكمية", unitCost: "سعر الوحدة", warehouse: "المستودع", workItem: "بند العمل", change: "تغيير", onHand: "الرصيد", total: "الإجمالي", noMaterials: "لا مواد في الكتالوج بعد.", noWarehouses: "لا مستودع فعّال في هذا المشروع.", issued: "صُرفت", to: "إلى",
    team: "ساعات الفريق", workDate: "يوم العمل", teamEmpty: "لا إسناد يغطي هذا اليوم.", attendanceMissing: "الحضور غير معتمد بعد", entered: "مُدخَلة", hours: "ساعات", saveTeam: "حفظ ساعات الفريق", teamSaved: "حُفظت ساعات", rows: "صفوف", rowErrors: "لم يُحفظ شيء. صحّح الصفوف التالية:",
    queuedSaved: "حُفظ على هذا الهاتف وسيُرسل عند عودة الاتصال", queueNotSaved: "تعذّر الحفظ على الهاتف (مساحة التخزين ممتلئة أو محظورة). أعد الإرسال حين يعود الاتصال.", offline: "لا اتصال", online: "متصل", pending: "بانتظار الإرسال", sendNow: "أرسل الآن", sending: "جارٍ الإرسال…", failedItems: "طلبات رفضها الخادم", discard: "حذف", retryItem: "إعادة", cachedNotice: "لا اتصال: هذه آخر بيانات محفوظة على الهاتف.",
    averageCost: "متوسط التكلفة", usesAverage: "يُصرف بمتوسط تكلفة المخزون", directToSite: "توريد مباشر للموقع (لا يدخل المستودع، وتُحمَّل التكلفة الآن)", intoWarehouse: "يدخل المستودع، وتُحمَّل التكلفة عند الصرف", noWarehouseToReceive: "لا مستودع نشط لاستلام المادة فيه. سجّله توريدًا مباشرًا للموقع أو أضف مستودعًا.",
    receive: "استلام مواد", pickOrder: "اختر أمر الشراء", receivedQty: "الكمية المستلمة", noOrders: "لا أوامر شراء صادرة لهذا المشروع.", received: "استُلمت", from: "من", grn: "إذن الاستلام", rejectedHint: "الكمية المرفوضة تُسجَّل من شاشة الاستلام المكتبية بدليلها.",
   checkingIdentity: "التحقق من هويتك", offlineOff: "الحفظ دون اتصال معطّل إلى أن يعود؛ أعد المحاولة قبل أن تحفظ إدخالًا." },
  en: {
    title: "Field entry", back: "Back to project board", notAllowed: "Your role does not allow logging progress or issuing material from this screen.", progress: "Log progress", issue: "Issue material", loading: "Loading…", retry: "Retry",
    pickItem: "Pick the work item", nowAt: "Now at", never: "not recorded", save: "Save", saving: "Saving…", saved: "Saved", another: "Record another", noWbs: "This project has no work items yet.", plus5: "+5", minus5: "−5",
    issueToUnit: "Issue to a unit's activity (search or QR)", workConfirmation: "Subcontractor work confirmation", pickMaterial: "Pick the material", quantity: "Quantity", unitCost: "Unit cost", warehouse: "Warehouse", workItem: "Work item", change: "Change", onHand: "On hand", total: "Total", noMaterials: "No materials in the catalogue yet.", noWarehouses: "This project has no active warehouse.", issued: "Issued", to: "to",
    team: "Team hours", workDate: "Work day", teamEmpty: "No assignment covers this day.", attendanceMissing: "Attendance not approved yet", entered: "Entered", hours: "hours", saveTeam: "Save team hours", teamSaved: "Hours saved", rows: "rows", rowErrors: "Nothing was saved. Fix these rows:",
    queuedSaved: "Saved on this phone, will be sent when the connection returns", queueNotSaved: "Could not keep it on this phone (storage full or blocked). Send again when you are online.", offline: "Offline", online: "Online", pending: "waiting to send", sendNow: "Send now", sending: "Sending…", failedItems: "Requests the server refused", discard: "Discard", retryItem: "Retry", cachedNotice: "Offline: this is the last data saved on the phone.",
    averageCost: "Average cost", usesAverage: "Issued at the stock's average cost", directToSite: "Direct delivery to site (no warehouse, cost charged now)", intoWarehouse: "Goes into the warehouse; cost is charged when it is issued", noWarehouseToReceive: "There is no active warehouse to receive into. Record it as a direct delivery to site or add a warehouse.",
    receive: "Receive material", pickOrder: "Pick the purchase order", receivedQty: "Quantity received", noOrders: "This project has no issued purchase orders.", received: "Received", from: "from", grn: "Receipt note", rejectedHint: "Rejected quantity, with its evidence, is recorded from the desk receipt screen.",
   checkingIdentity: "Checking who you are", offlineOff: "Saving offline is off until it is back; try again before you save an entry." }, ur: {
    title: "فیلڈ اندراج", back: "پروجیکٹ بورڈ پر واپس", notAllowed: "آپ کا کردار اس اسکرین سے پیش رفت درج کرنے یا مادّہ اجرا کرنے کی اجازت نہیں دیتا۔", progress: "پیش رفت درج کریں", issue: "مادّہ اجرا کریں", loading: "لوڈ ہو رہا ہے…", retry: "دوبارہ کوشش کریں",
    pickItem: "کام کی آئٹم منتخب کریں", nowAt: "اب تک", never: "درج نہیں ہوئی", save: "محفوظ کریں", saving: "محفوظ کیا جا رہا ہے…", saved: "محفوظ ہو گیا", another: "ایک اور درج کریں", noWbs: "اس پروجیکٹ میں ابھی کوئی کام کی آئٹم نہیں ہے۔", plus5: "+5", minus5: "−5",
    issueToUnit: "یونٹ کی سرگرمی پر اجرا (تلاش یا QR)", workConfirmation: "ذیلی ٹھیکیدار کے کام کی تصدیق", pickMaterial: "مادّہ منتخب کریں", quantity: "مقدار", unitCost: "فی یونٹ لاگت", warehouse: "گودام", workItem: "کام کی آئٹم", change: "تبدیل کریں", onHand: "دستیاب", total: "کل", noMaterials: "کیٹلاگ میں ابھی کوئی مادّہ نہیں ہے۔", noWarehouses: "اس پروجیکٹ میں کوئی فعال گودام نہیں ہے۔", issued: "اجرا ہوا", to: "کو",
    team: "ٹیم کے گھنٹے", workDate: "کام کا دن", teamEmpty: "اس دن کے لیے کوئی تفویض نہیں۔", attendanceMissing: "حاضری ابھی منظور نہیں ہوئی", entered: "درج شدہ", hours: "گھنٹے", saveTeam: "ٹیم کے گھنٹے محفوظ کریں", teamSaved: "گھنٹے محفوظ ہو گئے", rows: "قطاریں", rowErrors: "کچھ محفوظ نہیں ہوا۔ یہ قطاریں درست کریں:",
    queuedSaved: "اس فون پر محفوظ ہو گیا، کنکشن واپس آنے پر بھیجا جائے گا", queueNotSaved: "اسے فون پر محفوظ نہیں رکھا جا سکا (اسٹوریج بھری ہے یا بند ہے)۔ آن لائن ہونے پر دوبارہ بھیجیں۔", offline: "آف لائن", online: "آن لائن", pending: "بھیجے جانے کا منتظر", sendNow: "ابھی بھیجیں", sending: "بھیجا جا رہا ہے…", failedItems: "سرور کی طرف سے مسترد درخواستیں", discard: "حذف کریں", retryItem: "دوبارہ", cachedNotice: "آف لائن: یہ فون پر محفوظ آخری ڈیٹا ہے۔",
    averageCost: "اوسط لاگت", usesAverage: "مادّہ اسٹاک کی اوسط لاگت پر اجرا ہوتا ہے", directToSite: "براہِ راست سائٹ پر سپلائی (گودام میں نہیں جاتا، لاگت ابھی منتقل ہوتی ہے)", intoWarehouse: "گودام میں جاتا ہے؛ اجرا کے وقت لاگت منتقل ہوتی ہے", noWarehouseToReceive: "وصولی کے لیے کوئی فعال گودام نہیں ہے۔ اسے براہِ راست سائٹ پر سپلائی کے طور پر درج کریں یا گودام شامل کریں۔",
    receive: "مادّہ وصول کریں", pickOrder: "خریداری کا آرڈر منتخب کریں", receivedQty: "وصول شدہ مقدار", noOrders: "اس پروجیکٹ کے لیے جاری شدہ خریداری کے آرڈر نہیں ہیں۔", received: "وصول ہوا", from: "سے", grn: "وصولی نوٹ (GRN)", rejectedHint: "مسترد شدہ مقدار اپنے ثبوت کے ساتھ دفتری وصولی کی اسکرین سے درج ہوتی ہے۔",
 checkingIdentity: "آپ کی شناخت کی جانچ ہو رہی ہے", offlineOff: "آف لائن محفوظ کرنا اس وقت تک بند ہے جب تک یہ بحال نہ ہو؛ کوئی اندراج محفوظ کرنے سے پہلے دوبارہ کوشش کریں۔" },
};
type T = typeof text.en;
const PRESETS = [0, 25, 50, 75, 100];
const tap = "min-h-[44px] min-w-[44px]";
const remembered = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const remember = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* storage may be unavailable; defaults then fall back to the first item */ } };

type Context = inferRouterOutputs<AppRouter>["fieldEntry"]["context"];
type Sheet = inferRouterOutputs<AppRouter>["teamHours"]["sheet"];

const newId = () => globalThis.crypto.randomUUID();
const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dayOf = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const readCache = <V,>(key: string): V | null => { const raw = remembered(key); if (!raw) return null; try { return JSON.parse(raw) as V; } catch { return null; } };
// The phone may be offline while a form is open, and the library would then wait for the network instead of failing, so
// field requests ask to be attempted either way; a failed attempt is what puts the request in the queue.
const attempt = { networkMode: "always" as const };
const localized = (code: string, language: Language) => pickLanguage(language, getProjectError(code).messages);

/**
 * D-28 (G-171): a failure the server answered (a dropped connection goes to the offline queue instead) — the reason, and «Retry» when sending
 * again can help: a submit is re-sent with the same input, so its clientRequestId keeps a second send from writing twice; a read is fetched again.
 */
function FieldFailure({ error, isArabic, retryLabel, onRetry }: { error: unknown; isArabic: boolean; retryLabel: string; onRetry?: () => void }) {
  // I3-D: a failed read or save on the field screens shows its R-code like every other error (a refusal names the permission instead)
  const { language } = useLanguage();
  const refusal = isRefusal(error);
  const code = useFailureCode(error, !refusal);
  return <div role="alert" data-field-failure className="text-sm text-danger-soft-foreground"><p>{getLocalizedProjectError(error as Parameters<typeof getLocalizedProjectError>[0], isArabic)}</p>{!refusal && <FailureCode label={pickLanguage(language, { ar: "رمز المرجع:", en: "Reference:", ur: "حوالہ نمبر:" })} code={code} className="mt-1 text-xs" />}{onRetry && isRetryable(error) && <Button type="button" variant="outline" className={`${tap} mt-2`} onClick={onRetry}>{retryLabel}</Button>}</div>;
}

function ProgressEntry({ tenantId, projectId, context, t, onSaved, isArabic, keepOffline }: { tenantId: string; projectId: string; context: Context; t: T; onSaved: () => void; isArabic: boolean; keepOffline: KeepOffline }) {
  const { language } = useLanguage();
  const [itemId, setItemId] = useState<string | null>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const [done, setDone] = useState<{ name: string; percent: number; queued: boolean } | null>(null);
  const [notKept, setNotKept] = useState(false);
  const requestId = useRef(newId()); // one identifier per intended save: a resend reuses it, so the server applies it once
  const finish = (queued: boolean) => { const item = context.wbs.find(w => w.id === itemId)!; setDone({ name: `${item.code} · ${item.name}`, percent: percent!, queued }); setItemId(null); setPercent(null); requestId.current = newId(); };
  const create = trpc.progress.create.useMutation({
    ...attempt,
    onSuccess: () => { setNotKept(false); finish(false); onSaved(); },
    onError: (error, variables) => { if (!isNetworkError(error)) return; if (keepOffline({ id: variables.clientRequestId!, kind: "progress", payload: variables, summary: `${context.wbs.find(w => w.id === variables.wbsItemId)?.code ?? ""} → ${variables.percentComplete}%` })) { setNotKept(false); finish(true); } else setNotKept(true); },
  });
  if (done) return <div className="space-y-3"><p role="status" className="rounded-xl bg-success-soft p-4 text-base font-semibold text-success-soft-foreground">{done.queued ? t.queuedSaved : t.saved}: {done.name} → {done.percent}%</p><Button className={`${tap} w-full`} onClick={() => setDone(null)}>{t.another}</Button></div>;
  if (context.wbs.length === 0) return <p className="text-sm text-muted-foreground">{t.noWbs}</p>;
  const selected = context.wbs.find(w => w.id === itemId) ?? null;
  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-muted-foreground">{t.pickItem}</p>
      <ul className="space-y-2">
        {[...context.wbs].sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })).map(item => (item as { computedFromPmc?: boolean }).computedFromPmc ? (
          // Q-71 (1): an item a PMC activity computes is shown with its percent and source, never picked for a typed percent
          <li key={item.id} data-computed-wbs={item.id} className="rounded-xl border border-dashed bg-muted px-4 py-3">
            <span className="font-semibold">{item.code} · {item.name}</span>
            <span className="block text-xs text-muted-foreground">{t.nowAt}: {item.lastPercent === null ? t.never : `${item.lastPercent}%`} · {pickLanguage(language, COMPUTED_NOTE)} ({((item as { pmcActivityCodes?: string[] }).pmcActivityCodes ?? []).join("، ")})</span>
          </li>
        ) : (
          <li key={item.id}>
            <button type="button" aria-pressed={item.id === itemId} className={`${tap} w-full rounded-xl border px-4 py-3 text-start ${item.id === itemId ? "border-primary bg-accent" : "bg-card"}`} onClick={() => { setItemId(item.id); setPercent(null); }}>
              <span className="font-semibold">{item.code} · {item.name}</span>
              <span className="block text-xs text-muted-foreground">{t.nowAt}: {item.lastPercent === null ? t.never : `${item.lastPercent}%`}</span>
            </button>
            {item.id === itemId && (
              <div className="mt-2 rounded-xl bg-muted p-3">
                <div className="grid grid-cols-5 gap-2" role="group" aria-label={t.progress}>
                  {PRESETS.map(value => <button key={value} type="button" aria-pressed={percent === value} className={`${tap} rounded-lg border text-base font-semibold ${percent === value ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`} onClick={() => setPercent(value)}>{value}%</button>)}
                </div>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <button type="button" className={`${tap} rounded-lg border bg-card px-4`} onClick={() => setPercent(Math.max(0, (percent ?? selected?.lastPercent ?? 0) - 5))}>{t.minus5}</button>
                  <b className="text-xl" dir="ltr">{percent === null ? "—" : `${percent}%`}</b>
                  <button type="button" className={`${tap} rounded-lg border bg-card px-4`} onClick={() => setPercent(Math.min(100, (percent ?? selected?.lastPercent ?? 0) + 5))}>{t.plus5}</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {notKept && <p role="alert" className="text-sm text-danger-soft-foreground">{t.queueNotSaved}</p>}
      {create.error && !isNetworkError(create.error) && <FieldFailure error={create.error} isArabic={isArabic} retryLabel={t.retry} onRetry={create.variables ? () => create.mutate(create.variables!) : undefined} />}
      <Button className={`${tap} w-full text-base`} disabled={itemId === null || percent === null || create.isPending} onClick={() => create.mutate({ tenantId, projectId, wbsItemId: itemId!, percentComplete: percent!, reportedAt: new Date(), clientRequestId: requestId.current })}>{create.isPending ? t.saving : t.save}</Button>
    </div>
  );
}

const COMPUTED_NOTE = { ar: "محسوب من خلايا الفلل في PMC، يُحدَّث من «تحديث الإنجاز» أو التقرير اليومي", en: "computed from the villas' PMC cells, updated from the progress update or the daily report", ur: "PMC میں ولاز کے خانوں سے نکالی گئی، «پیش رفت اپ ڈیٹ» یا روزانہ رپورٹ سے اپ ڈیٹ ہوتی ہے" };

function MaterialIssueEntry({ tenantId, projectId, context, t, onSaved, isArabic, keepOffline }: { tenantId: string; projectId: string; context: Context; t: T; onSaved: () => void; isArabic: boolean; keepOffline: KeepOffline }) {
  const rememberedWarehouse = remembered(`fieldEntry:${projectId}:warehouse`);
  const rememberedWbs = remembered(`fieldEntry:${projectId}:wbs`);
  const [warehouseId, setWarehouseId] = useState(context.warehouses.find(w => w.id === rememberedWarehouse)?.id ?? context.warehouses[0]?.id ?? "");
  const [wbsItemId, setWbsItemId] = useState(context.wbs.find(w => w.id === rememberedWbs)?.id ?? context.wbs.find(w => w.id === context.lastIssuedWbsItemId)?.id ?? context.wbs[0]?.id ?? "");
  const [materialId, setMaterialId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [done, setDone] = useState<{ text: string; queued: boolean } | null>(null);
  const [notKept, setNotKept] = useState(false);
  const requestId = useRef(newId());
  const material = context.materials.find(m => m.id === materialId) ?? null;
  const wbsItem = context.wbs.find(w => w.id === wbsItemId);
  const warehouse = context.warehouses.find(w => w.id === warehouseId);
  const summary = `${t.issued}: ${quantity} ${material?.unitOfMeasure ?? ""} ${material?.code ?? ""} ${t.to} ${wbsItem?.code ?? ""}`;
  const finish = (queued: boolean) => { remember(`fieldEntry:${projectId}:warehouse`, warehouseId); remember(`fieldEntry:${projectId}:wbs`, wbsItemId); setDone({ text: summary, queued }); setMaterialId(null); setQuantity(""); setUnitCost(""); requestId.current = newId(); };
  const issue = trpc.warehouses.issueToWork.useMutation({
    ...attempt,
    onSuccess: () => { setNotKept(false); finish(false); onSaved(); },
    onError: (error, variables) => { if (!isNetworkError(error)) return; if (keepOffline({ id: variables.clientRequestId!, kind: "issue", payload: variables, summary })) { setNotKept(false); finish(true); } else setNotKept(true); },
  });
  if (done) return <div className="space-y-3"><p role="status" className="rounded-xl bg-success-soft p-4 text-base font-semibold text-success-soft-foreground">{done.queued ? t.queuedSaved : t.saved}: {done.text}</p><Button className={`${tap} w-full`} onClick={() => setDone(null)}>{t.another}</Button></div>;
  if (context.materials.length === 0) return <p className="text-sm text-muted-foreground">{t.noMaterials}</p>;
  if (context.warehouses.length === 0) return <p className="text-sm text-muted-foreground">{t.noWarehouses}</p>;
  const qty = Number(quantity);
  const cost = Number(unitCost);
  const shelf = material?.onHand.find(h => h.warehouseId === warehouseId);
  const averageCost = shelf?.averageCost ?? null; // shown only to the project-money readers (Q-32)
  const priced = shelf?.priced ?? false; // priced stock is issued at its average; the unit cost is asked only for stock nobody priced
  const ready = Boolean(materialId && warehouseId && wbsItemId && qty > 0 && (priced || cost > 0));
  const onHand = shelf?.quantity ?? null;
  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-muted-foreground">{t.pickMaterial}</p>
      <ul className="max-h-72 space-y-2 overflow-y-auto">
        {context.materials.map(item => (
          <li key={item.id}>
            <button type="button" aria-pressed={item.id === materialId} className={`${tap} w-full rounded-xl border px-4 py-3 text-start ${item.id === materialId ? "border-primary bg-accent" : "bg-card"}`} onClick={() => { setMaterialId(item.id); setUnitCost(item.lastUnitCost === null ? "" : String(item.lastUnitCost)); }}>
              <span className="font-semibold">{item.code} · {item.description}</span>
              <span className="block text-xs text-muted-foreground">{item.unitOfMeasure}</span>
            </button>
          </li>
        ))}
      </ul>
      {material && (
        <div className="grid grid-cols-2 gap-3 rounded-xl bg-muted p-3">
          <label className="text-sm">{t.quantity} ({material.unitOfMeasure})<input aria-label={t.quantity} className={`${tap} mt-1 w-full rounded-lg border bg-card px-3 text-lg`} inputMode="decimal" value={quantity} onChange={event => setQuantity(event.target.value)} /></label>
          {!priced
            ? <label className="text-sm">{t.unitCost}<input aria-label={t.unitCost} className={`${tap} mt-1 w-full rounded-lg border bg-card px-3 text-lg`} inputMode="decimal" value={unitCost} onChange={event => setUnitCost(event.target.value)} /></label>
            : <p className="text-sm">{averageCost === null ? null : <>{t.averageCost}: <b>{averageCost}</b></>}<span className="block text-xs text-muted-foreground">{t.usesAverage}</span></p>}
          <p className="col-span-2 text-xs text-muted-foreground">{t.onHand}: <b>{onHand === null ? "—" : onHand}</b>{qty > 0 && (averageCost ?? cost) > 0 && <> · {t.total}: <b>{formatNumber(qty * (averageCost ?? cost), 2)}</b></>}</p>
        </div>
      )}
      <details className="rounded-xl border bg-card p-3 text-sm">
        <summary className={`${tap} flex cursor-pointer items-center`}>{t.warehouse}: <b className="mx-1">{warehouse?.code}</b> · {t.workItem}: <b className="mx-1">{wbsItem?.code}</b> <span className="ms-auto text-primary">{t.change}</span></summary>
        <label className="mt-2 block">{t.warehouse}<Select aria-label={t.warehouse} className={`${tap} mt-1`} value={warehouseId} onValueChange={setWarehouseId} options={context.warehouses.map(w => ({ value: w.id, label: `${w.code} · ${w.name}` }))} /></label>
        <label className="mt-2 block">{t.workItem}<Select aria-label={t.workItem} className={`${tap} mt-1`} value={wbsItemId} onValueChange={setWbsItemId} options={context.wbs.map(w => ({ value: w.id, label: `${w.code} · ${w.name}` }))} /></label>
      </details>
      {notKept && <p role="alert" className="text-sm text-danger-soft-foreground">{t.queueNotSaved}</p>}
      {issue.error && !isNetworkError(issue.error) && <FieldFailure error={issue.error} isArabic={isArabic} retryLabel={t.retry} onRetry={issue.variables ? () => issue.mutate(issue.variables!) : undefined} />}
      <Button className={`${tap} w-full text-base`} disabled={!ready || issue.isPending} onClick={() => issue.mutate({ tenantId, projectId, warehouseId, materialId: materialId!, wbsItemId, issuedQuantity: qty, unitCost: priced ? undefined : cost, issuedAt: new Date(), clientRequestId: requestId.current })}>{issue.isPending ? t.saving : t.save}</Button>
    </div>
  );
}

function ReceiptEntry({ tenantId, projectId, context, t, onSaved, isArabic, keepOffline }: { tenantId: string; projectId: string; context: Context; t: T; onSaved: () => void; isArabic: boolean; keepOffline: KeepOffline }) {
  const orders = context.purchaseOrders ?? [];
  const [orderId, setOrderId] = useState(orders.length === 1 ? orders[0].id : "");
  const rememberedStore = remembered(`fieldEntry:${projectId}:warehouse`);
  const [receiveWarehouseId, setReceiveWarehouseId] = useState(context.warehouses.find(w => w.id === rememberedStore)?.id ?? context.warehouses[0]?.id ?? "");
  const [direct, setDirect] = useState(false);
  const [materialId, setMaterialId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [done, setDone] = useState<{ text: string; queued: boolean } | null>(null);
  const [notKept, setNotKept] = useState(false);
  const requestId = useRef(newId());
  const grnNumber = useRef<string | null>(null); // fixed for one intended save, so a resend carries the same number
  const order = orders.find(o => o.id === orderId) ?? null;
  const chosenMaterialId = materialId ?? order?.lastReceivedMaterialId ?? null;
  const material = context.materials.find(m => m.id === chosenMaterialId) ?? null;
  const summary = `${t.received}: ${quantity} ${material?.unitOfMeasure ?? ""} ${material?.code ?? ""} ${t.from} ${order?.purchaseOrderNumber ?? ""}`;
  const finish = (queued: boolean) => { setDone({ text: summary, queued }); setQuantity(""); setUnitCost(""); setMaterialId(null); requestId.current = newId(); grnNumber.current = null; };
  const receive = trpc.goodsReceipts.create.useMutation({
    ...attempt,
    onSuccess: () => { setNotKept(false); finish(false); onSaved(); },
    onError: (error, variables) => { if (!isNetworkError(error)) return; if (keepOffline({ id: variables.clientRequestId!, kind: "receipt", payload: variables, summary })) { setNotKept(false); finish(true); } else setNotKept(true); },
  });
  if (done) return <div className="space-y-3"><p role="status" className="rounded-xl bg-success-soft p-4 text-base font-semibold text-success-soft-foreground">{done.queued ? t.queuedSaved : t.saved}: {done.text}</p><Button className={`${tap} w-full`} onClick={() => setDone(null)}>{t.another}</Button></div>;
  if (orders.length === 0) return <p className="text-sm text-muted-foreground">{t.noOrders}</p>;
  const qty = Number(quantity);
  const cost = Number(unitCost || material?.lastUnitCost || 0);
  const ready = Boolean(order && material && qty > 0 && cost > 0 && (direct || receiveWarehouseId));
  const submit = () => {
    if (!grnNumber.current) { const now = new Date(); grnNumber.current = `GRN-${now.toISOString().slice(0, 10).replace(/-/g, "")}-${now.toISOString().slice(11, 19).replace(/:/g, "")}-${requestId.current.slice(0, 4).toUpperCase()}`; }
    receive.mutate({ tenantId, projectId, grnNumber: grnNumber.current, purchaseOrderId: order!.id, materialId: material!.id, receivedQuantity: qty, rejectedQuantity: 0, unitCost: cost, unitOfMeasure: material!.unitOfMeasure, receivedAt: new Date(), receiptMode: direct ? "direct_to_site" : "warehouse_stock", warehouseId: direct ? undefined : receiveWarehouseId, clientRequestId: requestId.current });
  };
  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-muted-foreground">{t.pickOrder}</p>
      <ul className="space-y-2">
        {orders.map(item => (
          <li key={item.id}>
            <button type="button" aria-pressed={item.id === orderId} className={`${tap} w-full rounded-xl border px-4 py-3 text-start ${item.id === orderId ? "border-primary bg-accent" : "bg-card"}`} onClick={() => { setOrderId(item.id); setMaterialId(null); }}>
              <span className="font-semibold">{item.purchaseOrderNumber}</span>
              <span className="block text-xs text-muted-foreground">{item.supplierName}</span>
            </button>
          </li>
        ))}
      </ul>
      {order && (
        <>
          <label className="block text-sm">{t.pickMaterial}<Select aria-label={t.pickMaterial} className={`${tap} mt-1`} value={chosenMaterialId ?? undefined} placeholder="—" onValueChange={value => { setMaterialId(value || null); setUnitCost(""); }} options={context.materials.map(m => ({ value: m.id, label: `${m.code} · ${m.description}` }))} /></label>
          {material && (
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-muted p-3">
              <label className="text-sm">{t.receivedQty} ({material.unitOfMeasure})<input aria-label={t.receivedQty} className={`${tap} mt-1 w-full rounded-lg border bg-card px-3 text-lg`} inputMode="decimal" value={quantity} onChange={event => setQuantity(event.target.value)} /></label>
              <label className="text-sm">{t.unitCost}<input aria-label={t.unitCost} className={`${tap} mt-1 w-full rounded-lg border bg-card px-3 text-lg`} inputMode="decimal" placeholder={material.lastUnitCost === null ? "" : String(material.lastUnitCost)} value={unitCost} onChange={event => setUnitCost(event.target.value)} /></label>
              <label className="col-span-2 flex items-start gap-2 text-sm"><input type="checkbox" aria-label={t.directToSite} className="mt-1 h-5 w-5" checked={direct} onChange={event => setDirect(event.target.checked)} />{t.directToSite}</label>
              {!direct && (context.warehouses.length === 0
                ? <p role="alert" className="col-span-2 text-xs text-danger-soft-foreground">{t.noWarehouseToReceive}</p>
                : <label className="col-span-2 text-sm">{t.warehouse}<Select aria-label={t.warehouse} className={`${tap} mt-1`} value={receiveWarehouseId} onValueChange={setReceiveWarehouseId} options={context.warehouses.map(w => ({ value: w.id, label: `${w.code} · ${w.name}` }))} /><span className="block text-xs text-muted-foreground">{t.intoWarehouse}</span></label>)}
              <p className="col-span-2 text-xs text-muted-foreground">{qty > 0 && cost > 0 && <>{t.total}: <b>{formatNumber(qty * cost, 2)}</b> {riyalLabel(isArabic)} · </>}{t.rejectedHint}</p>
            </div>
          )}
        </>
      )}
      {notKept && <p role="alert" className="text-sm text-danger-soft-foreground">{t.queueNotSaved}</p>}
      {receive.error && !isNetworkError(receive.error) && <FieldFailure error={receive.error} isArabic={isArabic} retryLabel={t.retry} onRetry={receive.variables ? () => receive.mutate(receive.variables!) : undefined} />}
      <Button className={`${tap} w-full text-base`} disabled={!ready || receive.isPending} onClick={submit}>{receive.isPending ? t.saving : t.save}</Button>
    </div>
  );
}

function TeamHoursEntry({ tenantId, projectId, personId, t, isArabic, language, keepOffline, online }: { tenantId: string; projectId: string; personId: number | null; t: T; isArabic: boolean; language: Language; keepOffline: KeepOffline; online: boolean }) {
  const [date, setDate] = useState(todayIso);
  const [hours, setHours] = useState<Record<string, string>>({});
  const [unticked, setUnticked] = useState<Set<string>>(new Set());
  const [rowErrors, setRowErrors] = useState<Array<{ index: number; assignmentId: string; code: string }>>([]);
  const [done, setDone] = useState<{ count: number; queued: boolean } | null>(null);
  const [notKept, setNotKept] = useState(false);
  const requestId = useRef(newId());
  // The sheet carries employees' names, so it is kept for the signed-in person only and only the latest one (a new one replaces it).
  const sheetKey = `fieldEntry:sheet:${personId ?? "anon"}:${projectId}`;
  const sheet = trpc.teamHours.sheet.useQuery({ tenantId, projectId, workDate: dayOf(date) }, { ...attempt, retry: 1 });
  useEffect(() => { if (sheet.data && personId !== null) remember(sheetKey, JSON.stringify({ date, sheet: sheet.data })); }, [sheet.data, sheetKey, date, personId]);
  const cachedEntry = !sheet.data && personId !== null && (!online || (sheet.error && isNetworkError(sheet.error))) ? readCache<{ date: string; sheet: Sheet }>(sheetKey) : null;
  const cached = cachedEntry && cachedEntry.date === date ? cachedEntry.sheet : null;
  const rows = (sheet.data ?? cached)?.rows ?? null;
  const hoursOf = (assignmentId: string) => hours[assignmentId] ?? "8";
  const eligible = (rows ?? []).filter(row => row.attendanceApproved && !row.entered);
  const entries = eligible.filter(row => !unticked.has(row.assignmentId) && Number(hoursOf(row.assignmentId)) > 0 && Number(hoursOf(row.assignmentId)) <= 24).map(row => ({ assignmentId: row.assignmentId, actualHours: Number(hoursOf(row.assignmentId)) }));
  const finish = (count: number, queued: boolean) => { setDone({ count, queued }); setRowErrors([]); setHours({}); setUnticked(new Set()); requestId.current = newId(); };
  const save = trpc.teamHours.save.useMutation({
    ...attempt,
    onSuccess: result => { setNotKept(false); if (result.errors.length) { setRowErrors(result.errors); requestId.current = newId(); return; } /* the server stored this answer under the old identifier, so the corrected sheet must go out under a new one */ finish(result.saved, false); void sheet.refetch(); },
    onError: (error, variables) => { if (!isNetworkError(error)) return; if (keepOffline({ id: variables.clientRequestId!, kind: "team", payload: variables, summary: `${t.team} ${date}: ${variables.entries.length} ${t.rows}` })) { setNotKept(false); finish(variables.entries.length, true); } else setNotKept(true); },
  });
  const label = (assignmentId: string) => { const row = rows?.find(entry => entry.assignmentId === assignmentId); return row ? `${row.employeeNumber} · ${row.fullName}` : assignmentId; };
  return (
    <div className="space-y-3">
      <label className="block text-sm font-semibold text-muted-foreground">{t.workDate}<input type="date" aria-label={t.workDate} className={`${tap} mt-1 w-full rounded-lg border bg-card px-3 text-lg`} value={date} onChange={event => { if (event.target.value) { setDate(event.target.value); setDone(null); setRowErrors([]); setHours({}); setUnticked(new Set()); requestId.current = newId(); } }} /></label>
      {cached && <p role="status" className="rounded-xl bg-warning-soft p-3 text-sm text-warning-soft-foreground">{t.cachedNotice}</p>}
      {sheet.isLoading && !rows && <p role="status" className="text-sm text-muted-foreground">{t.loading}</p>}
      {sheet.error && !rows && !isNetworkError(sheet.error) && <FieldFailure error={sheet.error} isArabic={isArabic} retryLabel={t.retry} onRetry={() => void sheet.refetch()} />}
      {rows && rows.length === 0 && <p className="text-sm text-muted-foreground">{t.teamEmpty}</p>}
      {rows && rows.length > 0 && (
        <ul className="space-y-2">
          {rows.map(row => {
            const open = row.attendanceApproved && !row.entered;
            return (
              <li key={row.assignmentId} className={`flex items-center gap-3 rounded-xl border px-3 py-2 ${open ? "bg-card" : "bg-muted text-muted-foreground"}`}>
                <input type="checkbox" aria-label={`${row.employeeNumber} ${row.fullName}`} className={`${tap} shrink-0`} disabled={!open} checked={open && !unticked.has(row.assignmentId)} onChange={event => setUnticked(previous => { const next = new Set(previous); if (event.target.checked) next.delete(row.assignmentId); else next.add(row.assignmentId); return next; })} />
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{row.employeeNumber} · {row.fullName}</span><span className="block text-xs">{row.wbsCode ? `${row.wbsCode} · ` : ""}{row.entered ? `${t.entered}: ${row.entered.hours} ${t.hours}` : row.attendanceApproved ? "" : t.attendanceMissing}</span></span>
                {open && <input aria-label={`${t.hours} ${row.employeeNumber}`} className={`${tap} w-20 rounded-lg border bg-card px-2 text-center text-lg`} inputMode="decimal" value={hoursOf(row.assignmentId)} onChange={event => setHours(previous => ({ ...previous, [row.assignmentId]: event.target.value }))} />}
              </li>
            );
          })}
        </ul>
      )}
      {rowErrors.length > 0 && <div role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger-soft-foreground"><p className="font-semibold">{t.rowErrors}</p><ul className="mt-1 list-disc ps-5">{rowErrors.map(error => <li key={`${error.index}-${error.assignmentId}`}>{label(error.assignmentId)}: {localized(error.code, language)}</li>)}</ul></div>}
      {notKept && <p role="alert" className="text-sm text-danger-soft-foreground">{t.queueNotSaved}</p>}
      {save.error && !isNetworkError(save.error) && <FieldFailure error={save.error} isArabic={isArabic} retryLabel={t.retry} onRetry={save.variables ? () => save.mutate(save.variables!) : undefined} />}
      {done && <p role="status" className="rounded-xl bg-success-soft p-4 text-base font-semibold text-success-soft-foreground">{done.queued ? t.queuedSaved : t.teamSaved}: {done.count} {t.rows}</p>}
      <Button className={`${tap} w-full text-base`} disabled={entries.length === 0 || save.isPending} onClick={() => { setDone(null); save.mutate({ tenantId, projectId, workDate: dayOf(date), entries, clientRequestId: requestId.current }); }}>{save.isPending ? t.saving : `${t.saveTeam}${entries.length ? ` (${entries.length})` : ""}`}</Button>
    </div>
  );
}

function QueueBanner({ items, online, flushing, onFlush, onDiscard, onRetry, t, isArabic, language }: { items: QueueItem[]; online: boolean; flushing: boolean; onFlush: () => void; onDiscard: (id: string) => void; onRetry: (id: string) => void; t: T; isArabic: boolean; language: Language }) {
  const pending = items.filter(item => item.status === "pending");
  const failed = items.filter(item => item.status === "failed");
  return (
    <section className="space-y-2">
      <p aria-live="polite" data-testid="queue-status" className={`rounded-xl px-3 py-2 text-sm font-semibold ${online ? "bg-success-soft text-success-soft-foreground" : "bg-warning-soft text-warning-soft-foreground"}`}>{online ? t.online : t.offline}{pending.length > 0 && ` · ${pending.length} ${t.pending}`}</p>
      {pending.length > 0 && <Button className={`${tap} w-full`} variant="outline" disabled={!online || flushing} onClick={onFlush}>{flushing ? t.sending : t.sendNow}</Button>}
      {failed.length > 0 && (
        <div className="rounded-xl bg-danger-soft p-3 text-sm text-danger-soft-foreground">
          <p className="font-semibold">{t.failedItems}</p>
          <ul className="mt-1 space-y-2">{failed.map(item => <li key={item.id}><span className="block">{item.summary}</span><span className="block text-xs">{localized(item.error ?? "", language)}</span><span className="mt-1 flex gap-2"><button type="button" className={`${tap} rounded-lg border bg-card px-3`} onClick={() => onRetry(item.id)}>{t.retryItem}</button><button type="button" className={`${tap} rounded-lg border bg-card px-3`} onClick={() => onDiscard(item.id)}>{t.discard}</button></span></li>)}</ul>
        </div>
      )}
    </section>
  );
}

export default function FieldEntry() {
  const { tenantId = "", projectId = "" } = useParams<{ tenantId: string; projectId: string }>();
  const { isArabic, isRtl, language } = useLanguage();
  const t = pickLanguage(language, text);
  const [chosen, setTab] = useState<"progress" | "issue" | "receive" | "team" | null>(null);
  const me = trpc.auth.me.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  const client = trpc.useUtils().client;
  const send = useCallback(async (item: QueueItem): Promise<SendResult> => {
    const payload = { ...reviveDates(item.payload), clientRequestId: item.id } as never;
    if (item.kind === "progress") await client.progress.create.mutate(payload);
    else if (item.kind === "issue") await client.warehouses.issueToWork.mutate(payload);
    else if (item.kind === "receipt") await client.goodsReceipts.create.mutate(payload);
    else if (item.kind === "team") { const result = await client.teamHours.save.mutate(payload); if (result.errors.length) return { rejected: result.errors[0].code }; }
    else return { rejected: "UNKNOWN_KIND" }; // the PMC screens keep their own queues (their own scope): never sent through this screen
  }, [client]);
  const queue = useOfflineQueue(me.data?.id ? `${me.data.id}:${tenantId}:${projectId}` : null, send);
  const contextKey = `fieldEntry:context:${me.data?.id ?? "anon"}:${tenantId}:${projectId}`;
  const context = trpc.fieldEntry.context.useQuery({ tenantId, projectId }, { enabled: Boolean(tenantId && projectId), ...attempt, retry: 1 });
  useEffect(() => { if (context.data && me.data?.id) remember(contextKey, JSON.stringify(context.data)); }, [context.data, contextKey, me.data?.id]);
  const cachedContext = !context.data && Boolean(me.data?.id) && (!queue.online || (context.error && isNetworkError(context.error))) ? readCache<Context>(contextKey) : null;
  const data = context.data ?? cachedContext;
  const weightedProgress = data?.usesWeightedProgress === true;
  const canUpdateWeighted = useCan("project.pmc.update", projectId);
  const can = { progress: weightedProgress ? canUpdateWeighted : data ? data.can.logProgress : true, issue: data ? data.can.issueMaterial : true, receive: data ? Boolean(data.can.receiveMaterial) : false, team: data ? Boolean(data.can.logTeamHours) : false };
  const tabs = (["progress", "issue", ...(can.receive ? ["receive"] : []), ...(can.team ? ["team"] : [])] as Array<"progress" | "issue" | "receive" | "team">);
  const tab = chosen && can[chosen] ? chosen : can.progress ? "progress" : can.issue ? "issue" : can.receive ? "receive" : can.team ? "team" : "progress";
  const nothingAllowed = Boolean(data) && !can.progress && !can.issue && !can.receive && !can.team;
  const permissionsLoadingForWork = usePermissionsLoading();
  const canConfirmWork = useCan("project.subcontract.progress.record", projectId) && !permissionsLoadingForWork;
  const actionCopy = pickLanguage(language, {
    ar: { heading: "ماذا تريد أن تسجّل؟", progress: "حدّث إنجاز بند أو مجموعة فلل.", issue: "خصم كمية من المستودع وربطها بالعمل.", receive: "إضافة المواد الواردة إلى رصيد المستودع.", team: "تسجيل ساعات العمل للأفراد المعتمد حضورهم.", weighted: "اختر القسم والبند والفلل، ثم راجع التغيير قبل الحفظ.", open: "افتح تحديث إنجاز الفلل", unavailable: "غير متاح لدورك" },
    en: { heading: "What are you recording?", progress: "Record progress for an activity or group of villas.", issue: "Deduct stock and link it to the work.", receive: "Add incoming material to warehouse stock.", team: "Record hours for people with approved attendance.", weighted: "Choose a section, activity and villas, then review before saving.", open: "Open villa progress entry", unavailable: "Unavailable for your role" },
    ur: { heading: "آپ کیا درج کر رہے ہیں؟", progress: "سرگرمی یا ولاز کی پیش رفت درج کریں۔", issue: "گودام سے مواد کام پر جاری کریں۔", receive: "گودام میں آنے والا سامان درج کریں۔", team: "منظور شدہ حاضری کی بنیاد پر اوقات درج کریں۔", weighted: "سیکشن، سرگرمی اور ولاز منتخب کریں۔", open: "ولا کی پیش رفت کھولیں", unavailable: "آپ کے کردار کے لیے دستیاب نہیں" },
  });
  return (
    // Q-36 (step 5): the field screens' one frame (FieldShell) — the language switch, the way back (drawn only for whoever can open the board), the title, the ways between the field screens
    <FieldShell title={t.title} backHref={`/projects/${tenantId}/${projectId}/controls`} backLabel={t.back} tenantId={tenantId} projectId={projectId} current="entry">
        <SourceNotice query={me} isArabic={isArabic} title={t.checkingIdentity} fallback={t.offlineOff} />
        <QueueBanner items={queue.items} online={queue.online} flushing={queue.flushing} onFlush={() => void queue.flush()} onDiscard={queue.discard} onRetry={queue.retry} t={t} isArabic={isArabic} language={language} />
        {data && !nothingAllowed && <section aria-labelledby="field-actions-title" className="space-y-3">
          <h2 id="field-actions-title" className="text-lg font-bold">{actionCopy.heading}</h2>
          <div role="tablist" aria-labelledby="field-actions-title" className="grid gap-3 sm:grid-cols-2">
            {tabs.map(key => <button key={key} role="tab" type="button" aria-label={t[key]} aria-selected={tab === key}
              disabled={!can[key]} className={`${tap} rounded-xl border p-4 text-start transition-colors disabled:opacity-60 ${tab === key ? "border-primary bg-primary/10 text-foreground ring-1 ring-primary" : "bg-card hover:border-primary"}`} onClick={() => setTab(key)}>
              <span className="block text-base font-semibold">{t[key]}</span>
              <span className="mt-1 block text-sm text-muted-foreground">{can[key] ? actionCopy[key] : actionCopy.unavailable}</span>
            </button>)}
          </div>
        </section>}
        {can.issue && tab === "issue" && <Link href={`/m/${tenantId}/${projectId}/issue`} className={`${tap} inline-flex w-full items-center justify-center rounded-xl border border-primary text-base font-semibold text-primary`}>{t.issueToUnit}</Link>}
        {cachedContext && <p role="status" className="rounded-xl bg-warning-soft p-3 text-sm text-warning-soft-foreground">{t.cachedNotice}</p>}
        {context.isLoading && !data && <p role="status" className="text-sm text-muted-foreground">{t.loading}</p>}
        {context.error && !data && <FieldFailure error={context.error} isArabic={isArabic} retryLabel={t.retry} onRetry={() => void context.refetch()} />}
        {nothingAllowed && <p role="alert" className="rounded-xl bg-warning-soft p-3 text-sm text-warning-soft-foreground">{t.notAllowed}</p>}
        {data && !nothingAllowed && (tab === "progress"
          ? weightedProgress
            ? <section className="rounded-xl border bg-card p-4">
              <h3 className="text-base font-semibold">{t.progress}</h3>
              <p className="mb-3 mt-1 text-sm text-muted-foreground">{actionCopy.weighted}</p>
              <Link href={`/m/${tenantId}/${projectId}/progress`} className={`${tap} inline-flex w-full items-center justify-center rounded-lg bg-primary px-4 text-base font-semibold text-primary-foreground sm:w-auto`}>{actionCopy.open}</Link>
            </section>
            : <ProgressEntry tenantId={tenantId} projectId={projectId} context={data} t={t} isArabic={isArabic} keepOffline={queue.keep} onSaved={() => context.refetch()} />
          : tab === "issue"
            ? <MaterialIssueEntry tenantId={tenantId} projectId={projectId} context={data} t={t} isArabic={isArabic} keepOffline={queue.keep} onSaved={() => context.refetch()} />
            : tab === "receive"
              ? <ReceiptEntry tenantId={tenantId} projectId={projectId} context={data} t={t} isArabic={isArabic} keepOffline={queue.keep} onSaved={() => context.refetch()} />
              : <TeamHoursEntry tenantId={tenantId} projectId={projectId} personId={me.data?.id ?? null} t={t} isArabic={isArabic} language={language} keepOffline={queue.keep} online={queue.online} />)}
        {/* Q-43 batch 4: the subcontractor work confirmation, for whoever may record one (no price on that screen) */}
        {canConfirmWork && <Link href={`/m/${tenantId}/${projectId}/work-confirmation`} className={`${tap} inline-flex w-full items-center justify-center rounded-xl border border-primary text-base font-semibold text-primary`}>{t.workConfirmation}</Link>}
    </FieldShell>
  );
}
