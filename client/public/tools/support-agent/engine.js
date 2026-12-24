/* Customer Support Agent engine: pure, no document. It answers only from the shop's own orders and rules; anything else goes to a person.
   s = {today (day number), rules: {back (days to return), change (days to exchange), free (order value with free delivery), fee, late (days over the promise that earn a call), most (largest refund it may start)}, orders: [{id, item, value, sent (day) or null, came (day) or null, promise (day), opened, sale, kind}]} */
(function (root) {
  'use strict';
  function reply(does, why, more) { return Object.assign({ does: does, why: why }, more || {}); }
  /** ask: where | back | swap | broken | cancel | fee | other. does: answer | start | refuse | person; why names the rule it used. */
  function answer(s, o, ask) {
    var r = s.rules, since = o.came === null ? null : s.today - o.came;
    if (ask === 'where') {
      if (o.came !== null) return reply('answer', 'came', { day: o.came }); if (o.sent === null) return reply(s.today > o.promise ? 'person' : 'answer', s.today > o.promise ? 'notsentlate' : 'notsent', { day: o.promise });
      var over = s.today - o.promise; return over >= r.late ? reply('person', 'late', { days: over }) : over > 0 ? reply('answer', 'slow', { days: over }) : reply('answer', 'onway', { day: o.promise });
    }
    if (ask === 'back' || ask === 'swap') {
      if (since === null) return reply('answer', 'notyet'); var limit = ask === 'back' ? r.back : r.change;
      if (ask === 'back' && o.sale) return reply('refuse', 'sale'); if (since > limit) return reply('refuse', 'over', { days: since, limit: limit });
      if (o.opened && o.kind === 'care') return reply('refuse', 'opened'); if (ask === 'back' && o.value > r.most) return reply('person', 'large', { amount: o.value });
      return reply('start', ask === 'back' ? 'canback' : 'canswap', { left: limit - since, amount: o.value });
    }
    if (ask === 'broken') return since === null ? reply('answer', 'notyet') : reply('person', 'broken');
    if (ask === 'cancel') return o.came !== null ? reply('refuse', 'arrived') : o.sent !== null ? reply('refuse', 'gone') : o.value > r.most ? reply('person', 'large', { amount: o.value }) : reply('start', 'cancel', { amount: o.value });
    if (ask === 'fee') return reply('answer', o.value >= r.free ? 'free' : 'fee', { fee: o.value >= r.free ? 0 : r.fee, free: r.free, need: Math.max(0, r.free - o.value) });
    return reply('person', 'unknown');
  }
  var ASKS = ['where', 'back', 'swap', 'broken', 'cancel', 'fee', 'other'];
  /** Every question on every order: what the shop would spend its own time on. */
  function load(s) { var t = { answer: 0, start: 0, refuse: 0, person: 0, all: 0 }; s.orders.forEach(function (o) { ASKS.forEach(function (a) { t[answer(s, o, a).does]++; t.all++; }); }); return t; }
  function sample() {
    var O = function (id, item, value, sent, came, promise, kind, opened, sale) { return { id: id, item: item, value: value, sent: sent, came: came, promise: promise, kind: kind, opened: !!opened, sale: !!sale }; };
    return { today: 30, rules: { back: 7, change: 14, free: 200, fee: 25, late: 3, most: 500 }, orders: [O(1041, 'dress', 240, 22, 25, 26, 'wear'), O(1038, 'perfume', 180, 20, 24, 25, 'care', true), O(1052, 'shoes', 310, 27, null, 31, 'wear'), O(1029, 'coat', 690, 23, 26, 27, 'wear'), O(1055, 'scarf', 90, null, null, 32, 'wear', false, true), O(1033, 'bag', 420, 21, null, 25, 'wear'), O(1021, 'watch', 380, 12, 15, 16, 'wear')] };
  }
  var api = { answer: answer, load: load, ASKS: ASKS, sample: sample };
  root.SupportEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
