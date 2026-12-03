// Q-83 (1): correcting where villas sit on the drawing, by hand, before the layout is saved. The panel under the map:
// - with one villa chosen: «move here» (the next tap on the map puts its centre there), «move a corner» (the next tap moves its nearest corner there),
//   and four nudge arrows;
// - the chosen villa's block: shift it with the same arrows, grow or shrink it about its centre;
// - «undo» (also Ctrl+Z), back to the drawing as read;
// - «needs review»: villas that overlap a neighbour, whose area is far from the typical villa's, or whose number was unclear; a tap goes to the villa.
// Nothing reaches the server until «save layout»; that save writes one audit row naming the villas that moved.
import React, { useEffect } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import type { FlaggedShape, ReviewFlag } from "@/lib/dxf/shapeEdit";

export type ShapeTool = "move" | "corner" | null;
export type Direction = "up" | "down" | "left" | "right";

const TEXT = {
  ar: { title: "تصحيح مواقع الفلل", intro: "اختر فيلا على الرسم ثم صحّح مكانها. لا يُحفظ شيء حتى «حفظ التخطيط».", choose: "اختر فيلا على الرسم أولًا.", chosen: (name: string) => `الفيلا المختارة: ${name}`, move: "انقلها إلى نقرة", corner: "حرّك أقرب زاوية إلى نقرة", cancel: "إلغاء الأداة", moveHint: "انقر على الرسم حيث يجب أن يكون مركز الفيلا.", cornerHint: "انقر على الرسم حيث يجب أن تكون الزاوية؛ تتحرك أقرب زاوية إليها.", villa: "الفيلا", block: "البلوك كله", up: "أعلى", down: "أسفل", left: "يسار", right: "يمين", grow: "تكبير البلوك 2%", shrink: "تصغير البلوك 2%", undo: "تراجع", undone: (n: number) => (n ? `${n} تعديل يمكن التراجع عنه` : "لا تعديلات بعد"), review: (n: number) => `تحتاج مراجعة (${n})`, reviewNone: "لا فيلا تحتاج مراجعة: لا تراكب، ولا مساحة شاذة، ولا رقم غير محسوم.", more: (n: number) => `و${n} أخرى`, flag: { overlap: "تتراكب مع جارتها", area_small: "أصغر من نصف الفيلا المعتادة", area_large: "أكبر من ضعف الفيلا المعتادة", number_unclear: "رقمها غير محسوم" } as Record<ReviewFlag, string>, noBlock: "لا بلوك لهذه الفيلا" },
  en: { title: "Correct villa positions", intro: "Choose a villa on the drawing, then correct where it sits. Nothing is saved until «Save layout».", choose: "Choose a villa on the drawing first.", chosen: (name: string) => `Chosen villa: ${name}`, move: "Move it to a tap", corner: "Move the nearest corner to a tap", cancel: "Cancel the tool", moveHint: "Tap the drawing where the villa's centre should be.", cornerHint: "Tap the drawing where the corner should be; the nearest corner moves there.", villa: "Villa", block: "Whole block", up: "Up", down: "Down", left: "Left", right: "Right", grow: "Grow the block 2%", shrink: "Shrink the block 2%", undo: "Undo", undone: (n: number) => (n ? `${n} edit(s) can be undone` : "No edits yet"), review: (n: number) => `Needs review (${n})`, reviewNone: "No villa needs review: no overlap, no odd area, no unclear number.", more: (n: number) => `and ${n} more`, flag: { overlap: "Overlaps its neighbour", area_small: "Under half a typical villa", area_large: "Over twice a typical villa", number_unclear: "Its number is unclear" } as Record<ReviewFlag, string>, noBlock: "This villa is in no block" },
  ur: { title: "ولاز کی جگہ درست کریں", intro: "ڈرائنگ پر ایک ولا منتخب کریں، پھر اس کی جگہ درست کریں۔ «خاکہ محفوظ کریں» تک کچھ محفوظ نہیں ہوتا۔", choose: "پہلے ڈرائنگ پر ایک ولا منتخب کریں۔", chosen: (name: string) => `منتخب ولا: ${name}`, move: "اسے ٹیپ کی جگہ لے جائیں", corner: "قریب ترین کونا ٹیپ کی جگہ لے جائیں", cancel: "ٹول منسوخ کریں", moveHint: "ڈرائنگ پر وہاں ٹیپ کریں جہاں ولا کا مرکز ہونا چاہیے۔", cornerHint: "ڈرائنگ پر وہاں ٹیپ کریں جہاں کونا ہونا چاہیے؛ قریب ترین کونا وہاں جائے گا۔", villa: "ولا", block: "پورا بلاک", up: "اوپر", down: "نیچے", left: "بائیں", right: "دائیں", grow: "بلاک 2% بڑا کریں", shrink: "بلاک 2% چھوٹا کریں", undo: "واپس کریں", undone: (n: number) => (n ? `${n} ترمیم واپس ہو سکتی ہے` : "ابھی کوئی ترمیم نہیں"), review: (n: number) => `جائزہ درکار (${n})`, reviewNone: "کسی ولا کو جائزے کی ضرورت نہیں: نہ اوورلیپ، نہ غیر معمولی رقبہ، نہ غیر واضح نمبر۔", more: (n: number) => `اور ${n} مزید`, flag: { overlap: "پڑوسی پر چڑھی ہوئی", area_small: "عام ولا کے نصف سے کم", area_large: "عام ولا کے دوگنا سے زیادہ", number_unclear: "اس کا نمبر غیر واضح ہے" } as Record<ReviewFlag, string>, noBlock: "یہ ولا کسی بلاک میں نہیں" },
};

const SHOWN = 30;

export function MasterPlanShapeEditor(props: {
  chosenName: string | null;
  tool: ShapeTool;
  onTool: (tool: ShapeTool) => void;
  onNudge: (direction: Direction, target: "villa" | "block") => void;
  onScaleBlock: (factor: number) => void;
  hasBlock: boolean;
  undoCount: number;
  onUndo: () => void;
  flagged: FlaggedShape[];
  nameOf: (polygonId: string) => string;
  onGo: (polygonId: string) => void;
}) {
  const { language } = useLanguage();
  const t = pickLanguage(language, TEXT);
  const { undoCount, onUndo } = props;
  useEffect(() => {
    if (!undoCount) return;
    const onKey = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && !(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)) { event.preventDefault(); onUndo(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undoCount, onUndo]);
  const button = "min-h-[44px] rounded-lg border border-border px-3 text-sm disabled:opacity-50";
  const arrows = (target: "villa" | "block", disabled: boolean) => (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={target === "villa" ? t.villa : t.block}>
      <span className="min-w-[5rem] text-sm font-medium">{target === "villa" ? t.villa : t.block}</span>
      {(["up", "down", "right", "left"] as const).map(direction => (
        <button key={direction} type="button" className={button} disabled={disabled} data-nudge={`${target}-${direction}`} onClick={() => props.onNudge(direction, target)}>{t[direction]}</button>
      ))}
    </div>
  );
  const shown = props.flagged.slice(0, SHOWN);
  return (
    <section aria-labelledby="mp-shape-editor-title" data-shape-editor className="space-y-3 rounded-xl border border-border p-4">
      <div>
        <h4 id="mp-shape-editor-title" className="font-semibold">{t.title}</h4>
        <p className="text-sm text-muted-foreground">{t.intro}</p>
      </div>
      <p className="text-sm" data-chosen-villa>{props.chosenName ? t.chosen(props.chosenName) : t.choose}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={!props.chosenName} aria-pressed={props.tool === "move"} data-shape-tool="move" onClick={() => props.onTool(props.tool === "move" ? null : "move")}>{t.move}</button>
        <button type="button" className={button} disabled={!props.chosenName} aria-pressed={props.tool === "corner"} data-shape-tool="corner" onClick={() => props.onTool(props.tool === "corner" ? null : "corner")}>{t.corner}</button>
        {props.tool ? <button type="button" className={button} onClick={() => props.onTool(null)}>{t.cancel}</button> : null}
      </div>
      {props.tool ? <p role="status" className="rounded-lg bg-info-soft p-2 text-sm text-info-soft-foreground">{props.tool === "move" ? t.moveHint : t.cornerHint}</p> : null}
      {arrows("villa", !props.chosenName)}
      {arrows("block", !props.chosenName || !props.hasBlock)}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={button} disabled={!props.chosenName || !props.hasBlock} data-block-scale="grow" onClick={() => props.onScaleBlock(1.02)}>{t.grow}</button>
        <button type="button" className={button} disabled={!props.chosenName || !props.hasBlock} data-block-scale="shrink" onClick={() => props.onScaleBlock(1 / 1.02)}>{t.shrink}</button>
        {props.chosenName && !props.hasBlock ? <span className="text-xs text-muted-foreground">{t.noBlock}</span> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={button} disabled={!props.undoCount} data-undo onClick={props.onUndo}>{t.undo}</button>
        <span className="text-xs text-muted-foreground" data-undo-count={props.undoCount}>{t.undone(props.undoCount)}</span>
      </div>
      <div data-needs-review={props.flagged.length}>
        <h5 className="text-sm font-semibold">{t.review(props.flagged.length)}</h5>
        {props.flagged.length === 0 ? <p className="text-sm text-muted-foreground">{t.reviewNone}</p> : (
          <ul className="mt-2 flex flex-wrap gap-2">
            {shown.map(entry => (
              <li key={entry.polygonId}>
                <button type="button" className="min-h-[44px] rounded-lg border border-warning bg-warning-soft px-3 text-start text-sm text-warning-soft-foreground" data-review-villa={entry.polygonId} onClick={() => props.onGo(entry.polygonId)}>
                  <span className="font-medium">{props.nameOf(entry.polygonId)}</span>
                  <span className="block text-xs">{entry.flags.map(flag => t.flag[flag]).join(" · ")}</span>
                </button>
              </li>
            ))}
            {props.flagged.length > SHOWN ? <li className="self-center text-sm text-muted-foreground">{t.more(props.flagged.length - SHOWN)}</li> : null}
          </ul>
        )}
      </div>
    </section>
  );
}
