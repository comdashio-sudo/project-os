import { Badge, Card, Segmented } from "@/components/ds";
import { ProductStage } from "./ProductStage";
import { ProductGlyph } from "./ProductGlyph";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage, type Language } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import type { CatalogLanguage } from "@shared/productCatalog";
import { toolStaticPath } from "@shared/storeCatalog";
import { STORE_NEEDS, STORE_ROLES, STORE_SECTORS, say, type StoreNeed, type StoreRole, type StoreSector } from "@shared/storeMarketing";
import React, { useMemo, useState } from "react";
import { Link } from "wouter";
import { storeMoney, unitLabel, type StoreUnit } from "./money";
import { buildOffers, matches, offerPath, tasleemStart, type Offer, type OfferFilter } from "./offers";
import "./storeOffers.css";

// Owner's order 2026-12-22 (P0): the store arranged by what the customer needs (the problem first), then by role and by sector. Each card leads with the
// business result, names the product second and its brand beside it, says honestly whether it can be used today, and shows the lowest approved price
// from the server. The buttons go where they always went (the trial, the company sign-up, TASLEEM's own site, Support); nothing here grants access.

export type StoreActions = { tryTool: (id: string) => void; choosePackage: (id: string) => void; requestService: (id: string) => void };
type PriceRow = { sku: string; amountHalalas: number | null; unit: StoreUnit; tools?: readonly string[]; offer: { netHalalas: number | null } | null };

/** The bundle against the single monthly prices that cover the same tools, both from the server; null when either is not priced. */
export function bundleSaving(rows: readonly PriceRow[], bundleSku = "DASHIO_THREE") {
  const net = (row: PriceRow) => (row.offer?.netHalalas ?? row.amountHalalas) as number;
  const bundle = rows.find(row => row.sku === bundleSku && row.amountHalalas !== null && row.unit === "month");
  if (!bundle?.tools?.length) return null;
  const singles = rows.filter(row => row.sku !== bundleSku && row.unit === "month" && row.amountHalalas !== null && row.tools?.length && row.tools.every(tool => bundle.tools?.includes(tool)));
  const covered = new Set(singles.flatMap(row => row.tools ?? []));
  if (!bundle.tools.every(tool => covered.has(tool))) return null;
  const separately = singles.reduce((sum, row) => sum + net(row), 0);
  return separately > net(bundle) ? { bundle: net(bundle), separately } : null;
}

export const useStoreTexts = (language: Language) => pickLanguage(language, {
  ar: { pricesFailed: "تعذّر تحميل الأسعار الآن. أعد فتح الصفحة بعد قليل.", bundleTitle: "وفّر بالباقة", bundleLine: (bundle: string, separately: string) => `موظفو داشيو الثلاثة معاً، Zero Data Entry وAutopilot وInvest، بـ ${bundle} شهرياً بدل ${separately} منفردين.`, needsTitle: "ما الذي تريد حله؟", needsLine: "اختر المشكلة، ونعرض لك ما يحلها من داشيو وتسليم.", allNeeds: "كل الحلول", role: "وظيفتك", sector: "قطاعك", allRoles: "كل الوظائف", allSectors: "كل القطاعات", results: (n: number) => `${n} ${n === 1 ? "حل" : n === 2 ? "حلّان" : n <= 10 ? "حلول" : "حلاً"}`, live: "يعمل الآن", preview: "معاينة", soon: "قريباً", onRequest: "بالطلب", tryNow: "جرّب على ملفك 30 دقيقة", tryExample: "جرّبه الآن على مثال جاهز", tryWeek: "جرّب أسبوعاً على ملفاتك", seePreview: "شاهد المعاينة", startCompany: "ابدأ تجربة الشركة", startTasleem: "ابدأ تجربة تسليم المجانية", openMoney: "جرّب Money", askTasleem: "اطلبه من تسليم", request: "اطلب الخدمة", details: "التفاصيل والسعر", from: "من", quote: "بعرض سعر حسب الشركة", tasleemPrice: "ضمن اشتراك تسليم، والأسعار على موقع تسليم", noPrice: "السعر يُعلن عند الإطلاق", priceLoading: "جارٍ تحميل السعر", vat: "قبل ضريبة القيمة المضافة 15%", empty: "لا حل يطابق هذا الاختيار. جرّب وظيفة أو قطاعاً آخر.", reset: "اعرض كل الحلول", brandTasleem: "تسليم" },
  en: { pricesFailed: "The prices could not be loaded just now. Open the page again in a moment.", bundleTitle: "Save with the bundle", bundleLine: (bundle: string, separately: string) => `The three DASHIO employees together, Zero Data Entry, Autopilot and Invest, for ${bundle} a month instead of ${separately} separately.`, needsTitle: "What do you need to solve?", needsLine: "Pick the problem, and we show what solves it from DASHIO and TASLEEM.", allNeeds: "All solutions", role: "Your role", sector: "Your sector", allRoles: "All roles", allSectors: "All sectors", results: (n: number) => `${n} ${n === 1 ? "solution" : "solutions"}`, live: "Works today", preview: "Preview", soon: "Coming soon", onRequest: "On request", tryNow: "Try it on your file for 30 minutes", tryExample: "Try it now on a ready example", tryWeek: "Try it on your files for a week", seePreview: "See the preview", startCompany: "Start the company trial", startTasleem: "Start TASLEEM's free trial", openMoney: "Try Money", askTasleem: "Ask TASLEEM for it", request: "Order the service", details: "Details and price", from: "From", quote: "Priced on quote for each company", tasleemPrice: "Part of a TASLEEM subscription, prices on TASLEEM's site", noPrice: "The price is announced at launch", priceLoading: "Loading the price", vat: "before the 15% VAT", empty: "No solution matches this choice. Try another role or sector.", reset: "Show every solution", brandTasleem: "TASLEEM" },
  ur: { pricesFailed: "قیمتیں ابھی لوڈ نہیں ہو سکیں۔ تھوڑی دیر بعد صفحہ دوبارہ کھولیں۔", bundleTitle: "پیکج میں بچت", bundleLine: (bundle: string, separately: string) => `داشیو کے تینوں ملازمین ایک ساتھ ${bundle} ماہانہ، الگ الگ ${separately} کے بجائے۔`, needsTitle: "آپ کیا حل کرنا چاہتے ہیں؟", needsLine: "مسئلہ چنیں، ہم داشیو اور تسلیم سے اس کا حل دکھاتے ہیں۔", allNeeds: "تمام حل", role: "آپ کا کردار", sector: "آپ کا شعبہ", allRoles: "تمام کردار", allSectors: "تمام شعبے", results: (n: number) => `${n} حل`, live: "آج کام کرتا ہے", preview: "جھلک", soon: "جلد", onRequest: "درخواست پر", tryNow: "اپنی فائل پر 30 منٹ آزمائیں", tryExample: "ابھی تیار مثال پر آزمائیں", tryWeek: "اپنی فائلوں پر ایک ہفتہ آزمائیں", seePreview: "جھلک دیکھیں", startCompany: "کمپنی کا ٹرائل شروع کریں", startTasleem: "تسلیم کا مفت ٹرائل شروع کریں", openMoney: "Money آزمائیں", askTasleem: "تسلیم سے مانگیں", request: "سروس منگوائیں", details: "تفصیل اور قیمت", from: "سے", quote: "ہر کمپنی کے لیے قیمت پر بات", tasleemPrice: "تسلیم کی سبسکرپشن میں، قیمتیں تسلیم کی سائٹ پر", noPrice: "قیمت لانچ پر بتائی جائے گی", priceLoading: "قیمت لوڈ ہو رہی ہے", vat: "15% VAT سے پہلے", empty: "اس انتخاب سے کوئی حل نہیں ملتا۔", reset: "تمام حل دکھائیں", brandTasleem: "تسلیم" },
});

/** The lowest approved price that covers an offer (after an open offer's discount), from the server's own list. */
export function lowestPrice(skus: readonly string[], rows: readonly PriceRow[]) {
  const priced = rows.filter(row => skus.includes(row.sku) && row.amountHalalas !== null).map(row => ({ halalas: (row.offer?.netHalalas ?? row.amountHalalas) as number, unit: row.unit }));
  return priced.sort((a, b) => a.halalas - b.halalas)[0] ?? null;
}

/** prices: "loading" while the server's prices are on their way, "failed" when the read failed (the page says so once), "ready" once they are here. */
export type PriceState = "loading" | "failed" | "ready";

export function OfferPrice({ offer, rows, language, prices = "ready" }: { offer: Offer; rows: readonly PriceRow[]; language: Language; prices?: PriceState }) {
  const t = useStoreTexts(language);
  if (offer.kind === "package") return <p className="text-sm font-semibold" data-price-line="quote">{t.quote}</p>;
  if (offer.brand === "TASLEEM") return <p className="text-sm font-semibold" data-price-line="tasleem">{t.tasleemPrice}</p>;
  // an offer with approved prices is never told "announced at launch" while those prices load or fail to load
  if (offer.pitch.priceSkus.length && prices !== "ready") return prices === "loading" ? <p className="h-7 w-40 max-w-full animate-pulse rounded-md bg-muted" data-price-line="loading" aria-busy="true" aria-label={t.priceLoading} /> : null;
  const price = lowestPrice(offer.pitch.priceSkus, rows);
  if (!price) return <p className="text-sm font-semibold" data-price-line="none">{t.noPrice}</p>;
  return (
    <p className="text-sm" data-price-line="live">
      <span className="text-muted-foreground">{t.from} </span><b className="text-lg">{storeMoney(price.halalas, language)}</b> <span className="text-muted-foreground">{unitLabel(price.unit, language)} · {t.vat}</span>
    </p>
  );
}

export function ReadinessBadge({ offer, language }: { offer: Offer; language: Language }) {
  const t = useStoreTexts(language);
  // a TASLEEM product not open to visitors yet (TASLEEM Money: its card asks TASLEEM through the contact page) reads «on request», not «works today»,
  // so the badge never promises what the button beside it cannot open (D127, 2026-12-22)
  const state = offer.kind === "service" || (offer.item?.platform === "TASLEEM" && offer.item.status !== "ready") ? "request" : offer.pitch.readiness;
  return <span className="shrink-0" data-readiness={state}><Badge tone={state === "live" ? "success" : state === "request" ? "info" : state === "preview" ? "warning" : "neutral"}>{state === "live" ? t.live : state === "request" ? t.onRequest : state === "preview" ? t.preview : t.soon}</Badge></span>;
}

/** DASHIO's name is written the same in every language (its wordmark). */
const DASHIO_WORDMARK = "DASHIO";

export function BrandMark({ brand, language }: { brand: Offer["brand"]; language: Language }) {
  const t = useStoreTexts(language);
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold" data-brand={brand}>
      <img src={brand === "DASHIO" ? "/brand/icon-primary.svg" : "/brand/partner/tasleem-mark.svg"} alt="" width={18} height={18} className="rounded-[5px] bg-white p-px" />
      <span dir={brand === "DASHIO" ? "ltr" : undefined}>{brand === "DASHIO" ? DASHIO_WORDMARK : t.brandTasleem}</span>
    </span>
  );
}

/** The one action that moves the buyer forward, then the page with the details and the price. A product that is coming has only its page. */
export function OfferActions({ offer, language, actions, primaryClass, secondaryClass, bare = false }: { offer: Offer; language: Language; actions: StoreActions; primaryClass: string; secondaryClass: string; bare?: boolean }) {
  const t = useStoreTexts(language);
  const lang: CatalogLanguage = language;
  let primary: React.ReactNode = null;
  if (offer.kind === "tool") primary = <button type="button" className={primaryClass} data-cta="try-tool" onClick={() => actions.tryTool(offer.id)}>{toolStaticPath(offer.id) ? t.tryExample : offer.pitch.readiness === "live" ? (offer.id === "ZERO_DATA_ENTRY" ? t.tryWeek : t.tryNow) : t.seePreview}</button>;
  else if (offer.kind === "package") primary = <button type="button" className={primaryClass} data-cta="choose-product" onClick={() => actions.choosePackage(offer.id)}>{t.startCompany}</button>;
  else if (offer.kind === "product") {
    const href = tasleemStart(offer, lang);
    const ask = offer.item?.status !== "ready";
    primary = <a className={primaryClass} href={href} rel="noopener" data-cta={ask ? "ask-tasleem" : "open-tasleem"}>{ask ? t.askTasleem : t.startTasleem}</a>;
  } else if (offer.kind === "service") primary = <button type="button" className={primaryClass} data-cta="custom-service" onClick={() => actions.requestService(offer.id)}>{t.request}</button>;
  // on an offer's own page only the one action is drawn (bare), beside the page's other buttons
  if (bare) return <>{primary}</>;
  return (
    <div className="sl-emp-ft">
      {primary}
      <Link href={offerPath(offer, lang)} className={secondaryClass} data-cta="details">{t.details}</Link>
    </div>
  );
}

// the live-shift buttons (liveShift.css): the aqua for the one action, the outline for the page
const PRIMARY = "sl-btn sl-btn-main";
const SECONDARY = "sl-btn sl-btn-ghost";

export function OfferCard({ offer, rows, language, actions, prices = "ready" }: { offer: Offer; rows: readonly PriceRow[]; language: Language; actions: StoreActions; prices?: PriceState }) {
  const lang: CatalogLanguage = language;
  return (
    <Card as="article" className="sl-emp" data-product={offer.id} data-platform={offer.brand} data-kind={offer.kind} data-status={offer.pitch.readiness === "live" ? "ready" : "preparing"}>
      <div className="sl-emp-hd"><BrandMark brand={offer.brand} language={language} /><ReadinessBadge offer={offer} language={language} /></div>
      <div className="ps-titled"><ProductGlyph id={offer.id} /><h3>{say(offer.pitch.outcome, lang)}</h3></div>
      <p className="text-sm font-semibold" data-name>{offer.name ? (offer.name[lang] ?? say(offer.name, lang)) : null}</p>
      {/* owner 2026-12-23: the moving picture of each offer's own work, on its card too (ProductStage, compact) */}
      <ProductStage id={offer.id} compact />
      <ul className="flex flex-col gap-1.5 text-[15px] leading-7">
        {offer.pitch.outputs.slice(0, 3).map(output => (
          <li key={output.en} className="flex items-start gap-2"><svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true" className="mt-1.5 shrink-0 text-primary"><path d="M3 9.5l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg><span>{say(output, lang)}</span></li>
        ))}
      </ul>
      {offer.pitch.limits && offer.pitch.readiness !== "live" ? <p className="text-sm" data-limits>{say(offer.pitch.limits, lang)}</p> : null}
      <OfferPrice offer={offer} rows={rows} language={language} prices={prices} />
      <OfferActions offer={offer} language={language} actions={actions} primaryClass={PRIMARY} secondaryClass={SECONDARY} />
    </Card>
  );
}

/** The finder: problems as large tiles, then role and sector, then the matching offers. */
export function StoreOffers({ actions, initialNeed = "ALL" }: { actions: StoreActions; initialNeed?: StoreNeed | "ALL" }) {
  const { language } = useLanguage();
  const lang: CatalogLanguage = language;
  const t = useStoreTexts(language);
  const offers = useMemo(() => buildOffers(), []);
  const [filter, setFilter] = useState<OfferFilter>({ need: initialNeed, role: "ALL", sector: "ALL" });
  const prices = trpc.storeCommerce.storefront.useQuery(undefined, { staleTime: 60_000 });
  const rows = (prices.data?.items ?? []) as unknown as PriceRow[];
  const pricesFailed = prices.isError;
  const priceState: PriceState = prices.isError ? "failed" : prices.isPending ? "loading" : "ready";
  const shown = offers.filter(offer => matches(offer, filter));
  const saving = bundleSaving(rows);
  const count = (need: StoreNeed) => offers.filter(offer => matches(offer, { ...filter, need })).length;
  return (
    <>
      <section id="store-needs" className="sl-sec flex flex-col gap-6" aria-labelledby="store-needs-title" data-section="needs">
        <div><h2 id="store-needs-title" className="sl-h2">{t.needsTitle}</h2><p className="sl-h2-line">{t.needsLine}</p></div>
        <div className="grid grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-3" role="group" aria-label={t.needsTitle}>
          {STORE_NEEDS.map(need => {
            const active = filter.need === need.id;
            return (
              <button key={need.id} type="button" aria-pressed={active} data-need={need.id} onClick={() => setFilter(current => ({ ...current, need: active ? "ALL" : need.id }))}
                className={`store-need flex min-h-20 flex-col items-start gap-1 rounded-[calc(var(--radius)+4px)] border p-3 text-start sm:min-h-24 sm:p-4 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-card-foreground hover:border-primary"}`}>
                <span className="text-sm font-bold sm:text-base">{say(need.title, lang)}</span>
                <span className={`hidden text-sm leading-6 sm:block ${active ? "" : "text-muted-foreground"}`}>{say(need.pain, lang)}</span>
                <span className="mt-auto text-xs font-semibold" data-count>{t.results(count(need.id))}</span>
              </button>
            );
          })}
        </div>
      </section>
      <section id="store-offers" className="flex flex-col gap-5 pb-10" aria-label={t.allNeeds} data-section="offers">
        <div className="sl-filters">
          <Segmented layout="grid" columns={3} label={t.role} value={filter.role} onValueChange={value => setFilter(current => ({ ...current, role: value as StoreRole | "ALL" }))} options={[{ value: "ALL", label: t.allRoles }, ...STORE_ROLES.map(role => ({ value: role.id, label: say(role.title, lang) }))]} />
          <Segmented layout="grid" columns={3} label={t.sector} value={filter.sector} onValueChange={value => setFilter(current => ({ ...current, sector: value as StoreSector | "ALL" }))} options={[{ value: "ALL", label: t.allSectors }, ...STORE_SECTORS.map(sector => ({ value: sector.id, label: say(sector.title, lang) }))]} />
        </div>
        <p className="text-sm font-semibold" role="status" aria-live="polite" data-results>{t.results(shown.length)}</p>
        {pricesFailed ? <p className="text-sm" role="alert" data-prices-failed>{t.pricesFailed}</p> : null}
        {shown.length ? (
          <div className="sl-roster">{shown.map(offer => <OfferCard key={offer.id} offer={offer} rows={rows} language={language} actions={actions} prices={priceState} />)}</div>
        ) : (
          <div className="flex flex-col items-start gap-2"><p className="text-sm">{t.empty}</p><button type="button" className={SECONDARY} onClick={() => setFilter({ need: "ALL", role: "ALL", sector: "ALL" })}>{t.reset}</button></div>
        )}
      </section>
      {saving ? (
        <section className="sl-buy mb-10" aria-label={t.bundleTitle} data-section="bundle">
          <div><h2 className="sl-h2">{t.bundleTitle}</h2><p className="mt-2" data-saving>{t.bundleLine(storeMoney(saving.bundle, language), storeMoney(saving.separately, language))} <span className="text-muted-foreground">{t.vat}</span></p></div>
          <button type="button" className={PRIMARY} data-cta="bundle-trial" onClick={() => actions.tryTool("ZERO_DATA_ENTRY")}>{t.tryWeek}</button>
        </section>
      ) : null}
    </>
  );
}
