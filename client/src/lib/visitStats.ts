// Visitor measurement for the store (coordinator, 2026-12-23, after the owner asked for a full critique: nobody could say how many visitors came from TikTok
// or Instagram, or where they left). Vercel Web Analytics on the project's own plan: no cookies, no personal data, nothing paid. Its script is served by
// Vercel at /_vercel/insights/script.js on the site's own address (so the page's "script-src 'self'" allows it) and counts each page view with its path,
// its referrer and its utm_* parameters, and each change of page in the single-page app. On top of that, a press of any store button that already carries
// a data-cta name (hero-trial, try-tool, subscribe, lead-submit, contact-tiktok, …) is sent as one event with that name and the page's path, nothing else:
// never a name, a phone, an e-mail, a query string or anything typed.
declare global {
  interface Window { va?: (...args: unknown[]) => void; vaq?: unknown[][] }
}

const SCRIPT = "/_vercel/insights/script.js";

/** A button's data-cta name kept to letters, digits and dashes, so nothing typed can ride along. */
export function ctaName(raw: string | null | undefined): string | null {
  const name = (raw ?? "").trim();
  return /^[a-z0-9-]{1,40}$/i.test(name) ? name.toLowerCase() : null;
}

/** Starts the measurement once, on the live site only. `on` and `doc`/`win` are injected by the tests. */
export function installVisitStats(options: { on?: boolean; doc?: Document; win?: Window } = {}): boolean {
  const on = options.on ?? import.meta.env.PROD;
  const doc = options.doc ?? document;
  const win = options.win ?? window;
  if (!on || win.va) return false;
  win.va = (...args: unknown[]) => { (win.vaq = win.vaq ?? []).push(args); };
  const script = doc.createElement("script");
  script.defer = true;
  script.src = SCRIPT;
  doc.head.appendChild(script);
  doc.addEventListener("click", event => {
    const target = event.target as Element | null;
    const button = target && typeof target.closest === "function" ? target.closest("[data-cta]") : null;
    const name = ctaName(button?.getAttribute("data-cta"));
    if (name) win.va?.("event", { name: "cta", data: { cta: name, path: win.location.pathname.slice(0, 120) } });
  }, { capture: true });
  return true;
}
