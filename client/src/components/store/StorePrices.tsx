import { forBuyers } from "@shared/storeCatalog";
import { Badge, Card } from "@/components/ds";
import { formatDateTime } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import React from "react";
import { priceName } from "@shared/storeMarketingUr";
import { storeMoney, unitLabel, withVat } from "./money";

// D126-STORE (owner, 2026-12-21: «اعتمد الأسعار»): the store's prices as the SERVER holds them (server/storeCommerce.ts storefront), each before the 15% VAT with
// the VAT beside it. An open offer shows its price with the original struck through, when it ends, and the seats left when the owner chose to show them.
// A checkout never takes a number from this page: the server computes it again.
export function StorePrices() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "الأسعار", line: "كل الأسعار بالريال قبل ضريبة القيمة المضافة 15%.", vat: "الضريبة", quote: "عرض سعر", ends: "ينتهي", seats: (n: number) => `بقي ${n} ${n === 1 ? "مقعد" : "مقاعد"}`, was: "بدلاً من", loading: "نحمّل الأسعار…" },
    en: { title: "Prices", line: "All prices in SAR before the 15% VAT.", vat: "VAT", quote: "On quote", ends: "Ends", seats: (n: number) => `${n} ${n === 1 ? "seat" : "seats"} left`, was: "instead of", loading: "Loading prices…" },
    ur: { title: "قیمتیں", line: "تمام قیمتیں 15% VAT سے پہلے ریال میں۔", vat: "ٹیکس", quote: "قیمت پر بات", ends: "ختم", seats: (n: number) => `${n} نشستیں باقی`, was: "بجائے", loading: "قیمتیں لوڈ ہو رہی ہیں…" },
  });
  const query = trpc.storeCommerce.storefront.useQuery(undefined, { staleTime: 60_000 });
  const items = forBuyers({ items: query.data?.items ?? [] }).items;
  return (
    <section id="store-prices" className="flex flex-col gap-3" aria-label={t.title} data-section="prices">
      <div><h2 className="text-xl font-semibold">{t.title}</h2><p className="text-sm text-muted-foreground">{t.line}</p></div>
      {query.isLoading ? <p className="text-sm" role="status">{t.loading}</p> : null}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {items.map(item => (
          <Card as="article" key={item.sku} className="flex flex-col gap-2 p-4" data-price={item.sku}>
            <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="text-base font-semibold">{priceName(item.name, language)}</h3>{item.offer ? <Badge tone="success">{priceName(item.offer.title, language)}</Badge> : null}</div>
            {item.amountHalalas === null ? <p className="text-lg font-bold">{t.quote}</p> : item.offer ? (
              <div className="flex flex-col gap-0.5">
                <p className="text-2xl font-bold" data-net>{storeMoney(item.offer.netHalalas as number, language)} <span className="text-sm font-normal text-muted-foreground">{unitLabel(item.unit, language)}</span></p>
                <p className="text-sm text-muted-foreground">{t.was} <s data-was>{storeMoney(item.amountHalalas, language)}</s> · {t.vat} {storeMoney(item.offer.netVatHalalas, language)} · <span data-with-vat>{withVat(item.offer.netHalalas as number, language, item.offer.netVatHalalas as number)}</span></p>
                <p className="text-sm">{t.ends}: {formatDateTime(item.offer.endsAt, language)}{item.offer.seatsLeft !== null ? <> · <b data-seats>{t.seats(item.offer.seatsLeft)}</b></> : null}</p>
              </div>
            ) : (
              <div className="flex flex-col gap-0.5">
                <p className="text-2xl font-bold">{storeMoney(item.amountHalalas, language)} <span className="text-sm font-normal text-muted-foreground">{unitLabel(item.unit, language)}</span></p>
                <p className="text-sm text-muted-foreground">{t.vat} {storeMoney(item.vatHalalas as number, language)} · <span data-with-vat>{withVat(item.amountHalalas as number, language, item.vatHalalas as number)}</span></p>
              </div>
            )}
          </Card>
        ))}
      </div>
    </section>
  );
}
