// Owner's order 2026-12-25 (MASTER EXECUTION ORDER 10/10, section 2): the store arranged around three ways of getting the work done. The visitor picks
// the way first, then the need or the sector inside it. Every offer belongs to one way; nothing is removed, a product in testing keeps its honest state.
//   self — «أنجزها بنفسك»: the tools a buyer runs on his own data (shared/storeCatalog.ts DASHIO_TOOLS)
//   done — «ننجزها لك»: the done-for-you services (shared/storeServices.ts)
//   auto — «اجعلها تعمل تلقائياً»: the digital employees that keep working on their own, and the company platforms (DASHIO packages, TASLEEM)
export type StorePath = "self" | "done" | "auto";
export const STORE_PATHS: readonly StorePath[] = ["self", "done", "auto"];

/** Tools that work on their own once set up (a digital employee), not a tool the buyer runs each time. The 30-products thread adds its own here. */
export const AUTO_TOOLS: readonly string[] = ["COLLECTIONS", "AUTOPILOT", "FOLLOW_UP_WHATSAPP"];
/** The need whose tools are all digital employees (shared/storeMarketing.ts STORE_NEEDS). */
export const AUTO_NEEDS: readonly string[] = ["agents"];

export function pathOf(offer: { id: string; kind: string; pitch: { needs: readonly string[] } }): StorePath {
  if (offer.kind === "service") return "done";
  if (offer.kind === "package" || offer.kind === "product") return "auto";
  if (AUTO_TOOLS.includes(offer.id) || offer.pitch.needs.some(need => AUTO_NEEDS.includes(need))) return "auto";
  return "self";
}

type W = { ar: string; en: string; ur: string };
export const PATH_WORDS: Readonly<Record<StorePath, { title: W; line: W; unit: (count: number) => W; anchor: string }>> = {
  self: {
    title: { ar: "أنجزها بنفسك", en: "Do it yourself", ur: "خود کریں" },
    line: { ar: "أدوات جاهزة تجرّبها الآن على مثال، وعلى ملفك حين تجتاز فحص الدقة.", en: "Ready tools to try now on a sample, and on your own file once they pass their accuracy check.", ur: "تیار ٹولز جو ابھی نمونے پر آزمائیں، اور درستگی کی جانچ کے بعد اپنی فائل پر۔" },
    unit: n => ({ ar: `${n} أداة`, en: `${n} tools`, ur: `${n} ٹولز` }),
    anchor: "path-self",
  },
  done: {
    title: { ar: "ننجزها لك", en: "We do it for you", ur: "ہم آپ کے لیے کریں" },
    line: { ar: "فريقنا ينفّذ العمل بسعر ومدة واضحين، بسرعتين: عادي ومستعجل.", en: "Our team does the work at a clear price and time, at two speeds: standard and urgent.", ur: "ہماری ٹیم واضح قیمت اور مدت پر کام کرتی ہے، دو رفتاروں میں: عام اور فوری۔" },
    unit: n => ({ ar: `${n} خدمة`, en: `${n} services`, ur: `${n} خدمات` }),
    anchor: "path-done",
  },
  auto: {
    title: { ar: "اجعلها تعمل تلقائياً", en: "Make it run by itself", ur: "اسے خودکار بنائیں" },
    line: { ar: "موظفون رقميون يجهّزون لك العمل وأنت توافق، وأنظمة للشركات تتابع مشاريعها.", en: "Digital employees that prepare the work for you to approve, and systems that keep companies' projects on track.", ur: "ڈیجیٹل ملازم جو کام تیار کرتے ہیں اور آپ منظوری دیتے ہیں، اور کمپنیوں کے منصوبوں کے لیے نظام۔" },
    unit: n => ({ ar: `${n} موظف ونظام`, en: `${n} employees and systems`, ur: `${n} ملازم اور نظام` }),
    anchor: "path-auto",
  },
};
export const PATH_CHOOSER_WORDS: Readonly<{ title: W; line: W }> = {
  title: { ar: "كيف تريد أن تنجز عملك؟", en: "How do you want the work done?", ur: "آپ کام کیسے کروانا چاہتے ہیں؟" },
  line: { ar: "اختر طريقك، ثم حاجتك أو قطاعك.", en: "Pick your way, then your need or your sector.", ur: "اپنا طریقہ چنیں، پھر اپنی ضرورت یا شعبہ۔" },
};
