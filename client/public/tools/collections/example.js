/* Collections agent, the ready example: a made-up company's sheet, untidy the way such sheets are, the next file a week later, and what was recorded in between. */
(function (root) {
  'use strict';
  var S = function (v) { return v === '' ? { k: '', v: '', w: '' } : { k: 's', v: v, w: v }; }, two = function (n) { return new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n); };
  var WHO = { a: ['مثال الأفق للمقاولات', 'Example Horizon Contracting'], b: ['مثال النخبة للتوريد', 'Example Elite Supplies'], b2: ['شركة مثال النخبة للتوريد', 'Example Elite Supplies Co'], c: ['مثال الريادة الهندسية', 'Example Pioneer Engineering'], d: ['مثال الواحة للألمنيوم', 'Example Oasis Aluminium'], e: ['مثال القمة للتشغيل', 'Example Summit Operations'], f: ['مثال البيان للطباعة', 'Example Bayan Printing'] };
  var PHONE = { a: '050 000 0001', b: '050 000 0002', b2: '', c: '', d: '050 000 0004', e: '050 000 0005', f: '' }, MAIL = { a: 'accounts@horizon.example.test', b: '', b2: '', c: 'pay@pioneer.example.test', d: '', e: 'finance@summit.example.test', f: '' };
  var FIRST = [['a', 'INV-1041', 42900, 0, '05/11/2026'], ['a', 'INV-1058', 14260, 0, '11/12/2026'], ['a', 'INV-1080', 24840, 0, '10/01/2027'], ['b', 'INV-0987', 20125, 10000, '02/10/2026'], ['b2', 'INV-1083', 8625, 0, '04/01/2027'], ['c', 'INV-1066', 6612.5, 0, '09/12/2026'], ['d', 'INV-1071', 20700, 0, '05/01/2027'], ['d', 'CN-12', -1150, 0, '05/01/2027'], ['e', 'INV-0911', 35650, 5650, '03/08/2026'], ['f', 'INV-1090', 4600, 4600, '01/12/2026']];
  var NEXT = [['a', 'INV-1058', 14260, 0, '11/12/2026'], ['a', 'INV-1080', 24840, 0, '10/01/2027'], ['b', 'INV-0987', 20125, 10000, '02/10/2026'], ['b', 'INV-1083', 8625, 0, '04/01/2027'], ['c', 'INV-1066', 6612.5, 0, '09/12/2026'], ['c', 'INV-1102', 9200, 0, '08/01/2027'], ['d', 'INV-1071', 20700, 0, '05/01/2027'], ['d', 'CN-12', -1150, 0, '05/01/2027'], ['e', 'INV-0911', 35650, 20650, '03/08/2026']];
  function grid(lang, next) {
    var en = lang === 'en' ? 1 : 0, rows = next ? NEXT : FIRST, sum = function (i) { return rows.reduce(function (a, r) { return a + r[i] * 100; }, 0) / 100; }, neg = function (n) { return n < 0 ? '(' + two(-n) + ')' : two(n); };
    var g = [[S(en ? 'Receivables, ' + (next ? 'January' : 'December') : 'كشف الذمم، ' + (next ? 'يناير' : 'ديسمبر'))], [], (en ? ['Customer', 'Invoice No', 'Before VAT', 'Total', 'Paid', 'Due date', 'Mobile', 'Email'] : ['العميل', 'رقم الفاتورة', 'قبل الضريبة', 'الإجمالي', 'المدفوع', 'تاريخ الاستحقاق', 'الجوال', 'البريد']).map(S)];
    rows.forEach(function (r) { g.push([WHO[r[0]][en], r[1], neg(Math.round(r[2] / 1.15 * 100) / 100), neg(r[2]), r[3] ? two(r[3]) : '', r[4], PHONE[r[0]], MAIL[r[0]]].map(S)); });
    g.push([en ? 'Total' : 'الإجمالي', '', '', two(sum(2)), two(sum(3)), '', '', ''].map(S)); return g;
  }
  var api = {
    grid: grid, day: '2026-12-27', nextDay: '2027-01-03', me: { ar: 'مؤسسة المثال', en: 'Example Est.' },
    /** The answers its owner gave: a tap each. */
    answers: function (R, lang) { var en = lang === 'en' ? 1 : 0, id = [R.keyOf(WHO.b[en]), R.keyOf(WHO.b2[en])].sort().join('|'), same = {}; same[id] = true; return { owe: { col: 3, minus: 4 }, order: { 5: 'dmy' }, neg: 'credit', same: same, cur: 'SAR' }; },
    /** What was recorded before today. */
    events: function (items, P) {
      var of = function (n) { return items.filter(function (i) { return i.num === n; })[0]; }, g = function (n) { var i = of(n); return i.key + '|' + i.cur; };
      return [{ type: 'reminded', group: g('INV-0911'), stage: 'firm', by: 'whatsapp', date: '2026-10-04' }, { type: 'reminded', group: g('INV-0911'), stage: 'final', by: 'mail', date: '2026-12-22' }, { type: 'reminded', group: g('INV-1041'), stage: 'polite', by: 'whatsapp', date: '2026-12-17' }, { type: 'promise', id: of('INV-0987').id, on: '2026-12-24', date: '2026-12-15' }];
    }
  };
  root.CollectExample = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
