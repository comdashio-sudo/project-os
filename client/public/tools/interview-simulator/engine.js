/* Interview Simulator engine: pure, no document. The candidate answers aloud and marks what the answer held; the next question follows from what it lacked.
   bank: {job: [{id, skill}]}; parts of a full answer: place (the situation), task, act (what you did yourself), result, number (a figure in it) */
(function (root) {
  'use strict';
  var PARTS = ['place', 'task', 'act', 'result', 'number'], WORTH = { place: 15, task: 15, act: 30, result: 25, number: 15 };
  /** 0 to 100: what the answer held, less a little when it ran far over or under the time (60 to 120 seconds is right). */
  function score(a) { var s = PARTS.reduce(function (t, p) { return t + (a.has.indexOf(p) >= 0 ? WORTH[p] : 0); }, 0), off = a.secs < 30 ? 15 : a.secs < 60 ? 5 : a.secs > 180 ? 15 : a.secs > 120 ? 5 : 0; return Math.max(0, s - (s ? off : 0)); }
  function missing(a) { return PARTS.filter(function (p) { return a.has.indexOf(p) < 0; }).sort(function (x, y) { return WORTH[y] - WORTH[x]; }); }
  /** What the interviewer asks next about the same answer, or null when it was full. One follow-up a question, as a person would. */
  function follow(a) { return missing(a)[0] || null; }
  /** The report: the score, each part's share over all answers and the part to practise first. */
  function report(answers) {
    if (!answers.length) return null; var all = {}; PARTS.forEach(function (p) { all[p] = answers.filter(function (a) { return a.has.indexOf(p) >= 0 || a.fixed === p; }).length / answers.length; });
    var marks = answers.map(function (a) { return score(a.fixed ? { has: a.has.concat(a.fixed), secs: a.secs } : a); }), worst = PARTS.slice().sort(function (x, y) { return (1 - all[y]) * WORTH[y] - (1 - all[x]) * WORTH[x]; })[0];
    return { score: marks.reduce(function (x, y) { return x + y; }, 0) / marks.length, marks: marks, parts: all, work: all[worst] < 1 ? worst : null, secs: answers.reduce(function (t, a) { return t + a.secs; }, 0) / answers.length };
  }
  function sample() { return { sales: ['s1', 's2', 's3', 's4'], accountant: ['a1', 'a2', 'a3', 'a4'], first: ['f1', 'f2', 'f3', 'f4'] }; }
  var api = { PARTS: PARTS, WORTH: WORTH, score: score, missing: missing, follow: follow, report: report, sample: sample };
  root.InterviewEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
