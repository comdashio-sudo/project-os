// Owner's order 16-12: P6 spreads an activity's planned value over the WORKING time of its calendar (no weekend, no holiday), while the platform spread it over
// calendar time. This module reads a P6 calendar definition (CALENDAR.clndr_data, kept whole in schedule_calendars.definition) and counts the working minutes
// between two instants, so the planned value (server/domain/plannedValue.ts) follows the calendar P6 does.
//
// The definition: «DaysOfWeek» holds one block per weekday, 1 = Sunday … 7 = Saturday, each with its working intervals (s|08:00|f|16:00, in either order);
// «Exceptions» holds dated days, the date as a day serial from 1899-12-30, with no interval (a day off) or with intervals (a day with other hours). A finish of
// 00:00 that is not after its start is midnight at the END of the day (a 24-hour day is s|00:00|f|00:00). A definition that cannot be read, or that has no
// working hour in its week, gives null: the callers then keep the calendar-time spread, a calendar is never guessed.
//
// Times are wall-clock times of the schedule, compared with instants stored the way the importer stores P6 dates (the wall-clock time written as UTC): the
// calendar's 08:00 is the instant's 08:00 UTC.
const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const EPOCH = Date.UTC(1899, 11, 30);

/** A working interval of a day, in minutes from its midnight: [start, finish). */
export type Interval = readonly [number, number];
export type WorkingCalendar = { week: Interval[][]; exceptions: Map<number, Interval[]> };

function intervalsOf(text: string): Interval[] {
  const out: Array<[number, number]> = [];
  const pattern = /\(([sf])\|(\d\d):(\d\d)\|([sf])\|(\d\d):(\d\d)\)/g;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    const first = Number(match[2]) * 60 + Number(match[3]); const second = Number(match[5]) * 60 + Number(match[6]);
    const [start, rawFinish] = match[1] === "s" ? [first, second] : [second, first];
    const finish = rawFinish === 0 ? 1440 : rawFinish; // 00:00 as a finish is the end of the day
    if (finish > start && start >= 0 && finish <= 1440) out.push([start, finish]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

/** Splits «(0||k(…)(…))» blocks at the top level of `text`: [key, attributes, body] each. */
function blocks(text: string): Array<{ key: string; attribute: string; body: string }> {
  const out: Array<{ key: string; attribute: string; body: string }> = [];
  let index = 0;
  while ((index = text.indexOf("(0||", index)) !== -1) {
    const open = text.indexOf("(", index + 4);
    if (open === -1) break;
    const key = text.slice(index + 4, open);
    let depth = 0; let at = index; let attributeEnd = -1;
    for (; at < text.length; at++) {
      if (text[at] === "(") depth++;
      else if (text[at] === ")") { depth--; if (depth === 1 && attributeEnd === -1) attributeEnd = at; if (depth === 0) break; }
    }
    if (attributeEnd === -1) break;
    out.push({ key, attribute: text.slice(open + 1, attributeEnd), body: text.slice(attributeEnd + 1, at) });
    index = at + 1;
  }
  return out;
}

export function parseP6Calendar(definition: string | null | undefined): WorkingCalendar | null {
  if (!definition) return null;
  const root = blocks(definition).find(block => block.key === "CalendarData");
  if (!root) return null;
  const sections = blocks(root.body);
  const weekBlock = sections.find(block => block.key === "DaysOfWeek");
  if (!weekBlock) return null;
  const week: Interval[][] = [[], [], [], [], [], [], []];
  for (const day of blocks(weekBlock.body)) { const n = Number(day.key); if (n >= 1 && n <= 7) week[n - 1] = intervalsOf(day.body); }
  if (!week.some(day => day.length > 0)) return null;
  const exceptions = new Map<number, Interval[]>();
  const list = sections.find(block => block.key === "Exceptions");
  for (const item of list ? blocks(list.body) : []) {
    const serial = /d\|(\d+)/.exec(item.attribute);
    if (serial) exceptions.set(EPOCH + Number(serial[1]) * DAY_MS, intervalsOf(item.body));
  }
  return { week, exceptions };
}

const midnight = (ms: number) => Math.floor(ms / DAY_MS) * DAY_MS;

/** The working intervals of the UTC day that starts at `dayStart` (ms, a midnight): its exception if it has one, else its weekday's. */
export function intervalsOn(calendar: WorkingCalendar, dayStart: number): Interval[] {
  return calendar.exceptions.get(dayStart) ?? calendar.week[new Date(dayStart).getUTCDay()]!; // getUTCDay: 0 = Sunday = P6's day 1
}

/** Working hours on the UTC day that starts at `dayStart`. */
export function hoursOn(calendar: WorkingCalendar, dayStart: number): number {
  return intervalsOn(calendar, dayStart).reduce((sum, [start, finish]) => sum + (finish - start), 0) / 60;
}

/** Working minutes of `dayStart`'s day before minute `minute` of that day (0–1440). */
function minutesBeforeInDay(calendar: WorkingCalendar, dayStart: number, minute: number): number {
  let sum = 0;
  for (const [start, finish] of intervalsOn(calendar, dayStart)) if (minute > start) sum += Math.min(minute, finish) - start;
  return sum;
}

// Working minutes of whole days before a day, counted from 1 January 1900, kept per calendar as a running total over the days asked so far: [from, to] costs two
// look-ups, not a walk over its days. A broken date outside 1900–2200 is walked day by day from the edge (correct, slow), never a giant table.
const FIRST_DAY = Math.round(Date.UTC(1900, 0, 1) / DAY_MS); const LAST_DAY = Math.round(Date.UTC(2200, 0, 1) / DAY_MS);
const prefixes = new WeakMap<WorkingCalendar, Float64Array>();
const wholeDay = (calendar: WorkingCalendar, day: number) => minutesBeforeInDay(calendar, day * DAY_MS, 1440);
function minutesBeforeDay(calendar: WorkingCalendar, dayStart: number): number {
  const day = Math.round(dayStart / DAY_MS);
  if (day < FIRST_DAY) { let sum = 0; for (let d = day; d < FIRST_DAY; d++) sum -= wholeDay(calendar, d); return sum; }
  if (day > LAST_DAY) { let sum = minutesBeforeDay(calendar, LAST_DAY * DAY_MS); for (let d = LAST_DAY; d < day; d++) sum += wholeDay(calendar, d); return sum; }
  let totals = prefixes.get(calendar);
  if (!totals || day - FIRST_DAY >= totals.length) {
    const grown = new Float64Array(Math.min(LAST_DAY - FIRST_DAY + 1, day - FIRST_DAY + 1 + 3660));
    let index = 0;
    if (totals) { grown.set(totals); index = totals.length - 1; }
    for (index += 1; index < grown.length; index++) grown[index] = grown[index - 1]! + wholeDay(calendar, FIRST_DAY + index - 1);
    totals = grown; prefixes.set(calendar, totals);
  }
  return totals[day - FIRST_DAY]!;
}

/** Working minutes of the calendar between two instants (ms); 0 when `to` is not after `from`. */
export function workingMinutesBetween(calendar: WorkingCalendar, from: number, to: number): number {
  if (!(to > from)) return 0;
  const at = (ms: number) => { const day = midnight(ms); return minutesBeforeDay(calendar, day) + minutesBeforeInDay(calendar, day, (ms - day) / MINUTE_MS); };
  return at(to) - at(from);
}
