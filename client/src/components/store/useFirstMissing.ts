import { useEffect, useRef } from "react";

/**
 * The store's request forms (a service, a contact, a company's quote) have their button under the fields, so on a phone the words beside a missing field are
 * above the screen and the press looks dead (seen on the live store at 360 px, 2026-12-25). Put the returned ref on the form and give it the form's errors:
 * after every refused press the first field marked wrong comes to the middle of the screen with the cursor in it. `errors` must be a new object on each press.
 */
export function useFirstMissing(errors: object) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const missing = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    if (!missing) return;
    missing.scrollIntoView?.({ block: "center" });
    missing.focus({ preventScroll: true });
  }, [errors]);
  return form;
}
