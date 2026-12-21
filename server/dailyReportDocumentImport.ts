// «استيراد التقرير اليومي (Word / PDF)» (owner's order 2026-12-20): the site's daily progress report document read into ONE daily report of the platform, every
// section, after a preview that writes nothing. The reader is server/dailyReportDocument.ts; the gate, the matching and the shape of the answer follow
// server/manpowerImport.ts (the Excel manpower import), and reuse its normalised name matching (shared/manpowerSheet.ts).
//
// Who and when: the report's own preparer with the save's permission (project.field.manage and the site section), on a draft or a report sent back; a sent or
// approved report is refused. Owner 2026-12-21: what the project's lists lack (a company, the generic labour role, a machine) is ADDED by default under that same
// permission — no blocking choice; the preview says so and the person may map or skip it — and the audit row names every addition (and whether the person
// holds the reference-lists permission, project.manage). What matches goes under the existing entry (two of one name: the first).
// The file travels inside the request (at most 3 MB) or, larger, through the direct upload (purpose «dailyReportDocument», at most 20 MB).
//
// What goes where (each rule is stated in the preview):
//   - header: the date must be the report's day, or the person says so explicitly; the weather goes into the field when its word is one of the field's
//     options (clear, cloudy, rain, dust, hot, windy), the wind likewise (calm, light, moderate, strong — or from a speed in km/h); the temperature field takes
//     the day's MAXIMUM of a range («12 - 19 °C» → 20); the working hours take the length of «6:30 AM to 4:30 PM» (9). What a field cannot hold (the weather's
//     own word, the range, the speed, the hours as written, the file's report number) is written as a block of notes at the end of the summary; a later import
//     replaces that block, never the person's own text above it.
//   - manpower: the file gives per company a direct and an indirect count. A company matches by its normalised name; the file's FIRST company is the project's
//     main contractor when its name matches none (as the Excel import's first column). Each count goes into the labour matrix (day shift) under one role per
//     category, chosen in the preview (a generic «general labourer» / «indirect staff» role when the project has one, or a generic role added by whoever may).
//     A labour section already filled (the Excel import's per-role breakdown) is kept when its company totals equal the file's («matches»); when they differ the
//     person chooses: replace it or keep it.
//   - equipment: a machine matches the project's register by its normalised type (or type and model, or plate); unmatched: added by default (or map, or skip).
//   - work: a row becomes a work line; it is tied to a villa's activity only when its area names one of the project's units AND its activity names one of that
//     unit's model's activities — with no reported status, so nothing in the platform's progress moves by the import. Otherwise a free-text line: the activity
//     is the line's own text (its label), the area, unit, cumulative and remarks labelled parts of its notes, the planned and today's quantities in their fields. The report's earlier work lines are replaced.
//   - inspections: the report counts its WIRs and RFIs itself; the file's counts are shown beside the platform's, never written.
//   - materials, HSE, constraints, the next day: into the report's own lists (each replaced). A list a specialist already wrote (the QA/QC or HSE engineer's
//     section) is kept and the file's rows go into the notes instead; a material without a quantity likewise.
//   - photos: every picture of the Word file's «Photos» section, with its caption, through the report's photo store (its type and size rules; at most 30 a
//     report); a picture already imported into this report is not added twice. The PDF carries no pictures for this reader.
//   - approval: the names are shown in the preview only; the platform's own approval chain is not touched and no name is stored.
// Confirm writes everything in one transaction (the photos are stored first and their keys referenced; on any failure they are removed and nothing of the
// report changes) with one audit row `site_report.document_imported`. The same file imported again into the same report writes nothing and says so.
import { activityItemLabel } from "../shared/activityCodes";
import { createHash, randomUUID } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { auditLogs, pmcActivityDefinitions, pmcUnits, projectCompanies, projectEquipment, projectLabourRoles, siteDailyReportEquipment, siteDailyReportLabour, siteDailyReportLines, siteDailyReportPhotos, siteDailyReports } from "../drizzle/schema";
import { assertProjectWithinTenant, getDb, getTenantAccessSnapshot } from "./db";
import { assertTenantAccess, holdsPermission } from "./domain/authorization";
import { DAILY_REPORT_LIMITS, getSiteDailyReportForTenant, HSE_KINDS, imageKind, MAX_PHOTO_BYTES, MAX_PHOTOS_PER_REPORT, sectionsOf, writeSections, type ReportHseInput, type ReportMaterialInput, type ReportObstacleInput, type ReportTomorrowInput } from "./siteReports";
import { DOCUMENT_MAX_BYTES, documentDate, parseDailyReportDocument, type DocumentProblem, type ParsedDailyReportDocument } from "./dailyReportDocument";
import { takeDirectUpload } from "./directUploadKeys";
import { storageDelete, storagePut } from "./storage";
import { normalizeCompanyName, normalizeName, roleMatchKey } from "../shared/manpowerSheet";
import { DOCUMENT_NOTES_TITLES, documentNoteLabels, type DocumentLocale } from "../shared/dailyReportDocumentNotes";

type Scope = { userId: number; tenantId: string; projectId: string };
export const DOCUMENT_IMPORT_INLINE_MAX_BYTES = 3 * 1024 * 1024;
export type DocumentDecision = { action: "map"; id: string } | { action: "add" } | { action: "skip" };
export type DocumentImportInput = Scope & {
  reportId: string; fileName: string; fileBase64?: string; uploadKey?: string; locale?: DocumentLocale; acceptDate?: boolean;
  companyChoices?: Record<string, DocumentDecision>; roleChoices?: Partial<Record<"direct" | "indirect", DocumentDecision>>; equipmentChoices?: Record<string, DocumentDecision>; labourMode?: "replace" | "keep";
};
const refuse = (code: "BAD_REQUEST" | "NOT_FOUND" | "CONFLICT" | "FORBIDDEN", message: string) => new TRPCError({ code, message });
const mine = <T extends { tenantId: unknown; projectId: unknown }>(table: T, input: Scope) => and(eq(table.tenantId as never, input.tenantId), eq(table.projectId as never, input.projectId));
const AUDIT_ACTION = "site_report.document_imported";
const WEATHER_WORDS: Array<[string, string[]]> = [
  ["clear", ["clear", "sunny", "fair", "fine", "صافي", "صاف", "مشمس", "صحو"]], ["cloudy", ["cloudy", "overcast", "partly cloudy", "غائم", "غيوم", "غائم جزئيا"]],
  ["rain", ["rain", "rainy", "showers", "drizzle", "مطر", "ممطر", "امطار"]], ["dust", ["dust", "dusty", "sandstorm", "sand storm", "غبار", "مغبر", "عاصفه رمليه", "اتربه"]],
  ["hot", ["hot", "extreme heat", "very hot", "heat", "حار", "حار جدا", "حراره شديده"]], ["windy", ["windy", "strong wind", "رياح", "عاصف"]],
];
const WIND_WORDS: Array<[string, string[]]> = [["calm", ["calm", "still", "ساكنه", "هادئه", "ساكن"]], ["light", ["light", "low", "breeze", "خفيفه", "خفيف"]], ["moderate", ["moderate", "medium", "معتدله", "متوسطه", "معتدل"]], ["strong", ["strong", "high", "gusty", "قويه", "شديده", "قوي"]]];
const GENERIC_DIRECT = ["general labourer", "general laborer", "labourer", "laborer", "direct labour", "direct labor", "direct manpower", "عامل عادي", "عماله مباشره", "عمال"];
const GENERIC_INDIRECT = ["indirect staff", "indirect manpower", "indirect labour", "staff", "عماله غير مباشره", "موظفون", "الطاقم"];
const GENERIC_NAMES: Record<DocumentLocale, { direct: string; indirect: string }> = { ar: { direct: "عمالة مباشرة", indirect: "عمالة غير مباشرة" }, en: { direct: "Direct manpower", indirect: "Indirect manpower" }, ur: { direct: "براہِ راست افرادی قوت", indirect: "بالواسطہ افرادی قوت" } };

/** The word of a list the text says first («Moderate - 11 km/h» → moderate), or null. */
const wordOf = (table: Array<[string, string[]]>, text: string | null) => {
  if (!text) return null;
  const key = normalizeName(text);
  for (const [value, words] of table) if (words.some(word => { const w = normalizeName(word); return key === w || key.startsWith(`${w} `) || key.endsWith(` ${w}`) || key.includes(` ${w} `); })) return value;
  return null;
};
const numbersIn = (text: string) => Array.from(text.replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660)).matchAll(/-?\d+(?:\.\d+)?/g)).map(m => Number(m[0]));
/** The temperature field's value: one figure as written, a range's maximum. */
export function temperatureOf(text: string | null) {
  if (!text) return null;
  const values = numbersIn(text.replace(/(\d)\s*[-–—]\s*(\d)/g, "$1 $2"));
  return values.length ? Math.max(...values) : null;
}
/** The working hours as a length: «6:30 AM to 4:30 PM» → 9, «07:00 - 16:30» → 9.5, «10 hours» → 10. */
export function workHoursOf(text: string | null) {
  if (!text) return null;
  const times = Array.from(text.matchAll(/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m\.|p\.m\.|ص|م)?/gi)).map(m => ({ h: Number(m[1]), m: Number(m[2] ?? 0), half: (m[3] ?? "").toLowerCase().replace(/\./g, ""), hasMinutes: m[2] !== undefined }));
  if (times.length >= 2 && (times[0].hasMinutes || times[0].half || times[1].hasMinutes || times[1].half)) {
    const at = (t: (typeof times)[number]) => { let h = t.h % 12; if (t.half === "pm" || t.half === "م") h += 12; else if (!t.half && t.h === 12) h = 12; else if (!t.half) h = t.h; return h + t.m / 60; };
    let length = at(times[1]) - at(times[0]); if (length <= 0) length += 24;
    return length > 0 && length <= 24 ? Math.round(length * 10) / 10 : null;
  }
  const single = numbersIn(text);
  return single.length === 1 && single[0] > 0 && single[0] <= 24 ? single[0] : null;
}
const windOf = (text: string | null) => {
  const word = wordOf(WIND_WORDS, text);
  if (word || !text) return word;
  const speed = /(\d+(?:\.\d+)?)\s*(km\/?h|kmh|كم)/i.exec(text);
  if (!speed) return null;
  const v = Number(speed[1]);
  return v < 2 ? "calm" : v < 20 ? "light" : v < 39 ? "moderate" : "strong";
};
/** A villa named by the work row's area («Villa 12», «V-12», «فيلا ١٢», «12»). */
const unitNumberOf = (area: string | null) => {
  if (!area) return null;
  const key = normalizeName(area);
  const m = /^(?:villa|unit|v|house|فيلا|الفيلا|وحده|الوحده)?\s*(\d{1,5})$/.exec(key);
  return m ? Number(m[1]) : null;
};
const hseKindOf = (item: string): (typeof HSE_KINDS)[number] | null => {
  const key = normalizeName(item);
  if (/near miss|شبه حادث|حوادث وشيكه/.test(key)) return /incident|حادث/.test(key.replace(/near miss|شبه حادث/g, "")) ? "incident" : "near_miss";
  if (/incident|accident|injur|حادث|اصابه/.test(key)) return "incident";
  if (/violation|مخالف/.test(key)) return "violation";
  if (/corrective|action|تصحيح|اجراء/.test(key)) return "corrective_action";
  if (/meeting|toolbox|talk|induction|briefing|اجتماع|توعيه|حديث/.test(key)) return "meeting";
  return null;
};

/** The gate of the import: the save's own (tenant, project, permission, licence), and the reference-lists permission for adding to the lists. */
async function gate(input: Scope) {
  const db = await getDb();
  if (!db) throw new Error("Database connection is not available");
  const snapshot = await getTenantAccessSnapshot({ userId: input.userId, tenantId: input.tenantId });
  if (!snapshot) throw refuse("FORBIDDEN", "PROJECT_OS_TENANT_ACCESS_DENIED");
  assertTenantAccess(snapshot, { tenantId: input.tenantId, product: "PROJECT", permission: "project.field.manage", scope: { type: "project", id: input.projectId } });
  await assertProjectWithinTenant({ tenantId: input.tenantId, projectId: input.projectId });
  const access = await sectionsOf(input);
  if (!access.edit.includes("site")) throw refuse("FORBIDDEN", "PROJECT_OS_SITE_REPORT_SECTION_NOT_YOURS");
  // owner 2026-12-21 («أي شيء غير مدرج أضفه فورًا»): the import adds what the project's lists lack under the save's own permission, so a site engineer's import
  // works without the reference-lists permission; every addition is named in the import's audit row (and whether the person held that permission)
  return { db, canAddToLists: true, holdsListsPermission: holdsPermission(snapshot, "project.manage", { type: "project", id: input.projectId }) };
}

async function fileBytes(input: DocumentImportInput) {
  if (input.uploadKey) {
    const taken = await takeDirectUpload({ tenantId: input.tenantId, projectId: input.projectId, purpose: "dailyReportDocument", uploadKey: input.uploadKey, maxBytes: DOCUMENT_MAX_BYTES, tooLarge: "PROJECT_OS_DAILY_DOC_FILE_TOO_LARGE" });
    return { bytes: taken.bytes, discard: taken.discard };
  }
  if (!input.fileBase64) throw refuse("BAD_REQUEST", "PROJECT_OS_DAILY_DOC_FILE_MISSING");
  const bytes = Buffer.from(input.fileBase64, "base64");
  if (!bytes.length) throw refuse("BAD_REQUEST", "PROJECT_OS_DAILY_DOC_FILE_INVALID");
  if (bytes.length > DOCUMENT_IMPORT_INLINE_MAX_BYTES) throw refuse("BAD_REQUEST", "PROJECT_OS_DAILY_DOC_FILE_TOO_LARGE");
  return { bytes, discard: async () => undefined };
}

type Match = { id: string; name: string } | null;
type Plan = Awaited<ReturnType<typeof planImport>>;

/** Everything the preview shows and the confirm writes, computed the same way for both. Writes nothing. */
async function planImport(input: DocumentImportInput) {
  const { db, canAddToLists, holdsListsPermission } = await gate(input);
  const [report] = await db.select({ id: siteDailyReports.id, reportDate: siteDailyReports.reportDate, status: siteDailyReports.status }).from(siteDailyReports)
    .where(and(mine(siteDailyReports, input), eq(siteDailyReports.id, input.reportId), eq(siteDailyReports.preparedByUserId, input.userId), sql`${siteDailyReports.contractorId} IS NULL`)).limit(1);
  if (!report) throw refuse("NOT_FOUND", "PROJECT_OS_SITE_REPORT_NOT_FOUND");
  if (report.status !== "draft" && report.status !== "rejected") throw refuse("CONFLICT", "PROJECT_OS_SITE_REPORT_LOCKED");
  const file = await fileBytes(input);
  const sha256 = createHash("sha256").update(file.bytes).digest("hex");
  const parsed = await parseDailyReportDocument(file.bytes, input.fileName);
  const locale: DocumentLocale = input.locale ?? "ar";
  const label = documentNoteLabels(locale);

  const [current, companies, roles, machines, units, definitions, audits] = await Promise.all([
    getSiteDailyReportForTenant({ ...input, reportId: report.id }),
    db.select({ id: projectCompanies.id, name: projectCompanies.name, role: projectCompanies.role, active: projectCompanies.active }).from(projectCompanies).where(mine(projectCompanies, input)),
    db.select({ id: projectLabourRoles.id, name: projectLabourRoles.name, category: projectLabourRoles.category, defaultKey: projectLabourRoles.defaultKey, active: projectLabourRoles.active }).from(projectLabourRoles).where(mine(projectLabourRoles, input)),
    db.select({ id: projectEquipment.id, equipmentType: projectEquipment.equipmentType, model: projectEquipment.model, plateOrSize: projectEquipment.plateOrSize, active: projectEquipment.active }).from(projectEquipment).where(mine(projectEquipment, input)),
    db.select({ id: pmcUnits.id, number: pmcUnits.unitNumber, modelCode: pmcUnits.modelCode }).from(pmcUnits).where(mine(pmcUnits, input)),
    db.select({ id: pmcActivityDefinitions.id, modelCode: pmcActivityDefinitions.modelCode, code: pmcActivityDefinitions.code, name: pmcActivityDefinitions.name, nameEn: pmcActivityDefinitions.nameEn }).from(pmcActivityDefinitions).where(mine(pmcActivityDefinitions, input)),
    db.select({ metadata: auditLogs.metadata }).from(auditLogs).where(and(eq(auditLogs.tenantId, input.tenantId), eq(auditLogs.entityType, "site_daily_report"), eq(auditLogs.entityId, report.id), eq(auditLogs.action, AUDIT_ACTION))).orderBy(desc(auditLogs.createdAt)).limit(20),
  ]);
  const earlier = audits.map(row => { try { return JSON.parse(String(row.metadata ?? "{}")) as { sha256?: string; photoHashes?: string[] }; } catch { return {}; } });
  const warnings: DocumentProblem[] = [...parsed.warnings];
  const notes: string[] = [];
  const choiceProblem = (choice: DocumentDecision | undefined, valid: (id: string) => boolean) => (choice?.action === "map" && !valid(choice.id) ? "CHOICE_INVALID" : choice?.action === "add" && !canAddToLists ? "ADD_NOT_ALLOWED" : null);

  // ---------------------------------------------------------------- header
  const h = parsed.header;
  const dateMatches = h.date === report.reportDate;
  const weather = wordOf(WEATHER_WORDS, h.weather);
  let temperature = temperatureOf(h.temperature);
  if (temperature !== null && (temperature < DAILY_REPORT_LIMITS.temperatureMin || temperature > DAILY_REPORT_LIMITS.temperatureMax)) { warnings.push({ code: "TEMPERATURE_OUT_OF_RANGE", section: "header", detail: h.temperature ?? undefined }); temperature = null; }
  const wind = windOf(h.wind);
  const workHours = workHoursOf(h.workingHours);
  if (h.reportNo) notes.push(`${label.reportNo}: ${h.reportNo}`);
  if (h.weather && (!weather || normalizeName(h.weather) !== weather)) notes.push(`${label.weather}: ${h.weather}`);
  if (h.temperature && (temperature === null || String(temperature) !== (h.temperature.match(/-?\d+(?:\.\d+)?/g) ?? []).join(""))) notes.push(`${label.temperature}: ${h.temperature}`);
  if (h.wind && (!wind || normalizeName(h.wind) !== wind)) notes.push(`${label.wind}: ${h.wind}`);
  if (h.workingHours && (workHours === null || String(workHours) !== h.workingHours.trim())) notes.push(`${label.workingHours}: ${h.workingHours}`);
  const header = {
    weather: { file: h.weather, value: weather, rule: weather ? "option" : h.weather ? "notes" : "empty" },
    temperature: { file: h.temperature, value: temperature, rule: temperature === null ? (h.temperature ? "notes" : "empty") : /\d\s*[-–—]\s*\d/.test(h.temperature ?? "") ? "max" : "value" },
    wind: { file: h.wind, value: wind, rule: wind ? "option" : h.wind ? "notes" : "empty" },
    workHours: { file: h.workingHours, value: workHours, rule: workHours === null ? (h.workingHours ? "notes" : "empty") : "length" },
  };

  // ---------------------------------------------------------------- manpower
  const activeCompanies = companies.filter(company => company.active);
  const main = activeCompanies.find(company => company.role === "main") ?? null;
  const companyPlans = parsed.manpower.map((row, index) => {
    const key = normalizeCompanyName(row.company) || `row${index + 1}`;
    const byName = activeCompanies.filter(item => normalizeCompanyName(item.name) === normalizeCompanyName(row.company));
    const auto: { match: Match; by: "name" | "main" } | null = byName.length === 1 ? { match: { id: byName[0].id, name: byName[0].name }, by: "name" } : index === 0 && main && !byName.length ? { match: { id: main.id, name: main.name }, by: "main" } : null;
    const choice = input.companyChoices?.[key];
    const problem = choiceProblem(choice, id => activeCompanies.some(item => item.id === id));
    const direct = row.direct ?? (row.indirect === null ? row.total ?? 0 : 0); const indirect = row.indirect ?? 0;
    const base = { key, name: row.company, direct, indirect, total: direct + indirect, isFirst: index === 0, problem };
    if (choice && !problem) {
      if (choice.action === "map") { const target = activeCompanies.find(item => item.id === choice.id)!; return { ...base, match: { id: target.id, name: target.name } as Match, matchedBy: "choice" as const, decision: "map" as const }; }
      return { ...base, match: null as Match, matchedBy: null, decision: choice.action };
    }
    if (auto) return { ...base, match: auto.match, matchedBy: auto.by, decision: "matched" as const };
    // two of the project's companies by the same name: the first one (the import goes under an existing entry, never a second copy)
    if (byName.length > 1) return { ...base, match: { id: byName[0].id, name: byName[0].name } as Match, matchedBy: "name" as const, decision: "matched" as const };
    // not on the project's list: added to it by default (the preview says so and the person may map or skip it instead)
    return { ...base, match: null as Match, matchedBy: null, decision: base.total > 0 ? ("add" as const) : ("skip" as const), auto: base.total > 0 };
  });
  for (const row of parsed.manpower) if (row.direct === null && row.indirect === null && row.total !== null) warnings.push({ code: "ONLY_TOTAL", section: "manpower", detail: row.company });
  const needs = { direct: companyPlans.some(plan => plan.decision !== "skip" && plan.direct > 0), indirect: companyPlans.some(plan => plan.decision !== "skip" && plan.indirect > 0) };
  const activeRoles = roles.filter(role => role.active);
  const rolePlans = (["direct", "indirect"] as const).map(category => {
    const own = activeRoles.filter(role => role.category === category);
    const generic = (category === "direct" ? GENERIC_DIRECT : GENERIC_INDIRECT).map(normalizeName);
    const auto = own.find(role => role.defaultKey === (category === "direct" ? "general_labourer" : "indirect_staff")) ?? own.find(role => generic.includes(normalizeName(role.name))) ?? null;
    const choice = input.roleChoices?.[category];
    const addName = GENERIC_NAMES[locale][category];
    const taken = roles.find(role => role.name.trim().toLowerCase() === addName.toLowerCase()) ?? null;
    let problem = choice?.action === "skip" ? "CHOICE_INVALID" : choiceProblem(choice, id => own.some(role => role.id === id));
    if (!problem && choice?.action === "add" && taken) problem = "NAME_TAKEN";
    const base = { category, needed: needs[category], addName, problem, options: own.map(role => ({ id: role.id, name: role.name })) };
    if (choice && !problem) {
      if (choice.action === "map") { const target = own.find(role => role.id === choice.id)!; return { ...base, match: { id: target.id, name: target.name } as Match, decision: "map" as const }; }
      return { ...base, match: null as Match, decision: "add" as const };
    }
    if (auto) return { ...base, match: { id: auto.id, name: auto.name } as Match, decision: "matched" as const };
    // no generic role of this category: the generic one is added by default, unless its name is already used (another category, or an inactive role)
    if (needs[category] && !taken) return { ...base, match: null as Match, decision: "add" as const, auto: true };
    return { ...base, match: null as Match, decision: needs[category] ? ("undecided" as const) : ("none" as const) };
  });
  const roleId = (category: "direct" | "indirect") => { const plan = rolePlans.find(item => item.category === category)!; return plan.match?.id ?? (plan.decision === "add" ? `new:role:${category}` : null); };
  const labourTarget = new Map<string, { companyId: string; labourRoleId: string; shift: "day"; headcount: number }>();
  for (const plan of companyPlans) {
    const companyId = plan.match?.id ?? (plan.decision === "add" ? `new:company:${plan.key}` : null);
    if (!companyId) continue;
    for (const category of ["direct", "indirect"] as const) {
      const count = plan[category]; const role = roleId(category);
      if (!count || !role) continue;
      if (count > DAILY_REPORT_LIMITS.labourPerCell) warnings.push({ code: "HEADCOUNT_TOO_LARGE", section: "manpower", detail: `${plan.name}: ${count}` });
      const key = `${companyId}|${role}|day`;
      const existing = labourTarget.get(key);
      if (existing) existing.headcount += count; else labourTarget.set(key, { companyId, labourRoleId: role, shift: "day", headcount: count });
    }
  }
  // the labour section as it stands, per company and category, against the file's
  const nowByCompany = new Map<string, { direct: number; indirect: number }>();
  for (const row of current.labour) { const entry = nowByCompany.get(row.companyId) ?? { direct: 0, indirect: 0 }; entry[row.category as "direct" | "indirect"] += row.headcount; nowByCompany.set(row.companyId, entry); }
  const fileByCompany = new Map<string, { direct: number; indirect: number }>();
  for (const plan of companyPlans) { const id = plan.match?.id ?? (plan.decision === "add" ? `new:company:${plan.key}` : null); if (!id) continue; const entry = fileByCompany.get(id) ?? { direct: 0, indirect: 0 }; entry.direct += plan.direct; entry.indirect += plan.indirect; fileByCompany.set(id, entry); }
  const sameTotals = Array.from(new Set([...Array.from(nowByCompany.keys()), ...Array.from(fileByCompany.keys())])).every(id => { const a = nowByCompany.get(id) ?? { direct: 0, indirect: 0 }; const b = fileByCompany.get(id) ?? { direct: 0, indirect: 0 }; return a.direct === b.direct && a.indirect === b.indirect; });
  const labourState: "empty" | "matches" | "differs" | "none" = !parsed.found.includes("manpower") ? "none" : current.labour.length === 0 ? "empty" : sameTotals ? "matches" : "differs";
  const labourWrite = labourState === "empty" || (labourState === "differs" && input.labourMode === "replace");
  const labourUndecided = labourState === "differs" && input.labourMode !== "replace" && input.labourMode !== "keep";
  if (labourState === "differs") warnings.push({ code: "LABOUR_DIFFERS", section: "manpower" });

  // ---------------------------------------------------------------- equipment
  const activeMachines = machines.filter(machine => machine.active);
  const machineName = (machine: (typeof machines)[number]) => [machine.equipmentType, machine.model, machine.plateOrSize].filter(Boolean).join(" · ");
  const equipmentPlans = parsed.equipment.map((row, index) => {
    const key = `${roleMatchKey(row.name) || "row"}:${index + 1}`;
    const want = roleMatchKey(row.name);
    const hits = activeMachines.filter(machine => [machine.equipmentType, `${machine.equipmentType} ${machine.model ?? ""}`, machine.plateOrSize ?? ""].some(name => roleMatchKey(name) === want));
    const choice = input.equipmentChoices?.[key];
    const problem = choiceProblem(choice, id => activeMachines.some(machine => machine.id === id));
    const base = { key, name: row.name, capacity: row.capacity, quantity: row.quantity ?? 0, problem, candidates: hits.length > 1 ? hits.map(machine => ({ id: machine.id, name: machineName(machine) })) : [] };
    if (choice && !problem) {
      if (choice.action === "map") { const target = activeMachines.find(machine => machine.id === choice.id)!; return { ...base, match: { id: target.id, name: machineName(target) } as Match, decision: "map" as const }; }
      return { ...base, match: null as Match, decision: choice.action };
    }
    // one machine of that name, or several (the first one in the register): it goes under the existing entry
    if (hits.length >= 1) return { ...base, match: { id: hits[0].id, name: machineName(hits[0]) } as Match, decision: "matched" as const };
    // not in the project's register: added to it by default (the preview may map or skip it instead)
    return { ...base, match: null as Match, decision: base.quantity > 0 ? ("add" as const) : ("skip" as const), auto: base.quantity > 0 };
  });
  const equipmentTarget = new Map<string, number>();
  for (const plan of equipmentPlans) {
    const id = plan.match?.id ?? (plan.decision === "add" ? `new:machine:${plan.key}` : null);
    if (!id || plan.quantity <= 0) continue;
    if (equipmentTarget.has(id)) warnings.push({ code: "MERGED_ROWS", section: "equipment", detail: plan.name });
    equipmentTarget.set(id, (equipmentTarget.get(id) ?? 0) + plan.quantity);
  }
  for (const [, count] of Array.from(equipmentTarget.entries())) if (count > DAILY_REPORT_LIMITS.equipmentCount) warnings.push({ code: "EQUIPMENT_TOO_MANY", section: "equipment", detail: String(count) });
  const equipmentWrite = parsed.found.includes("equipment");

  // ---------------------------------------------------------------- work
  const unitByNumber = new Map(units.map(unit => [unit.number, unit]));
  const workLines = parsed.work.map(row => {
    const unit = unitNumberOf(row.area) === null ? undefined : unitByNumber.get(unitNumberOf(row.area)!);
    const want = normalizeName(row.activity);
    const definition = unit ? definitions.find(item => item.modelCode === unit.modelCode && [item.name, item.nameEn ?? "", item.code].some(name => name && normalizeName(name) === want)) : undefined;
    // owner 2026-12-21: a line read in words keeps the activity as its text (the line's own field) and the rest as labelled parts — the area, the unit of
    // measure, the cumulative, the remarks — instead of one run of text in the notes
    const matched = Boolean(unit && definition);
    const text = matched ? null : (row.activity || row.area || "").replace(/\s+/g, " ").trim().slice(0, 160) || null;
    const details = [!matched && row.area && row.activity ? `${label.area}: ${row.area}` : null, row.unit ? `${label.unit}: ${row.unit}` : null, row.cumulative !== null ? `${label.cumulative}: ${row.cumulative}` : null, row.remarks ? `${label.remarks}: ${row.remarks}` : null].filter(Boolean);
    const description = details.join(" · ").slice(0, 2000);
    return {
      area: row.area, activity: row.activity, unit: row.unit, planned: row.planned, actual: row.actual, cumulative: row.cumulative, remarks: row.remarks, text, description,
      match: unit && definition ? { unitId: unit.id, unitNumber: unit.number, activityDefinitionId: definition.id, activity: activityItemLabel(definition.code, definition.name) } : null,
    };
  });
  const workWrite = parsed.found.includes("work");
  const keptLines = current.lines.filter(line => line.lineType !== "work").length;
  if (workWrite && keptLines + workLines.length > 300) warnings.push({ code: "TOO_MANY_ROWS", section: "work", detail: String(workLines.length) });

  // ---------------------------------------------------------------- materials, HSE, constraints, tomorrow
  const qcKept = Boolean(current.contributors.qc); const hseKept = Boolean(current.contributors.hse);
  const materials: ReportMaterialInput[] = []; const materialNotes: string[] = [];
  for (const row of parsed.materials) {
    const extra = [row.supplier ? `${label.supplier}: ${row.supplier}` : null, row.approval ? `${label.approval}: ${row.approval}` : null, row.remarks ? `${label.remarks}: ${row.remarks}` : null].filter(Boolean).join(" · ");
    if (qcKept || row.quantity === null || !(row.quantity > 0)) { materialNotes.push(`${row.material}${row.quantityText ? ` — ${row.quantityText}` : ""}${extra ? ` (${extra})` : ""}`); continue; }
    materials.push({ material: row.material.slice(0, 160), quantity: row.quantity, unit: (row.unit ?? "—").slice(0, 24), supplier: row.supplier?.slice(0, 160) ?? undefined });
    if (row.approval || row.remarks) materialNotes.push(`${row.material}: ${[row.approval ? `${label.approval}: ${row.approval}` : null, row.remarks ? `${label.remarks}: ${row.remarks}` : null].filter(Boolean).join(" · ")}`);
  }
  if (materialNotes.length) notes.push(`${label.materials}: ${materialNotes.join("; ")}`);
  const hse: ReportHseInput[] = []; const hseNotes: string[] = [];
  for (const row of parsed.hse) {
    const kind = hseKindOf(row.item);
    if (hseKept || !kind) { hseNotes.push(`${row.item}: ${row.details}`); continue; }
    const people = kind === "meeting" ? /(?:^|\/|attendance|حضور)\s*:?\s*(\d{1,5})\s*$/i.exec(row.details) : null;
    hse.push({ kind, description: `${row.item}: ${row.details}`.slice(0, 2000), peopleCount: people ? Number(people[1]) : undefined });
  }
  if (hseNotes.length) notes.push(`${label.hse}: ${hseNotes.join("; ")}`);
  const obstacleItems: ReportObstacleInput[] = parsed.constraints.map(row => {
    const due = row.action ? documentDate(row.action) : null;
    return { issue: row.issue.slice(0, 2000), impact: row.impact?.slice(0, 2000) ?? undefined, responsible: row.responsible?.slice(0, 160) ?? undefined, action: row.action?.slice(0, 2000) ?? undefined, dueDate: due ?? undefined };
  });
  const tomorrow: ReportTomorrowInput[] = parsed.tomorrow.map(row => ({ area: row.area?.slice(0, 160) ?? undefined, activity: row.activity.slice(0, 255), quantity: row.quantity !== null && row.quantity >= 0 ? row.quantity : undefined, unit: row.unit?.slice(0, 24) ?? undefined, resources: row.resources?.slice(0, 2000) ?? undefined }));

  // ---------------------------------------------------------------- photos
  const importedHashes = new Set(earlier.flatMap(entry => entry.photoHashes ?? []));
  let room = MAX_PHOTOS_PER_REPORT - current.photos.length;
  const photos = parsed.photos.map((photo, index) => {
    const kind = imageKind(photo.bytes);
    const hash = createHash("sha256").update(photo.bytes).digest("hex");
    const reason = !kind ? "TYPE" : photo.bytes.length > MAX_PHOTO_BYTES ? "TOO_LARGE" : importedHashes.has(hash) ? "ALREADY_IMPORTED" : room <= 0 ? "TOO_MANY" : null;
    if (!reason) room -= 1;
    return { index, name: photo.name, caption: photo.caption?.slice(0, 255) ?? null, bytes: photo.bytes, sizeBytes: photo.bytes.length, contentType: kind?.type ?? photo.mime, extension: kind?.extension ?? "bin", hash, skip: reason };
  });
  for (const photo of photos) if (photo.skip && photo.skip !== "ALREADY_IMPORTED") warnings.push({ code: `PHOTO_${photo.skip}`, section: "photos", detail: photo.name });

  // ---------------------------------------------------------------- the summary's notes block (replaces an earlier one)
  const summaryNow = current.report.summary ?? "";
  const cut = Math.min(...DOCUMENT_NOTES_TITLES.map(title => { const at = summaryNow.indexOf(`— ${title} —`); return at < 0 ? Infinity : at; }));
  const own = (Number.isFinite(cut) ? summaryNow.slice(0, cut) : summaryNow).trimEnd();
  const block = notes.length ? `— ${label.title} —\n${input.fileName.slice(0, 120)}\n${notes.map(note => `• ${note}`).join("\n")}` : "";
  const summary = [own, block].filter(Boolean).join("\n\n").slice(0, 5000);

  // ---------------------------------------------------------------- what stops the import
  // companies and machines are never undecided now (matched, added by default, or skipped); a role whose generic name is taken, and a differing labour section, still are
  const unresolved = (labourWrite || labourUndecided ? rolePlans.filter(plan => plan.needed && plan.decision === "undecided").length : 0) + (labourUndecided ? 1 : 0);
  const choiceProblems = [...companyPlans, ...equipmentPlans, ...rolePlans.filter(plan => plan.needed)].filter(plan => plan.problem).length;
  const hardErrors = parsed.errors.length + warnings.filter(item => ["HEADCOUNT_TOO_LARGE", "EQUIPMENT_TOO_MANY"].includes(item.code)).length;
  const sameFile = earlier[0]?.sha256 === sha256;
  return {
    db, report, parsed, sha256, file, locale, canAddToLists, holdsListsPermission, warnings, notes, header, dateMatches, summary, summaryChanged: summary !== (current.report.summary ?? ""),
    companyPlans, rolePlans, labourTarget, labourState, labourWrite, labourUndecided, currentLabour: current.labour, currentEquipment: current.equipment,
    equipmentPlans, equipmentTarget, equipmentWrite, workLines, workWrite, replacedWorkLines: current.lines.filter(line => line.lineType === "work").length,
    materials, qcKept, hse, hseKept, obstacleItems, tomorrow, photos,
    inspections: { file: parsed.inspections, platform: { wir: { submitted: current.inspections.wir.submitted, approved: current.inspections.wir.approved, rejected: current.inspections.wir.rejected, pending: current.inspections.wir.pending }, rfi: { submitted: current.inspections.rfi.submitted, approved: current.inspections.rfi.approved, rejected: current.inspections.rfi.rejected, pending: current.inspections.rfi.pending } } },
    unresolved, choiceProblems, hardErrors, sameFile,
    ready: hardErrors === 0 && unresolved === 0 && choiceProblems === 0 && (dateMatches || input.acceptDate === true),
  };
}

function view(plan: Plan, input: DocumentImportInput) {
  const p = plan.parsed;
  return {
    fileName: input.fileName, sha256: plan.sha256, format: p.format, title: p.title, found: p.found, missing: p.missing,
    errors: p.errors, warnings: plan.warnings, canAddToLists: plan.canAddToLists,
    // the file's header as written (the project's name and the report number are shown, never stored as such)
    file: { projectName: p.header.projectName, reportNo: p.header.reportNo, dateText: p.header.dateText, date: p.header.date, day: p.header.day },
    reportDate: plan.report.reportDate, dateMatches: plan.dateMatches,
    header: plan.header, notes: plan.notes, summaryChanged: plan.summaryChanged,
    manpower: {
      state: plan.labourState, write: plan.labourWrite, undecided: plan.labourUndecided,
      companies: plan.companyPlans.map(item => ({ key: item.key, name: item.name, direct: item.direct, indirect: item.indirect, total: item.total, isFirst: item.isFirst, match: item.match, matchedBy: item.matchedBy, decision: item.decision, problem: item.problem, auto: "auto" in item && item.auto === true })),
      roles: plan.rolePlans.map(item => ({ category: item.category, needed: item.needed, addName: item.addName, problem: item.problem, options: item.options, match: item.match, decision: item.decision, auto: "auto" in item && item.auto === true })),
      cells: Array.from(plan.labourTarget.values()),
      totals: { file: p.checks.manpower.stated, computed: p.checks.manpower.computed, report: { direct: plan.currentLabour.filter(row => row.category === "direct").reduce((s, r) => s + r.headcount, 0), indirect: plan.currentLabour.filter(row => row.category === "indirect").reduce((s, r) => s + r.headcount, 0) } },
    },
    equipment: { write: plan.equipmentWrite, rows: plan.equipmentPlans.map(item => ({ key: item.key, name: item.name, capacity: item.capacity, quantity: item.quantity, match: item.match, decision: item.decision, problem: item.problem, candidates: item.candidates, auto: "auto" in item && item.auto === true })), totals: { file: p.checks.equipment.stated, computed: p.checks.equipment.computed }, current: plan.currentEquipment.length },
    work: { write: plan.workWrite, replaces: plan.replacedWorkLines, lines: plan.workLines.map(({ area, activity, unit, planned, actual, cumulative, remarks, text, description, match }) => ({ area, activity, unit, planned, actual, cumulative, remarks, text, description, match })) },
    inspections: plan.inspections,
    materials: { write: !plan.qcKept && plan.parsed.found.includes("materials"), keptBySpecialist: plan.qcKept, rows: plan.materials, file: p.materials.length },
    hse: { write: !plan.hseKept && plan.parsed.found.includes("hse"), keptBySpecialist: plan.hseKept, rows: plan.hse, file: p.hse.length },
    constraints: { write: p.found.includes("constraints"), rows: plan.obstacleItems },
    tomorrow: { write: p.found.includes("tomorrow"), rows: plan.tomorrow },
    photos: plan.photos.map(({ index, name, caption, sizeBytes, contentType, skip, bytes }) => ({ index, name, caption, sizeBytes, contentType, skip, thumbnail: !skip && sizeBytes <= 400_000 && contentType?.startsWith("image/") ? `data:${contentType};base64,${bytes.toString("base64")}` : null })),
    // the approval names as the file writes them: shown only; the platform's chain is its own
    approval: p.approval,
    unresolved: plan.unresolved, choiceProblems: plan.choiceProblems, ready: plan.ready, alreadyImported: plan.sameFile,
  };
}

/** siteReports.documentPreview: what the file holds and what the import would write, section by section. Writes nothing. */
export async function previewDailyReportDocumentForTenant(input: DocumentImportInput) {
  return view(await planImport(input), input);
}

/** siteReports.documentImport: the file into the report, every section, one transaction, one audit row. */
export async function confirmDailyReportDocumentForTenant(input: DocumentImportInput) {
  const plan = await planImport(input);
  if (plan.parsed.errors.length || plan.hardErrors) throw refuse("BAD_REQUEST", "PROJECT_OS_DAILY_DOC_FILE_INVALID");
  if ([...plan.companyPlans, ...plan.equipmentPlans, ...plan.rolePlans].some(item => item.problem === "ADD_NOT_ALLOWED")) throw refuse("FORBIDDEN", "PROJECT_OS_DAILY_DOC_ADD_NOT_ALLOWED");
  if (plan.rolePlans.some(item => item.problem === "NAME_TAKEN")) throw refuse("CONFLICT", "PROJECT_OS_DAILY_DOC_ROLE_NAME_TAKEN");
  if (plan.choiceProblems) throw refuse("BAD_REQUEST", "PROJECT_OS_DAILY_DOC_CHOICE_INVALID");
  if (plan.unresolved) throw refuse("BAD_REQUEST", "PROJECT_OS_DAILY_DOC_UNMATCHED");
  if (!plan.dateMatches && input.acceptDate !== true) throw refuse("BAD_REQUEST", "PROJECT_OS_DAILY_DOC_DATE_MISMATCH");
  const result = view(plan, input);
  if (plan.sameFile) return { ...result, imported: false as const, noop: true as const };

  // the photos go to storage first; their keys are written in the transaction, and removed again if it fails
  const stored: Array<{ id: string; key: string; photo: (typeof plan.photos)[number] }> = [];
  const toStore = plan.photos.filter(photo => !photo.skip);
  try {
    for (const photo of toStore) {
      const id = randomUUID();
      const safe = `document-photo-${photo.index + 1}.${photo.extension}`;
      const put = await storagePut(`tenants/${input.tenantId}/projects/${input.projectId}/site-reports/${plan.report.id}/${id}-${safe}`, photo.bytes, photo.contentType!);
      stored.push({ id, key: put.key, photo });
    }
  } catch (error) { for (const item of stored) await storageDelete(item.key).catch(() => undefined); throw error; }

  const db = plan.db;
  const counts: Record<string, number> = {};
  try {
    await db.transaction(async tx => {
      const touched = await tx.update(siteDailyReports).set({
        status: "draft", reviewNote: null, checkedByUserId: null, checkedAt: null, checkNote: null, updatedAt: new Date(),
        ...(plan.header.weather.value ? { weather: plan.header.weather.value } : {}),
        ...(plan.header.temperature.value !== null ? { temperatureC: String(plan.header.temperature.value) } : {}),
        ...(plan.header.wind.value ? { wind: plan.header.wind.value } : {}),
        ...(plan.header.workHours.value !== null ? { workHours: String(plan.header.workHours.value) } : {}),
        ...(plan.summaryChanged ? { summary: plan.summary || null } : {}),
      }).where(and(mine(siteDailyReports, input), eq(siteDailyReports.id, plan.report.id), inArray(siteDailyReports.status, ["draft", "rejected"]))).returning({ id: siteDailyReports.id });
      if (!touched.length) throw refuse("CONFLICT", "PROJECT_OS_SITE_REPORT_LOCKED");
      const ids = new Map<string, string>();
      // additions to the project's lists, chosen in the preview (the permission was checked by the plan)
      let mainTaken = (await tx.select({ id: projectCompanies.id }).from(projectCompanies).where(and(mine(projectCompanies, input), eq(projectCompanies.role, "main"), eq(projectCompanies.active, true))).limit(1)).length > 0;
      for (const company of plan.companyPlans.filter(item => item.decision === "add")) {
        const id = randomUUID(); ids.set(`new:company:${company.key}`, id);
        const role = company.isFirst && !mainTaken ? "main" : "sub"; if (role === "main") mainTaken = true;
        await tx.insert(projectCompanies).values({ id, tenantId: input.tenantId, projectId: input.projectId, name: company.name.replace(/\s+/g, " ").trim().slice(0, 160), role });
      }
      if (plan.labourWrite) for (const role of plan.rolePlans.filter(item => item.decision === "add" && item.needed)) {
        const id = randomUUID(); ids.set(`new:role:${role.category}`, id);
        const [{ top }] = await tx.select({ top: sql<number>`coalesce(max(${projectLabourRoles.sortOrder}), 0)` }).from(projectLabourRoles).where(mine(projectLabourRoles, input));
        await tx.insert(projectLabourRoles).values({ id, tenantId: input.tenantId, projectId: input.projectId, name: role.addName, category: role.category, sortOrder: Number(top) + 10 });
      }
      for (const machine of plan.equipmentPlans.filter(item => item.decision === "add")) {
        const id = randomUUID(); ids.set(`new:machine:${machine.key}`, id);
        await tx.insert(projectEquipment).values({ id, tenantId: input.tenantId, projectId: input.projectId, equipmentType: machine.name.slice(0, 120), model: machine.capacity?.slice(0, 120) ?? null });
      }
      const real = (id: string) => ids.get(id) ?? id;
      if (plan.labourWrite) {
        await tx.delete(siteDailyReportLabour).where(and(mine(siteDailyReportLabour, input), eq(siteDailyReportLabour.reportId, plan.report.id)));
        const rows = Array.from(plan.labourTarget.values()).map(cell => ({ id: randomUUID(), tenantId: input.tenantId, projectId: input.projectId, reportId: plan.report.id, companyId: real(cell.companyId), labourRoleId: real(cell.labourRoleId), shift: cell.shift, headcount: cell.headcount }));
        if (rows.length) await tx.insert(siteDailyReportLabour).values(rows);
        counts.labour = rows.length;
      }
      if (plan.equipmentWrite) {
        await tx.delete(siteDailyReportEquipment).where(and(mine(siteDailyReportEquipment, input), eq(siteDailyReportEquipment.reportId, plan.report.id)));
        const rows = Array.from(plan.equipmentTarget.entries()).map(([equipmentId, count]) => ({ id: randomUUID(), tenantId: input.tenantId, projectId: input.projectId, reportId: plan.report.id, equipmentId: real(equipmentId), count, hours: null }));
        if (rows.length) await tx.insert(siteDailyReportEquipment).values(rows);
        counts.equipment = rows.length;
      }
      if (plan.workWrite) {
        // the report's other lines (labour and equipment lines typed by hand) stay; its work lines are the file's
        await tx.delete(siteDailyReportLines).where(and(mine(siteDailyReportLines, input), eq(siteDailyReportLines.reportId, plan.report.id), eq(siteDailyReportLines.lineType, "work")));
        const [{ top }] = await tx.select({ top: sql<number>`coalesce(max(${siteDailyReportLines.sortOrder}), -1)` }).from(siteDailyReportLines).where(eq(siteDailyReportLines.reportId, plan.report.id));
        const rows = plan.workLines.slice(0, 300).map((line, index) => ({
          id: randomUUID(), tenantId: input.tenantId, projectId: input.projectId, reportId: plan.report.id, lineType: "work" as const, sortOrder: Number(top) + 1 + index,
          pmcUnitId: line.match?.unitId ?? null, pmcActivityDefinitionId: line.match?.activityDefinitionId ?? null, reportedStatus: null, label: line.text, description: line.description || null,
          plannedQuantity: line.planned !== null && line.planned >= 0 ? String(line.planned) : null, actualQuantity: line.actual !== null && line.actual >= 0 ? String(line.actual) : null,
        }));
        if (rows.length) await tx.insert(siteDailyReportLines).values(rows);
        counts.work = rows.length;
      }
      await writeSections(tx, input, plan.report.id, {
        ...(!plan.qcKept && plan.parsed.found.includes("materials") ? { materials: plan.materials } : {}),
        ...(!plan.hseKept && plan.parsed.found.includes("hse") ? { hse: plan.hse } : {}),
        ...(plan.parsed.found.includes("constraints") ? { obstacleItems: plan.obstacleItems } : {}),
        ...(plan.parsed.found.includes("tomorrow") ? { tomorrow: plan.tomorrow } : {}),
      }, true);
      counts.materials = !plan.qcKept && plan.parsed.found.includes("materials") ? plan.materials.length : 0;
      counts.hse = !plan.hseKept && plan.parsed.found.includes("hse") ? plan.hse.length : 0;
      counts.constraints = plan.obstacleItems.length; counts.tomorrow = plan.tomorrow.length;
      for (const item of stored) await tx.insert(siteDailyReportPhotos).values({ id: item.id, tenantId: input.tenantId, projectId: input.projectId, reportId: plan.report.id, storageKey: item.key, fileName: `document-photo-${item.photo.index + 1}.${item.photo.extension}`, contentType: item.photo.contentType!, sizeBytes: item.photo.sizeBytes, caption: item.photo.caption, createdByUserId: input.userId });
      counts.photos = stored.length;
      await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: AUDIT_ACTION, entityType: "site_daily_report", entityId: plan.report.id, metadata: JSON.stringify({
        projectId: input.projectId, reportDate: plan.report.reportDate, fileName: input.fileName.slice(0, 255), sha256: plan.sha256, format: plan.parsed.format, fileDate: plan.parsed.header.date, dateAccepted: !plan.dateMatches,
        sections: plan.parsed.found, missing: plan.parsed.missing, counts, notes: plan.notes.length, labour: plan.labourState, warnings: plan.warnings.map(item => item.code),
        mapping: {
          companies: Object.fromEntries(plan.companyPlans.map(item => [item.key, item.match ? item.match.id : item.decision === "add" ? `added:${real(`new:company:${item.key}`)}` : "skip"])),
          roles: Object.fromEntries(plan.rolePlans.filter(item => item.needed).map(item => [item.category, item.match ? item.match.id : item.decision === "add" ? `added:${real(`new:role:${item.category}`)}` : "none"])),
          equipment: Object.fromEntries(plan.equipmentPlans.map(item => [item.key, item.match ? item.match.id : item.decision === "add" ? `added:${real(`new:machine:${item.key}`)}` : "skip"])),
          work: plan.workLines.filter(line => line.match).length,
        },
        photoHashes: stored.map(item => item.photo.hash),
        // owner 2026-12-21: what the import added to the project's lists, by name and id, and whether the person holds the reference-lists permission
        added: {
          companies: plan.companyPlans.filter(item => item.decision === "add").map(item => ({ id: real(`new:company:${item.key}`), name: item.name.replace(/\s+/g, " ").trim().slice(0, 160) })),
          roles: plan.labourWrite ? plan.rolePlans.filter(item => item.decision === "add" && item.needed).map(item => ({ id: real(`new:role:${item.category}`), name: item.addName, category: item.category })) : [],
          equipment: plan.equipmentPlans.filter(item => item.decision === "add").map(item => ({ id: real(`new:machine:${item.key}`), name: item.name.slice(0, 120) })),
        },
        listsPermission: plan.holdsListsPermission,
      }) });
    });
  } catch (error) { for (const item of stored) await storageDelete(item.key).catch(() => undefined); throw error; }
  await plan.file.discard();
  return { ...result, imported: true as const, noop: false as const, counts };
}
