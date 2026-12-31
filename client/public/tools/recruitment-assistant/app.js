(() => {
'use strict';
const E = window.HireEngine, F = window.HireFind, X = window.HireExample, T = window.HireTake, S = window.HireStore, $ = DK.$, OPEN = !TRYOUT.closed || Boolean(window.DASHIO_EXPERIMENTAL);
const en = () => DK.lang === 'en', L = (ar, e) => en() ? e : ar, esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), q = (s) => L('«', '“') + '<bdi>' + esc(s) + '</bdi>' + L('»', '”');
const P = { slug: 'recruitment-assistant', name: { ar: 'مساعد التوظيف', en: 'Recruitment Assistant' }, tagline: { ar: 'من تقابل أولاً، والدليل من سيرته', en: 'Who to meet first, with the proof from their CV' }, status: 'trial', full: { ar: [], en: [] } };
const D = {
  ar: { eyebrow: 'Recruitment Assistant', h1: 'من تقابل أولاً، <em>والدليل من سيرته</em>', lead: 'قل ما تحتاجه الوظيفة، وضع السير التي وصلتك. ترى ما كتبه كل متقدم عن كل شرط، وبجانبه السطر نفسه من سيرته.', ownBtn: 'ابدأ بالسير التي عندي', toEx: 'ارجع إلى المثال', ownHint: 'PDF أو Word. تبقى على جهازك.', shut: 'أغلق',
    howT: 'كيف يعمل؟', how1: 'يبحث عن كلمات تراها أنت', how1b: 'لكل شرط كلماته بالعربية والإنجليزية، تزيدها أو تحذفها. لا شيء يُبحث عنه في الخفاء.', how2: 'يضع الدليل بجانب كل معلومة', how2b: 'سنوات الخبرة تُجمع من تواريخ الوظائف، وكل شرط معه سطره. اضغط السطر لتراه في مكانه من السيرة.', how3: 'ما لم يُكتب ليس «لا»', how3b: 'من لم يذكر شرطاً لا يُستبعد، بل يصير سؤالاً تسأله له. والاسم والعمر والجنسية لا تدخل في الترتيب.',
    honest: 'الأداة تجد الكلمات والتواريخ ولا تحكم على أحد، ولا تستبعد أحداً: القرار لك. من كتب سيرته بكلمات أخرى قد يظهر عنده «غير مكتوب»، فزد كلمته في الشرط. السير تُقرأ داخل متصفحك ولا تُرسل إلى أي جهة. يبقى نصها على هذا الجهاز لتكمل لاحقاً، وتمسحه بزر واحد، ولا تجده إن تركته 30 يوماً.', tried: 'جُرّبت القراءة على سير غير حقيقية بصيغة PDF محفوظة من متصفح Chrome ومن LibreOffice، وعلى عدد قليل من ملفات Word. ملفات PDF من Word وCanva وGoogle Docs والآيفون لم تُجرّب بعد. الصورة الممسوحة، والملف الذي لا تُقرأ حروفه، يُذكران لك باسميهما ولا يُحسبان.' },
  en: { eyebrow: 'Recruitment Assistant', h1: 'Who to meet first, <em>with the proof from their CV</em>', lead: 'Say what the job needs and drop the CVs you received. You see what each applicant wrote about each need, beside the very line of their CV.', ownBtn: 'Start with my own CVs', toEx: 'Back to the example', ownHint: 'PDF or Word. They stay on your device.', shut: 'Close',
    howT: 'How it works', how1: 'It looks for words you can see', how1b: 'Each need has its words in Arabic and English, and you add or remove them. Nothing is looked for in secret.', how2: 'It puts the proof beside every fact', how2b: 'Years of experience are added up from the jobs’ dates, and every need has its line. Press a line to see it in its place in the CV.', how3: 'Not written is not “no”', how3b: 'Someone who did not mention a need is not ruled out; it becomes a question for you to ask. Name, age and nationality take no part in the order.',
    honest: 'The tool finds words and dates. It judges nobody and rules nobody out: the decision is yours. Someone who used other words may show “not written”, so add their word to the need. The CVs are read inside your browser and sent nowhere. Their text stays on this device so you can carry on later; one button erases it, and it is gone if you leave it for 30 days.', tried: 'Reading was tried on made-up CVs saved as PDF from Chrome and from LibreOffice, and on a few Word files. PDFs from Word, Canva, Google Docs and an iPhone have not been tried yet. A scanned picture, or a file whose letters can’t be read, is named to you and not counted.' }
};
DK.init(P, D);
if (OPEN) document.documentElement.setAttribute('data-free', '');

const HUE = ['#B9A6FF', '#7FE0D6', '#7CC8FF', '#FFC98A', '#FF9EB8', '#C8E6A0', '#F3B0FF', '#9FD0C0'], NOWM = () => { const d = new Date(); return d.getFullYear() * 12 + d.getMonth(); };
let why = false, shut = true, ex = true, job, files, on = null, openNeed = null, err = '', own = null, busy = null;
const now = () => ex ? X.now : NOWM(), need = (id) => job.needs.find((n) => n.id === id), who = (f) => L('المتقدم ', 'Applicant ') + f.no;
const setFiles = (l) => { files = l.map((f, i) => Object.assign({ id: 'f' + String(i + 1).padStart(3, '0'), no: 0, pick: {}, shown: false }, f)); let k = 0; files.forEach((f) => { if (f.lines) { f.no = ++k; f.cv = F.open(f.lines, now()); } }); };
function useExample() { ex = true; job = X.job(en()); setFiles(X.files(en())); on = null; openNeed = null; err = ''; shut = true; ['f001', 'f004'].forEach((k) => { const f = files.find((x) => x.id === k); add(f); f.seen = mark(f); }); }

/* ---------- words for people ---------- */
const plural = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n + ' ' + (n % 100 >= 3 && n % 100 <= 10 ? few : many);
const time = (m) => { const y = Math.floor(m / 12), r = m % 12, Y = en() ? y + (y === 1 ? ' year' : ' years') : plural(y, 'سنة', 'سنتان', 'سنوات', 'سنة'), R = en() ? r + (r === 1 ? ' month' : ' months') : plural(r, 'شهر', 'شهران', 'أشهر', 'شهراً'); return !y ? R : !r ? Y : Y + L(' و', ' and ') + R; };
const wantText = (n) => n.kind === 'years' ? L(plural(n.want, 'سنة', 'سنتان', 'سنوات', 'سنة') + ' فأكثر', n.want + (n.want === 1 ? ' year' : ' years') + ' or more') : { word: L('مذكور في السيرة', 'Mentioned in the CV'), tongue: L('لغة', 'Language'), city: L('مدينة السكن', 'City') }[n.kind];
const impText = (w) => [L('لا يؤثر', 'No weight'), L('أهمية 1 من 5', 'Weight 1 of 5'), L('أهمية 2 من 5', 'Weight 2 of 5'), L('أهمية 3 من 5', 'Weight 3 of 5'), L('أهمية 4 من 5', 'Weight 4 of 5'), L('الأهم', 'Matters most')][w];
const ST = { found: ['مذكور', 'Written'], less: ['أقل من المطلوب', 'Less than wanted'], unclear: ['يحتاج نظرك', 'Needs your eye'], none: ['غير مكتوب، اسأله', 'Not written, ask'], no: ['قررت: لا', 'You said no'] }, st = (o) => o.own && o.state === 'found' ? L('قررت: نعم', 'You said yes') : L(ST[o.state][0], ST[o.state][1]);
const WHY = {
  dates: ['تواريخ هذه الوظيفة لا تستقيم. راجعها مع المتقدم.', 'This job’s dates don’t make sense. Check them with the applicant.'],
  duty: ['الكلمة وردت ضمن المهام، لا في اسم الوظيفة. هل تعدّها خبرة؟', 'The word is among the duties, not in the job’s title. Do you count it?'],
  says: ['يقول ذلك عن نفسه، ولا وظيفة بتواريخ تثبته.', 'They say so themselves; no job with dates shows it.'], nodate: ['الوظيفة مكتوبة بلا تاريخ يُقرأ.', 'The job is written without dates that can be read.'],
  train: ['هذا تدريب، لا وظيفة، فلم نعدّه. هل تعدّه خبرة؟', 'This is training, not a job, so it is not counted. Do you count it?'],
  helps: ['المسمى تطوع أو مساعدة لصاحب هذا العمل، فلم نعدّه. هل تعدّه خبرة؟', 'The title is volunteering, or helping someone who does this work, so it is not counted. Do you count it?'],
  not: ['السطر فيه نفي. اقرأه وقرر.', 'The line says “not” or “without”. Read it and decide.'], hope: ['يذكره رغبةً أو تعلّماً، لا خبرة.', 'It is written as a wish or as learning, not as experience.'], weak: ['المستوى المكتوب ضعيف. هل يكفيك؟', 'The level written is low. Is it enough for you?'], place: ['المدينة مذكورة، لكن ليس في عنوان السكن.', 'The city is mentioned, but not as where they live.'], yours: ['استبعدت الوظائف التي حُسبت.', 'You left out the jobs that counted.']
};
const BADFILE = { none: ['صورة أو ملف بلا نص: اقرأه بنفسك', 'a picture, or a file without text: read it yourself'], broken: ['حروفه لا تُقرأ آلياً: اطلب نسخة Word أو اقرأه بنفسك', 'its letters can’t be read by machine: ask for a Word copy or read it yourself'], kind: ['نوعه غير مدعوم: احفظه PDF أو Word (docx)', 'this kind is not supported: save it as PDF or Word (docx)'], locked: ['مقفل بكلمة مرور', 'locked with a password'], bad: ['لم أستطع فتحه', 'it could not be opened'], big: ['أكبر من 12 ميجابايت', 'larger than 12 MB'] };

/* ---------- the reading ---------- */
const looks = (f) => { const o = {}; job.needs.forEach((n) => { o[n.id] = F.look(f.cv, n, f.pick[n.id]); }); return o; };
function order() {
  const live = files.filter((f) => f.cv && !f.out), all = {}, J = { needs: job.needs.map((n) => ({ id: n.id, kind: n.kind === 'years' ? 'years' : 'yes', want: n.want, weight: n.weight, must: n.must })) };
  const people = live.map((f) => { const o = all[f.id] = looks(f), has = {}; job.needs.forEach((n) => { const v = F.worth(n, o[n.id]); if (v !== undefined) has[n.id] = v; }); return { id: f.id, pay: 0, start: 0, has }; });
  return { rows: E.rank(J, people), all, sturdy: people.length > 1 ? E.sturdy(J, people) : null };
}

/** How many needs the CV states, then what is short, what waits for the person's eye and what the person decided. */
function tally(o) {
  const l = job.needs.map((n) => o[n.id]), c = (k) => l.filter((x) => x.state === k && !x.own).length, all = l.length, w = c('found'), out = [L(w + ' من ' + all + (all > 2 && all < 11 ? ' شروط مكتوبة' : ' مكتوب'), w + ' of ' + all + ' needs written')], mine = l.filter((x) => x.own).length;
  if (c('less')) out.push(L(plural(c('less'), 'شرط أقل من المطلوب', 'شرطان أقل من المطلوب', 'أقل من المطلوب', 'أقل من المطلوب'), c('less') + ' less than wanted')); if (c('unclear')) out.push(L(plural(c('unclear'), 'شرط يحتاج نظرك', 'شرطان يحتاجان نظرك', 'تحتاج نظرك', 'تحتاج نظرك'), c('unclear') + ' to look at')); if (mine) out.push(L('قرارك في ' + mine, mine + ' decided by you'));
  return out.join(L('، ', ', '));
}

/* ---------- the shortlist: the person chooses, and looks at the proof of each one chosen ---------- */
const listed = () => files.filter((f) => f.cv && f.listed && !f.out);
const mark = (f) => { const o = looks(f); return JSON.stringify(job.needs.map((n) => [n.name, n.want, o[n.id].state, o[n.id].lines, o[n.id].months || 0])); }, seen = (f) => f.seen === mark(f);
function add(f) { f.listed = true; f.shown = true; if (f.name === undefined) f.name = f.cv.who >= 0 ? f.cv.lines[f.cv.who].t.replace(/^\s*(?:الاسم|name)\s*[:：]\s*/i, '').trim() : ''; }
const drop = (f) => { f.listed = false; f.shown = false; delete f.seen; };
const place = (r, i) => 1 + r.filter((x) => (x.stop.length > 0) < (r[i].stop.length > 0) || ((x.stop.length > 0) === (r[i].stop.length > 0) && x.score > r[i].score + 1e-6)).length;
function drawShort() {
  const l = listed(), left = l.filter((f) => !seen(f)), can = l.length && !left.length; let h = '<section class="card" id="short"><h2>' + esc(L('قائمتك القصيرة', 'Your shortlist')) + (l.length ? ' <span class="cnt">' + l.length + '</span>' : '') + '</h2>';
  if (!l.length) return h + '<p class="sub">' + esc(L('افتح المتقدم واضغط «أضفه إلى قائمتي». أنت من يختار، والترتيب يساعدك فقط.', 'Open an applicant and press “Add to my list”. You choose; the order only helps.')) + '</p>' + (files.filter((f) => f.cv && !f.out).length > 5 ? '<div class="row"><button type="button" class="sm" data-do="five">' + esc(L('ابدأ بأول 5 في الترتيب', 'Start with the first 5')) + '</button></div>' : '') + '</section>';
  h += '<ul class="sl">' + l.map((f) => '<li data-f="' + f.id + '"><label class="field"><input data-name="' + f.id + '" value="' + esc(f.name || '') + '" placeholder="' + esc(who(f)) + '" aria-label="' + esc(L('اسم ', 'Name of ') + who(f)) + '"></label><button type="button" class="sm ' + (seen(f) ? 'ok' : 'wait') + '" data-do="go">' + esc(seen(f) ? L('راجعته', 'Checked') : L('راجع دليله', 'Check the proof')) + '</button><button type="button" class="icon" data-do="drop" aria-label="' + esc(L('أخرج من القائمة: ', 'Take off the list: ') + (f.name || who(f))) + '">✕</button></li>').join('') + '</ul>';
  h += '<p class="sub">' + esc(can ? L('ملف Word فيه ورقة مقابلة لكل واحد: ما ثبت، وما لم يُكتب، وأسئلته. وملف Excel فيه الجميع، والمجموع يتغيّر إن غيّرت الأهمية فيه.', 'The Word file holds an interview sheet for each: what is shown, what is not written, and the questions. The Excel file holds everyone, and its totals change when you change a weight.') : L('قبل أن تنزّل الملفات راجع دليل ' + plural(left.length, 'متقدم واحد', 'متقدمَين', 'متقدمين', 'متقدماً') + '. القرار عن شخص، فلا يكفي أن تقرأه الأداة.', 'Before the files, check the proof of ' + left.length + (left.length === 1 ? ' applicant' : ' applicants') + '. This is a decision about a person, so the tool’s reading alone is not enough.')) + '</p>';
  return h + '<div class="row"><button type="button" class="primary' + lock + '" data-do="docs"' + (can ? '' : ' disabled') + '>' + esc(L('أوراق المقابلة، Word', 'Interview sheets, Word')) + '</button><button type="button" class="' + lock.trim() + '" data-do="book"' + (can ? '' : ' disabled') + '>' + esc(L('الجدول كله، Excel', 'The whole table, Excel')) + '</button></div></section>';
}
const at = (f, i) => { const l = f.cv.lines[i]; return (l.page ? L('صفحة ' + l.page + '، السطر ', 'page ' + l.page + ', line ') : L('السطر ', 'line ')) + lineNo(f, i); };
/** A line for the files: what was covered in it is left out, unless nothing else is there. */
const bare = (t, hid) => { const l = t.split(/\s*[|•·]\s*/).filter((x) => x.trim() && x.trim() !== hid); return t.indexOf(hid) < 0 || !l.length ? t : l.join(' | '); };
/** What the files are written from: the same order, states and lines the page shows. */
function sheet() {
  const z = order(), hid = L('[مخفي]', '[hidden]'), d = ex ? new Date(2026, 11, 1) : new Date();
  return { lang: DK.lang, note: ex ? L('مثال جاهز. الأشخاص هنا غير حقيقيين.', 'A ready example. Nobody here is real.') : '', job: job.title, day: d.toLocaleDateString(en() ? 'en-GB' : 'ar-SA-u-ca-gregory-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }),
    needs: job.needs.map((n) => ({ name: n.name, kind: n.kind, want: n.want, wantText: wantText(n), weight: n.weight, must: n.must, words: n.words })), unread: files.filter((f) => f.why && !f.cv).map((f) => ({ file: f.file, why: L(BADFILE[f.why][0], BADFILE[f.why][1]) })),
    people: z.rows.map((x, i) => { const f = files.find((y) => y.id === x.id), o = z.all[x.id], way = f.listed ? F.reach(f.cv) : {}; return { rank: place(z.rows, i), label: who(f), name: f.listed ? f.name || '' : '', mail: way.mail, tel: way.tel, file: f.file, listed: !!f.listed, hand: !!f.hand, score: x.score, below: x.stop.length,
      cells: job.needs.map((n) => { const c = o[n.id], m = c.months; return { state: c.state, own: !!c.own, value: F.worth(n, c), why: c.own ? '' : c.why, st: st(c), read: m && m[1] && !c.own ? (m[0] === m[1] ? time(m[0]) : L(time(m[0]) + ' إلى ' + time(m[1]), time(m[0]) + ' to ' + time(m[1]))) : '', quotes: c.state === 'none' ? [] : c.lines.slice(0, 4).map((k) => ({ t: bare(F.cover(f.cv, k, hid), hid), at: at(f, k) })) }; }) }; }) };
}
let office = null;
const load = (src) => new Promise((yes, no) => { const s = document.createElement('script'); s.src = src; s.onload = yes; s.onerror = no; document.head.appendChild(s); });
async function give(kind) {
  if (!OPEN) return; try { await (office = office || load('../feasibility-builder/office.js').then(() => load('../feasibility-builder/study.js')).then(() => load('out.js'))); } catch (e) { office = null; return DK.toast(L('لم يكتمل التحميل. تأكد من الإنترنت ثم أعد الضغط.', 'Loading did not finish. Check the connection and press again.')); }
  const o = sheet(), t = kind === 'docs' ? ['docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', L('أوراق المقابلة', 'Interview sheets')] : ['xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', L('ترتيب المتقدمين', 'Applicants')];
  DK.downloadBlob((t[2] + (job.title ? ' - ' + job.title : '')).replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.' + t[0], new Blob([window.HireOut[kind === 'docs' ? 'word' : 'book'](o)], { type: t[1] })); DK.toast(L('نُزّل الملف. فيه بيانات أشخاص، فاحفظه عندك.', 'Downloaded. It holds people’s details, so keep it to yourself.'));
}
let due = 0;
/** Kept on this device a moment after the last change: the words of the CVs and the decisions, not the files themselves. */
function keep() { if (ex || !OPEN) return; clearTimeout(due); due = setTimeout(() => { if (!files.length && !job.needs.length && !job.title) return S.wipe(); S.save({ job, files: files.map((f) => { const c = Object.assign({}, f); delete c.cv; return c; }) }); }, 60); }

/* ---------- drawing ---------- */
const DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>', lock = OPEN ? '' : ' lock';
function drawSide() {
  $('#side').innerHTML = '<h2>' + esc(L('ما تحتاجه الوظيفة', 'What the job needs')) + '</h2><button type="button" class="flip" data-do="flip" aria-expanded="' + !shut + '"><span>' + esc([job.title].concat(job.needs.map((n) => n.name)).filter(Boolean).join(L('، ', ', '))) + '</span><b>' + esc(shut ? L('غيّر الشروط', 'Change the needs') : L('أخفِ الشروط', 'Hide the needs')) + '</b></button><label class="title">' + esc(L('الوظيفة', 'The job')) + '<span class="field"><input id="jobT" value="' + esc(job.title) + '" placeholder="' + esc(L('مثال: محاسب عام', 'Example: general accountant')) + '"></span></label><div class="needs">' + job.needs.map((n, i) => {
    return '<details class="need" data-need="' + n.id + '"' + (openNeed === n.id ? ' open' : '') + ' style="--k:' + HUE[i % 8] + '"><summary><i></i><span><b>' + esc(n.name) + '</b><small>' + esc([wantText(n), impText(n.weight)].concat(n.must ? [L('لازم', 'a must')] : []).join(' · ')) + '</small></span>' + DOWN + '</summary><div class="in">'
      + (n.kind === 'years' ? '<div class="yr" data-yr="' + n.id + '"></div>' : '')
      + '<div><div class="lb">' + esc(n.kind === 'years' ? L('كلمات أبحث عنها في اسم الوظيفة. اضغط الكلمة لحذفها', 'Words I look for in the job’s title. Press a word to remove it') : L('كلمات أبحث عنها. اضغط الكلمة لحذفها', 'Words I look for. Press a word to remove it')) + '</div><div class="wd">' + n.words.map((w, k) => '<button type="button" data-do="cut" data-k="' + k + '" aria-label="' + esc(L('احذف ', 'Remove ') + w) + '"><bdi>' + esc(w) + '</bdi></button>').join('') + '</div><div class="adds"><span class="field"><input data-word="' + n.id + '" aria-label="' + esc(L('كلمة أخرى', 'Another word')) + '" placeholder="' + esc(L('كلمة أخرى', 'Another word')) + '"></span><button type="button" class="sm" data-do="word">' + esc(L('أضف', 'Add')) + '</button></div></div>'
      + '<div><div class="lb">' + esc(L('الأهمية، من 0 إلى 5', 'How much it matters, 0 to 5')) + '</div><div class="imp">' + [0, 1, 2, 3, 4, 5].map((w) => '<button type="button" data-do="imp" data-k="' + w + '" aria-pressed="' + (w === n.weight) + '">' + w + '</button>').join('') + '</div></div>'
      + '<label class="must"><input type="checkbox" data-must="' + n.id + '"' + (n.must ? ' checked' : '') + '>' + esc(L('شرط لازم: من ثبت أنه دونه ينزل إلى آخر القائمة', 'A must: anyone shown to be below it goes to the end of the list')) + '</label>'
      + '<button type="button" class="ghost sm" data-do="gone">' + esc(L('احذف هذا الشرط', 'Remove this need')) + '</button></div></details>';
  }).join('') + '</div>' + (job.needs.length < 8 ? '<div class="adds"><span class="field"><input id="newNeed" placeholder="' + esc(L('شرط جديد، مثل: SAP', 'A new need, such as: SAP')) + '" aria-label="' + esc(L('شرط جديد', 'A new need')) + '"></span><button type="button" class="' + lock.trim() + '" data-do="add">' + esc(L('أضف', 'Add')) + '</button></div>' : '') + (err ? '<p class="err" role="alert">' + esc(err) + '</p>' : '');
  $('#side').classList.toggle('shut', shut);
  $('#side').querySelectorAll('[data-yr]').forEach((b) => { const n = need(b.dataset.yr); b.appendChild(TRYOUT.stepper({ label: L('السنوات المطلوبة', 'Years wanted'), value: n.want, step: 1, min: 1, max: 20, unit: '', on: (v) => { n.want = v; openNeed = n.id; draw(); } })); });
}
const quote = (f, i, n) => { const l = f.cv.lines[i], t = F.cover(f.cv, i, L('[مخفي]', '[hidden]')); return '<button type="button" class="qt" data-do="see" data-k="' + i + '" data-n="' + n + '"><span dir="auto">' + esc((f.shown ? l.t : t).replace(/\t/g, '  |  ')) + '</span><small>' + esc((l.page ? L('صفحة ' + l.page + '، السطر ', 'Page ' + l.page + ', line ') : L('السطر ', 'Line ')) + lineNo(f, i)) + '</small></button>'; };
const lineNo = (f, i) => { const p = f.cv.lines[i].page; return f.cv.lines.filter((l, k) => l.page === p && k <= i).length; };
function evidence(f, n, o) {
  const say = (f.pick[n.id] || {}).say, fine = !say && (o.state === 'found' || o.state === 'less');
  let h = '<div data-need="' + n.id + '" class="' + (o.state === 'unclear' ? 'unclear-l' : '') + '"><h3>' + esc(n.name) + '<span class="st ' + o.state + '">' + esc(st(o)) + '</span>' + (fine ? '<button type="button" class="fix" data-do="no">' + esc(L('هذا السطر خطأ؟', 'Is this line wrong?')) + '</button>' : '') + '</h3>';
  if (n.kind === 'years') {
    const used = o.rows.filter((r) => r.counts), free = o.rows.filter((r) => !r.counts), a = o.months[0], b = o.months[1];
    if (used.length) h += '<p><b>' + esc(a === b ? time(a) : L('بين ' + time(a).replace('سنتان', 'سنتين').replace('شهران', 'شهرين') + ' و' + time(b).replace('سنتان', 'سنتين').replace('شهران', 'شهرين'), 'Between ' + time(a) + ' and ' + time(b))) + '</b>' + esc(L(' بحسب تواريخ وظائفه، والمطلوب ' + wantText(n) + '.', ' by the dates of their jobs; ' + wantText(n) + ' wanted.') + (a === b ? '' : L(' السيرة تذكر السنوات بلا أشهر.', ' The CV gives years without months.'))) + '</p>';
    if (o.why) h += '<p>' + esc(o.why === 'years' ? L('قد يبلغ المطلوب وقد لا يبلغه، فاسأله عن الأشهر.', 'It may or may not reach what you want. Ask for the months.') : L(WHY[o.why][0], WHY[o.why][1])) + '</p>';
    if (o.state === 'none' && !o.why) h += '<p>' + esc(f.hand ? L('أجب من السيرة التي عندك.', 'Answer from the CV you have.') : f.cv.jobs.length ? L('لا وظيفة في السيرة باسم فيه كلماتك.', 'No job in the CV has your words in its title.') : L('لم أجد في السيرة وظائف بتواريخ.', 'I found no jobs with dates in the CV.')) + '</p>';
    h += used.map((r) => r.job.names.map((i) => quote(f, i, n.id)).join('')).join('') + (used.length ? '' : o.lines.map((i) => quote(f, i, n.id)).join(''));
    const spare = free.map((r) => '<div class="j"><span dir="auto">' + r.job.names.map((i) => esc(F.cover(f.cv, i, L('[مخفي]', '[hidden]')).replace(/\t/g, '  |  '))).join('<br>') + '</span><button type="button" class="sm" data-do="count" data-k="' + r.k + '">' + esc(L('احسبها', 'Count it')) + '</button></div>').join('');
    if (spare) h += '<div class="jobs"><p>' + esc(free.length === 1 ? L('وظيفة لم تُحسب:', 'One job was not counted:') : L('وظائف لم تُحسب:', 'Jobs not counted:')) + '</p>' + spare + '</div>';
    if (used.some((r) => r.own) || o.rows.some((r) => r.own)) h += '<button type="button" class="link" data-do="uncount">' + esc(L('ارجع إلى الحساب الأول', 'Back to the first count')) + '</button>';
  } else {
    if (o.why) h += '<p>' + esc(L(WHY[o.why][0], WHY[o.why][1])) + '</p>'; if (o.state === 'none') h += '<p>' + esc(f.hand ? L('أجب من السيرة التي عندك.', 'Answer from the CV you have.') : L('لم أجد أياً من كلماتك في السيرة.', 'None of your words is in the CV.')) + '</p>';
    h += o.lines.slice(0, 2).map((i) => quote(f, i, n.id)).join('') + (o.lines.length > 2 ? '<p>' + esc(L('وفي ' + plural(o.lines.length - 2, 'سطر آخر', 'سطرين آخرين', 'أسطر أخرى', 'سطراً آخر'), 'And in ' + (o.lines.length - 2) + ' more')) + '</p>' : '');
  }
  if (!fine) h += '<div class="row"><button type="button" class="sm" data-do="yes" aria-pressed="' + (say === 'yes') + '">' + esc(L('عنده', 'They have it')) + '</button><button type="button" class="sm" data-do="no" aria-pressed="' + (say === 'no') + '">' + esc(L('ليس عنده', 'They don’t')) + '</button>' + (say ? '<button type="button" class="ghost sm" data-do="unsay">' + esc(L('تراجع', 'Undo')) + '</button>' : '') + '</div>';
  return h + '</div>';
}
function drawMain() {
  const m = $('#main'), z = order(), r = z.rows, bad = files.filter((f) => f.why && !f.cv); let h = '';
  if (!ex) h += '<label class="drop" id="zone" tabindex="0"><b>' + esc(busy ? L('أقرأ ' + busy[0] + ' من ' + busy[1], 'Reading ' + busy[0] + ' of ' + busy[1]) : files.length ? L('أضف سيراً أخرى', 'Add more CVs') : L('ضع السير هنا', 'Drop the CVs here')) + '</b><span class="sub">' + esc(L('PDF أو Word أو نص، حتى 60 ملفاً. تبقى على جهازك.', 'PDF, Word or text, up to 60 files. They stay on your device.')) + '</span></label>';
  if (r.length) {
    if (!r.some((x) => x.id === on)) on = r[0].id;
    const top = r[0], name = (x) => { const f = files.find((y) => y.id === x.id); return f.shown && f.name || who(f); }, full = Math.round(top.score * 100), say = z.sturdy; let s = '';
    if (r.length > 1 && !top.stop.length) s = say.holds ? L('الترتيب ثابت: تغيير أهمية أي شرط بدرجة لا يغيّر الأول.', 'The order is steady: moving any weight by one doesn’t change who is first.') : L('الأول متقارب مع غيره، ويتغيّر إن غيّرت أهمية ', 'It is close: the first changes if you change the weight of ') + say.moves.map((x) => need(x.need).name).filter((x, i, a) => a.indexOf(x) === i).join(L('، ', ', ')) + L('. قابل أكثر من واحد.', '. Meet more than one.');
    const same = r.filter((x) => Math.abs(x.score - top.score) < 1e-9 && !x.stop.length).length;
    h += '<section class="card" style="margin-bottom:12px"><p class="verdict">' + esc(top.stop.length ? L('لا أحد يحقق كل الشروط اللازمة', 'Nobody meets every must') : r.length === 1 ? L('السير المقروءة: واحدة', 'One CV read') : same > 1 ? L(plural(same, '', 'اثنان متساويان', 'متساوون', 'متساوياً') + ' في الأعلى بحسب سيرهم', same + ' are level at the top by what their CVs say') : L('الأقرب بحسب سيرته: ', 'Closest by what the CV says: ') + name(top)) + '</p>' + (s ? '<details class="why"' + (why ? ' open' : '') + '><summary>' + esc(L('لماذا هذا الترتيب؟', 'Why this order?')) + '</summary><p>' + esc(L('الشرط الأهم عندك يزن أكثر، فلا يكفي عدد الشروط وحده. ', 'A need that matters more to you weighs more, so the number of needs alone doesn’t decide. ') + s) + '</p></details>' : '') + (listed().length ? '<div class="row"><button type="button" class="sm" data-do="short">' + esc(L('قائمتك القصيرة: ', 'Your shortlist: ') + listed().length) + '</button></div>' : '') + '</section>';
    h += '<div class="key">' + ['found', 'less', 'unclear', 'none'].map((k) => '<span class="pips"><i class="' + k + '"></i>' + esc(k === 'none' ? L('غير مكتوب', 'Not written') : L(ST[k][0], ST[k][1])) + '</span>').join('') + '</div><div id="list">';
    r.forEach((x, i) => {
      const f = files.find((y) => y.id === x.id), o = z.all[x.id], open = on === x.id;
      h += '<article class="ap" data-f="' + x.id + '"' + (open ? ' data-on' : '') + (x.stop.length ? ' data-low' : '') + '><button type="button" data-do="open" aria-expanded="' + open + '"><span class="no">' + place(r, i) + '</span><span class="nm"><b>' + (f.shown && (f.name || f.cv.who >= 0) ? '<bdi>' + esc(f.name || f.cv.lines[f.cv.who].t) + '</bdi>' : esc(who(f))) + '</b><small>' + (f.listed ? '<em>' + esc(L('في قائمتك', 'On your list')) + '</em>' : '') + esc(f.hand && !Object.keys(f.pick).length ? L('أجب عن شروطه من سيرته', 'Answer the needs from the CV') : x.stop.length ? L('دون شرط لازم: ', 'Below a must: ') + x.stop.map((k) => need(k).name).join(L('، ', ', ')) : tally(o)) + '</small></span><span class="pips">' + job.needs.map((n) => '<i class="' + o[n.id].state + '" title="' + esc(n.name + ': ' + st(o[n.id])) + '"></i>').join('') + '</span></button>'
        + (open ? '<div class="ev">' + job.needs.map((n) => evidence(f, n, o[n.id])).join('') + '<div class="row acts">' + (f.listed ? (seen(f) ? '<span class="okd">' + esc(L('راجعت دليله', 'You checked this proof')) + '</span>' : '<button type="button" class="primary sm" data-do="seen">' + esc(L('راجعت الدليل، وهو صحيح', 'I checked the proof; it is right')) + '</button>') + '<button type="button" class="ghost sm" data-do="drop">' + esc(L('أخرجه من قائمتي', 'Take off my list')) + '</button>' : '<button type="button" class="primary sm" data-do="put">' + esc(L('أضفه إلى قائمتي', 'Add to my list')) + '</button>') + (f.hand ? '' : '<button type="button" class="sm" data-do="see" data-k="-1">' + esc(L('اقرأ السيرة كلها', 'Read the whole CV')) + '</button>') + (f.listed || f.hand ? '' : '<button type="button" class="ghost sm" data-do="name">' + esc(f.shown ? L('أخفِ الاسم', 'Hide the name') : L('أظهر الاسم والتواصل', 'Show the name and contact')) + '</button>') + '</div></div>' : '') + '</article>';
    });
    h += '</div>' + drawShort();
  }
  if (!ex) F.twins(files.map((f) => f.out ? {} : f)).filter((t) => !files[t[1]].both).slice(0, 1).forEach((t) => { h = '<div class="away" style="margin:0 0 12px" data-f="' + files[t[1]].id + '"><b>' + esc(L(who(files[t[0]]) + ' و' + who(files[t[1]]) + ' فيهما البريد أو الجوال نفسه.', who(files[t[0]]) + ' and ' + who(files[t[1]]) + ' share one e-mail or mobile.')) + '</b> ' + esc(L('هل هو شخص واحد أرسل مرتين؟', 'Is it one person who applied twice?')) + '<div class="row" style="margin-top:8px"><button type="button" class="sm" data-do="twin">' + esc(L('نعم، أبقِ ' + who(files[t[1]]) + ' وحده', 'Yes, keep ' + who(files[t[1]]) + ' only')) + '</button><button type="button" class="ghost sm" data-do="both">' + esc(L('لا، شخصان', 'No, two people')) + '</button></div></div>' + h; files[t[1]].twin = files[t[0]].id; });
  if (bad.length) h += '<div class="away"><b>' + esc(L(plural(bad.length, 'ملف واحد لم يُقرأ', 'ملفان لم يُقرآ', 'ملفات لم تُقرأ', 'ملفاً لم تُقرأ') + (bad.length === 1 ? '، ولا يُحسب ذلك على صاحبه:' : '، ولا يُحسب ذلك على أصحابها:'), (bad.length === 1 ? 'One file was not read' : bad.length + ' files were not read') + ', and it does not count against anyone:')) + '</b><ul>' + bad.map((f) => '<li><bdi>' + esc(f.file) + '</bdi>: ' + esc(L(BADFILE[f.why][0], BADFILE[f.why][1])) + (ex ? '' : ' <button type="button" class="link" data-do="hand" data-id="' + f.id + '">' + esc(L('قرأتُه بنفسي، أضف صاحبه', 'I read it myself, add this person')) + '</button>') + '</li>').join('') + '</ul></div>';
  if (!ex && files.length) h += '<div class="row" style="margin-top:12px"><button type="button" class="ghost sm" data-do="wipe">' + esc(L('امسح السير كلها من هذا الجهاز', 'Erase all the CVs from this device')) + '</button></div>' + (S.ok ? '' : '<p class="err">' + esc(L('متصفحك لا يحفظ العمل هنا، فلا تغلق الصفحة قبل أن تنزّل الملفات.', 'Your browser keeps nothing here, so don’t close the page before you download the files.')) + '</p>');
  m.innerHTML = h;
}
function draw() { keep(); drawSide(); drawMain(); $('#toEx').hidden = ex; $('#btnOwn').hidden = !ex; }

/* ---------- a line in its place ---------- */
function see(f, i, n) {
  const mark = {}, o = n ? F.look(f.cv, need(n), f.pick[n]) : null; if (o) o.lines.forEach((k) => { mark[k] = 1; }); if (i >= 0) mark[i] = 1; let page = f.cv.lines[0].page;
  $('#dlgT').textContent = (f.shown && f.name || who(f)) + (f.file ? ' · ' + f.file : ''); $('#dlgB').innerHTML = f.cv.lines.map((l) => { const hid = L('[مخفي]', '[hidden]'), t = f.shown ? l.t : F.cover(f.cv, l.i, hid), p = l.page !== page ? '<p class="pg">' + esc(L('صفحة ', 'Page ') + l.page) + '</p>' : ''; page = l.page; return p + '<p dir="auto" class="' + (l.head ? 'hd ' : '') + (mark[l.i] ? 'on ' : '') + (t === hid ? 'hid' : '') + '"' + (l.i === i ? ' id="here"' : '') + '>' + esc(t.replace(/\t/g, '   |   ')) + '</p>'; }).join('');
  $('#dlg').showModal(); const h = $('#here'); $('#dlgB').scrollTop = h ? Math.max(0, h.offsetTop - $('#dlgB').offsetTop - 120) : 0;
}

/* ---------- what is pressed ---------- */
const kindOf = (t) => F.holds(t, 'الإنجليزية') || /english|arabic|french|urdu|hindi|العربية|الفرنسية|الأوردو|الهندية|لغة/i.test(t) ? 'tongue' : F.city(t) ? 'city' : 'word';
function addNeed(text) {
  text = text.trim(); if (!text) return; err = ''; if (F.barred(text)) { err = L('هذا عن من يكون الشخص، لا عما يستطيعه، فلا يدخل في الترتيب.', 'This is about who a person is, not what they can do, so it takes no part in the order.'); return; }
  const y = F.norm(text).match(/(\d{1,2})\+? ?(?:سنه|سنوات|سنين|عام|اعوام|years?)/), id = 'n' + (Math.max(0, ...job.needs.map((n) => +n.id.slice(1))) + 1); let w = text;
  if (y) w = text.normalize('NFKC').replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\d{1,2}\+? ?(?:سنة|سنوات|سنين|عام|أعوام|years?)/i, ' ').replace(/(^| )(?:خبرة|في|من|experience|of|in|as)(?= |$)/gi, ' ').replace(/ +/g, ' ').trim() || job.title;
  job.needs.push({ id, kind: y ? 'years' : kindOf(text), name: y ? L('خبرة: ', 'Experience: ') + w : text, want: y ? Math.max(1, Math.min(20, +y[1])) : 1, weight: 3, must: false, words: [w].concat(F.also(w)) }); openNeed = id;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]'); if (!b) return; const d = b.dataset.do, art = b.closest('[data-f]'), f = art && files.find((x) => x.id === art.dataset.f), nb = b.closest('[data-need]'), n = nb && need(nb.dataset.need), k = +b.dataset.k; if (n && !f) openNeed = n.id; const pick = () => (f.pick[n.id] = f.pick[n.id] || {});
  if (d === 'open') { on = on === f.id ? 'none' : f.id; drawMain(); const a = document.querySelector('[data-f="' + f.id + '"]'); if (a && a.getBoundingClientRect().top < 0) a.scrollIntoView(); return; }
  if (d === 'flip') { shut = !shut; return drawSide(); }
  if (d === 'see') return see(f, k, b.dataset.n); if (d === 'docs' || d === 'book') return give(d);
  if (d === 'short') return $('#short').scrollIntoView(); if (d === 'go') { on = f.id; drawMain(); return document.querySelector('.ap[data-f="' + f.id + '"]').scrollIntoView(); }
  if (d === 'five') order().rows.filter((x) => !x.stop.length).slice(0, 5).forEach((x) => add(files.find((y) => y.id === x.id))); else if (d === 'put') add(f); else if (d === 'drop') drop(f);
  else if (d === 'seen') { f.seen = mark(f); const nx = listed().find((x) => !seen(x)); if (nx) on = nx.id; keep(); drawMain(); return (nx ? document.querySelector('.ap[data-f="' + nx.id + '"]') : $('#short')).scrollIntoView(); }
  else if (d === 'hand') { const x = files.find((y) => y.id === b.dataset.id); x.hand = true; x.lines = []; x.cv = F.open([], now()); x.no = files.filter((y) => y.cv).length; on = x.id; }
  if (d === 'cut') { if (n.words.length > 1) n.words.splice(k, 1); else err = L('أبقِ كلمة واحدة على الأقل، أو احذف الشرط.', 'Keep at least one word, or remove the need.'); } else if (d === 'imp') n.weight = k; else if (d === 'gone') job.needs = job.needs.filter((x) => x !== n);
  else if (d === 'word') addWord(n, $('[data-word="' + n.id + '"]').value); else if (d === 'add') addNeed($('#newNeed').value);
  else if (d === 'count') { const p = pick(); p.jobs = Object.assign({}, p.jobs, { [k]: true }); } else if (d === 'uncount') delete pick().jobs; else if (d === 'yes' || d === 'no') pick().say = d; else if (d === 'unsay') delete pick().say;
  else if (d === 'name') f.shown = !f.shown; else if (d === 'twin') files.find((x) => x.id === f.twin).out = true; else if (d === 'both') f.both = true; else if (d === 'wipe') { files = []; own.files = files; on = null; }
  if (d !== 'cut' && d !== 'add') err = ''; draw();
});
const addWord = (n, w) => { w = w.trim(); if (w && F.barred(w)) err = L('هذه الكلمة عن من يكون الشخص، لا عما يستطيعه.', 'This word is about who a person is, not what they can do.'); else if (w && !n.words.some((x) => F.norm(x) === F.norm(w))) n.words.push(w); };
document.addEventListener('change', (e) => { const t = e.target; if (t.dataset.name) { files.find((x) => x.id === t.dataset.name).name = t.value.trim(); keep(); drawMain(); } else if (t.dataset.must) { need(t.dataset.must).must = t.checked; openNeed = t.dataset.must; draw(); } else if (t.id === 'jobT' && !t.readOnly) { job.title = t.value.trim(); keep(); } });
document.addEventListener('keydown', (e) => { if (e.key !== 'Enter' || e.target.readOnly) return; if (e.target.id === 'newNeed') { addNeed(e.target.value); draw(); const i = $('#newNeed'); if (i) i.focus(); } else if (e.target.dataset && e.target.dataset.word) { const n = need(e.target.dataset.word); addWord(n, e.target.value); openNeed = n.id; draw(); $('[data-word="' + n.id + '"]').focus(); } });
document.addEventListener('toggle', (e) => { if (e.target.matches && e.target.matches('details.why')) why = e.target.open; if (e.target.matches && e.target.matches('details.need')) { if (e.target.open) { openNeed = e.target.dataset.need; document.querySelectorAll('details.need[open]').forEach((x) => { if (x !== e.target) x.open = false; }); } else if (openNeed === e.target.dataset.need) openNeed = null; } }, true);
$('#dlgX').addEventListener('click', () => $('#dlg').close()); $('#dlg').addEventListener('click', (e) => { if (e.target === $('#dlg')) $('#dlg').close(); });

/* ---------- the person's own CVs ---------- */
function goOwn() { ex = false; own = own || { job: { title: '', needs: [] }, files: [] }; job = own.job; files = own.files; on = null; err = ''; openNeed = null; shut = files.length > 0; draw(); }
/** Work left here before: the lines are read again, so a newer reading rule applies to them too. */
function back(v) { own = { job: v.job, files: v.files }; own.files.forEach((f) => { if (f.lines) f.cv = F.open(f.lines, NOWM()); }); goOwn(); }
async function bring(list) {
  list = Array.from(list); if (!list.length || busy) return; const room = 60 - files.length; if (list.length > room) DK.toast(L('حتى 60 ملفاً في الوظيفة الواحدة. أخذت أول ' + room + '.', 'Up to 60 files for one job. I took the first ' + room + '.')); list = list.slice(0, room); let i = 0;
  for (const x of list) { busy = [++i, list.length]; drawMain(); let r; try { r = await T.read(x); } catch (e) { r = { why: 'bad' }; } const f = Object.assign({ id: 'f' + String(files.length + 1).padStart(3, '0'), no: 0, pick: {}, shown: false, file: x.name }, r); if (f.lines) { f.no = files.filter((y) => y.cv).length + 1; f.cv = F.open(f.lines, now()); } files.push(f); }
  busy = null; if (job.needs.length) shut = true; draw();
}
$('#btnOwn').addEventListener('click', () => { if (OPEN) goOwn(); }); $('#toEx').addEventListener('click', () => { useExample(); draw(); });
if (OPEN) { $('#file').addEventListener('change', (e) => { bring(e.target.files).then(() => { e.target.value = ''; }); }); document.addEventListener('click', (e) => { if (e.target.closest('#zone')) { e.preventDefault(); $('#file').click(); } }); document.addEventListener('keydown', (e) => { if (e.target.id === 'zone' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); $('#file').click(); } });
  document.addEventListener('dragover', (e) => { if (!ex) e.preventDefault(); }); document.addEventListener('drop', (e) => { if (!ex && e.dataTransfer) { e.preventDefault(); bring(e.dataTransfer.files); } }); }
window.addEventListener('beforeunload', (e) => { if (!ex && files.length && (busy || !S.ok)) e.preventDefault(); });

DK.onLang ? DK.onLang(() => { if (ex) useExample(); draw(); }) : document.addEventListener('dk:lang', () => { if (ex) useExample(); draw(); });
useExample(); draw();
if (OPEN) S.load().then((v) => { if (v && ex && !own) back(v); });
})();
