// The Instant Dashboard scene's figures (owner 2026-12-23, «اريد ابداع… وليس شيئاً عادياً»): the store shows the tool at work on the tool's own sample,
// so every number on the scene is the engine's own answer, not a picture. The file is the tool's own «messy» export of its sample café chain (title rows,
// Excel date numbers, amounts typed as text, empty amounts, monthly subtotals, a repeated header, a grand total): a few of its real rows, what the engine
// read in each, and the dashboard the engine builds from it (sales, growth with its months named, the best month / branch / product, the chart grouped by
// month, branch or product). The clean sample must give the very same dashboard, as the tool promises its user («النتيجة نفسها»); this script stops if not.
// Written to shared/storeScenes/instantDashboard.ts; instantDashboardScene.test.ts checks it against the engine.
//   node scripts/store-scenes/instant-dashboard.mjs            write the file
//   node scripts/store-scenes/instant-dashboard.mjs --print    print it
import { readFileSync, writeFileSync } from "node:fs";
import { runInThisContext } from "node:vm";

const INDIC = /[٠-٩۰-۹]/;

export function instantDashboardScene(root = ".") {
  // the page's own scripts, each asking for the ones before it as it does under Node
  const loaded = {};
  const load = name => {
    if (name.startsWith("xlsx")) return {}; // opens Excel files; the sample is already rows
    if (loaded[name]) return loaded[name].exports;
    const module = (loaded[name] = { exports: {} });
    const file = `${root}/client/public/tools/instant-dashboard/${name}.js`;
    runInThisContext(`(function (module, exports, require) {${readFileSync(file, "utf8")}\n})`, { filename: file })(module, module.exports, path => load(path.replace(/^.*\/|\.js$/g, "")));
    return module.exports;
  };
  const DK = load("kit");
  const R = load("read");
  const U = load("understand");
  const E = load("engine");
  const r2 = x => Math.round(x * 100) / 100;
  // shown to the halala: each part rounded, and the largest part takes the rounding left over, so the parts add up to the total exactly
  const fit = (list, total) => {
    const out = list.map(item => ({ ...item, value: r2(item.value) }));
    const residual = r2(r2(total) - out.reduce((sum, item) => sum + item.value, 0));
    const largest = out.reduce((a, b, i) => (b.value > out[a].value ? i : a), 0);
    out[largest].value = r2(out[largest].value + residual);
    return out;
  };
  const dashboard = (aoa, lang) => {
    const u = U.understand([R.fromRows(aoa)], {}, { lang, today: new Date(2026, 11, 25), review: false });
    if (!u.ready) throw new Error(`instant-dashboard (${lang}): the sample now needs an answer before its total`);
    return { u, o: E.analyze(u.model, { lang }) };
  };
  // what the reader did with each line of the messy file: counted by the tool where it says so (its notes), else read off the cells of the sales it kept
  const reportOf = (messy, u) => {
    const note = kind => (u.notes.find(n => n.kind === kind) ?? { n: 0 }).n;
    const headerRow = u.notes.find(n => n.kind === "title").row;
    const lines = u.recs.map(rec => messy[rec.src.row - 1]);
    const cells = messy.filter(row => row.some(cell => cell !== null && cell !== undefined && String(cell).trim() !== ""));
    return {
      headerRow, totalRows: cells.length, dataRows: u.recs.length, titleRows: note("title"), skippedHeaders: note("headers"), skippedTotals: note("totals"),
      serialDates: lines.filter(row => typeof row[u.mapping.date] === "number").length, textDates: lines.filter(row => typeof row[u.mapping.date] === "string").length,
      indicDigits: lines.reduce((n, row) => n + row.filter(cell => INDIC.test(String(cell ?? ""))).length, 0),
      textNumbers: lines.filter(row => typeof row[u.mapping.amount] === "string").length, filledAmounts: note("filledQP"),
    };
  };
  const one = lang => {
    const messy = E.messy(lang);
    const clean = E.sample(lang);
    const { u, o } = dashboard(messy, lang);
    const prep = { mapping: u.mapping, report: reportOf(messy, u) };
    const plain = dashboard(clean, lang).o;
    // the tool's promise: the messy file and the clean one give the same dashboard (every figure the scene shows; the messy file blanks a few customer
    // names, so the customer ranking is the one part that may differ, and the scene does not show it)
    const shownOf = x => [x.kpi.total, x.kpi.orders, x.monthly, x.tops.branch.list, x.tops.product.list, x.growth.g, x.growth.cur, x.growth.prev, x.growthLabel, x.best, x.partial];
    const same = JSON.stringify(shownOf(o)) === JSON.stringify(shownOf(plain));
    if (!same) throw new Error(`instant-dashboard (${lang}): the messy sample no longer gives the clean sample's dashboard`);
    const head = messy[prep.report.headerRow - 1];
    const col = { date: prep.mapping.date, branch: prep.mapping.branch, product: prep.mapping.product, amount: prep.mapping.amount, qty: prep.mapping.qty, price: prep.mapping.price, order: prep.mapping.order };
    const byInvoice = new Map(clean.slice(1).map(row => [row[col.order], row]));
    const iso = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    const shown = row => [row[col.date], row[col.branch], row[col.product], row[col.amount]].map(cell => (cell === null || cell === undefined ? "" : String(cell)));
    // the rows drawn on the scene are real rows of the file, picked by what is wrong with them; none drawn shows Arabic-Indic digits (screens show 0-9)
    const dataLines = messy.map((row, i) => ({ row, line: i + 1 })).filter(({ row, line }) => line > prep.report.headerRow && byInvoice.has(row[col.order]));
    const pick = test => {
      const found = dataLines.find(({ row }) => test(row) && !shown(row).some(cell => INDIC.test(cell)));
      if (!found) throw new Error(`instant-dashboard (${lang}): no row of that kind in the messy sample`);
      const cleanRow = byInvoice.get(found.row[col.order]);
      return { ...found, cleanRow };
    };
    const serial = pick(row => typeof row[col.date] === "number" && typeof row[col.amount] === "number");
    const text = pick(row => typeof row[col.amount] === "string" && typeof row[col.date] !== "number");
    const empty = pick(row => row[col.amount] === null && !INDIC.test(String(row[col.qty])) && !INDIC.test(String(row[col.price])));
    // what the engine's own kit reads in each of those cells, checked against the clean sample row of the same invoice
    const readDate = iso(DK.toDate(serial.row[col.date]));
    const readText = DK.num(text.row[col.amount]);
    const qty = DK.num(empty.row[col.qty]);
    const price = DK.num(empty.row[col.price]);
    if (readDate !== serial.cleanRow[col.date] || readText !== text.cleanRow[col.amount] || qty * price !== empty.cleanRow[col.amount]) throw new Error(`instant-dashboard (${lang}): a drawn row no longer reads as its clean row`);
    const lastLine = messy.length;
    const grand = messy[lastLine - 1];
    const title = String(messy[0][0]);
    const total = r2(o.kpi.total);
    const months = fit(o.monthly.map(m => ({ ym: m.ym, label: m.label.replace(/20(\d\d)$/, lang === "en" ? "'$1" : "$1"), value: m.value, partial: m.partial })), total);
    const ranked = role => fit(o.tops[role].list.map(x => ({ key: x.key, value: x.value })), total).map(x => ({ ...x, share: Math.round((x.value / total) * 100) }));
    const g = o.growth;
    if (!g || g.kind !== "yoy") throw new Error(`instant-dashboard (${lang}): the growth is no longer the same months a year earlier`);
    const complete = o.monthly.filter(m => !m.partial).map(m => m.ym);
    const curMonths = complete.slice(-g.k);
    const prevMonths = curMonths.map(ym => E.nextYm(ym, -12));
    // the largest sale of the file, against its middle sale
    const amounts = u.recs.map(rec => rec.amt).sort((a, b) => a - b);
    const middle = amounts[Math.floor(amounts.length / 2)];
    const top = u.recs.reduce((a, b) => (b.amt > a.amt ? b : a));
    const big = top.amt / middle > 5 ? { date: iso(top.d), what: top.dims[u.mapping.customer], amt: top.amt, times: top.amt / middle } : null;
    return {
      place: title.split(" — ").pop(), title, source: String(messy[1][0]),
      head: { date: head[col.date], branch: head[col.branch], product: head[col.product], amount: head[col.amount] },
      file: {
        lines: messy.length, emptyLines: messy.filter(row => !row.some(cell => cell !== null && cell !== undefined && String(cell).trim() !== "")).length, rows: prep.report.totalRows, sales: prep.report.dataRows, titleRows: prep.report.titleRows, repeatedHeaders: prep.report.skippedHeaders, totals: prep.report.skippedTotals,
        excelDates: prep.report.serialDates, textDates: prep.report.textDates, indicCells: prep.report.indicDigits, textAmounts: prep.report.textNumbers, emptyAmounts: prep.report.filledAmounts,
      },
      sheet: [
        { kind: "title", line: 1, cells: [title] },
        { kind: "header", line: prep.report.headerRow, cells: [head[col.date], head[col.branch], head[col.product], head[col.amount]] },
        { kind: "excelDate", line: serial.line, cells: shown(serial.row), read: readDate },
        { kind: "textAmount", line: text.line, cells: shown(text.row), read: readText },
        { kind: "emptyAmount", line: empty.line, cells: shown(empty.row), qty, price, read: qty * price },
        { kind: "grandTotal", line: lastLine, cells: [String(grand[0]), String(grand[col.amount])], read: grand[col.amount] },
      ],
      total, orders: o.kpi.orders, range: E.rangeLabel(o.monthly.map(m => m.ym), lang),
      months, branch: ranked("branch"), product: ranked("product"),
      growth: {
        pct: Math.round(Math.abs(g.g) * 1000) / 10, up: g.g >= 0, months: g.k, label: o.growthLabel, curLabel: g.curLabel, prevLabel: g.prevLabel,
        cur: r2(g.cur), prev: r2(g.prev), curMonths, prevMonths,
      },
      best: { ym: o.best.ym, label: o.best.label, value: r2(o.best.value) },
      bigSale: big ? { ym: big.date.slice(0, 7), date: big.date, customer: big.what.split(" · ")[0], value: r2(big.amt), times: Math.round(big.times) } : null,
      partial: o.partial ? { ym: o.partial.ym, label: E.monthLabel(o.partial.ym, lang), day: o.partial.day } : null,
    };
  };
  // the tool's own words for the rows of its two example files, the messy one drawn here and the tidy one it opens with: the store and the tool say one number
  const account = lang => {
    const [messy, tidy] = [E.messy(lang), E.sample(lang)].map(aoa => E.ledgerText(dashboard(aoa, lang).u, lang));
    return { messy: messy.line, left: messy.groups.map(group => group.title).join(" · "), tidy: tidy.line };
  };
  return { ar: one("ar"), en: one("en"), account: { ar: account("ar"), en: account("en"), ur: account("ur") } };
}

const banner = "// Written by scripts/store-scenes/instant-dashboard.mjs from the Instant Dashboard tool's own sample and engine: do not edit by hand (instantDashboardScene.test.ts).\n";
export const render = scene => `${banner}export const INSTANT_DASHBOARD_SCENE = ${JSON.stringify(scene, null, 2)} as const;\n`;
if (import.meta.url === `file://${process.argv[1]}`) {
  const text = render(instantDashboardScene());
  if (process.argv.includes("--print")) process.stdout.write(text); else writeFileSync("shared/storeScenes/instantDashboard.ts", text);
}
