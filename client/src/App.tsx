import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import { LanguageProvider } from "./contexts/LanguageContext";
import { LanguageAccountSync } from "./contexts/LanguageAccountSync";
import RequireAuth from "./components/RequireAuth";
import { ContentSkeleton, StoreSkeleton } from "./components/ShellSkeleton";
import { PageGate, PermissionProvider } from "./lib/permissions";
import { IMPORT_HUB_READERS, REPORTS_HUB_READERS, SITE_HUB_READERS, type PageKey } from "@shared/pageAccess";
import { RouteBoundary } from "./components/RouteBoundary";
import { useDropFirstPaint } from "./components/store/firstPaint";
import { preloadAllScenes, preloadScene } from "./components/store/scenes/preload";
import { isFramedPath } from "./components/framedPath";
import { ClosedTry } from "./components/store/ClosedTry";
import { ownFileOpen, ownFileOpenSlug, STORE_REMOVED, toolSlug } from "@shared/storeCatalog";
import { useEffect } from "react";
import { Suspense, lazy, type ComponentType } from "react";
import { Redirect, Route, Switch, useLocation, useParams } from "wouter";

// The design preview (work order 19) is its own chunk: the fonts and the component library it loads are not part of the main bundle.
const DesignPreview = lazy(() => import("./pages/DesignPreview"));
const DesignPreviewFrame = lazy(() => import("./pages/DesignPreviewFrame"));
// Q-18: every page but the first ones (home, sign-in, not found) is its own chunk, fetched when it is opened, so the first visit downloads the frame and
// one page instead of all of them. While a page's chunk is on its way, a grey placeholder with the page's shape (never a blank or green screen).
// A page drawn at build time (scripts/lib/storePages.mjs DRAWN_PAGES) loses its drawing once the live page has mounted; nothing happens on any other page.
function DropFirstPaint() { useDropFirstPaint(); return null; }
const lazyPage = (Page: ComponentType<any>) => function LazyRoute(props: any) { return <Suspense fallback={<ContentSkeleton />}><Page {...props} /><DropFirstPaint /></Suspense>; };
// Q-73 (4): the start page is a page of its own too — its 30 KB (and what only it uses) leave the bundle every other page waits for
// Q-73 (4): the product frame is its own chunk; the sign-in screen and the phone screens never load it
// owner's order 06-12 (speed): out of the first download — the notification area loads beside the page, and each tooltip already brings its own
// provider (components/ui/tooltip.tsx), so the app-wide one only added the tooltip and positioning libraries to every first open
const Toaster = lazy(() => import("@/components/ui/sonner").then(m => ({ default: m.Toaster })));
const ProductShell = lazy(() => import("./components/ProductShell").then(m => ({ default: m.ProductShell })));
const Home = lazyPage(lazy(() => import("./pages/Home")));
const PlatformLanding = lazyPage(lazy(() => import("./pages/Home").then(module => ({ default: module.PlatformLanding }))));
const Login = lazyPage(lazy(() => import("./pages/Login")));
// the store's pages arrive on the store's own navy (liveShift.css loads with them), so a visitor never sees the light skeleton flash first (2026-12-23)
const storePage = (Page: ComponentType<any>) => function LazyStoreRoute(props: any) { return <Suspense fallback={<StoreSkeleton />}><Page {...props} /></Suspense>; };
const Products = storePage(lazy(() => import("./pages/Products")));
// The site's root is the store for everyone (owner, 2026-12-23: a TikTok or Instagram visitor landed on the platform page, «ما بيفتح المتجر»; then,
// signed in, the root showed the store for a moment and replaced it with the workspace). The workspace has its own address, /workspace, and the
// store's header links to it for a signed-in person («مساحة عملي»). The platform's own page is /dashio. The query string (utm_…) stays untouched.
// The product page loads before it is opened (2026-12-24, desktop first tap): opening it from the store list suspended the route once, and React then
// holds its fallback for at least 300 ms (live trace: the title 356 ms after the press, no file fetched, no long task). Once the module is here the route
// draws it at once, with no Suspense. It starts loading when a pointer rests on, a finger touches or the keyboard reaches a link to a product page, or
// when the store list is idle after its own load on a computer; never while the visitor's browser asks to save data.
const loadProductDetail = () => import("./pages/ProductDetail");
let productDetailModule: { default: ComponentType<any> } | null = null;
let productDetailLoading: Promise<unknown> | null = null;
export function preloadProductDetail() { productDetailLoading ??= loadProductDetail().then(module => { productDetailModule = module; }, () => { productDetailLoading = null; }); return productDetailLoading; }
const LazyProductDetail = storePage(lazy(() => loadProductDetail().then(module => { productDetailModule = module; return module; })));
function ProductDetail(props: any) { const Ready = productDetailModule?.default; return Ready ? <Suspense fallback={<StoreSkeleton />}><Ready {...props} /></Suspense> : <LazyProductDetail {...props} />; }
function useProductDetailPreload() {
  useEffect(() => {
    // the offer's own working scene comes with it (components/store/scenes/registry.ts): after a tap the page waits for that file too, and
    // nothing drawn at build time covers the wait then (live 2026-12-25: the first tap on a computer stayed at 939 ms with the page's code alone)
    const productOf = (target: EventTarget | null) => target instanceof Element ? target.closest<HTMLAnchorElement>('a[href^="/products/"]') : null;
    const preload = (link: HTMLAnchorElement) => { void preloadProductDetail(); void preloadScene(link.getAttribute("href")); };
    const onIntent = (event: Event) => { const link = productOf(event.target); if (link) preload(link); };
    const onHover = (event: PointerEvent) => { const link = productOf(event.target); if (event.pointerType === "mouse" && link) preload(link); };
    document.addEventListener("pointerdown", onIntent, { capture: true, passive: true });
    document.addEventListener("touchstart", onIntent, { capture: true, passive: true });
    document.addEventListener("focusin", onIntent, { capture: true });
    document.addEventListener("pointerover", onHover, { capture: true, passive: true });
    const saveData = Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);
    let idle: number | null = null;
    const whenIdle = () => {
      // the idle load is for a computer only: on a phone it would add the product page's code to every first visit on a weak line (the release check
      // counts those bytes), so a phone loads it on the touch itself
      if (saveData || !window.matchMedia?.("(pointer: fine)").matches || !["/", "/products"].includes(window.location.pathname)) return;
      const run = () => { void preloadProductDetail(); void preloadAllScenes(); };
      idle = typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(run, { timeout: 4000 }) : globalThis.setTimeout(run, 2000) as unknown as number;
    };
    if (document.readyState === "complete") whenIdle(); else window.addEventListener("load", whenIdle, { once: true });
    return () => {
      document.removeEventListener("pointerdown", onIntent, { capture: true });
      document.removeEventListener("touchstart", onIntent, { capture: true });
      document.removeEventListener("focusin", onIntent, { capture: true });
      document.removeEventListener("pointerover", onHover, { capture: true });
      window.removeEventListener("load", whenIdle);
      if (idle !== null) { if (typeof window.cancelIdleCallback === "function") window.cancelIdleCallback(idle); else globalThis.clearTimeout(idle); }
    };
  }, []);
}
// the store's policies, drawn at build time like the store (scripts/lib/storePages.mjs DRAWN_PAGES), on the store's navy
const StorePolicies = storePage(lazy(() => import("./pages/StorePolicies")));
// the done-for-you services (owner, 2026-12-24), drawn at build time too
const Services = storePage(lazy(() => import("./pages/Services")));
const ServiceDocuments = storePage(lazy(() => import("./pages/ServiceDocuments")));
const ServiceAutomation = storePage(lazy(() => import("./pages/ServiceAutomation")));
const ServiceDashboard = storePage(lazy(() => import("./pages/ServiceDashboard")));
const ServiceBranchClosing = storePage(lazy(() => import("./pages/ServiceBranchClosing")));
const ServiceSiteTest = storePage(lazy(() => import("./pages/ServiceSiteTest")));
const ServiceAppRepair = storePage(lazy(() => import("./pages/ServiceAppRepair")));
// the store's automatic sales assistant (owner, 2026-12-26), drawn at build time too
const StoreAssistant = storePage(lazy(() => import("./pages/StoreAssistant")));
const ServiceCv = storePage(lazy(() => import("./pages/ServiceCv")));
const ServiceMonth = storePage(lazy(() => import("./pages/ServiceMonth")));
const ServiceMadeForYou = storePage(lazy(() => import("./pages/ServiceMadeForYou")));
const ServiceAgent = storePage(lazy(() => import("./pages/ServiceAgent")));
const ServiceDeck = storePage(lazy(() => import("./pages/ServiceDeck")));
const ServiceReading = storePage(lazy(() => import("./pages/ServiceReading")));
const ServiceMenu = storePage(lazy(() => import("./pages/ServiceMenu")));
const ServiceSite = storePage(lazy(() => import("./pages/ServiceSite")));
const ServicePlan = storePage(lazy(() => import("./pages/ServicePlan")));
const ServiceStaff = storePage(lazy(() => import("./pages/ServiceStaff")));
const ServiceSinnara = storePage(lazy(() => import("./pages/ServiceSinnara")));
const ServiceInvite = storePage(lazy(() => import("./pages/ServiceInvite")));
const ServiceMotion = storePage(lazy(() => import("./pages/ServiceMotion")));
const ServiceTeam = storePage(lazy(() => import("./pages/ServiceTeam")));
const ServiceProfile = storePage(lazy(() => import("./pages/ServiceProfile")));
const ServiceVideoAd = storePage(lazy(() => import("./pages/ServiceVideoAd")));
const ServiceShopAssistant = storePage(lazy(() => import("./pages/ServiceShopAssistant")));
const ServiceBookingApp = storePage(lazy(() => import("./pages/ServiceBookingApp")));
const ServiceOffer = storePage(lazy(() => import("./pages/ServiceOffer")));
const ServiceProductPictures = storePage(lazy(() => import("./pages/ServiceProductPictures")));
const FreeVatTemplate = lazyPage(lazy(() => import("./pages/FreeVatTemplate")));
const ForCompanies = lazyPage(lazy(() => import("./pages/ForCompanies")));
const ProtectedWorkspace = withAuth(Home);
const ProtectedStoreAdmin = withAuth(lazyPage(lazy(() => import("./pages/StoreAdmin"))));
const ProtectedStoreAccessCodes = withAuth(lazyPage(lazy(() => import("./pages/StoreAccessCodes"))));
const ProtectedMyPosts = withAuth(lazyPage(lazy(() => import("./pages/MyPosts"))));
const ProtectedRedeemCode = withAuth(lazyPage(lazy(() => import("./pages/RedeemCode"))));
const Unsubscribe = lazyPage(lazy(() => import("./pages/Unsubscribe")));
const ProtectedStorePay = withAuth(lazyPage(lazy(() => import("./pages/StorePay"))));
const ProtectedServiceOrderPay = withAuth(lazyPage(lazy(() => import("./pages/ServiceOrderPay"))));
const AutopilotPreview = lazyPage(lazy(() => import("./pages/AutopilotPreview")));
const NotFound = lazyPage(lazy(() => import("./pages/NotFound")));
const ZeroDataEntryTry = storePage(lazy(() => import("./pages/ZeroDataEntryTry")));
const ZeroDataEntryXmlMonth = storePage(lazy(() => import("./pages/ZeroDataEntryXmlMonth")));
const CollectionsTry = storePage(lazy(() => import("./pages/CollectionsTry")));
const EvmCalculator = lazyPage(lazy(() => import("./pages/EvmCalculator")));
const ExecutiveDashboard = lazyPage(lazy(() => import("./pages/ExecutiveDashboard")));
const ProjectControls = lazyPage(lazy(() => import("./pages/ProjectControls")));
const MyPerformance = lazyPage(lazy(() => import("./pages/MyPerformance")));
const MyWork = lazyPage(lazy(() => import("./pages/MyWork")));
const Operations = lazyPage(lazy(() => import("./pages/Operations")));
const Strategy = lazyPage(lazy(() => import("./pages/Strategy")));
const ProjectRegistry = lazyPage(lazy(() => import("./pages/ProjectRegistry")));
const SetupWizard = lazyPage(lazy(() => import("./pages/SetupWizard")));
const MyCompanies = lazyPage(lazy(() => import("./pages/MyCompanies")));
const ProjectTeam = lazyPage(lazy(() => import("./pages/ProjectTeam")));
const ProjectSetupWizard = lazyPage(lazy(() => import("./pages/ProjectSetupWizard")));
const DevPlanner = lazyPage(lazy(() => import("./pages/DevPlanner")));
const InvestSimulator = lazyPage(lazy(() => import("./pages/InvestSimulator")));
const UserGuide = lazyPage(lazy(() => import("./pages/UserGuide")));
const PmoDashboard = lazyPage(lazy(() => import("./pages/PmoDashboard")));
const TenantAdministration = lazyPage(lazy(() => import("./pages/TenantAdministration")));
const AcceptInvitation = lazyPage(lazy(() => import("./pages/AcceptInvitation")));
const LicensingConsole = lazyPage(lazy(() => import("./pages/LicensingConsole")));
const PlatformAdmin = lazyPage(lazy(() => import("./pages/PlatformAdmin")));
const BillingRegister = lazyPage(lazy(() => import("./pages/BillingRegister")));
const SupportCenter = lazyPage(lazy(() => import("./pages/SupportCenter")));
const EmployeeRegistry = lazyPage(lazy(() => import("./pages/EmployeeRegistry")));
const PayrollWorkspace = lazyPage(lazy(() => import("./pages/PayrollWorkspace")));
const CommercialChain = lazyPage(lazy(() => import("./pages/CommercialChain")));
const ProjectProfitability = lazyPage(lazy(() => import("./pages/ProjectProfitability")));
const FieldEntry = lazyPage(lazy(() => import("./pages/FieldEntry")));
const QuickIssue = lazyPage(lazy(() => import("./pages/QuickIssue")));
const WorkConfirmation = lazyPage(lazy(() => import("./pages/WorkConfirmation")));
const ProjectPmc = lazyPage(lazy(() => import("./pages/ProjectPmc")));
const ProjectBaseline = lazyPage(lazy(() => import("./pages/ProjectBaseline")));
const PmcSiteConsultant = lazyPage(lazy(() => import("./pages/PmcSiteConsultant")));
const PmcSiteUpdate = lazyPage(lazy(() => import("./pages/PmcSiteUpdate")));
const PmcProgressUpdate = lazyPage(lazy(() => import("./pages/PmcProgressUpdate")));
const PmcQcReceipt = lazyPage(lazy(() => import("./pages/PmcQcReceipt")));
const StalledUnits = lazyPage(lazy(() => import("./pages/StalledUnits")));
const ProgressLog = lazyPage(lazy(() => import("./pages/ProgressLog")));
const EntriesTable = lazyPage(lazy(() => import("./pages/EntriesTable")));
const CompletionReport = lazyPage(lazy(() => import("./pages/CompletionReport")));
const ActivitySummary = lazyPage(lazy(() => import("./pages/ActivitySummary")));
const ActivityProductivity = lazyPage(lazy(() => import("./pages/ActivityProductivity")));
const ProjectMeetings = lazyPage(lazy(() => import("./pages/ProjectMeetings")));
const ProjectRisks = lazyPage(lazy(() => import("./pages/ProjectRisks")));
const ProjectSafety = lazyPage(lazy(() => import("./pages/ProjectSafety")));
const ProjectSite = lazyPage(lazy(() => import("./pages/ProjectSite")));
const ProjectReports = lazyPage(lazy(() => import("./pages/ProjectReports")));
const ProjectImportHub = lazyPage(lazy(() => import("./pages/ProjectImportHub")));
const ProjectImportKind = lazyPage(lazy(() => import("./pages/ProjectImportKind")));
const LiveSchedule = lazyPage(lazy(() => import("./pages/LiveSchedule")));
const LevelEntry = lazyPage(lazy(() => import("./pages/LevelEntry")));
const LevelCompany = lazyPage(lazy(() => import("./pages/LevelCompany")));
const LevelPortfolio = lazyPage(lazy(() => import("./pages/LevelPortfolio")));
const LevelProject = lazyPage(lazy(() => import("./pages/LevelProject")));
const LevelWarehouse = lazyPage(lazy(() => import("./pages/LevelWarehouse")));
const UserProfile = lazyPage(lazy(() => import("./pages/UserProfile")));
const SiteDailyReport = lazyPage(lazy(() => import("./pages/SiteDailyReport")));
const ProjectSubmittals = lazyPage(lazy(() => import("./pages/ProjectSubmittals")));
const WeeklyReport = lazyPage(lazy(() => import("./pages/WeeklyReport")));
const MonthlyReport = lazyPage(lazy(() => import("./pages/MonthlyReport")));
const ProjectQuality = lazyPage(lazy(() => import("./pages/ProjectQuality")));
const UnitCard = lazyPage(lazy(() => import("./pages/UnitCard")));
const IntegrationSettings = lazyPage(lazy(() => import("./pages/IntegrationSettings")));

function withAuth(Component: ComponentType<any>) {
  return function AuthenticatedRoute(props: any) {
    const [location] = useLocation();
    // every company route carries :tenantId; the provider asks the server once what this person may do there (client/src/lib/permissions.tsx)
    // the company routes sit in the one product frame, except the phone screens and the setup wizard (isFramedPath)
    return <RequireAuth><PermissionProvider tenantId={props.params?.tenantId}><RouteBoundary>{props.params?.tenantId && isFramedPath(location) ? <Suspense fallback={<ContentSkeleton />}><ProductShell tenantId={props.params.tenantId} projectId={props.params?.projectId}><Component {...props} /></ProductShell></Suspense> : <Component {...props} />}</RouteBoundary></PermissionProvider></RequireAuth>;
  };
}

const ProtectedDesignPreview = withAuth(lazyPage(DesignPreview));
const ProtectedDesignFrame = withAuth(lazyPage(DesignPreviewFrame));
const ProtectedProfile = withAuth(UserProfile);
// a tool still closed to buyers' own files (client/src/components/store/ClosedTry.tsx): the visitor goes to its form, only the owner's own account can open it
const closedOr = <P extends object>(tool: string, slug: string, Page: ComponentType<P>): ComponentType<P> => (ownFileOpen(tool) ? Page : (props: P) => <ClosedTry slug={slug}><Page {...props} /></ClosedTry>);
// the try-out sign-up (/try/<slug>) of a tool still closed to buyers' own files goes to the tool's lead form like its screen does, before any sign-in,
// so the page, the server and the catalogue agree (browser tools open their example through toolStaticPath and never reach /try/)
const closedBySlug = (Page: ComponentType<{ params: { slug: string } }>) => (props: { params: { slug: string } }) => (ownFileOpenSlug(props.params.slug) ? <Page {...props} /> : <ClosedTry slug={props.params.slug}><Page {...props} /></ClosedTry>);
const ProtectedTryTool = closedBySlug(withAuth(storePage(lazy(() => import("./pages/TryTool")))));
const ProtectedZeroDataEntryTry = closedOr("ZERO_DATA_ENTRY", "zero-data-entry", withAuth(ZeroDataEntryTry));
// Zero Data Entry's e-invoice month checker: open on the buyer's own XML files (ZDE_XML), not sold (coordinator, 2026-12-25)
// the free check runs in the visitor's browser, so the page needs no account (coordinator 2026-12-26); the workbook asks for one by its own route
const ProtectedZeroDataEntryXml = closedOr("ZDE_XML", "zero-data-entry", ZeroDataEntryXmlMonth);
const ProtectedCollectionsTry = closedOr("COLLECTIONS", "collections", withAuth(CollectionsTry));
const ProtectedAutopilotPreview = closedOr("AUTOPILOT", "autopilot", withAuth(AutopilotPreview));
const ProtectedEvm = withAuth(EvmCalculator);
const ProtectedExecutive = withAuth(ExecutiveDashboard);
const ProtectedPmo = withAuth(PmoDashboard);
const ProtectedLicensing = withAuth(LicensingConsole);
const ProtectedPlatform = withAuth(PlatformAdmin);
const ProtectedBilling = withAuth(BillingRegister);
const ProtectedSupport = withAuth(SupportCenter);
const ProtectedPeople = withAuth(EmployeeRegistry);
const ProtectedPayroll = withAuth(PayrollWorkspace);
const ProtectedAdministration = withAuth(TenantAdministration);
const ProtectedMyPerformance = withAuth(MyPerformance);
const ProtectedMyWork = withAuth(MyWork);
const ProtectedOperations = withAuth(Operations);
const ProtectedStrategy = withAuth(Strategy);
// D-20 (G-160/G-161): a project page opened by its address without what its server read needs shows the translated «no permission» page (PageGate)
// Q-33: every page of shared/pageAccess.ts, not only six — the controls page, the field entry and its quality, progress and QC screens included
function gatedPage<P extends object>(Page: React.ComponentType<P>, page: PageKey) {
  return function GatedPage(props: P) {
    const { projectId } = useParams<{ projectId: string }>();
    return <PageGate page={page} projectId={projectId}><Page {...props} /></PageGate>;
  };
}
const ProtectedControls = withAuth(gatedPage(ProjectControls, "controls"));
// Q-56 (1): one kind of import on its own page, behind the same gate as the board group it came from
const ProtectedImportKind = withAuth(gatedPage(ProjectImportKind, "controls"));
// Q-56 (2): the two levels of the menu that live on the board open as pages of their own, behind the board's own gate
const ProtectedPlanning = withAuth(gatedPage(function PlanningPage() { return <ProjectControls focus="planning" />; }, "controls"));
const ProtectedSupply = withAuth(gatedPage(function SupplyPage() { return <ProjectControls focus="supply" />; }, "controls"));
// Q-59 (2): the site's records and the contracts, the two levels that were only on the board, each a page of its own
const ProtectedFieldRecords = withAuth(gatedPage(function FieldRecordsPage() { return <ProjectControls focus="site" />; }, "controls"));
const ProtectedContracts = withAuth(gatedPage(function ContractsPage() { return <ProjectControls focus="contracts" />; }, "controls"));
const ProtectedCommercial = withAuth(gatedPage(CommercialChain, "commercial"));
const ProtectedProfitability = withAuth(gatedPage(ProjectProfitability, "profitability"));
const ProtectedFieldEntry = withAuth(gatedPage(FieldEntry, "fieldEntry"));
const ProtectedQuickIssue = withAuth(QuickIssue);
const ProtectedWorkConfirmation = withAuth(WorkConfirmation);
const ProtectedPmc = withAuth(gatedPage(ProjectPmc, "pmc"));
const ProtectedBaseline = withAuth(gatedPage(ProjectBaseline, "baseline"));
const ProtectedSiteConsultant = withAuth(gatedPage(PmcSiteConsultant, "siteConsultant"));
const ProtectedSiteUpdate = withAuth(gatedPage(PmcSiteUpdate, "siteUpdate"));
const ProtectedProgressUpdate = withAuth(gatedPage(PmcProgressUpdate, "progress"));
const ProtectedQcReceipt = withAuth(gatedPage(PmcQcReceipt, "qc"));
const ProtectedStalledUnits = withAuth(gatedPage(StalledUnits, "stalled"));
const ProtectedProgressLog = withAuth(gatedPage(ProgressLog, "progressLog"));
const ProtectedEntriesTable = withAuth(gatedPage(EntriesTable, "progressLog"));
const ProtectedCompletionReport = withAuth(gatedPage(CompletionReport, "completionReport"));
const ProtectedActivitySummary = withAuth(gatedPage(ActivitySummary, "activitySummary"));
const ProtectedActivityProductivity = withAuth(gatedPage(ActivityProductivity, "productivity"));
const ProtectedProjectMeetings = withAuth(gatedPage(ProjectMeetings, "meetings"));
const ProtectedProjectRisks = withAuth(gatedPage(ProjectRisks, "risks"));
const ProtectedProjectSafety = withAuth(gatedPage(ProjectSafety, "safety"));
// Q-36 (2 b): the site's entry page opens for whoever may open one of its four pages; each card has its own gate (shared/pageAccess.ts SITE_HUB_PAGES)
function SiteHubGate() { const { projectId } = useParams<{ projectId: string }>(); return <PageGate permission={SITE_HUB_READERS} projectId={projectId}><ProjectSite /></PageGate>; }
const ProtectedSite = withAuth(SiteHubGate);
// Q-36 (2 c): the reports' entry page, the same way (shared/pageAccess.ts REPORTS_HUB_PAGES)
function ReportsHubGate() { const { projectId } = useParams<{ projectId: string }>(); return <PageGate permission={REPORTS_HUB_READERS} projectId={projectId}><ProjectReports /></PageGate>; }
const ProtectedReports = withAuth(ReportsHubGate);
// Q-36 (3 c): one entry for every import, the same way (shared/pageAccess.ts IMPORT_HUB_PAGES)
function ImportHubGate() { const { projectId } = useParams<{ projectId: string }>(); return <PageGate permission={IMPORT_HUB_READERS} projectId={projectId}><ProjectImportHub /></PageGate>; }
const ProtectedImportHub = withAuth(ImportHubGate);
const ProtectedLiveSchedule = withAuth(gatedPage(LiveSchedule, "schedule"));
const ProtectedProjects = withAuth(ProjectRegistry); // the registry shows its own «no permission» card (ProjectRegistry: ErrorState); its links are gated (registry)
const ProtectedSetup = withAuth(SetupWizard);
const ProtectedMyCompanies = withAuth(MyCompanies);
const ProtectedTeam = withAuth(gatedPage(ProjectTeam, "team"));
const ProtectedSetupWizard = withAuth(ProjectSetupWizard);
const ProtectedPlanner = withAuth(DevPlanner);
const ProtectedInvest = closedOr("INVEST", "invest", withAuth(InvestSimulator));
const ProtectedGuide = withAuth(UserGuide);
const ProtectedLevelEntry = withAuth(LevelEntry);
const ProtectedLevelCompany = withAuth(LevelCompany);
const ProtectedLevelPortfolio = withAuth(LevelPortfolio);
const ProtectedLevelProject = withAuth(LevelProject);
const ProtectedLevelWarehouse = withAuth(LevelWarehouse);
const ProtectedSiteReport = withAuth(SiteDailyReport);
const ProtectedSubmittals = withAuth(ProjectSubmittals);
const ProtectedWeeklyReport = withAuth(gatedPage(WeeklyReport, "weeklyReport"));
const ProtectedMonthlyReport = withAuth(gatedPage(MonthlyReport, "monthlyReport"));
const ProtectedQuality = withAuth(gatedPage(ProjectQuality, "quality"));
const ProtectedUnitCard = withAuth(UnitCard);
const ProtectedIntegrations = withAuth(IntegrationSettings);

function Router() {
  useProductDetailPreload();
  return <Switch><Route path="/" component={Products} /><Route path="/workspace" component={ProtectedWorkspace} /><Route path="/dashio" component={PlatformLanding} /><Route path="/login" component={Login} /><Route path="/products" component={Products} />{STORE_REMOVED.flatMap(id => [`/products/${toolSlug(id)}`, `/try/${toolSlug(id)}`]).map(path => <Route key={path} path={path}><Redirect to="/products" replace /></Route>)}<Route path="/products/:code" component={ProductDetail} /><Route path="/free/vat-invoice-check" component={FreeVatTemplate} /><Route path="/for-companies" component={ForCompanies} /><Route path="/pay/order/:id" component={ProtectedServiceOrderPay} /><Route path="/pay/:intent" component={ProtectedStorePay} /><Route path="/policies" component={StorePolicies} /><Route path="/assistant" component={StoreAssistant} /><Route path="/services" component={Services} /><Route path="/services/documents-to-excel" component={ServiceDocuments} /><Route path="/services/sales-dashboard" component={ServiceDashboard} /><Route path="/services/invoice-reminders" component={ServiceAutomation} /><Route path="/services/branch-closing" component={ServiceBranchClosing} /><Route path="/services/website-test" component={ServiceSiteTest} /><Route path="/services/app-repair" component={ServiceAppRepair} /><Route path="/services/cv" component={ServiceCv} /><Route path="/services/month-content" component={ServiceMonth} /><Route path="/services/made-for-you" component={ServiceMadeForYou} /><Route path="/services/shop-website" component={ServiceSite} /><Route path="/services/month-plan" component={ServicePlan} /><Route path="/services/marketing-employee" component={ServiceStaff} /><Route path="/services/sinnara" component={ServiceSinnara} /><Route path="/services/invitations" component={ServiceInvite} /><Route path="/services/motion-video" component={ServiceMotion} /><Route path="/services/menu" component={ServiceMenu} /><Route path="/services/presentations" component={ServiceDeck} /><Route path="/services/ai-reading" component={ServiceReading} /><Route path="/services/ai-agent" component={ServiceAgent} /><Route path="/services/video-ad" component={ServiceVideoAd} /><Route path="/services/company-profile" component={ServiceProfile} /><Route path="/services/product-pictures" component={ServiceProductPictures} /><Route path="/services/shop-assistant" component={ServiceShopAssistant} /><Route path="/services/booking-app" component={ServiceBookingApp} /><Route path="/services/invoices-to-table" component={ServiceOffer} /><Route path="/services/sales-analysis" component={ServiceOffer} /><Route path="/services/contractor-bill" component={ServiceOffer} /><Route path="/services/digital-team" component={ServiceTeam} /><Route path="/services/:group" component={Services} /><Route path="/zero-data-entry/try" component={ProtectedZeroDataEntryTry} /><Route path="/zero-data-entry/xml" component={ProtectedZeroDataEntryXml} /><Route path="/collections/try" component={ProtectedCollectionsTry} /><Route path="/try/:slug" component={ProtectedTryTool} /><Route path="/store-admin" component={ProtectedStoreAdmin} /><Route path="/store-admin/codes" component={ProtectedStoreAccessCodes} /><Route path="/redeem" component={ProtectedRedeemCode} /><Route path="/my-posts" component={ProtectedMyPosts} /><Route path="/unsubscribe/:token" component={Unsubscribe} /><Route path="/autopilot/preview" component={ProtectedAutopilotPreview} /><Route path="/design-preview/frame/:direction/:screen" component={ProtectedDesignFrame} /><Route path="/design-preview" component={ProtectedDesignPreview} /><Route path="/profile" component={ProtectedProfile} /><Route path="/evm" component={ProtectedEvm} /><Route path="/invest" component={ProtectedInvest} /><Route path="/invite/accept" component={AcceptInvitation} /><Route path="/companies" component={ProtectedMyCompanies} /><Route path="/companies/:tenantId" component={ProtectedMyCompanies} /><Route path="/setup" component={ProtectedSetup} /><Route path="/setup/:tenantId" component={ProtectedSetup} /><Route path="/levels/:tenantId" component={ProtectedLevelEntry} /><Route path="/levels/:tenantId/company" component={ProtectedLevelCompany} /><Route path="/levels/:tenantId/portfolio" component={ProtectedLevelPortfolio} /><Route path="/levels/:tenantId/projects/:projectId" component={ProtectedLevelProject} /><Route path="/levels/:tenantId/projects/:projectId/warehouse" component={ProtectedLevelWarehouse} /><Route path="/my-work/:tenantId" component={ProtectedMyWork} /><Route path="/operations/:tenantId" component={ProtectedOperations} /><Route path="/strategy/:tenantId" component={ProtectedStrategy} /><Route path="/executive/:tenantId" component={ProtectedExecutive} /><Route path="/pmo/:tenantId" component={ProtectedPmo} /><Route path="/platform" component={ProtectedPlatform} /><Route path="/licensing/:tenantId" component={ProtectedLicensing} /><Route path="/billing/:tenantId" component={ProtectedBilling} /><Route path="/support/:tenantId" component={ProtectedSupport} /><Route path="/people/:tenantId" component={ProtectedPeople} /><Route path="/payroll/:tenantId" component={ProtectedPayroll} /><Route path="/tenants/:tenantId/administration" component={ProtectedAdministration} /><Route path="/projects/:tenantId/:projectId/my-performance" component={ProtectedMyPerformance} /><Route path="/projects/:tenantId/:projectId/controls" component={ProtectedControls} /><Route path="/projects/:tenantId/:projectId/planning" component={ProtectedPlanning} /><Route path="/projects/:tenantId/:projectId/supply" component={ProtectedSupply} /><Route path="/projects/:tenantId/:projectId/field-records" component={ProtectedFieldRecords} /><Route path="/projects/:tenantId/:projectId/contracts" component={ProtectedContracts} /><Route path="/projects/:tenantId/:projectId/commercial" component={ProtectedCommercial} /><Route path="/projects/:tenantId/:projectId/profitability" component={ProtectedProfitability} /><Route path="/m/:tenantId/:projectId/issue" component={ProtectedQuickIssue} /><Route path="/m/:tenantId/:projectId/work-confirmation" component={ProtectedWorkConfirmation} /><Route path="/m/:tenantId/:projectId/report" component={ProtectedSiteReport} /><Route path="/m/:tenantId/:projectId/site-update" component={ProtectedSiteUpdate} /><Route path="/m/:tenantId/:projectId/progress" component={ProtectedProgressUpdate} /><Route path="/m/:tenantId/:projectId/qc" component={ProtectedQcReceipt} /><Route path="/m/:tenantId/:projectId/unit/:unitNumber" component={ProtectedUnitCard} /><Route path="/projects/:tenantId/:projectId/submittals" component={ProtectedSubmittals} /><Route path="/projects/:tenantId/:projectId/quality" component={ProtectedQuality} /><Route path="/integrations/:tenantId" component={ProtectedIntegrations} /><Route path="/m/:tenantId/:projectId" component={ProtectedFieldEntry} /><Route path="/projects/:tenantId/:projectId/site-consultant" component={ProtectedSiteConsultant} /><Route path="/projects/:tenantId/:projectId/pmc" component={ProtectedPmc} /><Route path="/projects/:tenantId/:projectId/stalled" component={ProtectedStalledUnits} /><Route path="/projects/:tenantId/:projectId/progress-log" component={ProtectedProgressLog} /><Route path="/projects/:tenantId/:projectId/entries" component={ProtectedEntriesTable} /><Route path="/projects/:tenantId/:projectId/completion-report" component={ProtectedCompletionReport} /><Route path="/projects/:tenantId/:projectId/activity-summary" component={ProtectedActivitySummary} /><Route path="/projects/:tenantId/:projectId/productivity" component={ProtectedActivityProductivity} /><Route path="/projects/:tenantId/:projectId/site" component={ProtectedSite} /><Route path="/projects/:tenantId/:projectId/reports" component={ProtectedReports} /><Route path="/projects/:tenantId/:projectId/import" component={ProtectedImportHub} /><Route path="/projects/:tenantId/:projectId/import/:kind" component={ProtectedImportKind} /><Route path="/projects/:tenantId/:projectId/meetings" component={ProtectedProjectMeetings} /><Route path="/projects/:tenantId/:projectId/safety" component={ProtectedProjectSafety} /><Route path="/projects/:tenantId/:projectId/risks" component={ProtectedProjectRisks} /><Route path="/projects/:tenantId/:projectId/schedule" component={ProtectedLiveSchedule} /><Route path="/projects/:tenantId/:projectId/baseline" component={ProtectedBaseline} /><Route path="/projects/:tenantId/:projectId/team" component={ProtectedTeam} /><Route path="/projects/:tenantId/:projectId/guide" component={ProtectedGuide} /><Route path="/planner/:tenantId" component={ProtectedPlanner} /><Route path="/projects/:tenantId/:projectId/weekly-report" component={ProtectedWeeklyReport} /><Route path="/projects/:tenantId/:projectId/monthly-report" component={ProtectedMonthlyReport} /><Route path="/projects/:tenantId/new" component={ProtectedSetupWizard} /><Route path="/projects/:tenantId" component={ProtectedProjects} /><Route path="/404" component={NotFound} /><Route component={NotFound} /></Switch>;
}

export default function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="light"><LanguageProvider><LanguageAccountSync><Suspense fallback={null}><Toaster /></Suspense><Router /></LanguageAccountSync></LanguageProvider></ThemeProvider></ErrorBoundary>;
}
