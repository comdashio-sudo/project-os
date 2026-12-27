/* The ready example: a made-up shop whose January and February are closed. March's file arrives the way files do: a column under a new heading, a branch written
   without the word «فرع», and a February sale that came late. No real shop, no real figure. */
(function (root) {
  'use strict';
  var K = root.ReportTable.K, L = root.ReportLedger, C = root.CollectReader;
  var W = { b: [['فرع الرياض', 'Riyadh Branch'], ['فرع جدة', 'Jeddah Branch'], ['فرع الدمام', 'Dammam Branch'], ['المتجر الإلكتروني', 'Online store']], i: [['عطور', 'Perfumes'], ['بخور', 'Incense'], ['هدايا', 'Gift sets'], ['عناية', 'Care']], h: [['التاريخ', 'Date'], ['رقم الفاتورة', 'Invoice no'], ['الفرع', 'Branch'], ['القسم', 'Department'], ['الكمية', 'Quantity'], ['المبيعات', 'Sales']] };
  var PRICE = [180, 65, 240, 48], MIX = { '2026-01': [[30, 24, 18, 14], 1], '2026-02': [[31, 26, 19, 16], 1.02], '2026-03': [[35, 17, 21, 30], 1.05] }, SHARE = [0.36, 0.64, 0.84, 1];
  /** [day, branch, department, quantity, amount, number] of one month, the same on every visit. */
  function month(id) {
    var seed = +id.slice(5) * 7919, rnd = function () { seed = (seed * 48271) % 2147483647; return seed / 2147483647; }, out = [], len = L.days(L.start(id), L.end(id)) + 1, mix = MIX[id];
    mix[0].forEach(function (n, b) { for (var k = 0; k < n; k++) { var p = rnd(), i = SHARE.findIndex(function (z) { return p < z; }), q = 1 + Math.floor(rnd() * 9); out.push([C.addDays(L.start(id), k ? Math.floor(rnd() * len) : len - 1), b, i, q, Math.round(q * PRICE[i] * mix[1] * (0.9 + rnd() * 0.2))]); } });
    out.sort(function (x, y) { return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0; }); return out.map(function (x, n) { return x.concat(+id.slice(5) * 1000 + n + 1); });
  }
  var X = { today: '2026-04-02' };
  X.set = function (l) { var e = l === 'en' ? 1 : 0, col = function (h, use, more) { return Object.assign({ key: C.fold(W.h[h][e]), name: W.h[h][e], label: W.h[h][e], use: use }, more); }; return { title: ['تقرير المبيعات الشهري', 'Monthly sales report'][e], company: ['متجر المثال', 'The example shop'][e], by: '', every: 'month', weekStart: 0, cur: 'SAR', cols: [col(5, 'sum', { good: 1, unit: 'cur' }), col(4, 'sum', { good: 1, unit: '' }), col(2, 'group'), col(3, 'group'), col(0, 'date'), col(1, 'skip')], alias: [{}, {}], apart: {}, fill: {}, targets: [60000 * K, null] }; };
  var line = function (x, e) { return { d: x[0], s: [x[4] * K, x[3] * K], g: [W.b[x[1]][e], W.i[x[2]][e]] }; };
  X.lines = function (id, l) { var e = l === 'en' ? 1 : 0; return month(id).map(function (x) { return line(x, e); }); };
  /** March's sheet as cells. */
  X.grid = function (l) {
    var e = l === 'en' ? 1 : 0, s = function (v) { return { k: 's', v: v, w: v }; }, n = function (v) { return { k: 'n', v: v, w: String(v) }; }, rows = month('2026-03'), head = W.h.map(function (h, i) { return s(i === 5 ? ['صافي المبيعات', 'Net sales'][e] : h[e]); }); rows.unshift(['2026-02-27', 0, 2, 5, 1250, 2091]);
    var sum = [0, 0], body = rows.map(function (x) { sum[0] += x[3]; sum[1] += x[4]; return [{ k: 'd', v: x[0], w: x[0] }, s('INV-' + x[5]), s(x[1] === 0 && x[0] > '2026-03' ? ['الرياض', 'Riyadh'][e] : W.b[x[1]][e]), s(W.i[x[2]][e]), n(x[3]), n(x[4])]; });
    return [head].concat(body, [[s(['المجموع', 'Total'][e]), { k: '' }, { k: '' }, { k: '' }, n(sum[0]), n(sum[1])]]);
  };
  root.ReportExample = X; if (typeof module !== 'undefined' && module.exports) module.exports = X;
})(typeof window !== 'undefined' ? window : globalThis);
