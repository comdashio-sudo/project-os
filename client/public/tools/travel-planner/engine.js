/* Travel Planner engine: pure, no document. Distances in km on a flat map, times in minutes from midnight.
   t = {hotel: {x, y}, days, start, end, most (places a day), lunch: {from, to, min}, places: [{id, x, y, open, close, min, cost, closed: [day]}]} */
(function (root) {
  'use strict';
  var WALK = 4.5, RIDE = 24, WAIT = 6, FAR = 1.3, FARE = 9, KM = 2.2, WIND = 1.25; // km/h, km/h, minutes to get a ride, walk up to this many km, a ride's start and per km, streets against a straight line
  function leg(a, b) { var d = Math.hypot(a.x - b.x, a.y - b.y) * WIND, walk = d <= FAR; return { km: d, walk: walk, min: walk ? d / WALK * 60 : WAIT + d / RIDE * 60, cost: walk ? 0 : FARE + KM * d }; }
  /** One day's visits in this order with their hours, or null when one of them does not fit. */
  function walkDay(t, day, list) {
    var at = t.start, here = t.hotel, stops = [], move = 0, cost = 0, km = 0, wait = 0, ate = false;
    for (var i = 0; i < list.length; i++) {
      var p = list[i], l = leg(here, p); if ((p.closed || []).indexOf(day) >= 0) return null;
      if (!ate && at >= t.lunch.from) { stops.push({ lunch: true, from: at, to: at + t.lunch.min }); at += t.lunch.min; ate = true; }
      var come = at + l.min; at = Math.max(come, p.open); wait += at - come; if (at + p.min > p.close) return null;
      stops.push({ id: p.id, leg: l, from: at, to: at + p.min }); at += p.min; move += l.min; cost += l.cost + p.cost; km += l.km; here = p;
    }
    if (!ate && at >= t.lunch.from) { stops.push({ lunch: true, from: at, to: at + t.lunch.min }); at += t.lunch.min; ate = true; }
    var home = leg(here, t.hotel); if (list.length) { move += home.min; cost += home.cost; km += home.km; }
    if (at + home.min > t.end) return null;
    return { stops: stops, home: home, back: at + (list.length ? home.min : 0), move: move, cost: cost, km: km, wait: wait };
  }
  function bestOrder(t, day, list) { // every order for up to seven places, cut as soon as it is worse
    var best = null; if (!list.length) return { list: [], run: walkDay(t, day, []) };
    (function go(done, left) {
      if (!left.length) { var r = walkDay(t, day, done); if (r && (!best || r.move + r.wait * 0.5 < best.run.move + best.run.wait * 0.5 - 1e-9)) best = { list: done, run: r }; return; }
      for (var i = 0; i < left.length; i++) { var d = done.concat(left[i]), r = walkDay(t, day, d); if (!r) continue; if (best && r.move - r.home.min > best.run.move + best.run.wait * 0.5) continue; go(d, left.slice(0, i).concat(left.slice(i + 1))); }
    })([], list); return best;
  }
  var worth = function (d) { return d.run.move + d.run.wait * 0.5; };
  /** The trip: which place on which day and in what order, for the least time on the road. What does not fit is said. */
  function plan(t, picked) {
    var list = t.places.filter(function (p) { return picked.indexOf(p.id) >= 0; }), days = [], out = [], most = Math.min(6, t.most || 6);
    for (var d = 0; d < t.days; d++) days.push(bestOrder(t, d, []));
    list.slice().sort(function (a, b) { return (a.close - a.open - a.min) - (b.close - b.open - b.min); }).forEach(function (p) { var pick = null; days.forEach(function (x, i) { if (x.list.length >= most) return; var o = bestOrder(t, i, x.list.concat(p)); if (!o) return; var add = worth(o) - worth(x); if (!pick || add < pick.add) pick = { i: i, o: o, add: add }; }); if (pick) days[pick.i] = pick.o; else out.push(p); });
    for (var turn = 0, moved = true; moved && turn < 12; turn++) {
      moved = false;
      for (var a = 0; a < days.length; a++) for (var b = 0; b < days.length; b++) if (a !== b) {
        var A = days[a].list; for (var i = 0; i < A.length; i++) {
          var p = A[i], rest = A.filter(function (x) { return x !== p; }), now = worth(days[a]) + worth(days[b]), oa = bestOrder(t, a, rest), ob = days[b].list.length < most ? bestOrder(t, b, days[b].list.concat(p)) : null;
          if (oa && ob && worth(oa) + worth(ob) < now - 0.01) { days[a] = oa; days[b] = ob; moved = true; break; }
          var swapped = false; for (var j = 0; j < days[b].list.length && b > a; j++) { var q = days[b].list[j], sa = bestOrder(t, a, rest.concat(q)), sb = bestOrder(t, b, days[b].list.filter(function (x) { return x !== q; }).concat(p)); if (sa && sb && worth(sa) + worth(sb) < now - 0.01) { days[a] = sa; days[b] = sb; moved = swapped = true; break; } }
          if (swapped) break;
        }
      }
      out = out.filter(function (p) { for (var i = 0; i < days.length; i++) { if (days[i].list.length >= most) continue; var o = bestOrder(t, i, days[i].list.concat(p)); if (o) { days[i] = o; moved = true; return false; } } return true; });
    }
    return total(days, out);
  }
  /** The same places the way people list them: down the list, on to the next day when one does not fit. */
  function asListed(t, picked) {
    var days = [], out = []; for (var d = 0; d < t.days; d++) days.push({ list: [], run: walkDay(t, d, []) });
    var at = 0; t.places.filter(function (p) { return picked.indexOf(p.id) >= 0; }).forEach(function (p) { for (var i = at; i < t.days; i++) { var r = walkDay(t, i, days[i].list.concat(p)); if (r) { days[i] = { list: days[i].list.concat(p), run: r }; at = i; return; } } out.push(p); });
    return total(days, out);
  }
  function total(days, out) { var s = { days: days, out: out, move: 0, cost: 0, km: 0, seen: 0 }; days.forEach(function (d) { s.move += d.run.move; s.cost += d.run.cost; s.km += d.run.km; s.seen += d.list.length; }); return s; }
  function sample() {
    var H = 60, P = function (id, x, y, open, close, min, cost, closed) { return { id: id, x: x, y: y, open: open * H, close: close * H, min: min, cost: cost, closed: closed || [] }; };
    return { hotel: { x: 5, y: 4 }, days: 3, most: 4, start: 9 * H, end: 21.5 * H, lunch: { from: 12.5 * H, to: 15 * H, min: 60 },
      places: [P('castle', 1.2, 6.6, 9, 17, 120, 45), P('market', 6.1, 3.2, 16, 23, 90, 0), P('museum', 8.6, 6.4, 10, 18, 120, 35, [0]), P('beach', 9.2, 0.9, 8, 20, 120, 0), P('tower', 5.6, 4.9, 10, 22, 60, 60), P('garden', 1.9, 5.7, 8, 18, 75, 10), P('port', 8.5, 1.4, 9, 22, 75, 0), P('gallery', 8.1, 5.8, 11, 19, 60, 20), P('hill', 1.0, 7.4, 8, 20, 60, 0), P('oldtown', 5.9, 3.7, 9, 22, 90, 0), P('aquarium', 8.9, 2.0, 10, 19, 90, 70), P('lake', 2.6, 1.3, 9, 19, 90, 25)] };
  }
  var api = { leg: leg, walkDay: walkDay, bestOrder: bestOrder, plan: plan, asListed: asListed, sample: sample };
  root.TravelEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
