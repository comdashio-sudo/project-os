// Visitor measurement for the store (coordinator, 2026-12-23, after the owner asked for a full critique: nobody could say how many visitors came from TikTok
// or Instagram, or where they left). Vercel Web Analytics on the project's own plan: no cookies, no personal data, nothing paid. Its script is served by
// Vercel at /_vercel/insights/script.js on the site's own address (so the page's "script-src 'self'" allows it) and counts each page view with its path,
// its referrer and its utm_* parameters (any other query and the fragment are cut off by beforeSend: they can hold a token), and each change of page in the single-page app. On top of that, a press of any store button that already carries
// a data-cta name (hero-trial, try-tool, subscribe, lead-submit, contact-tiktok, …) is sent as one event with that name and the page's path, nothing else:
// never a name, a phone, an e-mail, a query string or anything typed.
declare global {
  interface Window { va?: (...args: unknown[]) => void; vaq?: unknown[][] }
}

const SCRIPT = "/_vercel/insights/script.js";
/** One click listener per document, however often the measurement is started. */
const listening = new WeakSet<Document>();

/** A button's data-cta name kept to letters, digits and dashes, so nothing typed can ride along. */
export function ctaName(raw: string | null | undefined): string | null {
  const name = (raw ?? "").trim();
  return /^[a-z0-9-]{1,40}$/i.test(name) ? name.toLowerCase() : null;
}

/** What a page view or event may carry of the address: the origin and path, and the utm_* parameters only. A query string or a fragment can hold a secret
 * (an invitation's ?token=, a sign-in ?code=, Supabase's #access_token, a delivery link) and Vercel's script sends the whole address by default. */
export function redactUrl(raw: string): string {
  try {
    const url = new URL(raw);
    const kept = new URLSearchParams();
    url.searchParams.forEach((value, key) => { if (/^utm_(source|medium|campaign|term|content)$/.test(key) && /^[\w.-]{1,60}$/.test(value)) kept.set(key, value); });
    const query = kept.toString();
    return `${url.origin}${url.pathname}${query ? `?${query}` : ""}`;
  } catch { return ""; }
}
/** Vercel's beforeSend hook: every event leaves with the redacted address; one whose address cannot be read is dropped. */
export function beforeSend<T extends { url: string }>(event: T): T | null {
  const url = redactUrl(event.url);
  return url ? { ...event, url } : null;
}

/** Vercel serves the counting script only on its own deployments: the live address and *.vercel.app previews. Anywhere else (the production build
 * on a CI runner at 127.0.0.1, a local server) the path answers with the app's HTML and the browser logs a refused script, which the UI audit counts
 * as a hard error (2026-12-23: that stopped two release runs on main). */
export const COUNTED_HOSTS = /^(?:dashio\.tasleemsa\.com|[a-z0-9-]+\.vercel\.app)$/i;
export const countsOn = (hostname: string) => COUNTED_HOSTS.test(hostname);

/** Starts the measurement once, on the live site only. `on` and `doc`/`win` are injected by the tests. */
export function installVisitStats(options: { on?: boolean; doc?: Document; win?: Window } = {}): boolean {
  const doc = options.doc ?? document;
  const win = options.win ?? window;
  const on = options.on ?? (import.meta.env.PROD && countsOn(win.location.hostname));
  if (!on || win.va) return false;
  win.va = (...args: unknown[]) => { (win.vaq = win.vaq ?? []).push(args); };
  win.va("beforeSend", beforeSend); // first in the queue, so it applies to the first page view too
  const script = doc.createElement("script");
  script.defer = true;
  script.src = SCRIPT;
  doc.head.appendChild(script);
  if (listening.has(doc)) return true;
  listening.add(doc);
  doc.addEventListener("click", event => {
    const target = event.target as Element | null;
    const button = target && typeof target.closest === "function" ? target.closest("[data-cta]") : null;
    const name = ctaName(button?.getAttribute("data-cta"));
    if (name) win.va?.("event", { name: "cta", data: { cta: name, path: win.location.pathname.slice(0, 120) } });
  }, { capture: true });
  return true;
}
