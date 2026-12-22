// D126-STORE: connects each DASHIO tool's own screen to the one trial and purchase layer (server/productTrials.ts), so no tool keeps a timer of its own.
// Zero Data Entry (server/zeroDataEntry.ts, #859) asks a ProductAccessProvider; this file answers it from productTrials.
//   · a person without an approved identity, or whose identity already used this tool's trial on another account, is refused with productTrials' own
//     code (PROJECT_OS_TRIAL_IDENTITY_REQUIRED / _PENDING / _REJECTED / PROJECT_OS_TRIAL_ALREADY_USED), never shown a preview;
//   · startTrial is idempotent: the first call writes the trial at the server's clock, later calls return the same 30-minute window.
import { assertToolOperation, getToolAccess, previewThroughTrial, type ToolAccess } from "./productTrials";
import { useProductAccessProvider, type ProductAccess, type ProductAccessProvider } from "./zeroDataEntry";

function toProductAccess(access: ToolAccess): ProductAccess {
  const trialEndsAt = access.trialEndsAt ? new Date(access.trialEndsAt) : null;
  switch (access.state) {
    case "paid": return { state: "paid", trialEndsAt };
    case "trial_active": return { state: "trial_running", trialEndsAt };
    case "trial_expired": return { state: "trial_ended", trialEndsAt };
    case "trial_available": return { state: "none", trialEndsAt: null };
    default: return { state: "trial_ended", trialEndsAt };
  }
}

export const zeroDataEntryAccessProvider: ProductAccessProvider = {
  async get({ userId, now }) {
    const access = await getToolAccess(userId, "ZERO_DATA_ENTRY", () => now);
    // identity missing, pending or rejected, or the trial taken by another account: refuse with the shared layer's own reason
    if (access.state !== "paid" && access.state !== "trial_active" && access.state !== "trial_expired" && access.state !== "trial_available") await assertToolOperation(userId, "ZERO_DATA_ENTRY", "preview", () => now);
    return toProductAccess(access);
  },
  async startTrial({ userId, now }) {
    const { access } = await previewThroughTrial(userId, "ZERO_DATA_ENTRY", async () => ({ success: true, preview: null }), () => now);
    return toProductAccess(access);
  },
};

/** Called once when the server's routes are built. */
export function registerProductAccessProviders() { useProductAccessProvider(zeroDataEntryAccessProvider); }
