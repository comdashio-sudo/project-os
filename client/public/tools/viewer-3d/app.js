(function () {
  'use strict';
  var E = window.HouseEngine, $ = DK.$, el = TRYOUT.el, L = function (ar, en) { return DK.lang === 'en' ? en : ar; };
  var P = { slug: 'viewer-3d', name: { ar: 'العارض ثلاثي الأبعاد', en: '3D Viewer' }, tagline: { ar: 'العقار أو المنتج من كل زاوية', en: 'A property or product from every side' }, status: 'trial', full: { ar: [], en: [] } };
  var D = {
    ar: { eyebrow: 'Interactive 3D Viewer', h1: 'دع المشتري يدخل الفيلا <em>قبل أن تُبنى</em>', lead: 'اسحب لتدور حول فيلا مثال، وافتح الأدوار، واكشف المخطط، والمس أي غرفة لتعرف مساحتها.', viewT: 'ماذا ترى؟', colorT: 'لون الواجهة', roomT: 'الغرف ومساحاتها', own: 'أضف مشروعك', embed: 'ضعه في موقعك', reset: 'أعد العرض',
      howT: 'كيف يعمل؟', how1: 'مجسم حي لا صورة', how1b: 'يدور ويقترب داخل المتصفح، بلا برنامج ولا تحميل.', how2: 'يكشف ما في الداخل', how2b: 'افصل الأدوار أو اقطعها كما في المخطط لترى الغرف والأثاث.', how3: 'أرقام من المجسم نفسه', how3b: 'مساحة كل غرفة محسوبة من أبعادها، لا مكتوبة باليد.', honest: 'الفيلا مثال رسمناه بالأبعاد. تحويل مخططك إلى مجسم عمل نجهّزه لك، والعارض لا يقرأ ملفات CAD بعد. الشمس تقريب للضوء، لا دراسة تشميس.' },
    en: { eyebrow: 'Interactive 3D Viewer', h1: 'Let the buyer walk round the villa <em>before it is built</em>', lead: 'Drag to turn an example villa, open its floors, reveal the plan, and tap any room to see its area.', viewT: 'What do you see?', colorT: 'Façade colour', roomT: 'Rooms and areas', own: 'Add your project', embed: 'Put it on your site', reset: 'Reset the view',
      howT: 'How it works', how1: 'A live model, not a picture', how1b: 'It turns and zooms inside the browser with nothing to install.', how2: 'It shows the inside', how2b: 'Lift the floors apart or cut them as a plan does to see rooms and furniture.', how3: 'Figures from the model itself', how3b: 'Each room’s area is worked out from its sides, not typed by hand.', honest: 'The villa is an example we drew to measure. Turning your plan into a model is work we prepare for you; the viewer does not read CAD files yet. The sun is a rough light, not a shading study.' }
  };
  var RM = { majlis: ['المجلس', 'Majlis'], hall: ['المدخل', 'Entrance hall'], dining: ['غرفة الطعام', 'Dining room'], guestbath: ['حمام الضيوف', 'Guest bathroom'], stairs: ['الدرج', 'Stairs'], kitchen: ['المطبخ', 'Kitchen'], master: ['غرفة النوم الرئيسية', 'Main bedroom'], family: ['الصالة العائلية', 'Family room'], bed2: ['غرفة نوم 2', 'Bedroom 2'], masterbath: ['حمام الرئيسية', 'Main bathroom'], landing: ['موزع الدرج', 'Landing'], bed3: ['غرفة نوم 3', 'Bedroom 3'] }, rm = function (k) { return L(RM[k][0], RM[k][1]); };
  var FACE = [['#EDE6D8', 'رملي فاتح', 'Light sand'], ['#D9B48A', 'حجر الرياض', 'Riyadh stone'], ['#B9C3CC', 'رمادي', 'Grey'], ['#F5F5F2', 'أبيض', 'White']];
  var VIEW = [['whole', 'الواجهة', 'Outside'], ['apart', 'الأدوار مفصولة', 'Floors apart'], ['cut1', 'مخطط الأول', 'First-floor plan'], ['cut0', 'مخطط الأرضي', 'Ground-floor plan']];
  var h = E.sample(), A = E.areas(h), mode, face, hour, room, cam, goal, list = [], lift = 0, gl = null, prog, loc, count = 0, raf = 0, still = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
  var hex = function (s) { return [1, 3, 5].map(function (i) { return parseInt(s.slice(i, i + 2), 16) / 255; }); };
  var COL = { ground: '#4C6B52', path: '#A9A595', base: '#8C8578', floor: '#D8C3A0', inner: '#F2EEE6', glass: '#6FB7E0', door: '#6B4428', roof: '#CFC8BA', soft: '#5E8FB8', wood: '#8A5A36', bath: '#F4F8FA' }; Object.keys(COL).forEach(function (k) { COL[k] = hex(COL[k]); });
  function spec() { return { show: mode === 'cut0' ? 1 : 2, apart: lift, cut: mode === 'cut0' ? 0 : mode === 'cut1' ? 1 : null, roof: true }; }
  function setup() {
    var c = $('#view'); try { gl = c.getContext('webgl', { antialias: true, alpha: true }); } catch (e) { gl = null; } if (!gl) return;
    var sh = function (t, s) { var x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); return x; }; prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, 'attribute vec3 p;attribute vec3 n;attribute vec3 c;uniform mat4 m;varying vec3 vn;varying vec3 vc;varying float vy;void main(){gl_Position=m*vec4(p,1.);vn=n;vc=c;vy=p.y;}'));
    gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, 'precision mediump float;varying vec3 vn;varying vec3 vc;varying float vy;uniform vec3 s;uniform vec3 w;void main(){float d=max(dot(vn,s),0.);float k=.46+.16*max(vn.y,0.)+.5*d;gl_FragColor=vec4(min(vc*k*mix(vec3(1.),w,d),1.),1.);}'));
    gl.linkProgram(prog); gl.useProgram(prog); loc = { p: gl.getAttribLocation(prog, 'p'), n: gl.getAttribLocation(prog, 'n'), c: gl.getAttribLocation(prog, 'c'), m: gl.getUniformLocation(prog, 'm'), s: gl.getUniformLocation(prog, 's'), w: gl.getUniformLocation(prog, 'w') };
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); [['p', 0], ['n', 12], ['c', 24]].forEach(function (a) { gl.enableVertexAttribArray(loc[a[0]]); gl.vertexAttribPointer(loc[a[0]], 3, gl.FLOAT, false, 36, a[1]); }); gl.enable(gl.DEPTH_TEST);
  }
  function mesh() {
    list = E.boxes(h, spec()); if (!gl) return; var v = [], wall = hex(FACE[face][0]);
    list.forEach(function (b) { var c = b.kind === 'wall' ? wall : COL[b.kind]; if (b.room && b.room === room) c = hex('#7CC8FF'); var a = b.min, z = b.max;
      [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]].forEach(function (f) { var i = f[0], j = (i + 1) % 3, k = (i + 2) % 3, n = [0, 0, 0], q = []; n[i] = f[1]; [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].forEach(function (u) { var p = [0, 0, 0]; p[i] = f[1] > 0 ? z[i] : a[i]; p[j] = u[0] ? z[j] : a[j]; p[k] = u[1] ? z[k] : a[k]; q.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2]); }); v.push.apply(v, q); }); });
    count = v.length / 9; gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  }
  function paint() {
    if (!gl) return; var c = $('#view'), r = Math.min(window.devicePixelRatio || 1, 2), w = Math.round(c.clientWidth * r), t = Math.round(c.clientHeight * r); if (c.width !== w || c.height !== t) { c.width = w; c.height = t; }
    gl.viewport(0, 0, w, t); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(loc.m, false, new Float32Array(E.matrix(cam, w / t))); gl.uniform3fv(loc.s, E.sun(hour)); var low = Math.abs(hour - 12) / 6; gl.uniform3f(loc.w, 1.05, 1.02 - low * 0.12, 1 - low * 0.3); gl.drawArrays(gl.TRIANGLES, 0, count);
  }
  function step() { // glides to where the view should be, then stops drawing
    raf = 0; var k = still ? 1 : 0.18, moving = false; ['turn', 'tilt', 'far'].forEach(function (x) { var d = goal[x] - cam[x]; if (Math.abs(d) > 0.002) { cam[x] += d * k; moving = true; } else cam[x] = goal[x]; }); [0, 1, 2].forEach(function (i) { var d = goal.at[i] - cam.at[i]; if (Math.abs(d) > 0.01) { cam.at[i] += d * k; moving = true; } else cam.at[i] = goal.at[i]; });
    var up = mode === 'apart' ? 3.2 : 0, d = up - lift; if (Math.abs(d) > 0.01) { lift += d * k; if (Math.abs(up - lift) <= 0.01) lift = up; mesh(); moving = true; } paint(); if (moving) go();
  }
  function go() { if (!raf) raf = requestAnimationFrame(step); }
  function aim() { var narrow = $('#view').clientWidth < 600 ? 1.5 : 1; goal = { whole: { turn: 0.62, tilt: 0.36, far: 17.5 * narrow, at: [7, 3.2, 5] }, apart: { turn: 0.6, tilt: 0.42, far: 22 * narrow, at: [7, 5.2, 5] }, cut1: { turn: 0.25, tilt: 1.02, far: 15.5 * narrow, at: [7, 3.8, 5] }, cut0: { turn: 0.25, tilt: 1.02, far: 15.5 * narrow, at: [7, 0.6, 5] } }[mode]; }
  function set(box, items, on, fn) { var b = $(box); b.replaceChildren(); items.forEach(function (x) { var c = el('button', x[2] ? 'sw' : '', x[2] ? '' : x[1]); c.type = 'button'; c.dataset.set = x[0]; if (x[2]) { c.style.setProperty('--s', x[2]); c.setAttribute('aria-label', x[1]); c.title = x[1]; } c.setAttribute('aria-pressed', String(x[0] === on)); c.addEventListener('click', function () { fn(x[0]); }); b.appendChild(c); }); }
  var n1 = function (v) { return DK.fmt(v, v % 1 ? 1 : 0); };
  function tip() {
    var t = $('#tip'), r = A.rooms.filter(function (x) { return x.id === room; })[0]; t.replaceChildren(); if (!gl) { t.textContent = L('متصفحك لا يعرض المجسمات. جرّب متصفحاً أحدث.', 'Your browser cannot show 3D models. Try a newer one.'); return; }
    t.appendChild(el('b', '', r ? rm(room) : L('فيلا من دورين', 'A two-floor villa'))); t.appendChild(el('span', '', r ? n1(r.area) + L(' م² · ', ' m² · ') + n1(r.w) + ' × ' + n1(r.d) + L(' م', ' m') : L(n1(A.all) + ' م² على الدورين. اسحب لتدور، والمس غرفة.', n1(A.all) + ' m² on two floors. Drag to turn, tap a room.')));
  }
  function look(m) { mode = m; aim(); mesh(); draw(); go(); }
  function choose(id) { room = id; var r = h.rooms.filter(function (x) { return x.id === id; })[0]; if (r) { mode = r.floor ? 'cut1' : 'cut0'; aim(); } mesh(); draw(); go(); }
  function draw() {
    set('#views', VIEW.map(function (x) { return [x[0], L(x[1], x[2])]; }), mode, function (x) { room = null; look(x); }); set('#colors', FACE.map(function (x, i) { return [i, L(x[1], x[2]), x[0]]; }), face, function (i) { face = i; mesh(); draw(); go(); });
    $('#sun').replaceChildren(TRYOUT.stepper({ label: L('ساعة الشمس (6 إلى 18)', 'Sun’s hour (6 to 18)'), value: hour, step: 1, min: 6, max: 18, unit: '', on: function (v) { hour = v; go(); } }));
    $('#roomS').textContent = L('مساحة كل دور ' + n1(A.floor) + ' م²، محسوبة مع الجدران الخارجية وحتى منتصف الداخلية.', 'Each floor is ' + n1(A.floor) + ' m², measured with the outer walls and to the middle of the inner ones.');
    var b = $('#rooms'); b.replaceChildren(); A.rooms.forEach(function (r) { var c = el('button', '', rm(r.id)); c.type = 'button'; c.dataset.room = r.id; c.setAttribute('aria-pressed', String(r.id === room)); c.appendChild(el('small', '', n1(r.area) + L(' م² · ', ' m² · ') + (r.floor ? L('الأول', 'First') : L('الأرضي', 'Ground')))); c.addEventListener('click', function () { choose(r.id); $('#view').scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' }); }); b.appendChild(c); });
    $('#view').setAttribute('aria-label', L('مجسم الفيلا. الأسهم للدوران، و + و − للتقريب.', 'The villa’s model. Arrows to turn, + and − to zoom.')); [['left', 'أدر يساراً', 'Turn left'], ['right', 'أدر يميناً', 'Turn right'], ['in', 'قرّب', 'Zoom in'], ['out', 'أبعد', 'Zoom out']].forEach(function (x) { document.querySelector('[data-move="' + x[0] + '"]').setAttribute('aria-label', L(x[1], x[2])); }); tip();
  }
  function move(k) { if (k === 'left') goal.turn -= 0.5; if (k === 'right') goal.turn += 0.5; if (k === 'in') goal.far = Math.max(9, goal.far * 0.8); if (k === 'out') goal.far = Math.min(48, goal.far * 1.25); if (k === 'up') goal.tilt = Math.min(1.45, goal.tilt + 0.15); if (k === 'down') goal.tilt = Math.max(0.08, goal.tilt - 0.15); go(); }
  function start() { mode = 'whole'; face = 0; hour = 9; room = null; lift = 0; aim(); cam = { turn: goal.turn - 0.9, tilt: 0.2, far: goal.far * 1.25, at: goal.at.slice() }; }
  DK.init(P, D); setup(); start(); mesh(); draw(); go();
  var c = $('#view'), down = null; c.addEventListener('pointerdown', function (e) { down = { x: e.clientX, y: e.clientY, far: 0 }; c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', function (e) { if (!down) return; var dx = e.clientX - down.x, dy = e.clientY - down.y; down.x = e.clientX; down.y = e.clientY; down.far += Math.abs(dx) + Math.abs(dy); goal.turn = cam.turn = cam.turn - dx * 0.009; if (e.pointerType === 'mouse') goal.tilt = cam.tilt = Math.max(0.08, Math.min(1.45, cam.tilt + dy * 0.007)); go(); });
  c.addEventListener('pointerup', function (e) { if (down && down.far < 8) { var b = c.getBoundingClientRect(), r = E.ray(cam, b.width / b.height, (e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), id = E.roomAt(h, E.pick(list, r)); if (id) choose(id); } down = null; }); c.addEventListener('pointercancel', function () { down = null; });
  c.addEventListener('keydown', function (e) { var k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', '+': 'in', '=': 'in', '-': 'out' }[e.key]; if (k) { e.preventDefault(); move(k); } });
  document.querySelectorAll('[data-move]').forEach(function (b) { b.addEventListener('click', function () { move(b.dataset.move); }); }); window.addEventListener('resize', go); $('#reset').addEventListener('click', function () { start(); mesh(); draw(); go(); }); document.addEventListener('dk:lang', draw);
})();
