import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { aiServiceById, flatsNow, SAMPLE_PATHS, type ServiceWords } from "@shared/storeServices";
import React from "react";
import { Link } from "wouter";
import { FlatFrom, useServiceRows } from "./ServicesSection";

const w = (ar: string, en: string, ur: string): ServiceWords => ({ ar, en, ur });
/** The agents that work for a buyer every week or every day, first on /services (owner, 2027-01-02): each with one sentence, its price and the way in. One whose service is closed
 *  (shared/flatOpen.ts) is not here, and the title says «one agent» while there is one. */
const AGENTS: readonly { of: string; name: ServiceWords; line: ServiceWords; picture?: string }[] = [
  { of: "MARKETING_STAFF", name: w("مغناطيس", "Magnet", "مقناطیس"), line: w("موظف التسويق لمتجرك: ترسل صور منتجاتك، وتصلك 3 منشورات جاهزة كل أسبوع.", "The marketing worker for your shop: you send your products' photos, and 3 ready posts reach you every week.", "آپ کی دکان کا مارکیٹنگ ملازم: آپ پروڈکٹس کی تصاویر بھیجتے ہیں، اور ہر ہفتے 3 تیار پوسٹس آتی ہیں۔"), picture: "/store/samples/staff/card.webp" },
  { of: "SINNARA", name: w("صنّارة", "Sinnara", "صنّارہ"), line: w("تعمل حراً؟ تصلك كل يوم الطلبات المناسبة لتخصصك، مع السعر ونص العرض.", "Do you freelance? Every day you get the requests that fit your speciality, with the price and the offer's text.", "فری لانس کرتے ہیں؟ ہر روز آپ کے شعبے کے مناسب کام، قیمت اور پیشکش کے متن کے ساتھ۔") },
];
export const agentsNow = () => AGENTS.filter(agent => SAMPLE_PATHS[agent.of] && aiServiceById(agent.of));

export function AgentCards() {
  const { language } = useLanguage();
  const rows = useServiceRows(), agents = agentsNow();
  const t = pickLanguage(language, {
    ar: { many: "وكلاء يعملون عنك", one: "وكيل يعمل عنك", go: "شاهد كيف يعمل" },
    en: { many: "Agents that work for you", one: "An agent that works for you", go: "See how it works" },
    ur: { many: "آپ کے لیے کام کرنے والے ایجنٹ", one: "آپ کے لیے کام کرنے والا ایجنٹ", go: "دیکھیں یہ کیسے کام کرتا ہے" },
  });
  if (!agents.length) return null;
  return (
    <section className="sv-agents" data-section="agents" aria-labelledby="agents-title">
      <h2 id="agents-title" className="sv-all">{agents.length > 1 ? t.many : t.one}</h2>
      <ul>{agents.map(agent => <li key={agent.of}><Link href={SAMPLE_PATHS[agent.of]} data-agent={agent.of}>
        {agent.picture ? <img src={agent.picture} alt="" width={960} height={400} decoding="async" /> : null}
        <strong>{agent.name[language]}</strong><span>{agent.line[language]}</span>
        <FlatFrom services={flatsNow(agent.of, rows)} />
        <b>{t.go}</b>
      </Link></li>)}</ul>
    </section>
  );
}
