// The sales reference as a table to read (owner's order 2026-12-26): every service and tool with its state, price with VAT, days, what we need and its page.
//   node --import tsx scripts/sales-catalog.mts            Markdown, in Arabic
//   node --import tsx scripts/sales-catalog.mts --json     the same lines as JSON, for the ready replies
// Prices are the approved table in the code. The six services with a price row in the store's admin show that row live, so check them after a price change.
import { salesCatalog, type SalesLine } from "../shared/salesCatalog";
import { workingDays } from "../shared/storeServices";

const STATE: Record<SalesLine["state"], string> = { order: "تُطلب اليوم", quote: "بعرض سعر مكتوب", soon: "قيد التطوير، لا تُباع", try: "تجربة مجانية، والبيع لم يُفتح", example: "مثال جاهز فقط، لا تُباع", sale: "تُباع" };
const riyals = (halalas: number) => String(halalas / 100);
const lines = salesCatalog();
if (process.argv.includes("--json")) console.log(JSON.stringify(lines, null, 1));
else {
  console.log("| الرمز | الخدمة أو الأداة | الحالة | عادي شاملاً الضريبة | مستعجل شاملاً الضريبة | نحتاج من العميل | الصفحة | نموذج |\n|---|---|---|---|---|---|---|---|");
  for (const line of lines) {
    const price = (at: number) => (line.prices[at] ? `${riyals(line.prices[at].total)} ريال، ${workingDays(line.prices[at].days, "ar")}` : "");
    console.log(`| ${[line.id, line.name.ar, line.checking ? "في الفحص الأخير، بعرض سعر ولا تُطلب بعد" : STATE[line.state], price(0), line.kind === "ai" && line.prices[1] ? `لا مستعجل. الخيار الثاني: ${price(1)}` : price(1), line.needs.map(one => one.ar).join("، "), line.path, line.sample ?? ""].join(" | ")} |`);
  }
}
