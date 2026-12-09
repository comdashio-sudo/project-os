// Q-93 (batch 1): the BOQ on the master plan — for every villa, every block and the project: planned, executed, approved and invoiced, in money.
//
// No new data: every figure is read from what the project already holds, and priced the one way the platform already prices a villa's work
// (Q-43 batch 6, the certificate code): a subcontract's link of a PMC activity to the BOQ item it is paid under and that item's quantity in one villa.
//   planned   every link of an activity of the villa's model: quantity per villa × the item's BOQ rate
//   executed  the same, for the villa's activities the site marked done (COMPLETE) or done and waiting for review (UNDER_REVIEW). IN_PROGRESS has no
//             percent in the platform, so it adds nothing rather than a guessed share.
//   approved  approved work-confirmation lines on the villa (villa × activity × percent), priced through that subcontract's link: percent ÷ 100 ×
//             quantity per villa × rate; corrections count with their sign; historical lines are approved work and count.
//   invoiced  the approved lines whose confirmation was pulled into a certificate that is approved or paid.
// Sums are kept in halalas (integers): a villa is rounded once, a block is the sum of its villas, the project the sum of its blocks — so they agree exactly.
// What could not be priced is counted, not guessed: activities of a villa model with no link, and approved villa lines whose activity has no link.
// Access: project.pmc.read (the villas). The amounts come from BOQ rates, so they are returned only to the BOQ-money readers (boqMoneyVisible);
// anyone else gets the same villas and blocks with null amounts and moneyVisible false.
import { and, eq, inArray } from "drizzle-orm";
import { boqItems, pmcActivityDefinitions, pmcBlocks, pmcUnitActivityProgress, pmcUnits, subcontractActivityBoqLinks, subcontractCertificates, subcontractWorkConfirmationLines, subcontractWorkConfirmations } from "../drizzle/schema";
import { boqMoneyVisible, getTenantAccessSnapshot } from "./db";
import { authorize, mine } from "./pmcService";

type Scope = { userId: number; tenantId: string; projectId: string };
export type BoqMeasures = { planned: number | null; executed: number | null; approved: number | null; invoiced: number | null };
type Halalas = { planned: number; executed: number; approved: number; invoiced: number };

const EXECUTED = new Set(["COMPLETE", "UNDER_REVIEW"]);
const INVOICED = new Set(["approved", "paid"]);
const zero = (): Halalas => ({ planned: 0, executed: 0, approved: 0, invoiced: 0 });
const add = (into: Halalas, from: Halalas) => { into.planned += from.planned; into.executed += from.executed; into.approved += from.approved; into.invoiced += from.invoiced; };
const toMoney = (value: Halalas, visible: boolean): BoqMeasures => visible
  ? { planned: value.planned / 100, executed: value.executed / 100, approved: value.approved / 100, invoiced: value.invoiced / 100 }
  : { planned: null, executed: null, approved: null, invoiced: null };

export async function getBoqVillaRollup(input: Scope) {
  const db = await authorize(input, "project.pmc.read");
  const snapshot = await getTenantAccessSnapshot({ userId: input.userId, tenantId: input.tenantId });
  const moneyVisible = Boolean(snapshot && boqMoneyVisible(snapshot, input.projectId));

  const [blocks, units, activities, links, progress] = await Promise.all([
    db.select({ id: pmcBlocks.id, code: pmcBlocks.code, name: pmcBlocks.name }).from(pmcBlocks).where(mine(pmcBlocks, input)),
    db.select({ id: pmcUnits.id, blockId: pmcUnits.blockId, unitNumber: pmcUnits.unitNumber, modelCode: pmcUnits.modelCode }).from(pmcUnits).where(mine(pmcUnits, input)),
    db.select({ id: pmcActivityDefinitions.id, modelCode: pmcActivityDefinitions.modelCode }).from(pmcActivityDefinitions).where(mine(pmcActivityDefinitions, input)),
    db.select({ subcontractId: subcontractActivityBoqLinks.subcontractId, activityId: subcontractActivityBoqLinks.pmcActivityDefinitionId, quantity: subcontractActivityBoqLinks.quantityPerUnit, rate: boqItems.unitRate })
      .from(subcontractActivityBoqLinks)
      .innerJoin(boqItems, and(eq(boqItems.id, subcontractActivityBoqLinks.boqItemId), eq(boqItems.tenantId, subcontractActivityBoqLinks.tenantId), eq(boqItems.projectId, subcontractActivityBoqLinks.projectId)))
      .where(mine(subcontractActivityBoqLinks, input)),
    db.select({ unitId: pmcUnitActivityProgress.unitId, activityId: pmcUnitActivityProgress.activityDefinitionId, status: pmcUnitActivityProgress.status }).from(pmcUnitActivityProgress).where(mine(pmcUnitActivityProgress, input)),
  ]);
  const approvedLines = await db.select({ unitId: subcontractWorkConfirmationLines.pmcUnitId, activityId: subcontractWorkConfirmationLines.pmcActivityDefinitionId, percent: subcontractWorkConfirmationLines.percent, subcontractId: subcontractWorkConfirmations.subcontractId, certificateId: subcontractWorkConfirmations.certificateId })
    .from(subcontractWorkConfirmationLines)
    .innerJoin(subcontractWorkConfirmations, and(eq(subcontractWorkConfirmations.id, subcontractWorkConfirmationLines.confirmationId), eq(subcontractWorkConfirmations.tenantId, subcontractWorkConfirmationLines.tenantId), eq(subcontractWorkConfirmations.projectId, subcontractWorkConfirmationLines.projectId)))
    .where(and(mine(subcontractWorkConfirmationLines, input), eq(subcontractWorkConfirmationLines.kind, "unit"), eq(subcontractWorkConfirmations.status, "approved")));
  const certificateIds = Array.from(new Set(approvedLines.map(line => line.certificateId).filter((id): id is string => Boolean(id))));
  const certificates = certificateIds.length ? await db.select({ id: subcontractCertificates.id, status: subcontractCertificates.status }).from(subcontractCertificates).where(and(eq(subcontractCertificates.tenantId, input.tenantId), eq(subcontractCertificates.projectId, input.projectId), inArray(subcontractCertificates.id, certificateIds))) : [];
  const invoicedCertificate = new Set(certificates.filter(certificate => INVOICED.has(certificate.status)).map(certificate => certificate.id));

  // the money of one villa's share of an activity, in halalas, per link (an activity may be paid under several subcontracts' items)
  const linksByActivity = new Map<string, { subcontractId: string; halalas: number }[]>();
  for (const link of links) {
    const list = linksByActivity.get(link.activityId) ?? [];
    list.push({ subcontractId: link.subcontractId, halalas: Number(link.quantity) * Number(link.rate) * 100 });
    linksByActivity.set(link.activityId, list);
  }
  const activitiesByModel = new Map<string, string[]>();
  for (const activity of activities) activitiesByModel.set(activity.modelCode, [...(activitiesByModel.get(activity.modelCode) ?? []), activity.id]);
  const executedByUnit = new Map<string, Set<string>>();
  for (const row of progress) if (EXECUTED.has(row.status)) executedByUnit.set(row.unitId, (executedByUnit.get(row.unitId) ?? new Set()).add(row.activityId));
  const linesByUnit = new Map<string, typeof approvedLines>();
  let unpricedApprovedLines = 0;
  for (const line of approvedLines) {
    if (!line.unitId) continue;
    if (!(linksByActivity.get(line.activityId ?? "") ?? []).some(link => link.subcontractId === line.subcontractId)) { unpricedApprovedLines++; continue; }
    linesByUnit.set(line.unitId, [...(linesByUnit.get(line.unitId) ?? []), line]);
  }
  const activitiesWithoutLink = activities.filter(activity => !linksByActivity.has(activity.id)).length;

  const villaHalalas = (unit: (typeof units)[number]): Halalas => {
    const value = { planned: 0, executed: 0, approved: 0, invoiced: 0 };
    const done = executedByUnit.get(unit.id);
    for (const activityId of activitiesByModel.get(unit.modelCode) ?? []) {
      for (const link of linksByActivity.get(activityId) ?? []) {
        value.planned += link.halalas;
        if (done?.has(activityId)) value.executed += link.halalas;
      }
    }
    for (const line of linesByUnit.get(unit.id) ?? []) {
      const link = (linksByActivity.get(line.activityId ?? "") ?? []).find(candidate => candidate.subcontractId === line.subcontractId)!;
      const share = (Number(line.percent) / 100) * link.halalas;
      value.approved += share;
      if (line.certificateId && invoicedCertificate.has(line.certificateId)) value.invoiced += share;
    }
    return { planned: Math.round(value.planned), executed: Math.round(value.executed), approved: Math.round(value.approved), invoiced: Math.round(value.invoiced) };
  };

  const project = zero();
  const blockRows = blocks
    .map(block => {
      const total = zero();
      const villas = units.filter(unit => unit.blockId === block.id).sort((a, b) => a.unitNumber - b.unitNumber).map(unit => {
        const value = villaHalalas(unit);
        add(total, value);
        return { unitId: unit.id, unitNumber: unit.unitNumber, modelCode: unit.modelCode, ...toMoney(value, moneyVisible) };
      });
      add(project, total);
      return { blockId: block.id, code: block.code, name: block.name, ...toMoney(total, moneyVisible), villas };
    })
    .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));

  return { moneyVisible, currency: "SAR" as const, ...toMoney(project, moneyVisible), blocks: blockRows, gaps: { activitiesWithoutLink, unpricedApprovedLines } };
}
