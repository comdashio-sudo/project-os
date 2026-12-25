// A tool the store has closed to buyers' own files is not sold or delivered by any route (owner, 2026-12-23: «لا يوجد قبول لاي خطأ», no tool opens to
// buyers' files before the quality thread passes it). The list is the store's own: OWN_FILE_CLOSED / ownFileOpen in shared/storeCatalog.ts. An item is
// refused when any one of its tools is closed (a bundle with one closed tool is not sold either).
// One exception, for the payment test alone: the Moyasar test copy (a Vercel Preview of the `staging` branch, off production, test keys only) may sell a
// closed tool when STORE_TEST_SELL_CLOSED_TOOLS=1 is set for that branch, because the test proves the payment, not the tool. It never applies in production,
// on any other branch, or to the owner's hand-recorded transfer.
import { ownFileOpen } from "@shared/storeCatalog";
import { saleOpen } from "@shared/storeTrialOnly";
import { testPaymentAllowed } from "./productTrials";

/** The refusal the buyer reads (shared/projectErrors.ts): the same line as the tool's page. */
export const OWN_FILE_CLOSED_SALE = "PROJECT_OS_OWN_FILE_CLOSED";

/** What a buyer reads when the tool is open to try and its subscriptions are not open yet (shared/storeTrialOnly.ts). */
export const SALE_NOT_OPEN = "PROJECT_OS_SALE_NOT_OPEN";
export const saleRefusal = (tools: readonly string[]) => (tools.every(ownFileOpen) ? SALE_NOT_OPEN : OWN_FILE_CLOSED_SALE);

/** The tools of an item that the store does not sell today: closed to the buyer's own file, or open for their trial week only. */
export const closedTools = (tools: readonly string[], open: (id: string) => boolean = saleOpen) => tools.filter(tool => !open(tool));

/** The staging-only exception: a Preview of `staging`, never production, with its own switch on. */
export const stagingSellsClosedTools = (env: NodeJS.ProcessEnv = process.env) =>
  env.VERCEL_ENV === "preview" && env.VERCEL_GIT_COMMIT_REF === "staging" && testPaymentAllowed(env) && env.STORE_TEST_SELL_CLOSED_TOOLS === "1";

/** True when this sale must be refused: one of its tools is closed and the staging exception does not apply (`manual` never takes it). */
export const saleBlocked = (tools: readonly string[], env: NodeJS.ProcessEnv = process.env, options: { manual?: boolean; open?: (id: string) => boolean } = {}) =>
  closedTools(tools, options.open).length > 0 && (options.manual === true || !stagingSellsClosedTools(env));
