// Which of our own posts a request or a card payment came from (coordinator, 2026-12-26, on the owner's Growth OS order): every post's link carries
// utm_source, utm_campaign and utm_content, and those three become one short code, such as «ig-mp-21» (Instagram, Menu Profit, post 21). The list of
// codes in use is kept with the marketing files, so a new post needs no release. A code says nothing about the person: only which post the link was in.
export const POST_CODE_HEADER = "x-dashio-post";
const SOURCES: Record<string, string> = { instagram: "ig", tiktok: "tt", youtube: "yt", x: "x", linkedin: "li", freelance: "fl", google: "gg", "free-tool": "fr" }; // free-tool: our own free pages, whose last line leads to a paid service (2026-12-30)
const SHAPE = new RegExp(`^(?:${Object.values(SOURCES).join("|")})-[a-z0-9]{1,20}(?:-[a-z0-9]{1,20}){0,4}$`);

/** The code as it may be written in a mail or on a payment, or null: anything else that arrives in its place is dropped, never repeated. */
export function validPostCode(raw: unknown): string | null {
  return typeof raw === "string" && raw.length <= 60 && SHAPE.test(raw) ? raw : null;
}

/** The code of an address's own utm_* tags. A post published under the old names has its name in utm_campaign alone («18-menu-profit» → «ig-18-menu-profit»). */
export function postCodeOf(search: string): string | null {
  const query = new URLSearchParams(search);
  const tag = (name: string) => (query.get(`utm_${name}`) ?? "").trim().toLowerCase();
  const source = Object.hasOwn(SOURCES, tag("source")) ? SOURCES[tag("source")] : null;
  return source ? validPostCode([source, tag("campaign"), tag("content")].filter(Boolean).join("-")) : null;
}
