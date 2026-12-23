import { useAuth } from "@/_core/hooks/useAuth";
import { tap } from "@/components/FieldShell";
import { SECTION_ICONS, SECTION_TITLES, navItemLabel } from "@/components/ProductShell";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { Home, LogOut, Menu } from "lucide-react";
import React, { useState } from "react";
import { Link, useLocation } from "wouter";

const menuText = {
  ar: { home: "الصفحة الرئيسية", menu: "القائمة", title: "التنقل", project: "المشروع", company: "الشركة", signOut: "تسجيل الخروج", loading: "جارٍ تحميل القائمة…", failed: "تعذّر تحميل القائمة. الصفحة الرئيسية متاحة دائمًا." },
  en: { home: "Home page", menu: "Menu", title: "Navigation", project: "Project", company: "Company", signOut: "Sign out", loading: "Loading the menu…", failed: "The menu could not load. The home page is always available." },
  ur: { home: "ہوم پیج", menu: "مینو", title: "نیویگیشن", project: "منصوبہ", company: "کمپنی", signOut: "سائن آؤٹ", loading: "مینو لوڈ ہو رہا ہے…", failed: "مینو لوڈ نہیں ہو سکا۔ ہوم پیج ہمیشہ دستیاب ہے۔" },
};

/** Owner's order 20-12: every phone screen (/m/…, drawn without the side menu) has a way to the home page and the same menu as the rest of the
 *  platform, so no screen is a dead end. The home page («/») sends the person to their own landing (level dashboard); the menu lists the modules
 *  navigation.get grants this person (nothing they cannot open), plus sign-out. */
export function FieldMenu({ tenantId, projectId, className = "" }: { tenantId?: string; projectId?: string; className?: string }) {
  const { language, isRtl } = useLanguage();
  const t = pickLanguage(language, menuText);
  const [open, setOpen] = useState(false);
  const link = `${tap} inline-flex items-center gap-1 rounded-xl px-2 text-sm font-semibold`;
  return (
    <div data-field-menu className={`flex items-center gap-1 ${className}`}>
      <Link href="/workspace" data-field-home className={link}><Home aria-hidden className="h-4 w-4" />{t.home}</Link>
      {tenantId ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <button type="button" data-field-menu-open aria-label={t.menu} className={link}><Menu aria-hidden className="h-4 w-4" />{t.menu}</button>
          </SheetTrigger>
          <SheetContent side={isRtl ? "right" : "left"} className="w-80 overflow-y-auto" dir={isRtl ? "rtl" : "ltr"}>
            <SheetTitle>{t.title}</SheetTitle>
            {/* read only once the menu is opened: the screen itself never waits on it */}
            {open ? <MenuList tenantId={tenantId} projectId={projectId} close={() => setOpen(false)} /> : null}
          </SheetContent>
        </Sheet>
      ) : null}
    </div>
  );
}

function MenuList({ tenantId, projectId, close }: { tenantId: string; projectId?: string; close: () => void }) {
  const { language } = useLanguage();
  const t = pickLanguage(language, menuText);
  const { logout } = useAuth();
  const navigation = trpc.navigation.get.useQuery(projectId ? { tenantId, projectId } : { tenantId });
  const [location] = useLocation();
  const isCurrent = (href: string) => href.split("?")[0] === location;
  const items = (navigation.data ?? []).filter(item => item.href);
  // owner's note 2026-12-21: the same groups as the side menu — the project's items above its sections (the board, my indicators), then each section
  // with its title and icon, then the company's
  const project = items.filter(item => "group" in item && item.group === "project");
  const sectionOf = (item: (typeof items)[number]) => ("section" in item && typeof item.section === "string" ? item.section : "overview");
  const sections = Array.from(new Set(project.map(sectionOf)));
  const groups = [
    ...sections.map(key => ({ key, title: key === "overview" ? t.project : (SECTION_TITLES[key] ? pickLanguage(language, SECTION_TITLES[key]) : key), icon: SECTION_ICONS[key], items: project.filter(item => sectionOf(item) === key) })),
    { key: "company", title: t.company, icon: SECTION_ICONS.company, items: items.filter(item => !("group" in item && item.group === "project")) },
  ].filter(group => group.items.length);
  return (
    <nav aria-label={t.title} className="mt-4 space-y-4" data-field-menu-list>
      <Link href="/workspace" onClick={close} className={`${tap} flex items-center gap-2 rounded-lg px-2 text-sm font-semibold text-primary hover:bg-muted`}><Home aria-hidden className="h-4 w-4" />{t.home}</Link>
      {navigation.isLoading ? <p role="status" className="text-sm text-muted-foreground">{t.loading}</p> : null}
      {navigation.error ? <p role="alert" className="text-sm text-muted-foreground" data-field-menu-failed>{t.failed}</p> : null}
      {groups.map(group => { const Icon = group.icon; return (
        <div key={group.key} data-field-menu-group={group.key}>
          <p className="mb-1 flex items-center gap-1 text-xs font-semibold text-muted-foreground">{Icon ? <Icon aria-hidden className="h-3.5 w-3.5" /> : null}{group.title}</p>
          <ul className="space-y-1">
            {group.items.map(item => <li key={item.id}><Link href={item.href!} onClick={close} aria-current={isCurrent(item.href!) ? "page" : undefined} className={`${tap} flex items-center rounded-lg px-2 text-sm hover:bg-muted ${isCurrent(item.href!) ? "bg-muted font-semibold text-primary" : "text-foreground"}`}>{navItemLabel(item, language)}</Link></li>)}
          </ul>
        </div>
      ); })}
      <button type="button" data-field-sign-out onClick={() => { close(); void logout().catch(() => undefined); }} className={`${tap} flex w-full items-center gap-2 rounded-lg px-2 text-sm font-semibold text-danger-soft-foreground hover:bg-muted`}><LogOut aria-hidden className="h-4 w-4" />{t.signOut}</button>
    </nav>
  );
}
