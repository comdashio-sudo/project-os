import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

/** A box to draw a signature in with a finger, a pen or the mouse. `onSave` gets a transparent PNG data URL of what was drawn; nothing is sent from here. */
export function SignaturePad({ clearLabel, saveLabel, emptyLabel, label, onSave, busy = false }: { clearLabel: string; saveLabel: string; emptyLabel: string; label: string; onSave: (dataUrl: string) => void; busy?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [inked, setInked] = useState(false);
  const [note, setNote] = useState(false);

  useEffect(() => {
    const element = canvas.current; const context = element?.getContext("2d");
    if (!element || !context) return;
    context.lineWidth = 3; context.lineCap = "round"; context.lineJoin = "round"; context.strokeStyle = "#111";
  }, []);

  const point = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const element = canvas.current!; const box = element.getBoundingClientRect();
    return { x: ((event.clientX - box.left) / box.width) * element.width, y: ((event.clientY - box.top) / box.height) * element.height };
  };
  const down = (event: React.PointerEvent<HTMLCanvasElement>) => {
    event.currentTarget.setPointerCapture?.(event.pointerId);
    drawing.current = true; setInked(true); setNote(false);
    const context = canvas.current?.getContext("2d"); if (!context) return;
    const { x, y } = point(event);
    context.beginPath(); context.moveTo(x, y); context.lineTo(x + 0.01, y); context.stroke();
  };
  const move = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const context = canvas.current?.getContext("2d"); if (!context) return;
    const { x, y } = point(event); context.lineTo(x, y); context.stroke();
  };
  const up = () => { drawing.current = false; };
  const clear = () => { const element = canvas.current; element?.getContext("2d")?.clearRect(0, 0, element.width, element.height); setInked(false); setNote(false); };
  const save = () => { if (!inked || !canvas.current) { setNote(true); return; } onSave(canvas.current.toDataURL("image/png")); };

  return <div className="space-y-2" data-signature-pad>
    <canvas ref={canvas} width={600} height={200} role="img" aria-label={label} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
      className="h-40 w-full touch-none rounded-lg border border-dashed border-border bg-white" />
    {note ? <p role="alert" className="text-sm text-destructive">{emptyLabel}</p> : null}
    <div className="flex flex-wrap gap-2">
      <Button type="button" className="min-h-11" disabled={busy} onClick={save}>{saveLabel}</Button>
      <Button type="button" variant="ghost" className="min-h-11" onClick={clear}>{clearLabel}</Button>
    </div>
  </div>;
}
