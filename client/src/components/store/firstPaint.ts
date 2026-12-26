import { useEffect } from "react";

/** The id of the store page drawn at build time (client/src/ssr/storeEntry.tsx, scripts/lib/storePages.mjs). */
export const FIRST_PAINT_ID = "store-first-paint";

const FIELDS = "input:not([name=website]):not([type=hidden]), textarea";
type Typed = { form: string; index: number; value: string; focused: boolean };

/** What a visitor typed into the drawn page's request forms before the live page took over (measured live 2026-12-26 on a strained phone: a name
 *  typed at 1.3 s was gone when the live page replaced the drawn one at 3.4 s). Only text the visitor typed: never a hidden or bot field. */
export function typedInDrawn(drawn: ParentNode): Typed[] {
  const typed: Typed[] = [];
  for (const form of Array.from(drawn.querySelectorAll<HTMLElement>("[data-lead-form]"))) {
    const key = form.getAttribute("data-lead-form") ?? "";
    Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(FIELDS)).forEach((field, index) => {
      if (field.value) typed.push({ form: key, index, value: field.value, focused: document.activeElement === field });
    });
  }
  return typed;
}

/** Writes the typed text into the live page's same form and field, the way typing would (React reads the input event), and only into an empty field. */
export function carryTyped(typed: Typed[], root: ParentNode = document): Typed[] {
  const left: Typed[] = [];
  for (const item of typed) {
    const form = Array.from(root.querySelectorAll<HTMLElement>("[data-lead-form]")).find(found => found.getAttribute("data-lead-form") === item.form);
    const field = form ? form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(FIELDS)[item.index] : undefined;
    if (!field) { left.push(item); continue; }
    if (field.value) continue;
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")?.set;
    setter ? setter.call(field, item.value) : (field.value = item.value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
    if (item.focused) field.focus({ preventScroll: true });
  }
  return left;
}

/** Once the live store page has drawn itself, the copy drawn at build time that covered it is taken away, keeping what the visitor typed in it. */
export function useDropFirstPaint() {
  useEffect(() => {
    const drawn = typeof document === "undefined" ? null : document.getElementById(FIRST_PAINT_ID);
    if (!drawn) return;
    const scroll = window.scrollY;
    let typed = typedInDrawn(drawn);
    drawn.remove();
    if (scroll) window.scrollTo(0, scroll); // the live page has the same shape, so the visitor stays where they were
    if (!typed.length) return;
    typed = carryTyped(typed);
    if (!typed.length) return;
    // a form the live page draws a moment later (its own lazy part) still gets the text, for a few seconds at most
    const watch = new MutationObserver(() => { typed = carryTyped(typed); if (!typed.length) watch.disconnect(); });
    watch.observe(document.body, { childList: true, subtree: true });
    const stop = window.setTimeout(() => watch.disconnect(), 5000);
    return () => { watch.disconnect(); window.clearTimeout(stop); };
  }, []);
}
