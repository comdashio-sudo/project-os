/* Booking Agent engine: pure, no document. One set of rules for the ready example and for a buyer's own place (diary.js turns what they typed into w).
   Times are minutes from midnight of the day a place opens, so 25:00 is one in the morning of the next day. A day is a whole number; the day after it is +1.
   w = {step, now?: {day, min}, hours(day) -> [[from, to]], breaks(staffId, day) -> [[from, to]], off(staffId, day) -> bool, services: [{id, min, tidy, price}],
        staff: [{id, does: [service]}], bookings: [{id, day, start, svc, staff, name, min?, tidy?}], waiting: [{id, name, svc, day, until?, from, to, staff?}]}
   svc is one service or a list done one after another by the same person. A booking that carries its own min and tidy keeps the length it was made with. */
(function (root) {
  'use strict';
  var DAY = 1440, by = function (l, id) { return l.filter(function (x) { return x.id === id; })[0]; };
  function many(svc) { return Array.isArray(svc) ? svc : [svc]; }
  /** How long a visit holds its person: every service in it, then the longest tidy-up once. */
  function size(w, svc) { return many(svc).reduce(function (a, id) { var s = by(w.services, id); return s ? { min: a.min + s.min, tidy: Math.max(a.tidy, s.tidy), price: a.price + s.price } : a; }, { min: 0, tidy: 0, price: 0 }); }
  function held(w, b) { return b.min === undefined ? size(w, b.svc) : b; }
  function can(p, svc) { return many(svc).every(function (s) { return p.does.indexOf(s) >= 0; }); }
  /** Bookings by person and day, worked out once for each list of bookings. */
  var seen = typeof WeakMap === 'undefined' ? null : new WeakMap();
  function diary(w) { var m = seen && seen.get(w.bookings); if (m) return m; m = {}; w.bookings.forEach(function (b) { var k = b.staff + '|' + b.day; (m[k] = m[k] || []).push(b); }); if (seen) seen.set(w.bookings, m); return m; }
  /** What already holds this person around that day: their breaks, then their visits with the tidy-up. The nights either side count too, for a place that closes after midnight. */
  function spans(w, staff, day, skip) {
    var out = [], m = diary(w);
    [-1, 0, 1].forEach(function (d) {
      if (w.hours(day + d).length && !w.off(staff, day + d)) w.breaks(staff, day + d).forEach(function (b) { out.push({ from: b[0] + d * DAY, to: b[1] + d * DAY, rest: true }); });
      (m[staff + '|' + (day + d)] || []).forEach(function (b) { if (b.id === skip) return; var s = held(w, b); out.push({ from: b.start + d * DAY, to: b.start + d * DAY + s.min + s.tidy, booking: b.id }); });
    }); return out;
  }
  function over(w, day, start) { return Boolean(w.now) && (day - w.now.day) * DAY + start < w.now.min; }
  /** Why this person cannot take this start, or '' when they can. The visit must end by closing time and before a break; only the tidy-up may run past either. */
  function blocked(w, staff, day, svc, start, skip, own, around) {
    var p = by(w.staff, staff), s = own || size(w, svc), o = w.hours(day);
    if (!p) return 'gone'; if (!o.length) return 'closed'; if (w.off(staff, day)) return 'off'; if (!can(p, svc)) return 'skill';
    if (!o.some(function (h) { return start >= h[0] && start + s.min <= h[1]; })) return 'hours'; if (over(w, day, start)) return 'past';
    var hit = (around || spans(w, staff, day, skip)).filter(function (x) { return start < x.to && start + s.min + (x.rest ? 0 : s.tidy) > x.from; }), rest = hit.filter(function (x) { return x.rest; })[0];
    return hit.length ? (rest ? 'break' : 'busy') : '';
  }
  /** Every start on the grid that breaks nothing. The grid begins at each opening. */
  function slots(w, day, svc, only, skip) {
    var out = [], people = w.staff.filter(function (p) { return (!only || only === p.id) && can(p, svc); }), s = size(w, svc); if (!people.length || !s.min) return out;
    if (!w.hours(day).length) return out; var around = {}; people.forEach(function (p) { around[p.id] = spans(w, p.id, day, skip); });
    w.hours(day).forEach(function (h) { for (var t = h[0]; t + s.min <= h[1]; t += w.step) people.forEach(function (p) { if (!blocked(w, p.id, day, svc, t, skip, s, around[p.id])) out.push({ day: day, start: t, staff: p.id, gap: gap(w, p.id, day, svc, t, skip, around[p.id]) }); }); });
    return out;
  }
  function gap(w, staff, day, svc, start, skip, around) { // idle minutes this start leaves next to it: the agent packs the day so that long services still fit
    var s = size(w, svc), o = w.hours(day).filter(function (h) { return start >= h[0] && start + s.min <= h[1]; })[0], a = o[0], z = o[1];
    (around || spans(w, staff, day, skip)).forEach(function (x) { if (x.to <= start) a = Math.max(a, x.to); if (x.from >= start + s.min) z = Math.min(z, x.from); });
    return Math.min(start - a, Math.max(0, z - (start + s.min + s.tidy)));
  }
  /** Where two people suit equally, the one who does fewer services goes first: whoever alone does a service stays free for it. */
  function ordered(w) { var wide = {}; w.staff.forEach(function (p) { wide[p.id] = p.does.length; }); return function (a, b) { return a.gap - b.gap || a.start - b.start || wide[a.staff] - wide[b.staff] || (a.staff < b.staff ? -1 : a.staff > b.staff ? 1 : 0); }; }
  /** A customer's ask {svc, day, from, to, staff?}: the best start inside it and others inside it an hour or more apart, or the nearest ones outside it. ahead: how many days to look. */
  function ask(w, q, skip, ahead) {
    var order = ordered(w), free = slots(w, q.day, q.svc, q.staff, skip);
    // one exact time is tried as it is, also when it falls between two starts of the grid
    if (q.from === q.to && !free.some(function (s) { return s.start === q.from; })) w.staff.forEach(function (p) { if ((!q.staff || q.staff === p.id) && size(w, q.svc).min && !blocked(w, p.id, q.day, q.svc, q.from, skip)) free.push({ day: q.day, start: q.from, staff: p.id, gap: gap(w, p.id, q.day, q.svc, q.from, skip) }); });
    var inside = free.filter(function (s) { return s.start >= q.from && s.start <= q.to; }).sort(order);
    if (inside.length) { var more = []; inside.slice(1).forEach(function (s) { if (more.length < 3 && [inside[0]].concat(more).every(function (o) { return Math.abs(o.start - s.start) >= 60; })) more.push(s); }); return { offer: inside[0], more: more.sort(function (a, b) { return a.start - b.start; }), near: [] }; }
    var mid = (q.from + q.to) / 2, near = [], n = ahead === undefined ? 7 : ahead;
    var far = function (s) { return Math.abs(s.start - mid) + Math.abs(s.day - q.day) * 600 + (q.staff && s.staff !== q.staff ? 90 : 0); };
    for (var d = q.day; d < q.day + n; d++) near = near.concat(slots(w, d, q.svc, null, skip));
    near.sort(function (a, b) { return far(a) - far(b) || a.day - b.day || order(a, b); });
    var kept = []; near.forEach(function (s) { if (kept.length < 3 && !kept.some(function (o) { return o.day === s.day && Math.abs(o.start - s.start) < 45; })) kept.push(s); }); near = kept;
    return { offer: null, more: [], near: near.slice(0, 3) };
  }
  function book(w, s, svc, name) { var id = 'n' + (w.bookings.length + 1) + '-' + s.day + '-' + s.start; if (blocked(w, s.staff, s.day, svc, s.start)) return null; return Object.assign({}, w, { bookings: w.bookings.concat({ id: id, day: s.day, start: s.start, svc: svc, staff: s.staff, name: name, fresh: true }) }); }
  /** One cancellation: the first person waiting who fits the freed place gets the offer. */
  function cancel(w, id) {
    var b = by(w.bookings, id), v = Object.assign({}, w, { bookings: w.bookings.filter(function (x) { return x.id !== id; }) }), taken = null;
    v.waiting.some(function (q) { if (q.day !== b.day) return false; var a = ask(v, q); if (!a.offer) return false; taken = { who: q, slot: a.offer }; return true; });
    if (taken) { v = book(v, taken.slot, taken.who.svc, taken.who.name); v.waiting = w.waiting.filter(function (q) { return q.id !== taken.who.id; }); }
    return { week: v, freed: b, taken: taken };
  }
  /** One person away for a day: each of their visits moves to someone else at the same time, or to the nearest time; what cannot move is said. The longest are placed first. */
  function away(w, staff, day) {
    var off = w.off, v = Object.assign({}, w, { off: function (p, d) { return (p === staff && d === day) || off(p, d); }, staff: w.staff.map(function (p) { return p.id === staff && p.off ? Object.assign({}, p, { off: p.off.concat(day) }) : p; }) });
    var list = w.bookings.filter(function (b) { return b.staff === staff && b.day === day; }).sort(function (a, b) { return held(w, b).min - held(w, a).min || a.start - b.start; }), moves = [];
    v.bookings = w.bookings.filter(function (b) { return list.indexOf(b) < 0; });
    list.forEach(function (b) { var a = ask(v, { svc: b.svc, day: day, from: b.start, to: b.start }), s = a.offer || a.near[0] || null; moves.push({ booking: b, to: s, same: !!a.offer }); if (s) v = Object.assign({}, v, { bookings: v.bookings.concat(Object.assign({}, b, { day: s.day, start: s.start, staff: s.staff, fresh: true })) }); });
    moves.sort(function (a, b) { return a.booking.start - b.booking.start; });
    return { week: v, moves: moves };
  }
  function load(w, day) { // share of the working minutes that are booked
    var o = w.hours(day), can = 0, used = 0; if (!o.length) return null;
    w.staff.forEach(function (p) { if (w.off(p.id, day)) return; o.forEach(function (h) { can += h[1] - h[0]; w.breaks(p.id, day).forEach(function (b) { can -= Math.max(0, Math.min(b[1], h[1]) - Math.max(b[0], h[0])); }); }); });
    w.bookings.forEach(function (b) { if (b.day === day) { var s = held(w, b); used += s.min + s.tidy; } });
    return can ? used / can : null;
  }
  function income(w, day) { return w.bookings.filter(function (b) { return b.day === day; }).reduce(function (a, b) { return a + held(w, b).price; }, 0); }
  /** Bookings that break a rule as things stand now, each with its reason. */
  function clashes(w) { var free = Object.assign({}, w, { now: null }); return w.bookings.map(function (b) { return { booking: b, why: blocked(free, b.staff, b.day, b.svc, b.start, b.id, held(w, b)) }; }).filter(function (c) { return c.why; }); }
  function sample() {
    var H = function (h, m) { return h * 60 + (m || 0); }, n = 0, B = function (day, h, m, svc, staff, name) { return { id: 'b' + (++n), day: day, start: H(h, m), svc: svc, staff: staff, name: name }; };
    var staff = [{ id: 'layan', does: ['cut', 'color'], off: [2], breaks: [[H(18), H(18, 30)]] }, { id: 'maha', does: ['cut', 'color', 'facial'], off: [0], breaks: [[H(17, 30), H(18)]] }, { id: 'rana', does: ['nails', 'facial', 'cut'], off: [6], breaks: [[H(18), H(18, 30)]] }];
    var o = { from: H(13), to: H(22) }, open = [o, o, o, o, o, null, o];
    return { step: 15, open: open, days: [0, 1, 2, 3, 4, 6], hours: function (d) { return open[d] ? [[open[d].from, open[d].to]] : []; }, off: function (p, d) { return by(staff, p).off.indexOf(d) >= 0; }, breaks: function (p) { return by(staff, p).breaks; },
      services: [{ id: 'cut', min: 45, tidy: 15, price: 90 }, { id: 'color', min: 120, tidy: 15, price: 380 }, { id: 'nails', min: 60, tidy: 0, price: 120 }, { id: 'facial', min: 75, tidy: 15, price: 210 }],
      staff: staff,
      bookings: [
        B(0, 14, 0, 'cut', 'layan', 0), B(0, 16, 0, 'nails', 'rana', 1), B(0, 19, 0, 'color', 'layan', 2),
        B(1, 13, 0, 'color', 'layan', 3), B(1, 16, 0, 'cut', 'maha', 4), B(1, 19, 0, 'nails', 'rana', 5),
        B(2, 15, 0, 'facial', 'maha', 6), B(2, 17, 0, 'nails', 'rana', 7), B(2, 20, 0, 'color', 'maha', 8),
        B(3, 14, 0, 'nails', 'rana', 9), B(3, 16, 0, 'color', 'layan', 0), B(3, 19, 0, 'facial', 'maha', 1), B(3, 20, 0, 'cut', 'layan', 2),
        B(4, 13, 0, 'cut', 'layan', 3), B(4, 14, 0, 'color', 'layan', 4), B(4, 18, 30, 'cut', 'layan', 5), B(4, 19, 45, 'color', 'layan', 6), B(4, 13, 30, 'facial', 'maha', 7), B(4, 15, 0, 'cut', 'maha', 8), B(4, 18, 0, 'color', 'maha', 9), B(4, 20, 30, 'facial', 'maha', 0), B(4, 13, 0, 'nails', 'rana', 1), B(4, 16, 0, 'nails', 'rana', 2), B(4, 18, 30, 'nails', 'rana', 3), B(4, 19, 30, 'nails', 'rana', 5),
        B(6, 15, 0, 'cut', 'maha', 6), B(6, 17, 0, 'nails', 'rana', 7)
      ].filter(function (b) { return !(b.day === 6 && b.staff === 'rana'); }),
      waiting: [{ id: 'w1', name: 10, svc: 'cut', staff: 'layan', day: 4, from: H(18), to: H(21) }, { id: 'w2', name: 11, svc: 'nails', day: 4, from: H(18), to: H(20) }] };
  }
  var api = { size: size, can: can, held: held, spans: spans, slots: slots, blocked: blocked, ask: ask, book: book, cancel: cancel, away: away, load: load, income: income, clashes: clashes, sample: sample, find: by };
  root.BookingEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
