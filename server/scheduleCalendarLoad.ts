// Owner's order 16-12: the P6 calendars of one or more projects' schedules (schedule_calendars.definition, as the importer kept it), parsed once, so each
// activity's planned value is spread over the working time of its own calendar (`activities.calendar_id`; server/domain/plannedValue.ts). Read with the
// company's filter on every statement (and RLS under it); an unreadable definition maps to null, and the caller spreads that activity over calendar time.
import { and, eq, inArray } from "drizzle-orm";
import { scheduleCalendars } from "../drizzle/schema";
import type { getDb } from "./db";
import { parseP6Calendar, type WorkingCalendar } from "./domain/workingCalendar";

type Db = NonNullable<Awaited<ReturnType<typeof getDb>>>;

/** calendar id → its parsed calendar (null when its definition cannot be read), for the projects' schedules of one company. */
export async function loadWorkingCalendars(db: Pick<Db, "select">, tenantId: string, projectIds: string[]): Promise<Map<string, WorkingCalendar | null>> {
  const ids = Array.from(new Set(projectIds));
  if (!ids.length) return new Map();
  const rows = await db.select({ id: scheduleCalendars.id, definition: scheduleCalendars.definition }).from(scheduleCalendars)
    .where(and(eq(scheduleCalendars.tenantId, tenantId), inArray(scheduleCalendars.projectId, ids)));
  return new Map(rows.map(row => [row.id, parseP6Calendar(row.definition)]));
}
