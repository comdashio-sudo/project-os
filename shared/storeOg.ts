// The pictures a shared store link shows (scripts/make-store-og.mjs draws them; scripts/build-vercel.mjs puts each in its page's <head>). Each product's
// picture carries the search title of what its page opens (pageGate in shared/storeCatalog.ts), never of a part the page keeps closed (coordinator,
// 2026-12-26: Zero Data Entry's picture still said «from PDF and Word» while its page opens the e-invoice XML checker). The pictures are committed;
// client/public/store/og/titles.json records the title each was drawn with, and shared/storeOg.test.ts holds them to these words.
import { PAGE_GATE, pageGate } from "./storeCatalog";
import { STORE_SEO } from "./storeSeo";

export type OgJob = { file: string; title: string; line: string };
const head = (title: string) => title.split(" | ")[0];
const slug = (id: string) => id.toLowerCase().replace(/_/g, "-");
const GATES = new Set(Object.values(PAGE_GATE).map(page => page.gate));

export function ogJobs(): OgJob[] {
  return [
    { file: "store.png", title: "متجر DASHIO", line: "أدوات عربية للأعمال: بياناتك إلى Excel، وربحك الحقيقي، ومقارنة عروض مورديك" },
    // a gate's own words are drawn on the picture of the product whose page opens it, under that product's name
    ...Object.keys(STORE_SEO).filter(id => !GATES.has(id)).map(id => ({ file: `${slug(id)}.png`, title: head((STORE_SEO[pageGate(id)] ?? STORE_SEO[id]).title.ar), line: "" })),
  ];
}
