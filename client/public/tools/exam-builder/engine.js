/* Exam Builder engine: pure, no document. Questions come from written patterns: the numbers change, the answer is worked out by arithmetic, and each wrong
   choice is a mistake students really make. x = {seed, versions, mix: {topic: {easy, mid, hard}}} */
(function (root) {
  'use strict';
  function rng(seed) { var s = (seed * 2654435761) >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  var int = function (r, a, b) { return a + Math.floor(r() * (b - a + 1)); }, gcd = function (a, b) { return b ? gcd(b, a % b) : a; };
  var F = function (n, d) { var g = gcd(n, d); n /= g; d /= g; return d === 1 ? String(n) : n + '/' + d; }, num = function (v) { return String(Math.round(v * 100) / 100); };
  // each pattern returns {ar, en, right, wrong: [the common mistakes]}; the text never carries the answer
  var BANK = {
    fractions: {
      easy: function (r) { var d = int(r, 5, 12), a = int(r, 1, d - 3), b = int(r, 1, d - a - 1); return { ar: 'ما ناتج ' + a + '/' + d + ' + ' + b + '/' + d + '؟', en: 'What is ' + a + '/' + d + ' + ' + b + '/' + d + '?', right: F(a + b, d), wrong: [F(a + b, 2 * d), F(a * b, d), F(a + b + 1, d), F(Math.abs(a - b) || 1, d)] }; },
      mid: function (r) { var b = int(r, 2, 5), k = int(r, 2, 3), d = b * k, a = 1, c = int(r, 1, d - 1); return { ar: 'ما ناتج ' + a + '/' + b + ' + ' + c + '/' + d + '؟', en: 'What is ' + a + '/' + b + ' + ' + c + '/' + d + '?', right: F(a * k + c, d), wrong: [F(a + c, b + d), F(a + c, d), F(a * k + c, 2 * d), F(a * k + c + 1, d)] }; },
      hard: function (r) { var n = int(r, 3, 9) * 12, b = [3, 4, 6][int(r, 0, 2)]; return { ar: 'مع خالد ' + n + ' ريالاً. صرف ' + 1 + '/' + b + ' منها، ثم نصف الباقي. كم بقي معه؟', en: 'Khaled has ' + n + ' riyals. He spends ' + 1 + '/' + b + ' of it, then half of what is left. How much is left?', right: num((n - n / b) / 2), wrong: [num(n - n / b), num(n / b), num(n - n / b - n / 2), num(n / 2)] }; }
    },
    percent: {
      easy: function (r) { var p = [10, 20, 25, 50][int(r, 0, 3)], n = int(r, 2, 15) * 20; return { ar: 'كم يساوي ' + p + '% من ' + n + '؟', en: 'What is ' + p + '% of ' + n + '?', right: num(n * p / 100), wrong: [num(n / p), num(n - p), num(n * p / 1000), num(n - n * p / 100)] }; },
      mid: function (r) { var p = [10, 15, 20, 30][int(r, 0, 3)], n = int(r, 3, 18) * 20; return { ar: 'سعر قميص ' + n + ' ريالاً وعليه خصم ' + p + '%. كم تدفع؟', en: 'A shirt costs ' + n + ' riyals with ' + p + '% off. What do you pay?', right: num(n * (100 - p) / 100), wrong: [num(n * p / 100), num(n - p), num(n * (100 + p) / 100), num(n * (100 - p) / 100 - 10)] }; },
      hard: function (r) { var p = [10, 20, 25][int(r, 0, 2)], b = int(r, 4, 20) * 20, s = b * (100 - p) / 100; return { ar: 'بعد خصم ' + p + '% صار السعر ' + num(s) + ' ريالاً. كم كان قبل الخصم؟', en: 'After ' + p + '% off the price is ' + num(s) + ' riyals. What was it before?', right: num(b), wrong: [num(s * (100 + p) / 100), num(s + p), num(s * p / 100), num(b + 20)] }; }
    },
    area: {
      easy: function (r) { var a = int(r, 4, 15), b = a + int(r, 1, 6); return { ar: 'مستطيل طوله ' + b + ' م وعرضه ' + a + ' م. ما مساحته بالمتر المربع؟', en: 'A rectangle is ' + b + ' m long and ' + a + ' m wide. What is its area in square metres?', right: num(a * b), wrong: [num(2 * (a + b)), num(a + b), num(a * b + a), num(b * b)] }; },
      mid: function (r) { var b = int(r, 3, 12) * 2, h = int(r, 3, 14); return { ar: 'مثلث قاعدته ' + b + ' سم وارتفاعه ' + h + ' سم. ما مساحته بالسنتيمتر المربع؟', en: 'A triangle has a base of ' + b + ' cm and a height of ' + h + ' cm. What is its area in square centimetres?', right: num(b * h / 2), wrong: [num(b * h), num(b + h), num((b + h) / 2), num(b * h / 2 + b)] }; },
      hard: function (r) { var a = int(r, 8, 14), b = a + int(r, 2, 6), c = int(r, 2, 4); return { ar: 'حديقة طولها ' + b + ' م وعرضها ' + a + ' م، وفي وسطها حوض مربع ضلعه ' + c + ' م. ما المساحة المتبقية بالمتر المربع؟', en: 'A garden is ' + b + ' m by ' + a + ' m with a square pond of side ' + c + ' m in the middle. What area is left, in square metres?', right: num(a * b - c * c), wrong: [num(a * b), num(a * b - 4 * c), num(a * b + c * c), num((a - c) * (b - c))] }; }
    },
    equations: {
      easy: function (r) { var x = int(r, 3, 20), a = int(r, 4, 25); return { ar: 'إذا كان س + ' + a + ' = ' + (x + a) + '، فما قيمة س؟', en: 'If x + ' + a + ' = ' + (x + a) + ', what is x?', right: num(x), wrong: [num(x + 2 * a), num(x + a), num(a), num(x + 1)] }; },
      mid: function (r) { var x = int(r, 2, 12), k = int(r, 2, 6), a = int(r, 1, 15); return { ar: 'إذا كان ' + k + ' × س + ' + a + ' = ' + (k * x + a) + '، فما قيمة س؟', en: 'If ' + k + ' × x + ' + a + ' = ' + (k * x + a) + ', what is x?', right: num(x), wrong: [num(k * x), num((k * x + 2 * a) / k), num(x + a), num(x + 1)] }; },
      hard: function (r) { var x = int(r, 8, 16), k = int(r, 3, 4), s = x + k * x; return { ar: 'عمر الأب ' + k + ' أضعاف عمر ابنه، ومجموع عمريهما ' + s + '. كم عمر الابن؟', en: 'A father is ' + k + ' times as old as his son, and their ages add up to ' + s + '. How old is the son?', right: num(x), wrong: [num(s / k), num(s - x), num(x + k), num(x - 1)] }; }
    }
  };
  function shuffle(l, r) { l = l.slice(); for (var i = l.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = l[i]; l[i] = l[j]; l[j] = t; } return l; }
  function make(topic, level, r) { // a question with four different choices; numbers whose mistakes collide with the answer are drawn again
    for (var k = 0; k < 60; k++) { var q = BANK[topic][level](r), seen = {}, w = []; seen[q.right] = 1; q.wrong.forEach(function (x) { if (!seen[x] && !/^-/.test(x) && x !== '0' && w.length < 3) { seen[x] = 1; w.push(x); } }); if (w.length === 3) return { topic: topic, level: level, ar: q.ar, en: q.en, right: q.right, wrong: w }; }
    return null;
  }
  var ORDER = ['easy', 'mid', 'hard'];
  /** The versions: the same plan of topics and levels, other numbers, another order, and the right letter spread evenly over the four. */
  function build(x) {
    var out = [], used = {};
    for (var v = 0; v < x.versions; v++) {
      var r = rng(x.seed * 97 + v * 13 + 5), list = [];
      Object.keys(x.mix).forEach(function (t) { ORDER.forEach(function (l) { for (var i = 0; i < (x.mix[t][l] || 0); i++) { var q; for (var k = 0; k < 80; k++) { q = make(t, l, r); if (q && !used[q.en]) break; } used[q.en] = 1; list.push(q); } }); });
      list = shuffle(list, r); list = ORDER.reduce(function (a, l) { return a.concat(list.filter(function (q) { return q.level === l; })); }, []); // easy first
      var letters = []; for (var n = 0; n < list.length; n++) letters.push(n % 4); letters = shuffle(letters, r);
      out.push(list.map(function (q, i) { var c = shuffle(q.wrong, r); c.splice(letters[i], 0, q.right); return Object.assign({}, q, { choices: c, key: letters[i] }); }));
    }
    return out;
  }
  var MARK = { easy: 1, mid: 2, hard: 3 }, MIN = { easy: 1, mid: 2, hard: 3.5 };
  function facts(paper) { return paper.reduce(function (a, q) { a.marks += MARK[q.level]; a.minutes += MIN[q.level]; a.letters[q.key]++; return a; }, { count: paper.length, marks: 0, minutes: 0, letters: [0, 0, 0, 0] }); }
  function sample() { return { seed: 1, versions: 3, mix: { fractions: { easy: 1, mid: 1, hard: 1 }, percent: { easy: 1, mid: 1, hard: 0 }, area: { easy: 1, mid: 1, hard: 1 }, equations: { easy: 1, mid: 1, hard: 1 } } }; }
  var api = { build: build, facts: facts, make: make, rng: rng, MARK: MARK, TOPICS: Object.keys(BANK), LEVELS: ORDER, sample: sample };
  root.ExamEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
