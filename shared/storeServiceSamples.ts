// The made-up samples on the services pages: the numbers a picture is drawn from, and what follows from them. Every total, percentage and month shown is
// worked out here from the rows, never typed beside them (shared/storeServiceSamples.test.ts works them out a second way). No real project is behind them.

/** Planning: ten activities in weeks. Critical ones form one unbroken chain; the other two finish before what waits for them. */
export const GANTT = {
  weeks: 60,
  rows: [
    { key: "start", from: 0, to: 3, critical: true },
    { key: "dig", from: 3, to: 9, critical: true },
    { key: "base", from: 9, to: 17, critical: true },
    { key: "frame", from: 17, to: 39, critical: true },
    { key: "block", from: 26, to: 35, critical: false },
    { key: "mep", from: 30, to: 37, critical: false },
    { key: "finish", from: 39, to: 53, critical: true },
    { key: "hand", from: 53, to: 58, critical: true },
  ],
  /** The quality check of a made-up schedule of 412 activities against a limit of 5%. */
  check: { activities: 412, limit: 5, open: 17, constrained: 23 },
} as const;
export const percentOf = (part: number, whole: number) => Math.round((part / whole) * 1000) / 10;

/** Dashboards: three projects, planned and actual progress; the tiles are their plain average. */
export const DASHBOARD = { projects: [{ key: "a", actual: 71, planned: 70 }, { key: "b", actual: 58, planned: 69 }, { key: "c", actual: 57, planned: 65 }], late: 5 } as const;
const average = (values: readonly number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
export const dashboardTotals = () => {
  const actual = average(DASHBOARD.projects.map(project => project.actual)), planned = average(DASHBOARD.projects.map(project => project.planned));
  return { actual, planned, index: Math.round((actual / planned) * 100) / 100 };
};

/** Automation: a week of a register: how many arrived, how many were closed. */
export const REGISTER = { arrived: 14, closed: 11, lateDays: 3 } as const;

/** Cost: a contractor's claim against the contract and the site record. */
export const CLAIM = [
  { key: "concrete", claimed: 120, measured: 112, rate: 350, contractRate: 350 },
  { key: "rebar", claimed: 14, measured: 14, rate: 3200, contractRate: 3200 },
  { key: "blocks", claimed: 460, measured: 460, rate: 62, contractRate: 58 },
] as const;
export const claimTotals = () => {
  const lines = CLAIM.map(line => ({ key: line.key, claimed: line.claimed * line.rate, right: line.measured * line.contractRate }));
  const claimed = lines.reduce((sum, line) => sum + line.claimed, 0), right = lines.reduce((sum, line) => sum + line.right, 0);
  return { lines: lines.map(line => ({ ...line, difference: line.claimed - line.right })), claimed, right, difference: claimed - right };
};

/** Real estate, in thousands of riyals: the land on day one, a build of fourteen months, and sales from month eight. No finance cost in the sample. */
export const VILLAS = { months: 20, land: 8000, build: { perMonth: 900, from: 1, to: 14 }, sales: { perMonth: 2100, from: 8, to: 20 }, margin: 20 } as const;
export const villaFigures = () => {
  const { months, land, build, sales, margin } = VILLAS;
  const line: number[] = [];
  let cash = -land;
  for (let month = 0; month <= months; month += 1) {
    if (month >= build.from && month <= build.to) cash -= build.perMonth;
    if (month >= sales.from && month <= sales.to) cash += sales.perMonth;
    line.push(cash);
  }
  const buildCost = build.perMonth * (build.to - build.from + 1), income = sales.perMonth * (sales.to - sales.from + 1);
  const lowest = Math.min(...line);
  // back in the black for good: the month after the last one that is still below zero
  const payback = line.reduce((last, value, month) => (value < 0 ? month : last), 0) + 1;
  return { line, buildCost, income, profit: income - buildCost - land, peak: -lowest, peakMonth: line.indexOf(lowest), payback, maxLand: income / (1 + margin / 100) - buildCost };
};

/** AI: one morning of a digital employee that follows a contracts sheet: what it read, what ends within thirty days, and the one line it cannot judge. */
export const CONTRACTS = { read: 48, within: 30, ending: [{ key: "lift", days: 6 }, { key: "cooling", days: 19 }, { key: "cleaning", days: 28 }], undated: 1 } as const;
export const contractFigures = () => ({ ending: CONTRACTS.ending.length, fine: CONTRACTS.read - CONTRACTS.ending.length - CONTRACTS.undated });
