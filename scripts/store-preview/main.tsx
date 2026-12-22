// A static preview of the store (/products and /products/:code) for the owner and for screenshots: the real pages and components, the server's
// answers replaced by fixtures (the approved store prices of drizzle/0081 and no signed-in person). Nothing here reaches a server.
import { trpc } from "@/lib/trpc";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { observable } from "@trpc/server/observable";
import { createRoot } from "react-dom/client";
import React, { useEffect, useState } from "react";
import { Route, Router, Switch } from "wouter";
import { memoryLocation } from "wouter/memory-location";
import { LanguageProvider } from "@/contexts/LanguageContext";
import Products from "@/pages/Products";
import ProductDetail from "@/pages/ProductDetail";
import "./preview.css";
import "./palettes.css";
// colour proposals (owner, 2026-12-22): ?palette=petrol|graphite|sand; no value keeps the live colours
const palette = new URLSearchParams(window.location.search).get("palette");
if (palette) document.documentElement.dataset.palette = palette;

const price = (sku: string, ar: string, en: string, unit: string, amount: number, tools: string[]) => ({ sku, name: { ar, en }, unit, amountHalalas: amount, tools, vatHalalas: Math.round(amount * 0.15), offer: null });
const FIXTURES: Record<string, unknown> = {
  "auth.me": null,
  "storeCommerce.storefront": { vatPercent: 15, items: [
    price("DOCS_EMPLOYEE", "موظف المستندات (Zero Data Entry وAutopilot)", "The documents employee (Zero Data Entry and Autopilot)", "month", 9900, ["ZERO_DATA_ENTRY", "AUTOPILOT"]),
    price("INVEST", "محلل الجدوى (Dashio Invest)", "The feasibility analyst (Dashio Invest)", "month", 9900, ["INVEST"]),
    price("INVEST_STUDY", "محلل الجدوى: دراسة واحدة", "The feasibility analyst: one study", "study", 4500, ["INVEST"]),
    price("DASHIO_THREE", "باقة موظفي داشيو الثلاثة", "The three DASHIO employees bundle", "month", 16900, ["ZERO_DATA_ENTRY", "AUTOPILOT", "INVEST"]),
    price("P6_MONTHLY_UPDATE", "تحديث جدول P6 شهري", "Monthly P6 schedule update", "service", 41900, []),
    price("P6_SMALL", "جدول P6 صغير حتى 300 نشاط", "Small P6 schedule, up to 300 activities", "service", 111900, []),
    price("P6_MEDIUM", "جدول P6 متوسط حتى 1,000 نشاط مع الموارد والتكلفة", "Medium P6 schedule, up to 1,000 activities with resources and cost", "service", 277900, []),
    price("POWER_BI", "لوحة Power BI حتى 5 صفحات ومصدر واحد", "Power BI dashboard, up to 5 pages and one source", "service", 166900, []),
    price("FEASIBILITY_STUDY", "دراسة جدوى عقارية منفذة", "A real-estate feasibility study, done for you", "service", 138900, []),
    price("SMALL_AUTOMATION", "أتمتة صغيرة (Apps Script أو Excel)", "A small automation (Apps Script or Excel)", "service", 111900, []),
  ] },
};
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const fixtureLink: any = () => ({ op }: { op: { path: string } }) => observable(observer => { observer.next({ result: { type: "data", data: FIXTURES[op.path] ?? null } } as never); observer.complete(); });
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const trpcClient = trpc.createClient({ links: [fixtureLink] });
const start = new URLSearchParams(window.location.search).get("page") ?? (window.location.hash.slice(1) ? `/products/${window.location.hash.slice(1)}` : "/products");
const { hook, navigate } = memoryLocation({ path: start, record: true });
// a link to another page of the preview opens it inside the preview; the home link and sign-in stay here and say where they lead
document.addEventListener("click", event => {
  const link = (event.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null;
  const href = link?.getAttribute("href") ?? "";
  if (href.startsWith("/products")) { event.preventDefault(); navigate(href); window.scrollTo(0, 0); }
  else if (href === "/") { event.preventDefault(); navigate("/products"); }
}, true);

function Notice() {
  const [shown, setShown] = useState(false);
  useEffect(() => { const on = () => { setShown(true); window.setTimeout(() => setShown(false), 3500); }; window.addEventListener("preview:login", on); return () => window.removeEventListener("preview:login", on); }, []);
  return shown ? <div role="status" style={{ position: "fixed", insetInline: 16, bottom: 16, zIndex: 50, padding: "12px 16px", borderRadius: 12, background: "#111827", color: "#fff", font: "600 14px/1.5 system-ui" }}>معاينة: في الموقع الحي يفتح هذا الزر التسجيل أو التجربة. · Preview: on the live site this opens sign-up or the trial.</div> : null;
}

createRoot(document.getElementById("root")!).render(
  <trpc.Provider client={trpcClient} queryClient={queryClient}>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <Router hook={hook}>
          <Switch><Route path="/products" component={Products} /><Route path="/products/:code" component={ProductDetail} /><Route component={Products} /></Switch>
        </Router>
        <Notice />
      </LanguageProvider>
    </QueryClientProvider>
  </trpc.Provider>
);
