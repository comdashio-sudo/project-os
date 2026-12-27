import React from "react";
import { useAuth } from "@/_core/hooks/useAuth";
import { useLanguage } from "@/contexts/LanguageContext";
import { trpc } from "@/lib/trpc";
import { OWN_FILE_CLOSED_LINE, SALE_HELD_LINE, TRYOUT_OPEN_LINE, tryoutOpen } from "@shared/storeCatalog";
import { LeadForm } from "./LeadForm";

// Owner, 2026-12-23 («اي خطأ يحرق المتجر بالكامل… لا يوجد قبول لاي خطأ»): where a tool is in OWN_FILE_CLOSED (shared/storeCatalog.ts), the place that took
// the buyer's own file or figures shows this instead: the line, and the form to leave a number. The page keeps its ready example, said to be one.
// A signed-in person whose try-out was running, or who paid, reads instead that reading is paused, that their days stand still (shared/ownFilePause.ts)
// and how to reach us; for Dashio Invest, that their saved studies are still there (listing, opening and deleting a study stay open while it is closed).
const WITH_TRIAL = ["ZERO_DATA_ENTRY", "AUTOPILOT", "INVEST", "COLLECTIONS"] as const;
type ToolWithTrial = (typeof WITH_TRIAL)[number];
const HAS_DAYS = new Set(["trial_active", "trial_limit_reached", "paid"]);
export const PAUSED_LINE = {
  ar: "أوقفنا قراءة الملفات مؤقتاً حتى نتأكد من دقة الأداة. أيامك متوقفة ولا تنقص. راسلنا على TikTok ⁦@dashio.sa⁩ أو اترك بريدك ونتواصل معك.",
  en: "We've paused reading files until we're sure of the tool's accuracy. Your days are paused and don't run down. Message us on TikTok @dashio.sa, or leave your e-mail and we'll contact you.",
  ur: "ٹول کی درستگی یقینی ہونے تک ہم نے فائلیں پڑھنا عارضی طور پر روک دیا ہے۔ آپ کے دن رکے ہوئے ہیں اور کم نہیں ہوتے۔ TikTok پر ⁦@dashio.sa⁩ کو پیغام بھیجیں، یا اپنی ای میل چھوڑیں اور ہم آپ سے رابطہ کریں گے۔",
} as const;
export const SAVED_STUDIES_LINE = { ar: "دراساتك المحفوظة ما زالت هنا.", en: "Your saved studies are still here.", ur: "آپ کی محفوظ اسٹڈیز یہیں موجود ہیں۔" } as const;

function usePausedDays(tool: string): boolean {
  const { isAuthenticated } = useAuth();
  const known = (WITH_TRIAL as readonly string[]).includes(tool);
  const access = trpc.productTrials.access.useQuery({ product: tool as ToolWithTrial }, { enabled: isAuthenticated && known, retry: false });
  return Boolean(isAuthenticated && known && access.data && HAS_DAYS.has(access.data.state));
}

// the first sentence stands alone as the heading, the rest under it with clear space before the form (coordinator, 2026-12-24)
const firstSentence = (text: string): [string, string] => {
  const end = text.search(/[.۔](\s|$)/);
  return end < 0 ? [text, ""] : [text.slice(0, end + 1), text.slice(end + 1).trim()];
};

// `framed`: false where the panel already sits inside a frame (the tool page's try-out panel), so a phone shows one frame, not three
// `held`: the tool is open to the buyer's own figures but not on sale yet (SALE_HELD): its own line, the same form
// `price`: the held tool's opening price, drawn beside the line that speaks of «the price shown» (critic 2026-12-25: the line had no number beside it)
export function OwnFileClosed({ tool, example = true, framed = true, held = false, price = null }: { tool: string; example?: boolean; framed?: boolean; held?: boolean; price?: React.ReactNode }) {
  const { language } = useLanguage();
  const lang = language === "en" || language === "ur" ? language : "ar";
  const exampleLine = { ar: "ما تراه هنا مثال جاهز على بيانات اصطناعية.", en: "What you see here is a ready example on made-up data.", ur: "یہاں جو نظر آتا ہے وہ فرضی ڈیٹا پر تیار مثال ہے۔" }[lang];
  const paused = usePausedDays(tool);
  const heldLine = (tryoutOpen(tool) ? TRYOUT_OPEN_LINE : SALE_HELD_LINE)[lang];
  const line = held ? heldLine : paused ? `${PAUSED_LINE[lang]}${tool === "INVEST" ? ` ${SAVED_STUDIES_LINE[lang]}` : ""}` : OWN_FILE_CLOSED_LINE[lang];
  const [heading, rest] = firstSentence(line);
  return (
    <section className={framed ? "sl-panel sl-own-closed" : "sl-own-closed"} id="lead" data-own-file={held ? "held" : "closed"} data-tool={tool} data-own-file-paused={paused ? "days" : undefined} aria-label={held ? heldLine : OWN_FILE_CLOSED_LINE[lang]}>
      <div className="sl-own-closed-line" role="note" data-own-file-line>
        {example && !paused && !held ? <p className="sl-h2-line"><b>{exampleLine}</b></p> : null}
        <h3 className="sl-own-closed-title">{heading}</h3>
        {rest ? <p className="sl-h2-line">{rest}</p> : null}
        {held && price ? <div className="pd-price" data-held-price>{price}</div> : null}
      </div>
      <LeadForm product={tool} compact heading="h3" closed={!held} saleClosed={held} bare />
    </section>
  );
}
