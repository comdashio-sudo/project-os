import React, { useMemo, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button, Card, CardBody, CardHeader, CardTitle, Field, Select, formatAmount, formatNumber, formatPercent } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { MARKET_QUARTER, compareToMarket, findMarketFigure, marketCities, marketDistricts, marketKinds, marketRegions, settlePick, type MarketPick } from "@shared/investMarket";

// DASHIO Invest, step 8 of the feasibility analyst on screen (shared/investMarket.ts): what registered sales in a district went for, beside the sale
// price the buyer assumes. REGA's open data, bundled with the page (no request, nothing stored). Loaded on its own (React.lazy) so the table stays out
// of the page's first download. One press puts the district's average into the sale price; the done line then offers the calculation.
const kindKey = (k: { type: string; use: string }) => `${k.type}|${k.use}`;

export default function InvestMarketPrices({ price, disabled, onUse, onCalculate }: { price: number; disabled?: boolean; onUse: (pricePerM2: number) => void; onCalculate: () => void }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, TEXT);
  const [pick, setPick] = useState<MarketPick | null>(() => settlePick({ region: "الرياض", city: "الرياض", district: "النرجس", type: "شقة", use: "سكني" }));
  const [applied, setApplied] = useState<number | null>(null);
  const figure = useMemo(() => (pick ? findMarketFigure(pick) : null), [pick]);
  const place = figure ? compareToMarket(price, figure) : null;
  if (!pick) return null;
  const change = (next: Partial<MarketPick>) => { setPick(settlePick({ ...pick, ...next })); setApplied(null); };
  const kinds = marketKinds(pick.region, pick.city, pick.district);
  const sarm2 = (v: number) => `${formatAmount(Math.round(v), 0)} ${t.sarm2}`;
  const quarter = t.quarter(MARKET_QUARTER);
  const appliedNow = applied !== null && applied === price;
  return (
    <Card data-invest-market>
      <CardHeader><CardTitle>{t.title}</CardTitle></CardHeader>
      <CardBody className="flex flex-col gap-4">
        <p className="text-sm text-muted-foreground">{t.intro(quarter)}</p>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Field label={t.region}>{props => <Select {...props} value={pick.region} onValueChange={region => change({ region, city: undefined, district: undefined })} options={marketRegions().map(v => ({ value: v, label: t.regionName(v) }))} />}</Field>
          <Field label={t.city}>{props => <Select {...props} value={pick.city} onValueChange={city => change({ city, district: undefined })} options={marketCities(pick.region).map(v => ({ value: v, label: v === "أخرى" ? t.other : v }))} />}</Field>
          <Field label={t.district}>{props => <Select {...props} value={pick.district} onValueChange={district => change({ district })} options={marketDistricts(pick.region, pick.city).map(v => ({ value: v, label: v === "أخرى" ? t.otherDistricts : v }))} />}</Field>
          <Field label={t.kind}>{props => <Select {...props} value={kindKey(pick)} onValueChange={value => { const [type, use] = value.split("|"); change({ type, use }); }} options={kinds.map(k => ({ value: kindKey(k), label: `${t.type(k.type)} · ${t.use(k.use)}` }))} />}</Field>
        </div>
        {figure ? (
          <>
            <dl className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-[var(--radius)] border border-border bg-card p-3"><dt className="text-xs text-muted-foreground">{t.average}</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{sarm2(figure.average)}</dd><dd className="text-xs text-muted-foreground">{t.deeds(formatNumber(figure.deeds))}</dd></div>
              <div className="rounded-[var(--radius)] border border-border bg-card p-3"><dt className="text-xs text-muted-foreground">{t.lowest}</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{sarm2(figure.lowest)}</dd></div>
              <div className="rounded-[var(--radius)] border border-border bg-card p-3"><dt className="text-xs text-muted-foreground">{t.highest}</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{sarm2(figure.highest)}</dd></div>
            </dl>
            {place ? (
              <p data-market-position={place.position} className={`rounded-lg p-3 text-sm ${place.position === "within" ? "bg-success-soft text-success-soft-foreground" : "bg-warning-soft text-warning-soft-foreground"}`}>
                {t.position(sarm2(price), place.position, formatPercent(Math.abs(place.fromAverage) * 100, 0), place.fromAverage >= 0)}
              </p>
            ) : null}
            {appliedNow ? (
              <div className="flex flex-wrap items-center gap-3 rounded-lg bg-success-soft p-3 text-success-soft-foreground">
                <p role="status" className="flex items-center gap-2 text-sm font-medium"><CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />{t.applied(sarm2(applied))}</p>
                <Button onClick={onCalculate} disabled={disabled}>{t.calculate}</Button>
              </div>
            ) : (
              <Button variant="secondary" className="w-fit" onClick={() => { const value = Math.round(figure.average); onUse(value); setApplied(value); }}>{t.useAverage}</Button>
            )}
          </>
        ) : null}
        <p className="text-xs leading-5 text-muted-foreground">{t.howRead}</p>
        <p className="text-xs leading-5 text-muted-foreground">{t.source(quarter)} <a className="underline underline-offset-2" href="https://rega.gov.sa/البيانات-المفتوحة/" target="_blank" rel="noreferrer">{t.sourceLink}</a></p>
      </CardBody>
    </Card>
  );
}

const QUARTER_AR = ["الأول", "الثاني", "الثالث", "الرابع"];
const quarterOf = (q: string) => { const [year, n] = q.split("-Q"); return { year, n: Number(n) }; };
const AR = {
  title: "أسعار السوق في الحي",
  intro: (q: string) => `متوسط سعر المتر في صفقات البيع المسجلة في الحي، كما نشرته الهيئة العامة للعقار عن ${q}. قارن به سعر البيع الذي افترضته.`,
  quarter: (q: string) => { const { year, n } = quarterOf(q); return `الربع ${QUARTER_AR[n - 1]} ${year}`; },
  region: "المنطقة", city: "المدينة", district: "الحي", kind: "نوع العقار", other: "مدن أخرى", otherDistricts: "أحياء أخرى",
  regionName: (v: string) => v, type: (v: string) => v, use: (v: string) => v,
  sarm2: "ريال/م²", average: "متوسط سعر المتر", lowest: "أدنى سعر متر", highest: "أعلى سعر متر", deeds: (n: string) => `من ${n} صفقة`,
  position: (p: string, where: "below" | "within" | "above", gap: string, over: boolean) => `سعر البيع الذي افترضته ${p}، ${over ? "أعلى" : "أقل"} من متوسط الحي بـ ${gap}. ${where === "within" ? "وهو داخل مدى الصفقات المسجلة." : where === "below" ? "وهو أقل من أدنى صفقة مسجلة، فراجع افتراضك." : "وهو أعلى من أعلى صفقة مسجلة، فراجع افتراضك."}`,
  useAverage: "استعمل متوسط الحي سعراً للبيع", applied: (p: string) => `تم وضع سعر البيع ${p}.`, calculate: "احسب النتائج بالسعر الجديد",
  howRead: "سعر المتر هنا = قيمة الصفقات ÷ مساحة الصكوك. في الأراضي والفلل والأدوار قد تكون مساحة الصك هي مساحة الأرض، فقارن بحذر. الأحياء التي صفقاتها قليلة لا تنشر لها الهيئة متوسطاً. الرقم مرجع للافتراض، وليس تقييماً للعقار.",
  source: (q: string) => `المصدر: الهيئة العامة للعقار، «مؤشرات صفقات البيع»، ${q}، بيانات مفتوحة وفق رخصة البيانات المفتوحة في المملكة.`, sourceLink: "البيانات المفتوحة للهيئة",
};
const TYPE_EN: Record<string, string> = { "أرض": "Land", "شقة": "Apartment", "فيلا": "Villa", "دوبلكس": "Duplex", "دور": "Floor", "عمارة": "Building", "مبنى": "Building", "أخرى": "Other" };
const USE_EN: Record<string, string> = { "سكني": "Residential", "تجاري": "Commercial", "زراعي": "Agricultural", "أخرى": "Other" };
const REGION_EN: Record<string, string> = { "الرياض": "Riyadh", "مكة المكرمة": "Makkah", "الشرقية": "Eastern Province" };
const QUARTER_EN = ["first", "second", "third", "fourth"];
const EN: typeof AR = {
  title: "Market prices by district",
  intro: (q: string) => `The average price per square metre of the sales registered in the district, as the Real Estate General Authority (REGA) published it for the ${q}. Compare your assumed sale price with it.`,
  quarter: (q: string) => { const { year, n } = quarterOf(q); return `${QUARTER_EN[n - 1]} quarter of ${year}`; },
  region: "Region", city: "City", district: "District", kind: "Property type", other: "Other cities", otherDistricts: "Other districts",
  regionName: (v: string) => REGION_EN[v] ?? v, type: (v: string) => TYPE_EN[v] ?? v, use: (v: string) => USE_EN[v] ?? v,
  sarm2: "SAR/m²", average: "Average per m²", lowest: "Lowest per m²", highest: "Highest per m²", deeds: (n: string) => `from ${n} sales`,
  position: (p: string, where: "below" | "within" | "above", gap: string, over: boolean) => `Your assumed sale price, ${p}, is ${gap} ${over ? "above" : "below"} the district average. ${where === "within" ? "It is inside the range of registered sales." : where === "below" ? "It is under the lowest registered sale, so check your assumption." : "It is over the highest registered sale, so check your assumption."}`,
  useAverage: "Use the district average as the sale price", applied: (p: string) => `Sale price set to ${p}.`, calculate: "Calculate with the new price",
  howRead: "Price per m² here is the value of the sales divided by the deed area. For land, villas and floors the deed area can be the plot's, so compare with care. REGA publishes no average for districts with few sales. The figure is a reference for your assumption, not a valuation.",
  source: (q: string) => `Source: Real Estate General Authority (REGA), sales transaction indicators, ${q}, open data under the KSA Open Data License.`, sourceLink: "REGA open data",
};
const TYPE_UR: Record<string, string> = { "أرض": "زمین", "شقة": "اپارٹمنٹ", "فيلا": "ولا", "دوبلكس": "ڈوپلیکس", "دور": "منزل", "عمارة": "عمارت", "مبنى": "عمارت", "أخرى": "دیگر" };
const USE_UR: Record<string, string> = { "سكني": "رہائشی", "تجاري": "تجارتی", "زراعي": "زرعی", "أخرى": "دیگر" };
const REGION_UR: Record<string, string> = { "الرياض": "ریاض", "مكة المكرمة": "مکہ مکرمہ", "الشرقية": "مشرقی صوبہ" };
const QUARTER_UR = ["پہلی", "دوسری", "تیسری", "چوتھی"];
const UR: typeof AR = {
  title: "محلے میں مارکیٹ کی قیمتیں",
  intro: (q: string) => `محلے میں رجسٹرڈ فروخت کی فی مربع میٹر اوسط قیمت، جیسا کہ جنرل رئیل اسٹیٹ اتھارٹی نے ${q} کے لیے شائع کی۔ اپنی فرض کردہ فروخت کی قیمت کا اس سے موازنہ کریں۔`,
  quarter: (q: string) => { const { year, n } = quarterOf(q); return `${year} کی ${QUARTER_UR[n - 1]} سہ ماہی`; },
  region: "علاقہ", city: "شہر", district: "محلہ", kind: "جائیداد کی قسم", other: "دیگر شہر", otherDistricts: "دیگر محلے",
  regionName: (v: string) => REGION_UR[v] ?? v, type: (v: string) => TYPE_UR[v] ?? v, use: (v: string) => USE_UR[v] ?? v,
  sarm2: "ریال/م²", average: "فی م² اوسط", lowest: "فی م² کم ترین", highest: "فی م² زیادہ ترین", deeds: (n: string) => `${n} سودوں سے`,
  position: (p: string, where: "below" | "within" | "above", gap: string, over: boolean) => `آپ کی فرض کردہ فروخت کی قیمت ${p} محلے کی اوسط سے ${gap} ${over ? "زیادہ" : "کم"} ہے۔ ${where === "within" ? "یہ رجسٹرڈ سودوں کی حد کے اندر ہے۔" : where === "below" ? "یہ سب سے کم رجسٹرڈ سودے سے بھی کم ہے، اپنا اندازہ دوبارہ دیکھیں۔" : "یہ سب سے زیادہ رجسٹرڈ سودے سے بھی زیادہ ہے، اپنا اندازہ دوبارہ دیکھیں۔"}`,
  useAverage: "محلے کی اوسط کو فروخت کی قیمت بنائیں", applied: (p: string) => `فروخت کی قیمت ${p} رکھ دی گئی۔`, calculate: "نئی قیمت سے حساب کریں",
  howRead: "یہاں فی م² قیمت = سودوں کی مالیت ÷ رجسٹری کا رقبہ۔ زمین، ولا اور منزل میں رجسٹری کا رقبہ پلاٹ کا ہو سکتا ہے، اس لیے احتیاط سے موازنہ کریں۔ کم سودوں والے محلوں کی اوسط اتھارٹی شائع نہیں کرتی۔ یہ عدد اندازے کا حوالہ ہے، جائیداد کی قیمت کا تعین نہیں۔",
  source: (q: string) => `ماخذ: جنرل رئیل اسٹیٹ اتھارٹی، فروخت کے سودوں کے اشاریے، ${q}، سعودی اوپن ڈیٹا لائسنس کے تحت کھلا ڈیٹا۔`, sourceLink: "اتھارٹی کا کھلا ڈیٹا",
};
const TEXT = { ar: AR, en: EN, ur: UR };
