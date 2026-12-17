// Q-74 part 1: a drawing with no numbers in it is linked by its structure — blocks found by touching shapes, each matched to a project block by its count of
// villas, villas numbered along facing rows. Everything here is a PROPOSAL; the person chooses the block where counts repeat, may mirror a block, and confirms
// block by block (or every ready block at once). Nothing is saved from here.
import React from "react";
import { Select } from "@/components/ds";
import { formatNumber } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import type { ShapeGroup, Verdict } from "@/lib/dxf/dxfStructure";

const text = {
  ar: {
    title: "ربط ببنية الرسم", intro: "لا أرقام داخل هذا الرسم. جمّعتُ الأشكال إلى بلوكات بتلاصقها وطابقتُ كل بلوك بعدد فلله. هذه اقتراحات وليست مؤكَّدة: أنت تؤكّد.",
    confidence: (high: number, total: number) => `ثقة مرتفعة ${formatNumber(high)} من ${formatNumber(total)} بلوكًا`,
    honest: (proposed: number, total: number, need: number) => `يمكن اقتراح ربط ${formatNumber(proposed)} من ${formatNumber(total)} فيلا${need > 0 ? ` · ${need === 1 ? "بلوك واحد يحتاج" : need === 2 ? "بلوكان يحتاجان" : need <= 10 ? `${formatNumber(need)} بلوكات تحتاج` : `${formatNumber(need)} بلوكًا يحتاج`} نقرة` : ""}`,
    needs: "تحتاج نقرة:",
    setAside: (n: number) => `${formatNumber(n)} شكلًا كبيرًا (حدود أو مستطيل تسمية) تُرك خارج البلوكات`,
    proposeAll: "اقترح لكل الجاهزة", confirmAll: "أكّد كل الجاهزة",
    group: (i: number, n: number) => `مجموعة ${formatNumber(i)} · ${formatNumber(n)} فيلا`,
    ready: "✓ جاهزة", readyByOrder: "✓ بترتيب البلوكات", readyChosen: "✓ باختيارك", choose: "⚠ تحتاج نقرة: عدّة بلوكات بهذا العدد", refused: "✕ لا اقتراح",
    pick: "اختر البلوك", mirror: "اعكس الاتجاه", swap: "اقلب الصفين", show: "اعرض", propose: "اقترح", confirm: "أكّد البلوك", proposed: "مقترحة",
    why: { no_block_of_this_size: "لا بلوك في المشروع بهذا العدد من الفلل — لن أخمّن", rows_uneven: "صفوفها غير متساوية — لن أخمّن", no_block_field: "وحدات المشروع بلا حقل بلوك", numbers_missing: "أرقام فلل البلوك ناقصة أو مكررة" } as Record<string, string>,
    list: "المجموعات",
  },
  en: {
    title: "Link by the drawing's structure", intro: "This drawing carries no numbers. Shapes are grouped into blocks by touching, and each block is matched to a project block by its count of villas. These are proposals, not confirmed: you confirm.",
    confidence: (high: number, total: number) => `High confidence ${formatNumber(high)} of ${formatNumber(total)} blocks`,
    honest: (proposed: number, total: number, need: number) => `Can propose ${formatNumber(proposed)} of ${formatNumber(total)} villas${need > 0 ? ` · ${formatNumber(need)} ${need === 1 ? "block needs" : "blocks need"} a click` : ""}`,
    needs: "Needs a click:",
    setAside: (n: number) => `${formatNumber(n)} large shapes (a border or a title box) left out of the blocks`,
    proposeAll: "Propose for every ready block", confirmAll: "Confirm every ready block",
    group: (i: number, n: number) => `Group ${formatNumber(i)} · ${formatNumber(n)} villas`,
    ready: "✓ Ready", readyByOrder: "✓ By the blocks' order", readyChosen: "✓ By your choice", choose: "⚠ Needs one click: several blocks have this count", refused: "✕ No proposal",
    pick: "Choose the block", mirror: "Mirror the direction", swap: "Swap the rows", show: "Show", propose: "Propose", confirm: "Confirm the block", proposed: "proposed",
    why: { no_block_of_this_size: "No project block has this many villas — not guessed", rows_uneven: "Its rows are uneven — not guessed", no_block_field: "The project's villas carry no block", numbers_missing: "The block's villa numbers are missing or repeated" } as Record<string, string>,
    list: "Groups",
  },
  ur: {
    title: "ڈرائنگ کی ساخت سے ربط", intro: "اس ڈرائنگ میں نمبر نہیں ہیں۔ شکلوں کو ملاپ سے بلاکس میں جمع کیا اور ہر بلاک کو ولاز کی تعداد سے ملایا۔ یہ تجاویز ہیں، تصدیق شدہ نہیں: آپ تصدیق کریں۔",
    confidence: (high: number, total: number) => `${formatNumber(total)} میں سے ${formatNumber(high)} بلاکس پر اعلیٰ اعتماد`,
    honest: (proposed: number, total: number, need: number) => `${formatNumber(total)} میں سے ${formatNumber(proposed)} ولاز کی تجویز ممکن${need > 0 ? ` · ${formatNumber(need)} بلاکس کو کلک چاہیے` : ""}`,
    needs: "کلک چاہیے:",
    setAside: (n: number) => `${formatNumber(n)} بڑی شکلیں (حد یا نام کا خانہ) بلاکس سے باہر رکھی گئیں`,
    proposeAll: "تمام تیار بلاکس کے لیے تجویز", confirmAll: "تمام تیار بلاکس کی تصدیق",
    group: (i: number, n: number) => `گروپ ${formatNumber(i)} · ${formatNumber(n)} ولاز`,
    ready: "✓ تیار", readyByOrder: "✓ بلاکس کی ترتیب سے", readyChosen: "✓ آپ کے انتخاب سے", choose: "⚠ ایک کلک چاہیے: کئی بلاکس میں یہ تعداد ہے", refused: "✕ کوئی تجویز نہیں",
    pick: "بلاک چنیں", mirror: "سمت الٹیں", swap: "قطاریں بدلیں", show: "دکھائیں", propose: "تجویز", confirm: "بلاک کی تصدیق", proposed: "تجویز شدہ",
    why: { no_block_of_this_size: "منصوبے کے کسی بلاک میں اتنے ولاز نہیں — اندازہ نہیں لگایا", rows_uneven: "قطاریں برابر نہیں — اندازہ نہیں لگایا", no_block_field: "منصوبے کے ولاز پر بلاک نہیں", numbers_missing: "بلاک کے ولا نمبر ناقص یا دہرائے ہوئے" } as Record<string, string>,
    list: "گروپس",
  },
};
export const useStructureText = () => pickLanguage(useLanguage().language, text);
const NONE = "__none";

export type StructurePanelProps = {
  groups: ShapeGroup[]; verdicts: Record<string, Verdict>; setAside: number;
  proposedGroups: ReadonlySet<string>; totalVillas: number;
  onChoose: (groupId: string, blockCode: string) => void;
  onFlip: (groupId: string, which: "mirror" | "swapRows") => void;
  onShow: (groupId: string) => void; onPropose: (groupId: string) => void; onConfirm: (groupId: string) => void;
  onProposeAll: () => void; onConfirmAll: () => void;
};

export function MasterPlanStructurePanel(props: StructurePanelProps) {
  const t = useStructureText();
  const high = props.groups.filter(group => props.verdicts[group.id]?.state === "ready").length;
  const proposable = props.groups.filter(group => props.verdicts[group.id]?.state === "ready").reduce((sum, group) => sum + group.polygonIds.length, 0);
  const needing = props.groups.map((group, index) => ({ group, index })).filter(({ group }) => props.verdicts[group.id]?.state !== "ready");
  return (
    <section aria-label={t.title} className="space-y-3 rounded-lg bg-info-soft p-3 text-sm text-info-soft-foreground" data-structure-panel>
      <h4 className="font-semibold">{t.title}</h4>
      <p>{t.intro}</p>
      <p role="status" data-structure-confidence className="font-medium">{t.confidence(high, props.groups.length)}</p>
      <p data-structure-honest>{t.honest(proposable, props.totalVillas, needing.length)}</p>
      {needing.length > 0 ? (
        <p className="flex flex-wrap items-center gap-2" data-structure-needs>
          <span>{t.needs}</span>
          {needing.map(({ group, index }) => <button key={group.id} type="button" className="min-h-11 rounded-lg border border-border bg-card px-3 text-foreground" data-needs-group={group.id} onClick={() => props.onShow(group.id)}>{index + 1}</button>)}
        </p>
      ) : null}
      {props.setAside > 0 ? <p className="text-xs" data-structure-set-aside>{t.setAside(props.setAside)}</p> : null}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="min-h-11 rounded-lg bg-primary px-4 text-primary-foreground disabled:opacity-50" disabled={high === 0} data-propose-all onClick={props.onProposeAll}>{t.proposeAll}</button>
        <button type="button" className="min-h-11 rounded-lg border border-border bg-card px-4 text-foreground disabled:opacity-50" disabled={props.proposedGroups.size === 0} data-confirm-ready onClick={props.onConfirmAll}>{t.confirmAll}</button>
      </div>
      <ul aria-label={t.list} className="max-h-72 space-y-2 overflow-auto">
        {props.groups.map((group, index) => {
          const verdict = props.verdicts[group.id]!;
          const proposed = props.proposedGroups.has(group.id);
          return (
            <li key={group.id} data-group={group.id} data-verdict={verdict.state} className="space-y-2 rounded-lg bg-card p-2 text-foreground">
              <div className="flex flex-wrap items-center gap-2">
                <b>{t.group(index + 1, group.polygonIds.length)}</b>
                <span>{verdict.state === "ready" ? (verdict.chosen ? t.readyChosen : verdict.inferred ? t.readyByOrder : t.ready) : verdict.state === "choose" ? t.choose : t.refused}</span>
                {verdict.state === "ready" ? <bdi dir="ltr" className="font-medium">{verdict.blockCode}</bdi> : null}
                {proposed ? <span data-group-proposed>· {t.proposed}</span> : null}
              </div>
              {verdict.state === "refused" ? <p className="text-xs text-muted-foreground">{t.why[verdict.reason]}</p> : null}
              <div className="flex flex-wrap items-end gap-2">
                <button type="button" className="min-h-11 rounded-lg border border-border px-3" onClick={() => props.onShow(group.id)}>{t.show}</button>
                {verdict.state === "choose" ? (
                  <label className="flex flex-col text-xs">{t.pick}
                    <Select aria-label={`${t.pick} ${index + 1}`} value={NONE} onValueChange={value => { if (value !== NONE) props.onChoose(group.id, value); }}
                      options={[{ value: NONE, label: t.pick }, ...verdict.candidates.map(code => ({ value: code, label: code }))]} />
                  </label>
                ) : null}
                {verdict.state === "ready" ? (
                  <>
                    <button type="button" className="min-h-11 rounded-lg border border-border px-3" onClick={() => props.onPropose(group.id)}>{t.propose}</button>
                    <button type="button" className="min-h-11 rounded-lg border border-border px-3" onClick={() => props.onFlip(group.id, "mirror")}>{t.mirror}</button>
                    <button type="button" className="min-h-11 rounded-lg border border-border px-3" onClick={() => props.onFlip(group.id, "swapRows")}>{t.swap}</button>
                    <button type="button" className="min-h-11 rounded-lg bg-primary px-3 text-primary-foreground disabled:opacity-50" disabled={!proposed} data-confirm-group onClick={() => props.onConfirm(group.id)}>{t.confirm}</button>
                  </>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
