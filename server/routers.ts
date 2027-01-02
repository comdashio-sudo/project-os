import { exportZeroDataEntry, previewZeroDataEntry, zeroDataEntryAccess } from "./zeroDataEntry";
import { collectionsAccess, exportCollections, previewCollections, startCollections } from "./collectionsAgent";
import { registerProductAccessProviders } from "./productAccessProviders";
// D126-STORE: Zero Data Entry reads its trial and purchase state from the shared layer (server/productTrials.ts)
registerProductAccessProviders();
import { getMemberProjectPermissions, resetMemberProjectPermissions, saveMemberProjectPermissions } from "./memberPermissionOverrides";
import { previewAutopilotForUser } from "./autopilotPreview";
import { P6_GRID_SORT_KEYS } from "./domain/smartImport/p6GridSort";
import { listRemovedProjects, previewProjectRemoval, removeProject, restoreProject } from "./projectRemoval";
import { isCalendarDay } from "../shared/siteReportRange";
import { exportFilledProjectWorkbook } from "./projectWorkbookExport";
import { applyProjectWorkbook, previewProjectWorkbook } from "./projectWorkbookImport";
import { buildProjectWorkbook } from "./domain/projectWorkbook";
import { createPmcUnits, exportPmcCatalog, getPmcStatusGrid, getPmcStructure, savePmcActivityEnglishName, savePmcActivityWeights } from "./pmcEditorService";
import { createWorkConfirmation, listWorkConfirmations, transitionWorkConfirmation, workConfirmationOptions , listActivityBoqLinks, setActivityBoqLinks, billingEligibility} from "./workConfirmations";
import { addProjectMeetingAction, addProjectMeetingItem, createProjectMeeting, exportProjectMeeting, getProjectMeeting, issueProjectMeeting, listProjectMeetings, MEETING_TYPES, MINUTES_EXPORT_FORMATS } from "./meetings";
import { adoptScheduleBaseline, compareScheduleSnapshots, getLiveSchedule } from "./scheduleSnapshots";
import { getScheduleVillaLinks } from "./scheduleVillaLinks";
import { getScheduleStageMapping, saveScheduleStageMapping } from "./scheduleStageMapping";
import { getActivityComputedProgress } from "./activityComputedService";
import { applyScheduleWorksUpdate, listScheduleWorksUpdates, previewScheduleWorksRevert, previewScheduleWorksUpdate, revertScheduleWorksUpdate } from "./scheduleFromWorks";
import { getScheduleActivityPlan, saveScheduleActivityLinks, acceptScheduleActivitySuggestions } from "./scheduleActivityPlan";
import { getPlannedCurve } from "./plannedCurveService";
import { getOperationsOverview } from "./operationsOverview";
import { completeMyActionForTenant, getMyWorkForTenant } from "./myWork";
import { getMyDeadlinesForTenant } from "./deadlineAlerts";
import { approveStocktake, getStocktake, listStocktakes, openStocktake, recordStocktakeCounts } from "./stocktakes";
import { createStrategyGoal, createStrategyInitiative, decideStrategyVariance, listStrategyGoals, listStrategyInitiatives, listStrategyVariances, recordStrategyVariance, updateStrategyGoal, updateStrategyInitiative } from "./strategyGoals";
import { createStrategyOpportunity, decideStrategyOpportunity, getStrategyPipelineSummary, listStrategyOpportunities, updateStrategyOpportunity } from "./strategyOpportunities";
import { createStrategyCompetitor, createStrategySwot, listStrategyCompetitors, listStrategySwot, updateStrategyCompetitor, updateStrategySwot } from "./strategyCompetitors";
import { createStrategyAssumption, getStrategyAssumptionRisks, getStrategyForecast, decideStrategyAssumption, decideStrategyAssumptionChange, getStrategyAssumptionChanges, listStrategyAssumptions, requestStrategyAssumptionChange, retireStrategyAssumption, submitStrategyAssumption, updateStrategyAssumptionDraft } from "./strategyAssumptions";
import { getReportPeriod } from "./reportPeriods";
import { getWeeklyReport, MAX_WEEKLY_PHOTOS, saveWeeklyReport, WEEKLY_TEXTS } from "./weeklyReports";
import { getMonthlyReport } from "./monthlyReport";
import { saveProjectMonthlyPlan } from "./projectMonthlyPlan";
import { pmcDeliveryComparison, actOnDifferences, canSeeFinancials, confirmSiteActivityLinks, listCatalogActivities, listSiteActivities, pmcComparison, pmcEarnedValue, pmcSiteCurve, pmcSourcePercentages, pmcSourcePercentagesByProject, savePmcCellNote, siteCellHistory, updateSiteStatus } from "./pmcSiteService";
import { linkConsultantColumns, listConsultantColumns } from "./consultantImport";
import { exportComparisonWorkbook, exportDeliveryWorkbook, exportMonthlyReportWorkbook } from "./wo22Exports";
import { discardImportAttempt, previewImportRollback, rollbackImport } from "./importAttempts";
import { TRPCError } from "@trpc/server";
import { ownFileOpen } from "../shared/storeCatalog";
import { isSampleInvestInput } from "../shared/investFeasibility";
import { SLUG_MAX_LENGTH, SLUG_MIN_LENGTH, SLUG_RULE } from "@shared/slug";
import { API_SCOPES, createApiKeyForManager, listApiKeysForManager, revokeApiKeyForManager } from "./integrations/apiKeys";
import { EXPORT_ENTITIES } from "./integrations/erpOutbound";
import { createConnectionForManager, listConnectionsForManager, runConnectionForManager, setConnectionActiveForManager, testConnectionForManager } from "./integrations/connections";
import { listMappingsForManager, listSyncItemsForManager, listSyncRunsForManager, saveMappingsForManager } from "./integrations/manage";
import { MAPPING_TYPES } from "./integrations/mappings";
import { createWebhookEndpointForManager, listWebhookDeliveriesForManager, listWebhookEndpointsForManager, sendTestWebhookForManager, setWebhookEndpointActiveForManager, WEBHOOK_EVENTS } from "./integrations/webhooks";
import { integrationSystems } from "../drizzle/schema";
import { getCellCardForTenant } from "./cellCard";
import { boqTemplate, cashFlowTemplate, getBaselineStatus, labourTemplate, previewProjectLabour, saveProjectLabour, previewProjectBoq, previewProjectCashFlow, saveProjectBoq, saveProjectCashFlow, saveProjectContract } from "./projectBaseline";
import { deactivateProjectCompany, getProjectProfile, listProjectCompanies, saveProjectCompany, saveProjectProfile } from "./projectProfile";
import { applyPlannerToProject, exportDevPlanner, listPlannerProjects, plannerInputSchema, runDevPlanner } from "./devPlannerService";
import { extractStudy } from "./investExtract";
import { actualsSchema, addStudyCheckForUser, deleteStudyForUser, getStudyForUser, listStudiesForUser, monitorForUser, saveStudyForUser, setWeeklySummaryForUser } from "./investStudies";
import { cashflowOptionsSchema, compareForUser as compareInvestmentOptions, exportForUser as exportInvestment, investInputSchema, investOptionsSchema, simulateForUser as simulateInvestmentForUser } from "./investSimulatorService";
import { APPROVAL_STEPS, getReportApprovers, changeProjectMemberRole, listInvitableProjectRoles, listProjectInvitations, listProjectTeam, setReportApprover } from "./projectApprovers";
import { getSiteWeather, setSiteLocation } from "./siteWeather";
import { EQUIPMENT_CATEGORIES, MEASURE_UNITS, listEquipment, listLabourRoles, listSiteActivityMeasures, saveEquipment, saveLabourRole, seedDefaultLabourRoles, setEquipmentActive, setLabourRoleActive, setSiteActivityMeasure } from "./projectReferenceLists";
import { closeConsultantSubmittalForTenant, createConsultantSubmittalForTenant, listConsultantSubmittalsForTenant, listSubmittalReplyCodesForTenant, replyConsultantSubmittalForTenant, saveSubmittalReplyCodesForManager, sendConsultantSubmittalForTenant, SUBMITTAL_TYPES } from "./consultantSubmittals";
import { getEffectivePolicyForProject, getTenantPolicyForManager, setTenantPolicyForManager } from "./qualityGate";
import { confirmManpowerImportForTenant, previewManpowerImportForTenant } from "./manpowerImport";
import { confirmDailyReportDocumentForTenant, previewDailyReportDocumentForTenant } from "./dailyReportDocumentImport";
import { addSiteDailyReportCorrectionForTenant, CORRECTION_SECTIONS, attachSiteReportPhotoForTenant, getSiteDailyReportForTenant, listFieldOptionsForTenant, listSiteDailyReportsForTenant, reviewSiteDailyReportForTenant, listSiteReportApproversForTenant, checkSiteDailyReportForTenant, copySiteDailyReportFromYesterday, HSE_KINDS, saveSiteDailyReportForTenant, saveSiteDailyReportSectionForTenant, submitSiteDailyReportForTenant } from "./siteReports";
import { approveCostRevenueLines, getCostRevenueSummary, previewCostRevenue, saveCostRevenue, undoCostRevenue } from "./costRevenue";
import { getMaterialReservationBoard, getMaterialReservationOptions, releaseMaterialReservation, reserveMaterialForUnit, saveMaterialBoqLink } from "./materialReservations";
import { findMaterialForTenant, getIssueCellOptionsForTenant, issueMaterialToCellForTenant, listReturnableIssuesForTenant, listTransferTargetsForTenant, recordStocktakeForTenant, returnMaterialToWarehouseForTenant, transferBetweenProjectsForTenant } from "./warehouseOps";
import { getPortfolioDelay } from "./portfolioDelay";
import { getPmoSchedule } from "./pmoSchedule";
import { getExecutiveExceptions } from "./executiveExceptions";
import { getExecutiveProductivity, getPmoProductivity } from "./pmoProductivity";
import { askProductAgent } from "./productAgent";
import { getCompanyLevel, getPortfolioLevel, getProjectLevel, getWarehouseLevel } from "./scopeDashboards";
import { levelReadsRouter } from "./levelReads";
import { z } from "zod";
import { INTERFACE_LANGUAGES } from "@shared/interfaceLanguages";
import { EXPORT_LOCALES } from "@shared/exportLocale";
import { EXPORT_FORMATS, exportSiteDailyReport } from "./dailyReportExport";
import { getProfileDetails, saveProfileDetails } from "./userProfile";
import { READY_SOLUTION_CODES, TOOL_CODES, getToolAccess, recordFirstPaidUse, listPendingTrialIdentities, listRecentTrials, recordTestPurchase, registerTrialIdentity, reviewTrialIdentity } from "./productTrials";
import { storeBaseUrl } from "./storeMoyasar";
import { listMyStoreInvoices, storeInvoicePdfForUser } from "./storeInvoices";
import { TRANSFER_REF, createStoreOffer, moyasarIntentForUser, startMoyasarCheckout, listBankTransfers, myMarketingConsent, previewStoreCampaign, quoteStoreItem, recordBankTransfer, sendStoreCampaign, setMarketingConsent, setStorePrice, storeAdminOverview, storePaymentMode, storeSellerDetails, storefront, testCheckout, unsubscribeByToken, updateStoreOffer } from "./storeCommerce";
import { PICTURE_APPS, PUBLISH_APPS } from "@shared/publishApps";
import { cancelServiceOrder, createServiceOrder, listServiceOrders, recordServiceTransfer, serviceOrderForUser, setTransferAccount, startServiceOrderCheckout, transferAccountForAdmin } from "./storeServiceOrders";
import { markExperimentalResult } from "./experimentalExport";
import { approvePost, catchUp, changePost, finishLink, myPicture, myPublishing, preparePost, prepareVideo, publishingWorld, videoUpload, startLink, unlink } from "./storePublishing";
import { ACCESS_LENGTH_UNITS, ACCESS_PEOPLE_MAX, accessCodesOverview, createAccessCode, endFreeAccess, ownerPreviewOpen, redeemAccessCode, revealAccessCode, setAccessCodeActive } from "./storeAccessCodes";
import { mailerFromEnv } from "./emailNotifications";
import { cvNowFileForBuyer, cvNowInput, cvNowMailToBuyer, cvNowOnSale, cvNowSheet } from "./cvNow";
import { getAccountLanguage, setAccountLanguage } from "./userLanguage";
import { EXTERNAL_MODULES } from "./externalImports";
import { LEDGER_MODULES } from "@shared/ledgerImportColumns";
import { exportProjectData } from "./ledgerImports";
import { createDirectUpload, DIRECT_UPLOAD_PURPOSES } from "./directUpload";
import { riyalCurrency } from "./domain/currency";
import { productCodes } from "../drizzle/schema";
import { decideRoleTemplateRemovals, getRoleTemplateRemovals, getOwnerOptionsForTenant, acceptMembershipInvitation, resendMembershipInvitation, revokeMembershipInvitation, acknowledgeInternalNotification, getEndOfServiceLiabilityForTenant, addProjectDocumentVersion, assignTenantMember, assignTenantMembershipRole, captureOperationalEvmSnapshot, captureProjectHealthSnapshot, confirmAndImportData, createAction, createActivity, createAndAnalyzeDataImport, createBoqItemForTenant, createBudgetLine, createChangeRequestForTenant, createClaimForTenant, createCommitmentForTenant, createContractForTenant, createControlRecordLinkForTenant, createCostEntry, createDataExport, buildImportTemplateForUser, createDecision, transitionDecision, createFieldReportForTenant, createHseObservationForTenant, createIssue, createMaterialMasterForTenant, createMasterPlanForTenant, createMasterPlanSpatialEntityForTenant, createMasterPlanVersionForTenant, createMembershipInvitation, createNcrForTenant, createPortfolioForTenant, createProgramForTenant, createProgressEntry, createProjectCommercialInvoiceForTenant, createProjectDocumentWithVersion, createProjectForTenant, createProjectResourceForTenant, createPurchaseOrderForTenant, createQualityInspectionForTenant, createRfiForTenant, createRisk, createSubcontractCertificateForTenant, createSubcontractContractForTenant, createTenantForUser, createTenantRole, createWbsItem, findAssignableTenantUser, generateProjectAdvisoryForTenant, getBoqItemsForTenant, getChangeRequestsForTenant, getClaimsForTenant, getCommercialCatalogForAdministrator, getContractsCommitmentsForTenant, getControlRecordLinksForTenant, getDataImportDetailForTenant, getDataImportsForTenant, getExecutiveDashboard, getFieldEntryContextForTenant, getFieldReportsForTenant, getHseObservationsForTenant, getInternalNotificationsForTenant, getMaterialCatalogForTenant, getMasterPlansForTenant, getNcrsForTenant, getPmoDashboard, getPortfolioProfitabilityForTenant, getProfitabilityCostBreakdownForTenant, getProfitabilityHistoryForTenant, getProjectCommercialInvoicesForTenant, getProjectProfitabilityForTenant, getProjectControlsForTenant, getProjectDocumentsForTenant, getProjectResourcesForTenant, getPurchaseOrdersForTenant, getQualityInspectionsForTenant, getRfisForTenant, getSubcontractCertificatesForTenant, getSubcontractContractsForTenant, getTenantAccessSnapshot, getTenantAdministration, getTenantLicenseForManager, getTenantNavigationForUser, linkProjectToProgramForTenant, listProjectsForTenant, listTenantsForUser, provisionTenantLicense, revokeTenantMembershipRole, saveEvmSnapshot, saveProjectMaterialOverrideForTenant, setTenantLicenseFeatureOverride, transitionActionEscalation, transitionChangeRequestStatus, transitionClaimStatus, transitionFieldReportStatus, transitionHseObservationStatus, transitionIssueEscalation, transitionNcrStatus, transitionProjectDocumentStatus, transitionProjectLifecycle, transitionPurchaseOrderStatus, transitionQualityInspectionStatus, transitionRfiStatus, transitionTenantLicenseStatus, transitionTenantMembershipStatus, updateProjectResourceAllocationForTenant, updateTenantRole, getProjectLabourCostForTenant, getTenantLabourSettings, saveTenantLabourSettings, getProjectCashFlowForTenant, transitionProjectCommercialInvoiceStatus, createTeamTimeEntriesForTenant, getTeamHoursSheetForTenant, transitionSubcontractCertificateForTenant } from "./db";
import { confirmTenantDeletion, previewTenantData, requestTenantDeletion } from "./tenantDataService";
import { PMC_IMPORT_KINDS } from "./domain/pmcImport";
import { withClientRequest } from "./clientRequests";
import { exportPmcScreen, getPmcScreen, listRecentProgressSaves } from "./pmcScreensService";
import { getPmcProgressBoard, getPmcSiteMap, getPmcUnitCard, savePmcUnitGeometries, uploadPmcSitePlan } from "./pmcPlanService";
import { getPmcProgramme } from "./pmcProgrammeService";
import { PMC_SCREEN_NAMES, type PmcScreenName } from "./domain/pmcScreenExport";
import { analyzePmcImport, confirmPmcImport, deletePmcColumnProfile, listPmcColumnProfiles } from "./pmcImportService";
import { PMC_INSPECTION_STEPS, PMC_STATUSES, advancePmcInspectionStep, createPmcInspectionRequest, getPmcProgress, getPmcStatusFactors, listPmcInspectionRequests, listPmcVerificationStatuses, respondPmcInspection, savePmcVerificationStatuses, setPmcStatusFactors, setPmcUnitActivityStatus } from "./pmcService";
import { applyMasterPlanMappingFile, importMasterPlanSpatialEntitiesFromFile } from "./db";
import { createMasterPlanSnapshotForTenant, getMasterPlanSnapshotsForTenant, getMasterPlanVisualizationRulesForTenant, saveMasterPlanVisualizationRuleForTenant } from "./db";
import { getPmcProjectSummaryForTenant } from "./db";
import { createMemberWithPassword, resetMemberTemporaryPassword } from "./db";
import { adminUserProvider } from "./_core/auth/supabaseAdmin";
import { getPmcImportStatus } from "./pmcImportStatus";
import { analyzeSmartUpload, confirmSmartImport, createSmartUpload, getImportSourceLink, listImportProfiles, p6ImportGrid } from "./smartImport";
import { closeWorkPermit, getSafetyRegister, issueWorkPermit, recordSafetyIncident, updateSafetyIncident } from "./safety";
import { closeProjectRisk, convertRiskToIssue, listProjectRisks, projectRiskHistory, updateProjectRisk } from "./projectRisks";
// Q-27 (P-115): what a risk update may change. Text fields take null to clear; scores are 1–5; the review date is a calendar day; "closed" goes through closeRisk.
const riskText = (max: number) => z.string().trim().max(max).transform(value => value || null).nullable();
const riskScale = z.number().int().min(1).max(5);
const riskPatchSchema = z.object({
  title: z.string().trim().min(2).max(255), cause: riskText(4000), impact: riskText(4000), probability: riskScale, severity: riskScale,
  residualProbability: riskScale.nullable(), residualSeverity: riskScale.nullable(), response: riskText(4000), mitigation: riskText(4000), trigger: riskText(2000),
  ownerMembershipId: z.string().uuid().nullable(), nextReviewAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(), status: z.enum(["open", "mitigating", "accepted"]),
}).partial().strict();
import { createImportUpload, createImportVersion, deleteImportTemplate, downloadCleanedImport, getImportGrid, getImportProgress, listImportTemplates, previewImportDiff, registerImportUpload, requestImportConfirmation, requestImportCorrection, requestImportReanalysis, saveImportTemplate, MAX_VERSION_EDITS } from "./importJobs";
import { createMaterialIssueForTenant, createProjectWarehouseForTenant, getProjectWarehousesForTenant, recordWarehouseInventoryTransactionForTenant, transferWarehouseInventoryForTenant } from "./db";
import { createProcurementRequisitionForTenant, createSupplierForTenant, getProcurementRegisterForTenant, linkProcurementRequisitionPurchaseOrderForTenant, transitionProcurementRequisitionForTenant } from "./db";
import { createGoodsReceiptNoteForTenant, getGoodsReceiptNotesForTenant } from "./db";
import { confirmManualTenantPayment, createSelfServiceTenant, createTenantPayment, assertMayCreateCompany, getPlatformOverview, getPublicCommercialPlans, getTenantBillingForManager, issueTenantInvoice } from "./db";
import { claimSupportTicket, createKnowledgeArticleForTenant, createSupportTicketForTenant, getSupportTicketForTenant, listApprovedSupportSourceDocuments, listKnowledgeArticlesForTenant, listSupportTicketsForTenant, replyToSupportTicket, transitionSupportTicket } from "./db";
import { reportDashboardSectionIssueForTenant } from "./db";
import { getEmailNotificationPreferences, setEmailNotificationPreference, adjustPayrollAllocationForTenant, allocatePayrollEntryByHoursForTenant, allocateApprovedPayrollCostForTenant, archiveEmployeeForTenant, createEmployeeAttendanceForTenant, createEmployeeForTenant, createEmployeeTimeEntryForTenant, createEmploymentContractForTenant, createPayrollRunForTenant, getEmployeeAttendanceForTenant, getEmployeeIdentityForTenant, getEmployeeTimeEntriesForTenant, getEmployeesForTenant, getEmploymentContractsForTenant, getPayrollAllocationOptionsForTenant, getPayrollAllocationProjectsForTenant, getPayrollCapabilitiesForTenant, getPayrollRunDetailsForTenant, getPayrollRunsForTenant, getSalaryStructureForTenant, getSalaryStructureEmployeesForTenant, saveSalaryStructureForTenant, transitionEmployeeAttendanceForTenant, transitionEmployeeTimeEntryForTenant, transitionPayrollRunForTenant } from "./db";
import { createEmployeeAssignmentForTenant, getEmployeeAssignmentOptionsForTenant, getEmployeeAssignmentsForTenant } from "./db";
import { createEmployeePerformanceExclusionForTenant, createEmployeePerformanceObjectionForTenant, getEmployeePerformanceForTenant, getOwnPerformanceAvailabilityForTenant, listDirectReportsForTenant, setEmployeeManagerForTenant, transitionEmployeePerformanceObjectionForTenant } from "./db";
import { assertTenantAccess } from "./domain/authorization";
import { calculateEvm } from "./domain/evm";
import { addDesignRevision, approveDesignDrawing, cancelDesignDrawing, createDesignSubmittal, createDesignTransmittal, getDesignDashboard, listDesignComments, listDesignDrawings, listDesignRevisions, listDesignSubmittals, listDesignTransmittals, raiseDesignComment, registerDesignDrawing, transitionDesignComment, transitionDesignSubmittal, transitionDesignTransmittal } from "./designService";
import { COMMENT_SEVERITIES, COMMENT_STATUSES, DESIGN_DISCIPLINES, SUBMITTAL_REPLY_CODES, TRANSMITTAL_DIRECTIONS } from "./domain/designCoordination";
import { addTenderBidAdjustment, awardTender, createTenderPackage, disqualifyTenderBid, enterTenderBid, getTenderComparison, inviteTenderSupplier, listTenderInvitees, listTenderPackages, listTenderSuppliers, removeTenderBidAdjustment, reviseTenderBid, transitionTenderPackage, withdrawTenderBid } from "./tenderService";
import { ADJUSTMENT_KINDS } from "./domain/tenders";
import { setMasterPlanSnapshotSharing, setMasterPlanVersionGeometry, updateMasterPlanEntityLayout } from "./masterPlanTools";
import { getBoqVillaRollup } from "./boqVillaRollup";
import { getSiteMessageContext } from "./siteMessageContext";
import { getMasterPlanDrawingLayout, getSiteMapDrawing, linkMasterPlanDrawingUnit, listMasterPlanDrawingUnits, listMasterPlanDrawingVersions, saveMasterPlanDrawingCalibration, saveMasterPlanDrawing, saveMasterPlanDrawingLayout, unlinkMasterPlanDrawingUnit, uploadMasterPlanDrawingVersion } from "./masterPlanDrawing";

import { masterPlanVisionRouter } from "./masterPlanVision";
import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { sdk } from "./_core/sdk";
import { sessionStore } from "./_core/sessionStore";
import { systemRouter } from "./_core/systemRouter";
import { mfaProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { POST_CODE_HEADER } from "../shared/postCode";
import { companyIntentInput, companyQuoteInput, noteCompanyIntent, cvRatingInput, ratingInput, storeLeadInput, submitCompanyQuote, submitCvRating, submitRating, submitStoreLead } from "./storeLeads";
import { logInfo, logWarn, safePath } from "./_core/logger";
import { createCompanyLogoUpload, getCompanyProfile, updateCompanyProfile } from "./companyProfile";
import { listPmcQcHistory, pmcQcCounters, pmcVillaStates, updatePmcQcReceipts, pmcQcMap } from "./pmcQcReceipts";
import { getStalledUnits, setStallThreshold } from "./stalledUnits";
import { getPmcProgressLog } from "./pmcProgressLog";
import { LOG_SOURCES } from "./domain/progressLog";
import { COMPLETION_STATUSES, getPmcCompletionReport } from "./pmcCompletionReport";
import { listScopeEngineerCandidates, setPmcScopeEngineer } from "./pmcScopeEngineers";
import { createCustomField, deleteCustomField, listCustomFields } from "./customFields";
import { exportPmcUnits } from "./pmcUnitsExport";
import { downloadPmcWeightsReport, exportPmcWeightsReport, listPmcWeightsReports, storePmcWeightsReportMonth } from "./pmcWeightsReport";
import { confirmNahedhWeightsReport, exportNahedhBilling, exportNahedhWeightsReport, nahedhBilling, nahedhWeightsTable, previewNahedhWeightsReport, saveNahedhWeightsTable } from "./pmcNahedhWeights";
import { CUSTOM_FIELD_TYPES } from "@shared/customFields";
import { getPmcActivitySummary } from "./pmcActivitySummary";
import { getActivityProductivityReport, saveActivityProductivitySetting } from "./activityProductivity";
import { quickSearch } from "./quickSearch";
import { listPmcProgressHistory, listProgressActivities, listProgressMapShapes, listProgressPicker, PROGRESS_STATUSES, updatePmcProgress } from "./pmcProgressUpdate";
import { undoPmcProgressBatch, undoPmcProgressRow, undoPmcQcReceiptBatch } from "./pmcUndo";
import { editPmcEntry, listPmcEntries, reversePmcEntries } from "./pmcEntries";
import { correctDailyReportField, listDailyReportEntries, REPORT_FIELD_KEYS } from "./dailyReportEntries";
import { correctSiteRecordField, listSiteRecordEntries, SITE_RECORD_FIELD_KEYS } from "./siteRecordEntries";
import { editQcEntry, listQcEntries, reverseQcEntries } from "./qcEntries";
import { setTrialProject, trialProjectStatus, wipeTrialData } from "./trialProject";
import { LOG_SOURCES as ENTRY_SOURCES } from "./domain/progressLog";
import { beginEnrolment, confirmEnrolment, getCompanySecurity, mfaStatus, setCompanyRequireTwoStep, setOwnTwoStep, verifySecondStep } from "./mfa";
import { deferralEnds, MFA_DEFERRAL_COOKIE, MFA_DEFERRAL_COOKIE_MAX_AGE_MS, signDeferral } from "./_core/mfaDeferral";
const manpowerChoice = z.discriminatedUnion("action", [z.object({ action: z.literal("map"), id: z.string().uuid() }), z.object({ action: z.literal("add") }), z.object({ action: z.literal("skip") })]);
const manpowerImportInput = z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportId: z.string().uuid(), fileName: z.string().trim().min(1).max(255), fileBase64: z.string().min(1).max(4_200_000),
  companyChoices: z.record(z.string().max(300), manpowerChoice).optional(), roleChoices: z.record(z.string().max(320), manpowerChoice).optional(), acceptDate: z.boolean().optional() });
// owner's order 2026-12-20: the site's daily report document (Word / PDF) into one daily report (server/dailyReportDocumentImport.ts); the file rides in the
// request (≤ 3 MB as base64) or, larger, is uploaded first (directUploads purpose «dailyReportDocument», ≤ 20 MB) and named by its key
const documentRoleChoice = z.discriminatedUnion("action", [z.object({ action: z.literal("map"), id: z.string().uuid() }), z.object({ action: z.literal("add") })]);
const documentImportInput = z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportId: z.string().uuid(), fileName: z.string().trim().min(1).max(255),
  fileBase64: z.string().min(1).max(4_200_000).optional(), uploadKey: z.string().min(10).max(600).optional(), locale: z.enum(["ar", "en", "ur"]).optional(), acceptDate: z.boolean().optional(),
  companyChoices: z.record(z.string().max(300), manpowerChoice).optional(), equipmentChoices: z.record(z.string().max(320), manpowerChoice).optional(),
  roleChoices: z.object({ direct: documentRoleChoice.optional(), indirect: documentRoleChoice.optional() }).optional(), labourMode: z.enum(["replace", "keep"]).optional() })
  .refine(value => Boolean(value.fileBase64) !== Boolean(value.uploadKey), { message: "PROJECT_OS_DAILY_DOC_FILE_MISSING" });

const zeroDataEntryFileInput = z.object({ fileName: z.string().trim().min(1).max(255), fileBase64: z.string().min(1).max(4_200_000) }).strict();
// D127-COLLECT: the Collections Agent (server/collectionsAgent.ts). Sources ride in the request (3 MB in all, checked again on the server); the person's
// own events come back from their device. Dates are calendar days (YYYY-MM-DD).
const collectionsDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const collectionsFile = z.object({ fileName: z.string().trim().min(1).max(255), fileBase64: z.string().min(1).max(4_200_000) }).strict();
const collectionsEvent = z.discriminatedUnion("type", [
  z.object({ type: z.literal("promise"), itemId: z.string().min(1).max(300), date: collectionsDay, amount: z.number().positive().max(1e12).nullable().optional(), at: z.string().min(1).max(40) }).strict(),
  z.object({ type: z.literal("paid"), itemId: z.string().min(1).max(300), amount: z.number().positive().max(1e12), date: collectionsDay }).strict(),
  z.object({ type: z.literal("dispute"), itemId: z.string().min(1).max(300), date: collectionsDay, resolved: z.boolean().optional() }).strict(),
  z.object({ type: z.literal("reminded"), debtor: z.string().min(1).max(300), stage: z.enum(["polite", "firm", "final"]), channel: z.enum(["email", "whatsapp"]), date: collectionsDay }).strict(),
]);
const collectionsInput = z.object({
  sheet: collectionsFile.nullable().optional(),
  pasted: z.string().max(1_000_000).nullable().optional(),
  documents: z.array(collectionsFile.extend({ debtor: z.string().trim().max(300), dueDate: collectionsDay.nullable().optional(), email: z.string().max(320).nullable().optional(), phone: z.string().max(40).nullable().optional() }).strict()).max(10).optional(),
  events: z.array(collectionsEvent).max(5000).optional(),
  sender: z.string().trim().max(120).optional(),
  defaultTermsDays: z.number().int().min(0).max(365).optional(),
}).strict();

const scopeSchema = z.object({
  type: z.enum(["company", "portfolio", "program", "project"]),
  id: z.string().uuid().optional(),
});

const masterPlanVisualizationRuleSchema = z.discriminatedUnion("metric", [
  z.object({ metric: z.literal("progress"), rules: z.object({ lowMax: z.number().min(0).max(100), mediumMax: z.number().min(0).max(100), lowColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/), mediumColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/), highColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/) }).strict().refine(value => value.mediumMax > value.lowMax, { message: "PROJECT_OS_MASTER_PLAN_RULES_INVALID" }) }),
  z.object({ metric: z.literal("status"), rules: z.object({ notStartedColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/), inProgressColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/), completedColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/), blockedColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/) }).strict() }),
  z.object({ metric: z.literal("cost"), rules: z.object({ favorableMax: z.number().min(-100).max(10_000), warningMax: z.number().min(-100).max(10_000), favorableColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/), warningColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/), unfavorableColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/) }).strict().refine(value => value.warningMax > value.favorableMax, { message: "PROJECT_OS_MASTER_PLAN_RULES_INVALID" }) }),
]);

const pmcFiltersInput = z.object({ zone: z.string().max(80).optional(), block: z.string().max(80).optional(), unitFrom: z.number().int().min(0).optional(), unitTo: z.number().int().min(0).optional(), group: z.string().max(80).optional(), stage: z.string().max(80).optional(), activity: z.string().max(80).optional(), contractor: z.string().max(255).optional(), consultant: z.string().max(255).optional(), since: z.date().optional(), until: z.date().optional() }).optional();
// Q-49: `names` — the activity names in Arabic or English (display only); `language` — the reader's language, for the mark on a missing English name
const pmcScreenInput = z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), filters: pmcFiltersInput, names: z.enum(["ar", "en"]).optional(), language: z.enum(EXPORT_LOCALES).optional() });
const pmcScreen = <N extends PmcScreenName>(screen: N) => protectedProcedure.input(pmcScreenInput).query(({ ctx, input }) => getPmcScreen({ userId: ctx.user.id, screen, ...input }));

// the project profile's free text: trimmed, an empty string stored as «not given»
const profileText = (max: number) => z.string().trim().max(max).nullable().transform(value => value || null);
const logoChange = z.object({ uploadKey: z.string().min(1).max(1024) }).strict().nullable().optional();
const importModuleSchema = z.enum(["wbs", "budget", "contracts", "materials", "schedule", "openingBalances"]);
// the general importer's modules plus the PMC and master-plan imports, which now travel the same direct-upload path (server/externalImports.ts)
const uploadModuleSchema = z.union([importModuleSchema, z.enum(EXTERNAL_MODULES)]);
const importContextSchema = z.object({ masterPlanVersionId: z.string().uuid().optional(), historical: z.boolean().optional(), correctDates: z.boolean().optional() }).strict();
const importDuplicateModeSchema = z.enum(["create_only", "update_existing", "upsert", "skip_duplicates", "fail_on_duplicate"]);
const smartKindSchema = z.enum(["xer", "unitMatrix", "consultantExport", "siteWorkbook", "scheduleUpdate", "boq", "schedule", "materials", "budget", "contracts", "valuation", "dailyReport"]);
const smartForcedSchema = z.record(z.string().regex(/^\d{1,3}$/), z.string().max(64).nullable()).transform(value => Object.fromEntries(Object.entries(value).map(([key, field]) => [Number(key), field])) as Record<number, string | null>).refine(value => Object.keys(value).length <= 80, { message: "PROJECT_OS_IMPORT_MAPPING_INVALID" });
/** Which file formats a module accepts: a schedule is xlsx or XER, every other module xlsx or csv. */
const importFormatRule = (value: { moduleCode: string; sourceFormat: string }, context: z.RefinementCtx) => {
  if (value.moduleCode === "schedule" && value.sourceFormat !== "xlsx" && value.sourceFormat !== "xer") context.addIssue({ code: "custom", message: "PROJECT_OS_SCHEDULE_FORMAT_INVALID" });
  if (value.moduleCode !== "schedule" && value.sourceFormat === "xer") context.addIssue({ code: "custom", message: "PROJECT_OS_IMPORT_FORMAT_INVALID" });
};

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const strategyGoalFields = {
  code: z.string().trim().min(1).max(60),
  name: z.string().trim().min(2).max(200),
  assumptionId: z.string().uuid().nullish(),
  unit: z.enum(["percent", "sar", "months", "days", "count"]),
  targetValue: z.number().finite(),
  periodStart: isoDate,
  periodEnd: isoDate,
  status: z.enum(["active", "achieved", "retired"]).optional(),
};
const strategyInitiativeFields = {
  code: z.string().trim().min(1).max(60),
  name: z.string().trim().min(2).max(200),
  goalId: z.string().uuid().nullish(),
  ownerUserId: z.number().int().positive().nullish(),
  dueAt: isoDate.nullish(),
  status: z.enum(["planned", "in_progress", "done", "cancelled"]).optional(),
  note: z.string().trim().max(500).nullish(),
};
const strategyOpportunityFields = {
  code: z.string().trim().min(1).max(60),
  name: z.string().trim().min(2).max(200),
  clientName: z.string().trim().max(200).nullish(),
  sector: z.string().trim().max(120).nullish(),
  region: z.string().trim().max(120).nullish(),
  estimatedValue: z.number().finite(),
  probabilityPercent: z.number().finite(),
  expectedAwardAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(),
  durationMonths: z.number().int().nullish(),
  status: z.enum(["open", "submitted"]).optional(),
};
const strategyCompetitorFields = {
  name: z.string().trim().min(2).max(200),
  sector: z.string().trim().max(120).nullish(),
  region: z.string().trim().max(120).nullish(),
  projectTypes: z.string().trim().max(300).nullish(),
  sizeValue: z.number().finite().nonnegative().nullish(),
  sizeEvidence: z.enum(["confirmed", "estimate", "analysis"]).optional(),
  sourceNote: z.string().trim().max(500).nullish(),
  sourceUrl: z.string().trim().max(500).nullish(),
  collectedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
};
const strategySwotFields = {
  kind: z.enum(["strength", "weakness", "opportunity", "threat"]),
  statement: z.string().trim().max(500),
  evidence: z.string().trim().max(500),
  competitorId: z.string().uuid().nullish(),
  assumptionId: z.string().uuid().nullish(),
};
const strategyValues = z.object({ conservative: z.number().finite(), base: z.number().finite(), optimistic: z.number().finite() });
const strategyAssumptionFields = {
  name: z.string().trim().min(2).max(200),
  unit: z.enum(["percent", "sar", "months", "days", "count"]),
  sourceType: z.enum(["internal", "external", "management"]),
  sourceNote: z.string().trim().max(500).nullish(),
  confidence: z.enum(["high", "medium", "low"]),
  reviewFrequency: z.enum(["monthly", "quarterly", "annual", "event"]),
  nextReviewAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(),
  values: strategyValues,
  // Q-21 (a), batch 2: the market study
  module: z.enum(["general", "market"]).optional(),
  evidence: z.enum(["confirmed", "estimate", "analysis"]).optional(),
  sourceUrl: z.string().trim().max(500).nullish(),
};

// Q-31 (P0-02): a person's choice of columns for a baseline file sent inside the request (field key → the header as the file writes it; "" = no column)
const baselineColumnChoice = z.record(z.string().min(1).max(64), z.string().max(128)).refine(value => Object.keys(value).length <= 8, { message: "PROJECT_OS_IMPORT_MAPPING_INVALID" }).optional();

/** Q-73 (6): a route with every id-like part replaced by «:id» (the browser does it too; the server never trusts that it did). */
const VITALS_ID = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d+|[A-Za-z0-9_-]{20,})$/i;
export const vitalsRoute = (path: string) => (path.split(/[?#]/)[0] ?? "/").split("/").map(part => (part && VITALS_ID.test(part) ? ":id" : part)).join("/") || "/";

const worksDateDecision = z.object({ decision: z.enum(["suggested", "entered"]), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

const storeOfferInput = z.object({
  titleAr: z.string().trim().min(1).max(160), titleEn: z.string().trim().min(1).max(160), kind: z.enum(["percent", "fixed"]), value: z.number().int().positive().max(100_000_000),
  skus: z.array(z.string().regex(/^[A-Z0-9_]{2,40}$/)).min(1).max(50), startsAt: z.string().datetime({ offset: true }), endsAt: z.string().datetime({ offset: true }),
  code: z.string().trim().max(40).nullable(), maxPeople: z.number().int().positive().max(1_000_000).nullable(), showSeatsLeft: z.boolean(), active: z.boolean(),
}).strict();
const storeCampaignInput = z.object({
  audienceTools: z.array(z.enum(TOOL_CODES)).min(1).max(TOOL_CODES.length), promoteSkus: z.array(z.string().regex(/^[A-Z0-9_]{2,40}$/)).min(1).max(50), offerId: z.string().uuid().nullable(),
  subjectAr: z.string().trim().min(1).max(160), subjectEn: z.string().trim().min(1).max(160), bodyAr: z.string().trim().min(1).max(2000), bodyEn: z.string().trim().min(1).max(2000),
}).strict();

// Owner, 2026-12-23 («لا يوجد قبول لاي خطأ»): a tool in OWN_FILE_CLOSED (shared/storeCatalog.ts) reads no buyer's own file or figures until the quality
// thread records its pass; the page shows its ready example instead. The server refuses too, so the closed tool cannot be reached around the page.
const OWN_FILE_CLOSED_CODE = "PROJECT_OS_OWN_FILE_CLOSED";
// The one exception is the owner's own account with a code of his (2026-12-24, ownerPreviewOpen): every file it hands back is marked as not yet checked.
const ownFile = (tool: string, allow?: (input: unknown) => boolean) => protectedProcedure.use(async ({ ctx, next, getRawInput }) => {
  if (ownFileOpen(tool) || (allow && allow(await getRawInput()))) return next();
  // everyone else is refused here, before any question to the database; and when the answer cannot be read, the tool stays closed for the owner as well
  const preview = ctx.user.role === "admin" && (await ownerPreviewOpen(ctx.user.id, tool).catch(() => false));
  if (!preview) throw new TRPCError({ code: "FORBIDDEN", message: OWN_FILE_CLOSED_CODE });
  const result = await next();
  return result.ok ? { ...result, data: await markExperimentalResult(result.data) } : result;
});
const investSampleOnly = (raw: unknown) => { const data = (raw as { data?: unknown } | null)?.data; try { return Boolean(data) && isSampleInvestInput(data as never); } catch { return false; } };

const publishPlatform = z.object({ platform: z.enum(PUBLISH_APPS) }).strict();
export const appRouter = router({
  system: systemRouter,
  // Work order 16, item 4 (G-203): the interface language kept on the signed-in person's account. Only their own row (server/userLanguage.ts).
  languagePreference: router({
    get: protectedProcedure.query(({ ctx }) => getAccountLanguage(ctx.user.id)),
    set: protectedProcedure.input(z.object({ language: z.enum(INTERFACE_LANGUAGES) })).mutation(({ ctx, input }) => setAccountLanguage(ctx.user.id, input.language)),
  }),
  // Owner's order 15-12: the person's own photo, signature, job title and phone (server/userProfile.ts). Only their own row; the inputs have no user field.
  userProfile: router({
    get: protectedProcedure.query(({ ctx }) => getProfileDetails(ctx.user.id)),
    save: protectedProcedure.input(z.object({
      jobTitle: z.string().trim().max(120).nullable().transform(value => value || null).optional(),
      phone: z.string().trim().max(40).nullable().transform(value => value || null).optional(),
      avatar: z.string().max(220_000).nullable().optional(),
      signature: z.string().max(220_000).nullable().optional(),
    }).strict()).mutation(({ ctx, input }) => saveProfileDetails(ctx.user.id, input)),
  }),
  // Owner's order D126 / M79: the one trial and purchase layer of the standalone tools (server/productTrials.ts). The caller's own record only; no input carries a user id.
  productTrials: router({
    access: protectedProcedure.input(z.object({ product: z.enum(TOOL_CODES) }).strict()).query(({ ctx, input }) => getToolAccess(ctx.user.id, input.product)),
    registerIdentity: protectedProcedure.input(z.object({ phone: z.string().trim().min(6).max(24) }).strict()).mutation(({ ctx, input }) => registerTrialIdentity(ctx.user.id, input.phone)),
    testPurchase: protectedProcedure.input(z.object({ product: z.enum(TOOL_CODES) }).strict()).mutation(({ ctx, input }) => recordTestPurchase(ctx.user.id, input.product)),
    // the eight ready solutions run in the buyer's browser, so the full version's first action tells the server once (tools/kit/kit.js DK.gate); it
    // stamps only a paid purchase of that tool with no first use yet (productTrials.recordFirstPaidUse), and answers the same either way
    usedFullVersion: protectedProcedure.input(z.object({ product: z.enum(READY_SOLUTION_CODES) }).strict()).mutation(async ({ ctx, input }) => { await recordFirstPaidUse(ctx.user.id, input.product); return { ok: true as const }; }),
    pendingIdentities: protectedProcedure.query(({ ctx }) => listPendingTrialIdentities(ctx.user.id)),
    reviewIdentity: protectedProcedure.input(z.object({ identityId: z.string().uuid(), approve: z.boolean() }).strict()).mutation(({ ctx, input }) => reviewTrialIdentity(ctx.user.id, input)),
    recentTrials: protectedProcedure.query(({ ctx }) => listRecentTrials(ctx.user.id)),
  }),
  // Owner's orders 2026-12-21 (D126-STORE): the store's prices, offers and campaigns (server/storeCommerce.ts). The store and the unsubscribe link are public;
  // a quote and a test checkout are the caller's own; everything under admin checks users.role = 'admin' in the database on every call.
  storeCommerce: router({
    storefront: publicProcedure.query(() => storefront()),
    // the seller and contact details on the public policies page (/policies), from the owner's own settings on the server
    seller: publicProcedure.query(() => storeSellerDetails()),
    // the signed-in person's own store tax invoices and credit notes, and one of them as a PDF (server/storeInvoices.ts); another person's is not found
    myInvoices: protectedProcedure.query(({ ctx }) => listMyStoreInvoices(ctx.user.id)),
    invoicePdf: protectedProcedure.input(z.object({ id: z.string().uuid() }).strict()).mutation(({ ctx, input }) => storeInvoicePdfForUser(ctx.user.id, input.id)),
    // D126 journey: which payment this environment takes (the test one off production; in production a bank transfer the owner confirms, D-37)
    // how a buyer pays today, and, for a bank transfer, the account the owner set on the server (null until he does): public, as on an invoice
    paymentMode: publicProcedure.query(() => ({ mode: storePaymentMode() })),
    recordBankTransfer: protectedProcedure.input(z.object({ email: z.string().trim().email().max(320), sku: z.string().regex(/^[A-Z0-9_]{2,40}$/), transferRef: z.string().trim().regex(TRANSFER_REF) }).strict()).mutation(({ ctx, input }) => recordBankTransfer(ctx.user.id, input)),
    bankTransfers: protectedProcedure.query(({ ctx }) => listBankTransfers(ctx.user.id)),
    quote: protectedProcedure.input(z.object({ sku: z.string().regex(/^[A-Z0-9_]{2,40}$/), code: z.string().trim().max(40).nullish() }).strict()).query(({ ctx, input }) => quoteStoreItem(ctx.user.id, input)),
    testCheckout: protectedProcedure.input(z.object({ sku: z.string().regex(/^[A-Z0-9_]{2,40}$/), code: z.string().trim().max(40).nullish(), consent: z.boolean() }).strict()).mutation(({ ctx, input }) => testCheckout(ctx.user.id, input)),
    // Owner's P0 order 2026-12-22: a card payment through Moyasar's own form. The press freezes the server's quote on an intent; the pay page reads it back
    // (the caller's own intent only); the tools open from Moyasar's verified webhook alone (POST /api/payments/moyasar/webhook), never from the browser.
    moyasarStart: protectedProcedure.input(z.object({ sku: z.string().regex(/^[A-Z0-9_]{2,40}$/), code: z.string().trim().max(40).nullish(), consent: z.boolean() }).strict()).mutation(({ ctx, input }) => startMoyasarCheckout(ctx.user.id, input, storeBaseUrl())),
    moyasarIntent: protectedProcedure.input(z.object({ id: z.string().uuid() }).strict()).query(({ ctx, input }) => moyasarIntentForUser(ctx.user.id, input.id, storeBaseUrl())),
    // a done-for-you service paid by card (owner, 2026-12-25: Moyasar only): the owner fixes the agreed order, the buyer pays it in their own account
    serviceOrderCreate: protectedProcedure.input(z.object({ buyerEmail: z.string().trim().email().max(200), sku: z.string().regex(/^[A-Z0-9_]{2,40}$/), speed: z.enum(["normal", "urgent"]),
      scope: z.string().trim().min(10).max(2000), deliverBy: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), quoteHalalas: z.number().int().positive().nullish(), apps: z.array(z.enum(PUBLISH_APPS)).max(4).optional() }).strict())
      .mutation(({ ctx, input }) => createServiceOrder(ctx.user.id, input)),
    serviceOrderCancel: protectedProcedure.input(z.object({ id: z.string().uuid() }).strict()).mutation(({ ctx, input }) => cancelServiceOrder(ctx.user.id, input.id)),
    serviceOrders: protectedProcedure.query(({ ctx }) => listServiceOrders(ctx.user.id)),
    serviceOrder: protectedProcedure.input(z.object({ id: z.string().uuid() }).strict()).query(({ ctx, input }) => serviceOrderForUser(ctx.user.id, input.id)),
    // the services' bank transfer, only until Moyasar is live (servicesByTransfer): the owner saves the account himself and records each transfer that arrives
    transferAccount: protectedProcedure.query(({ ctx }) => transferAccountForAdmin(ctx.user.id)),
    transferAccountSet: protectedProcedure.input(z.object({ holder: z.string().trim().min(2).max(120), bank: z.string().trim().min(2).max(80), iban: z.string().trim().min(24).max(40) }).strict())
      .mutation(({ ctx, input }) => setTransferAccount(ctx.user.id, input)),
    serviceTransferRecord: protectedProcedure.input(z.object({ id: z.string().uuid(), bankRef: z.string().trim().min(3).max(60) }).strict()).mutation(({ ctx, input }) => recordServiceTransfer(ctx.user.id, { orderId: input.id, bankRef: input.bankRef })),
    serviceOrderPay: protectedProcedure.input(z.object({ id: z.string().uuid(), consent: z.boolean() }).strict()).mutation(({ ctx, input }) => startServiceOrderCheckout(ctx.user.id, { orderId: input.id, consent: input.consent })),
    myConsent: protectedProcedure.query(({ ctx }) => myMarketingConsent(ctx.user.id)),
    setConsent: protectedProcedure.input(z.object({ optIn: z.boolean() }).strict()).mutation(({ ctx, input }) => setMarketingConsent(ctx.user.id, input.optIn)),
    unsubscribe: publicProcedure.input(z.object({ token: z.string().max(64) }).strict()).mutation(({ input }) => unsubscribeByToken(input.token)),
    // a visitor asks to be contacted about a product: name and number go by e-mail to the owner's own inbox (server/storeLeads.ts), rate-limited, with a hidden field for bots
    lead: publicProcedure.input(storeLeadInput).mutation(({ ctx, input }) => submitStoreLead(input, ctx.req.ip ?? "", process.env, new Date(), ctx.req.headers[POST_CODE_HEADER])),
    // a company asks for a quote or a demo of the full DASHIO or TASLEEM platform: an urgent e-mail to the owner and to every alert address (server/storeLeads.ts)
    companyQuote: publicProcedure.input(companyQuoteInput).mutation(({ ctx, input }) => submitCompanyQuote(input, ctx.req.ip ?? "", process.env, new Date(), ctx.req.headers[POST_CODE_HEADER])),
    // a sign of serious interest on the companies page with nothing personal in it (prices seen again, the form left): one e-mail, tightly limited
    companyIntent: publicProcedure.input(companyIntentInput).mutation(({ ctx, input }) => noteCompanyIntent(input, ctx.req.ip ?? "")),
    // a rating after a use: one tap for the stars, the reasons optional; 3 or below also goes to the alert addresses
    rate: publicProcedure.input(ratingInput).mutation(({ ctx, input }) => submitRating(input, ctx.req.ip ?? "")),
    // the free CV page's yes or no with an optional comment; nothing from the CV is taken
    rateFreeCv: publicProcedure.input(cvRatingInput).mutation(({ ctx, input }) => submitCvRating(input, ctx.req.ip ?? "")),
    // the instant designed CV (server/cvNow.ts): whether it is on sale here, and, for a recorded purchase only, its finished files made on the spot or sent to the buyer's own account e-mail
    cvNowOpen: publicProcedure.query(() => ({ open: cvNowOnSale() })),
    cvNowFile: protectedProcedure.input(cvNowInput).mutation(({ ctx, input }) => cvNowFileForBuyer(ctx.user.id, input)),
    cvNowMail: protectedProcedure.input(z.object({ files: z.array(cvNowSheet).min(1).max(2) }).strict()).mutation(({ ctx, input }) => cvNowMailToBuyer(ctx.user, input.files, mailerFromEnv())),
    adminOverview: protectedProcedure.query(({ ctx }) => storeAdminOverview(ctx.user.id)),
    setPrice: protectedProcedure.input(z.object({ sku: z.string().regex(/^[A-Z0-9_]{2,40}$/), amountHalalas: z.number().int().positive().max(100_000_000).nullable() }).strict()).mutation(({ ctx, input }) => setStorePrice(ctx.user.id, input)),
    createOffer: protectedProcedure.input(storeOfferInput).mutation(({ ctx, input }) => createStoreOffer(ctx.user.id, input)),
    updateOffer: protectedProcedure.input(storeOfferInput.extend({ id: z.string().uuid() })).mutation(({ ctx, input }) => { const { id, ...offer } = input; return updateStoreOffer(ctx.user.id, id, offer); }),
    previewCampaign: protectedProcedure.input(storeCampaignInput).query(({ ctx, input }) => previewStoreCampaign(ctx.user.id, input, (process.env.APP_BASE_URL ?? "").replace(/\/+$/, ""))),
    sendCampaign: protectedProcedure.input(storeCampaignInput).mutation(({ ctx, input }) => sendStoreCampaign(ctx.user.id, input, mailerFromEnv(), (process.env.APP_BASE_URL ?? "").replace(/\/+$/, ""))),
  }),
  // Owner, 2027-01-02: the marketing worker publishes a post after its customer approves it (server/storePublishing.ts). Each is the signed-in person's own; prepare
  // for somebody else is the store owner's, checked in the database, and prepare publishes nothing by itself.
  storePublishing: router({
    mine: protectedProcedure.query(({ ctx }) => myPublishing(ctx.user.id)),
    picture: protectedProcedure.input(z.object({ postId: z.string().uuid() }).strict()).query(({ ctx, input }) => myPicture(ctx.user.id, input.postId)),
    look: protectedProcedure.mutation(async ({ ctx }) => { await catchUp(publishingWorld(), ctx.user.id); return { ok: true }; }),
    join: protectedProcedure.input(publishPlatform).mutation(({ ctx, input }) => startLink(ctx.user.id, input.platform)),
    joined: protectedProcedure.input(publishPlatform.extend({ pageId: z.string().min(1).max(200).optional() }).strict()).mutation(({ ctx, input }) => finishLink(ctx.user.id, input.platform, undefined, input.pageId ?? null)),
    unlink: protectedProcedure.input(publishPlatform).mutation(({ ctx, input }) => unlink(ctx.user.id, input.platform)),
    approve: protectedProcedure.input(z.object({ postId: z.string().uuid(), seen: z.string().regex(/^[0-9a-f]{64}$/), tiktokPrivacy: z.string().regex(/^[A-Z_]{3,40}$/).nullish(), forKids: z.boolean().nullish() }).strict()).mutation(({ ctx, input }) => approvePost(ctx.user.id, input)),
    change: protectedProcedure.input(z.object({ postId: z.string().uuid(), caption: z.string().trim().min(1).max(2200).optional(), title: z.string().trim().min(1).max(100).optional(), publishAt: z.string().datetime({ offset: true }).optional(), stop: z.boolean().optional() }).strict()).mutation(({ ctx, input }) => changePost(ctx.user.id, input)),
    prepare: protectedProcedure.input(z.object({ email: z.string().trim().email().max(320).optional(), caption: z.string().trim().min(1).max(2200), image: z.string().min(100).max(6_000_000), imageTall: z.string().min(100).max(6_000_000).nullish(), platforms: z.array(z.enum(PICTURE_APPS)).min(1).max(3), publishAt: z.string().datetime({ offset: true }) }).strict()).mutation(({ ctx, input }) => preparePost(ctx.user.id, input)),
    // one finished video for a customer's YouTube (owner, 2027-01-02, 12:03): the store's owner only, checked in the database
    videoUpload: protectedProcedure.mutation(({ ctx }) => videoUpload(ctx.user.id)),
    prepareVideo: protectedProcedure.input(z.object({ email: z.string().trim().email().max(320).optional(), key: z.string().max(80), title: z.string().trim().min(1).max(100).regex(/^[^<>]*$/), caption: z.string().trim().min(1).max(2200), image: z.string().min(100).max(6_000_000), ai: z.boolean(), publishAt: z.string().datetime({ offset: true }) }).strict()).mutation(({ ctx, input }) => prepareVideo(ctx.user.id, input)),
  }),
  // Owner, 2026-12-24: free access by a code he issues (server/storeAccessCodes.ts). redeem is the caller's own; the rest is the store owner's, checked in the
  // database on every call. The code travels only in a request body and in the owner's own answers, never in an address or a log.
  storeAccess: router({
    redeem: protectedProcedure.input(z.object({ code: z.string().trim().min(1).max(40) }).strict())
      .mutation(({ ctx, input }) => redeemAccessCode(ctx.user.id, input.code, async product => { const access = await getToolAccess(ctx.user.id, z.enum(TOOL_CODES).parse(product)); return access.state === "paid" && access.freeUntil === null; })),
    overview: protectedProcedure.query(({ ctx }) => accessCodesOverview(ctx.user.id)),
    create: protectedProcedure.input(z.object({ product: z.enum(TOOL_CODES), lengthCount: z.number().int().min(1).max(366), lengthUnit: z.enum(ACCESS_LENGTH_UNITS), maxPeople: z.number().int().min(1).max(ACCESS_PEOPLE_MAX), usableUntil: z.string().datetime(), note: z.string().trim().max(80) }).strict())
      .mutation(({ ctx, input }) => createAccessCode(ctx.user.id, input)),
    // a mutation, not a query: the readable code never sits in the browser's query cache
    reveal: protectedProcedure.input(z.object({ id: z.string().uuid() }).strict()).mutation(({ ctx, input }) => revealAccessCode(ctx.user.id, input.id)),
    setActive: protectedProcedure.input(z.object({ id: z.string().uuid(), active: z.boolean() }).strict()).mutation(({ ctx, input }) => setAccessCodeActive(ctx.user.id, input)),
    endAccess: protectedProcedure.input(z.object({ grantId: z.string().uuid() }).strict()).mutation(({ ctx, input }) => endFreeAccess(ctx.user.id, input.grantId)),
  }),
  // Q-56 (7): a page that failed to render in the browser, by its short code — one log line so a person's report finds it. Signed-in only; every
  // field is closed and bounded (no error message ever leaves the browser), and the path goes through the log's own scrubber. Writes nothing.
  diagnostics: router({
    renderFailed: protectedProcedure.input(z.object({ code: z.string().regex(/^R-[A-Z0-9]{5}$/), errorName: z.string().regex(/^[A-Za-z]{1,60}$/), route: z.string().max(200), chunk: z.boolean() }).strict())
      .mutation(({ ctx, input }) => { logWarn("client.render_failed", { code: input.code, errorName: input.errorName, route: safePath(input.route), chunk: input.chunk, userId: ctx.user.id }); return { logged: true }; }),
    // Q-73 (6): the three Web Vitals of one page view, from the person's own browser. Closed, bounded numbers and the route with every id replaced (again here,
    // whatever the browser sent); no user id: the numbers are about the platform, not the person. Writes nothing but one log line.
    webVitals: protectedProcedure.input(z.object({ route: z.string().max(200), lcp: z.number().int().min(0).max(120_000).optional(), inp: z.number().int().min(0).max(60_000).optional(), cls: z.number().min(0).max(10).optional(), navigation: z.enum(["navigate", "reload", "back-forward", "prerender", "other"]).optional() }).strict())
      .mutation(({ input }) => { logInfo("client.web_vitals", { route: safePath(vitalsRoute(input.route)), ...(input.lcp !== undefined ? { lcp: input.lcp } : {}), ...(input.inp !== undefined ? { inp: input.inp } : {}), ...(input.cls !== undefined ? { cls: input.cls } : {}), ...(input.navigation ? { navigation: input.navigation } : {}) }); return { logged: true }; }),
  }),
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    // Logging out ends the session in the database first, so the token is dead even if a copy of it was kept; only then is the cookie cleared.
    logout: publicProcedure.mutation(async ({ ctx }) => {
      const sessionId = ctx.sessionId ?? (await sdk.sessionIdOf(ctx.req));
      if (sessionId) await sessionStore.revoke(sessionId);
      ctx.res.clearCookie(COOKIE_NAME, { ...getSessionCookieOptions(ctx.req), maxAge: -1 });
      return { success: true } as const;
    }),
    // "Sign out everywhere": every live session of this person, on every device, including this one.
    logoutEverywhere: protectedProcedure.mutation(async ({ ctx }) => {
      const ended = await sessionStore.revokeAllForUser(ctx.user.id);
      ctx.res.clearCookie(COOKIE_NAME, { ...getSessionCookieOptions(ctx.req), maxAge: -1 });
      return { success: true, ended } as const;
    }),
  }),
  // Two-step verification (TOTP). These procedures are outside the second-step gate on purpose: they are how a session gets through it.
  mfa: router({
    status: mfaProcedure.query(({ ctx }) => mfaStatus(ctx.user, ctx.mfaVerified, ctx.mfaDeferralSince ?? null)),
    beginEnrolment: mfaProcedure.mutation(({ ctx }) => beginEnrolment(ctx.user)),
    // turnOn (D-81): enrolling from the profile switches the second step on for this person
    confirmEnrolment: mfaProcedure.input(z.object({ code: z.string().trim().min(6).max(12), enrolmentId: z.string().trim().min(8).max(32).optional(), turnOn: z.boolean().optional() })).mutation(({ ctx, input }) => confirmEnrolment(ctx.user, ctx.sessionId ?? "", input.code, input.enrolmentId, undefined, input.turnOn ?? false)),
    // D-81: the person's own on/off, proved by a current code; off is refused while a company he belongs to requires it. protectedProcedure: a session the gate still holds verifies first.
    setOwn: protectedProcedure.input(z.object({ on: z.boolean(), code: z.string().trim().min(6).max(16) })).mutation(({ ctx, input }) => setOwnTwoStep(ctx.user, ctx.sessionId ?? "", input.on, input.code)),
    // The platform owner's "Later": seven days, once per browser (server/_core/mfaDeferral.ts). A company administrator has no such button.
    postpone: mfaProcedure.mutation(async ({ ctx }) => {
      if (ctx.user.role !== "admin") throw new TRPCError({ code: "FORBIDDEN", message: "PROJECT_OS_MFA_POSTPONE_NOT_ALLOWED" });
      if (ctx.mfaDeferralSince !== null && ctx.mfaDeferralSince !== undefined) throw new TRPCError({ code: "FORBIDDEN", message: "PROJECT_OS_MFA_POSTPONE_USED" });
      const since = Date.now();
      ctx.res.cookie(MFA_DEFERRAL_COOKIE, await signDeferral(ctx.user.id, since), { ...getSessionCookieOptions(ctx.req), maxAge: MFA_DEFERRAL_COOKIE_MAX_AGE_MS });
      return { postponedUntil: deferralEnds(since).toISOString() };
    }),
    verify: mfaProcedure.input(z.object({ code: z.string().trim().min(6).max(16) })).mutation(({ ctx, input }) => verifySecondStep(ctx.user, ctx.sessionId ?? "", input.code)),
  }),
  access: router({
    check: protectedProcedure
      .input(z.object({
        tenantId: z.string().uuid(),
        product: z.enum(productCodes),
        permission: z.string().min(3).max(120),
        scope: scopeSchema.optional(),
      }))
      .query(async ({ ctx, input }) => {
        const snapshot = await getTenantAccessSnapshot({ userId: ctx.user.id, tenantId: input.tenantId });
        if (!snapshot) return { allowed: false as const, reason: "Membership was not found for this tenant." };
        assertTenantAccess(snapshot, input);
        return { allowed: true as const };
      }),
  }),
  // What the signed-in person may do in this company, for the screen to hide and disable the controls they cannot use.
  // This is presentation only: every write is still refused by the server on its own (the same snapshot, the same check).
  // A person who is not a member gets the same shape with nothing granted, so the screen never has to guess.
  // Roles are scoped (company or one project), so the scopes travel with the codes and the screen applies the server's own rule.
  accessSummary: router({
    mine: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(async ({ ctx, input }) => {
      const snapshot = await getTenantAccessSnapshot({ userId: ctx.user.id, tenantId: input.tenantId });
      if (!snapshot || snapshot.membershipStatus !== "active") return { member: false as const, products: [] as string[], permissions: [] as string[], scopes: [] as { scopeType: string; scopeId: string | null }[], denied: [] as { code: string; projectId: string }[] };
      return { member: true as const, products: snapshot.entitledProducts as string[], permissions: [...snapshot.permissionCodes].sort(), scopes: snapshot.scopes.map(scope => ({ scopeType: scope.scopeType as string, scopeId: (scope.scopeId ?? null) as string | null })), denied: (snapshot.denials ?? []).map(denial => ({ code: denial.code, projectId: denial.projectId })) };
    }),
  }),
  navigation: router({
    get: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid().optional() })).query(({ ctx, input }) => getTenantNavigationForUser({ userId: ctx.user.id, ...input })),
  }),
  pmc: router({
    summary: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getPmcProjectSummaryForTenant({ userId: ctx.user.id, ...input })),
    // Q-35: per PMC import kind, what the saved imports say (imported, waiting for confirmation, analysing, failed, never) — read from data_imports
    importStatus: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getPmcImportStatus({ userId: ctx.user.id, ...input })),
    progress: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getPmcProgress({ userId: ctx.user.id, ...input })),
    setUnitActivityStatus: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), unitId: z.string().uuid(), activityDefinitionId: z.string().uuid(), status: z.enum(PMC_STATUSES), verificationStatusId: z.string().uuid().nullable().optional(), note: z.string().trim().max(1000).optional(), expectedLastChangedAt: z.string().datetime().nullable().optional() })).mutation(({ ctx, input }) => setPmcUnitActivityStatus({ userId: ctx.user.id, ...input })),
    // D-80 (work order 21): the PMC table editors (server/pmcEditorService.ts). Read: project.pmc.read; write: project.pmc.manage; the PMC licence feature on both.
    structure: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getPmcStructure({ userId: ctx.user.id, ...input })),
    // Q-4: the site engineer's progress update on the weights table (server/pmcProgressUpdate.ts): the activities, one atomic update for several villas, the history
    progressActivities: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listProgressActivities({ userId: ctx.user.id, ...input })),
    progressMapShapes: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listProgressMapShapes({ userId: ctx.user.id, ...input })),
    progressPicker: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), activityCode: z.string().trim().max(80).optional() })).query(({ ctx, input }) => listProgressPicker({ userId: ctx.user.id, ...input })),
    updateProgress: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), activityCode: z.string().trim().max(80), villas: z.array(z.string().trim().min(1).max(40)).max(20000).optional(), range: z.string().trim().max(40).optional(), blockCode: z.string().trim().max(80).optional(), modelCode: z.string().trim().max(80).optional(), phase: z.string().trim().max(40).optional(), status: z.enum(PROGRESS_STATUSES), date: z.string().trim().max(10), queuedAt: z.string().datetime().optional(), confirmCount: z.number().int().positive().optional(), clientRequestId: z.string().uuid().optional() })).mutation(({ ctx, input: { clientRequestId, ...input } }) => withClientRequest({ tenantId: input.tenantId, userId: ctx.user.id, requestId: clientRequestId, action: "pmc.updateProgress" }, () => updatePmcProgress({ userId: ctx.user.id, ...input }))),
    progressHistory: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), villa: z.string().trim().max(40).optional(), limit: z.number().int().min(1).max(100).optional() })).query(({ ctx, input }) => listPmcProgressHistory({ userId: ctx.user.id, ...input })),
    // Q-70 (1): the progress log — one row per entry a person made, with its villas, before → after and source (server/pmcProgressLog.ts)
    progressLog: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), from: z.string().trim().max(10).optional(), to: z.string().trim().max(10).optional(), byUserId: z.number().int().positive().optional(), blockCode: z.string().trim().max(80).optional(), activityCode: z.string().trim().max(80).optional(), activityCodes: z.array(z.string().trim().min(1).max(80)).max(500).optional(), villa: z.string().trim().max(40).optional(), source: z.enum(LOG_SOURCES as [string, ...string[]], { message: "PROJECT_OS_PROGRESS_LOG_SOURCE_INVALID" }).optional() })).query(({ ctx, input }) => getPmcProgressLog({ userId: ctx.user.id, ...input, source: input.source as (typeof LOG_SOURCES)[number] | undefined })),
    // Q-70 (3): the activity summary — per activity, block and phase, by the PMC progress rules (server/pmcActivitySummary.ts)
    // Q-72 (4): the engineer in charge of a block or a phase (server/pmcScopeEngineers.ts); null clears it
    scopeEngineerCandidates: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listScopeEngineerCandidates({ userId: ctx.user.id, ...input })),
    setScopeEngineer: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), scopeType: z.enum(["block", "phase"]), scopeKey: z.string().trim().min(1).max(80), engineerUserId: z.number().int().positive().nullable() })).mutation(({ ctx, input }) => setPmcScopeEngineer({ userId: ctx.user.id, ...input })),
    // Q-95: what a pasted site WhatsApp message is matched against (read only; nothing is received or sent through an API)
    siteMessageContext: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getSiteMessageContext({ userId: ctx.user.id, ...input })),
    // Productivity (owner's order 10-12 09:34): labour and equipment output per activity from the daily reports (server/activityProductivity.ts)
    productivityReport: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), blockCode: z.string().trim().min(1).max(80).optional(), activityCode: z.string().trim().min(1).max(40).optional(), activityCodes: z.array(z.string().trim().min(1).max(40)).max(500).optional() })).query(({ ctx, input }) => getActivityProductivityReport({ userId: ctx.user.id, ...input })),
    saveProductivitySetting: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), activityCode: z.string().trim().min(1).max(40), measureUnit: z.enum(["m2", "m3", "lm", "piece", "ton", "kg"]), labourTarget: z.number().finite().positive().max(1e9).nullable(), equipmentTarget: z.number().finite().positive().max(1e9).nullable(), confirmUnitChange: z.boolean().optional() })).mutation(({ ctx, input }) => saveActivityProductivitySetting({ userId: ctx.user.id, ...input })),
    activitySummary: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), blockCode: z.string().trim().max(80).optional(), phase: z.string().trim().max(40).optional(), from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() })).query(({ ctx, input }) => getPmcActivitySummary({ userId: ctx.user.id, ...input })),
    // Q-70 (2): the completion report — one row per villa × activity, in pages (server/pmcCompletionReport.ts)
    completionReport: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), blockCode: z.string().trim().max(80).optional(), phase: z.string().trim().max(40).optional(), activityCode: z.string().trim().max(80).optional(), activityCodes: z.array(z.string().trim().min(1).max(80)).max(500).optional(), status: z.enum(COMPLETION_STATUSES).optional(), villa: z.string().trim().max(40).optional(), offset: z.number().int().min(0).optional(), limit: z.number().int().min(1).max(5000).optional() })).query(({ ctx, input }) => getPmcCompletionReport({ userId: ctx.user.id, ...input })),
    // Q-14 (a): the stalled villas (working days since the last progress or QC movement) and the project's threshold (server/stalledUnits.ts)
    stalledUnits: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getStalledUnits({ userId: ctx.user.id, ...input })),
    setStallThreshold: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), thresholdDays: z.number().int().min(1, { message: "PROJECT_OS_STALL_THRESHOLD_INVALID" }).max(60, { message: "PROJECT_OS_STALL_THRESHOLD_INVALID" }) })).mutation(({ ctx, input }) => setStallThreshold({ userId: ctx.user.id, ...input })),
    // Q-5: the QC engineer's receipts (server/pmcQcReceipts.ts): one atomic batch, the counters per activity, the history, a villa's two states
    // Q-82: the entries table — one row per change to a villa activity; «delete» and «edit» are reverse saves (server/pmcEntries.ts)
    entries: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), from: z.string().trim().max(10).optional(), to: z.string().trim().max(10).optional(), byUserId: z.number().int().positive().optional(), villa: z.string().trim().max(40).optional(), activityCode: z.string().trim().max(80).optional(), source: z.enum(ENTRY_SOURCES as [string, ...string[]]).optional() })).query(({ ctx, input }) => listPmcEntries({ userId: ctx.user.id, ...input, source: input.source as (typeof ENTRY_SOURCES)[number] | undefined })),
    reverseEntries: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), ids: z.array(z.string().uuid()).min(1, { message: "PROJECT_OS_ENTRIES_CHOSEN_INVALID" }).max(500, { message: "PROJECT_OS_ENTRIES_CHOSEN_INVALID" }), dryRun: z.boolean().optional() })).mutation(({ ctx, input }) => reversePmcEntries({ userId: ctx.user.id, ...input })),
    // Q-82 batch 2: the daily reports in the entries table; «edit» of a sent figure is a correction record beside it (server/dailyReportEntries.ts)
    reportEntries: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), from: z.string().optional(), to: z.string().optional(), status: z.enum(["draft", "submitted", "approved", "rejected"]).optional() }))
      .query(({ ctx, input }) => listDailyReportEntries({ userId: ctx.user.id, ...input })),
    correctReportField: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportId: z.string().uuid(), field: z.enum(REPORT_FIELD_KEYS as [string, ...string[]]), value: z.string().max(5_000) }))
      .mutation(({ ctx, input }) => correctDailyReportField({ userId: ctx.user.id, ...input, field: input.field as (typeof REPORT_FIELD_KEYS)[number] })),
    // Q-82 (I3 03-12): the site record (field_reports) in the entries table; «edit» is a correction record beside it (server/siteRecordEntries.ts, 0065)
    siteRecordEntries: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), from: z.string().optional(), to: z.string().optional(), status: z.enum(["draft", "submitted", "reviewed", "approved", "rejected"]).optional() }))
      .query(({ ctx, input }) => listSiteRecordEntries({ userId: ctx.user.id, ...input })),
    correctSiteRecordField: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportId: z.string().uuid(), field: z.enum(SITE_RECORD_FIELD_KEYS as [string, ...string[]]), value: z.string().max(10_000) }))
      .mutation(({ ctx, input }) => correctSiteRecordField({ userId: ctx.user.id, ...input, field: input.field as (typeof SITE_RECORD_FIELD_KEYS)[number] })),
    // Q-82 batch 3: the QC receipts in the entries table; «delete» and «edit» are new receipt events beside the old ones (server/qcEntries.ts)
    qcEntries: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), from: z.string().trim().max(10).optional(), to: z.string().trim().max(10).optional(), villa: z.string().trim().max(40).optional(), activityCode: z.string().trim().max(80).optional() }))
      .query(({ ctx, input }) => listQcEntries({ userId: ctx.user.id, ...input })),
    reverseQcEntries: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), ids: z.array(z.string().uuid()).min(1, { message: "PROJECT_OS_ENTRIES_CHOSEN_INVALID" }).max(500, { message: "PROJECT_OS_ENTRIES_CHOSEN_INVALID" }), dryRun: z.boolean().optional() }))
      .mutation(({ ctx, input }) => reverseQcEntries({ userId: ctx.user.id, ...input })),
    editQcEntry: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), id: z.string().uuid(), received: z.boolean(), date: z.string().trim().max(10) }))
      .mutation(({ ctx, input }) => editQcEntry({ userId: ctx.user.id, ...input })),
    // Q-82 batch 4: «حذف كل بيانات التجربة» — only in a project marked as a trial, by the project manager after typing the name; reverse saves (server/trialProject.ts)
    trialProject: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => trialProjectStatus({ userId: ctx.user.id, ...input })),
    setTrialProject: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), isTrial: z.boolean(), confirmName: z.string().max(255) }))
      .mutation(({ ctx, input }) => setTrialProject({ userId: ctx.user.id, ...input })),
    wipeTrialData: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), confirmName: z.string().max(255).optional(), dryRun: z.boolean().optional() }))
      .mutation(({ ctx, input }) => wipeTrialData({ userId: ctx.user.id, ...input })),
    editEntry: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), id: z.string().uuid(), status: z.enum(["NOT_STARTED", "IN_PROGRESS", "UNDER_REVIEW", "COMPLETE"]) })).mutation(({ ctx, input }) => editPmcEntry({ userId: ctx.user.id, ...input })),
    undoProgressBatch: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), batchId: z.string().uuid(), correctHistorical: z.boolean().optional() })).mutation(({ ctx, input }) => undoPmcProgressBatch({ userId: ctx.user.id, ...input })),
    // I3 04-12 15:45 (2): take back ONE villa of a progress-update batch (server/pmcUndo.ts undoPmcProgressRow); a retry with the same clientRequestId replays
    undoProgressRow: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), historyId: z.string().uuid(), clientRequestId: z.string().uuid().optional() })).mutation(({ ctx, input: { clientRequestId, ...input } }) => withClientRequest({ tenantId: input.tenantId, userId: ctx.user.id, requestId: clientRequestId, action: "pmc.undoProgressRow" }, () => undoPmcProgressRow({ userId: ctx.user.id, ...input }))),
    undoQcReceiptBatch: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), batchId: z.string().uuid() })).mutation(({ ctx, input }) => undoPmcQcReceiptBatch({ userId: ctx.user.id, ...input })),
    updateQcReceipts: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), activityCode: z.string().trim().max(80), villas: z.array(z.string().trim().min(1).max(40)).max(500).optional(), range: z.string().trim().max(40).optional(), blockCode: z.string().trim().max(80).optional(), received: z.boolean(), date: z.string().trim().max(10), queuedAt: z.string().datetime().optional(), clientRequestId: z.string().uuid().optional() })).mutation(({ ctx, input: { clientRequestId, ...input } }) => withClientRequest({ tenantId: input.tenantId, userId: ctx.user.id, requestId: clientRequestId, action: "pmc.updateQcReceipts" }, () => updatePmcQcReceipts({ userId: ctx.user.id, ...input }))),
    qcCounters: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => pmcQcCounters({ userId: ctx.user.id, ...input })),
    qcHistory: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), villa: z.string().trim().max(40).optional(), limit: z.number().int().min(1).max(100).optional() })).query(({ ctx, input }) => listPmcQcHistory({ userId: ctx.user.id, ...input })),
    // Q-8: one activity's QC state per villa, for the master plan's colouring
    qcMap: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), activityCode: z.string().trim().min(1).max(80) })).query(({ ctx, input }) => pmcQcMap({ userId: ctx.user.id, ...input })),
    villaStates: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), villa: z.string().trim().min(1).max(40) })).query(({ ctx, input }) => pmcVillaStates({ userId: ctx.user.id, ...input })),
    createUnits: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), blockId: z.string().uuid(), modelCode: z.string().trim().min(1).max(80), from: z.number().int().min(1), to: z.number().int().min(1) })).mutation(({ ctx, input }) => createPmcUnits({ userId: ctx.user.id, ...input })),
    // Q-49: the catalogue as a file that imports back (each name beside its English one); project.pmc.read
    exportCatalog: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), locale: z.enum(EXPORT_LOCALES) })).mutation(({ ctx, input }) => exportPmcCatalog({ userId: ctx.user.id, ...input })),
    // Q-81 (4), batch 5: the units with the company's own unit columns, in a sheet the locations import reads back (the PMC importer's permission)
    exportUnits: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), locale: z.enum(EXPORT_LOCALES) })).mutation(({ ctx, input }) => exportPmcUnits({ userId: ctx.user.id, ...input })),
    // Owner's order 2026-12-20: «تقرير أوزان بنود المشروع» — the weighted progress matrix in the owner's Excel layout as of a day (server/pmcWeightsReport.ts);
    // the stored month-end files, a signed link to one, and storing a past month now (project.pmc.manage). Exports and downloads are audited.
    exportWeightsReport: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "PROJECT_OS_WEIGHTS_REPORT_DATE_INVALID" }), locale: z.enum(EXPORT_LOCALES) })).mutation(({ ctx, input }) => exportPmcWeightsReport({ userId: ctx.user.id, ...input })),
    weightsReports: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listPmcWeightsReports({ userId: ctx.user.id, ...input })),
    downloadWeightsReport: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportId: z.string().uuid() })).mutation(({ ctx, input }) => downloadPmcWeightsReport({ userId: ctx.user.id, ...input })),
    storeWeightsReportMonth: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, { message: "PROJECT_OS_WEIGHTS_REPORT_MONTH_INVALID" }) })).mutation(({ ctx, input }) => storePmcWeightsReportMonth({ userId: ctx.user.id, ...input })),
    // Owner's order 2026-12-21: «استيراد ملف ناهض» — the consultant's export (uploaded with directUploads purpose «consultantExport») turned into the month's weights
    // report: a preview that writes nothing and its Excel (project.pmc.read; the Excel is audited), and storing it as the month's consultant report (project.pmc.manage)
    // 2026-12-22: the project's weights table (its monthly sheet) the report takes its items from: read (project.pmc.read), saved (project.pmc.manage, audited)
    nahedhWeightsTable: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => nahedhWeightsTable({ userId: ctx.user.id, ...input })),
    saveNahedhWeightsTable: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), uploadKey: z.string().min(1).max(1024), fileName: z.string().trim().min(1).max(255) })).mutation(({ ctx, input }) => saveNahedhWeightsTable({ userId: ctx.user.id, ...input })),
    nahedhWeightsPreview: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), uploadKey: z.string().min(1).max(1024), fileName: z.string().trim().min(1).max(255), asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "PROJECT_OS_WEIGHTS_REPORT_DATE_INVALID" }).optional(), locale: z.enum(EXPORT_LOCALES) })).mutation(({ ctx, input }) => previewNahedhWeightsReport({ userId: ctx.user.id, ...input })),
    nahedhWeightsExport: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), uploadKey: z.string().min(1).max(1024), fileName: z.string().trim().min(1).max(255), asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "PROJECT_OS_WEIGHTS_REPORT_DATE_INVALID" }).optional(), locale: z.enum(EXPORT_LOCALES) })).mutation(({ ctx, input }) => exportNahedhWeightsReport({ userId: ctx.user.id, ...input })),
    nahedhWeightsConfirm: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), uploadKey: z.string().min(1).max(1024), fileName: z.string().trim().min(1).max(255), asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { message: "PROJECT_OS_WEIGHTS_REPORT_DATE_INVALID" }).optional(), approvedSha256: z.string().regex(/^[0-9a-f]{64}$/), replace: z.boolean().optional() })).mutation(({ ctx, input }) => confirmNahedhWeightsReport({ userId: ctx.user.id, locale: "ar", ...input })),
    // 2026-12-22: what a stored Nahedh report's approvals are worth against the contract, and the period since the one before it (PMC read + the financial permission; the Excel is audited)
    nahedhBilling: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportId: z.string().uuid(), contractValue: z.number().positive().max(1e15).optional(), billedBefore: z.number().min(0).max(1e15).optional(), locale: z.enum(EXPORT_LOCALES) })).query(({ ctx, input }) => nahedhBilling({ userId: ctx.user.id, ...input })),
    exportNahedhBilling: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportId: z.string().uuid(), contractValue: z.number().positive().max(1e15).optional(), billedBefore: z.number().min(0).max(1e15).optional(), locale: z.enum(EXPORT_LOCALES) })).mutation(({ ctx, input }) => exportNahedhBilling({ userId: ctx.user.id, ...input })),
    // Q-49: an activity's optional English name (every model's definition of the code); project.pmc.manage, audited
    saveActivityEnglishName: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), activityCode: z.string().trim().min(1).max(80), nameEn: z.string().trim().max(255).nullable() })).mutation(({ ctx, input }) => savePmcActivityEnglishName({ userId: ctx.user.id, ...input })),
    saveActivityWeights: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), modelCode: z.string().trim().min(1).max(80), weights: z.array(z.object({ activityDefinitionId: z.string().uuid(), weightPercent: z.number().min(0).max(100) })).min(1).max(500) })).mutation(({ ctx, input }) => savePmcActivityWeights({ userId: ctx.user.id, ...input })),
    statusGrid: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), blockId: z.string().uuid().optional(), from: z.number().int().min(1).optional(), to: z.number().int().min(1).optional() })).query(({ ctx, input }) => getPmcStatusGrid({ userId: ctx.user.id, ...input })),
    statusFactors: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getPmcStatusFactors({ userId: ctx.user.id, ...input })),
    setStatusFactors: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), factors: z.object({ NOT_STARTED: z.number().min(0).max(1), IN_PROGRESS: z.number().min(0).max(1), UNDER_REVIEW: z.number().min(0).max(1), COMPLETE: z.number().min(0).max(1) }).partial() })).mutation(({ ctx, input }) => setPmcStatusFactors({ userId: ctx.user.id, ...input })),
    verificationStatuses: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listPmcVerificationStatuses({ userId: ctx.user.id, ...input })),
    saveVerificationStatuses: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), statuses: z.array(z.object({ code: z.string().trim().min(1).max(80), label: z.string().trim().min(1).max(160), sortOrder: z.number().int().min(0).max(10_000), active: z.boolean(), pending: z.boolean().optional() })).min(1).max(50) })).mutation(({ ctx, input }) => savePmcVerificationStatuses({ userId: ctx.user.id, ...input })),
    inspections: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listPmcInspectionRequests({ userId: ctx.user.id, ...input })),
    createInspection: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), requestCode: z.string().trim().min(1).max(80), activityDefinitionId: z.string().uuid(), unitIds: z.array(z.string().uuid()).min(1).max(500), contractorLabel: z.string().trim().max(255).optional(), consultantLabel: z.string().trim().max(255).optional(), requestedAt: z.date(), notes: z.string().trim().max(5000).optional() })).mutation(({ ctx, input }) => createPmcInspectionRequest({ userId: ctx.user.id, ...input })),
    advanceInspection: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), inspectionRequestId: z.string().uuid(), stepCode: z.enum(PMC_INSPECTION_STEPS), outcome: z.enum(["complete", "rejected"]), nextHolderLabel: z.string().trim().max(255).optional() })).mutation(({ ctx, input }) => advancePmcInspectionStep({ userId: ctx.user.id, ...input })),
    recentProgressSaves: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), limit: z.number().int().min(1).max(200).default(100) })).query(({ ctx, input }) => listRecentProgressSaves({ userId: ctx.user.id, ...input })),
    latestUpdates: pmcScreen("latestUpdates"),
    approvals: pmcScreen("approvals"),
    inspectionFlow: pmcScreen("inspections"),
    activitiesMatrix: pmcScreen("activities"),
    zonesView: pmcScreen("zones"),
    weeklyReport: pmcScreen("weekly"),
    monthlyReport: pmcScreen("monthly"),
    pendingAtVerifier: pmcScreen("pending"),
    stagesView: pmcScreen("stages"),
    programme: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getPmcProgramme({ userId: ctx.user.id, ...input })),
    // Q-63: the progress board (KPI bar, villa counts, each villa's progress and this month's increase); the same PMC read gate as the site map
    progressBoard: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getPmcProgressBoard({ userId: ctx.user.id, ...input })),
    siteMap: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), activityCode: z.string().max(80).optional(), activityCodes: z.array(z.string().max(80)).max(40).optional(), names: z.enum(["ar", "en"]).optional(), language: z.enum(EXPORT_LOCALES).optional() })).query(({ ctx, input }) => getPmcSiteMap({ userId: ctx.user.id, ...input })),
    unitCard: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), unitNumber: z.number().int().min(0), names: z.enum(["ar", "en"]).optional(), language: z.enum(EXPORT_LOCALES).optional() })).query(({ ctx, input }) => getPmcUnitCard({ userId: ctx.user.id, ...input })),
    uploadSitePlan: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), fileName: z.string().trim().min(1).max(255) }).and(z.union([z.object({ base64: z.string().min(1).max(12_000_000) }), z.object({ uploadKey: z.string().min(1).max(1024) })]))).mutation(({ ctx, input }) => uploadPmcSitePlan({ userId: ctx.user.id, ...input })),
    saveUnitGeometries: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), geojson: z.string().min(2).max(8_000_000) })).mutation(({ ctx, input }) => savePmcUnitGeometries({ userId: ctx.user.id, ...input })),
    exportScreen: protectedProcedure.input(pmcScreenInput.extend({ screen: z.enum(PMC_SCREEN_NAMES), locale: z.enum(EXPORT_LOCALES) })).mutation(({ ctx, input }) => exportPmcScreen({ userId: ctx.user.id, ...input })),
    // Q-66 (6): the company's remembered column choices for PMC files — seen and deleted by whoever imports them
    columnProfiles: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listPmcColumnProfiles({ userId: ctx.user.id, ...input })),
    deleteColumnProfile: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), profileId: z.string().uuid() })).mutation(({ ctx, input }) => deletePmcColumnProfile({ userId: ctx.user.id, ...input })),
    analyzeImport: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), kind: z.enum(PMC_IMPORT_KINDS), format: z.enum(["xlsx", "csv"]), base64: z.string().min(1).max(12_000_000) })).mutation(({ ctx, input }) => analyzePmcImport({ userId: ctx.user.id, ...input })),
    confirmImport: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), kind: z.enum(PMC_IMPORT_KINDS), format: z.enum(["xlsx", "csv"]), base64: z.string().min(1).max(12_000_000), approvedHash: z.string().length(64) })).mutation(({ ctx, input }) => confirmPmcImport({ userId: ctx.user.id, ...input })),
    respondInspection: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), inspectionRequestId: z.string().uuid(), responseCode: z.enum(["A", "B", "C", "UR"]) })).mutation(({ ctx, input }) => respondPmcInspection({ userId: ctx.user.id, ...input })),
  }),
  notifications: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getInternalNotificationsForTenant({ userId: ctx.user.id, ...input })),
    acknowledge: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), notificationId: z.string().uuid() })).mutation(({ ctx, input }) => acknowledgeInternalNotification({ userId: ctx.user.id, ...input })),
    emailPreferences: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getEmailNotificationPreferences({ userId: ctx.user.id, ...input })),
    setEmailPreference: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), kind: z.enum(["support_escalation", "approvals_waiting", "daily_digest"]), enabled: z.boolean() })).mutation(({ ctx, input }) => setEmailNotificationPreference({ userId: ctx.user.id, ...input })),
  }),
  controlLinks: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getControlRecordLinksForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), sourceType: z.enum(["risk", "issue", "action", "decision"]), sourceId: z.string().uuid(), targetType: z.enum(["risk", "issue", "action", "decision", "rfi", "ncr"]), targetId: z.string().uuid() })).mutation(({ ctx, input }) => createControlRecordLinkForTenant({ userId: ctx.user.id, ...input })),
  }),
  // Q-81 (4): custom columns of a project's activities — read with project.read; added and deleted with the schedule import's permission, each audited
  customFields: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), entity: z.enum(["activity", "unit"]) })).query(({ ctx, input }) => listCustomFields({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), entity: z.enum(["activity", "unit"]), label: z.string().trim().min(1).max(80), dataType: z.enum(CUSTOM_FIELD_TYPES) })).mutation(({ ctx, input }) => createCustomField({ userId: ctx.user.id, ...input })),
    delete: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), fieldId: z.string().uuid() })).mutation(({ ctx, input }) => deleteCustomField({ userId: ctx.user.id, ...input })),
  }),
  dataImports: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid().optional() })).query(({ ctx, input }) => getDataImportsForTenant({ userId: ctx.user.id, ...input })),
    detail: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), importId: z.string().uuid() })).query(({ ctx, input }) => getDataImportDetailForTenant({ userId: ctx.user.id, ...input })),
    analyze: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), moduleCode: z.enum(["wbs", "budget", "contracts", "materials", "schedule", "openingBalances"]), fileName: z.string().trim().min(1).max(255), sourceFormat: z.enum(["xlsx", "csv", "xer"]), base64: z.string().min(1).max(14_000_000), duplicateMode: z.enum(["create_only", "update_existing", "upsert", "skip_duplicates", "fail_on_duplicate"]).optional(), mappingOverride: z.record(z.string().min(1).max(64), z.string().min(1).max(128)).optional() }).superRefine((value, context) => { if (value.moduleCode === "schedule" && value.sourceFormat !== "xlsx" && value.sourceFormat !== "xer") context.addIssue({ code: "custom", message: "PROJECT_OS_SCHEDULE_FORMAT_INVALID" }); if (value.moduleCode !== "schedule" && value.sourceFormat === "xer") context.addIssue({ code: "custom", message: "PROJECT_OS_IMPORT_FORMAT_INVALID" }); if (value.mappingOverride && Object.keys(value.mappingOverride).length > 6) context.addIssue({ code: "custom", message: "PROJECT_OS_IMPORT_MAPPING_INVALID" }); })).mutation(({ ctx, input }) => createAndAnalyzeDataImport({ userId: ctx.user.id, ...input })),
    // Q-50 batch 2: company templates of column mappings (PMC files and operational ledgers), offered at >= 80% header match, applied only by the person
    templates: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listImportTemplates({ userId: ctx.user.id, ...input })),
    saveTemplate: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), importId: z.string().uuid(), name: z.string().trim().min(2).max(160) })).mutation(({ ctx, input }) => saveImportTemplate({ userId: ctx.user.id, ...input })),
    deleteTemplate: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), templateId: z.string().uuid() })).mutation(({ ctx, input }) => deleteImportTemplate({ userId: ctx.user.id, ...input })),
    reanalyze: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), importId: z.string().uuid(), mappingOverride: z.record(z.string().min(1).max(64), z.string().max(128)) }).refine(value => Object.keys(value.mappingOverride).length <= 12, { message: "PROJECT_OS_IMPORT_MAPPING_INVALID" })).mutation(({ ctx, input }) => requestImportReanalysis({ userId: ctx.user.id, ...input })),
    // Q-50 batch 4: corrections in the preview of a PMC file (a cell by row and field, or a row left out); the full set each time, analysed again in the background
    correct: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), importId: z.string().uuid(), edits: z.object({
      cells: z.array(z.object({ row: z.number().int().min(1).max(1_048_576), field: z.string().min(1).max(64), value: z.string().max(500) })).max(200),
      ignoreRows: z.array(z.number().int().min(1).max(1_048_576)).max(500),
      readRows: z.array(z.number().int().min(1).max(1_048_576)).max(500).optional(),
      // Q-66 (5b): «apply to every cell like it» — one rule per column and value
      replace: z.array(z.object({ field: z.string().min(1).max(64), from: z.string().max(500), to: z.string().max(500) })).max(50).optional(),
    }).refine(value => new Set((value.replace ?? []).map(rule => `${rule.field}\u0000${rule.from.trim()}`)).size === (value.replace ?? []).length && new Set(value.cells.map(cell => `${cell.row}:${cell.field}`)).size === value.cells.length && new Set(value.ignoreRows).size === value.ignoreRows.length && new Set(value.readRows ?? []).size === (value.readRows ?? []).length && !(value.readRows ?? []).some(row => value.ignoreRows.includes(row)), { message: "PROJECT_OS_IMPORT_EDITS_INVALID" }) })).mutation(({ ctx, input }) => requestImportCorrection({ userId: ctx.user.id, ...input })),
    confirm: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), importId: z.string().uuid(), approvedDiffHash: z.string().regex(/^[0-9a-f]{64}$/).optional() })).mutation(({ ctx, input }) => requestImportConfirmation({ userId: ctx.user.id, ...input })),
    // Export → edit → re-import: what the file would change, row by row, before anything is written.
    diff: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), importId: z.string().uuid(), kind: z.enum(["new", "modified", "conflict", "all"]).optional(), offset: z.number().int().min(0).max(10_000_000).optional(), full: z.boolean().optional() })).query(({ ctx, input }) => previewImportDiff({ userId: ctx.user.id, ...input })),
    // Q-66 batch 1: the review grid of a PMC import (every row as the importer read it, a page at a time) — reads only
    grid: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), importId: z.string().uuid(), tab: z.enum(["all", "ready", "corrected", "errors", "ignored"]).optional(), search: z.string().max(200).optional(), offset: z.number().int().min(0).max(10_000_000).optional() })).query(({ ctx, input }) => getImportGrid({ userId: ctx.user.id, ...input })),
    // Q-66 batch 1 (8): the cleaned copy (xlsx in the grid's colours, with notes) as a signed link
    gridDownload: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), importId: z.string().uuid(), language: z.enum(INTERFACE_LANGUAGES) })).mutation(({ ctx, input }) => downloadCleanedImport({ userId: ctx.user.id, ...input })),
    // Q-81 (3): a confirmed import edited in its grid, saved as a NEW attempt of the same kind (analysed, compared and confirmed like any file)
    createVersion: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), importId: z.string().uuid(), edits: z.object({
      cells: z.array(z.object({ index: z.number().int().min(0), field: z.string().min(1).max(100), value: z.string().max(2000) })).max(MAX_VERSION_EDITS),
      removeRows: z.array(z.number().int().min(0)).max(MAX_VERSION_EDITS),
      addRows: z.array(z.record(z.string().max(100), z.string().max(2000))).max(MAX_VERSION_EDITS),
    }) })).mutation(({ ctx, input }) => createImportVersion({ userId: ctx.user.id, ...input })),
    // The blank import template of a module, generated from the importer's own field table.
    template: protectedProcedure.input(z.object({ moduleCode: z.union([importModuleSchema, z.enum(LEDGER_MODULES)]), locale: z.enum(EXPORT_LOCALES) })).mutation(({ input }) => buildImportTemplateForUser(input)),
    // Q-51 batch 1: «كراسة بيانات المشروع» — the whole project in one workbook, built from the importers' own field tables (server/domain/projectWorkbook.ts)
    projectWorkbook: protectedProcedure.input(z.object({ locale: z.enum(EXPORT_LOCALES) })).mutation(async ({ input }) => { const file = await buildProjectWorkbook(input); return { fileName: file.fileName, contentType: file.contentType, base64: file.bytes.toString("base64") }; }),
    // Q-51 batch 2a: the workbook's PMC sheets applied in order, one transaction per sheet (server/projectWorkbookImport.ts); the PMC importer's permission
    // Q-51 batch 3: the workbook pre-filled with the project's models, units and activities (the PMC importer's permission)
    projectWorkbookFilled: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), locale: z.enum(EXPORT_LOCALES) })).mutation(({ ctx, input }) => exportFilledProjectWorkbook({ userId: ctx.user.id, ...input })),
    projectWorkbookPreview: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), fileBase64: z.string().min(1).max(4_200_000) })).mutation(({ ctx, input }) => previewProjectWorkbook({ userId: ctx.user.id, ...input })),
    projectWorkbookApply: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), fileBase64: z.string().min(1).max(4_200_000), approvedHash: z.string().regex(/^[0-9a-f]{64}$/) })).mutation(({ ctx, input }) => applyProjectWorkbook({ userId: ctx.user.id, ...input })),
    // Direct upload (work order 6): the file goes browser → Storage by a signed URL, and is analysed / imported by a job the screen polls.
    createUpload: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), moduleCode: uploadModuleSchema, fileName: z.string().trim().min(1).max(255), sourceFormat: z.enum(["xlsx", "csv", "xer"]), context: importContextSchema.optional() }).superRefine(importFormatRule)).mutation(({ ctx, input }) => createImportUpload({ userId: ctx.user.id, ...input })),
    registerUpload: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), moduleCode: uploadModuleSchema, fileName: z.string().trim().min(1).max(255), sourceFormat: z.enum(["xlsx", "csv", "xer"]), uploadKey: z.string().min(1).max(1024), context: importContextSchema.optional(), duplicateMode: importDuplicateModeSchema.optional(), mappingOverride: z.record(z.string().min(1).max(64), z.string().min(1).max(128)).refine(value => Object.keys(value).length <= 6, { message: "PROJECT_OS_IMPORT_MAPPING_INVALID" }).optional() }).superRefine(importFormatRule)).mutation(({ ctx, input }) => registerImportUpload({ userId: ctx.user.id, ...input })),
    progress: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), importId: z.string().uuid() })).query(({ ctx, input }) => getImportProgress({ userId: ctx.user.id, ...input })),
    // The import log lists attempts. An attempt that wrote nothing can be deleted; a confirmed import can be rolled back by a project manager (only what it created).
    discard: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), importId: z.string().uuid() })).mutation(({ ctx, input }) => discardImportAttempt({ userId: ctx.user.id, ...input })),
    rollback: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), importId: z.string().uuid() })).mutation(({ ctx, input }) => rollbackImport({ userId: ctx.user.id, ...input })),
    // Q-81 (2): what the undo would delete (or why it cannot), run inside a transaction that is rolled back — nothing is kept, no audit row
    rollbackPreview: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), importId: z.string().uuid() })).mutation(({ ctx, input }) => previewImportRollback({ userId: ctx.user.id, ...input })),
    export: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), moduleCode: z.enum(["wbs", "budget", "activities", "contracts", "materials", ...LEDGER_MODULES]), format: z.enum(["xlsx", "csv"]), locale: z.enum(EXPORT_LOCALES) })).mutation(({ ctx, input }) => exportProjectData({ userId: ctx.user.id, ...input })),
  }),
  // Q-59 (3): the project's quick search (Ctrl+K) — each source through its own screen's gate (server/quickSearch.ts)
  search: router({
    quick: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), query: z.string().trim().min(1).max(80) })).query(({ ctx, input }) => quickSearch({ userId: ctx.user.id, ...input })),
  }),
  // Work order 22: the site ↔ the consultant ↔ the monthly report (server/pmcSiteService.ts, server/consultantImport.ts, server/wo22Exports.ts)
  pmcSite: router({
    saveMonthlyPlan: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), text: z.string().min(1).max(30_000) })).mutation(({ ctx, input }) => saveProjectMonthlyPlan({ userId: ctx.user.id, ...input })),
    activities: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listSiteActivities({ userId: ctx.user.id, ...input })),
    catalog: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listCatalogActivities({ userId: ctx.user.id, ...input })),
    confirmLinks: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), links: z.array(z.object({ siteActivityId: z.string().uuid(), activityCodes: z.array(z.string().min(1).max(80)).max(20) })).min(1).max(500) })).mutation(({ ctx, input }) => confirmSiteActivityLinks({ userId: ctx.user.id, ...input })),
    consultantColumns: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listConsultantColumns({ userId: ctx.user.id, ...input })),
    linkConsultantColumns: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), links: z.array(z.object({ columnId: z.string().uuid(), activityCode: z.string().min(1).max(80).nullable() })).min(1).max(500) })).mutation(({ ctx, input }) => linkConsultantColumns({ userId: ctx.user.id, ...input })),
    // one entry for several villas: a list, a range «268-272», or a whole block; refused before anything is written when anything is wrong
    update: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), siteActivityId: z.string().uuid(), villas: z.array(z.string().trim().min(1).max(40)).max(500).optional(), range: z.string().trim().max(40).optional(), blockCode: z.string().trim().max(80).optional(), status: z.enum(["NOT_STARTED", "IN_PROGRESS", "DONE", "INSPECTION_REQUESTED", "QC_APPROVED"]), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })).mutation(({ ctx, input }) => updateSiteStatus({ userId: ctx.user.id, ...input })),
    history: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), unitId: z.string().uuid(), siteActivityId: z.string().uuid() })).query(({ ctx, input }) => siteCellHistory({ userId: ctx.user.id, ...input })),
    percentages: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => pmcSourcePercentages({ userId: ctx.user.id, ...input })),
    // D-6: the three percentages of every project this person may read PMC on (company and portfolio levels)
    percentagesByProject: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => pmcSourcePercentagesByProject({ userId: ctx.user.id, ...input })),
    comparison: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), kind: z.enum(["site_done_not_received", "received_not_done"]).optional(), zone: z.string().max(80).optional(), block: z.string().max(255).optional(), section: z.string().max(255).optional(), villa: z.string().max(40).optional(), minAgeDays: z.number().int().min(0).max(10_000).optional(), offset: z.number().int().min(0).max(1_000_000).optional(), limit: z.number().int().min(1).max(2000).optional() })).query(({ ctx, input }) => pmcComparison({ userId: ctx.user.id, ...input })),
    saveNote: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), unitId: z.string().uuid(), activityCode: z.string().min(1).max(80), note: z.string().max(2000) })).mutation(({ ctx, input }) => savePmcCellNote({ userId: ctx.user.id, ...input })),
    act: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), action: z.enum(["create_inspection", "update_site"]), items: z.array(z.object({ unitId: z.string().uuid(), activityCode: z.string().min(1).max(80) })).min(1).max(2000), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() })).mutation(({ ctx, input }) => actOnDifferences({ userId: ctx.user.id, ...input })),
    // owner's order 14-12 («ناهض»): required × confirmed delivered × remaining for every villa × item, delivery apart from execution
    delivery: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), villa: z.string().max(40).optional(), block: z.string().max(255).optional(), item: z.string().max(120).optional(), remainingOnly: z.boolean().optional(), changedOnly: z.boolean().optional(), offset: z.number().int().min(0).optional(), limit: z.number().int().min(1).max(2000).optional() })).query(({ ctx, input }) => pmcDeliveryComparison({ userId: ctx.user.id, ...input })),
    exportDelivery: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), villa: z.string().max(40).optional(), block: z.string().max(255).optional(), item: z.string().max(120).optional(), remainingOnly: z.boolean().optional(), changedOnly: z.boolean().optional(), language: z.enum(["ar", "en", "ur"]).optional() })).mutation(({ ctx, input }) => exportDeliveryWorkbook({ userId: ctx.user.id, ...input })),
    exportComparison: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), language: z.enum(["ar", "en", "ur"]).optional() })).mutation(({ ctx, input }) => exportComparisonWorkbook({ userId: ctx.user.id, ...input })),
    exportMonthlyReport: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), source: z.enum(["site", "monthly"]).optional(), reportDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() })).mutation(({ ctx, input }) => exportMonthlyReportWorkbook({ userId: ctx.user.id, ...input })),
    canSeeFinancials: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => canSeeFinancials({ userId: ctx.user.id, ...input })),
    earnedValue: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => pmcEarnedValue({ userId: ctx.user.id, ...input })),
    curve: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => pmcSiteCurve({ userId: ctx.user.id, ...input })),
  }),
  // Smart import («ارفع أي ملف»): the original goes to Storage, the platform works out what it is, the person corrects and approves, the existing importer takes over.
  smartImport: router({
    createUpload: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), fileName: z.string().trim().min(1).max(255) })).mutation(({ ctx, input }) => createSmartUpload({ userId: ctx.user.id, ...input })),
    analyze: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), uploadKey: z.string().min(1).max(1024), fileName: z.string().trim().min(1).max(255), sheet: z.string().max(160).optional(), kind: smartKindSchema.optional(), forced: smartForcedSchema.optional(), useAi: z.boolean().optional() })).mutation(({ ctx, input }) => analyzeSmartUpload({ userId: ctx.user.id, ...input })),
    confirm: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), uploadKey: z.string().min(1).max(1024), fileName: z.string().trim().min(1).max(255), kind: smartKindSchema, sheet: z.string().max(160).optional(), forced: smartForcedSchema, approvedHash: z.string().regex(/^[0-9a-f]{64}$/).optional(), profileName: z.string().trim().min(1).max(160).optional(), profileId: z.string().uuid().nullable().optional(), duplicateMode: importDuplicateModeSchema.optional() })).mutation(({ ctx, input }) => confirmSmartImport({ userId: ctx.user.id, ...input })),
    // Q-66 (I68): the review table of a P6 file from the P6 card, before it is confirmed (reads the upload again; writes nothing)
    p6Grid: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), uploadKey: z.string().min(1).max(1024), search: z.string().max(200).optional(), offset: z.number().int().min(0).max(1_000_000).optional(), sort: z.object({ key: z.enum(P6_GRID_SORT_KEYS), direction: z.enum(["asc", "desc"]) }).strict().optional() })).query(({ ctx, input }) => p6ImportGrid({ userId: ctx.user.id, ...input })),
    profiles: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listImportProfiles({ userId: ctx.user.id, ...input })),
    source: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), entityId: z.string().uuid().optional(), importId: z.string().uuid().optional() }).refine(value => Boolean(value.entityId || value.importId), { message: "PROJECT_OS_IMPORT_NOT_FOUND" })).query(({ ctx, input }) => getImportSourceLink({ userId: ctx.user.id, ...input })),
  }),
  licensing: router({
    catalog: protectedProcedure.query(({ ctx }) => getCommercialCatalogForAdministrator({ userId: ctx.user.id })),
    tenantLicense: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getTenantLicenseForManager({ userId: ctx.user.id, ...input })),
    provision: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), planCode: z.string().trim().min(3).max(80), status: z.enum(["trialing", "active", "past_due", "suspended", "cancelled", "expired", "grace_period"]), seats: z.number().int().min(1).max(100000), priceAmount: z.number().min(0).optional(), discountAmount: z.number().min(0).optional(), startsAt: z.date().optional(), endsAt: z.date().optional(), trialEndsAt: z.date().optional(), graceEndsAt: z.date().optional(), manualActivation: z.boolean() })).mutation(({ ctx, input }) => provisionTenantLicense({ actorUserId: ctx.user.id, ...input })),
    transition: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), licenseId: z.string().uuid(), nextStatus: z.enum(["trialing", "active", "past_due", "suspended", "cancelled", "expired", "grace_period"]) })).mutation(({ ctx, input }) => transitionTenantLicenseStatus({ actorUserId: ctx.user.id, ...input })),
    setFeatureOverride: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), licenseId: z.string().uuid(), featureCode: z.string().trim().min(3).max(120), active: z.boolean(), limitValue: z.number().int().min(0).optional() })).mutation(({ ctx, input }) => setTenantLicenseFeatureOverride({ actorUserId: ctx.user.id, ...input })),
  }),
  platform: router({
    overview: protectedProcedure.query(({ ctx }) => getPlatformOverview({ userId: ctx.user.id })),
  }),
  // D126-ZERO: the Zero Data Entry trial (server/zeroDataEntry.ts): a daily report file read in memory and shown, nothing written; export only once paid
  zeroDataEntry: router({
    access: protectedProcedure.query(({ ctx }) => zeroDataEntryAccess({ userId: ctx.user.id })),
    preview: ownFile("ZERO_DATA_ENTRY").input(zeroDataEntryFileInput).mutation(({ ctx, input }) => previewZeroDataEntry({ userId: ctx.user.id, ...input })),
    export: ownFile("ZERO_DATA_ENTRY").input(zeroDataEntryFileInput.extend({ language: z.enum(["ar", "en", "ur"]).optional(), template: z.literal("money").optional() })).mutation(({ ctx, input }) => exportZeroDataEntry({ userId: ctx.user.id, ...input })),
    // the e-invoice month checker (server/zatcaTry.ts): the buyer's own ZATCA XML files, read in memory, nothing kept; a free try, not on sale
    xmlSampleMonth: protectedProcedure.mutation(async () => (await import("./zatcaSample")).sampleMonth()),
    xmlMonth: ownFile("ZDE_XML").input(z.object({ files: z.array(zeroDataEntryFileInput).min(1).max(200) }).strict()).mutation(async ({ ctx, input }) => (await import("./zatcaTry")).xmlMonthOf({ userId: ctx.user.id, ...input })),
  }),
  // D127-COLLECT: the Collections Agent: invoices and claims read in memory and planned, nothing written, nothing sent; export only once paid
  collections: router({
    access: protectedProcedure.query(({ ctx }) => collectionsAccess({ userId: ctx.user.id })),
    start: ownFile("COLLECTIONS").input(z.object({ lines: z.number().int().min(1).max(20000) }).strict()).mutation(({ ctx, input }) => startCollections({ userId: ctx.user.id, ...input })),
    preview: ownFile("COLLECTIONS").input(collectionsInput).mutation(({ ctx, input }) => previewCollections({ userId: ctx.user.id, ...input })),
    export: ownFile("COLLECTIONS").input(collectionsInput.extend({ language: z.enum(["ar", "en", "ur"]).optional() })).mutation(({ ctx, input }) => exportCollections({ userId: ctx.user.id, ...input })),
  }),
  selfService: router({
    plans: protectedProcedure.query(() => getPublicCommercialPlans()),
    signup: protectedProcedure.input(z.object({ legalName: z.string().trim().min(2, { message: "PROJECT_OS_FIELD_REQUIRED" }).max(255), slug: z.string().trim().min(SLUG_MIN_LENGTH, { message: "PROJECT_OS_WORKSPACE_SLUG_TOO_SHORT" }).max(SLUG_MAX_LENGTH, { message: "PROJECT_OS_WORKSPACE_SLUG_TOO_LONG" }).regex(SLUG_RULE, { message: "PROJECT_OS_WORKSPACE_SLUG_FORMAT" }), planCode: z.string().trim().min(3).max(80), seats: z.number().int().min(1).max(100000) })).mutation(async ({ ctx, input }) => { await assertMayCreateCompany(ctx.user.id); return createSelfServiceTenant({ userId: ctx.user.id, ...input }); }),
  }),
  billing: router({
    register: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getTenantBillingForManager({ userId: ctx.user.id, ...input })),
    issueInvoice: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), subscriptionId: z.string().uuid(), subtotalAmount: z.number().finite().min(0), sellerName: z.string().trim().min(2).max(255), sellerTaxNumber: z.string().trim().min(2).max(80), buyerName: z.string().trim().min(2).max(255), buyerTaxNumber: z.string().trim().min(2).max(80), currency: riyalCurrency().optional() })).mutation(({ ctx, input }) => issueTenantInvoice({ userId: ctx.user.id, ...input })),
    createPayment: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), subscriptionId: z.string().uuid(), provider: z.enum(["manual", "mock"]), operation: z.enum(["create", "renew", "cancel", "refund"]), amount: z.number().finite().min(0), currency: riyalCurrency().optional(), invoiceId: z.string().uuid().optional() })).mutation(({ ctx, input }) => createTenantPayment({ userId: ctx.user.id, ...input })),
    confirmManualPayment: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), paymentId: z.string().uuid() })).mutation(({ ctx, input }) => confirmManualTenantPayment({ actorUserId: ctx.user.id, ...input })),
  }),
  support: router({
    tickets: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => listSupportTicketsForTenant({ userId: ctx.user.id, ...input })),
    ticket: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), ticketId: z.string().uuid() })).query(({ ctx, input }) => getSupportTicketForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), subject: z.string().trim().min(3).max(255), category: z.enum(["technical", "billing", "account", "general"]), priority: z.enum(["low", "normal", "high", "urgent"]), body: z.string().trim().min(3).max(8000), tags: z.array(z.string().trim().min(1).max(40).regex(/^[a-zA-Z0-9:_-]+$/)).max(10).optional() })).mutation(({ ctx, input }) => createSupportTicketForTenant({ userId: ctx.user.id, ...input })),
    reply: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), ticketId: z.string().uuid(), body: z.string().trim().min(3).max(8000) })).mutation(({ ctx, input }) => replyToSupportTicket({ userId: ctx.user.id, ...input })),
    transition: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), ticketId: z.string().uuid(), status: z.enum(["open", "waiting_customer", "in_progress", "resolved", "closed"]), escalationStatus: z.enum(["none", "requested", "escalated"]).optional(), ownerUserId: z.number().int().positive().nullable().optional(), tags: z.array(z.string().trim().min(1).max(40).regex(/^[a-zA-Z0-9:_-]+$/)).max(10).optional() })).mutation(({ ctx, input }) => transitionSupportTicket({ userId: ctx.user.id, ...input })),
    claim: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), ticketId: z.string().uuid() })).mutation(({ ctx, input }) => claimSupportTicket({ userId: ctx.user.id, ...input })),
    knowledge: router({
      list: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => listKnowledgeArticlesForTenant({ userId: ctx.user.id, ...input })),
      sources: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => listApprovedSupportSourceDocuments({ userId: ctx.user.id, ...input })),
      create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), sourceDocumentId: z.string().uuid(), title: z.string().trim().min(3).max(255), content: z.string().trim().min(3).max(12000), publish: z.boolean() })).mutation(({ ctx, input }) => createKnowledgeArticleForTenant({ userId: ctx.user.id, ...input })),
    }),
  }),
  masterPlanVision: masterPlanVisionRouter,
  masterPlans: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getMasterPlansForTenant({ userId: ctx.user.id, ...input })),
    visualizationRules: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getMasterPlanVisualizationRulesForTenant({ userId: ctx.user.id, ...input })),
    setVersionGeometry: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), masterPlanVersionId: z.string().uuid(), rotationDegrees: z.number().finite().min(-360).max(360), mapWidthMeters: z.number().finite().positive().max(100000).nullable().optional(), mapHeightMeters: z.number().finite().positive().max(100000).nullable().optional() })).mutation(({ ctx, input }) => setMasterPlanVersionGeometry({ userId: ctx.user.id, ...input })),
    updateEntityLayout: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), entityId: z.string().uuid(), parentEntityId: z.string().uuid().nullable().optional(), geometry: z.object({ x: z.number().finite(), y: z.number().finite(), width: z.number().finite(), height: z.number().finite() }).optional() })).mutation(({ ctx, input }) => updateMasterPlanEntityLayout({ userId: ctx.user.id, ...input })),
    setSnapshotSharing: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), snapshotId: z.string().uuid(), shared: z.boolean() })).mutation(({ ctx, input }) => setMasterPlanSnapshotSharing({ userId: ctx.user.id, ...input })),
    saveVisualizationRule: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() }).and(masterPlanVisualizationRuleSchema)).mutation(({ ctx, input }) => saveMasterPlanVisualizationRuleForTenant({ userId: ctx.user.id, ...input })),
    listSnapshots: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), masterPlanVersionId: z.string().uuid().optional() })).query(({ ctx, input }) => getMasterPlanSnapshotsForTenant({ userId: ctx.user.id, ...input })),
    createSnapshot: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), masterPlanVersionId: z.string().uuid(), label: z.string().trim().min(1).max(160), metric: z.enum(["progress", "status", "cost", "risk", "quality", "hse", "production", "custom"]), filters: z.object({ status: z.array(z.enum(["not_started", "in_progress", "completed", "blocked"])).max(4).optional(), entityTypes: z.array(z.enum(["block", "building", "zone", "unit", "area"])).max(5).optional(), codes: z.array(z.string().trim().min(1).max(120)).max(100).optional(), search: z.string().trim().max(120).optional(), wbsItemId: z.string().uuid().optional(), activityId: z.string().uuid().optional() }).strict(), viewport: z.object({ x: z.number().finite().min(-30).max(30), y: z.number().finite().min(-30).max(30), zoom: z.number().finite().min(0.25).max(10) }).strict(), layers: z.array(z.string().trim().min(1).max(80)).max(20) })).mutation(({ ctx, input }) => createMasterPlanSnapshotForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), code: z.string().trim().min(1).max(80), title: z.string().trim().min(1).max(255), description: z.string().trim().max(5000).optional(), sourceFileName: z.string().trim().min(1).max(255).optional(), sourceMimeType: z.string().trim().min(1).max(120).optional(), sourceContentBase64: z.string().min(4).max(14_000_000).optional() })).mutation(({ ctx, input }) => createMasterPlanForTenant({ userId: ctx.user.id, ...input })),
    createVersion: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), masterPlanId: z.string().uuid(), versionKind: z.enum(["revision", "updated"]), description: z.string().trim().max(5000).optional(), changeSummary: z.string().trim().max(5000).optional(), sourceFileName: z.string().trim().min(1).max(255).optional(), sourceMimeType: z.string().trim().min(1).max(120).optional(), sourceContentBase64: z.string().min(4).max(14_000_000).optional() })).mutation(({ ctx, input }) => createMasterPlanVersionForTenant({ userId: ctx.user.id, ...input })),
    createSpatialEntity: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), masterPlanVersionId: z.string().uuid(), parentEntityId: z.string().uuid().optional(), code: z.string().trim().min(1).max(120), name: z.string().trim().min(1).max(255), entityType: z.enum(["block", "building", "zone", "unit", "area"]), geometry: z.object({ x: z.number().finite(), y: z.number().finite(), width: z.number().finite(), height: z.number().finite() }), status: z.enum(["not_started", "in_progress", "completed", "blocked"]), progressPercent: z.number().min(0).max(100), plannedValue: z.number().min(0).optional(), actualValue: z.number().min(0).optional(), forecastValue: z.number().min(0).optional(), wbsItemId: z.string().uuid().optional(), activityId: z.string().uuid().optional() })).mutation(({ ctx, input }) => createMasterPlanSpatialEntityForTenant({ userId: ctx.user.id, ...input })),
    applyExcelMapping: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), masterPlanVersionId: z.string().uuid(), format: z.enum(["xlsx", "csv"]), base64: z.string().min(1).max(14_000_000) })).mutation(({ ctx, input }) => applyMasterPlanMappingFile({ userId: ctx.user.id, ...input })),
    importSpatialEntities: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), masterPlanVersionId: z.string().uuid(), format: z.enum(["xlsx", "csv"]), base64: z.string().min(1).max(14_000_000) })).mutation(({ ctx, input }) => importMasterPlanSpatialEntitiesFromFile({ userId: ctx.user.id, ...input })),
    // Saved drawing layout (G-189): the polygons of a version's drawing, the links a person confirmed from a polygon to a unit, and the drawing file's versions.
    drawingLayout: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), masterPlanVersionId: z.string().uuid() })).query(({ ctx, input }) => getMasterPlanDrawingLayout({ userId: ctx.user.id, ...input })),
    drawingVersions: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), masterPlanVersionId: z.string().uuid() })).query(({ ctx, input }) => listMasterPlanDrawingVersions({ userId: ctx.user.id, ...input })),
    saveDrawingLayout: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), masterPlanVersionId: z.string().uuid(), polygons: z.array(z.object({ id: z.string().uuid().optional(), ref: z.string().min(1).max(80), label: z.string().max(120), points: z.array(z.object({ x: z.number().finite(), y: z.number().finite() })).min(3).max(1000) })).max(5000), background: z.object({ width: z.number().int().min(1).max(20000), height: z.number().int().min(1).max(20000), page: z.number().int().min(1).max(10000) }).nullable().optional() })).mutation(({ ctx, input }) => saveMasterPlanDrawingLayout({ userId: ctx.user.id, ...input })),
    // Q-7: the two-point calibration (two points of the drawing and the real distance between them in metres).
    saveDrawingCalibration: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), masterPlanVersionId: z.string().uuid(), calibration: z.object({ a: z.object({ x: z.number().finite(), y: z.number().finite() }), b: z.object({ x: z.number().finite(), y: z.number().finite() }), meters: z.number().finite() }) })).mutation(({ ctx, input }) => saveMasterPlanDrawingCalibration({ userId: ctx.user.id, ...input })),
    // Q-62: the units a drawing is linked to — the version's own, or the project's PMC villas when the version has none
    drawingUnits: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), masterPlanVersionId: z.string().uuid() })).query(({ ctx, input }) => listMasterPlanDrawingUnits({ userId: ctx.user.id, ...input })),
    // Q-93: the BOQ on the master plan — planned, executed, approved and invoiced per villa, per block and for the project
    boqByVilla: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getBoqVillaRollup({ userId: ctx.user.id, ...input })),
    // owner's order 07-12 13:02: the board's map — the plan version, its units and its layout in one request
    siteDrawing: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getSiteMapDrawing({ userId: ctx.user.id, ...input })),
    linkDrawingUnit: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), masterPlanVersionId: z.string().uuid(), polygonId: z.string().uuid(), entityId: z.string().uuid().optional(), pmcUnitId: z.string().uuid().optional() }).refine(value => (value.entityId === undefined) !== (value.pmcUnitId === undefined), { message: "PROJECT_OS_MASTER_PLAN_UNIT_NOT_FOUND" })).mutation(({ ctx, input }) => linkMasterPlanDrawingUnit({ userId: ctx.user.id, ...input })),
    unlinkDrawingUnit: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), masterPlanVersionId: z.string().uuid(), polygonId: z.string().uuid() })).mutation(({ ctx, input }) => unlinkMasterPlanDrawingUnit({ userId: ctx.user.id, ...input })),
    // 15:45 (3): the drawing screen's save — new file, shapes and links in ONE transaction (masterPlanDrawing.ts saveMasterPlanDrawing)
    saveDrawing: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), masterPlanVersionId: z.string().uuid(), uploadKey: z.string().min(1).max(1024).optional(), fileName: z.string().trim().min(1).max(255).optional(), polygons: z.array(z.object({ ref: z.string().min(1).max(80), label: z.string().max(120), points: z.array(z.object({ x: z.number().finite(), y: z.number().finite() })).min(3).max(1000) })).max(5000), background: z.object({ width: z.number().int().min(1).max(20000), height: z.number().int().min(1).max(20000), page: z.number().int().min(1).max(10000) }).nullable().optional(), links: z.array(z.object({ ref: z.string().min(1).max(80), unitId: z.string().uuid() })).max(5000) })).mutation(({ ctx, input }) => saveMasterPlanDrawing({ userId: ctx.user.id, ...input })),
    uploadDrawingVersion: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), masterPlanVersionId: z.string().uuid(), uploadKey: z.string().min(1).max(1024), fileName: z.string().trim().min(1).max(255) })).mutation(({ ctx, input }) => uploadMasterPlanDrawingVersion({ userId: ctx.user.id, ...input })),
  }),
  tenantData: router({
    preview: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => previewTenantData({ userId: ctx.user.id, ...input })),
    requestDeletion: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).mutation(({ ctx, input }) => requestTenantDeletion({ userId: ctx.user.id, ...input })),
    confirmDeletion: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), confirmationToken: z.string().min(20).max(2000), typedName: z.string().min(1).max(255), understandsItCannotBeUndone: z.literal(true) })).mutation(({ ctx, input }) => confirmTenantDeletion({ userId: ctx.user.id, tenantId: input.tenantId, confirmationToken: input.confirmationToken, typedName: input.typedName })),
  }),
  tenant: router({
    mine: protectedProcedure.query(({ ctx }) => listTenantsForUser(ctx.user.id)),
    administration: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getTenantAdministration({ userId: ctx.user.id, ...input })),
    // D-81: the company's own choice to require two-step verification of its members (off by default; tenant.manage only)
    // Q-12 part 1: the «My companies» screen reads and edits a company's own details (tenant.manage; server/companyProfile.ts)
    profile: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getCompanyProfile({ userId: ctx.user.id, ...input })),
    updateProfile: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), legalName: z.string().trim().min(2, { message: "PROJECT_OS_FIELD_REQUIRED" }).max(255), defaultLocale: z.enum(["ar", "en"]), logo: z.object({ uploadKey: z.string().min(1).max(1024) }).strict().nullable().optional() })).mutation(({ ctx, input }) => updateCompanyProfile({ userId: ctx.user.id, ...input })),
    createLogoUpload: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), fileName: z.string().trim().min(1).max(255), contentType: z.string().trim().min(3).max(120) })).mutation(({ ctx, input }) => createCompanyLogoUpload({ userId: ctx.user.id, ...input })),
    securitySettings: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getCompanySecurity({ userId: ctx.user.id, ...input })),
    setRequireTwoStep: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), requireTwoStep: z.boolean() })).mutation(({ ctx, input }) => setCompanyRequireTwoStep({ userId: ctx.user.id, ...input })),
    roleTemplateRemovals: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), status: z.enum(["pending", "approved", "declined"]).optional() })).query(({ ctx, input }) => getRoleTemplateRemovals({ userId: ctx.user.id, ...input })),
    decideRoleTemplateRemovals: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), ids: z.array(z.string().uuid()).min(1).max(50), decision: z.enum(["approve", "decline"]) })).mutation(({ ctx, input }) => decideRoleTemplateRemovals({ userId: ctx.user.id, ...input })),
    findAssignableUser: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), email: z.string().trim().email().max(320) })).query(({ ctx, input }) => findAssignableTenantUser({ userId: ctx.user.id, ...input })),
    createRole: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), code: z.string().trim().min(3).max(80).regex(/^[A-Za-z0-9_ -]+$/), name: z.string().trim().min(2).max(160), productCode: z.enum(productCodes), permissionCodes: z.array(z.string().trim().min(3).max(120)).min(1).max(30) })).mutation(({ ctx, input }) => createTenantRole({ actorUserId: ctx.user.id, ...input })),
    updateRole: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), roleId: z.string().uuid(), name: z.string().trim().min(2).max(160), permissionCodes: z.array(z.string().trim().min(3).max(120)).min(1).max(30) })).mutation(({ ctx, input }) => updateTenantRole({ actorUserId: ctx.user.id, ...input })),
    createInvitation: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), email: z.string().trim().email().max(320), roleId: z.string().uuid(), scopeType: z.enum(["company", "portfolio", "program", "project"]), scopeId: z.string().uuid().optional() })).mutation(({ ctx, input }) => createMembershipInvitation({ actorUserId: ctx.user.id, ...input })),
    // Q-79: add a member with an account that works now (the production site sends no e-mail): a temporary password, shown once to the manager
    createMemberWithPassword: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), email: z.string().trim().email().max(320), roleId: z.string().uuid(), scopeType: z.enum(["company", "portfolio", "program", "project"]), scopeId: z.string().uuid().optional(), password: z.string().min(10).max(72).optional() })).mutation(({ ctx, input }) => createMemberWithPassword({ actorUserId: ctx.user.id, ...input }, adminUserProvider())),
    resetMemberTemporaryPassword: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), membershipId: z.string().uuid(), password: z.string().min(10).max(72).optional() })).mutation(({ ctx, input }) => resetMemberTemporaryPassword({ actorUserId: ctx.user.id, ...input }, adminUserProvider())),
    // A pending invitation whose mail never arrived: the link is replaced (the old one stops working) and the mail is sent again, by whoever may invite this person here
    resendInvitation: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), invitationId: z.string().uuid() })).mutation(({ ctx, input }) => resendMembershipInvitation({ actorUserId: ctx.user.id, ...input })),
    revokeInvitation: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), invitationId: z.string().uuid() })).mutation(({ ctx, input }) => revokeMembershipInvitation({ actorUserId: ctx.user.id, ...input })),
    acceptInvitation: protectedProcedure.input(z.object({ inviteToken: z.string().min(32).max(256) })).mutation(({ ctx, input }) => acceptMembershipInvitation({ userId: ctx.user.id, ...input })),
    assignMembershipRole: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), membershipId: z.string().uuid(), roleId: z.string().uuid(), scopeType: z.enum(["company", "portfolio", "program", "project"]), scopeId: z.string().uuid().optional() })).mutation(({ ctx, input }) => assignTenantMembershipRole({ actorUserId: ctx.user.id, ...input })),
    revokeMembershipRole: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), assignmentId: z.string().uuid() })).mutation(({ ctx, input }) => revokeTenantMembershipRole({ actorUserId: ctx.user.id, ...input })),
    transitionMembershipStatus: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), membershipId: z.string().uuid(), nextStatus: z.enum(["active", "suspended"]) })).mutation(({ ctx, input }) => transitionTenantMembershipStatus({ actorUserId: ctx.user.id, ...input })),
    assignMember: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), targetUserId: z.number().int().positive(), roleId: z.string().uuid(), scopeType: z.enum(["company", "portfolio", "program", "project"]), scopeId: z.string().uuid().optional() })).mutation(({ ctx, input }) => assignTenantMember({ actorUserId: ctx.user.id, ...input })),
    create: protectedProcedure
      .input(z.object({
        legalName: z.string().trim().min(2).max(255),
        slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(120),
        packageCode: z.enum(["EXECUTIVE", "PMO", "PROJECT", "EXECUTIVE + PMO", "PMO + PROJECT", "EXECUTIVE + PROJECT", "ALL-IN-ONE"]),
      }))
      .mutation(async ({ ctx, input }) => { await assertMayCreateCompany(ctx.user.id); return createTenantForUser({ ...input, userId: ctx.user.id }); }),
  }),
  controls: router({
    calculateEvm: protectedProcedure
      .input(z.object({
        pv: z.number().finite().nonnegative(),
        ev: z.number().finite().nonnegative(),
        ac: z.number().finite().nonnegative(),
        bac: z.number().finite().nonnegative(),
        eacMethod: z.enum(["bac_over_cpi", "ac_plus_remaining", "ac_plus_remaining_over_cpi_spi", "manual"]),
        manualEac: z.number().finite().nonnegative().optional(),
      }))
      // a figure the rules refuse (EV above BAC, a zero CPI for a method that divides by it) is the person's input to fix, not a server fault: a BAD_REQUEST with a reason they can read
      .query(({ input }) => {
        try { return calculateEvm(input); } catch (error) {
          if (!(error instanceof RangeError)) throw error;
          throw new TRPCError({ code: "BAD_REQUEST", message: /EV cannot exceed BAC/.test(error.message) ? "PROJECT_OS_EVM_EV_EXCEEDS_BAC" : /CPI and SPI/.test(error.message) ? "PROJECT_OS_EVM_CPI_SPI_NOT_POSITIVE" : /CPI must be/.test(error.message) ? "PROJECT_OS_EVM_CPI_NOT_POSITIVE" : "PROJECT_OS_EVM_INVALID" });
        }
      }),
    saveEvmSnapshot: protectedProcedure
      .input(z.object({
        tenantId: z.string().uuid(), projectId: z.string().uuid(), periodAt: z.date(),
        pv: z.number().finite().nonnegative(), ev: z.number().finite().nonnegative(), ac: z.number().finite().nonnegative(), bac: z.number().finite().nonnegative(),
        eacMethod: z.enum(["bac_over_cpi", "ac_plus_remaining", "ac_plus_remaining_over_cpi_spi", "manual"]), manualEac: z.number().finite().nonnegative().optional(),
      }))
      .mutation(({ ctx, input }) => saveEvmSnapshot({ userId: ctx.user.id, ...input })),
    captureOperationalEvmSnapshot: protectedProcedure
      .input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), periodAt: z.date(), eacMethod: z.enum(["bac_over_cpi", "ac_plus_remaining", "ac_plus_remaining_over_cpi_spi"]) }))
      .mutation(({ ctx, input }) => captureOperationalEvmSnapshot({ userId: ctx.user.id, ...input })),
    captureProjectHealthSnapshot: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), periodAt: z.date() })).mutation(({ ctx, input }) => captureProjectHealthSnapshot({ userId: ctx.user.id, ...input })),
  }),
  labourSettings: router({
    get: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getTenantLabourSettings({ userId: ctx.user.id, ...input })),
    save: protectedProcedure
      .input(z.object({ tenantId: z.string().uuid(), employerGosiRateSaudi: z.number().min(0).max(0.5), employerGosiRateNonSaudi: z.number().min(0).max(0.5), indirectLoadingPercent: z.number().min(0).max(300), hoursPerDay: z.number().gt(0).max(24), workingDays: z.array(z.number().int().min(0).max(6)).min(1).max(7), eosFirstPeriodYears: z.number().int().min(0).max(50), eosFirstPeriodMonthsPerYear: z.number().min(0).max(3), eosLaterMonthsPerYear: z.number().min(0).max(3) }))
      .mutation(({ ctx, input }) => saveTenantLabourSettings({ userId: ctx.user.id, ...input })),
  }),
  profitability: router({
    project: protectedProcedure
      .input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), eacMethod: z.enum(["bac_over_cpi", "ac_plus_remaining", "ac_plus_remaining_over_cpi_spi"]).optional() }))
      .query(({ ctx, input }) => getProjectProfitabilityForTenant({ userId: ctx.user.id, ...input })),
    cashFlow: protectedProcedure
      .input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() }))
      .query(({ ctx, input }) => getProjectCashFlowForTenant({ userId: ctx.user.id, ...input })),
    labour: protectedProcedure
      .input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() }))
      .query(({ ctx, input }) => getProjectLabourCostForTenant({ userId: ctx.user.id, ...input })),
    costBreakdown: protectedProcedure
      .input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), wbsItemId: z.string().uuid().optional() }))
      .query(({ ctx, input }) => getProfitabilityCostBreakdownForTenant({ userId: ctx.user.id, ...input })),
    history: protectedProcedure
      .input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() }))
      .query(({ ctx, input }) => getProfitabilityHistoryForTenant({ userId: ctx.user.id, ...input })),
    portfolio: protectedProcedure
      .input(z.object({ tenantId: z.string().uuid() }))
      .query(({ ctx, input }) => getPortfolioProfitabilityForTenant({ userId: ctx.user.id, ...input })),
  }),
  dashboards: router({
    executive: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getExecutiveDashboard({ userId: ctx.user.id, ...input })),
    executiveOverview: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(async ({ ctx, input }) => {
      const dashboard = await getExecutiveDashboard({ userId: ctx.user.id, ...input });
      return { totals: dashboard.totals, projects: dashboard.projects, decisions: dashboard.decisions };
    }),
    executiveMetrics: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(async ({ ctx, input }) => {
      const dashboard = await getExecutiveDashboard({ userId: ctx.user.id, ...input });
      return { totals: dashboard.totals, costCards: dashboard.costCards };
    }),
    executiveProjects: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(async ({ ctx, input }) => {
      const dashboard = await getExecutiveDashboard({ userId: ctx.user.id, ...input });
      return { projects: dashboard.projects };
    }),
    executiveDecisions: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(async ({ ctx, input }) => {
      const dashboard = await getExecutiveDashboard({ userId: ctx.user.id, ...input });
      return { decisions: dashboard.decisions };
    }),
    executiveCashFlow: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(async ({ ctx, input }) => {
      const dashboard = await getExecutiveDashboard({ userId: ctx.user.id, ...input });
      return { cashFlow: dashboard.cashFlow, cashFlowSources: dashboard.cashFlowSources, unapproved: dashboard.unapproved, cashFlowByProject: dashboard.cashFlowByProject, cashFlowByPortfolio: dashboard.cashFlowByPortfolio };
    }),
    // Q-102 (batch 4): what waits on management in the executive's own scope — delay in days with its source, open decisions, control exceptions, ranked
    // (server/executiveExceptions.ts). executive.read per assignment; a source that fails is named and the rest still answer.
    executiveExceptions: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getExecutiveExceptions({ userId: ctx.user.id, tenantId: input.tenantId })),
    pmo: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getPmoDashboard({ userId: ctx.user.id, ...input })),
    pmoRegisters: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(async ({ ctx, input }) => {
      const dashboard = await getPmoDashboard({ userId: ctx.user.id, ...input });
      return { portfolios: dashboard.portfolios, programs: dashboard.programs, projects: dashboard.projects, risks: dashboard.risks, issues: dashboard.issues, actions: dashboard.actions, decisions: dashboard.decisions, rfis: dashboard.rfis, ncrs: dashboard.ncrs };
    }),
    pmoPortfolioSetup: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(async ({ ctx, input }) => {
      const dashboard = await getPmoDashboard({ userId: ctx.user.id, ...input });
      return { portfolios: dashboard.portfolios, programs: dashboard.programs, projects: dashboard.projects, decisions: dashboard.decisions, rfis: dashboard.rfis, ncrs: dashboard.ncrs };
    }),
    pmoRisks: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(async ({ ctx, input }) => ({ risks: (await getPmoDashboard({ userId: ctx.user.id, ...input })).risks })),
    pmoIssues: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(async ({ ctx, input }) => ({ issues: (await getPmoDashboard({ userId: ctx.user.id, ...input })).issues })),
    pmoActions: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(async ({ ctx, input }) => ({ actions: (await getPmoDashboard({ userId: ctx.user.id, ...input })).actions })),
    pmoPlanning: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(async ({ ctx, input }) => {
      const dashboard = await getPmoDashboard({ userId: ctx.user.id, ...input });
      return { planningOverview: dashboard.planningOverview, activitySignals: dashboard.activitySignals, commercialSignals: dashboard.commercialSignals, programTotals: dashboard.programTotals, portfolioTotals: dashboard.portfolioTotals, programs: dashboard.programs, portfolios: dashboard.portfolios, projects: dashboard.projects.map(project => ({ id: project.id, code: project.code, name: project.name })) };
    }),
    // I4 (4 د): the company dashboards' first-view answer per project (data date, planned vs actual, the villa and activity behind) — project.pmc.read per assignment
    portfolioDelay: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getPortfolioDelay({ userId: ctx.user.id, ...input })),
    // Q-103: the PMO board's schedule comparison per project — baseline, current, actual, forecast, data date, milestones, critical path, SPI/CPI with the
    // missing input named (server/pmoSchedule.ts; formulas in docs/PMO_FORMULAS.md). project.read, pmo.read or executive.read, each per assignment
    pmoSchedule: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getPmoSchedule({ userId: ctx.user.id, ...input })),
    pmoProductivity: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })).query(({ ctx, input }) => getPmoProductivity({ userId: ctx.user.id, ...input })),
    // Q-102 (batch 5): productivity of the period (labour and equipment) for the projects the caller's executive.read covers only (server/pmoProductivity.ts)
    executiveProductivity: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })).query(({ ctx, input }) => getExecutiveProductivity({ userId: ctx.user.id, ...input })),
    pmoTodayExceptions: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(async ({ ctx, input }) => {
      const dashboard = await getPmoDashboard({ userId: ctx.user.id, ...input });
      return { todayExceptions: dashboard.todayExceptions };
    }),
    reportSectionIssue: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), product: z.enum(["EXECUTIVE", "PMO", "PROJECT"]), sectionKey: z.string().trim().min(2).max(80).regex(/^[a-z0-9:_-]+$/), state: z.enum(["error", "partial"]), projectId: z.string().uuid().optional() }).superRefine((value, context) => { if (value.product === "PROJECT" && !value.projectId) context.addIssue({ code: "custom", message: "PROJECT_OS_REQUEST_FAILED" }); if (value.product !== "PROJECT" && value.projectId) context.addIssue({ code: "custom", message: "PROJECT_OS_REQUEST_FAILED" }); })).mutation(({ ctx, input }) => reportDashboardSectionIssueForTenant({ userId: ctx.user.id, ...input })),
  }),
  // Work order 12, items 4 to 7: the site's daily report, the consultant's submittals, the company's quality policy, and the card of a unit or an activity.
  // D-48 (§5): the period engine — a week (seven days from its first) or a calendar month, added up from the daily reports (server/reportPeriods.ts). Read only.
  reportPeriods: router({
    // D-53 (a): the monthly report's data — the month's figures, the S-curve (P6 plan against the daily reports), the milestones, earned value (financial permission only)
    monthly: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), month: z.string().regex(/^\d{4}-\d{2}$/), includeUnapproved: z.boolean().optional() })).query(({ ctx, input }) => getMonthlyReport({ userId: ctx.user.id, ...input })),
    get: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), kind: z.enum(["week", "month"]), anchor: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), includeUnapproved: z.boolean().optional() })).query(({ ctx, input }) => getReportPeriod({ userId: ctx.user.id, ...input })),
    // D-49 (a): the weekly report's own words and chosen photos (server/weeklyReports.ts); its figures stay the engine's above, never stored
    weekly: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })).query(({ ctx, input }) => getWeeklyReport({ userId: ctx.user.id, ...input })),
    saveWeekly: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), weekStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      texts: z.object(Object.fromEntries(WEEKLY_TEXTS.map(key => [key, z.string().max(8000).nullable().optional()])) as Record<(typeof WEEKLY_TEXTS)[number], z.ZodOptional<z.ZodNullable<z.ZodString>>>).strict(),
      photoIds: z.array(z.string().uuid()).max(MAX_WEEKLY_PHOTOS) })).mutation(({ ctx, input }) => saveWeeklyReport({ userId: ctx.user.id, ...input })),
  }),
  siteReports: router({
    // Q-72 (5): the correction of a sent report — an additional record, the sent report untouched
    addCorrection: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportId: z.string().uuid(), section: z.enum(CORRECTION_SECTIONS), note: z.string().max(2000) })).mutation(({ ctx, input }) => addSiteDailyReportCorrectionForTenant({ userId: ctx.user.id, ...input })),
    options: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listFieldOptionsForTenant({ userId: ctx.user.id, ...input })),
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), status: z.enum(["draft", "submitted", "approved", "rejected"]).optional(), from: z.string().refine(isCalendarDay).optional(), to: z.string().refine(isCalendarDay).optional() })).query(({ ctx, input }) => listSiteDailyReportsForTenant({ userId: ctx.user.id, ...input })),
    get: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportId: z.string().uuid() })).query(({ ctx, input }) => getSiteDailyReportForTenant({ userId: ctx.user.id, ...input })),
    save: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), weather: z.string().trim().max(24).optional(), temperatureC: z.number().finite().optional() /* the range is checked by name in siteReports.ts (Q-72 5) */, summary: z.string().trim().max(5000).optional(), obstacles: z.string().trim().max(5000).optional(), lines: z.array(z.object({ lineType: z.enum(["labour", "equipment", "work"]), label: z.string().trim().max(160).optional(), quantity: z.number().finite().min(0).max(100000).optional(), hours: z.number().finite().min(0).max(24).optional(), description: z.string().trim().max(2000).optional(), pmcUnitId: z.string().uuid().optional(), pmcActivityDefinitionId: z.string().uuid().optional(), reportedStatus: z.enum(["NOT_STARTED", "IN_PROGRESS", "UNDER_REVIEW", "COMPLETE"]).optional(), plannedQuantity: z.number().finite().min(0).max(1e9).optional(), actualQuantity: z.number().finite().min(0).max(1e9).optional() })).max(300),
      // D-45 (a): the header's wind and working hours, the labour matrix and the equipment of the day
      wind: z.string().trim().max(24).optional(), workHours: z.number().finite().min(0).max(24).optional(),
      labour: z.array(z.object({ companyId: z.string().uuid(), labourRoleId: z.string().uuid(), shift: z.enum(["day", "night"]), headcount: z.number().int().min(0).max(100000) })).max(600).optional(),
      equipment: z.array(z.object({ equipmentId: z.string().uuid(), count: z.number().int().min(1).max(10000), hours: z.number().finite().min(0).max(24).optional() })).max(300).optional(),
      // D-45 (b): materials received, HSE events, obstacles, the plan for tomorrow
      materials: z.array(z.object({ material: z.string().trim().min(1).max(160), quantity: z.number().finite().positive().max(1e9), unit: z.string().trim().min(1).max(24), supplier: z.string().trim().max(160).optional(), consultantSubmittalId: z.string().uuid().optional() })).max(200).optional(),
      hse: z.array(z.object({ kind: z.enum(HSE_KINDS), description: z.string().trim().min(1).max(2000), peopleCount: z.number().int().min(0).max(100000).optional(), actionTaken: z.string().trim().max(2000).optional() })).max(200).optional(),
      obstacleItems: z.array(z.object({ issue: z.string().trim().min(1).max(2000), impact: z.string().trim().max(2000).optional(), responsible: z.string().trim().max(160).optional(), action: z.string().trim().max(2000).optional(), dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional() })).max(100).optional(),
      tomorrow: z.array(z.object({ area: z.string().trim().max(160).optional(), activity: z.string().trim().min(1).max(255), quantity: z.number().finite().min(0).max(1e9).optional(), unit: z.string().trim().max(24).optional(), resources: z.string().trim().max(2000).optional() })).max(200).optional(), queuedAt: z.string().datetime().optional(), clientRequestId: z.string().uuid().optional(),
      // Q-58 (1): the report a save changes (none: a new report of that day) and the label that tells reports of one day apart
      reportId: z.string().uuid().optional(), newReportId: z.string().uuid().optional(), label: z.string().trim().max(120).optional() })).mutation(({ ctx, input: { clientRequestId, ...input } }) => withClientRequest({ tenantId: input.tenantId, userId: ctx.user.id, requestId: clientRequestId, action: "siteReports.save" }, () => saveSiteDailyReportForTenant({ userId: ctx.user.id, ...input }))),
    // Q-12: the HSE engineer's and the QA/QC engineer's section of the day's report (server/siteReports.ts saveSiteDailyReportSectionForTenant)
    saveSection: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportId: z.string().uuid(), section: z.enum(["hse", "qc"]),
      materials: z.array(z.object({ material: z.string().trim().min(1).max(160), quantity: z.number().finite().positive().max(1e9), unit: z.string().trim().min(1).max(24), supplier: z.string().trim().max(160).optional(), consultantSubmittalId: z.string().uuid().optional() })).max(200).optional(),
      hse: z.array(z.object({ kind: z.enum(HSE_KINDS), description: z.string().trim().min(1).max(2000), peopleCount: z.number().int().min(0).max(100000).optional(), actionTaken: z.string().trim().max(2000).optional() })).max(200).optional() }))
      .mutation(({ ctx, input }) => saveSiteDailyReportSectionForTenant({ userId: ctx.user.id, ...input })),
    copyFromYesterday: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), sourceReportId: z.string().uuid().optional() })).mutation(({ ctx, input }) => copySiteDailyReportFromYesterday({ userId: ctx.user.id, ...input })),
    submit: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportId: z.string().uuid() })).mutation(({ ctx, input }) => submitSiteDailyReportForTenant({ userId: ctx.user.id, ...input })),
    review: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportId: z.string().uuid(), decision: z.enum(["approve", "reject"]), note: z.string().trim().max(500).optional(), dryRun: z.boolean().optional(), leaveNotAccepted: z.boolean().optional() })).mutation(({ ctx, input }) => reviewSiteDailyReportForTenant({ userId: ctx.user.id, ...input })),
    // Q-56 (4a): who may approve the project's daily reports (names only), for the report's readers
    approvers: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listSiteReportApproversForTenant({ userId: ctx.user.id, ...input })),
    attachPhoto: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportId: z.string().uuid(), uploadKey: z.string().min(10).max(600), fileName: z.string().trim().min(1).max(255), caption: z.string().trim().max(255).optional(), zone: z.string().trim().max(80).optional(), pmcUnitId: z.string().uuid().optional() })).mutation(({ ctx, input }) => attachSiteReportPhotoForTenant({ userId: ctx.user.id, ...input })),
    // D-47: the report's exports, read through the same gate as reading it; a signed link to the file written to storage
    export: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportId: z.string().uuid(), format: z.enum(EXPORT_FORMATS), locale: z.enum(EXPORT_LOCALES).default("ar") })).mutation(({ ctx, input }) => exportSiteDailyReport({ userId: ctx.user.id, ...input })),
    // owner's order 2026-12-20: the site's MANPOWER workbook into the report's labour matrix (server/manpowerImport.ts) — the preview writes nothing; the import
    // replaces the labour section only, adds what was chosen to the project's lists and writes one audit row, in one transaction. The file rides in the request (≤ 3 MB).
    manpowerPreview: protectedProcedure.input(manpowerImportInput).mutation(({ ctx, input }) => previewManpowerImportForTenant({ userId: ctx.user.id, ...input })),
    manpowerImport: protectedProcedure.input(manpowerImportInput).mutation(({ ctx, input }) => confirmManpowerImportForTenant({ userId: ctx.user.id, ...input })),
    // owner's order 2026-12-20: the daily report document (Word / PDF), every section, into this report — the preview writes nothing; the import writes the
    // sections, the photos and one audit row in one transaction (server/dailyReportDocumentImport.ts)
    documentPreview: protectedProcedure.input(documentImportInput).mutation(({ ctx, input }) => previewDailyReportDocumentForTenant({ userId: ctx.user.id, ...input })),
    documentImport: protectedProcedure.input(documentImportInput).mutation(({ ctx, input }) => confirmDailyReportDocumentForTenant({ userId: ctx.user.id, ...input })),
    // D-45 (c): the review step of the chain (prepare → review → approve)
    check: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportId: z.string().uuid(), decision: z.enum(["pass", "return"]), note: z.string().trim().max(500).optional() })).mutation(({ ctx, input }) => checkSiteDailyReportForTenant({ userId: ctx.user.id, ...input })),
  }),
  submittals: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), status: z.enum(["draft", "sent", "replied", "closed"]).optional(), submittalType: z.enum(SUBMITTAL_TYPES).optional() })).query(({ ctx, input }) => listConsultantSubmittalsForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), submittalType: z.enum(SUBMITTAL_TYPES), submittalNumber: z.string().trim().min(1).max(120), title: z.string().trim().min(2).max(255), materialId: z.string().uuid().optional(), pmcUnitId: z.string().uuid().optional(), pmcActivityDefinitionId: z.string().uuid().optional(), dueAt: z.date().optional(), resubmissionOfId: z.string().uuid().optional(), consultant: z.string().trim().max(160).optional() })).mutation(({ ctx, input }) => createConsultantSubmittalForTenant({ userId: ctx.user.id, ...input })),
    send: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), submittalId: z.string().uuid(), sentAt: z.date().optional() })).mutation(({ ctx, input }) => sendConsultantSubmittalForTenant({ userId: ctx.user.id, ...input })),
    reply: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), submittalId: z.string().uuid(), replyCode: z.string().trim().min(1).max(8), replyNote: z.string().trim().max(500).optional(), repliedAt: z.date().optional() })).mutation(({ ctx, input }) => replyConsultantSubmittalForTenant({ userId: ctx.user.id, ...input })),
    close: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), submittalId: z.string().uuid() })).mutation(({ ctx, input }) => closeConsultantSubmittalForTenant({ userId: ctx.user.id, ...input })),
    replyCodes: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listSubmittalReplyCodesForTenant({ userId: ctx.user.id, ...input })),
    saveReplyCodes: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), codes: z.array(z.object({ code: z.string().trim().min(1).max(4), labelAr: z.string().trim().min(1).max(120), labelEn: z.string().trim().min(1).max(120), approved: z.boolean(), active: z.boolean() })).min(2).max(12) })).mutation(({ ctx, input }) => saveSubmittalReplyCodesForManager({ userId: ctx.user.id, ...input })),
  }),
  policy: router({
    effective: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getEffectivePolicyForProject({ userId: ctx.user.id, ...input })),
    get: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getTenantPolicyForManager({ userId: ctx.user.id, ...input })),
    set: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), qcCompletionMode: z.enum(["off", "warn", "block"]), qcAcceptedCodes: z.array(z.string().trim().min(1).max(4)).min(1).max(8), materialApprovalMode: z.enum(["off", "warn", "block"]), ncrAcceptanceMode: z.enum(["off", "warn", "block"]).optional(), dailyReportApproval: z.boolean().optional() })).mutation(({ ctx, input }) => setTenantPolicyForManager({ userId: ctx.user.id, ...input })),
  }),
  cells: router({
    card: protectedProcedure.input(z.union([
      z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), unitId: z.string().uuid(), activityDefinitionId: z.string().uuid().optional() }),
      // owner's order 06-12 20:27 (speed): the villa by its number and the item by its code, so the card is asked at once, not after the villa list
      z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), unitNumber: z.number().int().positive(), activityCode: z.string().min(1).max(80).optional() }),
    ])).query(({ ctx, input }) => getCellCardForTenant({ userId: ctx.user.id, ...input })),
  }),
  // Work order 12, items 8 and 9: the company manager's side of the integration layer (keys, webhooks, the exchange log, the mappings).
  integrations: router({
    scopes: protectedProcedure.query(() => ({ scopes: API_SCOPES, events: WEBHOOK_EVENTS, systems: integrationSystems, mappingTypes: MAPPING_TYPES, exportEntities: EXPORT_ENTITIES })),
    listKeys: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => listApiKeysForManager({ userId: ctx.user.id, ...input })),
    createKey: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), name: z.string().trim().min(2).max(120), scopes: z.array(z.enum(API_SCOPES)).min(1), rateLimitPerMinute: z.number().int().min(10).max(6000).optional(), expiresInDays: z.number().int().min(1).max(3650).optional() })).mutation(({ ctx, input }) => createApiKeyForManager({ userId: ctx.user.id, ...input })),
    revokeKey: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), keyId: z.string().uuid() })).mutation(({ ctx, input }) => revokeApiKeyForManager({ userId: ctx.user.id, ...input })),
    listWebhooks: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => listWebhookEndpointsForManager({ userId: ctx.user.id, ...input })),
    createWebhook: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), url: z.string().trim().url().max(500), events: z.array(z.string().max(40)).min(1).max(12) })).mutation(({ ctx, input }) => createWebhookEndpointForManager({ userId: ctx.user.id, ...input })),
    setWebhookActive: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), endpointId: z.string().uuid(), active: z.boolean() })).mutation(({ ctx, input }) => setWebhookEndpointActiveForManager({ userId: ctx.user.id, ...input })),
    webhookDeliveries: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), endpointId: z.string().uuid().optional() })).query(({ ctx, input }) => listWebhookDeliveriesForManager({ userId: ctx.user.id, ...input })),
    testWebhook: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), endpointId: z.string().uuid() })).mutation(({ ctx, input }) => sendTestWebhookForManager({ userId: ctx.user.id, ...input })),
    syncRuns: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => listSyncRunsForManager({ userId: ctx.user.id, ...input })),
    syncItems: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), runId: z.string().uuid(), outcome: z.enum(["created", "updated", "unchanged", "stored", "rejected"]).optional() })).query(({ ctx, input }) => listSyncItemsForManager({ userId: ctx.user.id, ...input })),
    mappings: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), system: z.string().max(24).optional(), type: z.enum(MAPPING_TYPES).optional() })).query(({ ctx, input }) => listMappingsForManager({ userId: ctx.user.id, ...input })),
    saveMappings: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), system: z.string().trim().min(1).max(24), type: z.enum(MAPPING_TYPES), records: z.array(z.object({ externalId: z.string().trim().min(1).max(120), ref: z.string().trim().min(1).max(120), project: z.string().trim().max(80).optional() })).min(1).max(1000) })).mutation(({ ctx, input }) => saveMappingsForManager({ userId: ctx.user.id, ...input })),
    listConnections: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => listConnectionsForManager({ userId: ctx.user.id, ...input })),
    createConnection: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), system: z.string().trim().min(1).max(24), name: z.string().trim().min(2).max(120), baseUrl: z.string().trim().url().max(500), database: z.string().trim().max(120).optional(), username: z.string().trim().max(255).optional(), secret: z.string().min(1).max(500), settings: z.record(z.string(), z.unknown()).optional(), scheduledDaily: z.boolean().optional() })).mutation(({ ctx, input }) => createConnectionForManager({ userId: ctx.user.id, ...input })),
    setConnectionActive: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), connectionId: z.string().uuid(), active: z.boolean(), scheduledDaily: z.boolean().optional() })).mutation(({ ctx, input }) => setConnectionActiveForManager({ userId: ctx.user.id, ...input })),
    testConnection: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), connectionId: z.string().uuid() })).mutation(({ ctx, input }) => testConnectionForManager({ userId: ctx.user.id, ...input })),
    runConnection: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), connectionId: z.string().uuid(), direction: z.enum(["in", "out", "both"]) })).mutation(({ ctx, input }) => runConnectionForManager({ userId: ctx.user.id, ...input })),
  }),
  // The four levels a role works at (work order 12, item 2): each answers over exactly the projects the caller's own assignment covers.
  // Q-53 (adviser 20-11): «التشغيل» — a row per project the caller reads (project.read at its scope), from existing records only (server/operationsOverview.ts)
  operations: router({
    overview: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getOperationsOverview({ userId: ctx.user.id, ...input })),
  }),
  scopes: router({
    company: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getCompanyLevel({ userId: ctx.user.id, ...input })),
    portfolio: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getPortfolioLevel({ userId: ctx.user.id, ...input })),
    project: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getProjectLevel({ userId: ctx.user.id, ...input })),
    warehouse: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), warehouseId: z.string().uuid() })).query(({ ctx, input }) => getWarehouseLevel({ userId: ctx.user.id, ...input })),
  }),
  // Work order 16: the level reads beyond `scopes.*` (entry, deliveries, unapproved materials, company commitments), each scoped like its level.
  levelReads: levelReadsRouter,
  pmo: router({
    createPortfolio: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), code: z.string().trim().min(2).max(80), name: z.string().trim().min(2).max(255) })).mutation(({ ctx, input }) => createPortfolioForTenant({ userId: ctx.user.id, ...input })),
    createProgram: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), portfolioId: z.string().uuid().optional(), code: z.string().trim().min(2).max(80), name: z.string().trim().min(2).max(255) })).mutation(({ ctx, input }) => createProgramForTenant({ userId: ctx.user.id, ...input })),
    linkProject: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), programId: z.string().uuid().optional(), portfolioId: z.string().uuid().optional() })).mutation(({ ctx, input }) => linkProjectToProgramForTenant({ userId: ctx.user.id, ...input })),
    createRisk: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), code: z.string().trim().min(1).max(80), title: z.string().trim().min(2).max(255), probability: z.number().int().min(1).max(5), severity: z.number().int().min(1).max(5), dueAt: z.date().optional() })).mutation(({ ctx, input }) => createRisk({ userId: ctx.user.id, ...input })),
    createIssue: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), code: z.string().trim().min(1).max(80), title: z.string().trim().min(2).max(255), priority: z.enum(["low", "medium", "high", "critical"]), dueAt: z.date().optional() })).mutation(({ ctx, input }) => createIssue({ userId: ctx.user.id, ...input })),
    createAction: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), title: z.string().trim().min(2).max(255), priority: z.enum(["low", "medium", "high", "critical"]), dueAt: z.date().optional(), ownerMembershipId: z.string().uuid().optional() })).mutation(({ ctx, input }) => createAction({ userId: ctx.user.id, ...input })),
    transitionIssueEscalation: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), issueId: z.string().uuid(), nextStatus: z.enum(["pending", "escalated"]) })).mutation(({ ctx, input }) => transitionIssueEscalation({ userId: ctx.user.id, ...input })),
    transitionActionEscalation: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), actionId: z.string().uuid(), nextStatus: z.enum(["pending", "escalated"]) })).mutation(({ ctx, input }) => transitionActionEscalation({ userId: ctx.user.id, ...input })),
    // Q-27 (P-115): the project risk register — read with pmo.read, written with pmo.write, on the project (server/projectRisks.ts)
    projectRisks: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listProjectRisks({ userId: ctx.user.id, ...input })),
    updateRisk: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), riskId: z.string().uuid(), patch: riskPatchSchema })).mutation(({ ctx, input }) => updateProjectRisk({ userId: ctx.user.id, ...input })),
    closeRisk: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), riskId: z.string().uuid(), reason: z.string().trim().min(3).max(2000) })).mutation(({ ctx, input }) => closeProjectRisk({ userId: ctx.user.id, ...input })),
    convertRiskToIssue: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), riskId: z.string().uuid(), issueCode: z.string().trim().min(1).max(80), priority: z.enum(["low", "medium", "high", "critical"]), dueAt: z.date().optional() })).mutation(({ ctx, input }) => convertRiskToIssue({ userId: ctx.user.id, ...input })),
    riskHistory: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), riskId: z.string().uuid() })).query(({ ctx, input }) => projectRiskHistory({ userId: ctx.user.id, ...input })),
  }),
  // Q-28 (P-117): the safety register — incidents, permits to work, LTIFR and TRIR (server/safety.ts); read with project.read, written with project.hse.manage
  safety: router({
    register: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), from: z.string().refine(isCalendarDay).optional(), to: z.string().refine(isCalendarDay).optional() })).query(({ ctx, input }) => getSafetyRegister({ userId: ctx.user.id, ...input })),
    recordIncident: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), incidentNumber: z.string().trim().min(1).max(60), occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), kind: z.enum(["near_miss", "first_aid", "medical_treatment", "restricted_work", "lost_time", "fatality", "property_damage", "environmental"]), title: z.string().trim().min(2).max(255), description: z.string().trim().min(2).max(4000), location: z.string().trim().max(160).optional(), peopleInvolved: z.number().int().min(0).max(10000).optional(), lostDays: z.number().int().min(0).max(10000).optional(), rootCause: z.string().trim().max(4000).optional(), correctiveAction: z.string().trim().max(4000).optional() })).mutation(({ ctx, input }) => recordSafetyIncident({ userId: ctx.user.id, ...input })),
    updateIncident: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), incidentId: z.string().uuid(), status: z.enum(["investigating", "closed"]).optional(), lostDays: z.number().int().min(0).max(10000).optional(), rootCause: z.string().trim().max(4000).nullable().optional(), correctiveAction: z.string().trim().max(4000).nullable().optional() })).mutation(({ ctx, input }) => updateSafetyIncident({ userId: ctx.user.id, ...input })),
    issuePermit: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), permitNumber: z.string().trim().min(1).max(60), permitType: z.enum(["hot_work", "work_at_height", "confined_space", "excavation", "electrical", "lifting", "other"]), description: z.string().trim().min(2).max(4000), location: z.string().trim().max(160).optional(), responsibleParty: z.string().trim().max(160).optional(), validFrom: z.date(), validTo: z.date() })).mutation(({ ctx, input }) => issueWorkPermit({ userId: ctx.user.id, ...input })),
    closePermit: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), permitId: z.string().uuid(), outcome: z.enum(["closed", "cancelled"]), note: z.string().trim().min(3).max(500) })).mutation(({ ctx, input }) => closeWorkPermit({ userId: ctx.user.id, ...input })),
  }),
  // Q-25 (P-113): project meetings — the minutes, item by item, and the actions they raise (server/meetings.ts)
  meetings: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listProjectMeetings({ userId: ctx.user.id, ...input })),
    get: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), meetingId: z.string().uuid() })).query(({ ctx, input }) => getProjectMeeting({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), meetingType: z.enum(MEETING_TYPES), title: z.string().trim().min(2).max(255), heldAt: z.date(), location: z.string().trim().max(255).optional(), previousMeetingId: z.string().uuid().optional(),
      attendees: z.array(z.object({ membershipId: z.string().uuid().optional(), name: z.string().trim().min(1).max(160), organisation: z.string().trim().max(160).optional(), present: z.boolean().optional() })).max(100) })).mutation(({ ctx, input }) => createProjectMeeting({ userId: ctx.user.id, ...input })),
    addItem: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), meetingId: z.string().uuid(), topic: z.string().trim().min(1).max(255), discussion: z.string().trim().max(5000).optional(), decision: z.string().trim().max(5000).optional() })).mutation(({ ctx, input }) => addProjectMeetingItem({ userId: ctx.user.id, ...input })),
    addAction: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), meetingId: z.string().uuid(), title: z.string().trim().min(2).max(255), ownerMembershipId: z.string().uuid(), dueAt: z.date().optional(), priority: z.enum(["low", "medium", "high", "critical"]).default("medium") })).mutation(({ ctx, input }) => addProjectMeetingAction({ userId: ctx.user.id, ...input })),
    issue: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), meetingId: z.string().uuid() })).mutation(({ ctx, input }) => issueProjectMeeting({ userId: ctx.user.id, ...input })),
    // Q-25 batch 2: the minutes as Word or PDF, for whoever reads them
    export: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), meetingId: z.string().uuid(), format: z.enum(MINUTES_EXPORT_FORMATS), locale: z.enum(EXPORT_LOCALES) })).mutation(({ ctx, input }) => exportProjectMeeting({ userId: ctx.user.id, ...input })),
  }),
  executive: router({
    createDecision: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), problem: z.string().trim().min(2).max(5000), options: z.string().trim().min(2).max(5000), recommendation: z.string().trim().max(5000).optional(), decisionOwnerMembershipId: z.string().uuid().optional(), costImpact: z.number().finite().optional(), scheduleImpactDays: z.number().int().min(-3650).max(3650).optional(), riskImpact: z.string().trim().max(5000).optional() })).mutation(({ ctx, input }) => createDecision({ userId: ctx.user.id, ...input })),
    ownerOptions: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getOwnerOptionsForTenant({ userId: ctx.user.id, ...input })),
    myWork: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getMyWorkForTenant({ userId: ctx.user.id, ...input })),
    // Q-26 (P-119): what is overdue for me in this company now, by the daily digest's own rule (server/deadlineAlerts.ts)
    myDeadlines: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getMyDeadlinesForTenant({ userId: ctx.user.id, ...input })),
    completeMyAction: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), actionId: z.string().uuid() })).mutation(({ ctx, input }) => completeMyActionForTenant({ userId: ctx.user.id, ...input })),
    transitionDecision: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), decisionId: z.string().uuid(), nextStatus: z.enum(["submitted", "approved", "rejected", "implemented"]), decision: z.string().trim().max(5000).optional() })).mutation(({ ctx, input }) => transitionDecision({ userId: ctx.user.id, ...input })),
  }),
  // Q-11 (b): the residential development planner (server/devPlannerService.ts). Nothing is stored; a project planning permission in the company.
  devPlanner: router({
    run: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), plan: plannerInputSchema })).mutation(({ ctx, input }) => runDevPlanner({ userId: ctx.user.id, ...input })),
    export: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), plan: plannerInputSchema, locale: z.enum(["ar", "en", "ur"]) })).mutation(({ ctx, input }) => exportDevPlanner({ userId: ctx.user.id, ...input })),
    // Q-11 (c): the likely plan written into a project's base file — planned labour and the planned cash flow (project.manage on that project)
    applyToProject: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), plan: plannerInputSchema, constructionStart: z.string().max(7) })).mutation(({ ctx, input }) => applyPlannerToProject({ userId: ctx.user.id, ...input })),
    // Q-34: the projects «apply to a project» may write into (project.manage), not the company register
    projects: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => listPlannerProjects({ userId: ctx.user.id, ...input })),
  }),
  // D126-INVEST: DASHIO Invest, the feasibility simulator (server/investSimulatorService.ts). Nothing is stored here; the trial clock and the payment that opens
  // export belong to the shared store layer (D126-STORE), reached through the same ProductAccessProvider as Zero Data Entry (useInvestAccessProvider), closed until it is connected.
  investSimulator: router({
    simulate: ownFile("INVEST", investSampleOnly).input(z.object({ data: investInputSchema, cashflow: cashflowOptionsSchema.optional() })).mutation(({ ctx, input }) => simulateInvestmentForUser({ userId: ctx.user.id, data: input.data, cashflow: input.cashflow })),
    export: ownFile("INVEST").input(z.object({ data: investInputSchema, cashflow: cashflowOptionsSchema.optional(), format: z.enum(["csv", "pdf"]).optional(), language: z.enum(["ar", "en"]).optional() })).mutation(({ ctx, input }) => exportInvestment({ userId: ctx.user.id, data: input.data, cashflow: input.cashflow, format: input.format, language: input.language })),
    // step 6: a study the buyer already has, read in memory for the form; nothing stored, no figures computed, so no trial is touched
    extract: ownFile("INVEST").input(z.object({ fileName: z.string().trim().min(1).max(200), fileBase64: z.string().min(1).max(Math.ceil((3 * 1024 * 1024 * 4) / 3) + 8) })).mutation(({ input }) => extractStudy(input)),
    compare: ownFile("INVEST").input(z.object({ data: investInputSchema, cashflow: cashflowOptionsSchema.optional(), options: investOptionsSchema })).mutation(({ ctx, input }) => compareInvestmentOptions({ userId: ctx.user.id, data: input.data, cashflow: input.cashflow, options: input.options })),
    // step 7: a study followed with what actually happened; re-reading goes through the trial, keeping needs a verified payment, reading and deleting your own stay open
    monitor: ownFile("INVEST").input(z.object({ data: investInputSchema, cashflow: cashflowOptionsSchema.optional(), actuals: actualsSchema })).mutation(({ ctx, input }) => monitorForUser({ userId: ctx.user.id, data: input.data, cashflow: input.cashflow, actuals: input.actuals })),
    saveStudy: ownFile("INVEST").input(z.object({ studyId: z.string().uuid().optional(), name: z.string().trim().min(1).max(120), data: investInputSchema, cashflow: cashflowOptionsSchema.optional() })).mutation(({ ctx, input }) => saveStudyForUser({ userId: ctx.user.id, ...input })),
    addStudyCheck: ownFile("INVEST").input(z.object({ studyId: z.string().uuid(), actuals: actualsSchema, note: z.string().max(500).optional() })).mutation(({ ctx, input }) => addStudyCheckForUser({ userId: ctx.user.id, ...input })),
    listStudies: protectedProcedure.query(({ ctx }) => listStudiesForUser({ userId: ctx.user.id })),
    getStudy: protectedProcedure.input(z.object({ studyId: z.string().uuid() })).query(({ ctx, input }) => getStudyForUser({ userId: ctx.user.id, studyId: input.studyId })),
    deleteStudy: protectedProcedure.input(z.object({ studyId: z.string().uuid() })).mutation(({ ctx, input }) => deleteStudyForUser({ userId: ctx.user.id, studyId: input.studyId })),
    setWeeklySummary: protectedProcedure.input(z.object({ studyId: z.string().uuid(), on: z.boolean() })).mutation(({ ctx, input }) => setWeeklySummaryForUser({ userId: ctx.user.id, studyId: input.studyId, on: input.on })),
  }),
  projects: router({
    // Owner's order 05-12 22:57 (3): the platform owner removes a project from the list and restores it; nothing is deleted (server/projectRemoval.ts)
    removal: router({
      preview: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => previewProjectRemoval({ userId: ctx.user.id, ...input })),
      remove: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), typedName: z.string().trim().min(1).max(255), reason: z.string().trim().max(500).optional() })).mutation(({ ctx, input }) => removeProject({ userId: ctx.user.id, ...input })),
      restore: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).mutation(({ ctx, input }) => restoreProject({ userId: ctx.user.id, ...input })),
      removed: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => listRemovedProjects({ userId: ctx.user.id, ...input })),
    }),
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => listProjectsForTenant({ userId: ctx.user.id, ...input })),
    getControls: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getProjectControlsForTenant({ userId: ctx.user.id, ...input })),
    getControlsSchedule: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(async ({ ctx, input }) => {
      const controls = await getProjectControlsForTenant({ userId: ctx.user.id, ...input });
      return { project: controls.project, wbs: controls.wbs, activities: controls.activities, moneyVisible: controls.moneyVisible };
    }),
    getControlsFinancials: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(async ({ ctx, input }) => {
      const controls = await getProjectControlsForTenant({ userId: ctx.user.id, ...input });
      return { wbs: controls.wbs, budgets: controls.budgets, costs: controls.costs, progress: controls.progress, moneyVisible: controls.moneyVisible };
    }),
    getControlsPerformance: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(async ({ ctx, input }) => {
      const controls = await getProjectControlsForTenant({ userId: ctx.user.id, ...input });
      return { latestEvm: controls.latestEvm, latestHealth: controls.latestHealth, cashFlow: controls.cashFlow, moneyVisible: controls.moneyVisible };
    }),
    create: protectedProcedure.input(z.object({
      tenantId: z.string().uuid(),
      code: z.string().trim().min(2).max(80),
      name: z.string().trim().min(2).max(255),
      projectType: z.string().trim().min(2).max(120),
      currency: riyalCurrency(),
    })).mutation(({ ctx, input }) => createProjectForTenant({ userId: ctx.user.id, ...input })),
    transitionLifecycle: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), lifecycleStage: z.enum(["opportunity", "pre_award", "tender", "award", "mobilization", "planning", "design", "procurement", "execution", "commissioning", "handover", "closeout", "post_project_review"]) })).mutation(({ ctx, input }) => transitionProjectLifecycle({ userId: ctx.user.id, ...input })),
    // Q-10 (a): the project's base file — the checklist of what the project needs and where each piece stands (server/projectBaseline.ts). Read: project.read or project.manage; write: project.manage.
    baseline: router({
      status: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getBaselineStatus({ userId: ctx.user.id, ...input })),
      saveContract: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), contractValue: z.number({ message: "PROJECT_OS_CONTRACT_VALUE_INVALID" }), plannedStartAt: z.string({ message: "PROJECT_OS_CONTRACT_DATES_INVALID" }).max(10, { message: "PROJECT_OS_CONTRACT_DATES_INVALID" }), plannedFinishAt: z.string({ message: "PROJECT_OS_CONTRACT_DATES_INVALID" }).max(10, { message: "PROJECT_OS_CONTRACT_DATES_INVALID" }) })).mutation(({ ctx, input }) => saveProjectContract({ userId: ctx.user.id, ...input })),
      // Q-10 (b): the planned cash flow from a small Excel/CSV file (a month and a share per row; the shares total 100%). preview writes nothing; save replaces the plan.
      previewCashFlow: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), fileBase64: z.string().min(1).max(1_500_000), format: z.enum(["xlsx", "csv"]), mapping: baselineColumnChoice })).mutation(({ ctx, input }) => previewProjectCashFlow({ userId: ctx.user.id, ...input })),
      saveCashFlow: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), fileBase64: z.string().min(1).max(1_500_000), format: z.enum(["xlsx", "csv"]), mapping: baselineColumnChoice })).mutation(({ ctx, input }) => saveProjectCashFlow({ userId: ctx.user.id, ...input })),
      cashFlowTemplate: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), locale: z.enum(["ar", "en", "ur"]) })).query(({ ctx, input }) => cashFlowTemplate({ userId: ctx.user.id, ...input })),
      // Q-10 (c): the bill of quantities from an Excel/CSV file (item code, description, unit, quantity, rate). Same authority as adding one item (project.wbs.manage).
      previewBoq: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), fileBase64: z.string().min(1).max(4_200_000), format: z.enum(["xlsx", "csv"]), mapping: baselineColumnChoice })).mutation(({ ctx, input }) => previewProjectBoq({ userId: ctx.user.id, ...input })),
      saveBoq: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), fileBase64: z.string().min(1).max(4_200_000), format: z.enum(["xlsx", "csv"]), mapping: baselineColumnChoice })).mutation(({ ctx, input }) => saveProjectBoq({ userId: ctx.user.id, ...input })),
      boqTemplate: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), locale: z.enum(["ar", "en", "ur"]) })).query(({ ctx, input }) => boqTemplate({ userId: ctx.user.id, ...input })),
      // Q-10 (d): the planned labour histogram (month, optional trade, workers). preview writes nothing; save replaces the plan. project.manage.
      previewLabour: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), fileBase64: z.string().min(1).max(1_500_000), format: z.enum(["xlsx", "csv"]), mapping: baselineColumnChoice })).mutation(({ ctx, input }) => previewProjectLabour({ userId: ctx.user.id, ...input })),
      saveLabour: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), fileBase64: z.string().min(1).max(1_500_000), format: z.enum(["xlsx", "csv"]), mapping: baselineColumnChoice })).mutation(({ ctx, input }) => saveProjectLabour({ userId: ctx.user.id, ...input })),
      labourTemplate: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), locale: z.enum(["ar", "en", "ur"]) })).query(({ ctx, input }) => labourTemplate({ userId: ctx.user.id, ...input })),
    }),
    // Work order 23, P-17 (D-42 a): the project's profile and the companies on it (server/projectProfile.ts). Read: project.read or project.manage; write: project.manage.
    profile: router({
      get: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getProjectProfile({ userId: ctx.user.id, ...input })),
      save: protectedProcedure.input(z.object({
        tenantId: z.string().uuid(), projectId: z.string().uuid(),
        location: profileText(255), contractNumber: profileText(80), clientName: profileText(255), consultantName: profileText(255), contractorName: profileText(255),
        workDays: z.array(z.number().int()).min(1).max(7), workStart: z.string().max(5).nullable(), workEnd: z.string().max(5).nullable(), reportPrefix: z.string().trim().max(16).nullable().transform(value => value || null),
        logos: z.object({ client: logoChange, consultant: logoChange, contractor: logoChange }).strict().optional(),
      })).mutation(({ ctx, input }) => saveProjectProfile({ userId: ctx.user.id, ...input })),
    }),
    companies: router({
      list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listProjectCompanies({ userId: ctx.user.id, ...input })),
      save: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), id: z.string().uuid().optional(), name: z.string().trim().min(1).max(255), role: z.enum(["main", "sub"]) })).mutation(({ ctx, input }) => saveProjectCompany({ userId: ctx.user.id, ...input })),
      deactivate: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), id: z.string().uuid() })).mutation(({ ctx, input }) => deactivateProjectCompany({ userId: ctx.user.id, ...input })),
    }),
    // Work order 23, P-18 (D-42 b): the people on the project (put there by tenant.createInvitation / tenant.assignMembershipRole with scope «project») and the report chain
    team: router({
      list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listProjectTeam({ userId: ctx.user.id, ...input })),
      // Q-80 (2): one member's permissions on this project, widened or narrowed on top of the role (server/memberPermissionOverrides.ts)
      permissions: router({
        get: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), membershipId: z.string().uuid() })).query(({ ctx, input }) => getMemberProjectPermissions({ actorUserId: ctx.user.id, ...input })),
        save: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), membershipId: z.string().uuid(), grants: z.array(z.string().trim().min(1).max(100)).max(100), revokes: z.array(z.string().trim().min(1).max(100)).max(100) })).mutation(({ ctx, input }) => saveMemberProjectPermissions({ actorUserId: ctx.user.id, ...input })),
        reset: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), membershipId: z.string().uuid() })).mutation(({ ctx, input }) => resetMemberProjectPermissions({ actorUserId: ctx.user.id, ...input })),
      }),
      // Q-12 (c): the invitations still waiting for this project (project.manage). Inviting itself stays tenant.createInvitation with scope «project».
      invitations: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listProjectInvitations({ userId: ctx.user.id, ...input })),
      // Q-12 (c): the roles a project invitation may give (project.team.invite)
      invitableRoles: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listInvitableProjectRoles({ userId: ctx.user.id, ...input })),
      // owner's order 15-12: one of a member's roles changes to another, in one step (server/projectApprovers.ts changeProjectMemberRole)
      changeRole: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), assignmentId: z.string().uuid(), roleId: z.string().uuid() })).mutation(({ ctx, input }) => changeProjectMemberRole({ userId: ctx.user.id, ...input })),
    }),
    approvers: router({
      get: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getReportApprovers({ userId: ctx.user.id, ...input })),
      set: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), step: z.enum(APPROVAL_STEPS), membershipId: z.string().uuid().nullable() })).mutation(({ ctx, input }) => setReportApprover({ userId: ctx.user.id, ...input })),
    }),
    // D-44 (a), P-35: the reference lists the daily report chooses from (server/projectReferenceLists.ts). Read: project.read, project.field.manage or project.manage; write: project.manage.
    labourRoles: router({
      list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listLabourRoles({ userId: ctx.user.id, ...input })),
      seedDefaults: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), language: z.enum(INTERFACE_LANGUAGES) })).mutation(({ ctx, input }) => seedDefaultLabourRoles({ userId: ctx.user.id, ...input })),
      save: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), id: z.string().uuid().optional(), name: z.string().trim().min(1).max(120), category: z.enum(["direct", "indirect"]), sortOrder: z.number().int().min(0).max(100000).optional() })).mutation(({ ctx, input }) => saveLabourRole({ userId: ctx.user.id, ...input })),
      setActive: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), id: z.string().uuid(), active: z.boolean() })).mutation(({ ctx, input }) => setLabourRoleActive({ userId: ctx.user.id, ...input })),
    }),
    // Q-89: the site's coordinates and the weather they give the daily report (MET Norway, free, no key)
    siteWeather: router({
      get: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) })).query(({ ctx, input }) => getSiteWeather({ userId: ctx.user.id, ...input })),
      setLocation: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), latitude: z.number().finite().min(-90).max(90).nullable(), longitude: z.number().finite().min(-180).max(180).nullable() })).mutation(({ ctx, input }) => setSiteLocation({ userId: ctx.user.id, ...input })),
    }),
    equipment: router({
      list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listEquipment({ userId: ctx.user.id, ...input })),
      save: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), id: z.string().uuid().optional(), equipmentType: z.string().trim().min(1).max(120), model: z.string().trim().max(120).nullable(), plateOrSize: z.string().trim().max(80).nullable(), ownerCompanyId: z.string().uuid().nullable(), category: z.enum(EQUIPMENT_CATEGORIES).nullable().optional() })).mutation(({ ctx, input }) => saveEquipment({ userId: ctx.user.id, ...input })),
      setActive: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), id: z.string().uuid(), active: z.boolean() })).mutation(({ ctx, input }) => setEquipmentActive({ userId: ctx.user.id, ...input })),
    }),
    siteActivities: router({
      list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listSiteActivityMeasures({ userId: ctx.user.id, ...input })),
      setMeasure: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), siteActivityId: z.string().uuid(), measureUnit: z.enum(MEASURE_UNITS), totalQuantity: z.number().finite().positive().max(1e10).nullable() })).mutation(({ ctx, input }) => setSiteActivityMeasure({ userId: ctx.user.id, ...input })),
    }),
  }),
  contracts: router({
    getProjectRegister: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getContractsCommitmentsForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), code: z.string().trim().min(1).max(80), title: z.string().trim().min(2).max(255), counterparty: z.string().trim().min(2).max(255), counterpartyKind: z.enum(["client", "supplier", "other"]).optional(), supplierId: z.string().uuid().optional(), contractValue: z.number().finite().nonnegative(), currency: riyalCurrency(), startAt: z.date().optional(), endAt: z.date().optional() })).mutation(({ ctx, input }) => createContractForTenant({ userId: ctx.user.id, ...input })),
    createCommitment: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), contractId: z.string().uuid().optional(), code: z.string().trim().min(1).max(80), description: z.string().trim().min(2).max(255), amount: z.number().finite().positive(), currency: riyalCurrency(), committedAt: z.date().optional() })).mutation(({ ctx, input }) => createCommitmentForTenant({ userId: ctx.user.id, ...input })),
  }),
  // The signed URL a browser uploads an attachment or a site plan to (G-139); the screen's own procedure then takes the `uploadKey`.
  directUploads: router({
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), purpose: z.enum(DIRECT_UPLOAD_PURPOSES), fileName: z.string().trim().min(1).max(255), contentType: z.string().trim().min(3).max(120) })).mutation(({ ctx, input }) => createDirectUpload({ userId: ctx.user.id, ...input })),
  }),
  documents: router({
    getProjectRegister: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getProjectDocumentsForTenant({ userId: ctx.user.id, ...input })),
    createWithVersion: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), documentNumber: z.string().trim().min(1).max(120), title: z.string().trim().min(2).max(255), category: z.enum(["drawing", "specification", "method_statement", "report", "correspondence", "commercial", "other"]), originalName: z.string().trim().min(1).max(255), mimeType: z.string().trim().min(3).max(120), }).and(z.union([z.object({ contentBase64: z.string().min(4).max(14_000_000) }), z.object({ uploadKey: z.string().min(1).max(1024) })]))).mutation(({ ctx, input }) => createProjectDocumentWithVersion({ userId: ctx.user.id, ...input })),
    addVersion: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), documentId: z.string().uuid(), originalName: z.string().trim().min(1).max(255), mimeType: z.string().trim().min(3).max(120), }).and(z.union([z.object({ contentBase64: z.string().min(4).max(14_000_000) }), z.object({ uploadKey: z.string().min(1).max(1024) })]))).mutation(({ ctx, input }) => addProjectDocumentVersion({ userId: ctx.user.id, ...input })),
    transitionStatus: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), documentId: z.string().uuid(), nextStatus: z.enum(["draft", "for_review", "approved", "superseded", "archived"]) })).mutation(({ ctx, input }) => transitionProjectDocumentStatus({ userId: ctx.user.id, ...input })),
  }),
  rfis: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getRfisForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), rfiNumber: z.string().trim().min(1).max(120), subject: z.string().trim().min(2).max(255), question: z.string().trim().min(5).max(10_000), dueAt: z.date().optional() })).mutation(({ ctx, input }) => createRfiForTenant({ userId: ctx.user.id, ...input })),
    transitionStatus: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), rfiId: z.string().uuid(), nextStatus: z.enum(["draft", "submitted", "under_review", "answered", "closed", "cancelled"]) })).mutation(({ ctx, input }) => transitionRfiStatus({ userId: ctx.user.id, ...input })),
  }),
  design: router({
    dashboard: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getDesignDashboard({ userId: ctx.user.id, ...input })),
    drawings: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listDesignDrawings({ userId: ctx.user.id, ...input })),
    revisions: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), drawingId: z.string().uuid() })).query(({ ctx, input }) => listDesignRevisions({ userId: ctx.user.id, ...input })),
    transmittals: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listDesignTransmittals({ userId: ctx.user.id, ...input })),
    comments: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listDesignComments({ userId: ctx.user.id, ...input })),
    submittals: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listDesignSubmittals({ userId: ctx.user.id, ...input })),
    registerDrawing: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), drawingNumber: z.string().trim().min(1).max(120), title: z.string().trim().min(2).max(255), discipline: z.enum(DESIGN_DISCIPLINES), revision: z.string().trim().min(1).max(20), description: z.string().trim().max(500).optional() })).mutation(({ ctx, input }) => registerDesignDrawing({ userId: ctx.user.id, ...input })),
    addRevision: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), drawingId: z.string().uuid(), revision: z.string().trim().min(1).max(20), description: z.string().trim().max(500).optional() })).mutation(({ ctx, input }) => addDesignRevision({ userId: ctx.user.id, ...input })),
    cancelDrawing: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), drawingId: z.string().uuid() })).mutation(({ ctx, input }) => cancelDesignDrawing({ userId: ctx.user.id, ...input })),
    approveDrawing: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), drawingId: z.string().uuid() })).mutation(({ ctx, input }) => approveDesignDrawing({ userId: ctx.user.id, ...input })),
    createTransmittal: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), transmittalNumber: z.string().trim().min(1).max(120), direction: z.enum(TRANSMITTAL_DIRECTIONS), counterparty: z.string().trim().min(2).max(255), subject: z.string().trim().min(2).max(255), revisionIds: z.array(z.string().uuid()).min(1).max(200) })).mutation(({ ctx, input }) => createDesignTransmittal({ userId: ctx.user.id, ...input })),
    transitionTransmittal: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), transmittalId: z.string().uuid(), nextStatus: z.enum(["sent", "acknowledged"]) })).mutation(({ ctx, input }) => transitionDesignTransmittal({ userId: ctx.user.id, ...input })),
    raiseComment: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), drawingId: z.string().uuid(), commentNumber: z.string().trim().min(1).max(120), raisedBy: z.string().trim().min(2).max(255), severity: z.enum(COMMENT_SEVERITIES), commentText: z.string().trim().min(3).max(4000), dueAt: z.date().optional() })).mutation(({ ctx, input }) => raiseDesignComment({ userId: ctx.user.id, ...input })),
    transitionComment: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), commentId: z.string().uuid(), nextStatus: z.enum(COMMENT_STATUSES), responseText: z.string().trim().max(4000).optional() })).mutation(({ ctx, input }) => transitionDesignComment({ userId: ctx.user.id, ...input })),
    createSubmittal: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), submittalNumber: z.string().trim().min(1).max(120), title: z.string().trim().min(2).max(255), discipline: z.enum(DESIGN_DISCIPLINES), drawingId: z.string().uuid().optional(), resubmissionOfId: z.string().uuid().optional(), dueAt: z.date().optional(), consultant: z.string().trim().max(160).optional() })).mutation(({ ctx, input }) => createDesignSubmittal({ userId: ctx.user.id, ...input })),
    transitionSubmittal: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), submittalId: z.string().uuid(), nextStatus: z.enum(["submitted", "replied", "closed"]), replyCode: z.enum(SUBMITTAL_REPLY_CODES).optional(), replyNote: z.string().trim().max(4000).optional() })).mutation(({ ctx, input }) => transitionDesignSubmittal({ userId: ctx.user.id, ...input })),
  }),
  tenders: router({
    suppliers: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listTenderSuppliers({ userId: ctx.user.id, ...input })),
    packages: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), limit: z.number().int().min(1).max(500).optional(), offset: z.number().int().min(0).optional() })).query(({ ctx, input }) => listTenderPackages({ userId: ctx.user.id, ...input })),
    invitees: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), packageId: z.string().uuid() })).query(({ ctx, input }) => listTenderInvitees({ userId: ctx.user.id, ...input })),
    comparison: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), packageId: z.string().uuid() })).query(({ ctx, input }) => getTenderComparison({ userId: ctx.user.id, ...input })),
    createPackage: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), packageCode: z.string().trim().min(1).max(120), title: z.string().trim().min(2).max(255), scopeSummary: z.string().trim().max(4000).optional(), estimateAmount: z.number().finite().min(0).optional(), currency: riyalCurrency("PROJECT_OS_TENDER_CURRENCY_NOT_SAR"), closingAt: z.date().optional() })).mutation(({ ctx, input }) => createTenderPackage({ userId: ctx.user.id, ...input })),
    invite: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), packageId: z.string().uuid(), supplierId: z.string().uuid() })).mutation(({ ctx, input }) => inviteTenderSupplier({ userId: ctx.user.id, ...input })),
    transitionPackage: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), packageId: z.string().uuid(), nextStatus: z.enum(["open", "closed", "cancelled"]) })).mutation(({ ctx, input }) => transitionTenderPackage({ userId: ctx.user.id, ...input })),
    enterBid: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), packageId: z.string().uuid(), supplierId: z.string().uuid(), amount: z.number().finite().positive(), currency: riyalCurrency("PROJECT_OS_TENDER_CURRENCY_NOT_SAR").optional(), durationDays: z.number().int().min(1).max(5000).optional(), validityDays: z.number().int().min(1).max(1000).optional(), notes: z.string().trim().max(4000).optional() })).mutation(({ ctx, input }) => enterTenderBid({ userId: ctx.user.id, ...input })),
    reviseBid: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), bidId: z.string().uuid(), amount: z.number().finite().positive(), durationDays: z.number().int().min(1).max(5000).optional(), validityDays: z.number().int().min(1).max(1000).optional(), notes: z.string().trim().max(4000).optional() })).mutation(({ ctx, input }) => reviseTenderBid({ userId: ctx.user.id, ...input })),
    withdrawBid: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), bidId: z.string().uuid(), reason: z.string().trim().max(500).optional() })).mutation(({ ctx, input }) => withdrawTenderBid({ userId: ctx.user.id, ...input })),
    disqualifyBid: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), bidId: z.string().uuid(), reason: z.string().trim().min(3).max(500) })).mutation(({ ctx, input }) => disqualifyTenderBid({ userId: ctx.user.id, ...input })),
    addAdjustment: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), bidId: z.string().uuid(), kind: z.enum(ADJUSTMENT_KINDS), description: z.string().trim().min(3).max(500), amount: z.number().finite().refine(value => value !== 0) })).mutation(({ ctx, input }) => addTenderBidAdjustment({ userId: ctx.user.id, ...input })),
    removeAdjustment: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), adjustmentId: z.string().uuid() })).mutation(({ ctx, input }) => removeTenderBidAdjustment({ userId: ctx.user.id, ...input })),
    award: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), packageId: z.string().uuid(), bidId: z.string().uuid(), contractCode: z.string().trim().min(1).max(70), justification: z.string().trim().max(2000).optional() })).mutation(({ ctx, input }) => awardTender({ userId: ctx.user.id, ...input })),
  }),
  ncrs: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getNcrsForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), ncrNumber: z.string().trim().min(1).max(120), title: z.string().trim().min(2).max(255), description: z.string().trim().min(5).max(10_000), dueAt: z.date().optional(), pmcUnitId: z.string().uuid().optional(), pmcActivityDefinitionId: z.string().uuid().optional() })).mutation(({ ctx, input }) => createNcrForTenant({ userId: ctx.user.id, ...input })),
    transitionStatus: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), ncrId: z.string().uuid(), nextStatus: z.enum(["open", "under_investigation", "corrective_action", "verification", "closed", "cancelled"]) })).mutation(({ ctx, input }) => transitionNcrStatus({ userId: ctx.user.id, ...input })),
  }),
  hse: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getHseObservationsForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), observationNumber: z.string().trim().min(1).max(120), title: z.string().trim().min(2).max(255), description: z.string().trim().min(5).max(10_000), category: z.enum(["safety", "health", "environment"]), severity: z.enum(["low", "medium", "high", "critical"]), dueAt: z.date().optional() })).mutation(({ ctx, input }) => createHseObservationForTenant({ userId: ctx.user.id, ...input })),
    transitionStatus: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), observationId: z.string().uuid(), nextStatus: z.enum(["open", "assigned", "remediation", "verification", "closed", "cancelled"]) })).mutation(({ ctx, input }) => transitionHseObservationStatus({ userId: ctx.user.id, ...input })),
  }),
  fieldReports: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getFieldReportsForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportNumber: z.string().trim().min(1).max(120), reportType: z.enum(["daily", "inspection", "progress"]), reportedAt: z.date(), shift: z.enum(["day", "night"]), workforceCount: z.number().int().min(0).max(100_000), weather: z.string().trim().max(160).optional(), summary: z.string().trim().min(5).max(10_000) })).mutation(({ ctx, input }) => createFieldReportForTenant({ userId: ctx.user.id, ...input })),
    transitionStatus: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reportId: z.string().uuid(), nextStatus: z.enum(["draft", "submitted", "reviewed", "approved", "rejected"]) })).mutation(({ ctx, input }) => transitionFieldReportStatus({ userId: ctx.user.id, ...input })),
  }),
  qualityInspections: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getQualityInspectionsForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), inspectionNumber: z.string().trim().min(1).max(120), inspectionType: z.enum(["hold_point", "witness", "surveillance", "testing"]), inspectedAt: z.date(), outcome: z.enum(["pass", "fail", "conditional"]), summary: z.string().trim().min(5).max(10_000) })).mutation(({ ctx, input }) => createQualityInspectionForTenant({ userId: ctx.user.id, ...input })),
    transitionStatus: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), inspectionId: z.string().uuid(), nextStatus: z.enum(["draft", "submitted", "accepted", "rejected"]) })).mutation(({ ctx, input }) => transitionQualityInspectionStatus({ userId: ctx.user.id, ...input })),
  }),
  purchaseOrders: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getPurchaseOrdersForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), contractId: z.string().uuid().optional(), commitmentId: z.string().uuid().optional(), wbsItemId: z.string().uuid().optional(), supplierId: z.string().uuid().optional(), purchaseOrderNumber: z.string().trim().min(1).max(120), supplierName: z.string().trim().min(2).max(240).optional(), orderDate: z.date(), amount: z.number().finite().positive().max(999_999_999_999.99), currency: riyalCurrency(), summary: z.string().trim().min(5).max(10_000) })).mutation(({ ctx, input }) => createPurchaseOrderForTenant({ userId: ctx.user.id, ...input })),
    transitionStatus: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), purchaseOrderId: z.string().uuid(), nextStatus: z.enum(["draft", "submitted", "approved", "issued", "received", "cancelled"]) })).mutation(({ ctx, input }) => transitionPurchaseOrderStatus({ userId: ctx.user.id, ...input })),
  }),
  resources: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getProjectResourcesForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure
      .input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), resourceCode: z.string().trim().min(1).max(120), name: z.string().trim().min(2).max(255), resourceType: z.enum(["labor", "equipment", "material", "service"]), plannedUnits: z.number().finite().nonnegative(), allocatedUnits: z.number().finite().nonnegative(), unitCost: z.number().finite().nonnegative(), currency: riyalCurrency() }).refine(value => value.allocatedUnits <= value.plannedUnits, { message: "PROJECT_OS_RESOURCE_ALLOCATION_EXCEEDS_PLAN", path: ["allocatedUnits"] }))
      .mutation(({ ctx, input }) => createProjectResourceForTenant({ userId: ctx.user.id, ...input })),
    updateAllocation: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), resourceId: z.string().uuid(), allocatedUnits: z.number().finite().nonnegative() })).mutation(({ ctx, input }) => updateProjectResourceAllocationForTenant({ userId: ctx.user.id, ...input })),
  }),
  assignments: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getEmployeeAssignmentsForTenant({ userId: ctx.user.id, ...input })),
    options: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getEmployeeAssignmentOptionsForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), employeeId: z.string().uuid(), projectResourceId: z.string().uuid(), wbsItemId: z.string().uuid().optional(), activityId: z.string().uuid().optional(), plannedStartAt: z.date(), plannedFinishAt: z.date(), plannedHours: z.number().finite().positive() }).refine(value => value.plannedFinishAt >= value.plannedStartAt, { message: "PROJECT_OS_ASSIGNMENT_WINDOW_INVALID", path: ["plannedFinishAt"] })).mutation(({ ctx, input }) => createEmployeeAssignmentForTenant({ userId: ctx.user.id, ...input })),
    timeEntries: router({
      list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getEmployeeTimeEntriesForTenant({ userId: ctx.user.id, ...input })),
      create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), assignmentId: z.string().uuid(), workDate: z.date(), actualHours: z.number().finite().positive().max(24), reportedProgressPercent: z.number().finite().min(0).max(100).optional() })).mutation(({ ctx, input }) => createEmployeeTimeEntryForTenant({ userId: ctx.user.id, ...input })),
      transition: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), timeEntryId: z.string().uuid(), status: z.enum(["submitted", "approved", "rejected"]) })).mutation(({ ctx, input }) => transitionEmployeeTimeEntryForTenant({ userId: ctx.user.id, ...input })),
    }),
  }),
  performance: router({
    // Q-52: may this account read its own indicators here (linked employee record + read_own)? Asked before get, so «not linked» is not a refused request
    availability: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getOwnPerformanceAvailabilityForTenant({ userId: ctx.user.id, ...input })),
    get: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), employeeId: z.string().uuid().optional() })).query(({ ctx, input }) => getEmployeePerformanceForTenant({ userId: ctx.user.id, ...input })),
    directReports: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listDirectReportsForTenant({ userId: ctx.user.id, ...input })),
    exclude: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), employeeId: z.string().uuid(), sourceType: z.enum(["activity", "action", "rfi", "ncr", "quality_inspection", "field_report", "material_request"]), sourceId: z.string().uuid(), reason: z.string().trim().min(10).max(1000) })).mutation(({ ctx, input }) => createEmployeePerformanceExclusionForTenant({ userId: ctx.user.id, ...input })),
    objections: router({
      create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), statement: z.string().trim().min(20).max(8000) })).mutation(({ ctx, input }) => createEmployeePerformanceObjectionForTenant({ userId: ctx.user.id, ...input })),
      transition: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), objectionId: z.string().uuid(), status: z.enum(["under_review", "resolved", "rejected"]), resolutionNote: z.string().trim().min(10).max(1000).optional() })).mutation(({ ctx, input }) => transitionEmployeePerformanceObjectionForTenant({ userId: ctx.user.id, ...input })),
    }),
  }),
  employees: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getEmployeesForTenant({ userId: ctx.user.id, ...input })),
    attendance: router({
      list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid().optional(), employeeId: z.string().uuid().optional() })).query(({ ctx, input }) => getEmployeeAttendanceForTenant({ userId: ctx.user.id, ...input })),
      create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid().optional(), employeeId: z.string().uuid(), attendanceDate: z.date(), attendanceStatus: z.enum(["present", "absent", "leave", "secondment"]), note: z.string().trim().max(1000).optional() })).mutation(({ ctx, input }) => createEmployeeAttendanceForTenant({ userId: ctx.user.id, ...input })),
      transition: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid().optional(), attendanceId: z.string().uuid(), status: z.enum(["submitted", "approved", "rejected"]) })).mutation(({ ctx, input }) => transitionEmployeeAttendanceForTenant({ userId: ctx.user.id, ...input })),
    }),
    identity: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), employeeId: z.string().uuid() })).query(({ ctx, input }) => getEmployeeIdentityForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), employeeNumber: z.string().trim().min(1).max(80), fullName: z.string().trim().min(2).max(255), jobTitle: z.string().trim().min(2).max(160), department: z.string().trim().min(2).max(160), hireDate: z.date(), nationality: z.string().trim().max(120).optional(), identityDocumentType: z.string().trim().max(80).optional(), identityReference: z.string().trim().max(512).optional(), linkedUserId: z.number().int().positive().optional(), retentionPolicy: z.enum(["standard", "extended", "legal_hold"]).default("standard") })).mutation(({ ctx, input }) => createEmployeeForTenant({ userId: ctx.user.id, ...input })),
    archive: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), employeeId: z.string().uuid() })).mutation(({ ctx, input }) => archiveEmployeeForTenant({ userId: ctx.user.id, ...input })),
    setManager: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), employeeId: z.string().uuid(), reportsToEmployeeId: z.string().uuid().nullable() })).mutation(({ ctx, input }) => setEmployeeManagerForTenant({ userId: ctx.user.id, ...input })),
    contracts: router({
      list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), employeeId: z.string().uuid() })).query(({ ctx, input }) => getEmploymentContractsForTenant({ userId: ctx.user.id, ...input })),
      create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), employeeId: z.string().uuid(), contractType: z.enum(["permanent", "fixed_term", "temporary", "consulting"]), startDate: z.date(), endDate: z.date().optional(), probationEndDate: z.date().optional(), renewalOfContractId: z.string().uuid().optional(), retentionPolicy: z.enum(["standard", "extended", "legal_hold"]).default("standard") }).refine(value => !value.endDate || value.endDate >= value.startDate, { message: "PROJECT_OS_EMPLOYMENT_CONTRACT_DATES_INVALID", path: ["endDate"] }).refine(value => !value.probationEndDate || value.probationEndDate >= value.startDate, { message: "PROJECT_OS_EMPLOYMENT_CONTRACT_DATES_INVALID", path: ["probationEndDate"] })).mutation(({ ctx, input }) => createEmploymentContractForTenant({ userId: ctx.user.id, ...input })),
    }),
    payroll: router({
      capabilities: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getPayrollCapabilitiesForTenant({ userId: ctx.user.id, ...input })),
      runs: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getPayrollRunsForTenant({ userId: ctx.user.id, ...input })),
      allocationProjects: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getPayrollAllocationProjectsForTenant({ userId: ctx.user.id, ...input })),
      allocationOptions: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getPayrollAllocationOptionsForTenant({ userId: ctx.user.id, ...input })),
      salaryStructure: router({
        // Q-100: the active employees' number and name, for whoever sets structures (project.payroll.structure) — not the full register
        employees: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getSalaryStructureEmployeesForTenant({ userId: ctx.user.id, ...input })),
        get: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), employeeId: z.string().uuid() })).query(({ ctx, input }) => getSalaryStructureForTenant({ userId: ctx.user.id, ...input })),
        save: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), employeeId: z.string().uuid(), baseSalary: z.number().finite().nonnegative(), housingAllowance: z.number().finite().nonnegative().default(0), transportAllowance: z.number().finite().nonnegative().default(0), hardshipAllowance: z.number().finite().nonnegative().default(0), gosiRate: z.number().finite().min(0).max(1).default(0), otherDeductions: z.number().finite().nonnegative().default(0), eosAccrualMode: z.enum(["computed", "manual"]).default("computed"), eosMonthlyAccrual: z.number().finite().nonnegative().default(0), currency: riyalCurrency() })).mutation(({ ctx, input }) => saveSalaryStructureForTenant({ userId: ctx.user.id, ...input })),
      }),
      createRun: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), periodStart: z.date(), periodEnd: z.date() }).refine(value => value.periodEnd >= value.periodStart, { message: "PROJECT_OS_PAYROLL_PERIOD_INVALID", path: ["periodEnd"] })).mutation(({ ctx, input }) => createPayrollRunForTenant({ userId: ctx.user.id, ...input })),
      eosLiability: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => getEndOfServiceLiabilityForTenant({ userId: ctx.user.id, ...input })),
      details: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), payrollRunId: z.string().uuid() })).query(({ ctx, input }) => getPayrollRunDetailsForTenant({ userId: ctx.user.id, ...input })),
      transition: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), payrollRunId: z.string().uuid(), status: z.enum(["review", "approved", "paid"]) })).mutation(({ ctx, input }) => transitionPayrollRunForTenant({ userId: ctx.user.id, ...input })),
      allocateByHours: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), payrollEntryId: z.string().uuid() })).mutation(({ ctx, input }) => allocatePayrollEntryByHoursForTenant({ userId: ctx.user.id, ...input })),
      adjustAllocation: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), allocationId: z.string().uuid(), newAmount: z.number().finite().nonnegative(), reason: z.string().trim().min(5).max(500) })).mutation(({ ctx, input }) => adjustPayrollAllocationForTenant({ userId: ctx.user.id, ...input })),
      allocateCost: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), payrollEntryId: z.string().uuid(), projectId: z.string().uuid(), wbsItemId: z.string().uuid().optional(), activityId: z.string().uuid().optional(), amount: z.number().finite().positive(), incurredAt: z.date() })).mutation(({ ctx, input }) => allocateApprovedPayrollCostForTenant({ userId: ctx.user.id, ...input })),
    }),
  }),
  materials: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getMaterialCatalogForTenant({ userId: ctx.user.id, ...input })),
    createMaster: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), code: z.string().trim().min(1).max(120), description: z.string().trim().min(2).max(255), unitOfMeasure: z.string().trim().min(1).max(40), category: z.string().trim().min(2).max(120), referenceSpecification: z.string().trim().max(255).optional() })).mutation(({ ctx, input }) => createMaterialMasterForTenant({ userId: ctx.user.id, ...input })),
    saveProjectOverride: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), materialId: z.string().uuid(), projectDescription: z.string().trim().max(255).optional(), referenceSpecification: z.string().trim().max(255).optional(), reorderLevel: z.number().finite().positive().nullable().optional(), active: z.boolean() })).mutation(({ ctx, input }) => saveProjectMaterialOverrideForTenant({ userId: ctx.user.id, ...input, reorderLevel: input.reorderLevel ?? undefined })),
  }),
  // Q-43 (P2-06): proof of a subcontractor's work without prices (server/workConfirmations.ts).
  workConfirmations: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), subcontractId: z.string().uuid().optional() })).query(({ ctx, input }) => listWorkConfirmations({ userId: ctx.user.id, ...input })),
    // batch 4: the pickers of the preparation screen — no rate, amount or contract value
    options: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => workConfirmationOptions({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({
      tenantId: z.string().uuid(), projectId: z.string().uuid(), subcontractId: z.string().uuid(), confirmationNumber: z.string().trim().min(1).max(60),
      periodStart: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), periodEnd: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), note: z.string().trim().max(500).nullish(),
      lines: z.array(z.discriminatedUnion("kind", [
        z.object({ kind: z.literal("unit"), pmcUnitId: z.string().uuid(), pmcActivityDefinitionId: z.string().uuid(), percent: z.number().finite(), note: z.string().trim().max(300).nullish(), correctsLineId: z.string().uuid().nullish(), historical: z.boolean().optional() }),
        z.object({ kind: z.literal("quantity"), boqItemId: z.string().uuid(), quantity: z.number().finite(), note: z.string().trim().max(300).nullish(), correctsLineId: z.string().uuid().nullish(), historical: z.boolean().optional() }),
      ])).min(1).max(500),
    })).mutation(({ ctx, input }) => createWorkConfirmation({ userId: ctx.user.id, ...input })),
    transition: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), confirmationId: z.string().uuid(), nextStatus: z.enum(["submitted", "approved", "rejected", "cancelled"]), reason: z.string().trim().max(500).nullish() })).mutation(({ ctx, input }) => transitionWorkConfirmation({ userId: ctx.user.id, ...input })),
    // batch 6: how a unit line is priced — per subcontract, an activity → its BOQ item and the item's quantity in one villa (commitment managers; no rate)
    // Q-92: approved / billed / remaining per villa × activity and per BOQ item for one subcontract, and which cells would be billed again (no money)
    billingEligibility: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), subcontractId: z.string().uuid() })).query(({ ctx, input }) => billingEligibility({ userId: ctx.user.id, ...input })),
    activityBoqLinks: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), subcontractId: z.string().uuid() })).query(({ ctx, input }) => listActivityBoqLinks({ userId: ctx.user.id, ...input })),
    setActivityBoqLinks: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), subcontractId: z.string().uuid(),
      links: z.array(z.object({ pmcActivityDefinitionId: z.string().uuid(), boqItemId: z.string().uuid(), quantityPerUnit: z.number().finite() })).max(500) }))
      .mutation(({ ctx, input }) => setActivityBoqLinks({ userId: ctx.user.id, ...input })),
  }),
  // Q-21 (a), batch 1: the strategy centre's register of assumptions, company-wide (server/strategyAssumptions.ts).
  // D126 (owner's order 2026-12-21): the in-product DASHIO Autopilot preview — the person's own file (≤ 3 MB inside the request) through the built Code.gs
  // in memory; writes nothing anywhere and has no export. The trial is Zero Data Entry's (one product, two entry points), through the shared seam in server/zeroDataEntry.ts.
  autopilot: router({
    preview: ownFile("AUTOPILOT").input(z.object({ fileName: z.string().trim().min(1).max(255).regex(/\.(docx|xlsx|csv)$/i), fileBase64: z.string().min(1).max(4_100_000), language: z.enum(["ar", "en"]).optional() }).strict()).mutation(({ ctx, input }) => previewAutopilotForUser({ userId: ctx.user.id, ...input })),
  }),
  strategy: router({
    assumptions: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), module: z.enum(["general", "market"]).optional() })).query(({ ctx, input }) => listStrategyAssumptions({ userId: ctx.user.id, ...input })),
    // Q-21 (a), batch 5: the assumption-risk board (read-only)
    assumptionRisks: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), horizonMonths: z.number().int().min(6).max(120).optional() })).query(({ ctx, input }) => getStrategyAssumptionRisks({ userId: ctx.user.id, ...input })),
    assumptionChanges: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), assumptionId: z.string().uuid() })).query(({ ctx, input }) => getStrategyAssumptionChanges({ userId: ctx.user.id, ...input })),
    createAssumption: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), code: z.string().trim().min(2).max(60).regex(/^[A-Za-z0-9_.-]+$/), ...strategyAssumptionFields })).mutation(({ ctx, input }) => createStrategyAssumption({ userId: ctx.user.id, ...input })),
    updateDraft: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), assumptionId: z.string().uuid(), ...strategyAssumptionFields })).mutation(({ ctx, input }) => updateStrategyAssumptionDraft({ userId: ctx.user.id, ...input })),
    submitAssumption: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), assumptionId: z.string().uuid() })).mutation(({ ctx, input }) => submitStrategyAssumption({ userId: ctx.user.id, ...input })),
    decideAssumption: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), assumptionId: z.string().uuid(), decision: z.enum(["approve", "return"]), reason: z.string().trim().max(500).optional() })).mutation(({ ctx, input }) => decideStrategyAssumption({ userId: ctx.user.id, ...input })),
    requestChange: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), assumptionId: z.string().uuid(), values: strategyValues, reason: z.string().trim().min(1).max(500) })).mutation(({ ctx, input }) => requestStrategyAssumptionChange({ userId: ctx.user.id, ...input })),
    decideChange: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), assumptionId: z.string().uuid(), decision: z.enum(["approve", "reject"]) })).mutation(({ ctx, input }) => decideStrategyAssumptionChange({ userId: ctx.user.id, ...input })),
    // Q-21 (a), batch 6 (unit 5): goals, initiatives and variances (server/strategyGoals.ts)
    goals: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => listStrategyGoals({ userId: ctx.user.id, ...input })),
    createGoal: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), ...strategyGoalFields })).mutation(({ ctx, input }) => createStrategyGoal({ userId: ctx.user.id, ...input })),
    updateGoal: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), goalId: z.string().uuid(), ...strategyGoalFields })).mutation(({ ctx, input }) => updateStrategyGoal({ userId: ctx.user.id, ...input })),
    initiatives: protectedProcedure.input(z.object({ tenantId: z.string().uuid() })).query(({ ctx, input }) => listStrategyInitiatives({ userId: ctx.user.id, ...input })),
    createInitiative: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), ...strategyInitiativeFields })).mutation(({ ctx, input }) => createStrategyInitiative({ userId: ctx.user.id, ...input })),
    updateInitiative: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), initiativeId: z.string().uuid(), ...strategyInitiativeFields })).mutation(({ ctx, input }) => updateStrategyInitiative({ userId: ctx.user.id, ...input })),
    variances: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), assumptionId: z.string().uuid().optional() })).query(({ ctx, input }) => listStrategyVariances({ userId: ctx.user.id, ...input })),
    recordVariance: protectedProcedure.input(z.object({
      tenantId: z.string().uuid(), assumptionId: z.string().uuid(), periodStart: isoDate, periodEnd: isoDate, recurring: z.boolean().optional(), note: z.string().trim().max(500).nullish(),
      actual: z.discriminatedUnion("source", [z.object({ source: z.literal("pipeline") }), z.object({ source: z.literal("manual"), value: z.number().finite(), sampleSize: z.number().int().min(1) })]),
    })).mutation(({ ctx, input }) => recordStrategyVariance({ userId: ctx.user.id, ...input })),
    decideVariance: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), varianceId: z.string().uuid(), decision: z.enum(["adjust_assumption", "initiative"]), reason: z.string().trim().min(1).max(500), values: strategyValues.optional(), initiativeId: z.string().uuid().optional() }))
      .mutation(({ ctx, input }) => decideStrategyVariance({ userId: ctx.user.id, ...input })),
    // Q-21 (a), batch 4: the company's opportunities pipeline (server/strategyOpportunities.ts)
    opportunities: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), status: z.enum(["open", "submitted", "won", "lost", "withdrawn"]).optional() })).query(({ ctx, input }) => listStrategyOpportunities({ userId: ctx.user.id, ...input })),
    createOpportunity: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), ...strategyOpportunityFields })).mutation(({ ctx, input }) => createStrategyOpportunity({ userId: ctx.user.id, ...input })),
    updateOpportunity: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), opportunityId: z.string().uuid(), ...strategyOpportunityFields })).mutation(({ ctx, input }) => updateStrategyOpportunity({ userId: ctx.user.id, ...input })),
    decideOpportunity: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), opportunityId: z.string().uuid(), outcome: z.enum(["won", "lost", "withdrawn"]), decidedAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), winnerCompetitorId: z.string().uuid().nullish(), winningValue: z.number().finite().nullish(), note: z.string().trim().max(500).nullish() })).mutation(({ ctx, input }) => decideStrategyOpportunity({ userId: ctx.user.id, ...input })),
    pipeline: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), months: z.number().int().min(1).max(60).optional() })).query(({ ctx, input }) => getStrategyPipelineSummary({ userId: ctx.user.id, ...input })),
    // Q-21 (a), batch 3: competitors and SWOT (server/strategyCompetitors.ts)
    competitors: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), includeArchived: z.boolean().optional() })).query(({ ctx, input }) => listStrategyCompetitors({ userId: ctx.user.id, ...input })),
    createCompetitor: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), ...strategyCompetitorFields })).mutation(({ ctx, input }) => createStrategyCompetitor({ userId: ctx.user.id, ...input })),
    updateCompetitor: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), competitorId: z.string().uuid(), archived: z.boolean().optional(), ...strategyCompetitorFields })).mutation(({ ctx, input }) => updateStrategyCompetitor({ userId: ctx.user.id, ...input })),
    swot: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), includeArchived: z.boolean().optional(), competitorId: z.string().uuid().optional() })).query(({ ctx, input }) => listStrategySwot({ userId: ctx.user.id, ...input })),
    createSwot: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), ...strategySwotFields })).mutation(({ ctx, input }) => createStrategySwot({ userId: ctx.user.id, ...input })),
    updateSwot: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), swotId: z.string().uuid(), archived: z.boolean().optional(), ...strategySwotFields })).mutation(({ ctx, input }) => updateStrategySwot({ userId: ctx.user.id, ...input })),
    // Q-21 (c): the model on the approved assumptions and the backlog (server/strategyAssumptions.ts getStrategyForecast)
    forecast: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), horizonMonths: z.number().int().min(12).max(60).optional() })).query(({ ctx, input }) => getStrategyForecast({ userId: ctx.user.id, ...input })),
    retireAssumption: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), assumptionId: z.string().uuid(), reason: z.string().trim().min(1).max(500) })).mutation(({ ctx, input }) => retireStrategyAssumption({ userId: ctx.user.id, ...input })),
  }),
  // G-104 (D-32 part 2): the stocktake document — open, count, approve (server/stocktakes.ts).
  stocktakes: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listStocktakes({ userId: ctx.user.id, ...input })),
    get: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), stocktakeId: z.string().uuid() })).query(({ ctx, input }) => getStocktake({ userId: ctx.user.id, ...input })),
    open: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), warehouseId: z.string().uuid(), stocktakeNumber: z.string().trim().min(1).max(60), note: z.string().trim().max(500).optional() })).mutation(({ ctx, input }) => openStocktake({ userId: ctx.user.id, ...input })),
    count: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), stocktakeId: z.string().uuid(), counts: z.array(z.object({ lineId: z.string().uuid(), countedQuantity: z.number() })).min(1).max(5000) })).mutation(({ ctx, input }) => recordStocktakeCounts({ userId: ctx.user.id, ...input })),
    approve: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), stocktakeId: z.string().uuid(), reason: z.string().max(500) })).mutation(({ ctx, input }) => approveStocktake({ userId: ctx.user.id, ...input })),
  }),
  // Owner's order 12-12: the cost-and-revenue file of a project — preview (writes nothing), save, undo, approve, and the summary the dashboard and the export read (server/costRevenue.ts)
  // Q-104: the in-product analysis agent — read, analyse, draft only (server/productAgent.ts). A query: it has no mutation, writes nothing and calls no model.
  // Its scope is the PMO board's (project.read / pmo.read / executive.read per assignment); a request to act comes back as a draft with executed: false.
  agent: router({
    ask: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), question: z.string().trim().min(2).max(300) })).query(({ ctx, input }) => askProductAgent({ userId: ctx.user.id, ...input })),
  }),
  costRevenue: router({
    summary: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getCostRevenueSummary({ userId: ctx.user.id, ...input })),
    preview: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), fileName: z.string().trim().min(1).max(255), contentBase64: z.string().min(1).max(4_400_000), approvedPrecastHalalas: z.number().int().nonnegative(), approvedNonPrecastHalalas: z.number().int().nonnegative(), approvedTotalHalalas: z.number().int().nonnegative(), vatRateBp: z.number().int().min(0).max(10000).optional(), toleranceHalalas: z.number().int().min(0).max(1000).optional() })).mutation(({ ctx, input }) => { const { tenantId, projectId, ...rest } = input; return previewCostRevenue({ userId: ctx.user.id, tenantId, projectId }, rest); }),
    save: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), fileName: z.string().trim().min(1).max(255), contentBase64: z.string().min(1).max(4_400_000), approvedPrecastHalalas: z.number().int().nonnegative(), approvedNonPrecastHalalas: z.number().int().nonnegative(), approvedTotalHalalas: z.number().int().nonnegative(), vatRateBp: z.number().int().min(0).max(10000).optional(), toleranceHalalas: z.number().int().min(0).max(1000).optional(), previewHash: z.string().length(64) })).mutation(({ ctx, input }) => { const { tenantId, projectId, ...rest } = input; return saveCostRevenue({ userId: ctx.user.id, tenantId, projectId }, rest); }),
    undo: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), importId: z.string().uuid() })).mutation(({ ctx, input }) => undoCostRevenue({ userId: ctx.user.id, tenantId: input.tenantId, projectId: input.projectId }, input.importId)),
    approve: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), importId: z.string().uuid(), allMatched: z.boolean().optional(), includeRevenue: z.boolean().optional(), decisions: z.array(z.object({ lineId: z.string().uuid(), wbsItemId: z.string().uuid().nullable(), note: z.string().trim().max(500).optional(), revenue: z.boolean().optional() })).max(500).optional() })).mutation(({ ctx, input }) => { const { tenantId, projectId, ...rest } = input; return approveCostRevenueLines({ userId: ctx.user.id, tenantId, projectId }, rest); }),
  }),
  warehouses: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getProjectWarehousesForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), code: z.string().trim().min(1).max(80), name: z.string().trim().min(2).max(160), locationDescription: z.string().trim().max(255).optional() })).mutation(({ ctx, input }) => createProjectWarehouseForTenant({ userId: ctx.user.id, ...input })),
    recordInventory: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), warehouseId: z.string().uuid(), materialId: z.string().uuid(), requisitionId: z.string().uuid().optional(), transactionType: z.enum(["receipt", "issue", "adjustment"]), quantityDelta: z.number().finite().refine(value => value !== 0, { message: "PROJECT_OS_INVENTORY_DELTA_INVALID" }), unitCost: z.number().finite().positive({ message: "PROJECT_OS_INVENTORY_UNIT_COST_INVALID" }).optional(), referenceNumber: z.string().trim().max(120).optional(), note: z.string().trim().max(500).optional(), occurredAt: z.date() })).mutation(({ ctx, input }) => recordWarehouseInventoryTransactionForTenant({ userId: ctx.user.id, ...input })),
    issueToWork: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), warehouseId: z.string().uuid(), materialId: z.string().uuid(), wbsItemId: z.string().uuid(), activityId: z.string().uuid().optional(), issuedQuantity: z.number().finite().positive({ message: "PROJECT_OS_MATERIAL_ISSUE_AMOUNT_INVALID" }), unitCost: z.number().finite().positive({ message: "PROJECT_OS_MATERIAL_ISSUE_AMOUNT_INVALID" }).optional(), referenceNumber: z.string().trim().max(120).optional(), note: z.string().trim().max(500).optional(), issuedAt: z.date(), clientRequestId: z.string().uuid().optional() })).mutation(({ ctx, input: { clientRequestId, ...input } }) => withClientRequest({ tenantId: input.tenantId, userId: ctx.user.id, requestId: clientRequestId, action: "warehouses.issueToWork" }, () => createMaterialIssueForTenant({ userId: ctx.user.id, ...input }))),
    transferInventory: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), sourceWarehouseId: z.string().uuid(), destinationWarehouseId: z.string().uuid(), materialId: z.string().uuid(), quantity: z.number().finite().positive({ message: "PROJECT_OS_INVENTORY_TRANSFER_QUANTITY_INVALID" }), referenceNumber: z.string().trim().max(120).optional(), note: z.string().trim().max(500).optional(), transferredAt: z.date() })).mutation(({ ctx, input }) => transferWarehouseInventoryForTenant({ userId: ctx.user.id, ...input })),
    // Work order 12, item 3
    returnToWarehouse: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), materialIssueId: z.string().uuid(), quantity: z.number().finite().positive({ message: "PROJECT_OS_MATERIAL_RETURN_QUANTITY_INVALID" }), reason: z.string().trim().max(500), returnedAt: z.date(), warehouseId: z.string().uuid().optional(), clientRequestId: z.string().uuid().optional() })).mutation(({ ctx, input: { clientRequestId, ...input } }) => withClientRequest({ tenantId: input.tenantId, userId: ctx.user.id, requestId: clientRequestId, action: "warehouses.returnToWarehouse" }, () => returnMaterialToWarehouseForTenant({ userId: ctx.user.id, ...input }))),
    transferBetweenProjects: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), sourceProjectId: z.string().uuid(), sourceWarehouseId: z.string().uuid(), destinationProjectId: z.string().uuid(), destinationWarehouseId: z.string().uuid(), materialId: z.string().uuid(), quantity: z.number().finite().positive({ message: "PROJECT_OS_INVENTORY_TRANSFER_QUANTITY_INVALID" }), reason: z.string().trim().max(500), transferredAt: z.date(), referenceNumber: z.string().trim().max(120).optional() })).mutation(({ ctx, input }) => transferBetweenProjectsForTenant({ userId: ctx.user.id, ...input })),
    returnableIssues: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listReturnableIssuesForTenant({ userId: ctx.user.id, ...input })),
    transferTargets: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listTransferTargetsForTenant({ userId: ctx.user.id, ...input })),
    stocktake: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), warehouseId: z.string().uuid(), note: z.string().trim().max(500), reference: z.string().trim().max(120).optional(), countedAt: z.date(), lines: z.array(z.object({ materialId: z.string().uuid(), countedQuantity: z.number().finite().min(0) })).min(1).max(2000) })).mutation(({ ctx, input }) => recordStocktakeForTenant({ userId: ctx.user.id, ...input })),
    cellOptions: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getIssueCellOptionsForTenant({ userId: ctx.user.id, ...input })),
    findMaterial: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), warehouseId: z.string().uuid(), query: z.string().trim().min(1).max(120) })).query(({ ctx, input }) => findMaterialForTenant({ userId: ctx.user.id, ...input })),
    // Q-94: materials reserved for a villa against its approved BOQ share and the stock (server/materialReservations.ts)
    reservationOptions: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getMaterialReservationOptions({ userId: ctx.user.id, ...input })),
    reservationBoard: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), warehouseId: z.string().uuid(), materialId: z.string().uuid() })).query(({ ctx, input }) => getMaterialReservationBoard({ userId: ctx.user.id, ...input })),
    reserveForUnit: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), warehouseId: z.string().uuid(), materialId: z.string().uuid(), pmcUnitId: z.string().uuid(), quantity: z.number().finite().positive({ message: "PROJECT_OS_RESERVATION_QUANTITY_INVALID" }), note: z.string().trim().max(500).optional(), clientRequestId: z.string().uuid().optional() })).mutation(({ ctx, input: { clientRequestId, ...input } }) => withClientRequest({ tenantId: input.tenantId, userId: ctx.user.id, requestId: clientRequestId, action: "warehouses.reserveForUnit" }, () => reserveMaterialForUnit({ userId: ctx.user.id, ...input }))),
    releaseReservation: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), reservationId: z.string().uuid(), quantity: z.number().finite().positive({ message: "PROJECT_OS_RELEASE_QUANTITY_INVALID" }).optional() })).mutation(({ ctx, input }) => releaseMaterialReservation({ userId: ctx.user.id, ...input })),
    saveMaterialBoqLink: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), materialId: z.string().uuid(), boqItemId: z.string().uuid(), factor: z.number().finite().positive({ message: "PROJECT_OS_MATERIAL_BOQ_LINK_INVALID" }) })).mutation(({ ctx, input }) => saveMaterialBoqLink({ userId: ctx.user.id, ...input })),
    issueToCell: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), warehouseId: z.string().uuid(), materialId: z.string().uuid(), pmcUnitId: z.string().uuid(), pmcActivityDefinitionId: z.string().uuid(), issuedQuantity: z.number().finite().positive({ message: "PROJECT_OS_MATERIAL_ISSUE_AMOUNT_INVALID" }), issuedAt: z.date(), referenceNumber: z.string().trim().max(120).optional(), note: z.string().trim().max(500).optional(), reservationId: z.string().uuid().optional(), clientRequestId: z.string().uuid().optional() })).mutation(({ ctx, input: { clientRequestId, ...input } }) => withClientRequest({ tenantId: input.tenantId, userId: ctx.user.id, requestId: clientRequestId, action: "warehouses.issueToCell" }, () => issueMaterialToCellForTenant({ userId: ctx.user.id, ...input }))),
  }),
  goodsReceipts: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getGoodsReceiptNotesForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), grnNumber: z.string().trim().min(1).max(120), purchaseOrderId: z.string().uuid(), materialId: z.string().uuid(), receivedQuantity: z.number().finite().nonnegative(), rejectedQuantity: z.number().finite().nonnegative(), unitCost: z.number().finite().positive(), unitOfMeasure: z.string().trim().min(1).max(40), receivedAt: z.date(), receiptMode: z.enum(["warehouse_stock", "direct_to_site"]).default("warehouse_stock"), warehouseId: z.string().uuid().optional(), qualityInspectionId: z.string().uuid().optional(), ncrId: z.string().uuid().optional(), note: z.string().trim().max(10_000).optional(), clientRequestId: z.string().uuid().optional() }).refine(value => value.receivedQuantity + value.rejectedQuantity > 0, { message: "PROJECT_OS_GRN_QUANTITY_INVALID" }).refine(value => value.rejectedQuantity > 0 ? Boolean(value.qualityInspectionId && value.ncrId) : !value.qualityInspectionId && !value.ncrId, { message: "PROJECT_OS_GRN_REJECTION_EVIDENCE_REQUIRED" })).mutation(({ ctx, input: { clientRequestId, ...input } }) => withClientRequest({ tenantId: input.tenantId, userId: ctx.user.id, requestId: clientRequestId, action: "goodsReceipts.create" }, () => createGoodsReceiptNoteForTenant({ userId: ctx.user.id, ...input }))),
  }),
  procurement: router({
    register: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getProcurementRegisterForTenant({ userId: ctx.user.id, ...input })),
    createSupplier: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), code: z.string().trim().min(1).max(80), legalName: z.string().trim().min(2).max(240), contactName: z.string().trim().max(160).optional(), contactEmail: z.string().trim().email().max(254).optional(), contactPhone: z.string().trim().max(60).optional() })).mutation(({ ctx, input }) => createSupplierForTenant({ userId: ctx.user.id, ...input })),
    createRequisition: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), requisitionNumber: z.string().trim().min(1).max(120), supplierId: z.string().uuid().optional(), materialId: z.string().uuid(), wbsItemId: z.string().uuid().optional(), activityId: z.string().uuid().optional(), description: z.string().trim().min(5).max(10_000), requestedQuantity: z.number().finite().positive(), unitOfMeasure: z.string().trim().min(1).max(40), requiredAt: z.date(), warehouseId: z.string().uuid().optional(), subcontractId: z.string().uuid().optional() })).mutation(({ ctx, input }) => createProcurementRequisitionForTenant({ userId: ctx.user.id, ...input })),
    transitionRequisition: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), requisitionId: z.string().uuid(), nextStatus: z.enum(["submitted", "approved", "rejected", "cancelled", "closed"]) })).mutation(({ ctx, input }) => transitionProcurementRequisitionForTenant({ userId: ctx.user.id, ...input })),
    linkPurchaseOrder: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), requisitionId: z.string().uuid(), purchaseOrderId: z.string().uuid() })).mutation(({ ctx, input }) => linkProcurementRequisitionPurchaseOrderForTenant({ userId: ctx.user.id, ...input })),
  }),
  claims: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getClaimsForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), contractId: z.string().uuid().optional(), claimNumber: z.string().trim().min(1).max(120), title: z.string().trim().min(2).max(255), description: z.string().trim().min(5).max(10_000), claimedAmount: z.number().finite().nonnegative(), currency: riyalCurrency() })).mutation(({ ctx, input }) => createClaimForTenant({ userId: ctx.user.id, ...input })),
    transitionStatus: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), claimId: z.string().uuid(), nextStatus: z.enum(["submitted", "under_review", "approved", "rejected", "withdrawn"]), approvedAmount: z.number().finite().nonnegative().optional() })).mutation(({ ctx, input }) => transitionClaimStatus({ userId: ctx.user.id, ...input })),
  }),
  advisor: router({
    project: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), locale: z.enum(EXPORT_LOCALES) })).mutation(({ ctx, input }) => generateProjectAdvisoryForTenant({ userId: ctx.user.id, ...input })),
  }),
  boq: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getBoqItemsForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), wbsItemId: z.string().uuid().optional(), code: z.string().trim().min(1).max(80), description: z.string().trim().min(1), unitOfMeasure: z.string().trim().min(1).max(40), quantity: z.number().finite(), unitRate: z.number().finite(), currency: riyalCurrency().optional() })).mutation(({ ctx, input }) => createBoqItemForTenant({ userId: ctx.user.id, ...input })),
  }),
  subcontracts: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getSubcontractContractsForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), code: z.string().trim().min(1).max(80), title: z.string().trim().min(1).max(255), subcontractorName: z.string().trim().min(1).max(255), supplierId: z.string().uuid().optional(), contractValue: z.number().finite().min(0), retentionPercent: z.number().finite().min(0).max(100).optional(), advancePercent: z.number().finite().min(0).max(100).optional() })).mutation(({ ctx, input }) => createSubcontractContractForTenant({ userId: ctx.user.id, ...input })),
    transitionCertificate: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), certificateId: z.string().uuid(), nextStatus: z.enum(["submitted", "approved", "paid", "cancelled"]) })).mutation(({ ctx, input }) => transitionSubcontractCertificateForTenant({ userId: ctx.user.id, ...input })),
    listCertificates: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), subcontractId: z.string().uuid().optional() })).query(({ ctx, input }) => getSubcontractCertificatesForTenant({ userId: ctx.user.id, ...input })),
    createCertificate: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), subcontractId: z.string().uuid(), certificateNumber: z.string().trim().min(1).max(80), periodStart: z.date(), periodEnd: z.date(), lines: z.array(z.object({ boqItemId: z.string().uuid(), currentQuantity: z.number().finite() })).max(500),
      // Q-43 batch 5: approved work confirmations of this subcontract pulled into the certificate (their quantity lines, priced from BOQ here)
      confirmationIds: z.array(z.string().uuid()).max(100).optional() }).refine(value => value.lines.length > 0 || (value.confirmationIds?.length ?? 0) > 0, { message: "PROJECT_OS_WORK_CONFIRMATION_NOTHING_TO_PULL" })).mutation(({ ctx, input }) => createSubcontractCertificateForTenant({ userId: ctx.user.id, ...input })),
  }),
  projectInvoices: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getProjectCommercialInvoicesForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), invoiceNumber: z.string().trim().min(1).max(80), invoiceDate: z.date(), clientName: z.string().trim().min(1).max(255), amount: z.number().finite().min(0), vatAmount: z.number().finite().min(0), currency: riyalCurrency().optional() })).mutation(({ ctx, input }) => createProjectCommercialInvoiceForTenant({ userId: ctx.user.id, ...input })),
    transitionStatus: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), invoiceId: z.string().uuid(), nextStatus: z.enum(["issued", "paid", "void"]), paidAt: z.date().optional() })).mutation(({ ctx, input }) => transitionProjectCommercialInvoiceStatus({ userId: ctx.user.id, ...input })),
  }),
  changes: router({
    list: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getChangeRequestsForTenant({ userId: ctx.user.id, ...input })),
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), changeNumber: z.string().trim().min(1).max(120), title: z.string().trim().min(2).max(255), description: z.string().trim().min(5).max(10_000), impactScheduleDays: z.number().int().min(0).max(3650), impactCost: z.number().finite().nonnegative(), contractValueImpact: z.number().finite().min(-1_000_000_000_000).max(1_000_000_000_000).optional(), currency: riyalCurrency() })).mutation(({ ctx, input }) => createChangeRequestForTenant({ userId: ctx.user.id, ...input })),
    transitionStatus: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), changeRequestId: z.string().uuid(), nextStatus: z.enum(["draft", "submitted", "under_review", "approved", "rejected", "cancelled"]) })).mutation(({ ctx, input }) => transitionChangeRequestStatus({ userId: ctx.user.id, ...input })),
  }),
  fieldEntry: router({
    context: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getFieldEntryContextForTenant({ userId: ctx.user.id, ...input })),
  }),
  wbs: router({
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), code: z.string().trim().min(1).max(80), name: z.string().trim().min(2).max(255), parentId: z.string().uuid().optional(), plannedValue: z.number().finite().nonnegative().optional() })).mutation(({ ctx, input }) => createWbsItem({ userId: ctx.user.id, ...input })),
  }),
  activities: router({
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), wbsItemId: z.string().uuid().optional(), code: z.string().trim().min(1).max(80), name: z.string().trim().min(2).max(255), plannedValue: z.number().finite().nonnegative().optional(), plannedStartAt: z.date(), plannedFinishAt: z.date() })).mutation(({ ctx, input }) => createActivity({ userId: ctx.user.id, ...input })),
  }),
  schedule: router({
    // Q-23: the live schedule — today against the baseline snapshot, critical by P6 float, planned against actual at the data date, a two-week look-ahead
    live: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getLiveSchedule({ userId: ctx.user.id, ...input })),
    // Q-61 (2): which villa each P6 activity belongs to, and where the schedule and the villas disagree (read only)
    villaLinks: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getScheduleVillaLinks({ userId: ctx.user.id, ...input })),
    // Q-61 (3): which schedule stages each weight group follows, once per project (suggested by name; saved with project.pmc.manage, audited)
    stageMapping: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getScheduleStageMapping({ userId: ctx.user.id, ...input })),
    saveStageMapping: protectedProcedure.input(z.object({
      tenantId: z.string().uuid(), projectId: z.string().uuid(),
      links: z.array(z.object({ groupId: z.string().uuid(), stageCodes: z.array(z.string().trim().min(1).max(80)).max(20), anchor: z.enum(["span", "start", "end"]) })).min(1).max(200),
    })).mutation(({ ctx, input }) => saveScheduleStageMapping({ userId: ctx.user.id, ...input })),
    // Q-61 (4): the planned S-curve per villa / block / model / project from the baseline and the weights, against the site's actual (project.pmc.read)
    // Q-61 (5): a later P6 import adopted as the new baseline — explicit, with a reason, audited (project.schedule.manage / project.manage)
    adoptBaseline: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), snapshotId: z.string().uuid(), reason: z.string().max(500) })).mutation(({ ctx, input }) => adoptScheduleBaseline({ userId: ctx.user.id, ...input })),
    plannedCurve: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getPlannedCurve({ userId: ctx.user.id, ...input })),
    // Q-71 (1) batch 2: each P6 activity's progress computed from the villas' PMC cells (server/activityComputedService.ts), read-only
    computedProgress: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getActivityComputedProgress({ userId: ctx.user.id, ...input })),
    // Q-88: the live schedule's activities linked to weight items (sections) and villas, and each one's planned / actual / variance at the data date
    activityPlan: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => getScheduleActivityPlan({ userId: ctx.user.id, ...input })),
    saveActivityLinks: protectedProcedure.input(z.object({
      tenantId: z.string().uuid(), projectId: z.string().uuid(),
      links: z.array(z.object({ activityId: z.string().uuid(), itemCodes: z.array(z.string().trim().min(1).max(80)).max(50), scope: z.enum(["all", "zones", "blocks", "units"]), scopeValues: z.array(z.string().trim().min(1).max(80)).max(2000) })).min(1).max(500),
    })).mutation(({ ctx, input }) => saveScheduleActivityLinks({ userId: ctx.user.id, ...input })),
    // owner's order 18-12: «accept every suggestion» on the server — only the suggestions whose block scope is verified against the register; the
    // others are returned by name for review (server/scheduleActivityPlan.ts acceptScheduleActivitySuggestions)
    acceptActivitySuggestions: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).mutation(({ ctx, input }) => acceptScheduleActivitySuggestions({ userId: ctx.user.id, ...input })),
    // owner's order 17-12: «update the schedule from the works» — each linked activity's percent from the villas' cells, previewed (nothing written), then
    // confirmed for the activities previewed (server/scheduleFromWorks.ts; project.schedule.manage / project.manage under the PMC feature; audited)
    worksUpdatePreview: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => previewScheduleWorksUpdate({ userId: ctx.user.id, ...input })),
    applyWorksUpdate: protectedProcedure.input(z.object({
      tenantId: z.string().uuid(), projectId: z.string().uuid(),
      // the actual dates: written only as the reviewer decided (accept the suggested date, or enter another); absent = left empty (owner's decision 18-12)
      expected: z.array(z.object({ activityId: z.string().uuid(), to: z.number().finite().min(0).max(100), start: worksDateDecision.nullish(), finish: worksDateDecision.nullish() })).min(1).max(5000),
    })).mutation(({ ctx, input }) => applyScheduleWorksUpdate({ userId: ctx.user.id, ...input })),
    // owner's decision 18-12: an applied update restored from its audit row — the list, the preview of what goes back, and the restore (once per update)
    worksUpdates: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid() })).query(({ ctx, input }) => listScheduleWorksUpdates({ userId: ctx.user.id, ...input })),
    revertWorksUpdatePreview: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), auditId: z.string().uuid() })).query(({ ctx, input }) => previewScheduleWorksRevert({ userId: ctx.user.id, ...input })),
    revertWorksUpdate: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), auditId: z.string().uuid(), expected: z.array(z.string().uuid()).min(1).max(5000) }))
      .mutation(({ ctx, input }) => revertScheduleWorksUpdate({ userId: ctx.user.id, ...input })),
    // Q-23: what changed between two snapshots of the project (an earlier and a later), activity by activity
    compare: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), fromSnapshotId: z.string().uuid(), toSnapshotId: z.string().uuid() })).query(({ ctx, input }) => compareScheduleSnapshots({ userId: ctx.user.id, ...input })),
  }),
  costs: router({
    createActual: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), wbsItemId: z.string().uuid().optional(), amount: z.number().finite().positive(), incurredAt: z.date(), category: z.enum(["materials", "labour", "subcontract", "other"]).optional() })).mutation(({ ctx, input }) => createCostEntry({ userId: ctx.user.id, ...input })),
  }),
  teamHours: router({
    sheet: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), workDate: z.date() })).query(({ ctx, input }) => getTeamHoursSheetForTenant({ userId: ctx.user.id, ...input })),
    save: protectedProcedure
      .input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), workDate: z.date(), entries: z.array(z.object({ assignmentId: z.string().uuid(), actualHours: z.number().gt(0).max(24), reportedProgressPercent: z.number().min(0).max(100).optional() })).min(1).max(200), clientRequestId: z.string().uuid().optional() }))
      .mutation(({ ctx, input: { clientRequestId, ...input } }) => withClientRequest({ tenantId: input.tenantId, userId: ctx.user.id, requestId: clientRequestId, action: "teamHours.save" }, () => createTeamTimeEntriesForTenant({ userId: ctx.user.id, ...input }))),
  }),
  progress: router({
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), wbsItemId: z.string().uuid(), percentComplete: z.number().min(0).max(100), reportedAt: z.date(), clientRequestId: z.string().uuid().optional() })).mutation(({ ctx, input: { clientRequestId, ...input } }) => withClientRequest({ tenantId: input.tenantId, userId: ctx.user.id, requestId: clientRequestId, action: "progress.create" }, () => createProgressEntry({ userId: ctx.user.id, ...input }))),
  }),
  budgets: router({
    create: protectedProcedure.input(z.object({ tenantId: z.string().uuid(), projectId: z.string().uuid(), wbsItemId: z.string().uuid().optional(), costCode: z.string().trim().min(1).max(80), originalAmount: z.number().finite().nonnegative(), currentAmount: z.number().finite().nonnegative() })).mutation(({ ctx, input }) => createBudgetLine({ userId: ctx.user.id, ...input })),
  }),
});

export type AppRouter = typeof appRouter;
