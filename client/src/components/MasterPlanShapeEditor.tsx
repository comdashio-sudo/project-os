// Q-83 (1): correcting where villas sit on the drawing, by hand, before the layout is saved. The panel under the map:
// - with one villa chosen: «move here» (the next tap on the map puts its centre there), «move a corner» (the next tap moves its nearest corner there),
//   and four nudge arrows;
// - the chosen villa's block: shift it with the same arrows, grow or shrink it about its centre;
// - Q-83 (5): «merge with a villa» (the next tap names the shape to join; the merged outline keeps the linked villa's shape) and «split here» (the next
//   tap cuts the villa straight across its long side; the larger piece keeps the link, the smaller is a new unlinked shape);
// - «undo» (also Ctrl+Z), back to the drawing as read;
// - «needs review»: villas that overlap a neighbour, whose area is far from the typical villa's, or whose number was unclear; a tap goes to the villa.
// Nothing reaches the server until «save layout»; that save writes one audit row naming the villas that moved.
import React, { useEffect } from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import type { FlaggedShape, ReviewFlag } from "@/lib/dxf/shapeEdit";

export type ShapeTool = "move" | "corner" | "merge" | "split" | null;
/** Q-83 (5): why a merge or a split was not made, said under the tools until the next one. */
export type TopologyNotice = "SAME_SHAPE" | "BOTH_LINKED" | "NOT_TOUCHING" | "NOT_ONE_OUTLINE" | "CUT_MISSES" | "CUT_BENT_OUTLINE" | "CUT_TOO_THIN" | "NO_SHAPE" | "merged" | "split";
export type Direction = "up" | "down" | "left" | "right";

const TEXT = {
  ar: { title: "تصحيح مواقع الفلل", intro: "اختر فيلا على الرسم ثم صحّح مكانها. لا يُحفظ شيء حتى «حفظ التخطيط».", choose: "اختر فيلا على الرسم أولًا.", chosen: (name: string) => `الفيلا المختارة: ${name}`, move: "انقلها إلى نقرة", corner: "حرّك أقرب زاوية إلى نقرة", cancel: "إلغاء الأداة", moveHint: "انقر على الرسم حيث يجب أن يكون مركز الفيلا.", cornerHint: "انقر على الرسم حيث يجب أن تكون الزاوية؛ تتحرك أقرب زاوية إليها.", villa: "الفيلا", block: "البلوك كله", up: "أعلى", down: "أسفل", left: "يسار", right: "يمين", grow: "تكبير البلوك 2%", shrink: "تصغير البلوك 2%", undo: "تراجع", undone: (n: number) => (n ? `${n} تعديل يمكن التراجع عنه` : "لا تعديلات بعد"), review: (n: number) => `تحتاج مراجعة (${n})`, reviewNone: "لا فيلا تحتاج مراجعة: لا تراكب، ولا مساحة شاذة، ولا رقم غير محسوم.", more: (n: number) => `و${n} أخرى`, flag: { overlap: "تتراكب مع جارتها", area_small: "أصغر من نصف الفيلا المعتادة", area_large: "أكبر من ضعف الفيلا المعتادة", number_unclear: "رقمها غير محسوم" } as Record<ReviewFlag, string>, noBlock: "لا بلوك لهذه الفيلا", merge: "ادمجها مع فيلا", split: "اقسمها عند نقرة", mergeHint: "انقر الشكل الذي يُدمج معها. يبقى ربط الفيلا المربوطة منهما.", splitHint: "انقر حيث يمر خط القسمة؛ تُقسم الفيلا عرضيًا عبر ضلعها الطويل. الجزء الأكبر يبقى مربوطًا والأصغر شكل جديد غير مربوط.", notice: { SAME_SHAPE: "انقر شكلًا آخر غير الفيلا المختارة.", BOTH_LINKED: "الشكلان مربوطان بفيلتين مختلفتين: افصل ربط إحداهما أولًا ثم ادمج.", NOT_TOUCHING: "الشكلان لا يتلامسان بجدار ولا يتراكبان، فلا يُدمجان.", NOT_ONE_OUTLINE: "تعذّر رسم حدّ واحد للشكلين؛ لم يتغير شيء.", CUT_MISSES: "خط القسمة لا يقطع الفيلا؛ انقر داخلها.", CUT_BENT_OUTLINE: "الفيلا منكسرة الحدّ والخط يقطعها أكثر من مرتين؛ لم تُقسم.", CUT_TOO_THIN: "النقرة قريبة جدًا من طرف الفيلا فيبقى شريط رفيع؛ انقر أبعد عن الطرف.", NO_SHAPE: "لا شكل عند النقرة.", merged: "دُمج الشكلان في فيلا واحدة. «تراجع» يعيدهما.", split: "قُسمت الفيلا إلى شكلين؛ الجديد غير مربوط في القائمة. «تراجع» يعيدها." } as Record<TopologyNotice, string> },
  en: { title: "Correct villa positions", intro: "Choose a villa on the drawing, then correct where it sits. Nothing is saved until «Save layout».", choose: "Choose a villa on the drawing first.", chosen: (name: string) => `Chosen villa: ${name}`, move: "Move it to a tap", corner: "Move the nearest corner to a tap", cancel: "Cancel the tool", moveHint: "Tap the drawing where the villa's centre should be.", cornerHint: "Tap the drawing where the corner should be; the nearest corner moves there.", villa: "Villa", block: "Whole block", up: "Up", down: "Down", left: "Left", right: "Right", grow: "Grow the block 2%", shrink: "Shrink the block 2%", undo: "Undo", undone: (n: number) => (n ? `${n} edit(s) can be undone` : "No edits yet"), review: (n: number) => `Needs review (${n})`, reviewNone: "No villa needs review: no overlap, no odd area, no unclear number.", more: (n: number) => `and ${n} more`, flag: { overlap: "Overlaps its neighbour", area_small: "Under half a typical villa", area_large: "Over twice a typical villa", number_unclear: "Its number is unclear" } as Record<ReviewFlag, string>, noBlock: "This villa is in no block", merge: "Merge with a villa", split: "Split at a tap", mergeHint: "Tap the shape to merge with it. The link of whichever is linked stays.", splitHint: "Tap where the cut should run; the villa is cut straight across its long side. The larger piece stays linked, the smaller is a new unlinked shape.", notice: { SAME_SHAPE: "Tap a shape other than the chosen villa.", BOTH_LINKED: "Both shapes are linked to different villas: unlink one first, then merge.", NOT_TOUCHING: "The shapes neither share a wall nor overlap, so they are not merged.", NOT_ONE_OUTLINE: "One outline could not be drawn for both shapes; nothing changed.", CUT_MISSES: "The cut does not cross the villa; tap inside it.", CUT_BENT_OUTLINE: "The villa's outline is bent and the cut crosses it more than twice; it was not split.", CUT_TOO_THIN: "The tap is too close to the villa's end and would leave a sliver; tap further in.", NO_SHAPE: "No shape at the tap.", merged: "The two shapes are merged into one villa. «Undo» brings them back.", split: "The villa is split in two; the new shape is unlinked in the list. «Undo» brings it back." } as Record<TopologyNotice, string> },
  ur: { title: "ولاز کی جگہ درست کریں", intro: "ڈرائنگ پر ایک ولا منتخب کریں، پھر اس کی جگہ درست کریں۔ «خاکہ محفوظ کریں» تک کچھ محفوظ نہیں ہوتا۔", choose: "پہلے ڈرائنگ پر ایک ولا منتخب کریں۔", chosen: (name: string) => `منتخب ولا: ${name}`, move: "اسے ٹیپ کی جگہ لے جائیں", corner: "قریب ترین کونا ٹیپ کی جگہ لے جائیں", cancel: "ٹول منسوخ کریں", moveHint: "ڈرائنگ پر وہاں ٹیپ کریں جہاں ولا کا مرکز ہونا چاہیے۔", cornerHint: "ڈرائنگ پر وہاں ٹیپ کریں جہاں کونا ہونا چاہیے؛ قریب ترین کونا وہاں جائے گا۔", villa: "ولا", block: "پورا بلاک", up: "اوپر", down: "نیچے", left: "بائیں", right: "دائیں", grow: "بلاک 2% بڑا کریں", shrink: "بلاک 2% چھوٹا کریں", undo: "واپس کریں", undone: (n: number) => (n ? `${n} ترمیم واپس ہو سکتی ہے` : "ابھی کوئی ترمیم نہیں"), review: (n: number) => `جائزہ درکار (${n})`, reviewNone: "کسی ولا کو جائزے کی ضرورت نہیں: نہ اوورلیپ، نہ غیر معمولی رقبہ، نہ غیر واضح نمبر۔", more: (n: number) => `اور ${n} مزید`, flag: { overlap: "پڑوسی پر چڑھی ہوئی", area_small: "عام ولا کے نصف سے کم", area_large: "عام ولا کے دوگنا سے زیادہ", number_unclear: "اس کا نمبر غیر واضح ہے" } as Record<ReviewFlag, string>, noBlock: "یہ ولا کسی بلاک میں نہیں", merge: "کسی ولا کے ساتھ ملائیں", split: "ٹیپ پر تقسیم کریں", mergeHint: "جس شکل کو ملانا ہے اسے ٹیپ کریں۔ جو ولا لنک ہے اس کا لنک باقی رہتا ہے۔", splitHint: "جہاں تقسیم کی لکیر گزرنی ہے وہاں ٹیپ کریں؛ ولا اپنی لمبی سمت کے آر پار کٹتی ہے۔ بڑا حصہ لنک رہتا ہے، چھوٹا نئی غیر لنک شکل ہے۔", notice: { SAME_SHAPE: "منتخب ولا کے علاوہ کوئی اور شکل ٹیپ کریں۔", BOTH_LINKED: "دونوں شکلیں مختلف ولاز سے لنک ہیں: پہلے ایک کا لنک ہٹائیں، پھر ملائیں۔", NOT_TOUCHING: "شکلیں نہ دیوار میں شریک ہیں نہ ایک دوسرے پر ہیں، اس لیے نہیں ملائی گئیں۔", NOT_ONE_OUTLINE: "دونوں شکلوں کی ایک حد نہیں بن سکی؛ کچھ نہیں بدلا۔", CUT_MISSES: "تقسیم کی لکیر ولا کو نہیں کاٹتی؛ اس کے اندر ٹیپ کریں۔", CUT_BENT_OUTLINE: "ولا کی حد مڑی ہوئی ہے اور لکیر اسے دو سے زیادہ بار کاٹتی ہے؛ تقسیم نہیں ہوئی۔", CUT_TOO_THIN: "ٹیپ ولا کے سرے کے بہت قریب ہے اور پتلی پٹی بچے گی؛ ذرا اندر ٹیپ کریں۔", NO_SHAPE: "ٹیپ پر کوئی شکل نہیں۔", merged: "دونوں شکلیں ایک ولا میں مل گئیں۔ «واپس کریں» انہیں لوٹا دیتا ہے۔", split: "ولا دو شکلوں میں تقسیم ہو گئی؛ نئی شکل فہرست میں غیر لنک ہے۔ «واپس کریں» اسے لوٹا دیتا ہے۔" } as Record<TopologyNotice, string> },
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
  notice?: TopologyNotice | null;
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
        <button type="button" className={button} disabled={!props.chosenName} aria-pressed={props.tool === "merge"} data-shape-tool="merge" onClick={() => props.onTool(props.tool === "merge" ? null : "merge")}>{t.merge}</button>
        <button type="button" className={button} disabled={!props.chosenName} aria-pressed={props.tool === "split"} data-shape-tool="split" onClick={() => props.onTool(props.tool === "split" ? null : "split")}>{t.split}</button>
        {props.tool ? <button type="button" className={button} onClick={() => props.onTool(null)}>{t.cancel}</button> : null}
      </div>
      {props.tool ? <p role="status" className="rounded-lg bg-info-soft p-2 text-sm text-info-soft-foreground">{({ move: t.moveHint, corner: t.cornerHint, merge: t.mergeHint, split: t.splitHint } as const)[props.tool]}</p> : null}
      {props.notice ? <p role={props.notice === "merged" || props.notice === "split" ? "status" : "alert"} data-topology-notice={props.notice} className={`rounded-lg p-2 text-sm ${props.notice === "merged" || props.notice === "split" ? "bg-success-soft text-success-soft-foreground" : "bg-warning-soft text-warning-soft-foreground"}`}>{t.notice[props.notice]}</p> : null}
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
