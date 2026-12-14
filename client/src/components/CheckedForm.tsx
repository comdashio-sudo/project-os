import React from "react";
import { AlertCircle } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { formFieldProblems } from "@/lib/formValidation";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { projectErrorCode } from "@/lib/errorCode";
import { pickLanguage } from "@/lib/language";

// A form that checks itself in the person's language instead of the browser (whose messages are English and cannot say what is wrong):
// noValidate, then on submit every field is checked by the shared rules (client/src/lib/formValidation.ts: required, minimum length, number
// range, date, e-mail). If anything is wrong nothing is submitted:
//   - each wrong field is marked (aria-invalid) and gets its message right under it, linked by aria-describedby (the field's own hint stays);
//   - the first wrong field gets the focus;
//   - a summary at the top lists each field by its label; a click on a line goes to its field.
// A field's message goes as soon as its value is right; the summary follows. Work order 21 / D-63 put the forms behind it.
// One line that counts the wrong fields (the messages themselves are under the fields). Arabic counts 1, 2, 3–10 and 11+ differently.
const summary = {
  ar: (n: number) => (n === 1 ? "صحّح حقلًا واحدًا ثم أعد الإرسال." : n === 2 ? "صحّح حقلين ثم أعد الإرسال." : n <= 10 ? `صحّح ${n} حقول ثم أعد الإرسال.` : `صحّح ${n} حقلًا ثم أعد الإرسال.`),
  en: (n: number) => (n === 1 ? "Correct 1 field, then send again." : `Correct ${n} fields, then send again.`),
  ur: (n: number) => (n === 1 ? "1 خانہ درست کریں، پھر دوبارہ بھیجیں۔" : `${n} خانے درست کریں، پھر دوبارہ بھیجیں۔`),
};

/**
 * A long form keeps, under the count, the list of its wrong fields as links to them: past this many checkable fields a wrong field can sit
 * outside the screen (on a 390px phone about six fields fill it). A shorter form has only the count: its messages are all in view.
 */
export const LONG_FORM_FIELDS = 6;
const CHECKABLE = 'input:not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]), select, textarea';

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
type Problem = { element: Field; label: string; message: string };

let generatedIds = 0;

/** A label's own words, without the text of the controls inside it (a wrapped list would add its options or its current choice). */
function labelText(label: HTMLLabelElement | undefined): string {
  if (!label) return "";
  const clone = label.cloneNode(true) as HTMLElement;
  for (const control of Array.from(clone.querySelectorAll("select, button, input, textarea, [role=combobox], [data-checked-error]"))) control.remove();
  return clone.textContent?.trim() ?? "";
}

/** The name a person sees for a field: its label, else its aria-label, else its placeholder. A design-system list's hidden value copy (data-list-for) is named by its list. */
function fieldName(element: Field): string {
  const list = element.dataset.listFor ? document.getElementById(element.dataset.listFor) as HTMLButtonElement | null : null;
  if (list) return labelText(list.labels?.[0]) || list.getAttribute("aria-label") || "";
  const label = labelText(element.labels?.[0]);
  return label || element.getAttribute("aria-label") || ("placeholder" in element ? element.placeholder : "") || "";
}

const errorIdOf = (element: Field) => `${element.id}-checked-error`;

/** Removes a field's mark, its message and the message's id from aria-describedby (whatever was there before stays). */
function clearField(element: Field) {
  if (!element.hasAttribute("data-checked-invalid")) return;
  const errorId = errorIdOf(element);
  element.removeAttribute("aria-invalid");
  element.removeAttribute("data-checked-invalid");
  const rest = (element.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(token => token && token !== errorId);
  if (rest.length) element.setAttribute("aria-describedby", rest.join(" ")); else element.removeAttribute("aria-describedby");
  element.ownerDocument.getElementById(errorId)?.remove();
  const spanned = element.ownerDocument.querySelector<HTMLElement>(`[data-checked-span="${errorId}"]`);
  if (spanned) { spanned.style.gridColumn = ""; spanned.removeAttribute("data-checked-span"); }
}

/** Marks a field and writes its message right under it. */
function markField(element: Field, message: string) {
  if (!element.id) element.id = `checked-field-${++generatedIds}`;
  const errorId = errorIdOf(element);
  element.setAttribute("aria-invalid", "true");
  element.setAttribute("data-checked-invalid", "");
  const tokens = (element.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  if (!tokens.includes(errorId)) element.setAttribute("aria-describedby", [...tokens, errorId].join(" "));
  let note = element.ownerDocument.getElementById(errorId);
  if (!note) {
    note = element.ownerDocument.createElement("p");
    note.id = errorId;
    note.setAttribute("data-checked-error", "");
    note.className = "mt-1 mb-4 basis-full text-sm font-medium text-destructive";
    // under the control: after it (or after the design-system list button a hidden value copy stands for); when the control sits in a row
    // that does not wrap (a value beside its currency, a box beside its button), after that row, so the message is under it and not beside it
    let anchor: Element = (element.dataset.listFor ? element.ownerDocument.getElementById(element.dataset.listFor) : null) ?? element;
    const row = anchor.parentElement;
    const view = element.ownerDocument.defaultView;
    if (row && view && !row.matches("form") && row.closest("form")) {
      const style = view.getComputedStyle(row);
      const rowOfFlex = style.display.includes("flex") && style.flexDirection.startsWith("row") && style.flexWrap === "nowrap";
      if (rowOfFlex) anchor = row;
    }
    // In a grid of several columns the field and its message would be two cells: the message would land in the next column, or a row
    // apart from its field. While it is wrong, the field and its message each take the whole row instead, one under the other.
    const cell = anchor.parentElement;
    if (cell && view && view.getComputedStyle(cell).display.includes("grid") && view.getComputedStyle(cell).gridTemplateColumns.trim().split(/\s+/).length > 1) {
      (anchor as HTMLElement).style.gridColumn = "1 / -1";
      (anchor as HTMLElement).setAttribute("data-checked-span", errorId);
      note.style.gridColumn = "1 / -1";
    }
    anchor.insertAdjacentElement("afterend", note);
  }
  note.textContent = message;
  if (note.previousElementSibling) snugUnder(note, note.previousElementSibling);
}

/**
 * The message sits close under its field and well apart from the next one: about 4px above it and at least 16px below it, whatever gap
 * or spacing the form's own layout puts between its children (measured, so a grid gap or space-y is absorbed). A layout engine is needed:
 * where nothing is laid out (a test DOM) the classes alone apply.
 */
function snugUnder(note: HTMLElement, above: Element) {
  const view = note.ownerDocument.defaultView;
  if (!view) return;
  note.style.marginTop = ""; note.style.marginBottom = "";
  const noteBox = note.getBoundingClientRect();
  if (!noteBox.height) return;
  const style = view.getComputedStyle(note);
  const gapAbove = noteBox.top - above.getBoundingClientRect().bottom;
  if (gapAbove > 6) note.style.marginTop = `${parseFloat(style.marginTop || "0") - (gapAbove - 4)}px`;
  const next = note.nextElementSibling;
  if (!next) return;
  const gapBelow = next.getBoundingClientRect().top - note.getBoundingClientRect().bottom;
  if (gapBelow >= -1 && gapBelow < 16) note.style.marginBottom = `${parseFloat(style.marginBottom || "0") + (16 - gapBelow)}px`;
}

/** A message whose field has left the form (a field shown only under a condition) goes with it. */
function dropOrphans(form: HTMLFormElement) {
  for (const note of Array.from(form.querySelectorAll<HTMLElement>("[data-checked-error]"))) {
    const id = note.id.replace(/-checked-error$/, "");
    if (!form.ownerDocument.getElementById(id) || !form.contains(form.ownerDocument.getElementById(id))) note.remove();
  }
}

/** The code a server refusal carries, read as the field it is about when the error names none (the zod path in `data.field` is tried first). */
const CODE_FIELDS: Array<[RegExp, string[]]> = [
  [/EMAIL/, ["email"]], [/PASSWORD/, ["password"]], [/(OTP|MFA|CODE_(INVALID|EXPIRED|WRONG))/, ["code", "otp", "token"]],
  [/(MEMBER_ALREADY|INVITATION)/, ["email"]], [/SLUG/, ["slug"]],
  [/NUMBER_EXISTS/, ["number", "employeeNumber", "reportNumber", "invoiceNumber"]], [/(CODE_EXISTS|DUPLICATE|NAME_TAKEN|EXISTS)/, ["code", "name", "number"]],
];

type ServerErrorShape = { data?: { field?: unknown } } | null;

/** The form control a server refusal is about: by the field path the server named (last segment), else by the error's code; null when none matches. */
export function fieldForServerError(form: HTMLFormElement, error: unknown): Field | null {
  const controls = Array.from(form.querySelectorAll<Field>(CHECKABLE));
  const byName = (name: string) => controls.find(control => control.name === name || control.id === name || control.id.endsWith(`-${name}`) || control.dataset.field === name);
  const path = (error as ServerErrorShape)?.data?.field;
  if (typeof path === "string" && path) {
    const hit = byName(path) ?? byName(path.split(".").pop() ?? "");
    if (hit) return hit;
  }
  const code = projectErrorCode(error);
  if (code) for (const [pattern, names] of CODE_FIELDS) if (pattern.test(code)) for (const name of names) { const hit = byName(name); if (hit) return hit; }
  return null;
}

/**
 * `serverError`: the error of the submit that just failed (a tRPC error). When it is about a field of this form the message is written right under
 * that field and the focus goes there; the values the person typed stay (nothing here resets the form). When it names no field it shows once, at the top
 * of the form, in the same alert place, so the screen keeps no second copy of it.
 */
export const CheckedForm = React.forwardRef<HTMLFormElement, React.FormHTMLAttributes<HTMLFormElement> & { serverError?: unknown }>(function CheckedForm({ onSubmit, onInput, onChange, children, serverError, ...rest }, ref) {
  const { language } = useLanguage();
  const [problems, setProblems] = React.useState<Problem[]>([]);
  const [long, setLong] = React.useState(false);
  const formRef = React.useRef<HTMLFormElement | null>(null);
  const setRefs = (node: HTMLFormElement | null) => { formRef.current = node; if (typeof ref === "function") ref(node); else if (ref) (ref as React.MutableRefObject<HTMLFormElement | null>).current = node; };
  const [general, setGeneral] = React.useState<string | null>(null);
  React.useEffect(() => {
    const form = formRef.current;
    if (!form) return;
    for (const marked of Array.from(form.querySelectorAll<Field>("[data-checked-invalid][data-server-error]"))) { clearField(marked); marked.removeAttribute("data-server-error"); }
    if (!serverError) { setGeneral(null); return; }
    const message = getLocalizedProjectError(serverError, language);
    const field = fieldForServerError(form, serverError);
    if (field) { setGeneral(null); markField(field, message); field.setAttribute("data-server-error", ""); field.focus(); } else setGeneral(message);
  }, [serverError, language]);
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    const form = event.currentTarget;
    for (const marked of Array.from(form.querySelectorAll<Field>("[data-checked-invalid]"))) clearField(marked);
    dropOrphans(form);
    const found = formFieldProblems(form, language);
    if (found.length) {
      event.preventDefault();
      for (const { element, message } of found) markField(element, message);
      setProblems(found.map(({ element, message }) => ({ element, label: fieldName(element), message })));
      setLong(form.querySelectorAll(CHECKABLE).length > LONG_FORM_FIELDS);
      found[0].element.focus();
      return;
    }
    setProblems([]);
    onSubmit?.(event);
  };
  // once a marked field is right, its message goes (a new problem only shows on the next submit)
  const recheck = (form: HTMLFormElement, target?: EventTarget) => {
    // typing in a field the server refused clears the server's message for it (the person is correcting it)
    if (target instanceof HTMLElement && target.hasAttribute("data-server-error")) { clearField(target as Field); target.removeAttribute("data-server-error"); }
    dropOrphans(form);
    if (!problems.length) return;
    const still = new Set(formFieldProblems(form, language).map(problem => problem.element));
    const left = problems.filter(problem => still.has(problem.element));
    for (const problem of problems) if (!still.has(problem.element)) clearField(problem.element);
    if (left.length !== problems.length) setProblems(left);
  };
  return (
    <form ref={setRefs} noValidate {...rest} onSubmit={submit}
      onInput={event => { recheck(event.currentTarget, event.target); onInput?.(event); }}
      onChange={event => { recheck(event.currentTarget, event.target); onChange?.(event); }}>
      {problems.length ? (
        <div role="alert" data-form-problems className="col-span-full mb-3 basis-full rounded-[var(--radius)] bg-danger-soft p-3 text-sm text-danger-soft-foreground">
          <p className="flex items-center gap-1.5 font-medium"><AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />{pickLanguage(language, summary)(problems.length)}</p>
          {long ? <ul className="mt-1">{problems.map((problem, index) => <li key={index}><button type="button" className="min-h-11 w-full text-start underline-offset-2 hover:underline md:min-h-8" onClick={() => problem.element.focus()}>{problem.label ? `${problem.label}: ` : ""}{problem.message}</button></li>)}</ul> : null}
        </div>
      ) : null}
      {general ? <div role="alert" data-form-server-error className="col-span-full mb-3 basis-full rounded-[var(--radius)] bg-danger-soft p-3 text-sm text-danger-soft-foreground"><p className="flex items-center gap-1.5 font-medium"><AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />{general}</p></div> : null}
      {children}
    </form>
  );
});
