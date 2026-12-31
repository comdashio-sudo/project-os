import { CheckedForm } from "@/components/CheckedForm";
import { StoreWay } from "@/components/store/StoreWay";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Button, Card, DirectionProvider, Field, PageIntro, TextInput } from "@/components/ds";
import { riyadhDate } from "@/components/store/accessLength";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { DASHIO_TOOLS, EXPERIMENTAL_WORDS, PAGE_PRODUCTS, toolWorkPath } from "@shared/storeCatalog";
import React, { useState } from "react";
import { Link } from "wouter";
import "./Products.store.css";
import "./storeAccessCodes.css";

// Owner, 2026-12-24: where a customer enters the free-access code he gave them. The server decides everything (server/storeAccessCodes.ts); the code goes in
// the request's body only, never in the address. A tool that runs in the browser opens on its own page with a full navigation, the others inside the app.
export default function RedeemCode() {
  const { language } = useLanguage();
  const lang = language === "en" ? "en" : language === "ur" ? "ur" : "ar";
  const t = pickLanguage(language, {
    ar: { title: "فعّل كودك المجاني", summary: "اكتب الكود الذي وصلك، فتُفتح لك أداته كاملة بلا دفع ولا بطاقة.", code: "الكود", hint: "12 حرفاً ورقماً. الشرطات والمسافات لا تهم.", go: "فعّل الكود", going: "نفعّل…", done: (tool: string) => `فُتحت لك: ${tool}`, until: "تنتهي وحدها", nothing: "لن يُخصم منك شيء حين تنتهي.", notOpen: (tool: string) => `كودك صحيح، وهذه الأداة لم تُفتح بعد: ${tool}`, notOpenLine: "لم يُستعمل الكود، فاحتفظ به. اترك بريدك ونخبرك حين تُفتح.", tellMe: "أخبروني حين تُفتح", open: "افتح الأداة", store: "المتجر" },
    en: { title: "Activate your free code", summary: "Enter the code you received and its tool opens in full, with no payment and no card.", code: "Code", hint: "12 letters and digits. Dashes and spaces do not matter.", go: "Activate the code", going: "Activating…", done: (tool: string) => `Open for you: ${tool}`, until: "It ends by itself", nothing: "Nothing is charged when it ends.", notOpen: (tool: string) => `Your code is right, and this tool is not open yet: ${tool}`, notOpenLine: "The code was not used, so keep it. Leave your e-mail and we tell you when it opens.", tellMe: "Tell me when it opens", open: "Open the tool", store: "Store" },
    ur: { title: "اپنا مفت کوڈ فعال کریں", summary: "موصولہ کوڈ لکھیں، اس کا ٹول بغیر ادائیگی اور کارڈ کے مکمل کھل جائے گا۔", code: "کوڈ", hint: "12 حروف اور اعداد۔ ڈیش اور خالی جگہ سے فرق نہیں پڑتا۔", go: "کوڈ فعال کریں", going: "فعال ہو رہا ہے…", done: (tool: string) => `آپ کے لیے کھل گیا: ${tool}`, until: "یہ خود ختم ہوگا", nothing: "ختم ہونے پر کچھ وصول نہیں ہوگا۔", notOpen: (tool: string) => `آپ کا کوڈ درست ہے، اور یہ ٹول ابھی نہیں کھلا: ${tool}`, notOpenLine: "کوڈ استعمال نہیں ہوا، اسے سنبھال کر رکھیں۔ اپنی ای میل چھوڑیں، کھلنے پر ہم بتائیں گے۔", tellMe: "کھلنے پر مجھے بتائیں", open: "ٹول کھولیں", store: "اسٹور" },
  });
  const utils = trpc.useUtils();
  const [code, setCode] = useState("");
  const redeem = trpc.storeAccess.redeem.useMutation({ onSuccess: result => { if (!result.opened) return; setCode(""); void utils.productTrials.access.invalidate(); } });
  const tool = redeem.data ? DASHIO_TOOLS.find(item => item.id === redeem.data?.product) : undefined;
  const page = redeem.data && redeem.data.product in PAGE_PRODUCTS ? PAGE_PRODUCTS[redeem.data.product as keyof typeof PAGE_PRODUCTS] : undefined; // a bought page, not a tool of the catalogue (the instant CV)
  const openName = (tool ?? page)?.name[lang] ?? "";
  const openClass = "inline-flex min-h-11 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground ac-fit";
  return (
    <DirectionProvider direction="a">
      <main className="store-c min-h-screen bg-background text-foreground" data-page="redeem">
        <header className="border-b border-border bg-background"><div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/products" className="flex min-h-11 items-center gap-2.5"><img src="/brand/icon-primary.svg" alt="" width={32} height={32} className="rounded-[10px] ring-1 ring-border" /><span dir="ltr" className="text-lg font-bold">Dashio</span></Link><LanguageToggle dark />
        </div></header>
        <div className="sl-trybar" data-way-strip><StoreWay back={"/products"} /></div>
        <div className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-6">
          <Link href="/products" className="inline-flex min-h-11 w-fit items-center text-sm text-primary underline">{t.store}</Link>
          <PageIntro title={t.title} summary={t.summary} />
          {redeem.data && !redeem.data.opened ? (
            <div role="status" className="flex flex-col gap-3 rounded-[var(--radius)] bg-warning-soft p-4 text-warning-soft-foreground" data-not-open={redeem.data.product}>
              <p className="text-base font-semibold">{t.notOpen(openName)}</p>
              <p className="text-sm">{t.notOpenLine}</p>
              {/* a full navigation: the tool's own page opens at its form, which tells the person when the tool opens (LeadForm, closed) */}
              {tool ? <a href={`${tool.pagePath(lang === "en" ? "en" : "ar")}#lead`} className={openClass} data-cta="tell-me">{t.tellMe}</a> : null}
            </div>
          ) : null}
          {redeem.data?.opened ? (
            <Card as="section" className="flex flex-col gap-3 p-4" data-redeemed={redeem.data.product}>
              <p role="status" className="text-base font-semibold">{t.done(openName)}</p>
              {redeem.data.experimental ? <p role="note" className="rounded-[var(--radius)] bg-warning-soft p-3 text-sm font-semibold text-warning-soft-foreground" data-experimental>{EXPERIMENTAL_WORDS[lang]}</p> : null}
              <p className="text-sm">{t.until}: {riyadhDate(redeem.data.endsAt, language)}. {t.nothing}</p>
              {page ? <a href={toolWorkPath(redeem.data.product) ?? page.path} className={openClass} data-cta="open-tool">{t.open}</a> : tool?.staticPath ? <a href={tool.staticPath} className={openClass} data-cta="open-tool">{t.open}</a> : tool?.screenPath ? <Link href={tool.screenPath} className={openClass} data-cta="open-tool">{t.open}</Link> : null}
            </Card>
          ) : (
            <Card as="section" className="p-4"><CheckedForm className="flex flex-col gap-4" serverError={redeem.error} aria-label={t.title} onSubmit={(event: React.FormEvent) => { event.preventDefault(); redeem.mutate({ code }); }}>
              <Field label={t.code} hint={t.hint}>{props => <TextInput {...props} dir="ltr" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={40} className="min-h-12 text-center text-lg font-semibold ac-code" value={code} onChange={event => setCode(event.target.value)} />}</Field>
              <Button type="submit" className="min-h-11 w-full ac-fit" data-cta="redeem-code" disabled={redeem.isPending || code.trim().length < 12}>{redeem.isPending ? t.going : t.go}</Button>
            </CheckedForm></Card>
          )}
        </div>
      </main>
    </DirectionProvider>
  );
}
