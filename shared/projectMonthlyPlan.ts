export function parseProjectMonthlyPlan(text: string) {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length > 600) return null;

  let previousMonth = "";
  let previousPercent = 0;
  const points = [];
  for (const line of lines) {
    const match = /^(\d{4}-(?:0[1-9]|1[0-2]))[\t ,]+(\d{1,3}(?:\.\d{1,6})?)\s*%?$/.exec(line.trim());
    if (!match) return null;
    const [, month, rawPercent] = match;
    const percent = Number(rawPercent);
    if (month < "1900-01" || month <= previousMonth || percent < previousPercent || percent > 100) return null;
    points.push({ month: `${month}-01`, plannedPercent: ((percent - previousPercent) / 100).toFixed(8), cumulativePercent: (percent / 100).toFixed(8) });
    previousMonth = month;
    previousPercent = percent;
  }
  return points;
}
