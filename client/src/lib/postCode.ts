import { POST_CODE_HEADER, postCodeOf, validPostCode } from "@shared/postCode";

// The post a visitor came from, kept for this tab only (sessionStorage: gone when the tab closes, no cookie), because the visit goes on through other pages
// and full page loads before the request or the payment. It leaves the browser only with what the visitor sends himself: a request form or a card payment.
const KEY = "dashio-post";

/** Notes the code of the address the visitor arrived on; a later post replaces it, and an address without one leaves it as it is.
 * Our own free pages (fr-) never replace the post that brought him. */
export function keepPostCode(search: string = window.location.search): void {
  try { const code = postCodeOf(search); if (code && !(code.startsWith("fr-") && keptPostCode())) sessionStorage.setItem(KEY, code); } catch { /* a browser that keeps nothing: the request goes without a code */ }
}
export function keptPostCode(): string | null {
  try { return validPostCode(sessionStorage.getItem(KEY)); } catch { return null; }
}

/** The forms a visitor sends to the owner; no other call to the server carries the code. */
const REQUESTS = new Set(["storeCommerce.lead", "storeCommerce.companyQuote"]);
export function postCodeHeaders(paths: string[]): Record<string, string> {
  const code = paths.some(path => REQUESTS.has(path)) ? keptPostCode() : null;
  return code ? { [POST_CODE_HEADER]: code } : {};
}

/** Moyasar's form settings with the code beside the intent's id in the payment's metadata, so a paid order names its post in the payment's own record. */
export function withPostCode<T extends { metadata: Record<string, string> }>(form: T): T {
  const code = keptPostCode();
  return code ? { ...form, metadata: { ...form.metadata, post: code } } : form;
}
