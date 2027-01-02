import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { levelOf, perPost, planDaily, planHalalas, planOffer, planPosts, planSingles, bothPlan, PLAN_FIRST, PLAN_LEVELS, PLAN_OFFERS, PLAN_PHOTOS, PLAN_PLATFORMS, type PlatformId, type PostsPlan } from "@shared/postsPlan";
import { Minus, Plus, X } from "lucide-react";
import React, { useState } from "react";
import { storeMoney } from "./money";

// One row for each platform, with a plus and a minus for its posts and its own price, and one total under them (shared/postsPlan.ts holds the numbers). The button opens the order
// form with the same numbers and total in it.
type Words = { both: string; instead: (sum: string) => string; own: string; title: string; line: string; less: (name: string) => string; plus: (name: string) => string; drop: (name: string) => string; add: (name: string) => string; month: string; each: string; vat: string; all: (posts: number) => string; free: string; first: string; renew: string; each2: string; order: (total: string) => string; more: string };
export function PostsCalculator({ onOrder }: { onOrder: (plan: PostsPlan) => void }) {
  const { language } = useLanguage();
  // «اشترك» beside an unpaid app in /my-posts opens the calculator on that app
  const [plan, setPlan] = useState<PostsPlan>(() => { const asked = PLAN_PLATFORMS.find(platform => platform.id === new URLSearchParams(typeof window === "undefined" ? "" : window.location.search).get("app")); return { [asked?.id ?? "tiktok"]: "W3" }; });
  const t = pickLanguage(language, {
    ar: { both: "عرض إنستغرام وتيك توك معاً", instead: (sum: string) => `بدل ${sum}`, own: "لكل تطبيق منشوراته الخاصة، لا نسخ من الآخر. والأسعار للشهر وشاملة الضريبة.", title: "احسب سعرك بنفسك", line: "زد عدد المنشورات لكل منصة، والسعر يتغير أمامك. يبدأ من الباقة الأساسية نفسها.", less: (name: string) => `أقل في ${name}`, plus: (name: string) => `أكثر في ${name}`, drop: (name: string) => `احذف ${name}`, add: (name: string) => `أضف ${name}`, month: "مجموع الشهر", each: "للمنشور الواحد", vat: "شامل الضريبة", all: (n: number) => `${n} منشوراً في الشهر، بنصوصها ومواعيدها`, free: "أسبوع إضافي مجاناً مع أول شهر", first: `سعر النشر اليومي هو سعر أول ${PLAN_FIRST} مشتركين، ومن اشترك به يبقى له ما دام يجدّد.`, each2: "لهذه المنصة منشورات مختلفة، لا نكرر منشورات الأولى.", renew: "لا يتجدد وحده: تدفع كل شهر حين تطلبه أنت.", order: (total: string) => `اطلبها بـ${total}`, more: "تريد متابعة منافسيك أو موقعاً؟ شاهد الباقات الثلاث." },
    en: { both: "Offer: Instagram and TikTok together", instead: (sum: string) => `in place of ${sum}`, own: "Each app gets its own posts, not copies of the other's. Prices are for a month, with VAT.", title: "Work out your own price", line: "Add posts for each platform and the price changes in front of you. It starts at the Basic package itself.", less: (name: string) => `Fewer on ${name}`, plus: (name: string) => `More on ${name}`, drop: (name: string) => `Remove ${name}`, add: (name: string) => `Add ${name}`, month: "Total for the month", each: "for each post", vat: "with VAT", all: (n: number) => `${n} posts a month, with captions and times`, free: "One extra week free with the first month", first: `The daily price is for the first ${PLAN_FIRST} subscribers, and whoever takes it keeps it while they renew.`, each2: "This platform gets different posts; we do not repeat the first one's.", renew: "It does not renew by itself: you pay for a month when you order it.", order: (total: string) => `Order this for ${total}`, more: "Want your competitors followed, or a website? See the three packages." },
    ur: { both: "پیشکش: Instagram اور TikTok ایک ساتھ", instead: (sum: string) => `${sum} کے بجائے`, own: "ہر ایپ کو اپنی الگ پوسٹس ملتی ہیں، دوسری کی نقل نہیں۔ قیمتیں مہینے کی اور ٹیکس سمیت ہیں۔", title: "اپنی قیمت خود نکالیں", line: "ہر پلیٹ فارم کی پوسٹس بڑھائیں، قیمت آپ کے سامنے بدلتی ہے۔ شروعات بنیادی پیکج ہی سے۔", less: (name: string) => `${name} پر کم`, plus: (name: string) => `${name} پر زیادہ`, drop: (name: string) => `${name} ہٹائیں`, add: (name: string) => `${name} شامل کریں`, month: "مہینے کا کل", each: "فی پوسٹ", vat: "ٹیکس سمیت", all: (n: number) => `مہینے میں ${n} پوسٹس، متن اور اوقات کے ساتھ`, free: "پہلے مہینے کے ساتھ ایک اضافی ہفتہ مفت", first: `روزانہ پوسٹ کی قیمت پہلے ${PLAN_FIRST} سبسکرائبرز کے لیے ہے، اور جو لے اس کے لیے تجدید تک یہی رہتی ہے۔`, each2: "اس پلیٹ فارم کی پوسٹس مختلف ہیں، پہلے والی نہیں دہرائی جاتیں۔", renew: "خود سے تجدید نہیں: ہر مہینہ آپ کے منگوانے پر ہی ادا ہوتا ہے۔", order: (total: string) => `یہ ${total} میں منگوائیں`, more: "حریفوں پر نظر یا ویب سائٹ چاہیے؟ تینوں پیکج دیکھیں۔" },
  }) as Words;
  const on = PLAN_PLATFORMS.filter(platform => plan[platform.id]), off = PLAN_PLATFORMS.filter(platform => !plan[platform.id]);
  const move = (id: PlatformId, by: number) => { const at = PLAN_LEVELS.findIndex(level => level.id === plan[id]) + by; if (PLAN_LEVELS[at]) setPlan({ ...plan, [id]: PLAN_LEVELS[at].id }); };
  const drop = (id: PlatformId) => { const { [id]: _gone, ...rest } = plan; setPlan(rest); };
  const total = storeMoney(planHalalas(plan), language);
  return (
    <section id="calculator" className="sl-sec" data-section="calculator"><div className="sl-wrap">
      <h2 className="sl-h2">{t.title}</h2>
      <p className="sl-h2-line">{t.line}</p>
      <div className="fl-calc-offer" role="group" aria-label={t.both} data-offer="">
        <p><b>{t.both}</b></p>
        {PLAN_OFFERS.map(({ level, halalas, singles }) => <button key={level.id} type="button" data-both={level.id} aria-pressed={planOffer(plan) && plan.tiktok === level.id} onClick={() => setPlan(bothPlan(level.id))}><span>{level.words[language]}</span><b>{storeMoney(halalas, language)}</b><small>{t.instead(storeMoney(singles, language))}</small></button>)}
        <p>{t.own}</p>
      </div>
      <div className="fl-calc">
        <div className="fl-calc-rows">
          {on.map(({ id, name }) => { const level = levelOf(plan[id]!), at = PLAN_LEVELS.indexOf(level); return <div key={id} className="fl-calc-row" data-platform={id}>
            <p className="fl-calc-name"><b>{name[language]}</b>{on.length > 1 ? <button type="button" className="fl-calc-drop" onClick={() => drop(id)} aria-label={t.drop(name[language])}><X size={18} aria-hidden="true" /></button> : null}</p>
            <div className="fl-calc-count" role="group" aria-label={name[language]}>
              <button type="button" onClick={() => move(id, -1)} disabled={at === 0} aria-label={t.less(name[language])} data-step="less"><Minus size={22} aria-hidden="true" /></button>
              <output aria-live="polite">{level.words[language]}</output>
              <button type="button" onClick={() => move(id, 1)} disabled={at === PLAN_LEVELS.length - 1} aria-label={t.plus(name[language])} data-step="more"><Plus size={22} aria-hidden="true" /></button>
            </div>
            <p className="fl-calc-price" data-row-total={level.halalas}>{storeMoney(level.halalas, language)}</p>
            {on.length > 1 && id !== on[0].id ? <p className="fl-calc-own">{t.each2}</p> : null}
          </div>; })}
          {off.map(({ id, name }) => <button key={id} type="button" className="fl-calc-add" data-add={id} onClick={() => setPlan({ ...plan, [id]: "W3" })}><Plus size={18} aria-hidden="true" /> {t.add(name[language])}</button>)}
        </div>
        <div className="fl-calc-sum">
          <p aria-live="polite" data-plan-total={planHalalas(plan)}><small>{t.month}</small><b>{total}</b><small>{t.vat}{planOffer(plan) ? <span data-instead={planSingles(plan)}>{language === "en" ? ", " : "، "}{t.instead(storeMoney(planSingles(plan), language))}</span> : null}</small></p>
          <ul>
            <li data-plan-posts={planPosts(plan)}>{t.all(planPosts(plan))}</li>
            <li data-plan-each={perPost(plan)}>{storeMoney(perPost(plan), language)} {t.each}</li>
            <li data-plan-free="">{t.free}</li>
            <li data-plan-first="">{t.first}</li>
            {planDaily(plan) ? <li data-plan-photos="">{PLAN_PHOTOS[language]}</li> : null}
            <li>{t.renew}</li>
          </ul>
          <a href="#order" className="sl-btn sl-btn-main" data-cta="order-plan" onClick={() => onOrder(plan)}>{t.order(total)}</a>
        </div>
      </div>
      <p className="sv-top-note"><a href="#prices" data-cta="packages">{t.more}</a></p>
    </div></section>
  );
}
