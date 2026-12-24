/* English Coach engine: pure, no document. Written exercises on the mistakes Arabic speakers make most; it picks the next one from what went wrong.
   card = {id, skill, kind: 'pick' | 'order', en (with ___ for a gap), ar, choices, answer, hard 1..3}; state = {seen: {id: {box 0..4, next (turn)}}, turn, level: {skill: 0..1}, log: [{id, ok}]} */
(function (root) {
  'use strict';
  var C = function (id, skill, hard, en, ar, choices, answer) { return { id: id, skill: skill, kind: 'pick', hard: hard, en: en, ar: ar, choices: choices, answer: answer }; }, O = function (id, skill, hard, answer, ar) { return { id: id, skill: skill, kind: 'order', hard: hard, answer: answer, ar: ar, choices: answer.replace(/[.?]$/, '').split(' ') }; };
  var CARDS = [
    C('a1', 'article', 1, 'She is ___ engineer.', 'هي مهندسة.', ['a', 'an', 'the', 'no word'], 'an'), C('a2', 'article', 1, 'He is ___ teacher.', 'هو معلم.', ['a', 'an', 'the', 'no word'], 'a'), C('a3', 'article', 2, 'I drink ___ coffee every morning.', 'أشرب القهوة كل صباح.', ['the', 'a', 'an', 'no word'], 'no word'), C('a4', 'article', 3, '___ patience is important in this job.', 'الصبر مهم في هذا العمل.', ['The', 'A', 'An', 'no word'], 'no word'),
    C('b1', 'be', 1, 'The meeting ___ at ten.', 'الاجتماع في العاشرة.', ['is', 'are', 'be', 'no word'], 'is'), O('b2', 'be', 1, 'My office is near the bank.', 'مكتبي قريب من البنك.'), C('b3', 'be', 2, 'My brother and I ___ busy today.', 'أنا وأخي مشغولان اليوم.', ['are', 'is', 'am', 'no word'], 'are'), O('b4', 'be', 2, 'Are you ready for the interview?', 'هل أنت جاهز للمقابلة؟'),
    C('p1', 'prep', 1, 'I arrived ___ the airport at six.', 'وصلت إلى المطار في السادسة.', ['at', 'to', 'in', 'on'], 'at'), C('p2', 'prep', 1, 'She is married ___ a doctor.', 'هي متزوجة من طبيب.', ['to', 'from', 'with', 'by'], 'to'), C('p3', 'prep', 2, 'We discussed ___ the price.', 'ناقشنا السعر.', ['no word', 'about', 'on', 'in'], 'no word'), C('p4', 'prep', 3, 'The report depends ___ your numbers.', 'التقرير يعتمد على أرقامك.', ['on', 'at', 'to', 'over'], 'on'),
    C('t1', 'tense', 1, 'He ___ in Riyadh. It is his home.', 'هو يسكن في الرياض، وهي مدينته.', ['lives', 'live', 'living', 'is live'], 'lives'), C('t2', 'tense', 2, 'I ___ here since 2020.', 'أعمل هنا منذ 2020.', ['have worked', 'work', 'am working', 'worked'], 'have worked'), C('t3', 'tense', 2, 'We ___ the file yesterday.', 'أرسلنا الملف أمس.', ['sent', 'have sent', 'send', 'did sent'], 'sent'), C('t4', 'tense', 3, 'If it rains, we ___ the visit.', 'إذا أمطرت فسنؤجل الزيارة.', ['will postpone', 'postponed', 'would postpone', 'postponing'], 'will postpone'),
    O('w1', 'order', 1, 'I have a new car.', 'عندي سيارة جديدة.'), O('w2', 'order', 2, 'Where do you work now?', 'أين تعمل الآن؟'), O('w3', 'order', 2, 'She always comes early.', 'هي تأتي مبكراً دائماً.'), O('w4', 'order', 3, 'Can you tell me where the station is?', 'هل يمكن أن تخبرني أين المحطة؟')];
  var SKILLS = ['article', 'be', 'prep', 'tense', 'order'], GAP = [2, 4, 8, 16, 30];
  function start() { var l = {}; SKILLS.forEach(function (s) { l[s] = 0.4; }); return { seen: {}, turn: 0, level: l, log: [] }; }
  var by = function (id) { return CARDS.filter(function (c) { return c.id === id; })[0]; };
  /** The next exercise: one that is due again first, then a new one in the weakest skill at the right difficulty. */
  function next(s) {
    var last = s.log.length ? s.log[s.log.length - 1].id : null, due = CARDS.filter(function (c) { return s.seen[c.id] && s.seen[c.id].next <= s.turn && c.id !== last; }).sort(function (a, b) { return s.seen[a.id].next - s.seen[b.id].next; }); if (due.length) return due[0];
    var fresh = CARDS.filter(function (c) { return !s.seen[c.id]; }).map(function (c) { var want = s.level[c.skill] < 0.45 ? 1 : s.level[c.skill] < 0.7 ? 2 : 3; return { c: c, k: s.level[c.skill] + Math.abs(c.hard - want) * 0.3 + (last && by(last).skill === c.skill ? 0.15 : 0) }; }).sort(function (a, b) { return a.k - b.k || (a.c.id < b.c.id ? -1 : 1); }); if (fresh.length) return fresh[0].c;
    return CARDS.filter(function (c) { return c.id !== last; }).sort(function (a, b) { return s.seen[a.id].next - s.seen[b.id].next; })[0];
  }
  var tidy = function (x) { return x.replace(/[.?]$/, '').toLowerCase().trim(); };
  function right(c, given) { return tidy(given) === tidy(c.answer); }
  function mark(s, id, given) {
    var c = by(id), ok = right(c, given), was = s.seen[id], box = ok ? Math.min(4, (was ? was.box : -1) + 1) : 0, l = Object.assign({}, s.level), seen = Object.assign({}, s.seen); l[c.skill] = ok ? l[c.skill] + (1 - l[c.skill]) * 0.12 * (1 + c.hard) / 2 * 1.4 : l[c.skill] * (0.7 + c.hard * 0.05);
    seen[id] = { box: box, next: s.turn + 1 + (ok ? GAP[box] : 3) }; return { seen: seen, turn: s.turn + 1, level: l, log: s.log.concat({ id: id, ok: ok, given: given }) };
  }
  var api = { CARDS: CARDS, SKILLS: SKILLS, start: start, next: next, mark: mark, right: right, card: by };
  root.CoachEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
