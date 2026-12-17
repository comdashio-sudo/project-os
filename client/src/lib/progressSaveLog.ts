import { formatDateTime } from "@/components/ds/format";
import type { ExportColumn } from "@/lib/excelExport";

/** One save of «تحديث الإنجاز» as the server returns it (pmc.recentProgressSaves). */
export type ProgressSave = { at: Date | string; actor: string; activity: string; activityName: string; date: string; changed: number; villas: number };
export type ProgressSaveCopy = { at: string; actor: string; activity: string; code: string; date: string; changed: string; villas: string };

/** The Excel columns of the save log: the rows shown on screen, in the same order, each save one row. */
export function progressSaveColumns(copy: ProgressSaveCopy, language: "ar" | "en" | "ur"): ExportColumn<ProgressSave>[] {
  return [
    { header: copy.at, value: row => formatDateTime(row.at, language) },
    { header: copy.actor, value: row => row.actor },
    { header: copy.activity, value: row => row.activityName },
    { header: copy.code, value: row => row.activity },
    { header: copy.date, value: row => row.date },
    { header: copy.villas, kind: "number", value: row => row.villas },
    { header: copy.changed, kind: "number", value: row => row.changed },
  ];
}
