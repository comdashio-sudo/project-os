import { formatAmount } from "@/components/ds/format";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { ownFileOpen, storeListed } from "@shared/storeCatalog";
import { ZERO_DATA_ENTRY_SCENE as S } from "@shared/storeScenes/zeroDataEntry";
import React from "react";
import { ProductStage } from "./ProductStage";
import { InstantDashboardScene } from "./scenes/InstantDashboardScene";
import { ZeroDataEntryScene } from "./scenes/ZeroDataEntryScene";
import "./storeWindow.css";

// The store's opening (owner's pick «نافذة حية», 2026-12-24 10:07): one window over the three tools the store lists today (STORE_LISTED), each tab a
// problem in the buyer's words, the first one open on Zero Data Entry catching a real mistake in a made-up invoice (its own reader's output, shared/
// storeScenes/zeroDataEntry.ts). While a tool is closed to the buyer's own file (OWN_FILE_CLOSED) the window speaks only of the example and offers to tell
// the buyer when it opens; no price and no try-out. The tabs are radio buttons and plain CSS, so they switch on the page drawn before the app arrives, and
// the drawing and the app give the window the same reserved height (no jump when the app takes over).
const ALL_TOOLS = [
  { key: "zde", id: "ZERO_DATA_ENTRY", slug: "zero-data-entry" },
  { key: "dash", id: "INSTANT_DASHBOARD", slug: "instant-dashboard" },
  { key: "lens", id: "PROFIT_LENS", slug: "profit-lens" },
] as const;
type Key = (typeof ALL_TOOLS)[number]["key"];
// only what the store lists (STORE_LISTED); the window never says how many products the store has
const TOOLS = ALL_TOOLS.filter(tool => storeListed(tool.id));
/** A tool in the window is still closed to the buyer's own file: the opening then speaks of examples. */
export const WINDOW_CLOSED = TOOLS.some(tool => !ownFileOpen(tool.id)); // the opening says «on examples» while any of the three is still closed

const WORDS = {
  ar: {
    label: "أدوات تعمل على أمثلة", all: "كل منتجات المتجر وأقسامه",
    tabs: { zde: ["فواتير الموردين تأخذ يومي", "موظف المستندات"], dash: ["ملف مبيعات فوضى", "الداشبورد الفوري"], lens: ["لا أعرف ربحي الحقيقي", "الربح الحقيقي للمتجر"] } as Record<Key, readonly [string, string]>,
    today: { zde: "شاهد كيف قرأ فاتورة مثال، ووضع كل رقم في خانته، وكشف خطأ إجماليها.", dash: "شاهد كيف يحوّل ملف مبيعات مثال كما هو إلى مؤشرات ورسوم.", lens: "شاهد كيف يُحسب ربح متجر مثال بعد العمولة والشحن والإعلان." } as Record<Key, string>,
    open: { zde: "ارفع الفاتورة كما هي، فتخرج خاناتها في Excel وتُراجع ضريبتها وإجماليها.", dash: "ارفع ملف المبيعات كما يخرج من نظامك، فتظهر مؤشراته ورسومه.", lens: "أدخل سعر منتجك وتكاليفه، فيُحسب صافي ربحك من كل طلب." } as Record<Key, string>,
    found: "الخطأ الذي كشفه",
    sum: (amount: string, vat: string, computed: string) => `المبلغ ${amount} + الضريبة ${vat} = ${computed}`,
    stated: (stated: string) => `المكتوب في الفاتورة ${stated}: `,
    gap: (gap: string, over: boolean) => `${over ? "يزيد" : "ينقص"} ${gap} ريال`,
    checks: "الفحوص الثلاثة", vat15: "الضريبة = 15% من المبلغ", total: "المبلغ + الضريبة = الإجمالي", vatNumber: "الرقم الضريبي: 15 خانة", not: "لا",
    example: "مثال تفاعلي", notify: "أخبرني حين يُفتح لملفي", notifyLine: "اليوم مثال فقط. ملفك يُفتح حين تجتاز الأداة فحص الدقة.",
    tryIt: "جرّبه", seeExample: "شاهد المثال", whole: "شاهد الملف كاملاً",
  },
  en: {
    label: "Tools at work on examples", all: "Every product and section in the store",
    tabs: { zde: ["Supplier invoices eat my day", "Zero Data Entry"], dash: ["A messy sales file", "Instant Dashboard"], lens: ["I don't know my true profit", "Profit Lens"] } as Record<Key, readonly [string, string]>,
    today: { zde: "Watch it read a sample invoice, put every figure in its cell, and catch the error in its total.", dash: "Watch it turn a sample sales file, as it is, into figures and charts.", lens: "Watch it work out a sample store's profit after fees, shipping and ads." } as Record<Key, string>,
    open: { zde: "Upload the invoice as it is: its fields come out in Excel and its VAT and total are checked.", dash: "Upload the sales file as your system exports it, and see its figures and charts.", lens: "Enter your product's price and costs, and see your net profit on every order." } as Record<Key, string>,
    found: "The error it caught",
    sum: (amount: string, vat: string, computed: string) => `Amount ${amount} + VAT ${vat} = ${computed}`,
    stated: (stated: string) => `The invoice says ${stated}: `,
    gap: (gap: string, over: boolean) => `SAR ${gap} too ${over ? "much" : "little"}`,
    checks: "The three checks", vat15: "VAT = 15% of the amount", total: "Amount + VAT = total", vatNumber: "VAT number: 15 digits", not: "not",
    example: "Worked example", notify: "Tell me when it opens to my file", notifyLine: "Today it is an example only. Your file opens once the tool passes its accuracy check.",
    tryIt: "Try it", seeExample: "See the example", whole: "See the whole file",
  },
  ur: {
    label: "مثالوں پر کام کرتے ٹولز", all: "اسٹور کی تمام مصنوعات اور حصے",
    tabs: { zde: ["سپلائر کی انوائسز میرا دن لے لیتی ہیں", "دستاویزات کا ملازم"], dash: ["بکھری ہوئی سیلز فائل", "فوری ڈیش بورڈ"], lens: ["اپنا اصل منافع نہیں جانتا", "اسٹور کا اصل منافع"] } as Record<Key, readonly [string, string]>,
    today: { zde: "دیکھیں یہ ایک مثالی انوائس کیسے پڑھتا ہے، ہر رقم اس کے خانے میں رکھتا ہے، اور کل کی غلطی پکڑتا ہے۔", dash: "دیکھیں یہ ایک مثالی سیلز فائل کو جیسی ہے ویسی اشاریوں اور چارٹس میں کیسے بدلتا ہے۔", lens: "دیکھیں ایک مثالی اسٹور کا منافع کمیشن، شپنگ اور اشتہار کے بعد کیسے نکلتا ہے۔" } as Record<Key, string>,
    open: { zde: "انوائس جیسی ہے اپ لوڈ کریں: اس کے خانے Excel میں آتے ہیں اور ٹیکس اور کل جانچے جاتے ہیں۔", dash: "سیلز فائل جیسی آپ کا سسٹم نکالتا ہے اپ لوڈ کریں، اور اس کے اشاریے اور چارٹس دیکھیں۔", lens: "اپنی چیز کی قیمت اور لاگت درج کریں، اور ہر آرڈر پر خالص منافع دیکھیں۔" } as Record<Key, string>,
    found: "پکڑی گئی غلطی",
    sum: (amount: string, vat: string, computed: string) => `رقم ${amount} + ٹیکس ${vat} = ${computed}`,
    stated: (stated: string) => `انوائس میں لکھا ہے ${stated}: `,
    gap: (gap: string, over: boolean) => `${gap} ریال ${over ? "زیادہ" : "کم"}`,
    checks: "تین جانچیں", vat15: "ٹیکس = رقم کا 15%", total: "رقم + ٹیکس = کل", vatNumber: "ٹیکس نمبر: 15 ہندسے", not: "نہ کہ",
    example: "مثال", notify: "میری فائل کے لیے کھلنے پر بتائیں", notifyLine: "آج صرف مثال ہے۔ ٹول درستگی کی جانچ پاس کرے تو آپ کی فائل کھلتی ہے۔",
    tryIt: "آزمائیں", seeExample: "مثال دیکھیں", whole: "پوری فائل دیکھیں",
  },
};

/** The invoice the window opens on: the store's 1,200 + 180 against a stated 1,400. */
const CAUGHT = S.invoices.find(invoice => invoice.id === "total") ?? S.invoices[0];

export function StoreWindow() {
  const { language } = useLanguage();
  const t = pickLanguage(language, WORDS);
  const c = CAUGHT.checks;
  const pane = (key: Key, id: string, slug: string) => {
    const open = ownFileOpen(id);
    const line = (open ? t.open : t.today)[key];
    const action = open
      ? <a className="sl-btn sl-btn-main" href={`/products/${slug}`} data-cta={`window-try-${key}`}>{t.tryIt}</a>
      : <><a className="sl-btn sl-btn-main" href="#store-lead" data-cta={`window-notify-${key}`}>{t.notify}</a><p className="sw-note">{t.notifyLine}</p></>;
    return (
      <div className="sw-pane" data-pane={key} key={key}>
        <div className="sw-buy">
          <h2 className="sw-name">{t.tabs[key][1]}</h2>
          <p className="sw-line">{line}</p>
          {key === "zde" ? <>
            <div className="sw-found" data-found>
              <b>{t.found}</b>
              <span dir="auto">{t.sum(formatAmount(CAUGHT.subtotal), formatAmount(CAUGHT.vat), formatAmount(c.total.computed))}</span>
              <span>{t.stated(formatAmount(c.total.stated))}<strong>{t.gap(formatAmount(Math.abs(c.total.gap)), c.total.gap > 0)}</strong></span>
            </div>
            <ul className="sw-checks" aria-label={t.checks}>
              <li data-ok={c.vat15.ok ? "1" : "0"}>{t.vat15}<span dir="ltr">{formatAmount(c.vat15.stated)}</span></li>
              <li data-ok={c.total.ok ? "1" : "0"}>{t.total}<span dir="auto">{c.total.ok ? formatAmount(c.total.stated) : `${formatAmount(c.total.computed)} ${t.not} ${formatAmount(c.total.stated)}`}</span></li>
              <li data-ok={c.vatNumber.ok ? "1" : "0"}>{t.vatNumber}<span dir="ltr">{c.vatNumber.digits}</span></li>
            </ul>
          </> : null}
          {open ? null : <span className="sw-tag">{t.example}</span>}
          {action}
        </div>
        {/* the example's own figures (site check, 2026-12-25: this tab promised to show the profit and showed an empty space) */}
        {key === "lens" ? <div className="sw-lens"><ProductStage id={id} compact /><a className="sl-btn sl-btn-ghost" href={`/products/${slug}`} data-cta="window-see-lens">{t.seeExample}</a></div> : (
          <div className="sw-scene">
            {key === "zde" ? <ZeroDataEntryScene /> : <InstantDashboardScene />}
            <a className="sw-more" href={`/products/${slug}`} data-cta={`window-whole-${key}`}>{t.whole}</a>
          </div>
        )}
      </div>
    );
  };
  // the copy drawn at build time and the app's copy sit in the page together until the drawing is taken away, so each has its own radio group: with
  // one shared name, the app's first tab unchecked the drawing's, which hid the drawing's pane and made the page jump (cold visit, 2026-12-24: 0.43)
  const own = import.meta.env.SSR ? "swd" : "sw"; // the build-time drawing is rendered by the SSR build (client/src/ssr/storeEntry.tsx), where a window may be stubbed
  return (
    <section id="store-window" className="sw" aria-label={t.label} data-section="window">
      {TOOLS.map(({ key }, index) => <input key={key} type="radio" name={`${own}-tab`} id={`${own}-${key}`} data-k={key} className="sw-r" defaultChecked={index === 0} aria-label={t.tabs[key][1]} />)}
      <div className="sw-tabs">{TOOLS.map(({ key }) => <label key={key} htmlFor={`${own}-${key}`} className="sw-tab" data-tab={key}><b>{t.tabs[key][0]}</b><span>{t.tabs[key][1]}</span></label>)}</div>
      {TOOLS.map(({ key, id, slug }) => pane(key, id, slug))}
      <a className="sw-all" href="#store-needs" data-cta="window-all">{t.all}</a>
    </section>
  );
}
