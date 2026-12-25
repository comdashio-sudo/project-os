/* CV Studio engine: pure, no document. Orders a CV for one job and checks it by written rules. It writes nothing about the person: no skill, figure, date or
   employer comes from here, and the only new wording is `tidy`, which swaps a weak opening for its own verb and is used only after the person accepts it.
   Every text is a pair [Arabic, English].
   cv = {name, role, city, phone, mail, summary, jobs: [{id, title, at, from, to (year * 12 + month, to null = today), points: [{id, t}]}], studies: [{id, what, at, year}], skills: [{id, t}]}
   job = {id, n, wants: [{id, text, must}]} */
(function (root) {
  'use strict';
  /* ---------- words: cut to their stems, so «التقارير» meets «تقارير» and “returns” meets “return” ---------- */
  var plain = function (s) { return String(s || '').replace(/اً|ًا/g, '').replace(/[\u064B-\u0652\u0640\u200E\u200F\u2066-\u2069]/g, '').replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').toLowerCase(); };
  function stem(w) {
    if (/[\u0600-\u06FF]/.test(w)) { var m = w.match(/^(?:و|ف)?(?:بال|كال|فال|ال|لل)(.{3,})$/); if (m) w = m[1]; m = w.match(/^(.{3,}?)(?:ات|ين|ون|يه|ها|ه|ي)$/); return m ? m[1] : w; }
    var e = w.replace(/['’]s?$/, ''); if (/[a-z]{4,}ies$/.test(e)) return e.slice(0, -3) + 'y'; e = e.replace(/([^s])s$/, '$1'); return /[a-z]{3,}ing$/.test(e) ? e.slice(0, -3) : /[a-z]{3,}ed$/.test(e) ? e.slice(0, -2) : e.replace(/([a-z]{3,})e$/, '$1');
  }
  var words = function (s) { return plain(s).split(/[^0-9a-z\u0621-\u064A+#.]+/).map(function (w) { return w.replace(/^\.+|\.+$/g, ''); }).filter(Boolean); }, stems = function (s) { return words(s).map(stem); };
  /* A subject a job may ask for: its two names, then the ways people write it. Only these are matched across the two languages; anything else is matched by its own words. */
  var LIST = [
    ['close', 'الإقفال الشهري', 'Month-end close', 'اقفال شهري|اقفال حسابات|اقفلت حسابات|اقفال مالي|اقفال', 'month-end close|month end|monthly close|closed the books|financial close|closing the books'],
    ['vat', 'ضريبة القيمة المضافة', 'VAT returns', 'ضريبه القيمه المضافه|اقرارات ضريبيه|اقرار ضريبي|اقرارا ضريبيا', 'vat|tax return'],
    ['zakat', 'الزكاة', 'Zakat', 'زكاه', 'zakat'], ['excel', 'Excel', 'Excel', 'excel|اكسل|اكسيل', 'excel|spreadsheet'], ['powerbi', 'Power BI', 'Power BI', 'power bi|باور بي اي', 'power bi'],
    ['erp', 'نظام محاسبي', 'Accounting system', 'نظام محاسبي|انظمه محاسبيه|erp|sap|odoo|اودو|oracle|اوراكل', 'accounting system|accounting software|erp|sap|odoo|oracle|quickbooks'],
    ['team', 'قيادة فريق', 'Leading a team', 'قياده فريق|قدت فريق|ادرت فريق|اداره فريق|اشرفت علي|اشراف علي', 'leading a team|lead a team|led a team|team leadership|supervised|supervis|managed a team|managing a team|team of'],
    ['forecast', 'التوقعات المالية', 'Forecasting', 'توقعات ماليه|تنبو مالي|توقع مالي', 'forecast'], ['budget', 'الميزانيات', 'Budgeting', 'ميزانيه|ميزانيات|موازنه|موازنات', 'budget'],
    ['english', 'اللغة الإنجليزية', 'English', 'انجليزيه|لغه انجليزيه', 'english'], ['arabic', 'اللغة العربية', 'Arabic', 'لغه عربيه', 'arabic'],
    ['audit', 'المراجعة والتدقيق', 'Auditing', 'مراجع خارجي|مراجعه داخليه|مراجعه حسابات|مراجع داخلي|تدقيق|مراجعه خارجيه|مراجعه', 'audit'], ['controls', 'الضوابط الداخلية', 'Internal controls', 'ضوابط داخليه|رقابه داخليه', 'internal control'],
    ['payroll', 'الرواتب', 'Payroll', 'رواتب|مسير رواتب', 'payroll'], ['recruit', 'التوظيف', 'Recruitment', 'توظيف|استقطاب', 'recruit|hiring|talent acquisition'], ['train', 'التدريب', 'Training', 'تدريب|دربت', 'training|trained'],
    ['sales', 'المبيعات', 'Sales', 'مبيعات', 'sales|selling'], ['crm', 'نظام إدارة العملاء', 'CRM system', 'crm|اداره علاقات العملاء|نظام اداره العملاء', 'crm|salesforce|hubspot'], ['service', 'خدمة العملاء', 'Customer service', 'خدمه عملاء|خدمه العملاء|شكاوي|شكاوي العملاء', 'customer service|customer support|complaint'],
    ['negotiate', 'التفاوض', 'Negotiation', 'تفاوض|فاوضت', 'negotiat'], ['purchase', 'المشتريات', 'Procurement', 'مشتريات|توريد', 'procurement|purchasing'], ['stock', 'المخزون', 'Inventory', 'مخزون|مستودع|مستودعات|جرد|جردت', 'inventory|warehouse|stock'],
    ['marketing', 'التسويق', 'Marketing', 'تسويق|حملات اعلانيه|حمله اعلانيه', 'marketing|campaign'], ['social', 'وسائل التواصل', 'Social media', 'وسائل تواصل|تواصل اجتماعي|سوشال ميديا', 'social media'], ['seo', 'تحسين محركات البحث', 'SEO', 'محركات بحث|seo', 'seo|search engine'],
    ['design', 'التصميم الجرافيكي', 'Graphic design', 'تصميم جرافيك|تصميم جرافيكي|فوتوشوب|photoshop|illustrator', 'graphic design|photoshop|illustrator'], ['figma', 'Figma', 'Figma', 'figma|فيجما', 'figma'],
    ['autocad', 'AutoCAD', 'AutoCAD', 'autocad|اوتوكاد', 'autocad'], ['revit', 'Revit', 'Revit', 'revit|ريفيت', 'revit|bim'], ['p6', 'Primavera P6', 'Primavera P6', 'primavera|بريمافيرا|p6', 'primavera|p6'], ['msproject', 'MS Project', 'MS Project', 'ms project|microsoft project', 'ms project|microsoft project'],
    ['schedule', 'الجدول الزمني', 'Scheduling', 'جدول زمني|جداول زمنيه|جدوله', 'schedul'], ['quantity', 'حصر الكميات', 'Quantity surveying', 'حصر كميات|حصر الكميات|جداول كميات|جدول كميات', 'quantity|quantities|boq|bill of quantities'], ['site', 'الإشراف الميداني', 'Site supervision', 'موقع بناء|اشراف ميداني|مهندس موقع|مواقع البناء', 'site supervision|construction site|site engineer'], ['safety', 'السلامة المهنية', 'Occupational safety', 'سلامه مهنيه|السلامه|osha|نيبوش|nebosh', 'safety|osha|nebosh'],
    ['pm', 'إدارة المشاريع', 'Project management', 'اداره مشاريع|اداره المشاريع|ادرت مشاريع|ادرت مشروع|pmp', 'project management|managed project|pmp|project manager'], ['contracts', 'إدارة العقود', 'Contract management', 'عقود|عقد', 'contract'],
    ['sql', 'SQL', 'SQL', 'sql|قواعد بيانات', 'sql|database'], ['python', 'Python', 'Python', 'python|بايثون', 'python'], ['js', 'JavaScript', 'JavaScript', 'javascript|جافاسكربت|react|node.js', 'javascript|typescript|react|node.js'], ['java', 'Java', 'Java', 'java|جافا', 'java'], ['cloud', 'الحوسبة السحابية', 'Cloud', 'سحابيه|aws|azure', 'cloud|aws|azure|gcp'], ['network', 'الشبكات', 'Networks', 'شبكات|ccna', 'network|ccna'], ['security', 'الأمن السيبراني', 'Cybersecurity', 'امن سيبراني|امن معلومات', 'cybersecurity|information security'], ['data', 'تحليل البيانات', 'Data analysis', 'تحليل بيانات|تحليل البيانات|حللت بيانات', 'data analysis|analysed data|analyzed data|data analyst'],
    ['report', 'إعداد التقارير', 'Reporting', 'تقارير|تقرير|تقريرا', 'report'], ['present', 'العروض التقديمية', 'Presentations', 'عروض تقديميه|عرض تقديمي|باوربوينت|powerpoint', 'presentation|powerpoint'], ['word', 'Word', 'Word', 'word|وورد', 'ms word|microsoft word'],
    ['secretary', 'السكرتارية', 'Secretarial work', 'سكرتاريه|سكرتير', 'secretar'], ['archive', 'الأرشفة', 'Filing', 'ارشفه|ارشفت|ارشيف', 'filing|archiv'], ['meetings', 'تنسيق الاجتماعات', 'Arranging meetings', 'تنسيق اجتماعات|اجتماعات|محاضر', 'meeting|minutes'], ['typing', 'إدخال البيانات', 'Data entry', 'ادخال بيانات|ادخال البيانات|ادخلت بيانات', 'data entry'],
    ['teach', 'التدريس', 'Teaching', 'تدريس|درست طلاب|معلم|معلمه|مدرس|مدرسه لغه|شرح دروس', 'teaching|taught|teacher'], ['curriculum', 'المناهج', 'Curriculum', 'مناهج|منهج', 'curriculum|curricula'], ['class', 'إدارة الصف', 'Classroom management', 'اداره صف|اداره الصف', 'classroom management'],
    ['patient', 'رعاية المرضى', 'Patient care', 'رعايه مرضي|مرضي|تمريض', 'patient|nursing'], ['cpr', 'الإنعاش القلبي', 'CPR', 'انعاش قلبي|cpr|bls', 'cpr|bls'], ['quality', 'الجودة', 'Quality', 'جوده|ايزو|iso', 'quality|iso'], ['driving', 'رخصة القيادة', 'Driving licence', 'رخصه قياده|رخصه القياده', 'driving licen|driver licen'], ['shift', 'العمل بالورديات', 'Shift work', 'ورديات|ورديه', 'shift'], ['ecom', 'المتاجر الإلكترونية', 'E-commerce', 'متجر الكتروني|متاجر الكترونيه|سله|زد|shopify', 'e-commerce|ecommerce|online store|shopify']
  ];
  var CONCEPT = LIST.map(function (c) { return { id: c[0], n: [c[1], c[2]], say: (c[3] + '|' + c[4]).split('|').map(stems) }; }), BY = {}; CONCEPT.forEach(function (c) { BY[c.id] = c; });
  /** Is this run of stems in the text, in order and side by side? A Latin word may go on («forecast» in “forecasting”), an Arabic one must be the same. */
  function has(text, say) { for (var i = 0; i + say.length <= text.length; i++) if (say.every(function (w, k) { var t = text[i + k]; return t === w || (w.length >= 5 && /^[a-z]/.test(w) && t.indexOf(w) === 0); })) return true; return false; }
  function concepts(pair) { var a = [].concat(pair).map(stems), out = {}; CONCEPT.forEach(function (c) { if (a.some(function (t) { return c.say.some(function (s) { return has(t, s); }); })) out[c.id] = 1; }); return Object.keys(out); }
  var STOP = {}; stems('خبرة خبره سنة سنوات سنين القدرة قدرة على في من عن مع إلى أو و العمل عمل جيد جيدة ممتاز ممتازة مهارات مهارة معرفة إجادة إتقان استخدام لا تقل ذات صلة مجال يفضل يجب شرط لدى أن يكون تكون حاصل درجة شهادة بكالوريوس دبلوم تحت ضغط ضمن فريق روح التواصل عالية عال كل هذا ذلك خلال بين كما ثم قبل بعد ما يعادلها يعادله معادل أعلى فأعلى equivalent higher above نحو شهر شهريا يوم experience years year ability able to and or of in with for the a an on at by from strong good excellent skill skills knowledge proficient proficiency proficiently working work minimum least plus preferred must required requirement degree bachelor diploma have has be is are related field using use team player under pressure communication high level month monthly each every about').forEach(function (w) { STOP[w] = 1; });
  var keys = function (s) { return stems(s).filter(function (w) { return !STOP[w] && w.length > 1 && !/^\d+$/.test(w); }).filter(function (w, i, a) { return a.indexOf(w) === i; }); };

  /* ---------- the job advert: one line, one need ---------- */
  function wants(ad) {
    var soft = false, out = [], seen = {};
    String(ad || '').split(/\r?\n|[•●▪◦·■]|؛|;/).reduce(function (a, l) { return a.concat(l.length > 160 ? l.split(/(?<=[.!؟])\s+/) : [l]); }, []).forEach(function (l) {
      l = l.replace(/^[\s\-–—*]+|^\s*[0-9٠-٩]+\s*[.)\-]\s*/g, '').trim(); var p = plain(l); if (!/[a-z\u0621-\u064A]{2}/.test(p)) return;
      var head = /[:：]$/.test(l) || (/^(المتطلبات|الشروط|المهام|المسووليات|المسؤوليات|المهارات|المميزات|requirements|responsibilities|duties|skills|benefits|preferred|nice to have)[^،,]*$/.test(p) && words(l).length <= 4), light = /يفضل|مفضل|ميزه|ميزة|preferred|a plus|nice to have|advantage|desirable/.test(p);
      if (head) { soft = light || /مميزات|benefits/.test(p); return; } if (words(l).length < 1 || l.length > 240 || seen[p]) return; seen[p] = 1; out.push({ id: 'w' + out.length, text: [l, l], must: !(soft || light) });
    }); return out.slice(0, 30);
  }
  // «استلام» and «استلمت», «وأوراق» and «أوراق»: one word in two forms, by what is left without the long vowels
  var bone = function (w) { return /[\u0600-\u06FF]/.test(w) ? w.replace(/^و(?=.{4})/, '').replace(/[اوي]/g, '').replace(/ت$/, '') : w; }, meet = function (t, w) { var b = bone(w); return t.some(function (x) { return x === w || (b.length >= 3 && bone(x) === b); }); };
  /** How well one line of the CV speaks to a need: a named subject in both, or the need's own words. 0 = not at all. */
  function near(want, pair) {
    var need = concepts(want.text), have = concepts(pair), hit = need.filter(function (c) { return have.indexOf(c) >= 0; }).length; if (need.length) return hit / need.length;
    var k = keys(want.text[0]), k2 = want.text[1] === want.text[0] ? [] : keys(want.text[1]), t = stems([].concat(pair).join(' ')), on = function (l) { return l.length ? l.filter(function (w) { return meet(t, w); }).length : 0; }, best = on(k) / (k.length || 1) >= on(k2) / (k2.length || 1) ? [on(k), k.length] : [on(k2), k2.length];
    return best[1] && best[0] && best[0] / best[1] >= 0.5 ? best[0] / best[1] : 0;
  }
  // a degree is looked for in the studies only: the word «محاسب» in a job title is no degree in accounting
  var DEGREE = [[/ثانويه|high school|secondary/, 1], [/دبلوم|diploma/, 2], [/بكالوريوس|جامعي|bachelor|\bbsc\b|\bba\b|\bbba\b|\bbeng\b/, 3], [/ماجستير|\bmaster|\bmsc\b|\bmba\b|\bma\b/, 4], [/دكتوراه|\bphd\b|doctora/, 5]], level = function (s, low) { var p = plain(s), l = DEGREE.filter(function (d) { return d[0].test(p); }).map(function (d) { return d[1]; }); return l.length ? (low ? Math.min : Math.max).apply(null, l) : 0; };
  function degree(want, what) { var need = level(want.text[0] + ' ' + want.text[1], true), got = level(what.join(' ')); if (!got || got < need) return 0; var t = stems(what.join(' ')), k = keys(want.text[0]).filter(function (w) { return !level(w); }); return !k.length || /اي تخصص|any (?:field|major|discipline)/.test(plain(want.text[0])) || k.some(function (w) { return t.indexOf(w) >= 0; }) ? 1 : 0; }
  /* Is it certain that this line proves this need? Only when every word of the need is in the line itself, or is a subject the line names plainly. Anything less is a question to the
     person, never a proof: a wide word («مراجعة», “training”), another product of the same kind (Odoo for SAP), a number or a level the line does not state, years in one field, or a line that says «ساعدت». */
  var WIDE = {}; 'اشرفت علي|اشراف علي|supervised|supervis|اقفال|اقرار ضريبي|اقرارا ضريبيا|اقرارات ضريبيه|tax return|مراجعه|عقد|عقود|contract|اجتماعات|محاضر|meeting|minutes|شبكات|network|جوده|quality|سلامه|السلامه|safety|تدريب|دربت|training|trained|مستودع|مستودعات|stock|warehouse|تسويق|campaign|تقارير|تقرير|تقريرا|report|انجليزيه|english|arabic|لغه عربيه|مرضي|patient|ورديات|ورديه|shift|سله|زد|توريد|توظيف|معلم|معلمه|مدرس|teacher|قواعد بيانات|database|تعليم|منهج|مناهج|ارشيف|سكرتير|ميزانيه|ميزانيات|budget|شكاوي|complaint|محركات بحث|موقع بناء|جدوله|schedul|مبيعات|sales|selling|زكاه|zakat|رواتب|payroll'.split('|').forEach(function (p) { WIDE[stems(p).join(' ')] = 1; });
  var MAKES = {}; stems('sap odoo اودو oracle اوراكل quickbooks react node.js typescript aws azure gcp salesforce hubspot photoshop فوتوشوب illustrator revit ريفيت bim osha nebosh نيبوش shopify pmp ccna iso ايزو powerpoint باوربوينت erp crm').forEach(function (w) { MAKES[w] = 1; });
  var PART = /(?:^| )(?:ساعد|ساهم|شارك|تعلم|حضرت|لم |لا |بدون|دون|help|assist|support|took part|participat|contribut|learn|attend|not |never|without )/, GRADE = /اجاده|اتقان|متقن|ممتاز|متقدم|خبير|طلاقه|proficien|fluent|advanced|expert|excellent|strong|native|مستوي/;
  function sure(want, line) {
    if (years(want) || !line || line.kind === 'said') return false; if (level(want.text[0], true)) { var what = stems(line.t.join(' ')); return /اي تخصص|any (?:field|major|discipline)/.test(plain(want.text[0])) || plain(want.text[0]).split(/ او | or |،|,|\//).some(function (a, i, all) { var k = keys(a).filter(function (w) { return !level(w); }); return k.length ? k.every(function (w) { return what.indexOf(w) >= 0; }) : all.length === 1; }); }
    return want.text.some(function (text, i) {
      if (i && text === want.text[0]) return false; if (/\d/.test(plain(text).replace(/\bp6\b/g, '')) || GRADE.test(plain(text))) return false;
      return line.t.some(function (own) {
        if (!own || PART.test(' ' + plain(own) + ' ')) return false; var t = stems(own), n = stems(text), done = n.map(function (w) { return STOP[w] || t.indexOf(w) >= 0; });
        CONCEPT.forEach(function (c) { var good = c.say.some(function (s) { return !WIDE[s.join(' ')] && has(t, s); }); if (good) c.say.forEach(function (s) { for (var a = 0; a + s.length <= n.length; a++) if (s.every(function (w, z) { return n[a + z] === w; })) s.forEach(function (w, z) { if (!MAKES[w]) done[a + z] = true; }); }); });
        return n.some(function (w) { return !STOP[w]; }) && done.every(Boolean);
      });
    });
  }
  function years(want) { var p = words(want.text[0]).map(function (w) { return NUMBER[w] || w; }).join(' '); if (/سنتين|سنتان|عامين|عامان/.test(p)) return 2; if (/(?:^| )(?:سنه|عام|a year|one year)(?: |$)/.test(p) && !/\d/.test(p)) return /خبر|experience/.test(p) ? 1 : 0; var m = p.match(/(\d{1,2})(?: (?:الي|to|and|و))? \d{1,2}\+? (?:سنه|سنوات|سنين|years?|yrs)/) || p.match(/(\d{1,2})\+? (?:سنه|سنوات|سنين|عام|اعوام|years?|yrs)/) || p.match(/(?:years?|yrs)\D{0,12}(\d{1,2})/); return m ? Number(m[1]) : 0; }
  /** Each need beside the person's own line that speaks to it, word for word: shown (a line of work that certainly speaks to it, or that the person said does), ask (a line that may: the person is asked), said (only listed or in the summary), missing. picks = {need: 'none' | line id} is the person's own answer. */
  function match(cv, job, picks, now) {
    picks = picks || {}; var lines = []; cv.jobs.forEach(function (j) { j.points.forEach(function (p) { lines.push({ kind: 'shown', id: p.id, t: p.t }); }); lines.push({ kind: 'title', id: 'title-' + j.id, t: j.title }); }); cv.skills.forEach(function (s) { lines.push({ kind: 'said', id: s.id, t: s.t }); }); lines.push({ kind: 'said', id: 'summary', t: cv.summary });
    (cv.studies || []).forEach(function (s) { lines.push({ kind: 'study', id: s.id, t: [s.what[0], s.what[1]] }); });
    var out = { rows: [], shown: [], ask: [], said: [], missing: [], must: [] }, whole = concepts([].concat.apply([], lines.map(function (l) { return l.t; })));
    job.wants.forEach(function (w) {
      var pick = picks[w.text[0]], best = null, top = 0; if (pick && pick !== 'none') best = lines.filter(function (l) { return l.id === pick; })[0] || null;
      var deg = level(w.text[0], true), y = years(w), total = now ? months(cv, now) : 0;
      if (!pick) lines.forEach(function (l) { var v = deg ? (l.kind === 'study' ? degree(w, l.t) : 0) : near(w, l.t); v *= { shown: 1, title: 0.95, study: 0.9, said: 0.45 }[l.kind]; if (v > 0 && sure(w, l)) v += 1; if (v > top) { top = v; best = l; } });
      var kind = best ? (best.kind === 'said' ? 'said' : 'shown') : 'missing', bare = y && !pick && !best && !concepts(w.text).length && !keys(w.text[0]).length; // «خبرة 5 سنوات» and nothing else: the dates answer it
      if (y && now) { if (bare) kind = total >= y * 12 ? 'shown' : 'missing'; else if (kind !== 'missing' && total < y * 12) kind = 'said'; } var need = concepts(w.text), part = kind === 'missing' || pick || deg ? [] : !need.length ? (function () { var t = stems(best ? best.t.join(' ') : ''), i = w.text[1] !== w.text[0] && keys(w.text[0]).every(function (x) { return !meet(t, x); }) ? 1 : 0, l = keys(w.text[i]).filter(function (x) { return !meet(t, x); }); return keys(w.text[i]).length - l.length >= 2 ? [] : words(w.text[i]).filter(function (x) { return l.indexOf(stem(x)) >= 0; }).map(function (x) { return [x, x]; }); })() : need.filter(function (c) { return whole.indexOf(c) < 0; }).map(function (c) { return BY[c].n; }); if (kind === 'shown' && best && !pick && !sure(w, best)) kind = 'ask';
      out.rows.push({ want: w, kind: kind, line: best, part: part, years: now ? y : 0, months: total, short: !!(y && now && total < y * 12), picked: !!pick }); out[kind].push(w.id); if (kind === 'missing' && w.must) out.must.push(w.id);
    });
    var full = 0, got = 0; out.rows.forEach(function (r) { var v = r.want.must ? 2 : 1; full += v; got += v * (r.kind === 'shown' ? 1 : r.kind === 'said' ? 0.5 : 0); }); out.score = full ? got / full : 0; return out;
  }
  /** The same CV ordered for one job: what it asks for comes first. Nothing is added and nothing is dropped. */
  function fit(cv, job, picks) {
    var rows = match(cv, job, picks).rows, worth = function (x) { return rows.reduce(function (a, r) { return a + (r.picked ? (r.line && r.line.id === x.id ? 1 : 0) : near(r.want, x.t) > 0 ? 1 : 0) * (r.want.must ? 2 : 1); }, 0); };
    var sort = function (l) { return l.map(function (x, i) { return { x: x, i: i, v: worth(x) }; }).sort(function (a, b) { return b.v - a.v || a.i - b.i; }).map(function (o) { return Object.assign({}, o.x, { hit: o.v > 0 }); }); };
    return Object.assign({}, cv, { jobs: cv.jobs.map(function (j) { return Object.assign({}, j, { points: sort(j.points) }); }), skills: sort(cv.skills) });
  }

  /* ---------- dates, figures, length ---------- */
  function gaps(cv, now) { // months with no work between two jobs, more than three
    var l = cv.jobs.slice().sort(function (a, b) { return a.from - b.from; }), end = null, out = []; l.forEach(function (j) { if (end !== null && j.from - end > 3) out.push({ from: end, to: j.from, months: j.from - end }); end = Math.max(end || 0, j.to === null ? now : j.to); });
    if (end !== null && now - end > 3) out.push({ from: end, to: now, months: now - end }); return out;
  }
  function months(cv, now) { // time at work, a month held in two jobs counted once
    var seen = {}; cv.jobs.forEach(function (j) { for (var m = j.from; m < (j.to === null ? now : j.to); m++) seen[m] = 1; }); return Object.keys(seen).length;
  }
  var NUMBER = { اثنين: 2, اثنان: 2, اثنتين: 2, اثنتان: 2, ثلاثه: 3, ثلاث: 3, اربعه: 4, اربع: 4, خمسه: 5, خمس: 5, سته: 6, ست: 6, سبعه: 7, سبع: 7, ثمانيه: 8, ثماني: 8, تسعه: 9, تسع: 9, عشره: 10, عشر: 10, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  /** The figures a line states, whichever way they are written, in order of size: 1,200 and ١٢٠٠ are one figure. */
  function figures(s) { var p = plain(s).replace(/(\d)[,٬](?=\d{3})/g, '$1').replace(/٫/g, '.'), out = (p.match(/\d+(?:\.\d+)?/g) || []).map(Number); words(p).forEach(function (w) { if (NUMBER[w]) out.push(NUMBER[w]); }); return out.sort(function (a, b) { return a - b; }); }
  /** Every text of the CV, with where it stands: what the two languages, the checks and the file all go through. */
  function texts(cv) {
    var out = [{ at: 'name', t: cv.name }, { at: 'role', t: cv.role }, { at: 'city', t: cv.city }, { at: 'summary', t: cv.summary }];
    cv.jobs.forEach(function (j) { out.push({ at: 'title', id: j.id, t: j.title }, { at: 'at', id: j.id, t: j.at }); j.points.forEach(function (p) { out.push({ at: 'point', id: p.id, t: p.t }); }); });
    (cv.studies || []).forEach(function (s) { out.push({ at: 'what', id: s.id, t: s.what }, { at: 'where', id: s.id, t: s.at }); }); cv.skills.forEach(function (s) { out.push({ at: 'skill', id: s.id, t: s.t }); }); return out;
  }
  var filled = function (s) { return !!String(s || '').trim(); };
  /** What the file in language k (0 Arabic, 1 English) still lacks: written in the other language only, or a job with no title or an end before its start. The file waits for these; nothing is left out in silence. */
  function holes(cv, k) {
    var out = texts(cv).filter(function (x) { return !filled(x.t[k]) && filled(x.t[1 - k]); }); if (!filled(cv.name[0]) && !filled(cv.name[1])) out.unshift({ at: 'name', t: cv.name });
    cv.jobs.forEach(function (j) { if (!filled(j.title[0]) && !filled(j.title[1])) out.push({ at: 'title', id: j.id, t: j.title }); if (j.to !== null && j.to < j.from) out.push({ at: 'dates', id: j.id, t: j.title }); }); return out;
  }
  function check(cv, now, k) {
    k = k === undefined ? 1 : k; var pts = [].concat.apply([], cv.jobs.map(function (j) { return j.points; })).filter(function (p) { return filled(p.t[0]) || filled(p.t[1]); }), num = pts.filter(function (p) { return figures(p.t[0]).length || figures(p.t[1]).length; }).length, g = gaps(cv, now), n = function (s) { return words(s).length; };
    var long = pts.reduce(function (a, p) { return a + n(p.t[k]); }, 0) + n(cv.summary[k]), differ = texts(cv).filter(function (x) { return filled(x.t[0]) && filled(x.t[1]) && String(figures(x.t[0])) !== String(figures(x.t[1])); });
    return [{ id: 'contact', ok: filled(cv.phone) && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cv.mail || '') }, { id: 'numbers', ok: num >= pts.length / 2, n: num, of: pts.length }, { id: 'gap', ok: !g.length, gap: g[0] || null }, { id: 'long', ok: long <= 350, n: long }, { id: 'summary', ok: n(cv.summary[k]) <= 45 }, { id: 'same', ok: !differ.length, n: differ.length, first: differ[0] || null }];
  }

  /* ---------- a stronger opening, offered and never applied by itself ---------- */
  var DID = { إعداد: 'أعددت', اعداد: 'أعددت', إدارة: 'أدرت', ادارة: 'أدرت', متابعة: 'تابعت', مراجعة: 'راجعت', تنفيذ: 'نفّذت', تطوير: 'طوّرت', تنظيم: 'نظّمت', تنسيق: 'نسّقت', تصميم: 'صمّمت', تدريب: 'درّبت', تحليل: 'حلّلت', كتابة: 'كتبت', بناء: 'بنيت', تسجيل: 'سجّلت', إنشاء: 'أنشأت', انشاء: 'أنشأت', تقديم: 'قدّمت', تحديث: 'حدّثت', تحصيل: 'حصّلت', تخطيط: 'خطّطت', مطابقة: 'طابقت', صياغة: 'صغت', استقبال: 'استقبلت', أرشفة: 'أرشفت', ارشفة: 'أرشفت', صيانة: 'صنت', تركيب: 'ركّبت', فحص: 'فحصت', بيع: 'بعت', شراء: 'اشتريت', تدريس: 'درّست', حساب: 'حسبت', جرد: 'جردت', توثيق: 'وثّقت', تدقيق: 'دقّقت', تجهيز: 'جهّزت', إطلاق: 'أطلقت', اطلاق: 'أطلقت', قيادة: 'قدت', توظيف: 'وظّفت', ترجمة: 'ترجمت' };
  delete DID.صيانة; // «صنت» reads badly: left as the person wrote it
  var PAST = { managing: 'Managed', preparing: 'Prepared', leading: 'Led', developing: 'Developed', building: 'Built', designing: 'Designed', training: 'Trained', supervising: 'Supervised', reviewing: 'Reviewed', writing: 'Wrote', creating: 'Created', running: 'Ran', planning: 'Planned', organising: 'Organised', organizing: 'Organized', coordinating: 'Coordinated', analysing: 'Analysed', analyzing: 'Analyzed', selling: 'Sold', negotiating: 'Negotiated', maintaining: 'Maintained', testing: 'Tested', teaching: 'Taught', recording: 'Recorded', reconciling: 'Reconciled', processing: 'Processed', handling: 'Handled', monitoring: 'Monitored', tracking: 'Tracked', updating: 'Updated', delivering: 'Delivered', implementing: 'Implemented', installing: 'Installed', inspecting: 'Inspected', auditing: 'Audited', hiring: 'Hired', recruiting: 'Recruited', purchasing: 'Purchased', ordering: 'Ordered', filing: 'Filed', answering: 'Answered', drafting: 'Drafted', submitting: 'Submitted', overseeing: 'Oversaw', scheduling: 'Scheduled', launching: 'Launched', closing: 'Closed', collecting: 'Collected', translating: 'Translated', documenting: 'Documented' };
  /** «قمت بإعداد التقارير» → «أعددت التقارير», “Responsible for managing 3 branches” → “Managed 3 branches”. Only the opening changes; when the rest would no longer read right, or the line says «ساعدت» or «شاركت» (a smaller part, not to be made bigger), there is no suggestion: null. */
  function tidy(line, k) {
    line = String(line || '').trim(); var m, bits, i, w;
    if (k === 1) {
      m = line.match(/^(?:I\s+was\s+|I\s+am\s+|was\s+|being\s+)?(?:responsible\s+for|in\s+charge\s+of|tasked\s+with)\s+([a-z]+ing)\s+(.+)$/i) || line.match(/^(?:my\s+)?(?:duties|responsibilities|tasks)\s+(?:included|include|were)\s+([a-z]+ing)\s+(.+)$/i); if (!m || !PAST[m[1].toLowerCase()]) return null;
      bits = m[2].split(' '); for (i = 0; i < bits.length; i++) { w = bits[i].replace(/[,.;]+$/, '').toLowerCase(); if (/ing$/.test(w) && (i === 0 || bits[i - 1] === 'and' || /,$/.test(bits[i - 1]))) { if (!PAST[w]) return null; bits[i] = PAST[w].toLowerCase() + bits[i].slice(w.length); } }
      if (bits[0] === 'and' || /^[,]/.test(bits[0])) { /* “preparing and submitting reports”: both verbs were turned above */ } return PAST[m[1].toLowerCase()] + ' ' + bits.join(' ');
    }
    m = line.match(/^قمت\s+بـ?\s*(\S+)\s+(.+)$/) || line.match(/^(?:كنت\s+)?(?:مسؤول|مسئول)(?:اً|ًا|ا|ة|ةً)?\s+عن\s+(\S+)\s+(.+)$/); if (!m || !DID[m[1]]) return null;
    // an indefinite noun would now need an ending («تقريراً»): only what reads the same both ways goes on
    var same = function (a, n) { return /^ال|(?:ات|ين|ة|ها|هم|ي)[،.]?$|^[0-9٠-٩]/.test(a || '') || /^(?:ال|[0-9٠-٩])/.test(n || ''); }; bits = m[2].split(/\s+/); if (!same(bits[0], bits[1]) || /^و/.test(bits[0])) return null;
    for (i = 1; i < bits.length; i++) if (/^و(?!ال)/.test(bits[i]) || (/،$/.test(bits[i - 1]) && !/^ال/.test(bits[i]))) { w = bits[i].replace(/^و/, ''); if (!DID[w] || !same(bits[i + 1], bits[i + 2])) return null; bits[i] = (bits[i] === w ? '' : 'و') + DID[w]; }
    return DID[m[1]] + ' ' + bits.join(' ');
  }
  /* ---------- the same name in the other language, offered for a title, a city, a degree or a skill ---------- */
  var PAIRS = 'محاسب=Accountant|محاسب أول=Senior accountant|محلل مالي=Financial analyst|مدير مالي=Finance manager|مراجع داخلي=Internal auditor|مدير مشروع=Project manager|مدير مشاريع=Projects manager|مهندس مدني=Civil engineer|مهندس معماري=Architect|مهندس كهرباء=Electrical engineer|مهندس ميكانيكي=Mechanical engineer|مهندس موقع=Site engineer|مهندس تخطيط=Planning engineer|مدير مبيعات=Sales manager|مندوب مبيعات=Sales representative|أخصائي تسويق=Marketing specialist|مدير تسويق=Marketing manager|أخصائي موارد بشرية=HR specialist|مدير موارد بشرية=HR manager|مساعد إداري=Administrative assistant|سكرتير تنفيذي=Executive secretary|خدمة عملاء=Customer service representative|مصمم جرافيك=Graphic designer|مطور برمجيات=Software developer|محلل بيانات=Data analyst|معلم=Teacher|ممرض=Nurse|ممرضة=Nurse|صيدلي=Pharmacist|متدرب=Trainee|مدخل بيانات=Data entry clerk|أمين مستودع=Storekeeper|مدير فرع=Branch manager|مدير تشغيل=Operations manager|مشرف=Supervisor|الرياض=Riyadh|جدة=Jeddah|مكة المكرمة=Makkah|المدينة المنورة=Madinah|الدمام=Dammam|الخبر=Al Khobar|الظهران=Dhahran|الطائف=Taif|أبها=Abha|تبوك=Tabuk|بريدة=Buraydah|حائل=Hail|جازان=Jazan|نجران=Najran|بكالوريوس محاسبة=BSc in Accounting|بكالوريوس إدارة أعمال=BBA|بكالوريوس هندسة مدنية=BSc in Civil Engineering|بكالوريوس علوم حاسب=BSc in Computer Science|بكالوريوس تسويق=BSc in Marketing|ماجستير إدارة أعمال=MBA|الثانوية العامة=High school'.split('|').map(function (p) { return p.split('='); }).concat(LIST.map(function (c) { return [c[1], c[2]]; }));
  function other(text, from) { var p = plain(text).trim(), hit = p && PAIRS.filter(function (x) { return plain(x[from]) === p; })[0]; return hit ? hit[1 - from] : null; }

  function sample() {
    var ym = function (y, m) { return y * 12 + m; }, P = function (id, ar, en) { return { id: id, t: [ar, en] }; };
    var cv = { name: ['نايف المثالي', 'Naif Almithali'], role: ['محاسب', 'Accountant'], city: ['الرياض', 'Riyadh'], phone: '05X XXX XXXX', mail: 'naif@example.com',
      summary: ['محاسب بخبرة في الإقفال الشهري والإقرارات الضريبية، يحوّل ملفات متفرقة إلى تقارير تقرؤها الإدارة في دقيقة.', 'Accountant with experience in month-end close and VAT returns, who turns scattered files into reports a manager reads in a minute.'],
      jobs: [
        { id: 'j1', title: ['محاسب أول', 'Senior accountant'], at: ['شركة المثال للتجارة', 'Example Trading'], from: ym(2022, 3), to: null, points: [P('p1', 'أقفلت حسابات 4 فروع كل شهر، وقلّصت مدة الإقفال من 9 أيام إلى 4.', 'Closed the books of 4 branches each month and cut the close from 9 days to 4.'), P('p2', 'أعددت 19 إقراراً ضريبياً ربعياً بلا غرامات.', 'Prepared 19 quarterly VAT returns with no penalty.'), P('p3', 'أشرفت على محاسبين اثنين ودرّبتهما على النظام المحاسبي.', 'Supervised 2 accountants and trained them on the accounting system.'), P('p4', 'بنيت ملف Excel يقارن المصروف بالميزانية لكل فرع.', 'Built an Excel file that compares spending with budget for each branch.')] },
        { id: 'j2', title: ['محاسب', 'Accountant'], at: ['مؤسسة تجارية', 'A trading firm'], from: ym(2019, 6), to: ym(2021, 8), points: [P('p5', 'سجّلت نحو 600 فاتورة شهرياً وطابقتها مع كشوف البنك.', 'Recorded about 600 invoices a month and matched them to the bank statements.'), P('p6', 'جهّزت ملفات المراجع الخارجي وأجبت عن ملاحظاته.', 'Prepared the external auditor’s files and answered the findings.')] },
        { id: 'j3', title: ['متدرب', 'Trainee'], at: ['مكتب محاسبة', 'An accounting office'], from: ym(2018, 9), to: ym(2019, 6), points: [P('p7', 'راجعت مستندات 12 عميلاً صغيراً قبل إقرارات الزكاة.', 'Reviewed the documents of 12 small clients before their zakat returns.')] }],
      studies: [{ id: 'e1', what: ['بكالوريوس محاسبة', 'BSc in Accounting'], at: ['', ''], year: 2018 }], skills: [P('s1', 'Excel', 'Excel'), P('s2', 'الإنجليزية', 'English'), P('s3', 'ضريبة القيمة المضافة', 'VAT returns'), P('s4', 'Power BI', 'Power BI'), P('s5', 'نظام محاسبي', 'Accounting system')] };
    var jobs = [['senior', 'محاسب أول', 'Senior accountant', 'close! vat! erp team excel'], ['analyst', 'محلل مالي', 'Financial analyst', 'excel! powerbi! forecast! close english'], ['auditor', 'مراجع داخلي', 'Internal auditor', 'audit! controls! excel vat english']].map(function (j) { return { id: j[0], n: [j[1], j[2]], wants: j[3].split(' ').map(function (w) { var id = w.replace('!', ''); return { id: id, text: BY[id].n, must: w !== id }; }) }; });
    return { cv: cv, jobs: jobs, now: ym(2026, 12) };
  }
  var api = { match: match, gaps: gaps, months: months, check: check, fit: fit, wants: wants, near: near, sure: sure, concepts: concepts, figures: figures, texts: texts, holes: holes, tidy: tidy, other: other, sample: sample };
  root.CvEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
