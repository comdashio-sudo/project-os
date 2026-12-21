// I3 04-12 (5) ب: «the dashboard's number = the completion report = its Excel export, for the same filters and the same data date». The report's file is
// built from these columns and these figure lines and nowhere else, so the database test that compares the three reads the very file the screen writes.
import { formatDateTime, formatNumber } from "../components/ds/format";
import type { ExportColumn } from "./excelExport";
import type { Language } from "./language";
import { activityItemLabel } from "@shared/activityCodes";

export const COMPLETION_STATUS_ORDER = ["COMPLETE", "UNDER_REVIEW", "IN_PROGRESS", "NOT_STARTED"] as const;
type Status = (typeof COMPLETION_STATUS_ORDER)[number];

export type CompletionExportRow = {
  villa: string; blockCode: string; phase: string | null; modelCode: string; activityCode: string; activityName: string; weightPercent: number;
  status: Status; startedOn: string | null; completedOn: string | null; completedDateUnknown?: boolean; qcReceived: boolean | null; qcOn: string | null; lastBy: string | null;
};
export type CompletionFigure = {
  dataAsOf: string | null; progressPercent: number | null; villas: number | null;
  activity: { code: string; villas: number; complete: number; completionPercent: number } | null;
  byStatus: Record<Status, number>;
};
export type CompletionExportText = {
  villa: string; block: string; phase: string; model: string; activity: string; weight: string; status: string; started: string; completed: string; dateNote: string; dateUnknown: string; qc: string; lastBy: string;
  statuses: Record<Status, string>; received: string; notReceived: string; unknown: string;
  /** owner order 04-12 15:45 (5) د: a COMPLETE item with no QC receipt at all (a historical import writes none) says so — not «—» */
  noReceipt: string;
};
export type CompletionFigureText = {
  dataAsOf: string; progress: string; villas: (n: string) => string; activity: (code: string) => string; of: string; byStatus: string;
  unavailable: string; notForFilter: string; noData: string;
};

export const completionStatusLabel = (t: CompletionExportText, value: string) => (t.statuses as Record<string, string>)[value] ?? value;
export const completionQcLabel = (t: CompletionExportText, row: { status?: string; qcReceived: boolean | null; qcOn: string | null }) =>
  row.qcReceived === null ? (row.status === "COMPLETE" ? t.noReceipt : t.unknown) : `${row.qcReceived ? t.received : t.notReceived}${row.qcOn ? ` · ${row.qcOn}` : ""}`;

/** A figure with its sign kept in reading order inside Arabic or Urdu text, on the screen and in the Excel cell alike (Unicode isolate: LRI … PDI). */
const ltr = (value: string) => `\u2066${value}\u2069`;

/** The report's Excel columns, in the screen's order. */
export function completionExportColumns<Row extends CompletionExportRow>(t: CompletionExportText): ExportColumn<Row>[] {
  return [
    { header: t.villa, kind: "number", value: row => Number(row.villa) },
    { header: t.block, value: row => row.blockCode },
    { header: t.phase, value: row => row.phase ?? "" },
    { header: t.model, value: row => row.modelCode },
    { header: t.activity, value: row => activityItemLabel(row.activityCode, row.activityName) },
    { header: t.weight, kind: "number", value: row => row.weightPercent },
    { header: t.status, value: row => completionStatusLabel(t, row.status) },
    { header: t.started, kind: "date", value: row => (row.startedOn ? new Date(`${row.startedOn}T12:00:00Z`) : null) },
    { header: t.completed, kind: "date", value: row => (row.completedOn ? new Date(`${row.completedOn}T12:00:00Z`) : null) },
    // 0071: complete, but the file gave no execution date — said in words, never an invented date
    { header: t.dateNote, value: row => (row.completedDateUnknown ? t.dateUnknown : "") },
    { header: t.qc, value: row => completionQcLabel(t, row) },
    { header: t.lastBy, value: row => row.lastBy ?? "" },
  ];
}

/** The report's figure as labelled lines: the screen shows them above the table, the file carries the same lines in its title block. */
export function completionFigureLines(data: CompletionFigure, sm: CompletionFigureText, t: CompletionExportText, language: Language): Array<[string, string]> {
  return [
    [sm.dataAsOf, data.dataAsOf ? formatDateTime(data.dataAsOf, language) : sm.noData],
    [sm.progress, data.progressPercent != null ? `${ltr(`${formatNumber(data.progressPercent, 2)}%`)} · ${sm.villas(formatNumber(data.villas ?? 0))}` : (data.villas === null ? sm.notForFilter : sm.unavailable)],
    ...(data.activity ? [[sm.activity(data.activity.code), `${formatNumber(data.activity.complete)} ${sm.of} ${formatNumber(data.activity.villas)} (${ltr(`${formatNumber(data.activity.completionPercent, 2)}%`)})`] as [string, string]] : []),
    [sm.byStatus, COMPLETION_STATUS_ORDER.map(key => `${completionStatusLabel(t, key)} ${formatNumber(data.byStatus[key])}`).join(" · ")],
  ];
}
