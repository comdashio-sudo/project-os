// Owner's review of 2026-12-25 (three ways to buy): where a tool of ours does the same job as a service, the service's card says the ways plainly: use the
// tool yourself, we do it for you, or we automate it. Words only: no new price and no bundle. What the first way promises follows the tool's real state
// (shared/storeCatalog.ts ownFileOpen), so opening a tool changes the sentence here with nothing else to edit. The third way is the service «one workflow
// automated» with its own price; a service whose result does not repeat (a feasibility study) has no third way.
import { DASHIO_TOOLS, ownFileOpen, pageGate, storeRemoved, toolSlug } from "./storeCatalog";
import type { ServiceWords } from "./storeServices";

const w = (ar: string, en: string, ur: string): ServiceWords => ({ ar, en, ur });
/** `tool`: none when the tool that did the job was taken off the store (STORE_REMOVED): the card then keeps the other two ways. */
export type ServiceWay = { tool?: string; auto?: ServiceWords };

const FORM = w("نبني لك نموذج إدخال يملأ جدولك وحده، فلا تعود تنقل من الورق.", "We build you an entry form that fills your table by itself, so nothing is copied from paper again.", "ہم اندراج کا فارم بناتے ہیں جو آپ کا جدول خود بھرتا ہے، پھر کاغذ سے کچھ نقل نہیں کرنا پڑتا۔");
const WEEKLY = w("تُجمع أرقامك ويُنشأ تقريرك كل أسبوع وحده، ويصل إلى بريدك.", "Your figures are gathered and your report is made by itself each week, and arrives in your e-mail.", "آپ کے اعداد جمع ہو کر رپورٹ ہر ہفتے خود بنتی ہے اور ای میل پر پہنچتی ہے۔");
const REMIND = w("تُتابع الدفعات والفواتير وحدها، ويصل تنبيه بما تأخر منها.", "Payments and invoices are followed by themselves, and you get a reminder of what is late.", "ادائیگیاں اور انوائس خود دیکھے جاتے ہیں، اور تاخیر والوں کی یاد دہانی ملتی ہے۔");

const WAYS: Readonly<Record<string, ServiceWay>> = {
  DOCS_TO_EXCEL_100: { tool: "ZERO_DATA_ENTRY", auto: FORM },
  DOCS_TO_EXCEL: { tool: "ZERO_DATA_ENTRY", auto: FORM },
  EXCEL_DASHBOARD: { tool: "INSTANT_DASHBOARD", auto: WEEKLY },
  POWER_BI_ONE_PAGE: { tool: "INSTANT_DASHBOARD", auto: WEEKLY },
  REPORT_TEMPLATE: { tool: "REPORT_FACTORY", auto: WEEKLY },
  PROJECT_CASHFLOW: { tool: "CASHFLOW_SIMULATOR", auto: REMIND },
  FEASIBILITY_STUDY: { tool: "INVEST" },
};
export const SERVICE_WAYS: Readonly<Record<string, ServiceWay>> = Object.fromEntries(Object.entries(WAYS)
  .map(([service, way]): [string, ServiceWay] => [service, way.tool && storeRemoved(way.tool) ? { auto: way.auto } : way]).filter(([, way]) => way.tool || way.auto));
/** The service that does the third way. */
export const AUTO_SERVICE = "SMALL_AUTOMATION";
/** `xml`: the tool's own reader is closed, and its page opens the free check of a month's e-invoices (XML) on the buyer's own files instead (PAGE_GATE): the way says that, and that paper is not read. */
export const wayTool = (id: string) => { const item = DASHIO_TOOLS.find(tool => tool.id === id)!; return { name: item.name, path: `/products/${toolSlug(id)}`, own: ownFileOpen(id), xml: !ownFileOpen(id) && pageGate(id) === "ZDE_XML" }; };
