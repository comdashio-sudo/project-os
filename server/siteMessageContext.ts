// Q-95: what a pasted site message is matched against — the project's villa numbers, its weight items (code, Arabic and English name) and its inspection
// request codes. Read with project.pmc.read through pmcGate (licence, permission, project within the company), by tenant and project. Nothing is written: the draft is reviewed and saved through the platform's own screens.
import { and, asc, eq } from "drizzle-orm";
import { pmcActivityDefinitions, pmcInspectionRequests, pmcUnits, projects } from "../drizzle/schema";
import { mine } from "./pmcService";
import { pmcGate } from "./wo22Shared";

export async function getSiteMessageContext(input: { userId: number; tenantId: string; projectId: string }) {
  const db = await pmcGate(input, "project.pmc.read"); // the PMC licence, the permission at project scope, and the project inside the company
  const [units, definitions, requests, project] = await Promise.all([
    db.select({ unitNumber: pmcUnits.unitNumber }).from(pmcUnits).where(mine(pmcUnits, input)).orderBy(asc(pmcUnits.unitNumber)),
    db.select({ code: pmcActivityDefinitions.code, name: pmcActivityDefinitions.name, nameEn: pmcActivityDefinitions.nameEn }).from(pmcActivityDefinitions).where(mine(pmcActivityDefinitions, input)).orderBy(asc(pmcActivityDefinitions.code)),
    db.select({ requestCode: pmcInspectionRequests.requestCode }).from(pmcInspectionRequests).where(mine(pmcInspectionRequests, input)),
    db.select({ name: projects.name }).from(projects).where(and(eq(projects.tenantId, input.tenantId), eq(projects.id, input.projectId))).limit(1),
  ]);
  // an activity code is one item across the villa models: the first name for it is the one shown
  const activities = new Map<string, { code: string; name: string; nameEn: string | null }>();
  for (const definition of definitions) if (!activities.has(definition.code)) activities.set(definition.code, definition);
  return { projectName: project[0]?.name ?? "", villas: units.map(unit => Number(unit.unitNumber)), activities: Array.from(activities.values()), requests: requests.map(request => request.requestCode) };
}
