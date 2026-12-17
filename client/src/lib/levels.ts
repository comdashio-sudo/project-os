// The four management levels (owner decision, work order 13, items 6–7). A person enters at the dashboard of the highest level they
// hold and goes one level down with one click. The data for each level is the server's own (`scopes.*`, scopeDashboards.ts; `levelReads.*`, levelReads.ts); this file
// only names the levels and builds their links. It holds no money, no permission and no entry rule of its own: the entry is `levelReads.entry` (server/levelReads.ts).

import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "../../../server/routers";

/** The contract the four screens read: the server's own answers for `scopes.*` (server/scopeDashboards.ts), typed through the router. */
export type ScopeLevels = inferRouterOutputs<AppRouter>["scopes"];
export type ProjectKpi = ScopeLevels["company"]["projects"][number];

export const LEVEL_IDS = ["company", "portfolio", "project", "warehouse"] as const;
export type LevelId = (typeof LEVEL_IDS)[number];

/** Arabic first; English is the second language of the same screen, chosen by the page's `isArabic`. */
export const LEVEL_NAMES: Record<LevelId, { ar: string; en: string; ur: string }> = {
  company: { ar: "الشركة ومجلس الإدارة", en: "Company and board", ur: "کمپنی اور بورڈ" },
  portfolio: { ar: "إدارة المشاريع (المحفظة)", en: "Projects management (portfolio)", ur: "پروجیکٹس کا انتظام (پورٹ فولیو)" },
  project: { ar: "المشروع", en: "Project", ur: "پروجیکٹ" },
  warehouse: { ar: "المستودع", en: "Warehouse", ur: "گودام" },
};

/** The level one step down; the warehouse is the lowest level and has none. */
export function levelBelow(level: LevelId): LevelId | null {
  const index = LEVEL_IDS.indexOf(level);
  return index >= 0 && index < LEVEL_IDS.length - 1 ? LEVEL_IDS[index + 1] : null;
}

export function levelHref(tenantId: string, level: LevelId, projectId?: string): string {
  switch (level) {
    case "company": return `/levels/${tenantId}/company`;
    case "portfolio": return `/levels/${tenantId}/portfolio`;
    case "project": return `/levels/${tenantId}/projects/${projectId ?? ""}`;
    case "warehouse": return `/levels/${tenantId}/projects/${projectId ?? ""}/warehouse`;
  }
}

/**
 * The figures of one project as the screens show them. An unavailable figure stays `null` (the server said why it cannot be computed);
 * it is never read as zero, so a project with no EVM is not mistaken for a project on budget.
 */
export function kpiValues(project: ProjectKpi) {
  // owner's order 16-12: an EV with no progress recorded on any WBS item is 0 by construction, not a measurement — CPI, VAC and the EV-based SPI are not shown;
  // the SPI then comes from the weights board (actual ÷ planned to date), the same figure as the PMO board, and `spiSource` says which one is shown
  const measured = "measured" in project.evm ? project.evm.measured : false;
  const unmeasured = "measured" in project.evm && !project.evm.measured;
  const scheduleSpi = unmeasured && "spi" in project.schedule ? project.schedule.spi : null;
  const evmSpi = "spi" in project.evm && measured ? project.evm.spi : null;
  return {
    profit: project.expectedProfit.value,
    cpi: "cpi" in project.evm && measured ? project.evm.cpi : null,
    spi: evmSpi ?? scheduleSpi,
    spiSource: evmSpi !== null ? ("evm" as const) : scheduleSpi !== null ? ("weights" as const) : null,
    vac: "vac" in project.evm && measured ? project.evm.vac : null,
    progress: "percent" in project.progress ? project.progress.percent : null,
  };
}

/**
 * Q-102: why each figure of `kpiValues` is null — never a bare «—». The EVM's own reason covers CPI, SPI and VAC when the whole EVM is
 * unavailable (no data, inconsistent inputs, money outside the caller's permission); with the EVM computed, CPI = EV ÷ AC is null only when
 * no actual cost is recorded and SPI = EV ÷ PV only when nothing is planned up to today (server/domain/evm.ts `ratio`). `null` = the value is there.
 */
export function kpiReasons(project: ProjectKpi): Record<"profit" | "cpi" | "spi" | "vac" | "progress", string | null> {
  const evmReason = "reason" in project.evm ? project.evm.reason : "measured" in project.evm && !project.evm.measured ? "NO_WBS_PROGRESS" : null;
  const values = kpiValues(project);
  const scheduleReason = "reason" in project.schedule ? project.schedule.reason : null;
  return {
    profit: "reason" in project.expectedProfit ? project.expectedProfit.reason : null,
    cpi: evmReason ?? ("cpi" in project.evm && project.evm.cpi === null ? "NO_ACTUAL_COST" : null),
    spi: values.spi !== null ? null : evmReason === "NO_WBS_PROGRESS" ? scheduleReason ?? "NO_PLANNED_VALUE" : evmReason ?? ("spi" in project.evm && project.evm.spi === null ? "NO_PLANNED_VALUE" : null),
    vac: evmReason,
    progress: "reason" in project.progress ? project.progress.reason : null,
  };
}
