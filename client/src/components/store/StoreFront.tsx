import { useLanguage } from "@/contexts/LanguageContext";
import { useAccountLanguage } from "@/contexts/accountLanguage";
import { LANGUAGE_NAMES, LANGUAGES, pickLanguage, type Language } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { ASSISTANT_OPEN } from "@shared/assistantSwitch";
import { forBuyers, saleOpen, toolStaticPath } from "@shared/storeCatalog";
import { STORE_CATEGORIES, categoriesOf, categoryFromQuery, type StoreCategory } from "@shared/storeCategories";
import { pathOf, PATH_WORDS, STORE_PATHS, type StorePath } from "@shared/storePaths";
import { searchStore } from "@shared/storeSearch";
import { urduWord } from "@shared/storeUrdu";
import { WayBack, WayHome } from "./StoreWay";
import { launchOf, totalNow, type LaunchRow } from "@shared/launchOffers";
import { TEAM } from "@shared/staffTeam";
import { AI_SERVICES, aiServicePath, flatBefore, flatById, flatsNow, OFFER_SERVICES, SAMPLE_PATHS, serviceById, serviceHalalas, servicePath, STAFF_LEADS, STORE_SERVICES, TEAM_OPEN, TEAM_PATH, underCheck, flatDays, type AiState } from "@shared/storeServices";
import { serviceWords } from "./serviceWords";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "wouter";
import { LeadForm } from "./LeadForm";
import { TeamFace, TeamTerms } from "./TeamFaces";
import { launchLine, storeMoney, storeVat } from "./money";
import { salesPlace, buildOffers, offerPath, shownInStore, stateOf, type OfferState } from "./offers";
import "./storeFront.css";

// Owner's review 2026-12-25 («خطة رفع متجر DASHIO إلى 10/10», with the three ways of section 2 of his MASTER EXECUTION ORDER): the front is for shopping and
// the product's page is for trying and being convinced. So the front holds no live demo: a title, one line of what we sell, a search that understands the
// problem, the three ways, the nine sections with their real counts, and what can be ordered or tried today, every price led by its total with VAT.

type W = { ar: string; en: string; ur?: string };
type Kind = "tool" | "agent" | "platform" | "service" | "ai";
/** One thing a buyer can reach from the front: a tool, a digital employee, a company platform or a done-for-you service. */
export type FrontItem = { id: string; kind: Kind; path: StorePath; name: W; line: W | null; href: (language: Language) => string; state: OfferState | AiState | "check"; halalas?: number; /** The total with VAT where the approved price is the total itself (FLAT_SERVICES). */ total?: number; days?: number; batches?: true; hours?: number; skus?: readonly string[] };

/** A text in the page's language. An Urdu page with no Urdu line reads the English one: an Urdu reader reads Arabic letters, not Arabic (live check, 2026-12-26). */
/** A text in the page's language. An Urdu page reads the line's own Urdu, else the store's Urdu dictionary (the same lookup as say(), storeMarketing.ts), and
 *  English only where neither has it: the front read English on Urdu cards while the dictionary held their Urdu (live check, 2026-12-26). */
const word = (text: W | null | undefined, language: Language) => (!text ? "" : language === "ar" ? text.ar : language === "ur" ? text.ur || urduWord(text.en) || text.en || text.ar : text.en || text.ar);
/** A name as short as a tile needs it: «Profit Lens — الربح الحقيقي للمتجر» reads «الربح الحقيقي للمتجر» on an Arabic or Urdu page. */
const shortName = (text: W, language: Language) => {
  const full = word(text, language), parts = full.split(" — ");
  return language !== "en" && parts.length === 2 && /[\u0600-\u06FF]/.test(parts[1]) ? parts[1] : full;
};

/** Every item the front can show, built once from the same lists the store's pages use. */
export function frontItems(rows: readonly LaunchRow[] = []): FrontItem[] {
  const offers = buildOffers().filter(shownInStore).map((offer): FrontItem => ({
    id: offer.id, kind: offer.kind === "package" || offer.kind === "product" ? "platform" : pathOf(offer) === "auto" ? "agent" : "tool", path: pathOf(offer),
    name: offer.name ?? offer.pitch.outcome, line: offer.pitch.outcome, href: language => offerPath(offer, language), state: stateOf(offer), skus: offer.pitch.priceSkus,
  }));
  const services = STORE_SERVICES.map((service): FrontItem => ({ id: service.id, kind: "service", path: "done", name: service.name, line: null, href: () => servicePath(service), ...(underCheck(service.id) ? { state: "check" as const } : { state: "request" as const, halalas: service.halalas, days: service.days }) })); // under its final check: its state only, no price and no days
  const ai = [...AI_SERVICES, ...OFFER_SERVICES.filter(service => service.state === "open")].map((service): FrontItem => {
    const flat = flatsNow(service.id, rows).map(item => ({ ...item, totalHalalas: totalNow(item, rows) })).sort((a, b) => a.totalHalalas - b.totalHalalas)[0];
    return { id: service.id, kind: "ai", path: "done", name: flat?.batches ? flat.name : service.name /* the least total beside what it buys: 319 is four videos, no designs */, line: null, href: () => (flat ? SAMPLE_PATHS[service.id] : undefined) ?? aiServicePath(service), state: service.state, ...(flat ? { halalas: flatBefore(flat), total: flat.totalHalalas, days: flat.days, ...(flat.batches ? { batches: true as const } : {}), ...(flat.hours ? { hours: flat.hours } : {}) } : {}) };
  });
  return [...offers, ...services, ...ai];
}
const notYet = (item: FrontItem) => item.state === "soon";
/** Open today on the buyer's own data or orderable today: what passed its check (ready, open) and the services that take orders. A tool on its example
 *  only (trial, choices) or still being tested is counted in the total, never as available (coordinator's review, 2026-12-25). */
export const availableNow = (item: FrontItem) => item.state === "ready" || item.state === "open" || item.state === "request";

type Row = LaunchRow & { amountHalalas: number | null; unit?: string; offer?: { netHalalas?: number } | null };
type PriceUnit = "month" | "once";
function usePriceRows(): Row[] {
  const prices = trpc.storeCommerce.storefront.useQuery(undefined, { staleTime: 60_000 });
  return forBuyers({ items: (prices.isError ? [] : prices.data?.items ?? []) as unknown as (Row & { tools?: unknown })[] }).items as Row[];
}
/** An item's price in halalas before VAT: a service's approved price, a tool's lowest approved price from the server's list. */
function priceOf(item: FrontItem, rows: readonly Row[]) {
  if (item.halalas) return item.halalas;
  const priced = rows.filter(row => item.skus?.includes(row.sku) && row.amountHalalas !== null).map(row => row.offer?.netHalalas ?? (row.amountHalalas as number));
  return priced.length ? Math.min(...priced) : null;
}
/** What the lowest price buys: a month, or once. The front said 113.85 for Zero Data Entry where its page says 113.85 a month (live check, 2026-12-26). */
function unitOf(item: FrontItem, rows: readonly Row[]): PriceUnit | undefined {
  const priced = rows.filter(row => item.skus?.includes(row.sku) && row.amountHalalas !== null).sort((a, b) => (a.offer?.netHalalas ?? (a.amountHalalas as number)) - (b.offer?.netHalalas ?? (b.amountHalalas as number)));
  const unit = priced[0]?.unit;
  return unit === "month" || unit === "once" ? unit : undefined;
}

const words = (language: Language) => pickLanguage(language, {
  ar: {
    title: "موقع وإعلان ومنيو لمحلك، وردود بأسعارك", line: "ترسل ما عندك، وتستلمه جاهزاً. السعر مكتوب ويشمل الضريبة.",
    ask: "ماذا تريد أن تنجز اليوم؟", askHint: "مثلاً: فواتير، راتب، ملف PDF…", freeCv: "أو اكتب سيرتك بنفسك، مجاناً", freeCvGo: "ابدأ", toStaff: ["صاحب عمل؟ موظفك الرقمي بالذكاء", "شاهد"], discover: "اكتشف الحلول", order: "اطلب خدمة",
    results: (n: number) => (n === 1 ? "حل واحد يطابق بحثك" : n === 2 ? "حلان يطابقان بحثك" : `${n} ${n <= 10 ? "حلول تطابق" : "حلاً يطابق"} بحثك`), none: "لم نجد حلاً بهذا الاسم بعد.", noneAsk: "اطلب أداتك", all: "كل النتائج",
    needsTitle: "تسوق حسب احتياجك", needsLine: "اختر القسم الذي يخص عملك. العدد هو ما فيه اليوم فعلاً.", count: (n: number) => (n === 1 ? "حل واحد" : n === 2 ? "حلان" : `${n} ${n <= 10 ? "حلول" : "حلاً"}`), held: (open: number, all: number) => (open === 0 ? `${all} على مثال` : (open === 1 ? "واحد مفتوح الآن" : `${open} مفتوحة الآن`)), more: (n: number) => `و${n} غيرها`,
    every: "كل الطرق", close: "إغلاق القسم",
    customTitle: "اطلب أداتك", customLine: "لا تجد ما تحتاجه؟ صِف لنا عملك، فنبني أداتك ونراجعها بأنفسنا قبل أن نسلّمها لك.", nowTitle: "اطلبها أو جرّبها الآن", illustrative: "تصميم توضيحي", sampleOf: (name: string) => `عينة من تنفيذنا على بيانات مختلقة: ${name}`, leads: ["موقع من صفحة واحدة لمحلك", "وكيل ذكاء يحسب السعر ويكتب ردودك", "فيديو إعلاني لمنتجك أو خدمتك", "منيو من وجهين، للطباعة والجوال", "سيرتك الذاتية، نكتبها للوظيفة التي تريدها"], team: "تعرّف على الثلاثة، واختر واحداً أو كلهم", staff: ["موظفك الرقمي", "لصاحب العمل: وكيل ذكاء اصطناعي يكتب ردودك بأسعارك، وعمل متكرر ننجزه لك وتستلمه جاهزاً.", "جرّبناها على بيانات مختلقة، ولم تعمل بعد داخل حساب Google حقيقي."], seeIt: "شاهد واطلب", nowServices: "خدمات تُطلب اليوم", nowTools: "أدوات مفتوحة للتجربة", allServices: "كل الخدمات", allTools: "كل الأدوات",
    withVat: "شامل الضريبة", beforeVat: (money: string) => `${money} قبل الضريبة`, request: "اطلب الخدمة", tryIt: "جرّبها مجاناً", tryOwn: "جرّب على ملفك", tryNumbers: "جرّب على أرقامك", signTry: "سجّل وجرّب", seeExample: "شاهد المثال", details: "التفاصيل", whenOpen: "سعرها عند فتح البيع", per: { month: "شهرياً", once: "مرة واحدة" },
    states: { ready: "جاهز", open: "مفتوح للتجربة", trial: "تجريبي", choices: "تجريبي", testing: "قيد الاختبار", request: "يُطلب اليوم", preview: "معاينة", soon: "قيد التطوير", check: "في الفحص الأخير", quote: "بعرض سعر" } as Record<string, string>,
    kinds: { tool: "أداة", agent: "موظف رقمي", platform: "منصة شركات", service: "خدمة", ai: "خدمة ذكاء" } as Record<Kind, string>,
    lang: "اللغة", menu: { solutions: "الحلول", services: "الخدمات", companies: "للشركات", open: "القائمة" },
  },
  en: {
    title: "A website, an ad and a menu for your shop, and replies with your prices", line: "Send what you have and get it ready to use. The price is written and holds the VAT.",
    ask: "What do you want to get done today?", askHint: "e.g. invoices, salary, a PDF file…", freeCv: "Or write your own CV, free", freeCvGo: "Start", toStaff: ["Own a business? Your AI digital worker", "See"], discover: "Explore solutions", order: "Order a service",
    results: (n: number) => `${n} ${n === 1 ? "solution matches" : "solutions match"} your search`, none: "No solution by that name yet.", noneAsk: "Ask for your tool", all: "All results",
    needsTitle: "Shop by what you need", needsLine: "Pick the section for your work. The count is what it really holds today.", count: (n: number) => `${n} ${n === 1 ? "solution" : "solutions"}`, held: (open: number, all: number) => (open === 0 ? `${all} on examples` : `${open} open now`), more: (n: number) => `and ${n} more`,
    every: "Every way", close: "Close section",
    customTitle: "Ask for your tool", customLine: "Not finding what you need? Describe your work, and we build your tool and check it ourselves before we hand it over.", nowTitle: "Order or try today", illustrative: "Illustrative design", sampleOf: (name: string) => `A sample of our work on made-up data: ${name}`, leads: ["A one-page website for your shop", "An AI agent that works out the price and writes your replies", "A video ad for your product or service", "A two-sided menu, to print and to share", "Your CV, written for the job you want"], team: "Meet the three, and take one or all", staff: ["Your digital worker", "For a business owner: an AI agent that writes your replies with your prices, and repeating work that we do for you and hand over ready.", "We tried it on made-up data; it has not yet run inside a real Google account."], seeIt: "See and order", nowServices: "Services you can order today", nowTools: "Tools open to try", allServices: "All services", allTools: "All tools",
    withVat: "with VAT", beforeVat: (money: string) => `${money} before VAT`, request: "Order the service", tryIt: "Try it free", tryOwn: "Try it on your file", tryNumbers: "Try it on your numbers", signTry: "Sign up and try", seeExample: "See the example", details: "Details", whenOpen: "Price when sale opens", per: { month: "a month", once: "once" },
    states: { ready: "Ready", open: "Open to try", trial: "On trial", choices: "On trial", testing: "Being tested", request: "Order today", preview: "Preview", soon: "In development", check: "Under final checks", quote: "On quote" } as Record<string, string>,
    kinds: { tool: "Tool", agent: "Digital employee", platform: "Company platform", service: "Service", ai: "AI service" } as Record<Kind, string>,
    lang: "Language", menu: { solutions: "Solutions", services: "Services", companies: "For companies", open: "Menu" },
  },
  ur: {
    title: "آپ کی دکان کے لیے ویب سائٹ، اشتہار اور مینو، اور آپ کی قیمتوں والے جواب", line: "جو ہے بھیجیں، تیار کام لیں۔ قیمت لکھی ہوئی ہے، ٹیکس سمیت۔",
    ask: "آج آپ کیا مکمل کرنا چاہتے ہیں؟", askHint: "مثلاً: انوائسز، تنخواہ، PDF فائل…", freeCv: "یا اپنی سی وی خود لکھیں، مفت", freeCvGo: "شروع کریں", toStaff: ["کاروبار ہے؟ آپ کا AI ڈیجیٹل ملازم", "دیکھیں"], discover: "حل دیکھیں", order: "سروس منگوائیں",
    results: (n: number) => `${n} حل آپ کی تلاش سے ملتے ہیں`, none: "اس نام سے ابھی کوئی حل نہیں۔", noneAsk: "اپنا ٹول منگوائیں", all: "تمام نتائج",
    needsTitle: "اپنی ضرورت کے مطابق خریدیں", needsLine: "اپنے کام کا حصہ چنیں۔ تعداد وہ ہے جو آج واقعی اس میں ہے۔", count: (n: number) => `${n} حل`, held: (open: number, all: number) => (open === 0 ? `${all} مثال پر` : `${open} ابھی کھلے`), more: (n: number) => `اور ${n} مزید`,
    every: "تمام طریقے", close: "حصہ بند کریں",
    customTitle: "اپنا ٹول منگوائیں", customLine: "جو چاہیے نہیں مل رہا؟ اپنا کام بتائیں، ہم آپ کا ٹول بنائیں گے اور حوالے کرنے سے پہلے خود جانچیں گے۔", nowTitle: "آج منگوائیں یا آزمائیں", illustrative: "وضاحتی ڈیزائن", sampleOf: (name: string) => `فرضی ڈیٹا پر ہمارے کام کا نمونہ: ${name}`, leads: ["آپ کی دکان کی ایک صفحے کی ویب سائٹ", "AI ایجنٹ جو قیمت نکال کر جواب لکھتا ہے", "آپ کی پروڈکٹ یا سروس کا ویڈیو اشتہار", "دو طرفہ مینو، پرنٹ اور موبائل کے لیے", "آپ کی سی وی، آپ کی مطلوبہ ملازمت کے لیے"], team: "تینوں سے ملیں، ایک لیں یا سب", staff: ["آپ کا ڈیجیٹل ملازم", "کاروبار کے مالک کے لیے: AI ایجنٹ جو آپ کی قیمتوں کے ساتھ جواب لکھتا ہے، اور بار بار آنے والا کام جو ہم کر کے تیار دیتے ہیں۔", "ہم نے اسے فرضی ڈیٹا پر آزمایا، یہ ابھی کسی اصل Google اکاؤنٹ میں نہیں چلا۔"], seeIt: "دیکھیں اور منگوائیں", nowServices: "آج منگوائی جانے والی خدمات", nowTools: "آزمانے کے لیے کھلے ٹولز", allServices: "تمام خدمات", allTools: "تمام ٹولز",
    withVat: "ٹیکس سمیت", beforeVat: (money: string) => `${money} ٹیکس سے پہلے`, request: "سروس منگوائیں", tryIt: "مفت آزمائیں", tryOwn: "اپنی فائل پر آزمائیں", tryNumbers: "اپنے اعداد پر آزمائیں", signTry: "سائن اپ کر کے آزمائیں", seeExample: "مثال دیکھیں", details: "تفصیل", whenOpen: "فروخت کھلنے پر قیمت", per: { month: "ماہانہ", once: "ایک بار" },
    states: { ready: "تیار", open: "آزمانے کے لیے کھلا", trial: "آزمائشی", choices: "آزمائشی", testing: "زیرِ جانچ", request: "آج منگوائیں", preview: "پیش نظارہ", soon: "زیرِ تیاری", check: "آخری جانچ میں", quote: "قیمت کی پیشکش پر" } as Record<string, string>,
    kinds: { tool: "ٹول", agent: "ڈیجیٹل ملازم", platform: "کمپنی پلیٹ فارم", service: "سروس", ai: "AI سروس" } as Record<Kind, string>,
    lang: "زبان", menu: { solutions: "حل", services: "خدمات", companies: "کمپنیوں کے لیے", open: "مینو" },
  },
});

/** Each of the nine sections in its own drawing (its colour is in storeFront.css) (owner, 2026-12-23: «لا مانع من التغير حسب الخدمة»; no indigo or violet: 2026-12-22). */
const LOOK: Record<StoreCategory, { icon: React.ReactNode }> = {
  ai: { icon: <><rect x="4" y="8" width="16" height="11" rx="3.5" /><path d="M12 8V5" /><circle cx="9" cy="13.5" r="1.1" fill="currentColor" /><circle cx="15" cy="13.5" r="1.1" fill="currentColor" /></> },
  commerce: { icon: <><path d="M4 20V14M9 20v-8M14 20v-5M19 20V8" /><path d="M4 10l5-4 4 3 7-5" /></> },
  files: { icon: <><rect x="8" y="8" width="11" height="12" rx="2.5" /><path d="M5 16V6.5A2.5 2.5 0 0 1 7.5 4H15" /></> },
  code: { icon: <><path d="M8 8l-4 4 4 4M16 8l4 4-4 4M13.5 5.5l-3 13" /></> },
  learning: { icon: <><path d="M2.5 9.5L12 5l9.5 4.5L12 14z" /><path d="M6.5 11.5v4c1.4 1.5 3.4 2.3 5.5 2.3s4.1-.8 5.5-2.3v-4" /></> },
  design: { icon: <><rect x="3" y="7" width="12.5" height="10" rx="2.5" /><path d="M15.5 11l5-3v8l-5-3" /></> },
  engineering: { icon: <><path d="M4 20V9l6-4v15M10 20h10V11l-6-2" /><path d="M7 11v.1M7 15v.1M14 13v.1M17 13v.1M14 17v.1M17 17v.1" /></> },
  invest: { icon: <><rect x="5" y="3.5" width="14" height="17" rx="2.5" /><path d="M8 7.5h8M8.5 12h.1M12 12h.1M15.5 12h.1M8.5 16h.1M12 16h.1M15.5 16h.1" /></> },
  life: { icon: <><circle cx="9" cy="8.5" r="3" /><circle cx="16.5" cy="9.5" r="2.4" /><path d="M3.5 19c.6-3.3 2.7-5 5.5-5s4.9 1.7 5.5 5M15 14.2c2.6-.3 4.8 1.2 5.5 4.3" /></> },
};
const CategoryIcon = ({ id }: { id: StoreCategory }) => (
  <span className="sf-cat-icon" aria-hidden="true"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{LOOK[id].icon}</svg></span>
);

/** The price as the owner asked for it: the total with VAT stands out, the price before VAT smaller under it. */
function Price({ halalas, total = halalas + storeVat(halalas), language, open = true, unit }: { halalas: number; total?: number; language: Language; open?: boolean; unit?: PriceUnit }) {
  const t = words(language);
  return (
    <span className="sf-price" data-price-open={open ? undefined : "later"}>
      {open ? null : <small>{t.whenOpen}</small>}
      <b>{storeMoney(total, language)} <span>{t.withVat}{unit ? <em data-unit={unit}> · {t.per[unit]}</em> : null}</span></b>
      <small>{t.beforeVat(storeMoney(halalas, language))}</small>
    </span>
  );
}

function StateTag({ item, language }: { item: FrontItem; language: Language }) {
  return <span className="sf-state" data-state={item.state}>{words(language).states[item.state]}</span>;
}

/** The button says what really happens (independent review, 2026-12-25): an open tool that needs no account opens on the buyer's file at once, one that
 *  needs an account says so, a tool on its example only shows the example, a service is ordered. */
/** Tools that take the buyer's figures typed in, not a file: their button says «على أرقامك» (independent review, 2026-12-25). */
const NUMBER_TOOLS: ReadonlySet<string> = new Set(["PROFIT_LENS", "MENU_PROFIT", "LIFE_BUDGET"]);
function stepOf(item: FrontItem, language: Language) {
  const t = words(language);
  if (item.kind === "service" || item.kind === "ai") return { label: item.state === "check" ? serviceWords(language).checkAsk : item.state === "request" || item.state === "open" ? t.request : t.details, href: item.href(language) };
  if (item.state === "open" || item.state === "ready") { const direct = toolStaticPath(item.id); return direct ? { label: NUMBER_TOOLS.has(item.id) ? t.tryNumbers : t.tryOwn, href: direct } : { label: t.signTry, href: item.href(language) }; }
  if (item.state === "trial" || item.state === "choices") return { label: t.seeExample, href: item.href(language) };
  return { label: t.details, href: item.href(language) };
}

/** One item on a list: its way's colour, its name and line, its state, its price, and the one step it leads to. */
function ItemRow({ item, rows, language }: { item: FrontItem; rows: readonly Row[]; language: Language }) {
  const t = words(language);
  const price = priceOf(item, rows);
  const service = item.kind === "service" || item.kind === "ai";
  const step = stepOf(item, language);
  return (
    <li className="sf-item" data-path={item.path} data-item={item.id}>
      <div className="sf-item-text">
        <span className="sf-item-kind">{t.kinds[item.kind]} · <StateTag item={item} language={language} /></span>
        <b>{word(item.name, language)}</b>
        {word(item.line, language) ? <span className="sf-item-line">{word(item.line, language)}</span> : null}
      </div>
      <div className="sf-item-end">
        {price ? <Price halalas={price} total={item.total} language={language} open={service || saleOpen(item.id)} unit={service ? undefined : unitOf(item, rows)} /> : null}
        <Link href={step.href} className="sf-go" data-cta={`item-${item.id}`}>{step.label}</Link>
      </div>
    </li>
  );
}

/** Under the search: the automatic assistant, for a visitor who cannot name what they need (owner, 2026-12-26). */
const ASSISTANT: Record<Language, readonly [string, string]> = { ar: ["لا تعرف ما يناسبك؟", "اسأل المساعد الآلي"], en: ["Not sure what fits?", "Ask the automatic assistant"], ur: ["معلوم نہیں کیا مناسب ہے؟", "خودکار معاون سے پوچھیں"] };

/** The search box: the problem in the buyer's words, answered in the page itself (shared/storeSearch.ts). */
export function FrontSearch({ items, rows }: { items: readonly FrontItem[]; rows: readonly Row[] }) {
  const { language } = useLanguage();
  const t = words(language);
  const [query, setQuery] = useState("");
  const [all, setAll] = useState(false);
  const entries = useMemo(() => items.filter(item => !notYet(item)).map(item => ({ id: item.id, names: [item.name.ar, item.name.en, item.name.ur ?? urduWord(item.name.en) ?? ""], text: item.line ? [item.line.ar, item.line.en, item.line.ur ?? urduWord(item.line.en) ?? ""].join(" ") : "" })), [items]);
  const hits = useMemo(() => searchStore(query, entries, categoriesOf), [query, entries]);
  const byId = useMemo(() => new Map(items.map(item => [item.id, item])), [items]);
  const shown = (all ? hits : hits.slice(0, 5)).map(hit => byId.get(hit.id)).filter((item): item is FrontItem => Boolean(item));
  return (
    <div className="sf-search" role="search">
      <label htmlFor="sf-q" className="sf-ask">{t.ask}</label>
      <div className="sf-box">
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><circle cx="8.5" cy="8.5" r="6" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M13 13l5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        <input id="sf-q" type="search" value={query} onChange={event => { setQuery(event.target.value); setAll(false); }} placeholder={t.askHint} autoComplete="off" enterKeyHint="search" />
      </div>
      {query.trim() ? (
        <div className="sf-results" aria-live="polite" data-results={hits.length}>
          {hits.length ? <>
            <p className="sf-results-head">{t.results(hits.length)}</p>
            <ul className="sf-list">{shown.map(item => <ItemRow key={item.id} item={item} rows={rows} language={language} />)}</ul>
            {hits.length > 5 && !all ? <button type="button" className="sf-more" onClick={() => setAll(true)}>{t.all} ({hits.length})</button> : null}
          </> : <p className="sf-results-head">{t.none} <a href="#store-custom" data-cta="search-none" onClick={() => askForTool(query.trim())}>{t.noneAsk}</a></p>}
        </div>
      ) : null}
      {ASSISTANT_OPEN ? <p className="sf-assistant">{ASSISTANT[language][0]} <Link href="/assistant" data-cta="assistant">{ASSISTANT[language][1]}</Link></p> : null}
    </div>
  );
}

/** «اطلب أداتك» (owner, 2026-12-23; row 16 of the owner's asks): a visitor who does not find what he needs describes his work and we build the tool. The
 *  form is drawn only once it is opened, so the first load stays light; a search that finds nothing opens it with the visitor's words already written,
 *  and the old links to /products#store-custom open it too. Its requests go where they always went: the store's lead form, product CUSTOM_TOOL. */
/** The store's name over the title: a name, the same in every language. */
const BRAND = "DASHIO";
const CUSTOM_TOOL_EVENT = "dashio:custom-tool";
const askForTool = (words: string) => window.dispatchEvent(new CustomEvent(CUSTOM_TOOL_EVENT, { detail: words }));
export function CustomTool() {
  const { language } = useLanguage();
  const t = words(language);
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState<string | undefined>(undefined);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (window.location.hash === "#store-custom") { setOpen(true); window.setTimeout(() => ref.current?.scrollIntoView?.({ block: "start" }), 0); }
    const onAsk = (event: Event) => { setAsked((event as CustomEvent<string>).detail || undefined); setOpen(true); window.setTimeout(() => ref.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }), 0); };
    window.addEventListener(CUSTOM_TOOL_EVENT, onAsk);
    return () => window.removeEventListener(CUSTOM_TOOL_EVENT, onAsk);
  }, []);
  return (
    <section id="store-custom" ref={ref} className="sl-sec sf-custom" aria-labelledby="store-custom-title" data-section="custom-tool"><div className="sl-wrap"><div className="sl-panel">
      <h2 id="store-custom-title" className="sl-h2">{t.customTitle}</h2>
      <p className="sl-h2-line">{t.customLine}</p>
      {open ? <LeadForm key={asked ?? ""} product="CUSTOM_TOOL" compact heading="h3" forTool initialMessage={asked} />
        : <div className="sl-ctas"><button type="button" className="sl-btn sl-btn-main" data-cta="custom-tool-open" onClick={() => setOpen(true)}>{t.customTitle}</button></div>}
    </div></div></section>
  );
}

/** The language menu: the three languages behind one button (owner's review, 2026-12-25), a <details> so it opens before the app starts. */
export function LanguageMenu() {
  const { language, setLanguage } = useLanguage();
  const { save } = useAccountLanguage();
  const ref = useRef<HTMLDetailsElement>(null);
  return (
    <details className="sf-lang" ref={ref}>
      <summary aria-label={words(language).lang}>
        <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8" fill="none" stroke="currentColor" strokeWidth="1.8" /><path d="M2 10h16M10 2c2.4 2.3 2.4 13.7 0 16M10 2c-2.4 2.3-2.4 13.7 0 16" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
        <span lang={language} className="sf-lang-name">{LANGUAGE_NAMES[language]}</span><span className="sf-lang-short" dir="ltr">{language.toUpperCase()}</span>
      </summary>
      <ul>{LANGUAGES.map(code => (
        <li key={code}><button type="button" lang={code} aria-pressed={code === language} onClick={() => { setLanguage(code); save(code); if (ref.current) ref.current.open = false; }}>{LANGUAGE_NAMES[code]}</button></li>
      ))}</ul>
    </details>
  );
}

/** The fixed main menu: the brand, three places, the language menu and the account. */
export function FrontMenu({ account, home }: { account: React.ReactNode; home: string }) {
  const { language } = useLanguage();
  const t = words(language).menu;
  return (
    <header className="sl-top sf-top"><div className="sl-wrap">
      <Link href="/" aria-label={home} className="sl-brand"><img src="/brand/icon-primary.svg" alt="" width={36} height={36} /><span dir="ltr">Dashio</span></Link>
      <details className="sf-mmenu">
        <summary aria-label={t.open}><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></summary>
        <nav aria-label={home}><a href="#needs" data-cta="mmenu-solutions">{t.solutions}</a><Link href="/services" data-cta="mmenu-services">{t.services}</Link><Link href="/for-companies" data-cta="mmenu-companies">{t.companies}</Link></nav>
      </details>
      <nav className="sf-menu" aria-label={home}>
        <a href="#needs" data-cta="menu-solutions">{t.solutions}</a>
        <Link href="/services" data-cta="menu-services">{t.services}</Link>
        <Link href="/for-companies" data-cta="menu-companies">{t.companies}</Link>
      </nav>
      <div className="sl-actions"><LanguageMenu />{account}</div>
    </div></header>
  );
}

/** The offers that lead the store, each with its picture and its total (coordinator, 2026-12-31: a business's offers first, the CV last): a website, the reply agent, one video ad, a menu
 *  and a CV. Each total is today's own (shared/launchOffers.ts). */
const HERO_LEADS = [
  { of: "SHOP_SITE", id: "SHOP_SITE_ONE", picture: () => "/store/samples/thumbs/lead-site.webp" },
  { of: "AI_REPLIES", id: "SHOP_REPLY_AGENT", picture: () => "/store/samples/thumbs/lead-agent.webp" },
  { of: "AI_ADS", id: "VIDEO_AD_ONE", picture: () => "/store/samples/thumbs/lead-ad.webp" },
  { of: "MENU_DESIGN", id: "MENU_TWO_SIDES", picture: () => "/store/samples/thumbs/lead-menu.webp" },
  { of: "CV_WRITING", id: "CV_ONE_LANGUAGE", picture: (language: Language) => `/store/samples/thumbs/lead-cv-${language === "ar" ? "ar" : "en"}.webp` },
] as const;
function HeroLeads({ rows }: { rows: readonly LaunchRow[] }) {
  const { language } = useLanguage();
  const t = words(language);
  return (
    <ul className="sf-leads" data-hero-leads="">{HERO_LEADS.map((entry, index) => {
      const flats = flatsNow(entry.of, rows), flat = flats.find(item => item.id === entry.id), path = SAMPLE_PATHS[entry.of];
      if (!flat || !path) return null;
      const launch = launchOf(flat.id, rows);
      return (
        <li key={entry.of}><Link href={path} className="sf-lead-card" data-item={entry.of} data-cta={`hero-${entry.of}`}>
          <img src={entry.picture(language)} alt={t.sampleOf(flat.name[language])} width={440} height={330} fetchPriority={index === 0 ? "high" : undefined} />
          <span className="sf-lead-text">
            <b>{t.leads[index]}</b>
            <span className="sf-lead-price"><strong>{storeMoney(totalNow(flat, rows), language)}</strong> <small>{t.withVat}</small></span>
            <small>{launch ? launchLine(launch.first, storeMoney(flat.totalHalalas, language), language, flat.id) : flatDays(flat, language)}</small>
          </span>
          <span className="sf-lead-go" aria-hidden="true">{t.seeIt}</span>
        </Link></li>
      );
    })}</ul>
  );
}

/** «موظفك الرقمي»: one repeating task of a business, done for it (STAFF_LEADS). A total that has a launch price says for how many orders and what comes after; the others say «from» where they hold more than one service. */
export function StaffBlock({ rows }: { rows: readonly Row[] }) {
  const { language } = useLanguage();
  const t = words(language), from = serviceWords(language).from;
  return (
    <section className="sl-sec sf-staff" data-section="digital-worker" aria-labelledby="sf-staff-title"><div className="sl-wrap">
      <h2 id="sf-staff-title" className="sl-h2">{t.staff[0]}</h2>
      <p className="sl-h2-line">{t.staff[1]}</p>
      {/* the three that a small shop orders first, as a team with a page of its own (shared/staffTeam.ts); the rest stand under them as before */}
      {TEAM_OPEN ? <div className="sf-team"><ol>{TEAM.map(({ key, sku, name, job }) => <li key={key}><Link href={TEAM_PATH} data-member={key} data-cta={`team-${key}`}><TeamFace of={key} /><b>{name[language]}</b><span>{job[language]}</span><strong>{storeMoney(totalNow(flatById(sku)!, rows), language)}</strong></Link></li>)}</ol>
        <TeamTerms className="sf-team-terms" rows={rows} vat={t.withVat} />
        <Link href={TEAM_PATH} className="sl-btn sl-btn-main" data-cta="team">{t.team}</Link></div> : null}
      <ul>{STAFF_LEADS.filter(lead => !TEAM_OPEN || !TEAM.some(member => member.of === lead.ai)).map(lead => {
        const flat = flatsNow(lead.ai, rows)[0], launch = flat ? launchOf(flat.id, rows) : null, prices = (lead.from ?? []).map(id => { const halalas = serviceHalalas(serviceById(id)!, rows as Parameters<typeof serviceHalalas>[1]); return halalas + storeVat(halalas); });
        const total = storeMoney(flat ? totalNow(flat, rows) : Math.min(...prices), language), many = prices.length > 1;
        return <li key={lead.id}><Link href={lead.path} data-staff={lead.id} data-cta={`staff-${lead.id}`}>
          <b>{lead.name[language]}</b><span>{lead.line[language]}{lead.id === "automation" ? ` ${t.staff[2]}` : ""}</span>
          <strong>{many ? (language === "ur" ? `${total} ${from}` : `${from} ${total}`) : total} <small>{t.withVat}{launch ? `. ${launchLine(launch.first, storeMoney(flat.totalHalalas, language), language, flat.id)}` : ""}</small></strong>
        </Link></li>;
      })}</ul>
    </div></section>
  );
}

/** The first screen: the title, what we sell, the lead offers; then the free CV, the search and the two ways in. */
export function FrontHero({ items, rows, children }: { items: readonly FrontItem[]; rows: readonly Row[]; children?: React.ReactNode }) {
  const { language } = useLanguage();
  const t = words(language);
  return (
    <section className="sl-hero sf-hero" data-section="hero"><div className="sl-wrap">
      <div className="sf-hero-text">
        <p className="sf-brandline" dir="ltr">{BRAND}</p>
        <h1 className="sl-h1 sf-h1">{t.title}</h1>
        <p className="sl-lead sf-lead">{t.line}</p>
        <HeroLeads rows={rows} />
        {/* owner 2026-12-27: whoever comes from TikTok or Instagram with only the store's address finds the free CV on the first screens (client/public/free/cv: a page of its own, so a plain link); since 2026-12-30 it stands under the offers, as the one you write yourself */}
        <a className="sf-free" href={language === "ar" ? "/free/cv" : "/free/cv?lang=en"} data-cta="free-cv"><b>{t.freeCv}</b><span>{t.freeCvGo}</span></a>
        <a className="sf-free" href="#sf-staff-title" data-cta="to-staff"><b>{t.toStaff[0]}</b><span>{t.toStaff[1]}</span></a>
        <FrontSearch items={items} rows={rows} />
        <div className="sl-ctas sf-ctas"><a href="#needs" className="sl-btn sl-btn-main" data-cta="hero-discover">{t.discover}</a><a href="#now" className="sl-btn sl-btn-ghost" data-cta="hero-order">{t.order}</a></div>
      </div>
      {children}
    </div></section>
  );
}

/** «تسوق حسب احتياجك»: the nine sections with what each really holds in the way the buyer picked; a section with nothing in it is not shown. */
export function NeedSections({ items, rows, path, setPath }: { items: readonly FrontItem[]; rows: readonly Row[]; path: StorePath | "all"; setPath: (path: StorePath | "all") => void }) {
  const { language } = useLanguage();
  const t = words(language);
  const [open, setOpen] = useState<StoreCategory | null>(null);
  // a link that names a section (?section=, or one of the old six as ?need=, from the product pages' bar and posts already shared) opens it
  useEffect(() => { const asked = categoryFromQuery(window.location.search); if (asked) setOpen(asked); }, []);
  // owner 2026-12-26 («عند الدخول الى اي قسم لا يوجد زر العودة للخلف»): an opened section is a place of its own in the address (?section=), so the phone's
  // back gesture and «رجوع» both close it, and a section shared by link opens on its own
  useEffect(() => {
    const follow = () => setOpen(categoryFromQuery(window.location.search));
    window.addEventListener("popstate", follow);
    return () => window.removeEventListener("popstate", follow);
  }, []);
  const tilesRef = useRef<HTMLUListElement>(null);
  const choose = (id: StoreCategory | null) => {
    setOpen(id);
    try {
      const url = id ? `${window.location.pathname}?section=${id}` : window.location.pathname;
      // the first section opened from the tiles is a step the buyer can go back from; switching between sections replaces it
      if (id && !categoryFromQuery(window.location.search)) window.history.pushState({ dashioSection: id }, "", url);
      else window.history.replaceState(id ? { dashioSection: id } : null, "", url);
    } catch { /* the section still opens */ }
  };
  const back = (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    if ((window.history.state as { dashioSection?: string } | null)?.dashioSection && window.history.length > 1) window.history.back();
    else choose(null);
    setOpen(null);
    tilesRef.current?.scrollIntoView?.({ behavior: "smooth", block: "center" });
  };
  const home = (event: React.MouseEvent<HTMLAnchorElement>) => { event.preventDefault(); choose(null); window.scrollTo?.({ top: 0, behavior: "smooth" }); };
  const inPath = items.filter(item => path === "all" || item.path === path);
  const sections = STORE_CATEGORIES.map(category => {
    const held = inPath.filter(item => category.items.includes(item.id));
    const order = (item: FrontItem) => (notYet(item) ? 1000 : 0) + salesPlace(item.id);
    return { category, held: held.sort((a, b) => order(a) - order(b)), count: held.filter(item => !notYet(item)).length, open: held.filter(availableNow).length };
  }).filter(section => section.count > 0);
  const opened = sections.find(section => section.category.id === open) ?? null;
  const openRef = useRef<HTMLDivElement>(null);
  // the opened section's list stands under the nine tiles: it is brought into view, so on a phone it is not left below the fold
  useEffect(() => { if (open) openRef.current?.scrollIntoView?.({ behavior: "smooth", block: "start" }); }, [open]);
  return (
    <section id="needs" className="sl-sec sf-needs" data-section="needs" aria-labelledby="needs-title"><div className="sl-wrap">
      <h2 id="needs-title" className="sl-h2">{t.needsTitle}</h2>
      <p className="sl-h2-line">{t.needsLine}</p>
      <div className="sf-ways" role="group" aria-label={t.every}>
        {(["all", ...STORE_PATHS] as const).map(way => (
          <button key={way} type="button" data-path={way} aria-pressed={path === way} onClick={() => setPath(way)}>{way === "all" ? t.every : PATH_WORDS[way].title[language]}</button>
        ))}
      </div>
      <ul className="sf-tiles" ref={tilesRef}>
        {sections.map(({ category, held, count, open: available }) => (
          <li key={category.id}>
            <button type="button" className="sf-tile" data-category={category.id} aria-expanded={open === category.id} onClick={() => choose(open === category.id ? null : category.id)}>
              <CategoryIcon id={category.id} />
              <span className="sf-tile-head"><b>{category.title[language]}</b><span className="sf-count" data-now={available} data-all={count}>{t.held(available, count)}</span></span>
              <span className="sf-tile-names">{held.filter(item => !notYet(item)).slice(0, 3).map(item => shortName(item.name, language)).join(" · ")}{count > 3 ? ` ${t.more(count - 3)}` : ""}</span>
            </button>
          </li>
        ))}
      </ul>
      {opened ? (
        <div className="sf-open" data-open={opened.category.id} ref={openRef}>
          <div className="sf-open-head" data-way-bar><WayBack href="/products" onClick={back} /><WayHome onClick={home} /><h3>{opened.category.title[language]}</h3></div>
          <ul className="sf-list">{opened.held.map(item => <ItemRow key={item.id} item={item} rows={rows} language={language} />)}</ul>
        </div>
      ) : null}
    </div></section>
  );
}

/** What can be ordered or tried today: services with their price first, then the tools open to try. */
/** A service under its final check is left out and comes back by itself once it passes (UNDER_CHECK).
 *  Each service here shows a small picture of its own real sample (the files of /services' «عينة التسليم»), loaded only as it nears the screen. */
const NOW_SERVICES: readonly { id: string; picture: (language: Language) => string; size: readonly [number, number]; illustrative?: true }[] = [
  { id: "MONTHLY_CONTENT", picture: () => "/store/samples/thumbs/month-content.webp", size: [480, 200] },
  { id: "AI_ADS", picture: () => "/store/samples/thumbs/video-ad.webp", size: [480, 200] },
  { id: "SHOP_SITE", picture: () => "/store/samples/thumbs/shop-website.webp", size: [480, 200] },
  { id: "MONTH_PLAN", picture: () => "/store/samples/thumbs/month-plan.webp", size: [480, 200] },
  { id: "MARKETING_STAFF", picture: () => "/store/samples/thumbs/marketing-employee.webp", size: [480, 200] },
  { id: "MOTION_VIDEO", picture: () => "/store/samples/thumbs/motion-video.webp", size: [480, 200] },
  { id: "MADE_FOR_YOU", picture: () => "/store/samples/thumbs/made-for-you.webp", size: [480, 200] },
  { id: "INVITATIONS", picture: () => "/store/samples/thumbs/invitations.webp", size: [480, 200] },
  { id: "MENU_DESIGN", picture: () => "/store/samples/thumbs/menu.webp", size: [480, 200] },
  { id: "PRESENTATIONS", picture: () => "/store/samples/thumbs/deck-from-files.webp", size: [480, 200] },
  { id: "AI_REPLIES", picture: () => "/store/samples/thumbs/ai-agent.webp", size: [480, 200] },
  { id: "AI_VISIBILITY", picture: () => "/store/samples/thumbs/ai-reading.webp", size: [480, 200] },
  { id: "SMALL_TABLE", picture: () => "/store/samples/thumbs/documents-to-excel.webp", size: [480, 200] },
  { id: "COMPANY_PROFILES", picture: () => "/store/samples/thumbs/company-profile.webp", size: [480, 200] },
  { id: "PRODUCT_PICTURES", picture: () => "/store/samples/thumbs/product-pictures.webp", size: [480, 200] },
  { id: "AI_SUPPORT", picture: () => "/store/samples/thumbs/shop-assistant.webp", size: [480, 200] },
  { id: "AI_APPS", picture: () => "/store/samples/thumbs/booking-app.webp", size: [480, 200] },
  { id: "EXCEL_DASHBOARD", picture: () => "/store/samples/thumbs/excel-dashboard.webp", size: [480, 200] },
  { id: "SCHEDULE_CHECK", picture: language => `/store/samples/thumbs/schedule-check-${language === "ar" ? "ar" : "en"}.webp`, size: [480, 320] },
  { id: "POWER_BI_ONE_PAGE", picture: language => `/store/samples/thumbs/power-bi-one-page-${language === "ar" ? "ar" : "en"}.webp`, size: [480, 270], illustrative: true },
  { id: "DATA_CLEANUP", picture: language => `/store/samples/thumbs/data-cleanup-${language === "ar" ? "ar" : "en"}.webp`, size: [480, 320] },
  { id: "DIGITAL_FORMS", picture: language => `/store/samples/thumbs/digital-forms-${language === "ar" ? "ar" : "en"}.webp`, size: [480, 320] },
  { id: "RISK_REGISTER", picture: language => `/store/samples/thumbs/risk-register-${language === "ar" ? "ar" : "en"}.webp`, size: [480, 320] },
];
export function NowStrip({ items, rows }: { items: readonly FrontItem[]; rows: readonly Row[] }) {
  const { language } = useLanguage();
  const t = words(language);
  const services = NOW_SERVICES.flatMap(entry => { const item = items.find(candidate => candidate.id === entry.id); return item?.state === "request" || item?.state === "open" ? [{ item, entry }] : []; });
  // only what passed its accuracy check and opens on the visitor's own data (coordinator, 2026-12-25): never a tool on its example only
  const tools = items.filter(item => item.kind !== "service" && item.kind !== "ai" && (item.state === "open" || item.state === "ready"))
    .sort((a, b) => salesPlace(a.id) - salesPlace(b.id)).slice(0, 6);
  return (
    <section id="now" className="sl-sec sf-now" data-section="now" aria-labelledby="now-title"><div className="sl-wrap">
      <h2 id="now-title" className="sl-h2">{t.nowTitle}</h2>
      <div className="sf-now-part" data-path="done">
        <div className="sf-now-head"><h3>{t.nowServices}</h3><Link href="/services" data-cta="now-all-services">{t.allServices}</Link></div>
        <ul className="sf-cards">{services.map(({ item, entry }) => (
          <li key={item.id} className="sf-card" data-path="done" data-item={item.id}>
            <span className="sf-thumb"><img src={entry.picture(language)} alt={entry.illustrative ? t.illustrative : t.sampleOf(word(item.name, language))} width={entry.size[0]} height={entry.size[1]} loading="lazy" decoding="async" />{entry.illustrative ? <em className="sf-thumb-note">{t.illustrative}</em> : null}</span>
            <b>{word(item.name, language)}</b>
            <span className="sf-card-price">{item.halalas ? <Price halalas={item.halalas} total={item.total} language={language} /> : null}{item.days ? <span className="sf-days">{flatDays({ days: item.days, batches: item.batches, hours: item.hours }, language)}</span> : null}</span>
            <Link href={item.href(language)} className="sl-btn sl-btn-main sf-card-go" data-cta={`now-${item.id}`}>{stepOf(item, language).label}</Link>
          </li>
        ))}</ul>
      </div>
      <div className="sf-now-part" data-path="self">
        <div className="sf-now-head"><h3>{t.nowTools}</h3><a href="#needs" data-cta="now-all-tools">{t.allTools}</a></div>
        <ul className="sf-cards sf-cards-tools">{tools.map(item => {
          const price = priceOf(item, rows);
          return (
            <li key={item.id} className="sf-card" data-path={item.path} data-item={item.id}>
              <span className="sf-item-kind">{t.kinds[item.kind]} · <StateTag item={item} language={language} /></span>
              <b>{word(item.name, language)}</b>
              <span className="sf-item-line">{word(item.line, language)}</span>
              {price ? <Price halalas={price} language={language} open={saleOpen(item.id)} unit={unitOf(item, rows)} /> : null}
              <Link href={stepOf(item, language).href} className="sl-btn sl-btn-ghost sf-card-go" data-cta={`now-${item.id}`}>{stepOf(item, language).label}</Link>
            </li>
          );
        })}</ul>
      </div>
    </div></section>
  );
}

export { usePriceRows };
