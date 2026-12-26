// D126-STORE: connects each DASHIO tool's own screen to the one trial and purchase layer (server/productTrials.ts), so no tool keeps a timer of its own.
// Zero Data Entry (server/zeroDataEntry.ts, #859) asks a ProductAccessProvider; this file answers it from productTrials.
//   · a person without an approved identity, or whose identity already used this tool's trial on another account, is refused with productTrials' own
//     code (PROJECT_OS_TRIAL_IDENTITY_REQUIRED / _PENDING / _REJECTED / PROJECT_OS_TRIAL_ALREADY_USED), never shown a preview;
//   · startTrial writes the trial at the server's clock on the first call; while it runs, each later call counts one more successful result toward
//     TRIAL_RESULT_LIMIT (refused past it) and returns the same window (30 minutes, or a week for Zero Data Entry).
import { useCollectionsAccessProvider } from "./collectionsAgent";
import { useInvestAccessProvider } from "./investSimulatorService";
import { assertToolOperation, getToolAccess, previewThroughTrial, recordFirstPaidUse, type ToolAccess, type ToolCode } from "./productTrials";
import { useProductAccessProvider, type ProductAccess, type ProductAccessProvider } from "./zeroDataEntry";

export function toProductAccess(access: ToolAccess): ProductAccess {
  const trialEndsAt = access.trialEndsAt ? new Date(access.trialEndsAt) : null;
  switch (access.state) {
    case "paid": return { state: "paid", trialEndsAt };
    case "trial_active": return { state: "trial_running", trialEndsAt, resultsLeft: access.resultsLeft };
    case "trial_expired": return { state: "trial_ended", trialEndsAt };
    case "trial_available": return { state: "none", trialEndsAt: null };
    default: return { state: "trial_ended", trialEndsAt };
  }
}

/** One tool's provider: the same seam for every DASHIO tool, answered by the one trial and purchase layer. */
function toolAccessProvider(product: ToolCode): ProductAccessProvider {
  return {
    async get({ userId, now }) {
      const access = await getToolAccess(userId, product, () => now);
      // identity missing, pending or rejected, or the trial taken by another account: refuse with the shared layer's own reason
      if (access.state !== "paid" && access.state !== "trial_active" && access.state !== "trial_expired" && access.state !== "trial_available") await assertToolOperation(userId, product, "preview", () => now);
      return toProductAccess(access);
    },
    async startTrial({ userId, now }) {
      const { access } = await previewThroughTrial(userId, product, async () => ({ success: true, preview: null }), () => now);
      return toProductAccess(access);
    },
    // the first use of a paid tool, once (productTrials.recordFirstPaidUse never throws, so the buyer's work never waits on it failing)
    async recordUse({ userId, now }) { await recordFirstPaidUse(userId, product, () => now); },
  };
}

export const zeroDataEntryAccessProvider = toolAccessProvider("ZERO_DATA_ENTRY");
// D126-INVEST: Dashio Invest (server/investSimulatorService.ts) asks the same seam. Its export is opened by get().state === "paid", which is exactly
// when assertToolOperation(userId, "INVEST", "export") stops throwing (a recorded purchase).
export const investAccessProvider = toolAccessProvider("INVEST");

// D127-COLLECT: the Collections Agent (server/collectionsAgent.ts) asks its own seam, so its trial is never confused with another tool's (drizzle/0084).
export const collectionsAccessProvider = toolAccessProvider("COLLECTIONS");

/** Called once when the server's routes are built. */
export function registerProductAccessProviders() {
  useProductAccessProvider(zeroDataEntryAccessProvider); useInvestAccessProvider(investAccessProvider); useCollectionsAccessProvider(collectionsAccessProvider);
}
