// Q-89: the day's labour by class (direct / indirect, from the project's labour roles) and its equipment by class (heavy / light / transport / other, from the
// project's equipment register). Counts come from the company × role matrix and the day's machines, plus the free lines that name a role or a machine.
// A line whose name is in no list, or a machine with no class, is counted as «not classed» — never dropped, so the totals add up to the section's total.
import React from "react";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import type { EquipmentRows, LabourCells } from "./CoreSections";

type Role = { id: string; name: string; category: "direct" | "indirect" };
type Machine = { id: string; equipmentType: string; model: string | null; plateOrSize: string | null; category?: string | null };
type FreeLine = { lineType: "labour" | "equipment" | "work"; label: string; quantity: string };
export const MACHINE_CLASSES = ["heavy", "light", "transport", "other"] as const;
type MachineClass = (typeof MACHINE_CLASSES)[number];
const whole = (value: string) => (/^\d+$/.test(value.trim()) ? Number(value) : 0);
const amount = (value: string) => { const n = Number(value); return value.trim() !== "" && Number.isFinite(n) && n > 0 ? n : 0; };
export const machineName = (machine: Machine) => [machine.equipmentType, machine.model, machine.plateOrSize].filter(Boolean).join(" · ");

export function labourByClass(cells: LabourCells, roles: Role[], lines: FreeLine[]) {
  const totals = { direct: 0, indirect: 0, unclassed: 0 };
  const byId = new Map(roles.map(role => [role.id, role.category]));
  const byName = new Map(roles.map(role => [role.name, role.category]));
  for (const [key, value] of Object.entries(cells)) totals[byId.get(key.split("|")[1] ?? "") ?? "unclassed"] += whole(value);
  for (const line of lines) if (line.lineType === "labour") totals[byName.get(line.label) ?? "unclassed"] += amount(line.quantity);
  return totals;
}

export function equipmentByClass(rows: EquipmentRows, machines: Machine[], lines: FreeLine[]) {
  const totals: Record<MachineClass | "unclassed", number> = { heavy: 0, light: 0, transport: 0, other: 0, unclassed: 0 };
  const classOf = (category: string | null | undefined): MachineClass | "unclassed" => ((MACHINE_CLASSES as readonly string[]).includes(category ?? "") ? category as MachineClass : "unclassed");
  const byId = new Map(machines.map(machine => [machine.id, classOf(machine.category)]));
  const byName = new Map(machines.map(machine => [machineName(machine), classOf(machine.category)]));
  for (const [id, row] of Object.entries(rows)) totals[byId.get(id) ?? "unclassed"] += whole(row.count);
  for (const line of lines) if (line.lineType === "equipment") totals[byName.get(line.label) ?? "unclassed"] += amount(line.quantity);
  return totals;
}

const text = {
  ar: { direct: "مباشرة", indirect: "غير مباشرة", unclassed: "بلا تصنيف", heavy: "ثقيلة", light: "خفيفة", transport: "نقل", other: "أخرى", labour: "العمالة حسب التصنيف", equipment: "المعدات حسب التصنيف" },
  en: { direct: "Direct", indirect: "Indirect", unclassed: "Not classed", heavy: "Heavy", light: "Light", transport: "Transport", other: "Other", labour: "Labour by class", equipment: "Equipment by class" },
  ur: { direct: "براہِ راست", indirect: "بالواسطہ", unclassed: "بغیر درجہ", heavy: "بھاری", light: "ہلکا", transport: "نقل و حمل", other: "دیگر", labour: "درجے کے لحاظ سے مزدور", equipment: "درجے کے لحاظ سے سازوسامان" },
};

/** One line of class totals; a class at zero is left out, and nothing is shown when everything is zero. */
export function ClassTotals({ kind, totals }: { kind: "labour" | "equipment"; totals: Record<string, number> }) {
  const t = pickLanguage(useLanguage().language, text);
  const shown = Object.entries(totals).filter(([, value]) => value > 0);
  if (!shown.length) return null;
  return (
    <p className="text-sm" data-class-totals={kind}>
      <span className="text-muted-foreground">{t[kind]}: </span>
      {shown.map(([key, value], index) => <span key={key} data-class={key}>{index ? " · " : ""}{t[key as keyof typeof t]} <bdi>{value}</bdi></span>)}
    </p>
  );
}
