/* The buyer's own place as they typed it, and everything that follows from it: pure, no document. The page keeps it in this browser and nowhere else.
   place = {v: 1, n: next id, name, step, hours: {weekday: [[from, to]]} (minutes; an end at or before its start is the next day's), closed: ['2027-01-01'],
            services: [{id, name, min, tidy, price}], staff: [{id, name, does, off: [weekday], breaks: [[from, to]], away: ['2026-12-27']}], gone: {id: name},
            bookings: [{id, date, start, svc: [service], staff, name, phone, state: 'ok'|'ask'|'came'|'missed'|'off', min, tidy, price, made, only?, was?, wait?, told?, early?: booking, nope?: [place]}],
            waiting: [{id, name, phone, svc, staff?, date, until, from?, to?, no?: [date]}],
            freed?: [{date, start, staff, min, tidy}]}  (early: a place held while a customer who has a later visit is asked; the later visit stays until they say yes)
   start is minutes from midnight of the date the place opened, so 1500 is one in the morning after it. 'ask' holds a place while the customer is asked. */
(function (root) {
  'use strict';
  var E = root.BookingEngine, DAY = 1440, MS = 864e5, MAX = { staff: 15, services: 60, ahead: 21 };
  function num(iso) { return Math.round(Date.parse(iso + 'T00:00:00Z') / MS); }
  function iso(n) { return new Date(n * MS).toISOString().slice(0, 10); }
  function add(date, n) { return iso(num(date) + n); }
  function weekday(date) { return new Date(num(date) * MS).getUTCDay(); }
  function clean(s) { return String(s === null || s === undefined ? '' : s).replace(/\s+/g, ' ').trim(); }
  function key(s) { return clean(s).toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[\u064B-\u0652\u0640]/g, ''); }
  /** A number kept as it was typed, in Latin digits, so it reads the same in both languages. */
  function digits(s) { return clean(s).replace(/[٠-٩]/g, function (c) { return c.charCodeAt(0) - 1632; }).replace(/[۰-۹]/g, function (c) { return c.charCodeAt(0) - 1776; }); }
  function id(T, kind) { return kind + T.n++; }
  function find(l, i) { return l.filter(function (x) { return x.id === i; })[0]; }
  function blank(name) { var h = {}; for (var d = 0; d < 7; d++) h[d] = [[600, 1320]]; h[5] = [[960, 1320]]; return { v: 1, n: 1, name: name || '', step: 15, hours: h, closed: [], services: [], staff: [], gone: {}, bookings: [], waiting: [] }; }
  function addService(T, name, min, tidy, price) { var s = { id: id(T, 's'), name: name || '', min: min === undefined ? 30 : min, tidy: tidy || 0, price: price === undefined ? null : price }; T.services.push(s); T.staff.forEach(function (x) { if (x.does.length === T.services.length - 1) x.does.push(s.id); }); return s; }
  /** Adds people from a pasted list, one name to a line. A name already there is given back, not added. Each starts with every service. */
  function addStaff(T, text) {
    var added = [], twice = [], over = 0, seen = {}; T.staff.forEach(function (x) { seen[key(x.name)] = 1; });
    String(text).split(/[\n\r،,;؛\t]+/).map(clean).filter(Boolean).forEach(function (name) {
      if (seen[key(name)]) { twice.push(name); return; } if (T.staff.length >= MAX.staff) { over++; return; }
      seen[key(name)] = 1; var x = { id: id(T, 'p'), name: name, does: T.services.map(function (s) { return s.id; }), off: [], breaks: [], away: [] }; T.staff.push(x); added.push(x);
    }); return { added: added, twice: twice, over: over };
  }
  /** Takes a person or a service away. Their name stays with the visits they had; a coming visit of a person who left is listed to be moved. */
  function drop(T, kind, what) { var x = find(T[kind], what); if (!x) return; T.gone[what] = clean(x.name); T[kind] = T[kind].filter(function (y) { return y.id !== what; }); if (kind === 'services') { T.staff.forEach(function (p) { p.does = p.does.filter(function (s) { return s !== what; }); }); T.waiting = T.waiting.filter(function (q) { return q.svc.indexOf(what) < 0; }); } else T.waiting.forEach(function (q) { if (q.staff === what) q.staff = null; }); }
  function call(T, i) { var x = find(T.staff, i) || find(T.services, i); return x ? clean(x.name) : T.gone[i] || '؟'; }
  function good(p) { return p && isFinite(p[0]) && isFinite(p[1]) && p[0] !== null && p[1] !== null; }
  function open(T, date) { return T.closed.indexOf(date) >= 0 ? [] : span(T.hours[weekday(date)]); }
  function span(list) { return (list || []).filter(good).map(function (p) { return [p[0], p[1] <= p[0] ? p[1] + DAY : p[1]]; }).sort(function (a, b) { return a[0] - b[0]; }); }
  /** A break is written as a clock time; in a place open past midnight, one o'clock belongs to the night that began the day before. */
  function rests(T, x, hours) { return x.breaks.filter(good).map(function (b) { var f = b[0], t = b[1] <= b[0] ? b[1] + DAY : b[1], hit = function (n) { return hours.some(function (h) { return f + n < h[1] && t + n > h[0]; }); }; return hit(0) ? [f, t] : hit(DAY) ? [f + DAY, t + DAY] : null; }).filter(Boolean); }
  function twice(list) { var seen = {}, out = []; list.forEach(function (x) { var k = key(x.name); if (!k) return; if (seen[k] === 1) out.push(clean(x.name)); seen[k] = (seen[k] || 0) + 1; }); return out; }
  /** What has to be put right before a visit can be booked. soft: worth saying, and nothing is held up by it. */
  function problems(T) {
    var out = [], days = [0, 1, 2, 3, 4, 5, 6], longest = 0;
    days.forEach(function (d) {
      (T.hours[d] || []).forEach(function (p) { if (!good(p)) out.push({ code: 'hoursTime', at: 'hours', day: d }); });
      var h = span(T.hours[d]), next = span(T.hours[(d + 1) % 7]); h.forEach(function (p, i) { longest = Math.max(longest, p[1] - p[0]); if (i && p[0] < h[i - 1][1]) out.push({ code: 'hoursOver', at: 'hours', day: d }); });
      if (h.length && next.length && h[h.length - 1][1] > next[0][0] + DAY) out.push({ code: 'hoursNext', at: 'hours', day: d });
    });
    if (!days.some(function (d) { return span(T.hours[d]).length; })) out.push({ code: 'noHours', at: 'hours' });
    if (!T.services.length) out.push({ code: 'noService', at: 'services' });
    T.services.forEach(function (s, i) {
      if (!clean(s.name)) out.push({ code: 'serviceName', at: 'services', n: i + 1 });
      if (!(s.min > 0) || s.min > 720) out.push({ code: 'serviceMin', at: 'services', n: i + 1, name: s.name }); else if (longest && s.min > longest) out.push({ code: 'serviceLong', at: 'services', name: s.name, soft: true });
      if (!(s.tidy >= 0)) out.push({ code: 'serviceTidy', at: 'services', n: i + 1, name: s.name }); if (s.price !== null && !(s.price >= 0)) out.push({ code: 'servicePrice', at: 'services', n: i + 1, name: s.name });
      if (T.staff.length && !T.staff.some(function (x) { return x.does.indexOf(s.id) >= 0; })) out.push({ code: 'serviceNobody', at: 'staff', name: s.name, soft: true });
    });
    twice(T.services).forEach(function (n) { out.push({ code: 'serviceTwice', at: 'services', name: n }); });
    if (!T.staff.length) out.push({ code: 'noStaff', at: 'staff' });
    T.staff.forEach(function (x, i) { if (!clean(x.name)) out.push({ code: 'staffName', at: 'staff', n: i + 1 }); if (T.services.length && !x.does.length) out.push({ code: 'staffDoes', at: 'staff', name: x.name, soft: true }); if (x.breaks.some(function (b) { return !good(b) || b[0] === b[1]; })) out.push({ code: 'staffBreak', at: 'staff', name: x.name }); });
    twice(T.staff).forEach(function (n) { out.push({ code: 'staffTwice', at: 'staff', name: n }); });
    return out;
  }
  function ready(T) { return !problems(T).some(function (p) { return !p.soft; }); }

  /** What a person does: what is ticked for them, less what the owner's conditions keep for others. */
  function does(T, x) { return x.does.filter(function (i) { var s = find(T.services, i); return !s || !s.only || s.only.indexOf(x.id) >= 0; }); }
  function rules(T) { return T.rules || {}; }
  /** What still has to be asked of the customer before any place is offered, by the owner's own conditions. q = {svc, who?, first?, area?}: 'who' (man, woman or child), 'first' (have they been before),
      'area' (where the visit is); and what the answers rule out: 'must' (a new customer starts with another service), 'far' (outside the districts), 'nobody' (nobody serves them). */
  function needs(T, q) {
    var R = rules(T), svc = (q.svc || []).map(function (i) { return find(T.services, i); }).filter(Boolean), out = []; if (!svc.length) return out; var who = function (x) { return x.whom && x.whom.length && x.whom.length < 3; }, able = T.staff.filter(function (x) { return svc.every(function (s) { return does(T, x).indexOf(s.id) >= 0; }); });
    if (R.dayWhom && !svc.some(who) && !able.some(who)) { if (!q.who) out.push('who'); } else if (svc.some(who) || able.some(who)) { if (!q.who) out.push('who'); else if (svc.some(function (s) { return who(s) && s.whom.indexOf(q.who) < 0; }) || able.length && !able.some(function (x) { return !who(x) || x.whom.indexOf(q.who) >= 0; })) out.push('nobody'); }
    if (R.first && find(T.services, R.first.svc) && !svc.some(function (s) { return s.id === R.first.svc; })) { if (q.first === undefined || q.first === null) out.push('first'); else if (q.first) out.push('must'); }
    if (svc.some(function (s) { return s.home; }) && (R.areas || []).length) { if (!clean(q.area)) out.push('area'); else if (!area(T, q.area)) out.push('far'); }
    return out;
  }
  function flat(s) { return key(s).replace(/(^| )(?:حي|district) /g, ' ').trim().replace(/^(?:ال|al[ -])/, ''); }
  /** The owner's district a customer's words mean, or ''. */
  function area(T, text) { var k = flat(text); return (rules(T).areas || []).filter(function (a) { return flat(a) === k; })[0] || ''; }

  /** The place as the engine reads it. now = {date, min}: nothing is offered before it. who: whom the visit is for, where the owner's conditions make a difference. */
  function world(T, now, bookings, who) {
    var since = now ? add(now.date, -2) : ''; // with a now, only what can still touch a coming visit is read: a year of past ones changes nothing
    var hours = {}, H = function (d) { return hours[d] || (hours[d] = open(T, iso(d))); }, has = {}, P = {}; T.services.forEach(function (s) { has[s.id] = 1; }); T.staff.forEach(function (x) { P[x.id] = x; });
    return {
      step: T.step, now: now ? { day: num(now.date), min: now.min } : null, hours: H, who: who || null, rules: rules(T), weekday: function (d) { return weekday(iso(d)); }, shut: function (d) { return T.closed.indexOf(iso(d)) >= 0; },
      services: T.services.map(function (s) { return { id: s.id, min: s.min, tidy: s.tidy, price: s.price || 0, whom: s.whom, days: s.days, home: s.home, times: s.times, seats: s.seats, win: s.win, lead: s.lead }; }),
      staff: T.staff.map(function (x) { return { id: x.id, does: does(T, x), whom: x.whom, max: x.max }; }), off: function (p, d) { var x = P[p]; if (!x) return true; var date = iso(d); return x.off.indexOf(weekday(date)) >= 0 || Boolean(x.days && x.days.indexOf(weekday(date)) < 0) || x.away.indexOf(date) >= 0; },
      breaks: function (p, d) { var x = P[p]; if (!x) return []; var h = H(d), l = rests(T, x, h); if (x.shift && h.length) { if (x.shift[0] > h[0][0]) l = l.concat([[h[0][0], x.shift[0]]]); if (x.shift[1] < h[h.length - 1][1]) l = l.concat([[x.shift[1], h[h.length - 1][1]]]); } return l; }, waiting: [],
      bookings: (bookings || T.bookings).filter(function (b) { return b.state !== 'off' && b.date >= since; }).map(function (b) { return { id: b.id, day: num(b.date), start: b.start, svc: b.svc.filter(function (s) { return has[s]; }), staff: b.staff, min: b.min, tidy: b.tidy, price: b.price }; })
    };
  }
  /** The same place without this booking, with its length as one service, for whoever does what it needs. */
  function apart(T, b, now) { var w = world(T, now, null, b.who), svc = kept(T, b), l = w.services.filter(function (s) { return svc.indexOf(s.id) >= 0; }), k = E.klass(w, svc); w.services = w.services.concat({ id: '_kept', min: b.min, tidy: b.tidy, price: b.price, home: l.some(function (s) { return s.home; }), days: l.reduce(function (a, s) { return !s.days ? a : !a ? s.days : a.filter(function (d) { return s.days.indexOf(d) >= 0; }); }, null), times: k ? k.times : undefined, seats: k ? k.seats : undefined, win: l.reduce(function (a, s) { return !s.win ? a : !a ? s.win : [Math.max(a[0], s.win[0]), Math.min(a[1], s.win[1])]; }, null), of: k ? k.id : '_kept' }); w.staff = w.staff.map(function (p) { return { id: p.id, whom: p.whom, max: p.max, does: E.can(p, svc) && E.serves(w, p, svc, b.who) ? ['_kept'] : [] }; }); w.bookings = w.bookings.filter(function (x) { return x.id !== b.id; }); return w; }
  function place(s) { return { date: iso(s.day), start: s.start, staff: s.staff }; }
  /** The clock time a person wrote, on the day they chose: one o'clock in a place open past midnight is that night's. null when the place is shut then. */
  function at(T, date, min) { var h = open(T, date), inside = function (m) { return h.some(function (p) { return m >= p[0] && m < p[1]; }); }; return inside(min) ? min : inside(min + DAY) ? min + DAY : null; }
  /** q = {svc: [..], staff?, date, from?, to?, moves?} (no from: the whole day; moves: the booking that is being moved, which keeps its length). {offer, more, near} as places; why when nobody could ever do it. */
  function ask(T, q, now) {
    var b = q.moves && find(T.bookings, q.moves), w = b ? apart(T, b, now) : world(T, now, null, q.who); if (q.avoid && q.avoid.length) w.staff = w.staff.map(function (p) { return q.avoid.indexOf(p.id) < 0 ? p : { id: p.id, does: [], whom: p.whom }; }); if (b) q = Object.assign({}, q, { svc: ['_kept'] }); var h = w.hours(num(q.date)), from = q.from === undefined || q.from === null ? 0 : q.from, to = q.to === undefined || q.to === null ? 2 * DAY : q.to;
    if (!q.svc.length) return { offer: null, more: [], near: [], why: 'none' }; if (!w.staff.some(function (p) { return E.can(p, q.svc); })) return { offer: null, more: [], near: [], why: 'skill' }; var nd = b ? [] : needs(T, q); if (nd.length) return { offer: null, more: [], near: [], why: nd[0] };
    var whole = to - from >= DAY, mid = whole && h.length ? (h[0][0] + h[h.length - 1][1]) / 2 : null, r = E.ask(w, { svc: q.svc, day: num(q.date), from: from, to: to, staff: q.staff || null }, null, 1);
    // «after four», «after asr»: the first places from then on, an hour apart, before the ones that pack the day best
    if (r.offer && q.early) { var l = [], ps = w.staff.filter(function (p) { return E.can(p, q.svc) && (!q.staff || p.id === q.staff); }).sort(function (a, z) { return a.does.length - z.does.length; }); for (var m = from; m <= Math.min(to, 2160) && l.length < 3; m += 15) ps.some(function (p) { if (E.blocked(w, p.id, num(q.date), q.svc, m)) return false; l.push({ date: q.date, start: m, staff: p.id }); m += 45; return true; }); if (l.length) return { offer: l[0], more: l.slice(1), near: [] }; }
    if (r.offer) return { offer: place(r.offer), more: r.more.map(place), near: [] };
    r = E.ask(w, { svc: q.svc, day: num(q.date), from: mid === null ? from : mid, to: mid === null ? (whole ? 1920 : to) : mid, staff: q.staff || null }, null, MAX.ahead);
    return { offer: null, more: [], near: (r.offer ? [r.offer].concat(r.more) : r.near).slice(0, 3).map(place) };
  }
  /** The soonest places from a time on, for someone who wants to come now: up to three, each with another person or a quarter of an hour later. */
  function soon(T, q, now) {
    var l = soon1(T, q, now); if (l.length) return l; l = soon1(T, Object.assign({}, q, { to: 2 * DAY }), now); for (var k = 1; k < 8 && !l.length; k++) l = soon1(T, Object.assign({}, q, { date: add(q.date, k), from: 0, to: 2 * DAY }), now, 45); return l; // too late today: from the next opening on
  }
  function soon1(T, q, now, gap) { // gap: on another day the choices stand apart, whoever does them
    if (needs(T, q).length) return []; var w = world(T, now, null, q.who), day = num(q.date), l = [], ps = w.staff.filter(function (p) { return E.can(p, q.svc) && (!q.staff || p.id === q.staff); }).sort(function (a, b) { return a.does.length - b.does.length; });
    for (var m = q.from; m <= q.to && l.length < 3 && (!l.length || m - l[0].start <= (gap ? 240 : 60)); m += 5) ps.forEach(function (p) { if (l.length < 3 && !l.some(function (x) { return gap ? m - x.start < gap : x.staff === p.id && m - x.start < 15; }) && !E.blocked(w, p.id, day, q.svc, m)) l.push({ date: q.date, start: m, staff: p.id }); });
    return l;
  }
  /** Several people who come together, each for the same service: at one time where enough of the team is free, else one right after the other. {places, together} or null.
      An exact time is kept when the first of them can start then and the last within two hours; if not, the nearest arrangement that day. */
  function party(T, q, n, now) {
    if (needs(T, q).length) return null; var w0 = world(T, now, null, q.who), day = num(q.date), from = q.from === undefined || q.from === null ? 0 : q.from, to = q.to === undefined || q.to === null ? 2 * DAY : q.to, exact = from === to, gridded = Math.max(5, T.step || 15);
    var ps = w0.staff.filter(function (p) { return E.can(p, q.svc) && (!q.staff || p.id === q.staff); }).sort(function (a, b) { return a.does.length - b.does.length; }), H = w0.hours(day); if (!ps.length || !H.length) return null;
    function from1(s) { var w = w0, l = []; for (var k = 0; k < n; k++) { var got = null; for (var m = s; m <= s + 120 && !got; m += 5) ps.some(function (p) { if (!k && m > s) return true; if (E.blocked(w, p.id, day, q.svc, m)) return false; got = { day: day, start: m, staff: p.id }; return true; }); if (!got) return null; l.push(got); w = E.book(w, got, q.svc, ''); if (!w) return null; } return l; }
    function span1(l) { return l[l.length - 1].start - l[0].start; } function out(l) { return { places: l.map(place), together: !span1(l), moved: false }; }
    if (exact) { var l0 = from1(from); if (l0) return out(l0); }
    var best = null; H.forEach(function (h) { for (var s = h[0]; s < h[1]; s += gridded) { if (!exact && (s < from || s > to)) continue; var l = from1(s); if (!l) continue; var c = exact ? Math.abs(s - from) + span1(l) : span1(l) * 1000 + s; if (!best || c < best.c) best = { c: c, l: l }; } });
    return best ? Object.assign(out(best.l), { moved: exact }) : null;
  }
  /** One more service on a visit they have, kept at its time and with its person: the visit as it would be, or null when that person does not do it or somebody comes right after. */
  function longer(T, b, svc, now) { var all = kept(T, b).concat(svc.filter(function (s) { return b.svc.indexOf(s) < 0; })), w = world(T, now, null, b.who), p = find(T.staff, b.staff); if (all.length === b.svc.length || !p || !E.can(p, all) || E.blocked(w, b.staff, num(b.date), all, b.start, b.id)) return null; var s = E.size(w, all); return { svc: all, min: s.min, tidy: s.tidy, price: s.price }; }
  function extend(T, bid, svc, now) { var b = find(T.bookings, bid), z = b && longer(T, b, svc, now); if (!z) return null; Object.assign(b, z); b.told = {}; return b; }
  /** Why a place cannot be taken, or ''. */
  function why(T, p, svc, now, skip, own) { return E.blocked(world(T, now), p.staff, num(p.date), svc, p.start, skip, own); }
  /** Books a place after checking it once more. who = {name, phone, who?, first?, area?}. Returns the booking, or null when the place is no longer free. */
  function book(T, p, svc, who, now, more) {
    if (!svc.length || needs(T, { svc: svc, who: who.who, first: who.first, area: who.area }).length || E.blocked(world(T, now, null, who.who), p.staff, num(p.date), svc, p.start)) return null; var s = E.size(world(T, now), svc);
    var b = Object.assign({ id: id(T, 'b'), date: p.date, start: p.start, svc: svc.slice(), staff: p.staff, name: clean(who.name), phone: digits(who.phone), state: 'ok', min: s.min, tidy: s.tidy, price: s.price, made: now.date }, who.who ? { who: who.who } : {}, clean(who.area) ? { area: clean(who.area) } : {}, more || {}); T.bookings.push(b); return b;
  }
  /** Moves a booking, keeping its length and price. */
  function move(T, bid, p, now, state) {
    var b = find(T.bookings, bid); if (!b || why(T, p, kept(T, b), now, bid, b)) return null; if (!b.was) b.was = { date: b.date, start: b.start, staff: b.staff }; emptied(T, b); b.nope = (b.nope || []).filter(function (m) { return m !== mark(p); }).concat(mark(b)); // the place they leave can go to someone else, and is not offered back to them
    b.date = p.date; b.start = p.start; b.staff = p.staff; b.state = state || 'ok'; b.told = {}; if (b.was.date === b.date && b.was.start === b.start && b.was.staff === b.staff) { delete b.was; b.state = 'ok'; } return b;
  }
  function kept(T, b) { return b.svc.filter(function (s) { return find(T.services, s); }); }
  function without(T, bid) { T.bookings = T.bookings.filter(function (x) { return x.id !== bid; }); }
  function emptied(T, b) { T.freed = (T.freed || []).filter(function (f) { return !(f.date === b.date && f.start === b.start && f.staff === b.staff); }).concat({ date: b.date, start: b.start, staff: b.staff, min: b.min, tidy: b.tidy }); }
  function mark(p) { return p.date + '|' + p.start + '|' + p.staff; }
  /** Places a visit has left, still free, not past, and with nobody on the waiting list for them. Soonest first. */
  function freed(T, now) {
    var w = world(T, now), next = fits(T, now); return (T.freed || []).filter(function (f) {
      return !past(f, now) && find(T.staff, f.staff) && !E.blocked(w, f.staff, num(f.date), [], f.start, null, f) && !next.some(function (x) { return x.place.date === f.date && x.place.staff === f.staff && x.place.start < f.start + f.min && x.place.start + E.size(w, x.who.svc).min > f.start; });
    }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.start - b.start; });
  }
  /** Who has a later visit, that day or in the six days after it, that this place would suit: an hour sooner at least, every rule kept, with the person they asked for when they asked for one, and
      not already told no. The ones who fill most of the place first, then the ones whose own place is furthest off, because there is more time to fill it. */
  function earlier(T, f, now) {
    var from = num(f.date) * DAY + f.start, last = add(f.date, 6), out = []; T.bookings.forEach(function (b) {
      if (b.state !== 'ok' || b.early || b.date > last || past(b, now) || (b.only && b.only !== f.staff) || T.bookings.some(function (x) { return x.early === b.id; })) return; var svc = kept(T, b), own = num(b.date) * DAY + b.start; if (own <= from || !svc.length) return;
      for (var t = f.start; t < f.start + f.min; t += T.step) { var p = { date: f.date, start: t, staff: f.staff }; if (own - (num(f.date) * DAY + t) < 60) return; if ((b.nope || []).indexOf(mark(p)) >= 0) return; if (!why(T, p, svc, now, b.id, b)) { out.push({ booking: b, place: p, fills: Math.min(b.min, f.start + f.min - t), at: own }); return; } }
    }); return out.sort(function (a, b) { return b.fills - a.fills || b.at - a.at; });
  }
  /** Holds the place while they are asked. Their own visit stays where it is. */
  function sooner(T, bid, p, now) { var b = find(T.bookings, bid); if (!b || b.state !== 'ok' || why(T, p, kept(T, b), now, b.id, b)) return null; var h = { id: id(T, 'b'), date: p.date, start: p.start, svc: b.svc.slice(), staff: p.staff, name: b.name, phone: b.phone, state: 'ask', min: b.min, tidy: b.tidy, price: b.price, made: now.date, early: b.id }; if (b.who) h.who = b.who; if (b.area) h.area = b.area; T.bookings.push(h); return h; }
  function forget(T, f) { T.freed = (T.freed || []).filter(function (x) { return mark(x) !== mark(f); }); }
  /** Lets go of what no longer stands: a place held for someone whose own visit has changed, and freed places that have passed. */
  function sweep(T, now) {
    T.bookings = T.bookings.filter(function (h) { if (!h.early) return true; var b = find(T.bookings, h.early); return b && b.state === 'ok' && !past(b, now) && !past(h, now) && !E.blocked(world(T, null, T.bookings.filter(function (x) { return x !== b; })), h.staff, num(h.date), kept(T, h), h.start, h.id, h); });
    if (T.freed) T.freed = T.freed.filter(function (f) { return !past(f, now); });
  }
  /** The customer said yes: the place is theirs. */
  function yes(T, bid) {
    var b = find(T.bookings, bid); if (!b) return; if (b.early) { var o = find(T.bookings, b.early); without(T, bid); if (!o) return; emptied(T, o); o.date = b.date; o.start = b.start; o.staff = b.staff; o.told = {}; delete o.was; return o; } b.state = 'ok'; delete b.was; delete b.wait; }
  /** The customer said no to a place from the waiting list: they go back to it in their turn, and that day is not offered to them again. */
  function no(T, bid) { var b = find(T.bookings, bid); if (b && b.early) { var o = find(T.bookings, b.early); without(T, bid); if (o) o.nope = (o.nope || []).concat(mark(b)); return o; } if (!b || !b.wait) return; var q = b.wait; q.no = (q.no || []).concat(b.date); T.bookings = T.bookings.filter(function (x) { return x !== b; }); var i = 0; while (i < T.waiting.length && T.waiting[i].n < q.n) i++; T.waiting.splice(i, 0, q); }
  function cancel(T, bid) { var b = find(T.bookings, bid); if (!b) return; if (b.early) { without(T, bid); return; } if (b.state === 'ok' || b.state === 'ask') emptied(T, b); b.state = 'off'; delete b.was; delete b.wait; T.bookings = T.bookings.filter(function (x) { return x.early !== bid; }); }
  function wait(T, q) { var n = T.n, x = Object.assign({}, q, { id: id(T, 'w'), n: n, name: clean(q.name), phone: digits(q.phone) }); T.waiting.push(x); return x; }
  function leave(T, wid) { T.waiting = T.waiting.filter(function (q) { return q.id !== wid; }); }
  function past(b, now) { return (num(b.date) - num(now.date)) * DAY + b.start < now.min; }
  /** Who on the waiting list fits a free place now, first come first served; two people are never shown the same place. */
  function fits(T, now) {
    var held = T.bookings.slice(), out = [];
    T.waiting.forEach(function (q) {
      if (needs(T, q).length) return; var w = world(T, now, held, q.who), hit = null, first = Math.max(num(q.date), num(now.date) - 1), last = Math.min(num(q.until || q.date), num(now.date) + MAX.ahead * 3);
      for (var d = first; d <= last && !hit; d++) { if ((q.no || []).indexOf(iso(d)) >= 0) continue; var r = E.ask(w, { svc: q.svc, day: d, from: q.from === null || q.from === undefined ? 0 : q.from, to: q.to === null || q.to === undefined ? 2 * DAY : q.to, staff: q.staff || null }, null, 1); hit = r.offer; }
      if (!hit) return; var s = E.size(w, q.svc); held = held.concat({ id: 'hold' + q.id, date: iso(hit.day), start: hit.start, svc: q.svc, staff: hit.staff, min: s.min, tidy: s.tidy, price: 0, state: 'ask' }); out.push({ who: q, place: place(hit) });
    }); return out;
  }
  /** Gives a person waiting the place, held while they are asked. */
  function give(T, wid, p, now) { var q = find(T.waiting, wid); if (!q) return null; var b = book(T, p, q.svc, q, now, { state: 'ask', wait: q, only: q.staff || undefined }); if (b) leave(T, wid); return b; }
  /** Coming visits that break a rule as things stand now (someone away, a day closed, hours changed), soonest first, each with its reason. */
  function broken(T, now) {
    var w = world(T, null, T.bookings.filter(function (b) { return b.date >= add(now.date, -2); })), out = [];
    T.bookings.forEach(function (b) { if ((b.state !== 'ok' && b.state !== 'ask') || b.early || past(b, now)) return; var why = E.blocked(w, b.staff, num(b.date), kept(T, b), b.start, b.id, b); if (why) out.push({ booking: b, why: why }); });
    return out.sort(function (a, b) { return a.booking.date < b.booking.date ? -1 : a.booking.date > b.booking.date ? 1 : a.booking.start - b.booking.start; });
  }
  /** Where a booking could go: the same time with someone else, the same person at their nearest time, and the nearest of all. */
  function options(T, bid, now) {
    var b = find(T.bookings, bid), w = apart(T, b, now), day = num(b.date), out = [], put = function (s, kind) { if (s && !(s.day === day && s.start === b.start && s.staff === b.staff) && !out.some(function (o) { return o.place.date === iso(s.day) && o.place.start === s.start && o.place.staff === s.staff; })) out.push({ kind: kind, place: place(s) }); };
    var q = { svc: '_kept', day: day, from: b.start, to: b.start }, a = E.ask(w, q, null, MAX.ahead); if (a.offer) put(a.offer, 'same');
    var mine = []; for (var d = Math.max(day, w.now.day - 1); d < day + MAX.ahead && mine.length < 1; d++) mine = E.slots(w, d, '_kept', b.staff).sort(function (x, y) { return Math.abs(x.start - b.start) - Math.abs(y.start - b.start); }); put(mine[0], 'person');
    (a.offer ? E.ask(w, Object.assign({}, q, { day: day + 1 }), null, MAX.ahead) : a).near.slice(0, 2).forEach(function (s) { put(s, 'near'); });
    if (b.only) out.sort(function (x, y) { return (x.kind === 'person' ? 0 : 1) - (y.kind === 'person' ? 0 : 1); }); return out;
  }
  /** Finds a new place for every broken visit at once, the longest first, each held while its customer is asked. What has no place is given back. */
  function settle(T, now) {
    var left = []; broken(T, now).map(function (c) { return c.booking; }).sort(function (a, b) { return b.min - a.min || (a.date < b.date ? -1 : a.date > b.date ? 1 : a.start - b.start); }).forEach(function (b) { var o = options(T, b.id, now)[0]; if (!o || !move(T, b.id, o.place, now, 'ask')) left.push(b.id); }); return left;
  }
  /** Visits to remind: tomorrow's, and what is left of today's when it was booked on an earlier day. Never one that must move first. */
  function due(T, now) { var t = add(now.date, 1), bad = {}; broken(T, now).forEach(function (x) { bad[x.booking.id] = 1; }); return T.bookings.filter(function (b) { return b.state === 'ok' && !bad[b.id] && !(b.told && b.told.remind) && !past(b, now) && (b.date === t || (b.date === now.date && b.made < now.date)); }).sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.start - b.start; }); }
  function on(T, date) { return T.bookings.filter(function (b) { return b.date === date && b.state !== 'off'; }).sort(function (a, b) { return a.start - b.start; }); }
  /** What happened between two dates, both included. Income counts who came; expected counts who is still to come. */
  function report(T, from, to) {
    var r = { visits: 0, came: 0, missed: 0, off: 0, income: 0, expected: 0, lost: 0, staff: {}, services: {} };
    T.bookings.forEach(function (b) {
      if (b.date < from || b.date > to || b.early) return; if (b.state === 'off') { r.off++; return; } r.visits++; if (b.state === 'came') { r.came++; r.income += b.price; } else if (b.state === 'missed') { r.missed++; r.lost += b.price; } else r.expected += b.price;
      var s = r.staff[b.staff] = r.staff[b.staff] || { visits: 0, minutes: 0, income: 0, missed: 0 }; s.visits++; if (b.state === 'missed') s.missed++; else s.minutes += b.min; if (b.state === 'came') s.income += b.price; b.svc.forEach(function (x) { r.services[x] = (r.services[x] || 0) + 1; });
    }); return r;
  }
  /** A number WhatsApp can open, or null: a Saudi mobile as people write it, or a number with its country code. */
  function phone(s) { var d = digits(s).replace(/[^\d+]/g, ''), plus = /^(\+|00)/.test(d); d = d.replace(/^\+/, '').replace(/^00/, '').replace(/\D/g, ''); if (/^(966)?0?5\d{8}$/.test(d)) return '966' + d.replace(/^966/, '').replace(/^0/, ''); return (plus || !/^0/.test(d)) && d.length >= 10 && d.length <= 15 && d[0] !== '0' ? d : null; }
  /** Each customer's own record, known by their number, or by their name when there is none: every visit they came to, what they missed and what is ahead. */
  function customers(T, now) {
    var m = {}; T.bookings.forEach(function (b) {
      if (b.state === 'off' || b.early || !(b.name || b.phone)) return; var k = phone(b.phone) || 'n:' + key(b.name), c = m[k] = m[k] || { key: k, name: b.name, phone: b.phone, came: [], missed: 0, ahead: 0, last: null, usual: null };
      if (b.state === 'came') { c.came.push(b); } else if (b.state === 'missed') c.missed++; else if (!past(b, now)) c.ahead++; if (!c.seen || b.date >= c.seen) { c.seen = b.date; c.name = b.name || c.name; c.phone = b.phone || c.phone; }
    });
    return Object.keys(m).map(function (k) {
      var c = m[k]; c.came.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : a.start - b.start; }); c.last = c.came[c.came.length - 1] || null;
      // how often they come is said only from three days or more they really came on: the middle gap, so one long holiday does not change it
      var days = c.came.map(function (b) { return num(b.date); }).filter(function (d, i, l) { return !i || d !== l[i - 1]; }), gaps = days.slice(1).map(function (d, i) { return d - days[i]; }).sort(function (a, b) { return a - b; }); if (gaps.length > 1) c.usual = gaps.length % 2 ? gaps[(gaps.length - 1) / 2] : Math.round((gaps[gaps.length / 2 - 1] + gaps[gaps.length / 2]) / 2); return c;
    });
  }
  /** Customers later than they usually come (by a quarter of their own gap, and three days at least), with nothing booked, not yet written to since their last visit. The latest first. */
  function overdue(T, now) { var t = num(now.date), asked = T.asked || {}; return customers(T, now).filter(function (c) { if (!c.usual || c.ahead) return false; c.gone = t - num(c.last.date); return c.gone >= c.usual + Math.max(3, Math.ceil(c.usual / 4)) && c.gone <= c.usual * 6 && !(asked[c.key] && asked[c.key] >= c.last.date); }).sort(function (a, b) { return b.gone / b.usual - a.gone / a.usual; }); }
  /** People already booked, for a name typed again: the newest number each one had. */
  function people(T) { var m = {}; T.bookings.concat(T.waiting).forEach(function (b) { var k = key(b.name) + '|' + (phone(b.phone) || clean(b.phone)); if (b.name) m[k] = { name: b.name, phone: b.phone }; }); return Object.keys(m).map(function (k) { return m[k]; }); }
  /** A place read back from the browser or a saved copy, or null when it is not one we wrote. */
  function read(text) {
    try {
      var T = JSON.parse(text), list = function (l, ok) { return Array.isArray(l) && l.every(ok); }; if (!T || T.v !== 1 || !(T.n > 0) || !T.hours || !(T.step > 0)) return null;
      if (!list(T.services, function (s) { return s.id; }) || !list(T.staff, function (x) { return x.id && Array.isArray(x.does) && Array.isArray(x.off) && Array.isArray(x.breaks) && Array.isArray(x.away); }) || !list(T.closed, function (d) { return /^\d{4}-\d\d-\d\d$/.test(d); })) return null;
      if (!list(T.bookings, function (b) { return b.id && /^\d{4}-\d\d-\d\d$/.test(b.date) && isFinite(b.start) && Array.isArray(b.svc) && b.min > 0 && b.tidy >= 0 && /^(ok|ask|came|missed|off)$/.test(b.state); }) || !list(T.waiting, function (q) { return q.id && Array.isArray(q.svc) && /^\d{4}-\d\d-\d\d$/.test(q.date); })) return null;
      for (var d = 0; d < 7; d++) if (!Array.isArray(T.hours[d])) return null; T.gone = T.gone || {}; if (T.rules && (typeof T.rules !== 'object' || !Array.isArray(T.rules.notes))) delete T.rules; if (T.freed && !list(T.freed, function (f) { return /^\d{4}-\d\d-\d\d$/.test(f.date) && isFinite(f.start) && f.min > 0; })) T.freed = []; T.name = clean(T.name); return T;
    } catch (e) { return null; }
  }
  root.BookingDiary = { MAX: MAX, num: num, iso: iso, add: add, does: does, needs: needs, area: area, flat: flat, weekday: weekday, clean: clean, key: key, find: find, blank: blank, soon: soon, party: party, longer: longer, extend: extend, addService: addService, addStaff: addStaff, drop: drop, call: call, open: open, span: span, problems: problems, ready: ready, world: world, at: at, ask: ask, why: why, book: book, move: move, yes: yes, no: no, cancel: cancel, wait: wait, leave: leave, past: past, fits: fits, give: give, freed: freed, earlier: earlier, sooner: sooner, forget: forget, sweep: sweep, broken: broken, options: options, settle: settle, due: due, on: on, report: report, phone: phone, people: people, customers: customers, overdue: overdue, read: read };
})(typeof window !== 'undefined' ? window : globalThis);
