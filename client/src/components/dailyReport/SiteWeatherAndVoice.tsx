// Q-89: three helpers of the daily report's header and work lines.
//   useSiteWeather — the day's weather, highest temperature and wind from the site's coordinates (server/siteWeather.ts, MET Norway). A new report whose three
//                    fields are still empty is filled once; the writer can change any of them, and «fill from the weather» fills again on demand.
//   DictateButton  — the summary by voice: the browser's own speech recognition writes the words into the field (nothing is recorded or stored; no audio leaves
//                    through the platform). Hidden where the browser has none.
//   ZoneBlockPicker — a work line's zone and block lists (from the project's PMC units) that narrow the villa numbers offered.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { Button, Select } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";

const text = {
  ar: {
    filled: "مُلئ الطقس والحرارة والرياح تلقائيًا من MET Norway لساعات العمل؛ عدّلها إن لزم.", fill: "املأ من الطقس", noLocation: "حدّد إحداثيات الموقع في «القوائم المرجعية ← الموقع والطقس» ليُملأ الطقس تلقائيًا.",
    unavailable: "تعذّر جلب الطقس الآن؛ املأه يدويًا.", outOfRange: "الطقس التلقائي متاح لليوم والأيام القادمة فقط؛ املأه يدويًا ليوم سابق.", noData: "لا بيانات طقس لساعات العمل في هذا اليوم.",
    dictate: "إملاء الملخص بالصوت", stop: "إيقاف الإملاء", listening: "يستمع… تحدّث ثم أوقف.", zone: "المنطقة", block: "البلوك", all: "الكل",
  },
  en: {
    filled: "Weather, temperature and wind filled from MET Norway for the working hours; change them if needed.", fill: "Fill from the weather", noLocation: "Set the site's coordinates in «Reference lists → Site and weather» to fill the weather automatically.",
    unavailable: "The weather could not be fetched now; fill it by hand.", outOfRange: "Automatic weather covers today and the coming days only; fill a past day by hand.", noData: "No weather for the working hours of this day.",
    dictate: "Dictate the summary", stop: "Stop dictating", listening: "Listening… speak, then stop.", zone: "Zone", block: "Block", all: "All",
  },
  ur: {
    filled: "کام کے اوقات کے لیے موسم، درجۂ حرارت اور ہوا MET Norway سے خود بھری گئیں؛ ضرورت ہو تو بدلیں۔", fill: "موسم سے بھریں", noLocation: "موسم خود بھرنے کے لیے «حوالہ فہرستیں ← سائٹ اور موسم» میں سائٹ کے نقاط مقرر کریں۔",
    unavailable: "ابھی موسم حاصل نہیں ہو سکا؛ ہاتھ سے بھریں۔", outOfRange: "خودکار موسم صرف آج اور آنے والے دنوں کے لیے ہے؛ گزرے دن کے لیے ہاتھ سے بھریں۔", noData: "اس دن کے کام کے اوقات کا موسم دستیاب نہیں۔",
    dictate: "خلاصہ آواز سے لکھوائیں", stop: "لکھوانا بند کریں", listening: "سن رہا ہے… بولیں، پھر بند کریں۔", zone: "زون", block: "بلاک", all: "سب",
  },
};
const useText = () => pickLanguage(useLanguage().language, text);

type Fields = { weather: string; temperature: string; wind: string };
export function useSiteWeather({ tenantId, projectId, date, enabled, fields, onFill }: { tenantId: string; projectId: string; date: string; enabled: boolean; fields: Fields; onFill: (fields: Fields) => void }) {
  const query = trpc.projects.siteWeather.get.useQuery({ tenantId, projectId, date }, { enabled: enabled && Boolean(tenantId && projectId && date), staleTime: 15 * 60_000, retry: false });
  const [filledFor, setFilledFor] = useState<string | null>(null);
  const data = query.data;
  const values = data?.status === "OK" ? { weather: data.weather ?? "", temperature: data.temperatureC === undefined ? "" : String(data.temperatureC), wind: data.wind ?? "" } : null;
  const empty = !fields.weather && !fields.temperature.trim() && !fields.wind;
  useEffect(() => {
    if (!enabled || !values || !empty || filledFor === date) return;
    // after the commit that mounts the header, not in it: a Radix select given a value before its items have registered resets it to «—» (seen in the browser,
    // not in jsdom), so the weather and wind were lost while the temperature stayed
    const timer = window.setTimeout(() => { onFill(values); setFilledFor(date); }, 0);
    return () => window.clearTimeout(timer);
  }, [enabled, values?.weather, values?.temperature, values?.wind, empty, date, filledFor]); // eslint-disable-line react-hooks/exhaustive-deps
  // the three fields as the provider filled them, untouched since: the page does not count them as something written (no draft saved from the weather alone)
  const untouched = filledFor === date && values !== null && fields.weather === values.weather && fields.temperature === values.temperature && fields.wind === values.wind;
  return { status: data?.status ?? null, filled: filledFor === date, untouched, fill: values ? () => { onFill(values); setFilledFor(date); } : null };
}

export function WeatherNote({ status, filled, fill, locked }: { status: string | null; filled: boolean; fill: (() => void) | null; locked: boolean }) {
  const t = useText();
  if (!status || locked) return null;
  const line = status === "OK" ? (filled ? t.filled : null) : status === "NO_LOCATION" ? t.noLocation : status === "OUT_OF_RANGE" ? t.outOfRange : status === "NO_DATA" ? t.noData : t.unavailable;
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground" data-weather-status={status}>
      {line ? <span>{line}</span> : null}
      {fill ? <Button type="button" size="sm" className="min-h-11" variant="secondary" onClick={fill} data-weather-fill>{t.fill}</Button> : null}
    </div>
  );
}

type Recognition = { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; onresult: ((event: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null; onend: (() => void) | null; onerror: ((event?: { error?: string }) => void) | null };
const recognitionClass = () => (typeof window === "undefined" ? undefined : ((window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Recognition }).webkitSpeechRecognition));
const SPEECH_LANG = { ar: "ar-SA", en: "en-US", ur: "ur-PK" } as const;

/** Appends what is said to the field, one finished phrase at a time. */
export function DictateButton({ onText, disabled, label }: { label?: string; onText: (phrase: string) => void; disabled: boolean }) {
  const t = useText();
  const { language } = useLanguage();
  const Recognizer = useMemo(recognitionClass, []);
  const [listening, setListening] = useState(false);
  const current = useRef<Recognition | null>(null);
  const [problem, setProblem] = useState("");
  const fallback = language === "ar" ? "تعذّر الإملاء. استخدم ميكروفون لوحة المفاتيح أو اكتب النص." : language === "en" ? "Voice unavailable. Use keyboard dictation or type." : "کی بورڈ کا مائیک استعمال کریں۔";
  useEffect(() => () => { const r = current.current; if (r) { r.onresult = r.onerror = r.onend = null; r.stop(); } }, [disabled]);
  if (!Recognizer) return disabled || label ? null : <small>{fallback}</small>;
  const toggle = () => {
    if (listening) { current.current?.stop(); return; }
    setProblem("");
    try {
    let heard = false;
    const recognition = new Recognizer();
    recognition.lang = SPEECH_LANG[language as keyof typeof SPEECH_LANG] ?? "ar-SA"; recognition.continuous = true; recognition.interimResults = false;
    recognition.onresult = event => { for (let i = event.resultIndex; i < event.results.length; i += 1) { const result = event.results[i]; if (result?.isFinal && result[0]?.transcript.trim()) { heard = true; onText(result[0].transcript.trim()); } } };
    recognition.onend = () => { if (current.current !== recognition) return; if (!heard) setProblem(fallback); setListening(false); current.current = null; };
    recognition.onerror = event => { if (current.current !== recognition) return; setProblem(language === "ar" && event?.error === "not-allowed" ? "اسمح للمتصفح باستخدام الميكروفون ثم أعد المحاولة." : fallback); setListening(false); current.current = null; };
    current.current = recognition; setListening(true); recognition.start();
    } catch { current.current = null; setListening(false); setProblem(fallback); }
  };
  return (
    <span className="inline-flex items-center gap-2">
      <Button type="button" size="sm" className="min-h-11" variant="secondary" disabled={disabled} aria-pressed={listening} onClick={toggle} data-dictate>{listening ? <MicOff className="h-4 w-4" aria-hidden="true" /> : <Mic className="h-4 w-4" aria-hidden="true" />}{listening ? t.stop : label ?? t.dictate}</Button>
      {problem && <span role="alert">{problem}</span>}{listening ? <span role="status" className="text-xs text-muted-foreground">{t.listening}</span> : null}
    </span>
  );
}

type Unit = { id: string; number: number | string; zone?: string | null; block?: string | null };
const ALL = "__all";
/** The zone and block a work line narrows its villa numbers to; choosing a block sets its zone, choosing another zone clears a block outside it. */
export function ZoneBlockPicker({ units, zone, block, onChange, disabled }: { units: Unit[]; zone: string; block: string; onChange: (place: { zone: string; block: string }) => void; disabled: boolean }) {
  const t = useText();
  const zones = Array.from(new Set(units.map(unit => unit.zone).filter((value): value is string => Boolean(value)))).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const blocks = Array.from(new Set(units.filter(unit => !zone || unit.zone === zone).map(unit => unit.block).filter((value): value is string => Boolean(value)))).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (!zones.length && !blocks.length) return null;
  return (
    <div className="grid grid-cols-2 gap-2" data-zone-block>
      <label className="block text-sm font-medium">{t.zone}
        <Select className="mt-1" value={zone || ALL} disabled={disabled} onValueChange={value => { const next = value === ALL ? "" : value; onChange({ zone: next, block: block && units.some(unit => unit.block === block && (!next || unit.zone === next)) ? block : "" }); }}
          options={[{ value: ALL, label: t.all }, ...zones.map(value => ({ value, label: value }))]} /></label>
      <label className="block text-sm font-medium">{t.block}
        <Select className="mt-1" value={block || ALL} disabled={disabled} onValueChange={value => { const next = value === ALL ? "" : value; onChange({ zone: next ? (units.find(unit => unit.block === next)?.zone ?? zone) : zone, block: next }); }}
          options={[{ value: ALL, label: t.all }, ...blocks.map(value => ({ value, label: value }))]} /></label>
    </div>
  );
}

/** The units a line offers after its zone and block. */
export const unitsIn = <U extends Unit>(units: U[], zone: string, block: string) => units.filter(unit => (!zone || unit.zone === zone) && (!block || unit.block === block));
