// Owner's order 16-12: the P6 calendar reader on a SYNTHETIC calendar (invented, no schedule of any company): Sunday–Thursday 08:00–12:00 and 13:00–17:00
// (8 hours, the second interval written finish-first as P6 may), Friday and Saturday off, a holiday on Tuesday 10 March 2026 and a short day (08:00–12:00) on
// Wednesday 11 March 2026. 1 March 2026 is a Sunday.
const DAY = 86_400_000;
const serial = (iso: string) => (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / DAY;
const workday = "((0||0(s|08:00|f|12:00)())(0||1(f|17:00|s|13:00)()))";
export const SYNTHETIC_CALENDAR = `(0||CalendarData()((0||DaysOfWeek()(${[1, 2, 3, 4, 5].map(n => `(0||${n}()${workday})`).join("")}(0||6()())(0||7()())))`
  + `(0||VIEW(ShowTotal|Y)())(0||Exceptions()((0||0(d|${serial("2026-03-10")})())(0||1(d|${serial("2026-03-11")})((0||0(s|08:00|f|12:00)()))))))`;
