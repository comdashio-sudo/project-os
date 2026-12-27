/* Follow-up Manager, the ready example: a made-up kitchen workshop, its record from 1 January 2027 to Sunday 10 January. Every line goes in through the
   engine's own doors, so the example keeps the same rules as a person's own record. */
(function (root) {
  'use strict';
  var E = root.FollowEngine, DAY = '2027-01-10', d = function (n) { return '2027-01-' + (n < 10 ? '0' : '') + n; };
  // [Arabic, English, asked about ar, en, value, first asked (day of January, or a December date)], then what happened: [day, what, more]
  var P = [
    ['أبو تركي', 'Abu Turki', 'مطبخ خشب', 'a wooden kitchen', 18500, '2026-12-28', [[1, 'sent'], [4, 'reply'], [4, 'sent']]],
    ['مطعم المثال', 'Example Restaurant', 'مطبخ مركزي', 'a central kitchen', 42000, '2026-12-22', [[2, 'sent'], [5, 'promise', d(10)]]],
    ['أم سعود', 'Um Saud', 'خزائن', 'cabinets', 7800, '2026-12-20', [[1, 'sent'], [3, 'sent'], [6, 'sent']]],
    ['عيادة المثال', 'Example Clinic', 'مكتب استقبال', 'a reception desk', 12600, 3, [[3, 'sent'], [5, 'sold', 11800]]],
    ['مقهى المثال', 'Example Café', 'كاونتر', 'a counter', 15300, 4, [[4, 'sent'], [6, 'sent']]],
    ['فيصل المثال', 'Faisal Example', 'مطبخ ألمنيوم', 'an aluminium kitchen', 9400, 5, [[5, 'sent'], [9, 'reply']]],
    ['مكتبة المثال', 'Example Books', 'رفوف', 'shelves', 5600, 5, [[5, 'sent'], [7, 'lost', 'price']]],
    ['نورة المثال', 'Noura Example', 'مطبخ صغير', 'a small kitchen', 6900, 6, [[6, 'sent']]],
    ['فندق المثال', 'Example Hotel', 'خزائن غرف', 'room wardrobes', 86000, 6, [[7, 'sent'], [7, 'promise', d(14)]]],
    ['صيدلية المثال', 'Example Pharmacy', 'واجهة عرض', 'a display front', 21000, 7, [[7, 'sent']]],
    ['سعد المثال', 'Saad Example', 'باب مطبخ', 'a kitchen door', 1200, 7, [[7, 'sent'], [9, 'stop']]],
    ['شركة المثال', 'Example Co.', 'مطبخ موظفين', 'a staff kitchen', 26000, 9, [[9, 'sent']]],
    ['هند المثال', 'Hind Example', 'مطبخ خشب', 'a wooden kitchen', 17500, 10, []],
    ['أبو ريان', 'Abu Rayan', 'تجديد مطبخ', 'a kitchen refit', 8200, 10, []]
  ];
  function make(lang) {
    var en = lang === 'en', led = E.empty(d(1), { gaps: [2, 3, 4], rest: [5], daily: 5 });
    P.forEach(function (p) { var first = typeof p[5] === 'number' ? d(p[5]) : p[5], day = typeof p[5] === 'number' ? first : d(1); led = E.join(led, [{ name: p[en ? 1 : 0], about: p[en ? 3 : 2], value: p[4], first: first, k: 'asked', d: first }], day); });
    var all = []; P.forEach(function (p, i) { p[6].forEach(function (e) { all.push({ id: 'p' + (i + 1), d: d(e[0]), k: e[1], x: e[2] }); }); });
    all.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; }).forEach(function (e) {
      var x = { id: e.id, d: e.d, k: e.k }; if (e.k === 'promise') x.to = e.x; if (e.k === 'sold') x.amount = e.x; if (e.k === 'lost') x.why = e.x;
      if (e.k === 'sent' && E.refuse(led, x) === 'look') led = E.record(led, { id: e.id, d: e.d, k: 'quiet' }); led = E.record(led, x);
    }); return led;
  }
  root.FollowExample = { day: DAY, make: make };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.FollowExample;
})(typeof window !== 'undefined' ? window : globalThis);
