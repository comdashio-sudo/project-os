// A tool the store has closed to buyers' own files is not sold or delivered by any route (owner, 2026-12-23: «لا يوجد قبول لاي خطأ», no tool opens to
// buyers' files before the quality thread passes it). The list is the store's own: OWN_FILE_CLOSED / ownFileOpen in shared/storeCatalog.ts. An item is
// refused when any one of its tools is closed (a bundle with one closed tool is not sold either). A tool open to the buyer's own figures but held from sale
// (SALE_HELD, coordinator 2026-12-25) is refused the same way, by every route: checkout, the owner's recorded transfer, a test payment off staging.
// One exception, for the payment test alone: the Moyasar test copy (a Vercel Preview of the `staging` branch, off production, test keys only) may sell a
// closed tool when STORE_TEST_SELL_CLOSED_TOOLS=1 is set for that branch, because the test proves the payment, not the tool. It never applies in production,
// on any other branch, or to the owner's hand-recorded transfer.
import { ownFileOpen, saleOpen } from "@shared/storeCatalog";
import { testPaymentAllowed } from "./productTrials";

/** The refusal the buyer reads (shared/projectErrors.ts): the same line as the tool's page. */
export const OWN_FILE_CLOSED_SALE = "PROJECT_OS_OWN_FILE_CLOSED";
/** The refusal for a tool that is open to try but not on sale yet (SALE_HELD). */
export const SALE_HELD_SALE = "PROJECT_OS_SALE_HELD";

/** The tools of an item that the store does not sell now: closed to buyers' own data, or held from sale (`open` defaults to saleOpen). */
export const closedTools = (tools: readonly string[], open: (id: string) => boolean = saleOpen) => tools.filter(tool => !open(tool));

/** The staging-only exception: a Preview of `staging`, never production, with its own switch on. */
export const stagingSellsClosedTools = (env: NodeJS.ProcessEnv = process.env) =>
  env.VERCEL_ENV === "preview" && env.VERCEL_GIT_COMMIT_REF === "staging" && testPaymentAllowed(env) && env.STORE_TEST_SELL_CLOSED_TOOLS === "1";

/** True when this sale must be refused: one of its tools is closed and the staging exception does not apply (`manual` never takes it). */
export const saleBlocked = (tools: readonly string[], env: NodeJS.ProcessEnv = process.env, options: { manual?: boolean; open?: (id: string) => boolean } = {}) =>
  closedTools(tools, options.open).length > 0 && (options.manual === true || !stagingSellsClosedTools(env));

/** The refusal to send when the sale is blocked, or null: a closed tool reads the closed line, a tool only held from sale reads its own line. */
export const saleRefusal = (tools: readonly string[], env: NodeJS.ProcessEnv = process.env, options: { manual?: boolean; open?: (id: string) => boolean; fileOpen?: (id: string) => boolean } = {}) =>
  !saleBlocked(tools, env, options) ? null : tools.some(tool => !(options.fileOpen ?? ownFileOpen)(tool)) ? OWN_FILE_CLOSED_SALE : SALE_HELD_SALE;
