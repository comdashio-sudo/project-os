// Owner 2026-12-23 («عند الضغط خارج الفلتر يغلق الفلتر … لكامل الصفحات»): one behaviour for everything that opens over or above a page — a filter's list, a
// menu, a folded filter panel. It closes when the person presses anywhere outside it, or presses Escape (the focus then goes back to its button). What was
// chosen stays: closing never clears a filter. The lists built on Radix (Select, SearchCombobox, dialogs, sheets) already do this by themselves; this hook
// gives the same to the hand-made ones, and never mistakes a press inside a Radix list opened FROM the panel for a press outside it.
import { useEffect, useRef, type RefObject } from "react";

const LAYERS = "[data-radix-popper-content-wrapper],[data-radix-focus-guard],[role=dialog],[role=alertdialog]";
/** A Radix list that is open switches the page's pointer off until it closes; that press belongs to the list. */
const layerIsOpen = () => document.body.style.pointerEvents === "none";

export function useDismiss(ref: RefObject<HTMLElement | null>, open: boolean, onDismiss: () => void, { inline = false }: {
  /** the panel is part of the page (closing it moves what is under it): wait until the press has reached what was pressed, and let the keyboard leave it open */
  inline?: boolean;
} = {}) {
  const dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;
  useEffect(() => {
    if (!open) return;
    let layerAtPress = false; let timer: ReturnType<typeof setTimeout> | undefined;
    const outside = (event: Event) => {
      const root = ref.current;
      if (!root || event.composedPath().includes(root)) return false;
      const target = event.target;
      if (!(target instanceof Element)) return true;
      const layer = target.closest(LAYERS);
      return !layer || layer.contains(root);
    };
    const close = () => dismiss.current();
    const onDown = (event: PointerEvent) => {
      layerAtPress = layerIsOpen();
      // a finger may be starting to scroll: it counts when it is lifted (a scroll cancels the press)
      if (inline || event.pointerType === "touch") return;
      if (!layerAtPress && outside(event)) close();
    };
    const onUp = (event: PointerEvent) => {
      if (!inline && event.pointerType !== "touch") return;
      if (layerAtPress || !outside(event)) return;
      if (inline) timer = setTimeout(close, 250); else close();
    };
    const onFocus = (event: FocusEvent) => { if (!inline && !layerIsOpen() && outside(event)) close(); };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || layerIsOpen()) return;
      const hadFocus = ref.current?.contains(document.activeElement);
      close();
      if (hadFocus) ref.current?.querySelector<HTMLElement>("[aria-expanded],summary")?.focus();
    };
    document.addEventListener("pointerdown", onDown, true);
    document.addEventListener("pointerup", onUp, true);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("keydown", onKey);
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("pointerdown", onDown, true);
      document.removeEventListener("pointerup", onUp, true);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, inline, ref]);
}

/** A laptop-wide screen, where the filter panels stand open as part of the page. */
export const isLaptop = () => { try { return window.matchMedia("(min-width: 1024px)").matches; } catch { return false; } };
