import React from "react";
import {
  BarChart3, BellRing, Box, Boxes, Building2, Calculator, CalendarCheck, CalendarClock, CalendarHeart, CalendarRange, ChartGantt, ClipboardCheck, Factory, FilePen, FileUser, Gauge, Gem, GraduationCap, HandCoins, Headset, HardHat, KeyRound, Landmark, Languages,
  LandPlot, Layers, LayoutDashboard, ListChecks, MailCheck, MapPinned, MessagesSquare, Mic, NotebookPen, Presentation, Radar, ReceiptText, Route, Scale, ScanSearch, SearchCheck, Sparkles, Stamp, Target,
  TrendingUp, UserCheck, UtensilsCrossed, Wallet, Workflow, type LucideIcon,
} from "lucide-react";

// Owner 2026-12-23 10:03 «كل المنتجات تشبه بعضها فقط فرق كتابه»: each offer carries its own mark, the thing it works on, so two cards side by side read as two
// products before a word is read. One colour for all (the store's turquoise on navy); the shape is what differs. A new offer with no mark gets a neutral one.
const GLYPHS: Readonly<Record<string, LucideIcon>> = {
  ZERO_DATA_ENTRY: ReceiptText, INVEST: LandPlot, COLLECTIONS: HandCoins, AUTOPILOT: MailCheck,
  "TSL-MONEY": SearchCheck, "TSL-VALUATIONS": Stamp, "TSL-DAILY": CalendarCheck, "TSL-CONTROL": Gauge, "TSL-ITP": ClipboardCheck, "TSL-DOCS": Route, "TSL-CLOSEOUT": KeyRound,
  PROJECT: HardHat, PMO: Radar, EXECUTIVE: Target,
  P6_MONTHLY_UPDATE: CalendarClock, P6_SMALL: ChartGantt, P6_MEDIUM: Layers, POWER_BI: BarChart3, FEASIBILITY_STUDY: Calculator, SMALL_AUTOMATION: Workflow, FOLLOW_UP_WHATSAPP: MessagesSquare,
  CASHFLOW_SIMULATOR: TrendingUp, INSTANT_DASHBOARD: LayoutDashboard, MENU_PROFIT: UtensilsCrossed, PROFIT_LENS: ScanSearch, QUOTE_BUILDER: FilePen,
  REPORT_FACTORY: Factory, FEASIBILITY_BUILDER: Landmark, SHIFT_PLANNER: CalendarRange, LIFE_BUDGET: Wallet, PROPERTY_SIMULATOR: Building2,
  BOOKING_AGENT: CalendarHeart, WEDDING_PLANNER: Gem, TRAVEL_PLANNER: MapPinned, FOLLOW_UP_MANAGER: BellRing, RECRUITMENT_ASSISTANT: UserCheck, CV_STUDIO: FileUser,
  EXAM_BUILDER: ListChecks, TEACHER_KIT: GraduationCap, VIEWER_3D: Box, DECK_BUILDER: Presentation,
  SUPPORT_AGENT: Headset, MEETING_TO_ACTION: NotebookPen, INTERVIEW_SIMULATOR: Mic, ENGLISH_COACH: Languages, SHOP_STOCK: Boxes, SMART_COMPARE: Scale,
};

export const hasGlyph = (id: string) => id in GLYPHS;

/** The offer's mark in its tile (decorative: the offer's name is next to it). size "lg" on the offer's page, "md" on its card. */
export function ProductGlyph({ id, size = "md" }: { id: string; size?: "md" | "lg" }) {
  const Icon = GLYPHS[id] ?? Sparkles;
  return <span className="ps-glyph" data-size={size} data-offer={id} aria-hidden="true"><Icon strokeWidth={1.8} /></span>;
}

