/* 3D Viewer engine: pure, no document. A house as boxes in metres (x to the right, y up, z to the back), the camera's arithmetic and what a tap touches.
   h = {w, d, floors, high (one floor), wall, rooms: [{id, floor, x, z, w, d}], front: [{floor, x, w, y, h, door}], side: [...]} */
(function (root) {
  'use strict';
  function sample() {
    return { w: 14, d: 10, floors: 2, high: 3.4, wall: 0.25, slab: 0.3,
      rooms: [{ id: 'majlis', floor: 0, x: 0, z: 0, w: 5.5, d: 6 }, { id: 'hall', floor: 0, x: 5.5, z: 0, w: 4.5, d: 6 }, { id: 'dining', floor: 0, x: 10, z: 0, w: 4, d: 6 }, { id: 'guestbath', floor: 0, x: 0, z: 6, w: 3, d: 4 }, { id: 'stairs', floor: 0, x: 3, z: 6, w: 4, d: 4 }, { id: 'kitchen', floor: 0, x: 7, z: 6, w: 7, d: 4 },
        { id: 'master', floor: 1, x: 0, z: 0, w: 6, d: 6 }, { id: 'family', floor: 1, x: 6, z: 0, w: 4, d: 6 }, { id: 'bed2', floor: 1, x: 10, z: 0, w: 4, d: 6 }, { id: 'masterbath', floor: 1, x: 0, z: 6, w: 3, d: 4 }, { id: 'landing', floor: 1, x: 3, z: 6, w: 4, d: 4 }, { id: 'bed3', floor: 1, x: 7, z: 6, w: 7, d: 4 }],
      open: [ // openings in the outer walls: side f(ront) b(ack) l(eft) r(ight), at from the wall's start, sill and head above the floor
        { side: 'f', floor: 0, at: 1.4, w: 2.6, sill: 0.9, head: 2.6 }, { side: 'f', floor: 0, at: 6.9, w: 1.7, sill: 0, head: 2.6, door: true }, { side: 'f', floor: 0, at: 10.8, w: 2.4, sill: 0.9, head: 2.6 }, { side: 'f', floor: 1, at: 1.6, w: 2.8, sill: 0.6, head: 2.7 }, { side: 'f', floor: 1, at: 6.6, w: 2.8, sill: 0.1, head: 2.7 }, { side: 'f', floor: 1, at: 10.9, w: 2.2, sill: 0.9, head: 2.7 },
        { side: 'r', floor: 0, at: 1.8, w: 2.4, sill: 0.9, head: 2.6 }, { side: 'r', floor: 0, at: 7, w: 2, sill: 1.1, head: 2.4 }, { side: 'r', floor: 1, at: 1.8, w: 2.4, sill: 0.9, head: 2.7 }, { side: 'r', floor: 1, at: 7, w: 2, sill: 0.9, head: 2.7 }, { side: 'l', floor: 0, at: 1.8, w: 2.4, sill: 0.9, head: 2.6 }, { side: 'l', floor: 1, at: 1.8, w: 2.4, sill: 0.9, head: 2.7 }, { side: 'b', floor: 0, at: 9, w: 3, sill: 1.1, head: 2.4 }, { side: 'b', floor: 1, at: 9, w: 3, sill: 0.9, head: 2.7 }] };
  }
  function level(h, f, apart) { return f * (h.high + (apart || 0)) + 0.4; } // the floor's top; apart lifts each floor off the one below
  /** Every box to draw: {min, max, kind, floor, room?, glass?} */
  function boxes(h, view) {
    var out = [], add = function (x0, y0, z0, x1, y1, z1, kind, floor, more) { if (x1 - x0 > 1e-6 && y1 - y0 > 1e-6 && z1 - z0 > 1e-6) out.push(Object.assign({ min: [x0, y0, z0], max: [x1, y1, z1], kind: kind, floor: floor }, more)); }, t = h.wall;
    add(-6, -0.2, -6, h.w + 6, 0, h.d + 5, 'ground', -1); add(6.4, 0, -5.4, 9.1, 0.12, 0, 'path', -1); add(-0.4, 0, -0.4, h.w + 0.4, 0.4 - h.slab, h.d + 0.4, 'base', -1); add(6.6, 0, -1.2, 8.9, 0.25, 0, 'base', -1);
    for (var f = 0; f < Math.min(h.floors, view.show); f++) {
      var y = level(h, f, view.apart), top = y + h.high - h.slab, cut = view.cut === f ? y + 1.2 : top; // a cut floor shows its walls to 1.2 m, as a plan does
      h.rooms.forEach(function (r) { if (r.floor === f) add(r.x, y - h.slab, r.z, r.x + r.w, y, r.z + r.d, 'floor', f, { room: r.id }); });
      ['f', 'b', 'l', 'r'].forEach(function (s) { // each outer wall in pieces round its openings
        var along = s === 'f' || s === 'b' ? h.w : h.d - 2 * t, start = s === 'f' || s === 'b' ? 0 : t, l = h.open.filter(function (o) { return o.side === s && o.floor === f; }).sort(function (a, b) { return a.at - b.at; }), at = 0;
        var put = function (a, b, y0, y1, kind, more) { y1 = Math.min(y1, cut); if (y1 <= y0) return; var p = kind === 'glass' ? t * 0.35 : 0; if (s === 'f') add(a, y0, p, b, y1, t - p, kind, f, more); if (s === 'b') add(a, y0, h.d - t + p, b, y1, h.d - p, kind, f, more); if (s === 'l') add(p, y0, a + start, t - p, y1, b + start, kind, f, more); if (s === 'r') add(h.w - t + p, y0, a + start, h.w - p, y1, b + start, kind, f, more); };
        l.forEach(function (o) { put(at, o.at, y, top, 'wall'); put(o.at, o.at + o.w, y, y + o.sill, 'wall'); put(o.at, o.at + o.w, y + o.head, top, 'wall'); put(o.at, o.at + o.w, y + o.sill, y + o.head, o.door ? 'door' : 'glass'); at = o.at + o.w; }); put(at, along, y, top, 'wall');
      });
      inner(h, f).forEach(function (w) { add(w[0], y, w[1], w[2], Math.min(top, cut), w[3], 'inner', f); });
      if (view.cut === f || view.roof === false || f < Math.min(h.floors, view.show) - 1 && view.apart > 0) furniture(h, f, y, add);
    }
    if (view.roof !== false && view.show >= h.floors && view.cut === null) { var r = level(h, h.floors, view.apart); add(-0.35, r - h.slab, -0.35, h.w + 0.35, r, h.d + 0.35, 'roof', h.floors); add(-0.35, r, -0.35, h.w + 0.35, r + 0.7, -0.1, 'roof', h.floors); add(-0.35, r, h.d + 0.1, h.w + 0.35, r + 0.7, h.d + 0.35, 'roof', h.floors); add(-0.35, r, -0.1, -0.1, r + 0.7, h.d + 0.1, 'roof', h.floors); add(h.w + 0.1, r, -0.1, h.w + 0.35, r + 0.7, h.d + 0.1, 'roof', h.floors); add(3.4, r, 6.4, 6.6, r + 2.2, 9.4, 'wall', h.floors); }
    return out;
  }
  function inner(h, f) { // walls between rooms, each once, with a 1 m doorway in the middle of a shared side
    var l = h.rooms.filter(function (r) { return r.floor === f; }), out = [], t = 0.06;
    for (var i = 0; i < l.length; i++) for (var j = i + 1; j < l.length; j++) { var a = l[i], b = l[j];
      [[a, b], [b, a]].forEach(function (p) { var q = p[0], r = p[1]; if (Math.abs(q.x + q.w - r.x) < 1e-6) { var z0 = Math.max(q.z, r.z), z1 = Math.min(q.z + q.d, r.z + r.d); if (z1 - z0 > 0.3) split(z0, z1, function (u, v) { out.push([r.x - t, u, r.x + t, v]); }); } if (Math.abs(q.z + q.d - r.z) < 1e-6) { var x0 = Math.max(q.x, r.x), x1 = Math.min(q.x + q.w, r.x + r.w); if (x1 - x0 > 0.3) split(x0, x1, function (u, v) { out.push([u, r.z - t, v, r.z + t]); }); } }); }
    function split(a, b, put) { if (b - a < 1.8) return put(a, b); var m = (a + b) / 2; put(a, m - 0.5); put(m + 0.5, b); } return out;
  }
  function furniture(h, f, y, add) {
    h.rooms.filter(function (r) { return r.floor === f; }).forEach(function (r) { var x = r.x, z = r.z, w = r.w, d = r.d, p = function (a, b, c, e, k, k0, kind) { add(x + a, y + (k0 || 0), z + b, x + c, y + k, z + e, kind || 'soft', f); };
      if (r.id === 'majlis') { p(0.4, 0.5, 1.2, d - 0.6, 0.45); p(1.2, d - 1.4, w - 1.2, d - 0.6, 0.45); p(2.2, 2, 3.6, 3.2, 0.35, 0, 'wood'); }
      if (r.id === 'dining') { p(1, 1.4, 2.8, 4.2, 0.76, 0.7, 'wood'); p(1.7, 2.6, 2.1, 3, 0.7, 0, 'wood'); }
      if (r.id === 'kitchen') { p(1.2, d - 0.95, w - 0.4, d - 0.35, 0.9, 0, 'wood'); p(2.6, 1.2, 4.6, 2, 0.9, 0, 'wood'); }
      if (/^(master|bed2|bed3)$/.test(r.id)) { var bw = r.id === 'master' ? 2 : 1.4, bx = w / 2 - bw / 2; p(bx, d - 2.6, bx + bw, d - 0.5, 0.5); p(bx, d - 0.5, bx + bw, d - 0.38, 1.1, 0, 'wood'); }
      if (r.id === 'family') { p(0.8, 3.4, w - 0.8, 4.3, 0.45); p(1.2, 1.6, w - 1.2, 2.3, 0.35, 0, 'wood'); }
      if (r.id === 'stairs' || r.id === 'landing') for (var i = 0; i < 9 && r.id === 'stairs'; i++) p(0.5 + i * 0.32, 2.2, 0.82 + i * 0.32, 3.5, (i + 1) * 0.3, 0, 'wood');
      if (/bath/.test(r.id)) { p(0.45, d - 1.1, 2.1, d - 0.4, 0.55, 0, 'bath'); p(2.2, 0.5, 2.7, 1, 0.8, 0, 'bath'); } });
  }
  function areas(h) { var l = h.rooms.map(function (r) { return { id: r.id, floor: r.floor, area: r.w * r.d, w: r.w, d: r.d }; }); return { rooms: l, floor: h.w * h.d, all: h.w * h.d * h.floors }; }
  // camera: turn and tilt in radians, far in metres, round `at`
  function eye(c) { return [c.at[0] + c.far * Math.cos(c.tilt) * Math.sin(c.turn), c.at[1] + c.far * Math.sin(c.tilt), c.at[2] - c.far * Math.cos(c.tilt) * Math.cos(c.turn)]; }
  var sub = function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }, dot = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }, cross = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }, unit = function (a) { var l = Math.sqrt(dot(a, a)); return [a[0] / l, a[1] / l, a[2] / l]; };
  function basis(c) { var e = eye(c), f = unit(sub(c.at, e)), r = unit(cross([0, 1, 0], f)); return { e: e, f: f, r: r, u: cross(f, r) }; } // x grows to the viewer's right from the front
  var LENS = 0.75; // the tangent of half the upright angle of view
  function matrix(c, aspect) { var b = basis(c), n = 0.5, z = 200, s = 1 / LENS, A = (z + n) / (z - n), B = -2 * z * n / (z - n); var row = function (v, k) { return [v[0] * k, v[1] * k, v[2] * k, -dot(v, b.e) * k]; }, R = row(b.r, s / aspect), U = row(b.u, s), W = row(b.f, 1), Z = [W[0] * A, W[1] * A, W[2] * A, W[3] * A + B]; return [R[0], U[0], Z[0], W[0], R[1], U[1], Z[1], W[1], R[2], U[2], Z[2], W[2], R[3], U[3], Z[3], W[3]]; }
  function ray(c, aspect, nx, ny) { var b = basis(c); return { from: b.e, dir: unit([0, 1, 2].map(function (i) { return b.f[i] + b.r[i] * nx * LENS * aspect + b.u[i] * ny * LENS; })) }; }
  function hit(r, b) { var lo = 0, hi = 1e9; for (var i = 0; i < 3; i++) { if (Math.abs(r.dir[i]) < 1e-9) { if (r.from[i] < b.min[i] || r.from[i] > b.max[i]) return null; continue; } var a = (b.min[i] - r.from[i]) / r.dir[i], z = (b.max[i] - r.from[i]) / r.dir[i]; lo = Math.max(lo, Math.min(a, z)); hi = Math.min(hi, Math.max(a, z)); } return lo <= hi ? lo : null; }
  function pick(list, r) { var best = null; list.forEach(function (b) { var d = hit(r, b); if (d !== null && (!best || d < best.far)) best = { far: d, box: b }; }); return best && best.box; }
  function roomAt(h, box, list) { if (!box) return null; if (box.room) return box.room; var x = (box.min[0] + box.max[0]) / 2, z = (box.min[2] + box.max[2]) / 2, r = h.rooms.filter(function (q) { return q.floor === box.floor && x >= q.x && x <= q.x + q.w && z >= q.z && z <= q.z + q.d; })[0]; return r ? r.id : null; }
  /** The sun's direction at an hour of the day (6 to 18), from the right in the morning to the left in the evening. */
  function sun(hour) { var a = (hour - 6) / 12 * Math.PI; return unit([Math.cos(a), Math.max(0.12, Math.sin(a)), -0.45]); }
  var api = { sample: sample, boxes: boxes, areas: areas, eye: eye, matrix: matrix, ray: ray, pick: pick, roomAt: roomAt, sun: sun, level: level };
  root.HouseEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
