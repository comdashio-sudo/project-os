import { useState } from "react";
import { Button } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import { parseProjectMonthlyPlan } from "@shared/projectMonthlyPlan";

const labels = {
  ar: { title: "المخطط الشهري للمشروع", help: "ألصق الشهر بصيغة YYYY-MM والنسبة التراكمية من 0 إلى 100 في كل سطر. أدخل كامل المنحنى بترتيب الشهور.", save: "احفظ المنحنى المخطط", invalid: "تحقق من ترتيب الشهور والنسب التراكمية.", done: "حُفظت أشهر المخطط" },
  en: { title: "Project monthly plan", help: "Paste one YYYY-MM month and its cumulative percentage (0–100) per line. Include the full curve in month order.", save: "Save planned curve", invalid: "Check the month order and cumulative percentages.", done: "Planned months saved" },
  ur: { title: "منصوبے کا ماہانہ پلان", help: "ہر سطر میں YYYY-MM مہینہ اور مجموعی فیصد (0–100) پیسٹ کریں۔ تمام مہینے ترتیب سے شامل کریں۔", save: "منصوبہ محفوظ کریں", invalid: "مہینوں کی ترتیب اور مجموعی فیصد چیک کریں۔", done: "منصوبہ شدہ مہینے محفوظ ہو گئے" },
};

export function ProjectMonthlyPlanImport({ tenantId, projectId }: { tenantId: string; projectId: string }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, labels);
  const [text, setText] = useState("");
  const points = parseProjectMonthlyPlan(text);
  const utils = trpc.useUtils();
  const scope = { tenantId, projectId };
  const save = trpc.pmcSite.saveMonthlyPlan.useMutation({
    onSuccess: () => Promise.all([utils.pmc.progressBoard.invalidate(scope), utils.pmcSite.curve.invalidate(scope)]),
  });

  return <section className="space-y-3 rounded-xl border border-border p-4" aria-label={t.title}>
    <h3 className="text-sm font-semibold">{t.title}</h3>
    <label className="block space-y-2 text-sm">
      <span>{t.help}</span>
      <textarea dir="ltr" rows={5} maxLength={30_000} value={text} disabled={save.isPending}
        className="block w-full rounded-lg border border-border bg-background p-2"
        onChange={event => { setText(event.target.value); save.reset(); }} />
    </label>
    {text.trim() && !points ? <p role="alert">{t.invalid}</p> : null}
    {points ? <p dir="ltr" className="text-start text-sm">{points[0].month.slice(0, 7)} → {points.at(-1)!.month.slice(0, 7)} · {points.length}</p> : null}
    <Button disabled={!points || save.isPending} onClick={() => save.mutate({ ...scope, text })}>{t.save}</Button>
    {save.data ? <p role="status">{t.done} · {save.data.months}</p> : null}
    {save.error ? <p role="alert">{getLocalizedProjectError(save.error, language)}</p> : null}
  </section>;
}
