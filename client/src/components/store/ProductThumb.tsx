import type { Language } from "@/lib/language";
import { pickLanguage } from "@/lib/language";
import { STORE_THUMBS, type StoreThumb } from "@shared/storeThumbs";
import React from "react";
import { ProductGlyph } from "./ProductGlyph";

// A product's small picture in «كل المنتجات» (coordinator 2026-12-24): the result its own scene shows, drawn small, so the list reads as products at work
// and not as a column of icons. Decorative (the product's name and line sit beside it). A product without one keeps its mark. The drawing grows once as
// it comes into view where the browser can tie an animation to scrolling (storeOffers.css), and is drawn whole everywhere else; nothing runs by itself.
const W = 96;
const H = 72;
const n = (value: number) => value.toLocaleString("en-US");

function Invoice({ thumb, language }: { thumb: Extract<StoreThumb, { kind: "invoice" }>; language: Language }) {
  const over = pickLanguage(language, { ar: `يزيد ${thumb.stated - thumb.computed}`, en: `${thumb.stated - thumb.computed} over`, ur: `${thumb.stated - thumb.computed} زیادہ` });
  // the paper, three lines (amount, VAT, stated total), the stated total struck and the reader's own total beside it
  return (
    <>
      <rect x="6" y="5" width="56" height="62" rx="5" className="pt-paper" />
      {[0, 1].map(row => <rect key={row} x="12" y={14 + row * 13} width="18" height="4" rx="2" className="pt-label" />)}
      <text x="56" y="18" className="pt-fig" textAnchor="end">{n(thumb.subtotal)}</text>
      <text x="56" y="31" className="pt-fig" textAnchor="end">{n(thumb.vat)}</text>
      <rect x="12" y="44" width="10" height="4" rx="2" className="pt-label" />
      <text x="56" y="49" className="pt-fig pt-bad" textAnchor="end">{n(thumb.stated)}</text>
      <line x1="31" y1="45.5" x2="58" y2="45.5" className="pt-strike" />
      <g className="pt-pop">
        <rect x="50" y="52" width="42" height="16" rx="8" className="pt-chip" />
        <text x="71" y="63.5" className="pt-chip-text" textAnchor="middle">{n(thumb.computed)}</text>
      </g>
      <text x="77" y="16" className="pt-note pt-bad" textAnchor="middle" direction={language === "en" ? "ltr" : "rtl"}>{over}</text>
    </>
  );
}

function Months({ thumb }: { thumb: Extract<StoreThumb, { kind: "months" }> }) {
  const top = Math.max(...thumb.values);
  const gap = 1.5;
  const width = (W - 12 - gap * (thumb.values.length - 1)) / thumb.values.length;
  const floor = 64;
  return (
    <>
      <line x1="6" y1={floor + 0.5} x2={W - 6} y2={floor + 0.5} className="pt-axis" />
      {thumb.values.map((value, index) => {
        const height = Math.max(2, (value / top) * 42);
        const last = index === thumb.values.length - 1;
        return (
          <rect
            key={index}
            x={6 + index * (width + gap)}
            y={floor - height}
            width={width}
            height={height}
            rx="1"
            className={`pt-col${index === thumb.best ? " pt-best" : ""}${last && thumb.partialLast ? " pt-partial" : ""}`}
            style={{ animationDelay: `${index * 18}ms` }}
          />
        );
      })}
      <text x="8" y="14" className="pt-note pt-ok" direction="ltr">{`${thumb.growthPct > 0 ? "+" : ""}${thumb.growthPct}%`}</text>
    </>
  );
}

function Channels({ thumb, language }: { thumb: Extract<StoreThumb, { kind: "channels" }>; language: Language }) {
  const names = pickLanguage(language, { ar: ["الصالة", "التطبيق"], en: ["Shop", "App"], ur: ["دکان", "ایپ"] });
  const scale = 30 / Math.max(Math.abs(thumb.dine), Math.abs(thumb.app));
  const zero = W / 2;
  const rows = [
    { name: names[0], value: thumb.dine, y: 20 },
    { name: names[1], value: thumb.app, y: 48 },
  ];
  // one bar each side of zero: what the dish leaves in the shop, and what it leaves (or costs) on the app, at the same menu price
  return (
    <>
      <line x1={zero} y1="8" x2={zero} y2="66" className="pt-axis" />
      {rows.map(row => {
        const length = Math.max(2, Math.abs(row.value) * scale);
        const good = row.value >= 0;
        return (
          <g key={row.name}>
            <text x={W - 6} y={row.y - 4} className="pt-note" direction={language === "en" ? "ltr" : "rtl"} textAnchor={language === "en" ? "end" : "start"}>{row.name}</text>
            <rect x={good ? zero : zero - length} y={row.y} width={length} height="9" rx="2" className={`pt-bar${good ? " pt-good" : " pt-loss"}`} />
            <text x={good ? zero - 3 : zero + 3} y={row.y + 8} className={`pt-fig${good ? " pt-ok" : " pt-bad"}`} textAnchor={good ? "end" : "start"} direction="ltr">{`${good ? "+" : "−"}${Math.abs(row.value).toFixed(2)}`}</text>
          </g>
        );
      })}
    </>
  );
}

/** The product's small picture, or its mark when it has none yet. */
export function ProductThumb({ id, language }: { id: string; language: Language }) {
  const thumb = STORE_THUMBS[id];
  if (!thumb) return <ProductGlyph id={id} />;
  return (
    <svg className="pt" data-thumb={thumb.kind} data-offer={id} viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true" focusable="false" direction="ltr">
      {thumb.kind === "invoice" ? <Invoice thumb={thumb} language={language} /> : thumb.kind === "months" ? <Months thumb={thumb} /> : <Channels thumb={thumb} language={language} />}
    </svg>
  );
}
