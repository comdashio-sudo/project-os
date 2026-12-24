{
const E = window.ReportEngine, SAMPLES = window.ReportSamples, LIMIT = 100;
const P = { slug: 'report-factory', name: { ar: 'مصنع التقارير', en: 'Report Factory' }, tagline: { ar: 'من الجدول إلى تقرير إداري جاهز', en: 'From a table to a finished management report' }, status: 'trial',
  full: { ar: ['تصدير PDF بصفحات A4 جاهزة للطباعة', 'تصدير Word قابل للتعديل', 'تصدير جداول التقرير والبيانات إلى Excel', 'حفظ القوالب وبيانات شركتك', 'ملفاتك كاملة بلا حد الـ100 صف'],
    en: ['PDF export on print-ready A4 pages', 'Editable Word export', 'Report tables and data to Excel', 'Saved templates and company details', 'Your whole file, no 100-row limit'] } };
const D = {
  ar: { h1: 'لا تكتب التقرير الشهري من الصفر بعد اليوم', lead: 'ارفع جدول Excel أو الصقه، فيقرأ «مصنع التقارير» أعمدتك ويكتب تقريراً إدارياً بصفحات A4: ملخص تنفيذي، أرقام رئيسية، رسوم وجداول، نتائج وتوصيات، وملاحظات على جودة البيانات. بالعربي أو الإنجليزي، وتعدّل أي فقرة بيدك قبل التصدير.',
    c1: 'يفهم أعمدتك تلقائياً', c2: 'يكتب النص من أرقامك لا من قالب', c3: 'صفحات A4 تعدّلها مباشرة', c4: 'عربي وإنجليزي',
    srcTitle: 'بياناتك', sampleAria: 'أمثلة جاهزة', sExp: 'مصروفات شركة', sSales: 'مبيعات متجر', sProg: 'مهام مشروع',
    drop: 'ارفع ملف Excel أو CSV', dropSub: 'أو اسحبه هنا · التجربة حتى 100 صف', dropAria: 'ارفع ملف Excel أو CSV',
    pasteLabel: 'الصق خلايا من Excel', pastePh: 'أو انسخ الجدول من Excel مع العناوين والصقه هنا…', pasteGo: 'حوّله إلى تقرير',
    toolsAria: 'إعدادات التقرير', typeL: 'نوع التقرير', tSales: 'مبيعات شهري', tExp: 'مصروفات', tProg: 'سير العمل والإنجاز', tSum: 'ملخص عام', sug: 'مقترح',
    toneL: 'الأسلوب', concise: 'مختصر', detailed: 'مفصّل', docLang: 'لغة التقرير', asOf: 'تاريخ التقرير',
    xPdf: 'PDF', xWord: 'Word', xXlsx: 'Excel', xTpl: 'احفظ كقالب', gPdf: 'تصدير PDF', gWord: 'تصدير Word', gXlsx: 'تصدير Excel', gTpl: 'حفظ القالب وبيانات الشركة',
    editHint: 'انقر أي فقرة في التقرير لتعديلها', reset: 'أعد النص الآلي', resetDone: 'أُعيد النص كما كتبه المصنع',
    colTitle: 'فهمت أعمدتك هكذا', colSub: 'إن أخطأتُ في عمود، غيّر معناه وسيُعاد التقرير فوراً.', canTitle: 'ما لا تكشفه هذه البيانات',
    howTitle: 'كيف يعمل', h1t: '1. جدولك', h1d: 'ارفع Excel أو CSV أو الصق الخلايا كما هي من الشيت.', h2t: '2. فهم الأعمدة', h2d: 'يتعرف على التاريخ والمبالغ والبنود والحالة والمواعيد، ويقترح نوع التقرير.', h3t: '3. الكتابة', h3d: 'يحسب الاتجاه والأشهر غير المعتادة والتركّز والتأخير، ويكتبها جملاً بأرقامها.', h4t: '4. المراجعة والتصدير', h4d: 'عدّل أي فقرة، ثم صدّر PDF أو Word أو Excel في النسخة الكاملة.',
    kinds: { none: 'لا يُستخدم', date: 'التاريخ (للأشهر)', amount: 'المبلغ الرئيسي', category: 'البند / التصنيف', party: 'الجهة / العميل / القناة', qty: 'الكمية', budget: 'الميزانية / المستهدف', task: 'اسم المهمة', owner: 'المسؤول', status: 'الحالة', progress: 'نسبة الإنجاز', start: 'تاريخ البدء', due: 'تاريخ الاستحقاق' },
    types: { date: 'تاريخ', number: 'أرقام', percent: 'نسب', category: 'فئات', text: 'نص' }, colAria: 'معنى العمود', example: 'مثال',
    pages: n => n === 1 ? 'صفحة A4 واحدة' : n === 2 ? 'صفحتان بمقاس A4' : n + ' صفحات A4', vals: n => n + ' قيمة', nowSample: (c, n) => 'تعرض الآن مثالاً: ' + c + ' · ' + n, nowOwn: (f, n) => 'ملفك: ' + f + ' · ' + n, rowsN: n => n + ' صفاً',
    pasted: 'الخلايا الملصقة', pasteEmpty: 'الصق جدولاً فيه صف عناوين وصفّان على الأقل.', fileEmpty: 'لم أجد جدولاً في هذا الملف.', needAmount: 'يحتاج هذا النوع عموداً للمبالغ', needProg: 'يحتاج هذا النوع عمود حالة أو نسبة إنجاز',
    company: 'اسم شركتك', prepared: 'الإدارة المالية', preparedP: 'مكتب إدارة المشاريع', prepL: 'إعداد', dateL: 'تاريخ الإصدار', internal: 'للاستخدام الداخلي', pageOf: (a, b) => 'صفحة ' + a + ' من ' + b, madeBy: 'مصنع التقارير · DASHIO',
    tplName: 'اسم القالب', tplSaved: 'حُفظ القالب', printTrial: 'الطباعة وحفظ PDF من مزايا النسخة الكاملة لمصنع التقارير.' },
  en: { h1: 'Stop writing the monthly report from scratch', lead: 'Upload or paste an Excel table. Report Factory reads your columns and writes a management report on A4 pages: executive summary, key figures, charts and tables, findings, recommendations and data-quality notes. In Arabic or English, and you can edit any paragraph before you export.',
    c1: 'Understands your columns', c2: 'Writes from your numbers, not a template', c3: 'A4 pages you edit in place', c4: 'Arabic and English',
    srcTitle: 'Your data', sampleAria: 'Ready examples', sExp: 'Company expenses', sSales: 'Store sales', sProg: 'Project tasks',
    drop: 'Upload an Excel or CSV file', dropSub: 'or drop it here · trial up to 100 rows', dropAria: 'Upload an Excel or CSV file',
    pasteLabel: 'Paste cells from Excel', pastePh: 'Or copy the table from Excel with its headers and paste it here…', pasteGo: 'Turn it into a report',
    toolsAria: 'Report settings', typeL: 'Report type', tSales: 'Monthly sales', tExp: 'Expenses', tProg: 'Progress', tSum: 'General summary', sug: 'Suggested',
    toneL: 'Style', concise: 'Concise', detailed: 'Detailed', docLang: 'Report language', asOf: 'Report date',
    xPdf: 'PDF', xWord: 'Word', xXlsx: 'Excel', xTpl: 'Save as template', gPdf: 'PDF export', gWord: 'Word export', gXlsx: 'Excel export', gTpl: 'Saving templates and company details',
    editHint: 'Click any paragraph in the report to edit it', reset: 'Restore generated text', resetDone: 'The generated text is back',
    colTitle: 'How I read your columns', colSub: 'If I got a column wrong, change its meaning and the report is rewritten at once.', canTitle: 'What this data cannot tell',
    howTitle: 'How it works', h1t: '1. Your table', h1d: 'Upload Excel or CSV, or paste the cells straight from the sheet.', h2t: '2. Columns understood', h2d: 'It finds dates, amounts, lines, status and due dates, and suggests the report type.', h3t: '3. Written up', h3d: 'It works out the trend, unusual months, concentration and delays, and writes them as sentences with the numbers.', h4t: '4. Review and export', h4d: 'Edit any paragraph, then export PDF, Word or Excel in the full version.',
    kinds: { none: 'Not used', date: 'Date (for months)', amount: 'Main amount', category: 'Line / category', party: 'Payee / customer / channel', qty: 'Quantity', budget: 'Budget / target', task: 'Task name', owner: 'Owner', status: 'Status', progress: 'Completion %', start: 'Start date', due: 'Due date' },
    types: { date: 'date', number: 'numbers', percent: 'percent', category: 'groups', text: 'text' }, colAria: 'Column meaning', example: 'e.g.',
    pages: n => n === 1 ? '1 A4 page' : n + ' A4 pages', vals: n => n + ' values', nowSample: (c, n) => 'Showing an example: ' + c + ' · ' + n, nowOwn: (f, n) => 'Your file: ' + f + ' · ' + n, rowsN: n => n + ' rows',
    pasted: 'Pasted cells', pasteEmpty: 'Paste a table with a header row and at least two rows.', fileEmpty: 'I could not find a table in this file.', needAmount: 'This type needs an amount column', needProg: 'This type needs a status or completion column',
    company: 'Your company name', prepared: 'Finance department', preparedP: 'Project management office', prepL: 'Prepared by', dateL: 'Issued', internal: 'Internal use', pageOf: (a, b) => 'Page ' + a + ' of ' + b, madeBy: 'Report Factory · DASHIO',
    tplName: 'Template name', tplSaved: 'Template saved', printTrial: 'Printing and saving as PDF are part of the Report Factory full version.' }
};
DK.init(P, D);

const T = (k, a, b) => DK.t(k, a, b);
const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
const esc = DK.esc;
const st = { src: 'sample', sample: 'expenses', rows: null, name: '', model: null, typeAuto: true, type: null, tone: 'concise', docLang: DK.lang, asOf: null, edits: {}, cover: {}, rep: null, f: null, pages: 0, truncated: 0 };
const draft = DK.load('draft', null);
if (draft) { if (draft.tone) st.tone = draft.tone; if (draft.cover) st.cover = draft.cover; }

function toISO(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
// A sample's report is issued today (coordinator's buyer check 2026-12-23: it showed yesterday's date). The task-list sample keeps its own date, because
// which of its tasks are late is counted from that date.
function sampleDate(key) { if (key === 'progress') return fromISO(SAMPLES[key].asOf); const today = new Date(); today.setHours(12, 0, 0, 0); return today; }
function fromISO(s) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], +m[2] - 1, +m[3], 12) : null; }

/* ---------- data in ---------- */
function loadSample(key) {
  st.src = 'sample'; st.sample = key; st.rows = SAMPLES[key].rows(st.docLang); st.name = ''; st.truncated = 0;
  st.model = E.detect(st.rows); st.typeAuto = true; st.asOf = sampleDate(key); st.edits = {}; $('#paste').value = '';
  $('#asOf').value = toISO(st.asOf); render(true);
}
function loadOwn(rows, name) {
  const clean = rows.filter(r => r && r.some(c => c !== null && c !== undefined && String(c).trim() !== ''));
  let m = E.detect(clean);
  if (m.header.length < 2 || m.rows.length < 1) { DK.toast(T('fileEmpty')); return; }
  st.truncated = 0;
  if (m.rows.length > LIMIT) { st.truncated = m.rows.length; m = E.detect(clean.slice(0, m.offset - 1 + LIMIT)); }
  st.src = 'own'; st.rows = clean; st.name = name; st.model = m; st.typeAuto = true; st.edits = {};
  st.asOf = new Date(); st.asOf.setHours(12, 0, 0, 0); $('#asOf').value = toISO(st.asOf);
  render(true);
}
DK.dropzone($('#drop'), file => DK.readFile(file).then(r => {
  const sh = r.sheets.slice().sort((a, b) => b.rows.length - a.rows.length)[0];
  if (!sh || !sh.rows.length) return DK.toast(T('fileEmpty'));
  loadOwn(sh.rows, r.name);
}, e => DK.toast(e.message)));
$('#pasteGo').addEventListener('click', () => {
  const rows = E.parsePaste($('#paste').value);
  if (rows.length < 3) return DK.toast(T('pasteEmpty'));
  loadOwn(rows, T('pasted'));
});
$$('#samples button').forEach(b => b.addEventListener('click', () => loadSample(b.dataset.s)));

/* ---------- settings ---------- */
function allowed(type, m) {
  const r = m.roles;
  if (type === 'sales' || type === 'expenses') return r.amount !== null;
  if (type === 'progress') return r.progress !== null || r.status !== null;
  return true;
}
$$('#types button').forEach(b => b.addEventListener('click', () => { if (b.disabled) return; st.type = b.dataset.v; st.typeAuto = false; render(); }));
$$('#tone button').forEach(b => b.addEventListener('click', () => { st.tone = b.dataset.v; render(); }));
$$('#dlang button').forEach(b => b.addEventListener('click', () => { if (st.docLang === b.dataset.v) return; st.docLang = b.dataset.v; if (st.src === 'sample') { const keepType = st.typeAuto ? null : st.type; st.rows = SAMPLES[st.sample].rows(st.docLang); st.model = E.detect(st.rows); if (keepType) st.type = keepType; } render(true); }));
$('#asOf').addEventListener('change', () => { const d = fromISO($('#asOf').value); if (d) { st.asOf = d; render(); } });
$('#reset').addEventListener('click', () => { const k = docKey(); Object.keys(st.edits).forEach(x => { if (x.indexOf(k + '|') === 0) delete st.edits[x]; }); render(); DK.toast(T('resetDone')); });

/* ---------- columns panel ---------- */
const KIND_ORDER = ['none', 'date', 'amount', 'category', 'party', 'qty', 'budget', 'task', 'owner', 'status', 'progress', 'start', 'due'];
function sampleValue(ci) { const r = st.model.rows.find(r => r[ci] !== null && r[ci] !== undefined && String(r[ci]).trim() !== ''); if (!r) return '—'; const v = r[ci]; const d = typeof v === 'number' && st.model.cols[ci].type === 'date' ? DK.toDate(v) : null; return d ? toISO(d) : String(v).slice(0, 28); }
function renderCols() {
  const k = T('kinds'), ty = T('types');
  $('#cols').innerHTML = st.model.cols.map(c => {
    const id = 'col' + c.i;
    return '<div class="rf-col' + (c.kind ? ' on' : '') + '"><div class="nm"><b title="' + esc(c.name) + '">' + esc(c.name) + '</b><span class="pill ' + (c.kind ? 'good' : 'mut') + '">' + esc(ty[c.type] || c.type) + '</span></div>' +
      '<label class="sr" for="' + id + '">' + esc(T('colAria') + ': ' + c.name) + '</label><div class="field"><select id="' + id + '" data-i="' + c.i + '">' +
      KIND_ORDER.map(x => '<option value="' + x + '"' + ((c.kind || 'none') === x ? ' selected' : '') + '>' + esc(k[x]) + '</option>').join('') + '</select></div>' +
      '<small>' + esc(T('example')) + ': ' + esc(sampleValue(c.i)) + ' · ' + esc(E.count(c.filled, 'value', DK.lang)) + '</small></div>';
  }).join('');
  $$('#cols select').forEach(s => s.addEventListener('change', () => { st.model = E.setRole(st.model, +s.dataset.i, s.value === 'none' ? null : s.value); st.edits = {}; render(true); const n = document.getElementById('col' + s.dataset.i); if (n) n.focus(); }));
}

/* ---------- document blocks ---------- */
const L = (ar, en) => st.docLang === 'en' ? en : ar;
function docKey() { return st.type + '|' + st.docLang + '|' + st.tone; }
function edited(key, def) { const v = st.edits[docKey() + '|' + key]; return v === undefined ? def : v; }
function ed(key, text, tag, cls) { const v = edited(key, text); return '<' + tag + ' class="' + (cls || '') + (v !== text ? ' edited' : '') + '" contenteditable="true" spellcheck="false" data-edit="' + esc(key) + '">' + esc(v) + '</' + tag + '>'; }
function niceMax(v) { if (v <= 0) return 1; const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p; const s = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(x => x >= f - 1e-9); return s * p; }
function cmp(n, l) { const a = Math.abs(n); if (a >= 1e6) return DK.fmt(n / 1e6, a >= 1e7 ? 0 : 1) + (l === 'en' ? 'M' : ' مليون'); if (a >= 1e3) return DK.fmt(n / 1e3, a >= 1e4 ? 0 : 1) + (l === 'en' ? 'K' : ' ألف'); return DK.fmt(n); }
function colSvg(b, W, l) {
  const H = 200, pT = 20, pB = 26, pS = 50, pE = 6, rtl = l === 'ar', n = b.values.length;
  const mx = niceMax(Math.max.apply(null, b.values.concat([1]))), lo = Math.min.apply(null, b.values.concat([0])), mn = lo < 0 ? -niceMax(-lo) : 0;
  const Y = v => pT + (mx - v) * (H - pT - pB) / ((mx - mn) || 1), iw = W - pS - pE, bw = iw / Math.max(n, 1);
  const X = i => { const x0 = pS + i * bw; return rtl ? W - x0 - bw : x0; };
  const x1 = rtl ? pE : pS, x2 = rtl ? W - pS : W - pE;
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" direction="ltr" role="img" aria-label="' + esc(b.aria || '') + '">';
  for (let k = 0; k <= 4; k++) { const v = mn + (mx - mn) * k / 4, y = Y(v).toFixed(1); s += '<line x1="' + x1 + '" x2="' + x2 + '" y1="' + y + '" y2="' + y + '" stroke="' + (v === 0 ? '#b9c8d6' : '#e6edf3') + '" stroke-width="1"/><text x="' + (rtl ? W - 2 : pS - 6) + '" y="' + (+y + 4) + '" text-anchor="end">' + esc(cmp(v, l)) + '</text>'; }
  const step = Math.max(1, Math.ceil(30 / bw));
  b.values.forEach((v, i) => {
    const t = b.tones[i], x = X(i) + bw * 0.17, w = bw * 0.66, y = Y(Math.max(v, 0)), h = Math.max(1, Math.abs(Y(v) - Y(0)));
    const fill = t === 'bad' ? '#d9534a' : t === 'on' ? '#2ED3C6' : '#123A63';
    s += '<rect x="' + x.toFixed(1) + '" y="' + (v < 0 ? Y(0) : y).toFixed(1) + '" width="' + w.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" fill="' + fill + '"/>';
    if (t) s += '<text class="v" x="' + (x + w / 2).toFixed(1) + '" y="' + (y - 5).toFixed(1) + '" text-anchor="middle">' + esc(cmp(v, l)) + '</text>';
    if (i % step === 0) s += '<text x="' + (x + w / 2).toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle">' + esc(b.labels[i]) + '</text>';
  });
  if (b.avg) { const ya = Y(b.avg).toFixed(1); s += '<line x1="' + x1 + '" x2="' + x2 + '" y1="' + ya + '" y2="' + ya + '" stroke="#0B1A2E" stroke-width="1.2" stroke-dasharray="5 4" opacity=".7"/>'; }
  return s + '</svg>';
}
const STACK_C = { on: '#2ED3C6', mid: '#123A63', bad: '#d9534a', mut: '#c5d2de', warn: '#e0a93b' };
function renderHead(b, no) { return '<h2 class="rf-h"><span class="no">' + String(no).padStart(2, '0') + '</span><span>' + esc(b.text) + '</span></h2>'; }
function blockShell(b) {
  // returns [html of the container, selector of where items go]
  if (b.kind === 'table') {
    const th = b.head.map((h, i) => '<th' + (b.num[i] ? ' class="n"' : '') + '>' + esc(h) + '</th>').join('');
    return '<div class="scroll rf-tw"><table class="rf-t"><thead><tr>' + th + '</tr></thead><tbody></tbody></table></div>';
  }
  if (b.kind === 'list') return '<ul class="rf-l' + (b.numbered ? ' num' : '') + (b.small ? ' small' : '') + '"></ul>';
  return '';
}
function tableRow(b, i) {
  if (i === b.rows.length) return '<tr class="tot">' + b.foot.map((c, k) => '<td' + (b.num[k] ? ' class="n"' : '') + '>' + esc(c) + '</td>').join('') + '</tr>';
  const r = b.rows[i], cls = [(b.tones && b.tones[i]) || '', b.mark && b.mark[i] ? 'mark' : ''].join(' ').trim();
  return '<tr' + (cls ? ' class="' + cls + '"' : '') + '>' + r.map((c, k) => '<td' + (b.num[k] ? ' class="n"' : '') + '>' + esc(c) + '</td>').join('') + '</tr>';
}
function listItem(b, i) { const it = b.items[i]; return ed(b.id + ':' + it.id, it.text, 'li', it.tone || ''); }
function renderBlock(b) {
  if (b.kind === 'p') return ed(b.id, b.text, 'p', 'rf-p' + (b.lead ? ' lead' : '') + (b.small ? ' small' : ''));
  if (b.kind === 'kpis') return '<div class="rf-kpis">' + b.items.map(k => '<div class="rf-k ' + (k.tone || '') + '"><span>' + esc(k.label) + '</span><b>' + esc(k.value) + '</b>' + (k.note ? '<small>' + esc(k.note) + '</small>' : '') + '</div>').join('') + '</div>';
  if (b.kind === 'columns') return '<figure class="rf-fig"><div class="rf-chart" data-chart="' + esc(b.id) + '">' + colSvg(b, 682, st.docLang) + '</div><figcaption>' + esc(b.caption || '') + (b.avgLabel ? ' · ' + esc(b.avgLabel) : '') + '</figcaption></figure>';
  if (b.kind === 'hbars') { const mx = b.max || Math.max.apply(null, b.items.map(x => Math.abs(x.value)).concat([1])); return '<div class="rf-hb">' + b.items.map(x => '<div class="r ' + (x.tone || '') + '"><span class="lb" title="' + esc(x.label) + '">' + esc(x.label === '—' ? L('غير مصنّف', 'Uncategorised') : x.label) + '</span><span class="tr"><i style="width:' + Math.max(1, Math.abs(x.value) / mx * 100).toFixed(1) + '%"></i></span><span class="vl">' + esc(x.text) + '</span></div>').join('') + '</div>'; }
  if (b.kind === 'stack') return '<div class="rf-stack"><div class="bar">' + b.parts.map(p => '<i style="width:' + (p.value / b.total * 100).toFixed(2) + '%;background:' + STACK_C[p.tone] + '" title="' + esc(p.label) + '"></i>').join('') + '</div><ul>' + b.parts.map(p => '<li><i style="background:' + STACK_C[p.tone] + '"></i>' + esc(p.label) + ' <b>' + p.value + '</b></li>').join('') + '</ul></div>';
  if (b.kind === 'tnote') return '<p class="rf-tn">' + esc(b.text) + '</p>';
  return '';
}
function coverHtml(rep) {
  const s = SAMPLES[st.sample], own = st.src === 'own';
  const company = st.cover.company || (own ? T('company') : (s.company[st.docLang] || s.company.ar));
  const prepDef = st.type === 'progress' ? L('مكتب إدارة المشاريع', 'Project management office') : L('الإدارة المالية', 'Finance department');
  const prep = st.cover.prepared || prepDef;
  const sub = st.src === 'sample' && st.type === 'progress' && s.project ? s.project[st.docLang] + ' · ' + rep.subtitle : rep.subtitle;
  const initial = (company.trim().replace(/^(شركة|مؤسسة|متجر|مكتب)\s+/, '').charAt(0) || 'D').toUpperCase();
  return '<header class="rf-cover"><div class="rf-co"><span class="rf-logo" aria-hidden="true">' + esc(initial) + '</span><span class="nm" contenteditable="true" spellcheck="false" data-cover="company">' + esc(company) + '</span><span class="tag">' + esc(L('للاستخدام الداخلي', 'Internal use')) + '</span></div>' +
    ed('cover:title', rep.title, 'h1', '') + ed('cover:sub', sub, 'p', 'st') +
    '<div class="rf-meta"><span>' + esc(L('تاريخ الإصدار', 'Issued')) + ': <b>' + esc(E.dateText(st.asOf, st.docLang)) + '</b></span><span>' + esc(L('إعداد', 'Prepared by')) + ': <b contenteditable="true" spellcheck="false" data-cover="prepared">' + esc(prep) + '</b></span></div></header>';
}

/* ---------- pagination into A4 pages ---------- */
const BODY_H = 1063;
function frag(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
function paginate(rep) {
  const M = $('#measure'); M.innerHTML = ''; M.dir = rep.lang === 'ar' ? 'rtl' : 'ltr'; M.lang = rep.lang; M.className = 'rf-measure rf-doc';
  const pages = []; let body;
  const newPage = () => { const pg = frag('<article class="rf-page"><div class="rf-body"></div></article>'); M.appendChild(pg); body = pg.firstChild; pages.push(pg); };
  const over = () => body.scrollHeight > BODY_H + 0.5;
  newPage(); body.appendChild(frag(coverHtml(rep)));
  let no = 0, head = null;
  const blocks = [];
  rep.blocks.forEach(b => { blocks.push(b); if (b.kind === 'table' && b.note) blocks.push({ id: b.id + '-n', kind: 'tnote', text: b.note }); });
  const takeHead = () => { if (head && head.parentNode === body && body.lastElementChild === head) { body.removeChild(head); return head; } return null; };
  blocks.forEach(b => {
    if (b.kind === 'h') { no++; head = frag(renderHead(b, no)); body.appendChild(head); if (over()) { body.removeChild(head); newPage(); body.appendChild(head); } return; }
    if (b.kind !== 'table' && b.kind !== 'list') {
      const node = frag(renderBlock(b)); body.appendChild(node);
      if (over() && body.children.length > 1) { body.removeChild(node); const h = takeHead(); newPage(); if (h) body.appendChild(h); body.appendChild(node); }
      head = null; return;
    }
    const total = b.kind === 'table' ? b.rows.length + (b.foot ? 1 : 0) : b.items.length;
    let i = 0, first = true;
    while (i < total) {
      const shell = frag(blockShell(b)); body.appendChild(shell);
      const host = b.kind === 'table' ? shell.querySelector('tbody') : shell;
      let added = 0;
      while (i < total) {
        const row = frag(b.kind === 'table' ? '<table><tbody>' + tableRow(b, i) + '</tbody></table>' : '<ul>' + listItem(b, i) + '</ul>');
        const el = b.kind === 'table' ? row.querySelector('tr') : row.firstChild;
        host.appendChild(el);
        if (over()) { host.removeChild(el); break; }
        i++; added++;
      }
      const tooFew = first && i < total && added < Math.min(3, total);
      if ((added === 0 || tooFew) && body.children.length > 1) {
        body.removeChild(shell); i -= added; const h = first ? takeHead() : null; newPage(); if (h) body.appendChild(h); continue;
      }
      if (added === 0) { i++; } // a single item taller than a page: let it overflow rather than loop
      first = false;
      if (i < total) newPage();
    }
    head = null;
  });
  return pages;
}
let renderTimer = null;
function mount(pages) {
  const doc = $('#doc'); doc.innerHTML = ''; doc.dir = st.docLang === 'ar' ? 'rtl' : 'ltr'; doc.lang = st.docLang;
  const company = companyName();
  pages.forEach((pg, i) => {
    pg.appendChild(frag('<footer class="rf-pfoot"><span><b>' + esc(company) + '</b> · ' + esc(edited('cover:title', st.rep.title)) + '</span><span>' + esc(L('صفحة ' + (i + 1) + ' من ' + pages.length, 'Page ' + (i + 1) + ' of ' + pages.length)) + ' · ' + esc(L('مصنع التقارير · DASHIO', 'Report Factory · DASHIO')) + '</span></footer>'));
    const box = document.createElement('div'); box.className = 'rf-pagebox'; box.appendChild(pg); doc.appendChild(box);
  });
  fit();
  wireEdits();
}
function fit() {
  const doc = $('#doc'), W = doc.clientWidth;
  const fluid = W < 640; doc.classList.toggle('fluid', fluid);
  const s = Math.min(1, W / 794);
  $$('#doc .rf-pagebox').forEach(box => { if (fluid) { box.style.width = ''; box.style.height = ''; box.firstChild.style.transform = ''; } else { box.style.width = (794 * s) + 'px'; box.style.height = (1123 * s) + 'px'; box.firstChild.style.transform = 'scale(' + s + ')'; } });
  $$('#doc .rf-chart').forEach(c => { const b = st.rep.blocks.find(x => x.id === c.dataset.chart); if (!b) return; const w = fluid ? Math.max(260, c.clientWidth) : 682; if (c._w !== w) { c.innerHTML = colSvg(b, w, st.docLang); c._w = w; } });
}
function wireEdits() {
  $$('#doc [data-edit]').forEach(el => {
    el.addEventListener('input', () => { st.edits[docKey() + '|' + el.dataset.edit] = el.innerText.replace(/\n+$/, ''); el.classList.add('edited'); $('#reset').hidden = false; });
    el.addEventListener('blur', () => { clearTimeout(renderTimer); renderTimer = setTimeout(() => { if (!$('#doc').contains(document.activeElement) || !document.activeElement.isContentEditable) layout(); }, 120); });
    el.addEventListener('keydown', e => { if (e.key === 'Escape') el.blur(); });
  });
  $$('#doc [data-cover]').forEach(el => {
    el.addEventListener('input', () => { st.cover[el.dataset.cover] = el.innerText.trim(); saveDraft(); });
    el.addEventListener('blur', () => { setTimeout(() => { if (!document.activeElement || !document.activeElement.isContentEditable) layout(); }, 120); });
    el.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); el.blur(); } });
  });
}
function layout() {
  const pages = paginate(st.rep); st.pages = pages.length; mount(pages);
  $('#pageCount').textContent = T('pages', st.pages);
  $('#reset').hidden = !Object.keys(st.edits).some(k => k.indexOf(docKey() + '|') === 0);
  const rd = E.reading(st.f, DK.lang, { pages: st.pages });
  DK.analyst($('#ai'), { summary: rd.summary, insights: rd.insights });
  $('#cannot').innerHTML = rd.cannot.map(c => '<li>' + esc(c) + '</li>').join('');
}

/* ---------- render ---------- */
function render(modelChanged) {
  const m = st.model, sg = E.suggest(m);
  if (st.typeAuto || !allowed(st.type, m)) { st.type = sg.type; st.typeAuto = true; }
  $$('#types button').forEach(b => {
    const ok = allowed(b.dataset.v, m); b.disabled = !ok; b.setAttribute('aria-pressed', String(b.dataset.v === st.type));
    b.title = ok ? '' : T(b.dataset.v === 'progress' ? 'needProg' : 'needAmount');
    let tag = b.querySelector('.sug'); if (b.dataset.v === sg.type) { if (!tag) { tag = document.createElement('span'); tag.className = 'sug'; b.appendChild(tag); } tag.textContent = T('sug'); } else if (tag) tag.remove();
  });
  $$('#tone button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === st.tone)));
  $$('#dlang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === st.docLang)));
  $$('#samples button').forEach(b => b.setAttribute('aria-pressed', String(st.src === 'sample' && b.dataset.s === st.sample)));
  $('#sampleBadge').hidden = st.src !== 'sample';
  $('#why').textContent = sg.why[DK.lang];
  const n = m.rows.length;
  $('#now').innerHTML = '<span>' + esc(st.src === 'sample' ? T('nowSample', SAMPLES[st.sample].company[DK.lang], T('rowsN', n)) : T('nowOwn', st.name, T('rowsN', n))) + '</span>' + (st.truncated ? '<span class="pill warn">' + esc(DK.t('ownLimit', LIMIT)) + '</span>' : '');
  if (modelChanged !== false) renderCols();
  st.f = E.compute(m, st.type, { asOf: st.asOf });
  st.rep = E.write(st.f, { lang: st.docLang, tone: st.tone });
  layout();
  saveDraft();
}
function saveDraft() { DK.save('draft', { tone: st.tone, cover: st.cover }); }

/* ---------- full version: export and templates (locked in the trial) ---------- */
function blocksForExport() {
  const rep = st.rep, out = [];
  rep.blocks.forEach(b => {
    if (b.kind === 'p') out.push({ k: 'p', t: edited(b.id, b.text), small: b.small });
    else if (b.kind === 'h') out.push({ k: 'h', t: b.text });
    else if (b.kind === 'list') out.push({ k: 'list', num: b.numbered, items: b.items.map(it => edited(b.id + ':' + it.id, it.text)) });
    else if (b.kind === 'kpis') out.push({ k: 'table', head: [L('المؤشر', 'Figure'), L('القيمة', 'Value')], rows: b.items.map(x => [x.label, x.value + (x.note ? ' (' + x.note + ')' : '')]) });
    else if (b.kind === 'table') out.push({ k: 'table', head: b.head, rows: b.rows.concat(b.foot ? [b.foot] : []) });
    else if (b.kind === 'hbars') out.push({ k: 'table', head: [L('البند', 'Line'), L('القيمة', 'Value')], rows: b.items.map(x => [x.label, x.text]) });
    else if (b.kind === 'columns') out.push({ k: 'table', head: [L('الشهر', 'Month'), L('القيمة', 'Value')], rows: b.labels.map((x, i) => [x, DK.fmt(b.values[i])]) });
    else if (b.kind === 'stack') out.push({ k: 'table', head: [L('الحالة', 'Status'), L('العدد', 'Count')], rows: b.parts.map(p => [p.label, String(p.value)]) });
  });
  return out;
}
function companyName() { return st.cover.company || (st.src === 'own' ? T('company') : SAMPLES[st.sample].company[st.docLang]); }
function fileBase() { return (edited('cover:title', st.rep.title) || 'report').replace(/[\\/:*?"<>|]+/g, ' ').trim(); }
function exportWord() {
  const rtl = st.docLang === 'ar', a = rtl ? 'right' : 'left';
  const cell = 'border:1px solid #cfd9e3;padding:5px 8px;text-align:' + a + ';';
  let h = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>' + esc(fileBase()) + '</title></head><body dir="' + (rtl ? 'rtl' : 'ltr') + '" style="font-family:Arial,Tahoma,sans-serif;font-size:11pt;color:#0B1A2E">';
  h += '<p style="color:#566b82">' + esc(companyName()) + '</p><h1 style="font-size:20pt;color:#0B1A2E">' + esc(edited('cover:title', st.rep.title)) + '</h1><p style="color:#123A63">' + esc(edited('cover:sub', st.rep.subtitle)) + ' · ' + esc(E.dateText(st.asOf, st.docLang)) + '</p>';
  blocksForExport().forEach(x => {
    if (x.k === 'h') h += '<h2 style="font-size:13pt;color:#123A63;border-bottom:1px solid #cfd9e3">' + esc(x.t) + '</h2>';
    else if (x.k === 'p') h += '<p style="' + (x.small ? 'font-size:9pt;color:#566b82' : '') + '">' + esc(x.t) + '</p>';
    else if (x.k === 'list') h += '<' + (x.num ? 'ol' : 'ul') + '>' + x.items.map(t => '<li>' + esc(t) + '</li>').join('') + '</' + (x.num ? 'ol' : 'ul') + '>';
    else h += '<table style="border-collapse:collapse;width:100%;margin:6pt 0"><tr>' + x.head.map(c => '<th style="' + cell + 'background:#123A63;color:#fff">' + esc(c) + '</th>').join('') + '</tr>' + x.rows.map(r => '<tr>' + r.map(c => '<td style="' + cell + '">' + esc(c) + '</td>').join('') + '</tr>').join('') + '</table>';
  });
  h += '</body></html>';
  DK.downloadBlob(fileBase() + '.doc', new Blob(['\ufeff', h], { type: 'application/msword' }));
}
function exportXlsx() {
  const sheets = [], first = [[edited('cover:title', st.rep.title)], [companyName()], [edited('cover:sub', st.rep.subtitle)], [E.dateText(st.asOf, st.docLang)], []];
  const used = {}; let lastH = L('المؤشرات', 'Key figures');
  blocksForExport().forEach(x => {
    if (x.k === 'h') { first.push([], [x.t]); lastH = x.t; }
    else if (x.k === 'p') first.push([x.t]);
    else if (x.k === 'list') x.items.forEach((t, i) => first.push([(x.num ? (i + 1) + '. ' : '• ') + t]));
    else { let nm = (used[lastH.slice(0, 28)] && lastH === L('الملخص التنفيذي', 'Executive summary') ? L('المؤشرات', 'Key figures') : lastH).replace(/[\\/?*\[\]:]/g, ' ').slice(0, 28);
      if (lastH === L('الملخص التنفيذي', 'Executive summary')) nm = L('المؤشرات', 'Key figures'); while (used[nm]) nm = nm.slice(0, 26) + '_' + Object.keys(used).length; used[nm] = 1; sheets.push({ name: nm, rows: [x.head].concat(x.rows) }); }
  });
  sheets.unshift({ name: L('التقرير', 'Report'), rows: first });
  sheets.push({ name: L('البيانات', 'Data'), rows: [st.model.header].concat(st.model.rows) });
  DK.exportXlsx(fileBase() + '.xlsx', sheets);
}
function printNow() {
  const root = document.createElement('div'); root.className = 'rf-printroot rf-doc'; root.dir = st.docLang === 'ar' ? 'rtl' : 'ltr';
  if (DK.entitled()) { const doc = $('#doc'); const wasFluid = doc.classList.contains('fluid'); doc.classList.remove('fluid'); $$('#doc .rf-page').forEach(p => { const c = p.cloneNode(true); c.style.transform = ''; c.querySelectorAll('.rf-chart').forEach(ch => { const b = st.rep.blocks.find(x => x.id === ch.dataset.chart); if (b) ch.innerHTML = colSvg(b, 682, st.docLang); }); root.appendChild(c); }); if (wasFluid) doc.classList.add('fluid'); }
  else root.innerHTML = '<div class="rf-printmsg">' + esc(T('printTrial')) + '</div>';
  document.body.appendChild(root);
  return root;
}
let printRoot = null;
window.addEventListener('beforeprint', () => { if (!printRoot) printRoot = printNow(); });
window.addEventListener('afterprint', () => { if (printRoot) { printRoot.remove(); printRoot = null; } });
$('#xPdf').addEventListener('click', () => { if (DK.gate('gPdf')) window.print(); });
$('#xWord').addEventListener('click', () => { if (DK.gate('gWord')) exportWord(); });
$('#xXlsx').addEventListener('click', () => { if (DK.gate('gXlsx')) exportXlsx(); });
$('#xTpl').addEventListener('click', () => {
  if (!DK.gate('gTpl')) return;
  const name = window.prompt(T('tplName'), st.cover.company || ''); if (!name) return;
  const list = DK.load('templates', []); list.push({ name: name, at: toISO(new Date()), company: st.cover.company || '', prepared: st.cover.prepared || '', type: st.type, tone: st.tone, lang: st.docLang });
  DK.save('templates', list.slice(-20)); DK.toast(T('tplSaved'));
});

/* ---------- language, resize, start ---------- */
document.addEventListener('dk:lang', () => {
  st.docLang = DK.lang;
  if (st.src === 'sample') { const keep = st.typeAuto ? null : st.type; st.rows = SAMPLES[st.sample].rows(st.docLang); st.model = E.detect(st.rows); if (keep) st.type = keep; }
  render(true);
});
let rz = null, lastW = 0;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const w = $('#doc').clientWidth; if (Math.abs(w - lastW) > 4) { lastW = w; fit(); } }, 120); });
loadSample('expenses');
lastW = $('#doc').clientWidth;
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => layout());
window.RF = { st: st, render: render, layout: layout };
}
