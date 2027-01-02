import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { aiServiceById, flatsNow, SAMPLE_PATHS, type ServiceWords } from "@shared/storeServices";
import React from "react";
import { Link } from "wouter";
import { FlatFrom, StateBadge, useServiceRows } from "./ServicesSection";

const w = (ar: string, en: string, ur: string): ServiceWords => ({ ar, en, ur });
/** The agents that work for a buyer every week or every day, first on /services (owner, 2027-01-02): each with one sentence, its price and the way in. One whose service is closed
 *  (shared/flatOpen.ts) is not here, and the title says «one agent» while there is one. */
const AGENTS: readonly { of: string; name: ServiceWords; line: ServiceWords; picture?: string; /** In place of a picture: an invented request and what comes with it, from its page's own example. */ talk?: readonly [ServiceWords, ServiceWords] }[] = [
  { of: "MARKETING_STAFF", name: w("مغناطيس", "Magnet", "مقناطیس"), line: w("موظف التسويق لمتجرك: ترسل صور منتجاتك، وتصلك 3 منشورات جاهزة كل أسبوع.", "The marketing worker for your shop: you send your products' photos, and 3 ready posts reach you every week.", "آپ کی دکان کا مارکیٹنگ ملازم: آپ پروڈکٹس کی تصاویر بھیجتے ہیں، اور ہر ہفتے 3 تیار پوسٹس آتی ہیں۔"), picture: "/store/samples/staff/card.webp" },
  { of: "SINNARA", name: w("صنّارة", "Sinnara", "صنّارہ"), line: w("مساعدك في عروض العمل الحر. نجهّز مصادر الطلبات الآن: سجّل بريدك بلا دفع، ونكتب لك حين تجهز.", "Your helper for freelance offers. We are preparing the sources: leave your e-mail, pay nothing now, and we write to you when it is ready.", "فری لانس پیشکشوں میں آپ کا مددگار۔ ذرائع تیار ہو رہے ہیں: ای میل چھوڑیں، ابھی کچھ ادا نہ کریں، تیار ہونے پر ہم لکھیں گے۔"), talk: [w("مثال مختلق: تصميم منيو لمطعم", "An invented example: a restaurant's menu", "فرضی مثال: ریستوران کا مینو"), w("اطلب 450 ريالاً في 3 أيام، وهذا نص عرضك", "Ask for 450 SAR in 3 days; here is your offer", "3 دن میں 450 ریال مانگیں، یہ رہی پیشکش")] },
];
export const agentsNow = () => AGENTS.filter(agent => SAMPLE_PATHS[agent.of] && aiServiceById(agent.of));

export function AgentCards() {
  const { language } = useLanguage();
  const rows = useServiceRows(), agents = agentsNow();
  const t = pickLanguage(language, {
    ar: { many: "وكلاء يعملون عنك", one: "وكيل يعمل عنك", go: "شاهد كيف يعمل", register: "سجّل بريدك" },
    en: { many: "Agents that work for you", one: "An agent that works for you", go: "See how it works", register: "Leave your e-mail" },
    ur: { many: "آپ کے لیے کام کرنے والے ایجنٹ", one: "آپ کے لیے کام کرنے والا ایجنٹ", go: "دیکھیں یہ کیسے کام کرتا ہے", register: "اپنی ای میل چھوڑیں" },
  });
  if (!agents.length) return null;
  return (
    <section className="sv-agents" data-section="agents" aria-labelledby="agents-title">
      <h2 id="agents-title" className="sv-all">{agents.length > 1 ? t.many : t.one}</h2>
      <ul>{agents.map(agent => <li key={agent.of}><Link href={SAMPLE_PATHS[agent.of]} data-agent={agent.of}>
        {agent.picture ? <img src={agent.picture} alt="" width={960} height={400} decoding="async" /> : null}
        {agent.talk ? <i className="sv-agent-talk"><span>{agent.talk[0][language]}</span><span>{agent.talk[1][language]}</span></i> : null}
        <strong>{agent.name[language]}</strong><span>{agent.line[language]}</span>
        {flatsNow(agent.of, rows).length ? <FlatFrom services={flatsNow(agent.of, rows)} /> : <span className="sv-from"><StateBadge state={aiServiceById(agent.of)!.state} /></span>}
        <b>{flatsNow(agent.of, rows).length ? t.go : t.register}</b>
      </Link></li>)}</ul>
    </section>
  );
}
