{
const P = { slug: 'deck-builder', name: { ar: 'منشئ العروض التقديمية', en: 'Deck Builder' }, tagline: { ar: 'من ملاحظاتك إلى PowerPoint', en: 'From your notes to PowerPoint' }, status: 'trial',
  full: { ar: ['تنزيل العرض كاملاً بكل شرائحه', 'بدون علامة مائية', 'التصاميم الأربعة: النهاري والليلي وكوارتز ورمال'],
    en: ['Download the whole deck, every slide', 'No watermark', 'All four designs: Day, Night, Quartz and Dune'] } };
const D = {
  ar: { eyebrow: 'منشئ العروض التقديمية', h1a: 'من ملاحظات متفرقة إلى عرض PowerPoint', h1b: 'مرتب في ثوانٍ', lead: 'الصق ملاحظاتك أو مخطط العرض بالعربي أو الإنجليزي، واختر نوع العرض وتصميمه، فتحصل على ملف ‎.pptx‎ قابل للتعديل: شرائح مرتبة، ومؤشرات ورسم أعمدة من أرقامك، وجدول زمني من تواريخك، وعربية من اليمين لليسار.',
    c1: 'تقرير حالة مشروع', c2: 'عرض مقترح', c3: 'ملف تعريفي', c4: 'تدريب وإحاطة داخلية',
    inTitle: 'ملاحظاتك', type: 'نوع العرض', tStatus: 'تقرير حالة', tProposal: 'عرض مقترح', tProfile: 'ملف شركة', tBriefing: 'إحاطة داخلية',
    notes: 'الملاحظات أو المخطط', notesPh: 'السطر الأول: عنوان العرض\n\nعنوان الشريحة:\n- نقطة\n- نقطة\n- نسبة الإنجاز: 64%\n- مارس 2026: اكتمال المرحلة الأولى',
    notesHint: 'سطر لكل نقطة. العنوان ينتهي بنقطتين (:) أو يبدأ بـ ##. «العنوان: الرقم» يصير مؤشراً، و«التاريخ: الحدث» يصير جدولاً زمنياً.',
    samples: 'أمثلة جاهزة', sStatus: 'تقرير حالة مشروع', sProposal: 'عرض خدمات', sProfile: 'ملف شركة (English)', sBriefing: 'إحاطة داخلية', clear: 'ابدأ من الصفر',
    company: 'اسم الشركة', date: 'التاريخ (اختياري)', datePh: 'ديسمبر 2026', deckLang: 'لغة العرض', lAuto: 'تلقائي من الملاحظات', lAr: 'العربية (من اليمين)', lEn: 'English (left to right)',
    logo: 'الشعار (اختياري)', logoBtn: 'ارفع الشعار', logoDel: 'احذف', theme: 'التصميم', fullTag: 'النسخة الكاملة',
    preview: 'المعاينة', prev: 'السابقة', next: 'التالية', slideOf: (a, b) => 'شريحة ' + a + ' من ' + b, inFull: 'في النسخة الكاملة',
    kinds: { title: 'غلاف', agenda: 'جدول أعمال', section: 'فاصل قسم', bullets: 'نقاط', cards: 'بطاقات', kpi: 'مؤشرات', chart: 'رسم بياني', nchart: 'رسم بياني', timeline: 'جدول زمني', gap: 'تفسير الفجوة', table: 'جدول', photos: 'صور', steps: 'خطوات تالية', closing: 'ختام' },
    picsT: 'صور (اختياري)', picBtn: 'أضف صوراً', picLim: 'JPG أو PNG، حتى 5 ميجابايت للصورة، وحتى 12 صورة. الأولى تظهر على الغلاف، و«قبل/بعد» تظهران متجاورتين.', capPh: 'تعليق الصورة', roleNone: 'صورة', roleBefore: 'قبل', roleAfter: 'بعد', picBad: 'تجاوزت حد الصور: JPG أو PNG حتى 5 ميجابايت، و12 صورة كحد أقصى.',
    dataT: 'ملف بيانات Excel أو CSV (اختياري)', dataBtn: 'ارفع ملف البيانات', dataSample: 'جرّب ملف التقدم التجريبي', dataLim: 'xlsx أو csv حتى 2 ميجابايت. كل ورقة بأرقام تصير رسماً بيانياً حقيقياً قابلاً للتعديل في PowerPoint، والأوراق النصية تصير جدولاً.', dataBad: 'ارفع ملف xlsx أو csv أصغر من 2 ميجابايت.', dataOk: (n, k) => n + ': ' + (k === 1 ? 'ورقة واحدة' : k === 2 ? 'ورقتان' : k + (k <= 10 ? ' أوراق' : ' ورقة')), sampleCleared: 'مسحت ملاحظات المثال: العرض الآن من ملفك. أضف ملاحظاتك للقرار والأسباب.', dataSampleName: 'ملف التقدم التجريبي', dataFaulty: 'جرّب ملفاً فيه خطأ', dataFaultyName: 'الملف التجريبي وفيه رقم خاطئ', prevBtn: 'أضف ملف الشهر الماضي', prevLim: 'اختياري: نفس الملف بأرقام الشهر الماضي، فيضيف العرض شريحة «ما تغيّر منذ التقرير السابق».', prevOk: (n) => 'الشهر الماضي: ' + n,
    privacy: 'الشعار والصور والملف تبقى في متصفحك ولا تُرفع إلى أي خادم.',
    fixesT: 'أضف إلى ملاحظاتك:', fixAdd: (n) => 'قسم ' + n, fixDone: 'أضفت القالب في آخر ملاحظاتك، عدّل أرقامه ونصه',
    dlTitle: 'نزّل العرض', kSlides: 'شرائح', kVisual: 'شرائح مرئية', kVisualSub: 'مؤشرات ورسوم وجدول زمني', kTrial: 'في التجربة', kTrialSub: 'بعلامة مائية',
    dlTrial: (n) => 'نزّل التجربة: أول ' + n + ' شرائح بعلامة مائية', dlFull: 'نزّل العرض كاملاً بدون علامة مائية',
    w1: 'ملف PowerPoint ‎(.pptx)‎ بنص حقيقي قابل للتعديل، وعنوان كل شريحة في مكانه.', w2: 'الرسوم البيانية والجداول حقيقية: «تحرير البيانات» في PowerPoint يفتح أرقامك.', w3: 'الشرائح الجديدة التي تضيفها في PowerPoint تأخذ التصميم نفسه.',
    honest: 'الترتيب آلي بقواعد داخل متصفحك، وليس نموذج ذكاء اصطناعي، ولا تُرسل ملاحظاتك إلى أي جهة. راجع النص والأرقام قبل العرض.',
    trialDone: 'نُزّلت نسخة التجربة: أول 5 شرائح بعلامة مائية', fullDone: 'نُزّل العرض كاملاً', gFull: 'العرض كاملاً بدون علامة مائية', gTheme: 'هذا التصميم', gLogo: 'الشعار داخل الملف',
    themeNote: 'تجربة التصميم في المعاينة مجانية، وتنزيله من مزايا النسخة الكاملة.', logoNote: 'أخذت لون التمييز من شعارك وتحققت من وضوح النص عليه.', logoNoColor: 'شعارك بلا لون واضح، فأبقيت لون التصميم.', logoBad: 'ارفع صورة PNG أو JPG أصغر من 2 ميجابايت.', building: 'يجهّز الملف…',
    howT: 'كيف يعمل', h1t: 'الصق ملاحظاتك', h1d: 'كما هي: عناوين ونقاط وأرقام وتواريخ، بالعربي أو الإنجليزي أو الاثنين.', h2t: 'راجع القراءة والمعاينة', h2d: 'تقول لك القراءة ما رتّبته وما ينقص العرض، وكل تعديل في الملاحظات يظهر فوراً.', h3t: 'نزّل وعدّل', h3d: 'ملف PowerPoint جاهز للعرض والتعديل، بتصميم موحد وهوامش ثابتة.' },
  en: { eyebrow: 'Deck Builder', h1a: 'From scattered notes to a PowerPoint deck,', h1b: 'arranged in seconds', lead: 'Paste your notes or outline in Arabic or English, pick the kind of deck and a design, and get an editable .pptx: ordered slides, KPI cards and a bar chart from your figures, a timeline from your dates, and Arabic set right to left.',
    c1: 'Project status report', c2: 'Proposal / pitch', c3: 'Company profile', c4: 'Training and internal briefing',
    inTitle: 'Your notes', type: 'Kind of deck', tStatus: 'Status report', tProposal: 'Proposal', tProfile: 'Company profile', tBriefing: 'Briefing',
    notes: 'Notes or outline', notesPh: 'First line: the deck title\n\nSlide heading:\n- A point\n- A point\n- Progress: 64%\n- Mar 2026: Phase one complete',
    notesHint: 'One line per point. A heading ends with a colon (:) or starts with ##. “Label: value” becomes a KPI and “Date: event” becomes a timeline.',
    samples: 'Samples', sStatus: 'Status report (Arabic)', sProposal: 'Proposal (Arabic)', sProfile: 'Company profile', sBriefing: 'Briefing (Arabic)', clear: 'Start from scratch',
    company: 'Company name', date: 'Date (optional)', datePh: 'December 2026', deckLang: 'Deck language', lAuto: 'Automatic', lAr: 'Arabic (right to left)', lEn: 'English (left to right)',
    logo: 'Logo (optional)', logoBtn: 'Upload logo', logoDel: 'Remove', theme: 'Design', fullTag: 'Full version',
    preview: 'Preview', prev: 'Previous', next: 'Next', slideOf: (a, b) => 'Slide ' + a + ' of ' + b, inFull: 'Full version',
    kinds: { title: 'Cover', agenda: 'Agenda', section: 'Section', bullets: 'Bullets', cards: 'Cards', kpi: 'KPIs', chart: 'Chart', nchart: 'Chart', timeline: 'Timeline', gap: 'Gap explained', table: 'Table', photos: 'Pictures', steps: 'Next steps', closing: 'Closing' },
    picsT: 'Pictures (optional)', picBtn: 'Add pictures', picLim: 'JPG or PNG, up to 5 MB each and up to 12. The first goes on the cover; a before/after pair is shown side by side.', capPh: 'Caption', roleNone: 'Picture', roleBefore: 'Before', roleAfter: 'After', picBad: 'Over the picture limits: JPG or PNG up to 5 MB, 12 pictures at most.',
    dataT: 'Excel or CSV data file (optional)', dataBtn: 'Upload a data file', dataSample: 'Try the sample progress file', dataLim: 'xlsx or csv up to 2 MB. Each sheet of figures becomes a real chart you can edit in PowerPoint; text sheets become a table.', dataBad: 'Upload an xlsx or csv file under 2 MB.', dataOk: (n, k) => n + ': ' + (k === 1 ? 'one sheet' : k + ' sheets'), sampleCleared: 'I cleared the sample notes: the deck now comes from your file. Add your own notes for the decision and causes.', dataSampleName: 'Sample progress file', dataFaulty: 'Try a file with a mistake', dataFaultyName: 'Sample file with one wrong figure', prevBtn: 'Add last month’s file', prevLim: 'Optional: the same file with last month’s figures, so the deck adds a “What changed since the last report” slide.', prevOk: (n) => 'Last month: ' + n,
    privacy: 'Your logo, pictures and file stay in your browser and are not uploaded anywhere.',
    fixesT: 'Add to your notes:', fixAdd: (n) => n.charAt(0).toUpperCase() + n.slice(1), fixDone: 'Outline added at the end of your notes; edit its text and figures',
    dlTitle: 'Download the deck', kSlides: 'slides', kVisual: 'visual slides', kVisualSub: 'KPIs, charts, timeline', kTrial: 'in the trial', kTrialSub: 'watermarked',
    dlTrial: (n) => 'Download the trial: first ' + n + ' slides, watermarked', dlFull: 'Download the whole deck, no watermark',
    w1: 'A PowerPoint file (.pptx) with real, editable text and a proper title on every slide.', w2: 'Charts and tables are real: “Edit Data” in PowerPoint opens your numbers.', w3: 'New slides you add in PowerPoint take the same design.',
    honest: 'The arranging is automatic, rule-based and runs in your browser; it is not an AI model and your notes are not sent anywhere. Check the text and figures before you present.',
    trialDone: 'Trial downloaded: the first 5 slides, watermarked', fullDone: 'Whole deck downloaded', gFull: 'The whole deck without a watermark', gTheme: 'This design', gLogo: 'The logo inside the file',
    themeNote: 'Trying a design in the preview is free; downloading it is part of the full version.', logoNote: 'I took the accent colour from your logo and checked that text on it stays readable.', logoNoColor: 'Your logo has no clear colour, so the design colour stays.', logoBad: 'Upload a PNG or JPG under 2 MB.', building: 'Preparing the file…',
    howT: 'How it works', h1t: 'Paste your notes', h1d: 'As they are: headings, points, figures and dates, in Arabic, English or both.', h2t: 'Check the reading and preview', h2d: 'The reading says what was arranged and what the deck is missing; every edit to the notes shows at once.', h3t: 'Download and edit', h3d: 'A PowerPoint file ready to present and edit, with one design and fixed margins.' }
};
DK.init(P, D);
const E = window.DeckEngine, X = window.DeckPptx, TRIAL = 5;
const S = { type: 'status', theme: 'light', lang: 'auto', logo: null, pics: [], data: null, dataName: '', cur: 0, sample: 'status', deck: null, model: null };
const FREE = ['light', 'dashio'], MB = 1024 * 1024;
const $ = DK.$, notes = $('#notes'), company = $('#company'), date = $('#date');

function loadSample(k) {
  const s = E.SAMPLES[k]; S.sample = k; S.type = k; notes.value = s.notes; notes.scrollTop = 0; company.value = s.company; date.value = s.lang === 'en' ? 'December 2026' : 'ديسمبر 2026'; S.cur = 0;
  if (s.data) { S.data = s.data; S.dataName = 'sample'; } else if (S.dataName === 'sample') { S.data = null; S.dataName = ''; } build();
}
function build() {
  S.deck = E.build(notes.value, { type: S.type, lang: S.lang, company: company.value, date: date.value, uiLang: DK.lang, data: S.dataName === 'sample' ? 'sample' : (S.data || []), prevData: S.prev || undefined, images: S.pics.map((p) => ({ id: p.id, caption: p.caption, role: p.role })) });
  S.model = X.layout(S.deck, layoutOpts());
  S.deck.reading = E.read(S.deck, DK.lang, S.model.report);
  if (S.cur >= S.model.slides.length) S.cur = S.model.slides.length - 1;
  draw();
  DK.save('draft', { notes: notes.value, company: company.value, date: date.value, type: S.type, lang: S.lang, theme: S.theme, sample: S.sample });
}
function layoutOpts(extra) { const images = {}; S.pics.forEach((p) => { images[p.id] = p; }); return Object.assign({ theme: S.theme, logo: S.logo, images }, extra || {}); }
function drawAssets() {
  $('#pics').innerHTML = S.pics.map((p, i) => '<li><img alt="" src="' + p.dataUrl + '"><input data-cap="' + i + '" value="' + DK.esc(p.caption) + '" aria-label="' + DK.esc(DK.t('capPh') + ' ' + (i + 1)) + '" placeholder="' + DK.esc(DK.t('capPh')) + '">' +
    '<select data-role="' + i + '" aria-label="' + DK.esc(DK.t('roleNone') + ' ' + (i + 1)) + '">' + [['', 'roleNone'], ['before', 'roleBefore'], ['after', 'roleAfter']].map((o) => '<option value="' + o[0] + '"' + (p.role === o[0] ? ' selected' : '') + '>' + DK.esc(DK.t(o[1])) + '</option>').join('') + '</select>' +
    '<button type="button" class="ghost sm" data-del="' + i + '">' + DK.esc(DK.t('logoDel')) + '</button></li>').join('');
  $('#dataName').textContent = S.data ? DK.t('dataOk', S.dataName === 'sample' ? DK.t('dataSampleName') : S.dataName === 'faulty' ? DK.t('dataFaultyName') : S.dataName, S.data.length) : '';
  $('#dataDel').hidden = !S.data;
  $('#prevName').textContent = S.prev ? DK.t('prevOk', S.prevName) : ''; $('#prevDel').hidden = !S.prev;
}
function stage() {
  const el = $('#stage'), w = Math.max(240, Math.floor(el.clientWidth || 640)), sl = S.model.slides[S.cur];
  el.innerHTML = X.toHtml(S.model, S.cur, w);
  el.setAttribute('aria-label', DK.t('slideOf', S.cur + 1, S.model.slides.length) + ': ' + sl.title);
  $('#count').textContent = DK.t('slideOf', S.cur + 1, S.model.slides.length);
  $('#kind').textContent = DK.t('kinds')[sl.kind] + (S.cur >= TRIAL && !DK.entitled() ? ' · ' + DK.t('inFull') : '');
  $('#prev').disabled = S.cur === 0; $('#next').disabled = S.cur === S.model.slides.length - 1;
  DK.$$('#thumbs button').forEach((b, i) => b.setAttribute('aria-current', i === S.cur ? 'true' : 'false'));
}
function draw() {
  const m = S.model, full = DK.entitled();
  DK.$$('#types button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.type === S.type ? 'true' : 'false'));
  $('#sampleBadge').hidden = !S.sample;
  $('#chars').textContent = notes.value.length.toLocaleString('en-US');
  $('#thumbs').innerHTML = m.slides.map((s, i) => '<li class="' + (i >= TRIAL && !full ? 'locked' : '') + '"><button type="button" data-i="' + i + '" aria-label="' + DK.esc(DK.t('slideOf', i + 1, m.slides.length) + ': ' + s.title) + '"><div class="tw"></div>' + (i >= TRIAL && !full ? '<span class="lk">' + DK.esc(DK.t('fullTag')) + '</span>' : '') + '<span class="meta"><b>' + (i + 1) + '</b>' + DK.esc(DK.t('kinds')[s.kind]) + '</span></button></li>').join('');
  const tw = Math.floor(($('#thumbs .tw') || {}).clientWidth || 168);
  DK.$$('#thumbs .tw').forEach((el, i) => { el.innerHTML = X.toHtml(m, i, tw); });
  stage();
  DK.analyst($('#ai'), S.deck.reading);
  const fx = $('#fixes');
  fx.hidden = !S.deck.fixes.length;
  fx.innerHTML = '<b>' + DK.esc(DK.t('fixesT')) + '</b>' + S.deck.fixes.map((f) => '<button type="button" data-fix="' + f.id + '">+ ' + DK.esc(DK.t('fixAdd', f.name[DK.lang])) + '</button>').join('');
  const vis = m.slides.filter((s) => s.kind === 'kpi' || s.kind === 'chart' || s.kind === 'timeline' || s.kind === 'cards').length;
  $('#kpis').innerHTML = '<div class="kpi"><span>' + DK.esc(DK.t('kSlides')) + '</span><b>' + m.slides.length + '</b></div><div class="kpi"><span>' + DK.esc(DK.t('kVisual')) + '</span><b>' + vis + '</b><i>' + DK.esc(DK.t('kVisualSub')) + '</i></div>' +
    (full ? '' : '<div class="kpi"><span>' + DK.esc(DK.t('kTrial')) + '</span><b>' + Math.min(TRIAL, m.slides.length) + '</b><i>' + DK.esc(DK.t('kTrialSub')) + '</i></div>');
  $('#dlTrial').textContent = DK.t('dlTrial', Math.min(TRIAL, m.slides.length));
  $('#dlTrial').hidden = full;
  themes();
  drawAssets();
}
function themes() {
  const box = $('#themes'), full = DK.entitled();
  box.innerHTML = Object.values(X.THEMES).map((th) => {
    return '<button type="button" data-theme="' + th.id + '" aria-pressed="' + (S.theme === th.id) + '"><div class="mini" data-th="' + th.id + '"></div><span class="tn">' + DK.esc(th.name[DK.lang]) + (FREE.indexOf(th.id) < 0 && !full ? '<small>' + DK.esc(DK.t('fullTag')) + '</small>' : '') + '</span></button>';
  }).join('');
  const mw = Math.floor(($('#themes .mini') || {}).clientWidth || 140);
  DK.$$('#themes .mini').forEach((el) => { el.innerHTML = X.toHtml(X.layout({ ...S.deck, slides: [S.deck.slides[0]] }, layoutOpts({ theme: el.dataset.th })), 0, mw); });
}
function fileName(trial) { return (S.deck.title || 'deck').replace(/[\\/:*?"<>|\u200E]+/g, '').trim().slice(0, 60) + (trial ? (S.deck.lang === 'ar' ? ' - تجربة' : ' - trial') : '') + '.pptx'; }
function download(trial) {
  const m = X.layout(S.deck, layoutOpts(trial ? { theme: FREE.indexOf(S.theme) >= 0 ? S.theme : 'light', watermark: true, maxSlides: TRIAL } : {}));
  DK.toast(DK.t('building'));
  X.toZip(m, window.JSZip).generateAsync({ type: 'blob', mimeType: X.MIME, compression: 'DEFLATE' }).then((blob) => { DK.downloadBlob(fileName(trial), blob); DK.toast(DK.t(trial ? 'trialDone' : 'fullDone')); });
}

let timer;
const later = () => { clearTimeout(timer); timer = setTimeout(build, 180); };
notes.addEventListener('input', () => { S.sample = null; later(); });
[company, date].forEach((el) => el.addEventListener('input', later));
$('#deckLang').addEventListener('change', (e) => { S.lang = e.target.value; build(); });
$('#types').addEventListener('click', (e) => { const b = e.target.closest('[data-type]'); if (b) { S.type = b.dataset.type; build(); } });
DK.$$('[data-sample-load]').forEach((b) => b.addEventListener('click', () => loadSample(b.dataset.sampleLoad)));
$('#clear').addEventListener('click', () => { notes.value = ''; S.sample = null; S.cur = 0; build(); notes.focus(); });
$('#themes').addEventListener('click', (e) => { const b = e.target.closest('[data-theme]'); if (!b) return; S.theme = b.dataset.theme; build(); if (FREE.indexOf(S.theme) < 0 && !DK.entitled()) DK.toast(DK.t('themeNote')); });
$('#thumbs').addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b) { S.cur = +b.dataset.i; stage(); } });
$('#prev').addEventListener('click', () => { if (S.cur > 0) { S.cur--; stage(); } });
$('#next').addEventListener('click', () => { if (S.cur < S.model.slides.length - 1) { S.cur++; stage(); } });
$('#stage').addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const fwd = (e.key === 'ArrowLeft') === (DK.lang === 'ar'); S.cur = Math.max(0, Math.min(S.model.slides.length - 1, S.cur + (fwd ? 1 : -1))); stage(); } });
$('#stage').tabIndex = 0;
$('#fixes').addEventListener('click', (e) => { const b = e.target.closest('[data-fix]'); if (!b) return; const f = S.deck.fixes.find((x) => x.id === b.dataset.fix); if (!f) return; notes.value = notes.value.replace(/\s*$/, '') + '\n\n' + f.insert + '\n'; S.sample = null; build(); DK.toast(DK.t('fixDone')); });
$('#dlTrial').addEventListener('click', () => download(true));
$('#dlFull').addEventListener('click', () => { if (DK.gate(FREE.indexOf(S.theme) < 0 ? 'gTheme' : 'gFull')) download(false); });
$('#logoBtn').addEventListener('click', () => $('#logoFile').click());
$('#logoFile').addEventListener('change', (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  if (!/^image\/(png|jpeg)$/.test(f.type) || f.size > 2 * 1024 * 1024) { DK.toast(DK.t('logoBad')); return; }
  const r1 = new FileReader();
  r1.onload = () => { const url = r1.result, img = new Image(); img.onload = () => { f.arrayBuffer().then((buf) => { S.logo = { dataUrl: url, bytes: new Uint8Array(buf), ext: f.type === 'image/png' ? 'png' : 'jpeg', w: img.naturalWidth, h: img.naturalHeight, info: logoInfo(img) }; $('#logoImg').src = url; $('#logoImg').hidden = false; $('#logoDel').hidden = false; build(); DK.toast(DK.t(S.logo.info && S.logo.info.color ? 'logoNote' : 'logoNoColor')); }); }; img.onerror = () => DK.toast(DK.t('logoBad')); img.src = url; };
  r1.readAsDataURL(f);
});
function logoInfo(img) {
  try { const k = Math.min(1, 96 / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(img, 0, 0, w, h); return X.analyzeLogo(g.getImageData(0, 0, w, h).data, w, h); } catch (e) { return null; }
}
function readImage(f) {
  return new Promise((ok, bad) => { const r = new FileReader(); r.onerror = bad; r.onload = () => { const img = new Image(); img.onload = () => f.arrayBuffer().then((buf) => ok({ dataUrl: r.result, bytes: new Uint8Array(buf), ext: f.type === 'image/png' ? 'png' : 'jpeg', w: img.naturalWidth, h: img.naturalHeight })); img.onerror = bad; img.src = r.result; }; r.readAsDataURL(f); });
}
let picN = 0;
$('#picBtn').addEventListener('click', () => $('#picFile').click());
$('#picFile').addEventListener('change', (e) => {
  const fs = Array.from(e.target.files); e.target.value = '';
  const okF = fs.filter((f) => /^image\/(png|jpeg)$/.test(f.type) && f.size <= 5 * MB).slice(0, 12 - S.pics.length);
  if (okF.length < fs.length) DK.toast(DK.t('picBad'));
  Promise.all(okF.map(readImage)).then((list) => { list.forEach((m, i) => { S.pics.push(Object.assign(m, { id: 'pic' + (++picN), caption: okF[i].name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), role: '' })); }); build(); }).catch(() => DK.toast(DK.t('picBad')));
});
$('#pics').addEventListener('change', (e) => { const r = e.target.closest('[data-role]'); if (r) { S.pics[+r.dataset.role].role = r.value; build(); } });
$('#pics').addEventListener('input', (e) => { const c = e.target.closest('[data-cap]'); if (c) { S.pics[+c.dataset.cap].caption = c.value; later(); } });
$('#pics').addEventListener('click', (e) => { const d = e.target.closest('[data-del]'); if (d) { S.pics.splice(+d.dataset.del, 1); build(); } });
$('#dataBtn').addEventListener('click', () => $('#dataFile').click());
$('#dataFile').addEventListener('change', (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  if (!/\.(xlsx|xls|csv)$/i.test(f.name) || f.size > 2 * MB) { DK.toast(DK.t('dataBad')); return; }
  DK.readFile(f).then((wb) => {
    S.data = wb.sheets; S.dataName = f.name;
    // the buyer's own file: the sample's notes and company go, so nothing of the sample project reaches their deck
    const own = !E.SAMPLE_NAMES.test(JSON.stringify(wb.sheets));
    if (own && (S.sample || E.SAMPLE_NAMES.test(notes.value) || E.SAMPLE_NAMES.test(company.value))) { notes.value = ''; if (E.SAMPLE_NAMES.test(company.value)) company.value = ''; S.sample = null; S.cur = 0; DK.toast(DK.t('sampleCleared')); }
    build();
  }).catch(() => DK.toast(DK.t('dataBad')));
});
$('#dataSample').addEventListener('click', () => { S.data = E.SAMPLES.status.data; S.dataName = 'sample'; build(); });
$('#dataFaulty').addEventListener('click', () => { S.data = E.faultySample(S.lang === 'en' || (S.lang === 'auto' && E.detectLang(notes.value) === 'en') ? 'en' : 'ar'); S.dataName = 'faulty'; S.prev = null; S.prevName = ''; build(); });
$('#dataDel').addEventListener('click', () => { S.data = null; S.dataName = ''; build(); });
$('#prevBtn').addEventListener('click', () => $('#prevFile').click());
$('#prevFile').addEventListener('change', (e) => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f) return;
  if (!/\.(xlsx|xls|csv)$/i.test(f.name) || f.size > 2 * MB) { DK.toast(DK.t('dataBad')); return; }
  DK.readFile(f).then((wb) => { S.prev = wb.sheets; S.prevName = f.name; build(); }).catch(() => DK.toast(DK.t('dataBad')));
});
$('#prevDel').addEventListener('click', () => { S.prev = null; S.prevName = ''; build(); });
$('#logoDel').addEventListener('click', () => { S.logo = null; $('#logoImg').hidden = true; $('#logoDel').hidden = true; build(); });
document.addEventListener('dk:lang', build);
document.addEventListener('dk:entitled', build);
if (window.ResizeObserver) { let w0 = 0; new ResizeObserver(() => { const w = $('#stage').clientWidth; if (Math.abs(w - w0) > 4 && S.model) { w0 = w; stage(); } }).observe($('#stage')); }

const saved = DK.load('draft', null);
if (saved && saved.notes && !saved.sample) { notes.value = saved.notes; company.value = saved.company || ''; date.value = saved.date || ''; S.type = saved.type || 'status'; S.lang = saved.lang || 'auto'; S.theme = saved.theme || 'light'; S.sample = null; $('#deckLang').value = S.lang; build(); }
else loadSample('status');
}
