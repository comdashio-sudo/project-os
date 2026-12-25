/* Booking Agent engine: pure, no document. Times are minutes from midnight.
   w = {step, open: [{from, to} or null per day], services: [{id, min, tidy, price}], staff: [{id, does: [service], off: [day], breaks: [[from, to]]}], bookings: [{id, day, start, svc, staff, name}], waiting: [{id, name, svc, day, from, to, staff?}]} */
(function (root) {
  'use strict';
  var by = function (l, id) { return l.filter(function (x) { return x.id === id; })[0]; };
  function spans(w, staff, day, skip) { // what already holds this person that day: breaks, then bookings with their tidy-up
    var p = by(w.staff, staff);
    return p.breaks.map(function (b) { return { from: b[0], to: b[1], rest: true }; }).concat(w.bookings.filter(function (b) { return b.staff === staff && b.day === day && b.id !== skip; }).map(function (b) { var s = by(w.services, b.svc); return { from: b.start, to: b.start + s.min + s.tidy, booking: b.id }; }));
  }
  /** Why this person cannot take this start, or '' when they can. */
  function blocked(w, staff, day, svc, start, skip) {
    var p = by(w.staff, staff), s = by(w.services, svc), o = w.open[day];
    if (!o) return 'closed'; if (p.off.indexOf(day) >= 0) return 'off'; if (p.does.indexOf(svc) < 0) return 'skill';
    if (start < o.from || start + s.min > o.to) return 'hours';
    var hit = spans(w, staff, day, skip).filter(function (x) { return start < x.to && start + s.min + (x.rest ? 0 : s.tidy) > x.from; })[0];
    return hit ? (hit.rest ? 'break' : 'busy') : '';
  }
  function slots(w, day, svc, only, skip) {
    var o = w.open[day], out = []; if (!o) return out;
    for (var t = o.from; t < o.to; t += w.step) w.staff.forEach(function (p) { if ((!only || only === p.id) && !blocked(w, p.id, day, svc, t, skip)) out.push({ day: day, start: t, staff: p.id, gap: gap(w, p.id, day, svc, t, skip) }); });
    return out;
  }
  function gap(w, staff, day, svc, start, skip) { // idle minutes this start leaves next to it: the agent packs the day so that long services still fit
    var s = by(w.services, svc), o = w.open[day], l = spans(w, staff, day, skip), a = o.from, z = o.to;
    l.forEach(function (x) { if (x.to <= start) a = Math.max(a, x.to); if (x.from >= start + s.min) z = Math.min(z, x.from); });
    return Math.min(start - a, Math.max(0, z - (start + s.min + s.tidy)));
  }
  /** A customer's ask {svc, day, from, to, staff?}: the best start inside it, or the nearest ones outside it. */
  function ask(w, q, skip) {
    var free = slots(w, q.day, q.svc, q.staff, skip), inside = free.filter(function (s) { return s.start >= q.from && s.start <= q.to; });
    var order = function (l) { return l.sort(function (a, b) { return a.gap - b.gap || a.start - b.start || (a.staff < b.staff ? -1 : 1); }); };
    if (inside.length) return { offer: order(inside)[0], near: [] };
    var mid = (q.from + q.to) / 2, near = [];
    var far = function (s) { return Math.abs(s.start - mid) + Math.abs(s.day - q.day) * 600 + (q.staff && s.staff !== q.staff ? 90 : 0); };
    w.open.forEach(function (o, d) { if (o && d >= q.day) near = near.concat(slots(w, d, q.svc, null, skip)); });
    near.sort(function (a, b) { return far(a) - far(b) || a.gap - b.gap; });
    var seen = {}; near = near.filter(function (s) { var k = s.day + ':' + Math.floor(s.start / 60); if (seen[k]) return false; seen[k] = 1; return true; });
    return { offer: null, near: near.slice(0, 3) };
  }
  function book(w, s, svc, name) { var id = 'n' + (w.bookings.length + 1) + '-' + s.day + '-' + s.start; if (blocked(w, s.staff, s.day, svc, s.start)) return null; return Object.assign({}, w, { bookings: w.bookings.concat({ id: id, day: s.day, start: s.start, svc: svc, staff: s.staff, name: name, fresh: true }) }); }
  /** One cancellation: the first person waiting who fits the freed place gets the offer. */
  function cancel(w, id) {
    var b = by(w.bookings, id), v = Object.assign({}, w, { bookings: w.bookings.filter(function (x) { return x.id !== id; }) }), taken = null;
    v.waiting.some(function (q) { if (q.day !== b.day) return false; var a = ask(v, q); if (!a.offer) return false; taken = { who: q, slot: a.offer }; return true; });
    if (taken) { v = book(v, taken.slot, taken.who.svc, taken.who.name); v.waiting = w.waiting.filter(function (q) { return q.id !== taken.who.id; }); }
    return { week: v, freed: b, taken: taken };
  }
  /** One person away for a day: each of their bookings moves to someone else at the same time, or to the nearest time; what cannot move is said. */
  function away(w, staff, day) {
    var v = Object.assign({}, w, { staff: w.staff.map(function (p) { return p.id === staff ? Object.assign({}, p, { off: p.off.concat(day) }) : p; }) });
    var held = w.bookings.filter(function (b) { return b.staff === staff && b.day === day; }).sort(function (a, b) { return by(w.services, b.svc).min - by(w.services, a.svc).min || a.start - b.start; }), moves = [];
    v.bookings = w.bookings.filter(function (b) { return held.indexOf(b) < 0; });
    held.forEach(function (b) { var a = ask(v, { svc: b.svc, day: day, from: b.start, to: b.start }), s = a.offer || a.near[0] || null; moves.push({ booking: b, to: s, same: !!a.offer }); if (s) v = Object.assign({}, v, { bookings: v.bookings.concat(Object.assign({}, b, { day: s.day, start: s.start, staff: s.staff, fresh: true })) }); });
    moves.sort(function (a, b) { return a.booking.start - b.booking.start; });
    return { week: v, moves: moves };
  }
  function load(w, day) { // share of the working minutes that are booked
    var o = w.open[day], can = 0, used = 0; if (!o) return null;
    w.staff.forEach(function (p) { if (p.off.indexOf(day) >= 0) return; can += o.to - o.from - p.breaks.reduce(function (a, b) { return a + b[1] - b[0]; }, 0); });
    w.bookings.forEach(function (b) { if (b.day === day) used += by(w.services, b.svc).min + by(w.services, b.svc).tidy; });
    return can ? used / can : null;
  }
  function income(w, day) { return w.bookings.filter(function (b) { return b.day === day; }).reduce(function (a, b) { return a + by(w.services, b.svc).price; }, 0); }
  function clashes(w) { return w.bookings.filter(function (b) { return blocked(w, b.staff, b.day, b.svc, b.start, b.id); }); }
  function sample() {
    var H = function (h, m) { return h * 60 + (m || 0); }, n = 0, B = function (day, h, m, svc, staff, name) { return { id: 'b' + (++n), day: day, start: H(h, m), svc: svc, staff: staff, name: name }; };
    var o = { from: H(13), to: H(22) };
    return { step: 15, open: [o, o, o, o, o, null, o],
      services: [{ id: 'cut', min: 45, tidy: 15, price: 90 }, { id: 'color', min: 120, tidy: 15, price: 380 }, { id: 'nails', min: 60, tidy: 0, price: 120 }, { id: 'facial', min: 75, tidy: 15, price: 210 }],
      staff: [{ id: 'layan', does: ['cut', 'color'], off: [2], breaks: [[H(18), H(18, 30)]] }, { id: 'maha', does: ['cut', 'color', 'facial'], off: [0], breaks: [[H(17, 30), H(18)]] }, { id: 'rana', does: ['nails', 'facial', 'cut'], off: [6], breaks: [[H(18), H(18, 30)]] }],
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
  var api = { slots: slots, blocked: blocked, ask: ask, book: book, cancel: cancel, away: away, load: load, income: income, clashes: clashes, sample: sample, find: by };
  root.BookingEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
