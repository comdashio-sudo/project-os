import { useAuth } from "@/_core/hooks/useAuth";
import "@/workspace.css";
import { AppShell, DirectionProvider, type Crumb, type NavItem } from "@/components/ds";
import { SourceNotice } from "@/components/SectionResilience";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { trpc } from "@/lib/trpc";
import { useCan } from "@/lib/permissions";
import { PAGE_NAMES, PROJECT_SUBPAGE_NAMES } from "@shared/pageNames";
import { PROJECT_SECTION_HOME, PROJECT_SECTION_TITLES, PROJECT_SUBPAGE_MENU_ITEM, placeHref, type ProjectSection } from "@shared/projectStructure";
import { Activity, AlertTriangle, Building2, MapPinned, BookOpen, Briefcase, CalendarClock, CalendarRange, CheckCircle2, ClipboardCheck, ClipboardList, Compass, FileBarChart, FileInput, FileSignature, FileSpreadsheet, FileText, FolderInput, FolderKanban, Gauge, GitCompare, HardHat, Handshake, Layers, LayoutGrid, LayoutPanelTop, PauseCircle, PieChart, Settings, ShieldAlert, ShieldCheck, SlidersHorizontal, Target, TrendingUp, Users, UsersRound, Wallet, Warehouse, type LucideIcon } from "lucide-react";
import { InShellProvider } from "@/components/pageFrame";
import { QuickSearch } from "@/components/QuickSearch";
import { PageActions, PrintHeader } from "@/components/PageActions";
import { useBoardTheme, useBoardThemeOnPage } from "@/components/BoardTheme";
import React from "react";
import { useLocation } from "wouter";

// The one frame for every company screen (work order 21, step 1): a single top bar (logo, company and project switchers, language, person),
// one sidebar of the modules this person may open, and one breadcrumb trail. The modules come from the server (navigation.get), so a person sees
// only what their roles allow. Direction A is the platform's visual direction (owner's choice, work order 21).
const MODULE_LABELS: Record<string, { ar: string; en: string; ur: string }> = {
  "navigation.levels": { ar: "المستويات", en: "Levels", ur: "سطحیں" },
  "navigation.executiveDashboard": PAGE_NAMES.executive, // Q-36: one name per page (shared/pageNames.ts)
  "navigation.pmoDashboard": { ar: "PMO", en: "PMO", ur: "PMO" },
  "navigation.projectRegistry": { ar: "سجل المشاريع", en: "Project registry", ur: "پروجیکٹ رجسٹر" },
  "navigation.employeeRegistry": { ar: "الموظفون والقوى العاملة", en: "People & workforce", ur: "افراد اور افرادی قوت" },
  "navigation.payroll": { ar: "الرواتب وتكلفة العمالة", en: "Payroll & labor cost", ur: "تنخواہ اور لیبر لاگت" },
  "navigation.projectControls": PAGE_NAMES.board,
  "navigation.projectPlanning": PAGE_NAMES.planning,
  "navigation.projectSite": PAGE_NAMES.site,
  "navigation.projectSupply": PAGE_NAMES.supply,
  "navigation.projectReports": PAGE_NAMES.reports,
  "navigation.projectCommercial": PAGE_NAMES.commercial,
  "navigation.projectTeam": PAGE_NAMES.team,
  "navigation.myPerformance": { ar: "مؤشراتي", en: "My indicators", ur: "میرے اشاریے" },
  "navigation.tenantAdministration": { ar: "إدارة الشركة", en: "Tenant administration", ur: "کمپنی کا انتظام" },
};
// One icon per module (design brief D-2: one icon for every module is not allowed); an unknown module falls back to the generic panel.
const MODULE_ICONS: Record<string, LucideIcon> = {
  "levels": Layers,
  "executive-dashboard": Gauge,
  "pmo-dashboard": Briefcase,
  "project-registry": FolderKanban,
  "employee-registry": Users,
  "payroll": Wallet,
  "project-controls": SlidersHorizontal,
  "project-planning": ClipboardList,
  "project-site": HardHat,
  "project-supply": Warehouse,
  "project-reports": FileBarChart,
  "project-commercial": Handshake,
  "project-team": UsersRound,
  "my-performance": Target,
  "tenant-administration": Settings,
};
// Q-59 (1): the new items — each page under its one name (shared/pageNames.ts), with its own icon
const MORE_ICONS: Record<string, LucideIcon> = {
  "project-daily-report": FileText, "project-site-update": MapPinned, "project-field-records": ClipboardList, "project-contracts": Handshake, "project-progress": TrendingUp, "project-qc": CheckCircle2, "project-stalled": PauseCircle,
  "project-quality": ClipboardCheck, "project-submittals": FileSignature, "project-safety": ShieldCheck,
  "project-schedule": CalendarClock, "project-pmc": LayoutGrid, "project-risks": AlertTriangle, "project-meetings": CalendarRange,
  "project-weekly-report": Activity, "project-monthly-report": PieChart, "project-weights-report": FileSpreadsheet, "project-site-consultant": GitCompare,
  "project-profitability": TrendingUp, "project-baseline": FolderInput, "project-import": FileInput, "project-guide": BookOpen,
  "operations": ShieldAlert, "strategy": Compass,
};
/** The sections of the side menu (server/domain/navigation.ts NavigationSection): their names (shared/projectStructure.ts, read by the phone menu too) and
 *  one icon each (owner's note 2026-12-21). «overview» has no title: the board and my indicators stand above the sections. */
export const SECTION_TITLES: Record<string, { ar: string; en: string; ur: string }> = PROJECT_SECTION_TITLES;
export const SECTION_ICONS: Record<string, LucideIcon> = { site: HardHat, reports: FileBarChart, quality: ShieldCheck, planning: CalendarClock, supply: Wallet, setup: Settings, company: Building2 };
const WORKSPACE = { ar: "مساحة العمل", en: "Workspace", ur: "ورک اسپیس" };
/** Q-59 (5): the phone's bar — the site's daily pages, each only if the menu (already filtered by the server) holds it; «More» opens the menu */
const BOTTOM_BAR_IDS = ["project-daily-report", "project-progress", "project-qc"] as const;
const MORE = { ar: "المزيد", en: "More", ur: "مزید" };
// Q-36 (step 2): the two groups of the side menu, the open project's first
const GROUP_TITLES = { project: { ar: "المشروع", en: "Project", ur: "منصوبہ" }, company: { ar: "الشركة", en: "Company", ur: "کمپنی" } };
const SOURCE_TITLES = {
  navigation: { ar: "القائمة الجانبية", en: "side menu", ur: "سائیڈ مینو" },
  companies: { ar: "قائمة الشركات", en: "company list", ur: "کمپنیوں کی فہرست" },
  projects: { ar: "قائمة المشاريع", en: "project list", ur: "پروجیکٹوں کی فہرست" },
};

export { isFramedPath } from "@/components/framedPath";

/** The name of a module of navigation.get in the person's language (the side menu here and the phone screens' menu use the same names). */
export function navItemLabel(item: { id: string; labelKey: string }, language: "ar" | "en" | "ur"): string {
  return MODULE_LABELS[item.labelKey] ? pickLanguage(language, MODULE_LABELS[item.labelKey]) : item.labelKey.startsWith("page.") && item.labelKey.slice(5) in PAGE_NAMES ? pickLanguage(language, PAGE_NAMES[item.labelKey.slice(5) as keyof typeof PAGE_NAMES]) : item.id;
}

// Choosing another project keeps the person on the same screen of the other project when the current address names a project
// (/projects/t/p/quality → /projects/t/q/quality, /levels/t/projects/p → /levels/t/projects/q); otherwise it opens that project's controls page.
// There is no /projects/:tenantId/:projectId route, so the address must never stop at the project (code review of #156, item 1).
export function projectSwitchHref(location: string, tenantId: string, current: string | undefined, next: string): string {
  const path = location.split("?")[0];
  if (current) {
    const segments = path.split("/");
    if (segments.includes(current)) return segments.map(segment => (segment === current ? next : segment)).join("/");
  }
  return `/projects/${tenantId}/${next}/controls`;
}

export function ProductShell({ tenantId, projectId, children }: { tenantId: string; projectId?: string; children: React.ReactNode }) {
  const { language } = useLanguage();
  const { user, logout } = useAuth();
  const [location, setLocation] = useLocation();
  // owner's order 09-12 22:11: the light/dark choice lives in the top bar and applies to every screen in the frame; kept in this browser (same key as before)
  const [theme, setTheme] = useBoardTheme();
  useBoardThemeOnPage(theme);
  const navigation = trpc.navigation.get.useQuery(projectId ? { tenantId, projectId } : { tenantId });
  const tenants = trpc.tenant.mine.useQuery();
  // Q-34: the project register is read only by who holds project.read (the server's own check): asking without it put «could not load: project list — you do not
  // have permission» above every page of a planning engineer or a project manager scoped to their project (the planner opened on it). Unknown permissions
  // (no provider, failed lookup) still ask, and the server still refuses.
  const canReadProjects = useCan("project.read");
  const projects = trpc.projects.list.useQuery({ tenantId }, { enabled: canReadProjects });

  // Q-36 (step 2): the project group is titled with the project («المشروع: رمز · اسم») once its name is known
  const projectTitle = (() => { const named = projectId ? (projects.data ?? []).find(item => item.id === projectId) : undefined; const word = pickLanguage(language, GROUP_TITLES.project); return named ? `${word}: ${named.code} · ${named.name}` : word; })();
  const nav: NavItem[] = (navigation.data ?? []).map(item => ({
    id: item.id,
    label: navItemLabel(item, language),
    icon: MODULE_ICONS[item.id] ?? MORE_ICONS[item.id] ?? LayoutPanelTop,
    section: "section" in item && typeof item.section === "string" && item.section !== "company" && SECTION_TITLES[item.section] ? { key: item.section, title: pickLanguage(language, SECTION_TITLES[item.section]), icon: SECTION_ICONS[item.section] } : undefined,
    href: item.href,
    group: "group" in item && item.group === "project" ? projectTitle : pickLanguage(language, GROUP_TITLES.company),
  }));
  // The module the person is in: the LONGEST link the address equals or starts with followed by "/" (so /p1 never matches /p10). The registry's
  // /projects/:tenantId is a prefix of every project address, so on a project page whose longest match is the registry (or nothing), the
  // module is "Project board"; a project page with its own module (e.g. my-performance) keeps it.
  const projectBase = projectId ? `/projects/${tenantId}/${projectId}` : undefined;
  const onProject = Boolean(projectBase) && (location === projectBase || location.startsWith(`${projectBase}/`));
  const controlsId = (navigation.data ?? []).find(item => item.labelKey === "navigation.projectControls")?.id;
  const registryHref = `/projects/${tenantId}`;
  const matching = nav.filter(item => item.href && (location === item.href || location.startsWith(`${item.href}/`))).sort((a, b) => (b.href?.length ?? 0) - (a.href?.length ?? 0));
  const longest = matching[0];
  // owner's note 2026-12-21: a page that is not a menu item itself marks the item it belongs to (a report → the reports centre; shared/projectStructure.ts)
  const subpart = onProject && projectBase ? location.split("?")[0].split("#")[0].slice(projectBase.length + 1).split("/")[0] ?? "" : "";
  const home = (!longest || longest.href === registryHref) && subpart ? nav.find(item => item.id === PROJECT_SUBPAGE_MENU_ITEM[subpart]) : undefined;
  const active = home ?? (onProject && controlsId && (!longest || longest.href === registryHref) ? nav.find(item => item.id === controlsId) ?? longest : longest);
  const isArabic = language === "ar";
  // A failed source says so above the page: an empty side menu or switcher must not look like "nothing here" (G-100).
  const notices = (
    <>
      <SourceNotice query={navigation} isArabic={isArabic} title={pickLanguage(language, SOURCE_TITLES.navigation)} />
      <SourceNotice query={tenants} isArabic={isArabic} title={pickLanguage(language, SOURCE_TITLES.companies)} />
      {canReadProjects && <SourceNotice query={projects} isArabic={isArabic} title={pickLanguage(language, SOURCE_TITLES.projects)} />}
    </>
  );
  const crumbs: Crumb[] = [{ label: pickLanguage(language, WORKSPACE), href: "/workspace" }];
  // a project screen names its project between the workspace and the module
  const currentProject = projectId ? (projects.data ?? []).find(item => item.id === projectId) : undefined;
  if (currentProject) crumbs.push({ label: `${currentProject.code} · ${currentProject.name}`, href: `/projects/${tenantId}/${projectId}/controls` });
  // Q-36 (step 1): a project page names itself — workspace › project › «لوحة المشروع» or the sub-page (team, base file, PMC…), not always the module
  // owner's note 2026-12-21: …› the page's section (linked to the section's own page: field entry, the reports centre, import) › the page
  const subpage = onProject ? PROJECT_SUBPAGE_NAMES[subpart] : undefined;
  const section = (navigation.data ?? []).find(item => item.id === active?.id)?.section as ProjectSection | "overview" | "company" | undefined;
  const sectionHome = section && section !== "overview" && section !== "company" && projectId ? PROJECT_SECTION_HOME[section] : undefined;
  const sectionHref = sectionHome && projectId ? placeHref(sectionHome, tenantId, projectId) : undefined;
  if (onProject && section && section !== "overview" && section !== "company" && sectionHref !== location.split("?")[0]) crumbs.push({ label: pickLanguage(language, SECTION_TITLES[section]), href: sectionHref });
  if (subpage) crumbs.push({ label: pickLanguage(language, PAGE_NAMES[subpage]) });
  else if (active) crumbs.push({ label: active.label });

  // Q-57: what the printed sheet and the exported file say about where they came from
  const companyName = (tenants.data ?? []).find(item => item.tenantId === tenantId)?.legalName;
  const projectName = currentProject ? `${currentProject.code} · ${currentProject.name}` : undefined;
  const pageTitle = crumbs[crumbs.length - 1]?.label ?? "";
  const companies = (tenants.data ?? []).map(item => ({ value: item.tenantId, label: item.legalName }));
  const projectOptions = (projects.data ?? []).map(item => ({ value: item.id, label: `${item.code} · ${item.name}` }));

  return (
    <DirectionProvider direction="a">
      <AppShell
        nav={nav}
        activeId={active?.id ?? ""}
        onNavigate={item => { if (item.href) setLocation(item.href); }}
        companies={companies}
        company={tenantId}
        onCompany={value => setLocation(`/projects/${value}`)}
        projects={projectOptions}
        project={projectId ?? ""}
        onProject={value => setLocation(projectSwitchHref(location, tenantId, projectId, value))}
        breadcrumbs={crumbs}
        bottomBar={{ items: BOTTOM_BAR_IDS.map(id => nav.find(item => item.id === id)).filter((item): item is NavItem => Boolean(item)), moreLabel: pickLanguage(language, MORE) }}
        headerTools={<QuickSearch tenantId={tenantId} projectId={projectId} pages={nav.map(item => ({ id: item.id, label: item.label, href: item.href }))} onOpen={href => setLocation(href)} />}
        actions={<PageActions company={companyName} project={projectName} pageTitle={pageTitle} />}
        printHeader={<PrintHeader company={companyName} project={projectName} pageTitle={pageTitle} user={user?.name ?? undefined} />}
        user={{ name: user?.name ?? "", email: user?.email ?? "" }}
        onSignOut={() => { void logout(); }}
        onMyCompanies={() => setLocation(`/companies/${tenantId}`)}
        mode={theme}
        onModeChange={setTheme}
      >
        {notices}
        <InShellProvider>{children}</InShellProvider>
      </AppShell>
    </DirectionProvider>
  );
}
