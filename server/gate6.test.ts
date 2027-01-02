import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// G-110 (Gate 6), the part a scan can prove for every record at once. For each server function a router calls:
//   - a mutation leaves an audit row;
//   - a function that takes a projectId proves the project belongs to the caller's tenant (a role scope of "company"
//     matches any project id, so the scope check alone does not keep one tenant out of another's project).
// The tenant, licence and permission checks are `entitlementGate.test.ts` (G-130). What a scan cannot prove — that the
// refusal really happens and the allowed path really works — stays in the live tests; docs/GATE6_RECORDS.md lists which.
const dir = __dirname;
const sources = Object.fromEntries(readdirSync(dir).filter(name => /\.ts$/.test(name) && !/\.(test|spec)\.ts$/.test(name)).map(name => [name, readFileSync(join(dir, name), "utf8")]));
const routers = sources["routers.ts"];

function bodyOf(name: string): string | null {
  for (const source of Object.values(sources)) {
    const match = new RegExp(`export (?:async )?function ${name}\\b`).exec(source);
    if (!match) continue;
    const rest = source.slice(match.index + match[0].length);
    const next = rest.search(/\nexport (?:async )?function /);
    return source.slice(match.index, match.index + match[0].length + (next === -1 ? rest.length : next));
  }
  return null;
}

// Mutation procedures and the function each one calls (directly, or inside withClientRequest).
const mutations = Array.from(routers.matchAll(/(\w+): protectedProcedure[\s\S]*?\.mutation\(\(\{[^\n]*?\}\) => (?:withClientRequest\([^\n]*?\(\) => )?(\w+)\(/g)).map(match => ({ procedure: match[1], fn: match[2] }));
const calledNames = new Set(Array.from(routers.matchAll(/\b([a-zA-Z]+)\(\{/g)).map(match => match[1]));

const NO_AUDIT_BY_DESIGN: Record<string, string> = {
  monitorForUser: "DASHIO Invest step 7: re-reads a study on the facts the person entered and returns it; nothing is written (the trial start is the shared product layer's own write)",
  saveStudyForUser: "DASHIO Invest step 7: a person's own kept study in a global per-person table (migration 0082), not a company's; audit_logs belongs to a company, so the row carries its own times and user_id, and it goes with the account",
  addStudyCheckForUser: "DASHIO Invest step 7: a person's own follow-up on their kept study (per-person table, migration 0082), not company data; no company audit trail applies",
  deleteStudyForUser: "DASHIO Invest step 7: a person deleting their own kept study and its follow-ups (per-person tables, migration 0082); no company audit trail applies",
  setWeeklySummaryForUser: "DASHIO Invest step 7: a person switching the weekly e-mail of their own kept study on or off (per-person table, migration 0083); no company audit trail applies",
  extractStudy: "DASHIO Invest step 6: reads an uploaded study in memory and returns proposed figures to the person who sent it; nothing is written (no row, no audit, no object) and no trial starts",
  previewZeroDataEntry: "D126-ZERO: a trial preview only — the file rides in the request and is read in memory; nothing is written (no report, no row, no audit, no object; server/zeroDataEntry.database.test.ts counts every table). Starting the trial is the shared product layer's own write",
  exportZeroDataEntry: "D126-ZERO: the same file read again and returned as Excel to the person who paid; nothing is written (server/zeroDataEntry.database.test.ts counts every table)",
  previewCollections: "D127-COLLECT: the Collections Agent's plan only — the sheet or documents ride in the request and are read in memory, the person's own events come back from their device; nothing is written (server/collectionsAgent.database.test.ts counts every table) and nothing is sent. Starting the trial is the shared product layer's own write",
  startCollections: "2026-12-25: the browser agent's week starts at the first confirmed sheet; the only write is the shared product layer's own trial row (as previewCollections), and the call carries a count of lines and nothing of the sheet",
  exportCollections: "D127-COLLECT: the same sources planned again and returned as Excel to the person who paid; nothing is written (server/collectionsAgent.database.test.ts counts every table)",
  setPmcUnitActivityStatus: "delegates to applyCellStatus (pmcService.ts), which writes the pmc.unit_activity_changed audit row in the same transaction",
  issueMaterialToCellForTenant: "delegates to createMaterialIssueForTenant, which writes the warehouse.material_issued_to_work audit row in the same transaction",
  previewNahedhWeightsReport: "owner's order 2026-12-21: a preview only — it reads the uploaded Nahedh file and the platform's report input and writes nothing (no row, no audit, no object; server/pmcNahedhWeights.database.test.ts counts them); its Excel (exportNahedhWeightsReport) and storing the month (confirmNahedhWeightsReport) are audited",
  analyzePmcImport: "analysis only: nothing is written until the approved file is confirmed, and confirmation is audited",
  previewImportRollback: "Q-81: a dry run — the undo runs in a transaction that is rolled back at its end, so nothing is written and no audit row is kept; the real undo (rollbackImport) is audited",
  exportPmcScreen: "a read-only export; PMC reads are not audited (listed as a gap in docs/GATE6_RECORDS.md)",
  storePmcWeightsReportMonth: "owner's order 2026-12-20: delegates to storeWeightsReportMonth (server/pmcWeightsReport.ts), shared with the month-end cron, which writes pmc.weights_report_stored in the same transaction as the stored row (a month already stored returns it and writes nothing)",
  exportPmcCatalog: "Q-49: a read-only export of the project's own catalogue (both names); PMC reads are not audited (the same gap as exportPmcScreen)",
  claimSupportTicket: "delegates to transitionSupportTicket, which writes the audit row",
  createImportUpload: "mints a signed upload URL and records nothing; the import is recorded by registerImportUpload, whose job writes data_import_uploaded (or data_import_failed)",
  saveScheduleActivityLinks: "writes through writeActivityLinks (server/scheduleActivityPlan.ts), shared with acceptScheduleActivitySuggestions, which writes pmc.schedule_activity_links_saved in the same transaction",
  requestImportConfirmation: "a small import is written by confirmAndImportData, which writes data_import_completed; a large one by runImportConfirmation, which calls the same function and writes data_import_failed when it cannot",
  requestImportReanalysis: "a small import is re-analysed by reanalyzeDataImport; a large one by runImportAnalysis, whose job writes data_import_uploaded (or data_import_failed)",
  requestImportCorrection: "the corrections are kept on the import and analysed by runImportAnalysis, whose job writes data_import_cells_corrected with every correction (row, column, the file's value, the new one) and data_import_uploaded in the verdict's transaction (or data_import_failed)",
  createSmartUpload: "mints a signed upload URL for the smart import box and records nothing; the import is recorded (and audited) by confirmSmartImport, which writes smart_import_confirmed and hands the rows to registerImportUpload",
  analyzeSmartUpload: "reads the uploaded original and answers what it understood; nothing is imported. The only record it can make is the AI-reading usage counter (smart_reading_usage), when the owner has turned the AI reading on",
  createDirectUpload: "mints a signed upload URL and records nothing; the attachment or site plan is recorded (and audited) by the document / site-plan procedure that takes the uploadKey",
  createCompanyLogoUpload: "mints a signed upload URL and records nothing; the logo is recorded (and audited) by tenant.updateProfile, which takes the uploadKey",
  previewProjectWorkbook: "Q-51: reads the uploaded workbook and returns what each sheet would do; it runs the sheets inside one transaction that is always rolled back, so nothing is kept (the save, applyProjectWorkbook, writes an audit row per sheet)",
  previewProjectBoq: "reads the uploaded file and returns the check report; writes nothing (the save, saveProjectBoq, is audited)",
  runDevPlanner: "a calculation: reads nothing of the company and stores nothing",
  exportDevPlanner: "a calculation turned into a workbook: stores nothing",
  previewAutopilotForUser: "D126: the in-product Autopilot preview runs the built Code.gs in memory on the person's own file and returns the rows it would write; it writes nothing to the database, storage or Google (the trial layer records the trial's start in its own audited write)",
  previewManpowerImportForTenant: "owner's order 2026-12-20: reads the uploaded manpower sheet and returns the matching and the cells that would change; writes nothing (the import, confirmManpowerImportForTenant, writes site_report.manpower_imported in its transaction)",
  previewDailyReportDocumentForTenant: "owner's order 2026-12-20: reads the uploaded daily report document (Word / PDF) and returns what each section would write; writes nothing (the import, confirmDailyReportDocumentForTenant, writes site_report.document_imported in its transaction)",
  previewProjectLabour: "reads the uploaded file and returns the check report; writes nothing (the save, saveProjectLabour, is audited)",
  previewProjectCashFlow: "reads the uploaded file and returns the check report; writes nothing (the save, saveProjectCashFlow, is audited)",
  exportProjectData: "a read-only export: it delegates to createDataExport or exportLedgerData, each of which writes the data_export_generated audit row",
  buildImportTemplateForUser: "returns a blank template generated from the importer's field table: no tenant or project data is read or written",
  beginEnrolment: "two-step verification belongs to a person, not a company: audit_logs requires a company and the platform owner has none (docs/STATE.md, work order 20, C); a failed code is logged by the server",
  confirmEnrolment: "as beginEnrolment: a person-level security step with no company to attach an audit row to",
  verifySecondStep: "as beginEnrolment: a person-level security step with no company to attach an audit row to",
  setOwnTwoStep: "D-81: a person switches his OWN second step on or off (proved by a current code): as beginEnrolment, person-level with no company to attach an audit row to",
  generateProjectAdvisoryForTenant: "records the advisor usage against the tenant's quota; the text is not stored as a record",
  setAccountLanguage: "a person's own interface-language preference (user_language_preferences, one row per signed-in person): not tenant data and not a protected business write, so no audit row (G-203)",
  changeProjectMemberRole: "checks that the assignment covers this project and gives the role its invitation scope, then calls changeTenantMembershipRole, which writes the audit row in the same transaction as the change",
  saveProfileDetails: "a person's own photo, signature, job title and phone (user_profile_details, one row per signed-in person): not tenant data and not a protected business write, so no audit row, as setAccountLanguage",
  registerTrialIdentity: "D126: ties the signed-in person's own account to the hash of their phone for the tools' trial (product_trial_accounts / product_trial_identities): person-level, no company to attach an audit row to, as setAccountLanguage",
  reviewTrialIdentity: "D126: a platform administrator's review of one trial identity; the row itself keeps who reviewed it and when (reviewed_by_user_id, reviewed_at), and there is no company to attach an audit row to",
  recordTestPurchase: "D126: a TEST-provider purchase of a tool, refused in production by testPaymentAllowed(); a per-person record with its provider reference, no company and no money",
  previewThroughTrial: "D126: starts a person's 30-minute tool trial (product_trials, fixed by a trigger): person-level, no company to attach an audit row to",
  recordBankTransfer: "D126 journey: the platform owner records a bank transfer he has seen arrive (D-37); per-person rows (product_tool_purchases) with the store's own price and VAT, provider manual and the transfer reference (unique), no company to attach an audit row to; the owner reads them back on /store-admin (storeCommerce.bankTransfers)",
  startMoyasarCheckout: "owner's P0 order 2026-12-22: freezes the server's quote on a per-person store_payment_intents row before Moyasar's form opens; nothing is charged or opened here, the verified webhook does that; no company to attach an audit row to",
  storeInvoicePdfForUser: "owner's P0 order 2026-12-22: draws the signed-in person's own tax invoice or credit note as a PDF (a mutation only so the file is not cached as a query); it reads, changes nothing, and another person's invoice is not found",
  cvNowFileForBuyer: "owner, 2026-12-31 (the instant designed CV): makes the signed-in buyer's own file from what they sent and hands it back; nothing of the CV is stored, and the purchase row keeps the first use (first_used_at)",
  cvNowMailToBuyer: "as cvNowFileForBuyer: the same files to the buyer's own account address and to no other; nothing is stored",
  testCheckout: "D126-STORE: a TEST-provider purchase, refused in production by testPaymentAllowed(); per-person rows (product_tool_purchases, store_offer_redemptions) with the server-computed amount and VAT, no company to attach an audit row to",
  setMarketingConsent: "D126-STORE: a person's own opt-in or withdrawal for store invitations; the row keeps when it was given and withdrawn (consented_at, withdrawn_at), and there is no company",
  setStorePrice: "D126-STORE: the platform owner's price change; recorded with who, when, before and after in store_admin_log, which a trigger keeps append-only (audit_logs needs a company and the platform has none)",
  createStoreOffer: "D126-STORE: as setStorePrice: every offer change is written to the append-only store_admin_log with before and after",
  updateStoreOffer: "D126-STORE: as setStorePrice: the change, including on and off, is written to the append-only store_admin_log with before and after",
  createServiceOrder: "owner, 2026-12-25 (services paid through Moyasar only): the store owner fixing one agreed order is written to the append-only store_admin_log with who and when, and the order row keeps its amounts, scope and date",
  cancelServiceOrder: "as createServiceOrder: stopping an unpaid order is written to store_admin_log, and the row keeps when (cancelled_at)",
  startServiceOrderCheckout: "as startMoyasarCheckout: freezes the order's own amount on a per-person store_payment_intents row; nothing is charged or opened here, the verified webhook does that",
  setTransferAccount: "owner, 2026-12-25 (services by transfer until Moyasar is live): saving the account is written to store_admin_log as «changed» only, never the number",
  recordServiceTransfer: "as createServiceOrder: the owner recording a transfer that arrived is written to store_admin_log, and the order row keeps its bank reference and when",
  createAccessCode: "2026-12-24: the store owner's free-access code; written with who and when to the append-only store_admin_log (audit_logs needs a company and the store has none), never the code itself",
  setAccessCodeActive: "2026-12-24: as createAccessCode: stopping or starting a code is written to store_admin_log with before and after",
  endFreeAccess: "2026-12-24: as createAccessCode: the owner ending one person's free access is written to store_admin_log, and the row keeps when (ended_early_at)",
  redeemAccessCode: "2026-12-24: a person uses a free-access code; the store_access_grants row is the record (who, which code, start and end, fixed by a trigger), no company and no money",
  startLink: "2027-01-02: a store customer opens the platform's own consent page for their own account; nothing is joined yet, no company and no money",
  finishLink: "2027-01-02: what the customer agreed to on that page; the store_publish_links row is the record (whose, which platform, since when), no company and no money",
  unlink: "2027-01-02: the customer takes their own account back; the store_publish_links row stays, marked unlinked with its time, no company and no money",
  preparePost: "2027-01-02: a post put in front of one customer, by them or by the store's owner; its row names who made it, and nothing is published by it",
  approvePost: "2027-01-02: the customer's approval of their own post; the post's row is the record (when, and the fingerprint of exactly what was approved, held by a CHECK), no company and no money",
  videoUpload: "2027-01-02: a place in our storage for one finished video, for the store's owner only; nothing is recorded until prepareVideo",
  prepareVideo: "2027-01-02: a video put in front of one customer by the store's owner; its row names who made it, and nothing is published by it",
  changePost: "2027-01-02: the customer changes or stops their own post; each version's lines in store_publish_targets stay as the record, no company and no money",
  revealAccessCode: "2026-12-24: shows the store owner a code he made; writes nothing",
  sendStoreCampaign: "D126-STORE: an invitation the platform owner sends; store_campaigns and one store_campaign_recipients row per address record it, and store_admin_log keeps who sent it, when and to how many",
};
const PROJECT_GUARD = /assertProjectWithinTenant|pmcGate\(|resolveScopedAccess|authorizeInventory|authorizeNewImport|assertImportAccess|authorizeUpload|importAccess|authorizeExternalImport|authorizeDirectUpload|assertDesignAccess|assertTenderAccess|assertAttendanceAccess|assertPerformance|assertWbsItemWithinProject|where\(and\(eq\(projects\.id, input\.projectId\), eq\(projects\.tenantId, input\.tenantId\)\)\)|getProjectControlsForTenant/;

describe("Gate 6, static part (G-110)", () => {
  it("finds the mutations it is meant to guard (the scan is not vacuous)", () => {
    expect(mutations.length).toBeGreaterThan(100);
    expect(mutations.map(m => m.fn)).toEqual(expect.arrayContaining(["createProgressEntry", "createTeamTimeEntriesForTenant", "allocateApprovedPayrollCostForTenant"]));
  });

  it("every mutation writes an audit row, or is listed with the reason it does not", () => {
    const missing = mutations.map(m => m.fn).filter(fn => { const body = bodyOf(fn); return body !== null && !/auditLogs|audit/i.test(body) && !(fn in NO_AUDIT_BY_DESIGN); });
    expect(Array.from(new Set(missing))).toEqual([]);
  });

  it("every function that takes a project proves the project belongs to the caller's tenant", () => {
    const unguarded: string[] = [];
    for (const name of calledNames) {
      const body = bodyOf(name); if (!body) continue;
      const firstLine = body.split("\n")[0];
      if (!(firstLine.includes("projectId") && firstLine.includes("tenantId"))) continue;
      if (!PROJECT_GUARD.test(body)) unguarded.push(name);
    }
    expect(unguarded).toEqual([]);
  });

  it("the PMC gate counted above proves the project itself: pmcGate calls assertProjectWithinTenant and the PMC feature check", () => {
    const shared = readFileSync(join(import.meta.dirname, "wo22Shared.ts"), "utf8");
    const start = shared.search(/export async function pmcGate\b/);
    expect(start).toBeGreaterThan(-1);
    const body = shared.slice(start, start + shared.slice(start).search(/\n}\n/) + 2);
    expect(body).toMatch(/assertProjectWithinTenant\(/);
    expect(body).toMatch(/assertTenantFeatureAccess\(/);
  });

  it("keeps the audit exemption list honest", () => {
    const names = new Set(mutations.map(m => m.fn));
    const stale = Object.keys(NO_AUDIT_BY_DESIGN).filter(fn => names.has(fn) && bodyOf(fn) !== null && /auditLogs/.test(bodyOf(fn)!));
    expect(stale).toEqual([]);
  });
});
