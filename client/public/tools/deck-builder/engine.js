/* DASHIO Deck Builder — structuring engine (pure, rule-based, no network, no AI calls).
   Turns rough notes (Arabic, English or mixed) into a slide outline: title, agenda, section dividers,
   bullets, cards, KPI, bar chart, timeline and closing slides, plus the "DASHIO reading" of the notes.
   Node:    const DeckEngine = require('./engine.js');
   Browser: window.DeckEngine (needs ../_kit/kit.js loaded first). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../_kit/kit.js'), require('./control.js'), require('./template.js'));
  else root.DeckEngine = factory(root.DK, root.DeckControl, root.DeckTemplate);
})(typeof window !== 'undefined' ? window : globalThis, function (DK, DC, DT) {
  'use strict';

  /* ---------- script, direction and Arabic typography ---------- */
  var AR_CH = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;
  var LA_CH = /[A-Za-z]/g;
  var AR1 = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
  function counts(s) { s = String(s || ''); return { a: (s.match(AR_CH) || []).length, l: (s.match(LA_CH) || []).length }; }
  /** True when a paragraph should run right-to-left: mostly Arabic letters, or it starts in Arabic with a fair share of Arabic. */
  function isRtl(s) {
    var c = counts(s); if (!c.a) return false; if (!c.l) return true;
    var r = c.a / (c.a + c.l), first = String(s).match(/[A-Za-z\u0600-\u06FF]/);
    return r >= 0.4 || (!!first && AR1.test(first[0]) && r >= 0.25);
  }
  /** 'ar' or 'en' for a whole text. */
  function detectLang(s) { var c = counts(s); if (!c.a && !c.l) return 'ar'; return c.a / (c.a + c.l) >= 0.35 ? 'ar' : 'en'; }

  /** Arabic punctuation: Latin , ; ? next to Arabic words become ، ؛ ؟, no space before them, one space after.
      Commas between digits (1,250) are left alone. Returns {text, fixes}. */
  function fixPunct(s) {
    var n = 0, t = String(s);
    t = t.replace(/([\u0600-\u06FF])\s*,\s*(?=\S)/g, function (m, a) { n++; return a + '، '; });
    t = t.replace(/([^\d\s])\s*,\s*(?=[\u0600-\u06FF])/g, function (m, a) { n++; return a + '، '; });
    t = t.replace(/([\u0600-\u06FF])\s*;\s*/g, function (m, a) { n++; return a + '؛ '; });
    t = t.replace(/([\u0600-\u06FF])\s*\?/g, function (m, a) { n++; return a + '؟'; });
    t = t.replace(/\s+([،؛؟])/g, function (m, p) { n++; return p; });
    t = t.replace(/([،؛])(?=[^\s\d])/g, function (m, p) { n++; return p + ' '; });
    return { text: t.replace(/[ \t]{2,}/g, ' ').trim(), fixes: n };
  }
  var LRM = '\u200E';
  /** In a right-to-left paragraph a leading minus or plus would jump to the wrong side of its number (12%-).
      An invisible left-to-right mark before the sign keeps "-12%" in order. Returns {text, fixes}. */
  function guardSigns(s) {
    var n = 0;
    var t = String(s).replace(/(^|[\s(:،])([+\-−])(?=\d)/g, function (m, pre, sign) { n++; return pre + LRM + sign; });
    return { text: t, fixes: n };
  }

  /* ---------- numbers ---------- */
  var MULT = { k: 1e3, K: 1e3, 'ألف': 1e3, 'الف': 1e3, 'آلاف': 1e3, m: 1e6, M: 1e6, 'مليون': 1e6, 'ملايين': 1e6, bn: 1e9, B: 1e9, 'مليار': 1e9 };
  var MULT_RE = '(?:k|K|m|M|bn|B|ألف|الف|آلاف|مليون|ملايين|مليار)(?![A-Za-z\\u0600-\\u06FF])';
  var UNIT_RE = '(?:%|٪|ر\\.\\s?س|ريالاً|ريالا|ريال|SAR|SR|USD|\\$|م²|م2|m²|m2|sqm|متر مربع|يوماً|يوما|أيام|يوم|ساعة|ساعات|أسابيع|أسبوعاً|أسبوع|أشهر|شهراً|شهرا|شهر|سنوات|سنة|عاماً|عاما|عام|days?|hours?|hrs?|weeks?|months?|years?|موظفاً|موظفين|موظف|مشاريع|مشروعاً|مشروعا|مشروع|عملاء|عميل|فروع|فرع|مدن|مدينة|طلاب|طالباً|طالب|projects?|clients?|employees?|staff|branches|students|x)(?![A-Za-z\\u0600-\\u06FF])';
  var PRE_RE = '(?:(SAR|SR|USD|\\$|ر\\.\\s?س)\\s?)?';
  var NUM_RE = new RegExp(PRE_RE + '(?<![A-Za-z\\u0600-\\u06FF\\d.])([+\\-−]?\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|[+\\-−]?\\d+(?:\\.\\d+)?)(?:\\s?(' + MULT_RE + '))?(?:\\s?(' + UNIT_RE + '))?', 'g');
  function unitKind(pre, unit) {
    if (unit && /%|٪/.test(unit)) return 'pct';
    if (pre || (unit && /ر\.|ريال|SAR|SR|USD|\$/.test(unit))) return 'money';
    if (unit && /يوم|أيام|ساع|أسبوع|أسابيع|شهر|أشهر|سن|عام|day|hour|hr|week|month|year/i.test(unit)) return 'time';
    if (unit && /م²|م2|m²|m2|sqm|متر/.test(unit)) return 'area';
    if (unit) return 'count';
    return 'plain';
  }

  /* ---------- dates (for timelines) ---------- */
  var AR_MON = '(?:يناير|فبراير|مارس|أبريل|ابريل|إبريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر)';
  var EN_MON = '(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)';
  var DATE_RES = [
    new RegExp('(?:\\d{1,2}\\s+)?' + AR_MON + '(?:\\s+\\d{4})?'),
    new RegExp('\\b(?:\\d{1,2}\\s+)?' + EN_MON + '\\.?(?:\\s+\\d{1,2},?)?(?:\\s+\\d{4})?\\b', 'i'),
    /\b[QH][1-4](?:\s*\d{4})?\b/,
    /(?:الربع|ربع)\s+(?:الأول|الاول|الثاني|الثالث|الرابع)(?:\s+(?:من\s+)?\d{4})?/,
    /النصف\s+(?:الأول|الاول|الثاني)(?:\s+(?:من\s+)?\d{4})?/,
    /\b\d{4}-\d{1,2}(?:-\d{1,2})?\b/,
    /\b\d{1,2}[\/.]\d{1,2}[\/.]\d{2,4}\b/,
    /\b\d{1,2}\/\d{4}\b/,
    /(?:الأسبوع|الاسبوع|أسبوع|اسبوع|Week|Wk)\s*\d{1,3}\b/i,
    /(?:الشهر|Month)\s*\d{1,2}\b/i,
    /(?:اليوم|يوم|Day)\s+(?:الأول|الاول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|العاشر|\d{1,3})(?=\s*[:：\-–—])/i,
    /(?:المرحلة|Phase)\s*\d{1,2}\b/i,
    /^(?:19|20)\d{2}(?=\s*[:：\-–—])/
  ];
  /** Finds a date-like token at the start of a line (or right after/before a separator). Returns {when, what, status} or null. */
  function dateOf(text) {
    var best = null;
    DATE_RES.forEach(function (re) { var m = re.exec(text); if (m && (!best || m.index < best.index)) best = { index: m.index, token: m[0] }; });
    if (!best) return null;
    var before = text.slice(0, best.index).trim(), after = text.slice(best.index + best.token.length).trim();
    var atStart = !before || /^(في|خلال|بحلول|حتى|by|in|until|from|من)$/i.test(before);
    var atEnd = !after.replace(/[.\s]/g, '') && /[:：\-–—]$/.test(before);
    if (!atStart && !atEnd) return null;
    var what = (atStart ? after : before).replace(/^[\s:：\-–—،,.]+|[\s:：\-–—،,]+$/g, '').trim();
    if (!what) return null;
    var status = '';
    var tail = what.match(/\s*(?:[—–\-]|\()\s*(مكتمل|مكتملة|منجز|منجزة|تم|done|completed?|متأخر|متأخرة|delayed|late|behind|جارٍ|جاري|قيد التنفيذ|in progress)\s*\)?\.?$/i);
    if (tail) { status = /متأخر|delayed|late|behind/i.test(tail[1]) ? 'late' : /جار|قيد|progress/i.test(tail[1]) ? 'now' : 'done'; what = what.slice(0, tail.index).trim(); }
    else if (/(^|\s)(delivered|completed|launched|founded|اكتمل|تأسست|تأسيس)(\s|$)/i.test(what)) status = 'past';
    return { when: (before && atStart ? before + ' ' : '') + best.token.trim(), what: what, status: status };
  }
  function stripDates(text) { var t = text; DATE_RES.forEach(function (re) { t = t.replace(new RegExp(re.source, re.flags.indexOf('g') >= 0 ? re.flags : re.flags + 'g'), ' '); }); return t; }

  /** Significant numbers in a line: years and dates are skipped. [{raw, value, kind, index, pre, mult, unit, num}] */
  function numbersIn(text) {
    var t = stripDates(text), out = [], m;
    NUM_RE.lastIndex = 0;
    while ((m = NUM_RE.exec(t))) {
      var pre = m[1] || '', numS = m[2], mult = m[3] || '', unit = m[4] || '';
      var v = parseFloat(numS.replace(/,/g, '').replace('−', '-'));
      if (!isFinite(v)) continue;
      if (!pre && !mult && !unit && /^\d{4}$/.test(numS) && v >= 1900 && v <= 2100) continue; // a year
      v *= MULT[mult] || 1;
      var startOff = m[0].indexOf(numS);
      out.push({ raw: m[0].trim(), value: v, kind: unitKind(pre, unit), index: m.index + (pre ? 0 : startOff), pre: pre, mult: mult, unit: unit, num: numS });
    }
    return out;
  }
  /** A line that reads as one figure with a short label ("نسبة الإنجاز: 64%", "Employees: 650"). */
  function metricOf(text) {
    if (text.length > 72) return null;
    var fr = text.match(/^(.{2,48}?)\s*[:：\-–—=]\s*(\d[\d,]*)\s*(?:من|من أصل|of|out of|\/)\s*(\d[\d,]*)\s*\.?$/i);
    if (fr) { var a = parseFloat(fr[2].replace(/,/g, '')), b = parseFloat(fr[3].replace(/,/g, ''));
      if (isFinite(a) && isFinite(b) && b > 0) return { label: clean(fr[1]), value: a, shown: a, kind: 'count', display: fr[2] + ' ' + (/[\u0600-\u06FF]/.test(fr[1]) ? 'من' : 'of') + ' ' + fr[3], main: fr[2], unit: (/[\u0600-\u06FF]/.test(fr[1]) ? 'من ' : 'of ') + fr[3], of: b }; }
    var nums = numbersIn(text);
    if (nums.length !== 1) return null;
    var n = nums[0], i = text.indexOf(n.raw);
    if (i < 0) return null;
    var before = text.slice(0, i), after = text.slice(i + n.raw.length);
    var label = (before + ' ' + after).replace(/[\s:：\-–—=،,]+$/g, '').replace(/^[\s:：\-–—=،,]+/g, '').replace(/\s{2,}/g, ' ').trim();
    if (label.length < 2 || label.length > 48) return null;
    // the figure must close the line ("label: value"), so prose such as "3 مشاريع متزامنة بلا جدول" stays text
    if (after.replace(/[\s.)]/g, '')) return null;
    // a bare number also needs a separator before it (so "المرحلة 2" is not a figure)
    if (n.kind === 'plain' && !/[:：\-–—=]\s*$/.test(before)) return null;
    var main = n.num.replace('−', '-') + (/^[kKmMB]$|^bn$/.test(n.mult) ? n.mult : '') + (n.kind === 'pct' ? '%' : '');
    var unitText = [n.pre && n.kind === 'money' ? n.pre.replace(/\s/g, '') : '', /^[kKmMB]$|^bn$/.test(n.mult) ? '' : n.mult, n.kind === 'pct' ? '' : n.unit].filter(Boolean).join(' ').trim();
    // shown: the number as written; a word multiplier (مليون / ألف / million) stays in the unit, so a chart that shows the unit once must plot this, not value
    return { label: label, value: n.value, shown: /^[kKmMB]$|^bn$/.test(n.mult) ? n.value : parseFloat(n.num.replace(/,/g, '').replace('−', '-')), kind: n.kind, display: n.raw, main: main, unit: unitText };
  }

  /* ---------- deck types and what each needs ---------- */
  var KEY = {
    conclusion: /(الخلاصة|خلاصة|الخاتمة|التوصيات|توصيات|التوصية|الخطوات التالية|الخطوات القادمة|القرارات المطلوبة|القرارات|المطلوب من|المطلوب|conclusion|summary|recommendation|next steps?|decisions?|the ask|call to action|way forward)/i,
    compare: /(مقارنة|توزيع|حسب|لكل|نسب|حصة|بالأرقام|by\b|per\b|comparison|breakdown|distribution|share|split|vs\.?)/i,
    contact: /(تواصل|اتصل|للتواصل|contact|get in touch)/i
  };
  var TYPES = {
    status: { name: { ar: 'تقرير حالة مشروع', en: 'Project status report' }, end: KEY.conclusion,
      fallback: { ar: 'تقرير حالة المشروع', en: 'Project status report' },
      needs: [
        { id: 'progress', re: /(إنجاز|الإنجاز|التقدم|تقدم|progress|complete|% )/i, name: { ar: 'نسبة الإنجاز', en: 'progress' } },
        { id: 'schedule', re: /(الجدول|زمني|المراحل|مراحل|المعالم|schedule|milestone|timeline|programme|program)/i, name: { ar: 'الجدول الزمني', en: 'schedule' } },
        { id: 'cost', re: /(التكلفة|تكلفة|الميزانية|ميزانية|الصرف|المصروف|مصروف|المصروفات|مالي|التدفق النقدي|budget|cost|spend|spent|cash)/i, name: { ar: 'التكلفة', en: 'cost' } },
        { id: 'risks', re: /(المخاطر|مخاطر|المعوقات|معوقات|التحديات|risks?|issues|blockers)/i, name: { ar: 'المخاطر', en: 'risks' } },
        { id: 'next', re: KEY.conclusion, name: { ar: 'الخطوات التالية', en: 'next steps' } }
      ] },
    proposal: { name: { ar: 'عرض مقترح', en: 'Proposal / pitch' }, end: KEY.conclusion,
      fallback: { ar: 'عرض مقترح', en: 'Proposal' },
      needs: [
        { id: 'problem', re: /(التحدي|التحديات|المشكلة|الوضع الحالي|فهمنا|problem|challenge|pain|situation)/i, name: { ar: 'التحدي', en: 'the problem' } },
        { id: 'solution', re: /(الحل|الحلول|المقترح|المنهجية|منهجية|النطاق|نطاق|solution|approach|scope|method)/i, name: { ar: 'الحل المقترح', en: 'the solution' } },
        { id: 'timeline', re: /(الجدول|المدة|المراحل|خطة التنفيذ|timeline|schedule|phases|plan)/i, name: { ar: 'الجدول الزمني', en: 'timeline' } },
        { id: 'price', re: /(الاستثمار|التكلفة|السعر|الأسعار|الأتعاب|القيمة المالية|العرض المالي|investment|pricing|price|fees?|cost)/i, name: { ar: 'الاستثمار', en: 'investment' } },
        { id: 'why', re: /(لماذا|خبرتنا|خبراتنا|سابقة أعمال|why us|why|experience|track record)/i, name: { ar: 'لماذا نحن', en: 'why us' } },
        { id: 'next', re: KEY.conclusion, name: { ar: 'الخطوات التالية', en: 'next steps' } }
      ] },
    profile: { name: { ar: 'ملف تعريفي لشركة', en: 'Company profile' }, end: new RegExp(KEY.conclusion.source + '|' + KEY.contact.source, 'i'),
      fallback: { ar: 'الملف التعريفي', en: 'Company profile' },
      needs: [
        { id: 'about', re: /(من نحن|نبذة|عن الشركة|about|who we are|overview)/i, name: { ar: 'من نحن', en: 'about us' } },
        { id: 'services', re: /(خدماتنا|الخدمات|خدمات|منتجاتنا|services|what we do|solutions|products)/i, name: { ar: 'الخدمات', en: 'services' } },
        { id: 'projects', re: /(مشاريع|مشاريعنا|أعمالنا|عملاؤنا|العملاء|projects|clients|portfolio|references)/i, name: { ar: 'المشاريع أو العملاء', en: 'projects or clients' } },
        { id: 'numbers', re: /(بالأرقام|أرقام|in numbers|key figures|facts)/i, name: { ar: 'الشركة بالأرقام', en: 'key figures' } },
        { id: 'contact', re: KEY.contact, name: { ar: 'التواصل', en: 'contact' } }
      ] },
    briefing: { name: { ar: 'تدريب أو إحاطة داخلية', en: 'Training / internal briefing' }, end: /(الخلاصة|الخاتمة|المطلوب|الخطوات|الإجراءات|التطبيق|summary|conclusion|actions?|next steps?|what to do)/i,
      fallback: { ar: 'إحاطة داخلية', en: 'Internal briefing' },
      needs: [
        { id: 'goals', re: /(الأهداف|أهداف|الهدف|objectives?|goals?|purpose)/i, name: { ar: 'الأهداف', en: 'objectives' } },
        { id: 'key', re: /(أهم|الرسائل|النقاط الرئيسية|المحتوى|يتغير|التغيير|التغييرات|الجديد|key|main points|what changes|what's new|content)/i, name: { ar: 'النقاط الرئيسية', en: 'key points' } },
        { id: 'next', re: /(المطلوب|الخطوات|الإجراءات|التطبيق|actions?|next steps?|what to do|apply)/i, name: { ar: 'المطلوب منكم', en: 'actions' } }
      ] }
  };
  var TEMPLATES = {
    ar: {
      progress: 'مؤشرات الأداء:\n- نسبة الإنجاز الفعلية: 0%\n- نسبة الإنجاز المخططة: 0%',
      schedule: 'المراحل الرئيسية:\n- يناير 2027: المرحلة الأولى\n- مارس 2027: المرحلة الثانية\n- يونيو 2027: التسليم',
      cost: 'التكلفة:\n- الميزانية المعتمدة: 0 مليون ر.س\n- المصروف حتى تاريخه: 0 مليون ر.س',
      risks: 'المخاطر والمعالجات:\n- الخطر الأول: الإجراء المقترح\n- الخطر الثاني: الإجراء المقترح',
      next: 'الخطوات التالية:\n- الإجراء الأول | المسؤول | التاريخ\n- الإجراء الثاني | المسؤول | التاريخ',
      problem: 'التحدي:\n- وصف المشكلة كما يراها العميل\n- أثرها على الوقت أو التكلفة',
      solution: 'الحل المقترح:\n- ما سنقدمه\n- كيف سننفذه',
      timeline: 'الجدول الزمني:\n- الأسبوع 1: الانطلاق\n- الأسبوع 4: التسليم الأول\n- الأسبوع 8: التسليم النهائي',
      price: 'الاستثمار:\n- قيمة العرض: 0 ر.س\n- طريقة الدفع',
      why: 'لماذا نحن:\n- خبرة 0 سنوات في المجال\n- مشاريع مشابهة نفذناها',
      about: 'من نحن:\n- نبذة عن الشركة وسنة التأسيس\n- مجال العمل والمدن',
      services: 'خدماتنا:\n- الخدمة الأولى: وصف قصير\n- الخدمة الثانية: وصف قصير',
      projects: 'مشاريع مختارة:\n- اسم المشروع: وصف قصير\n- اسم المشروع: وصف قصير',
      numbers: 'الشركة بالأرقام:\n- عدد المشاريع: 0\n- عدد الموظفين: 0',
      contact: 'تواصل معنا:\n- البريد الإلكتروني\n- المدينة',
      goals: 'الأهداف:\n- ما سيعرفه الحضور بعد الإحاطة\n- ما سيطبقونه',
      key: 'النقاط الرئيسية:\n- النقطة الأولى\n- النقطة الثانية'
    },
    en: {
      progress: 'Key metrics:\n- Actual progress: 0%\n- Planned progress: 0%',
      schedule: 'Key milestones:\n- Jan 2027: Phase one\n- Mar 2027: Phase two\n- Jun 2027: Handover',
      cost: 'Cost:\n- Approved budget: SAR 0M\n- Spent to date: SAR 0M',
      risks: 'Risks and responses:\n- First risk: planned response\n- Second risk: planned response',
      next: 'Next steps:\n- First action | owner | date\n- Second action | owner | date',
      problem: 'The challenge:\n- The problem as the client sees it\n- Its impact on time or cost',
      solution: 'Our solution:\n- What we will deliver\n- How we will deliver it',
      timeline: 'Timeline:\n- Week 1: Kick-off\n- Week 4: First delivery\n- Week 8: Final delivery',
      price: 'Investment:\n- Proposal value: SAR 0\n- Payment terms',
      why: 'Why us:\n- 0 years in this field\n- Similar projects we delivered',
      about: 'About us:\n- Who we are and when we started\n- Where we work',
      services: 'Our services:\n- First service: short description\n- Second service: short description',
      projects: 'Selected projects:\n- Project name: short description\n- Project name: short description',
      numbers: 'In numbers:\n- Projects delivered: 0\n- Employees: 0',
      contact: 'Contact:\n- Email\n- City',
      goals: 'Objectives:\n- What attendees will know\n- What they will apply',
      key: 'Key points:\n- First point\n- Second point'
    }
  };

  /* ---------- parsing notes into blocks ---------- */
  var BULLET_RE = /^(\s*)([-*•·▪●◦–—]|\d{1,2}[.)]|\d{1,2}-(?=\s)|\(\d{1,2}\)|[أبجدهوزحطي][.)])\s+/;
  var SECTION_WORD = /^(القسم|الجزء|المحور|الباب|section|part)\s*(\d+|الأول|الاول|الثاني|الثالث|الرابع|الخامس|one|two|three|four|five)?\s*[:：\-–—.]?\s*/i;
  function clean(s) { return String(s).replace(/\s+/g, ' ').trim(); }
  /** Typography only: a no-break space keeps a figure with its unit («13 نقطة», «3.1 مليون ر.س», «34 يوماً») and «بـ 8» together,
      so a line never ends on a bare number. Letters are not changed. */
  var UNIT_AFTER = /(\d[\d,.]*%?) (?=(?:نقاط|نقطة|نقطتين|نقطتان|ملايين|مليون|آلاف|ألف|ر\.س|يوماً|يوم|أيام|أسابيع|أسبوعاً|أسبوعين|شهراً|أشهر|ساعة|ساعات|بنود|بنداً|مراحل|مرحلة|طابقاً|موظفاً|صنفاً|مشروعاً|points?\b|SAR\b|days?\b|weeks?\b|months?\b|m\b|k\b))/g;
  function bindNums(t) { return String(t).replace(UNIT_AFTER, '$1\u00A0').replace(/(^|\s)(بـ|SAR) (?=\d)/g, '$1$2\u00A0').replace(/(مليون|ملايين|ألف|آلاف) (?=ر\.س)/g, '$1\u00A0'); }
  function looksLikeHeading(line, nextLine) {
    if (!nextLine) return false;
    var t = clean(line);
    if (t.length > 64 || t.split(' ').length > 9) return false;
    if (/[.!؟?]$/.test(t)) return false;
    if (metricOf(t) || dateOf(t)) return false;
    return true;
  }
  /** Splits notes into lines with a kind: h1 | h2 | h3 | item (bullet or plain line) | blank. */
  function lex(notes) {
    var lines = DK.latinDigits(String(notes || '')).replace(/\r\n?/g, '\n').replace(/\t/g, '  ').split('\n');
    return lines.map(function (raw) {
      var s = raw.replace(/\s+$/, '');
      if (!s.trim()) return { kind: 'blank' };
      var m = s.match(/^\s*(#{1,4})\s+(.*)$/);
      if (m) return { kind: 'h' + Math.min(m[1].length, 3), text: clean(m[2].replace(/[:：]\s*$/, '')) };
      var q = s.match(/^\s*>\s*(.+)$/);
      if (q) return { kind: 'msg', text: clean(q[1]) };
      var b = s.match(BULLET_RE);
      if (b) return { kind: 'item', bullet: true, lvl: b[1].length >= 2 ? 1 : 0, text: clean(s.slice(b[0].length)) };
      return { kind: 'item', bullet: false, lvl: /^\s{2,}/.test(s) ? 1 : 0, text: clean(s) };
    });
  }
  /** Sentence split for a pasted paragraph. */
  function sentences(p) {
    var parts = p.split(/(?<=[.!؟?])\s+(?=\S)/);
    return parts.map(clean).filter(Boolean);
  }
  /** Notes → {title, subtitle, slides:[{title, section, items:[{text,lvl}]}], explicit: bool}. */
  function parse(notes) {
    var toks = lex(notes), out = { title: '', subtitle: '', blocks: [] };
    var hasH3 = toks.some(function (t) { return t.kind === 'h3'; });
    var hasH1 = toks.some(function (t) { return t.kind === 'h1'; });
    var i = 0;
    while (i < toks.length && toks[i].kind === 'blank') i++;
    // deck title: the first "# heading", or a first block of one or two short plain lines
    if (hasH1) {
      var h1 = toks.findIndex(function (t) { return t.kind === 'h1'; });
      out.title = toks[h1].text; toks[h1] = { kind: 'blank' };
      var j = h1 + 1;
      if (toks[j] && toks[j].kind === 'item' && !toks[j].bullet && toks[j].text.length <= 110) { out.subtitle = toks[j].text; toks[j] = { kind: 'blank' }; }
    } else if (toks[i] && toks[i].kind === 'item' && !toks[i].bullet && toks[i].text.length <= 90) {
      var k = i; while (k < toks.length && toks[k].kind !== 'blank') k++;
      var size = k - i;
      if (size <= 2) {
        out.title = toks[i].text; toks[i] = { kind: 'blank' };
        if (size === 2 && !toks[i + 1].bullet) { out.subtitle = toks[i + 1].text; toks[i + 1] = { kind: 'blank' }; }
      }
    }
    var cur = null, section = null;
    function start(title, kind) { cur = { title: title || '', items: [], level: kind, section: section }; out.blocks.push(cur); }
    for (var n = 0; n < toks.length; n++) {
      var t = toks[n];
      if (t.kind === 'blank') { if (cur && cur.items.length) cur.gap = true; continue; }
      if (t.kind === 'msg') { if (!cur) start('', 'slide'); cur.message = t.text; continue; }
      if (t.kind === 'h1' || t.kind === 'h2' || t.kind === 'h3') {
        var isSection = (t.kind === 'h2' && hasH3) || (t.kind === 'h1');
        if (!isSection && SECTION_WORD.test(t.text) && t.kind === 'h2') isSection = true;
        if (isSection) {
          // a "##" with items right under it (no ###) is a slide, not a divider: decided when its items arrive
          section = { title: t.text.replace(SECTION_WORD, '').trim() || t.text, raw: t.text };
          start(t.text, 'section');
        } else start(t.text, 'slide');
        continue;
      }
      // a plain line: heading if it ends with ':' or is a short line opening a block
      var prevBlank = n === 0 || toks[n - 1].kind === 'blank' || /^h/.test(toks[n - 1].kind);
      var next = toks[n + 1] && toks[n + 1].kind === 'item' ? toks[n + 1] : null;
      if (!t.bullet && t.lvl === 0 && (/[:：]\s*$/.test(t.text) && t.text.length <= 80 || (prevBlank && looksLikeHeading(t.text, next && next.text)))) {
        var title = t.text.replace(/[:：]\s*$/, '').trim();
        if (SECTION_WORD.test(title) && !next) { section = { title: title.replace(SECTION_WORD, '').trim() || title, raw: title }; start(title, 'section'); }
        else start(title, 'slide');
        continue;
      }
      if (!cur) start('', 'slide');
      if (cur.level === 'section') cur.level = 'sectionSlide'; // "##" followed directly by content
      if (!t.bullet && t.text.length > 160) sentences(t.text).forEach(function (s) { cur.items.push({ text: s, lvl: t.lvl }); });
      else cur.items.push({ text: t.text, lvl: t.lvl });
    }
    return out;
  }

  /* ---------- slide building ---------- */
  var LIMITS = { bullets: 6, longAr: 130, longEn: 140, budgetAr: 540, budgetEn: 600, kpiMax: 6, chartMax: 8, timelineMax: 6, agendaMax: 8 };
  function splitLong(text, max) {
    if (text.length <= max) return [text];
    var mid = text.length / 2, best = -1, bestD = 1e9, re = /[.!؟?؛;](\s+)|[،,](\s+)|\s[—–-]\s/g, m;
    while ((m = re.exec(text))) { var at = m.index + 1, d = Math.abs(at - mid); if (at > 30 && text.length - at > 30 && d < bestD) { best = at; bestD = d; } }
    if (best < 0) return [text];
    var a = clean(text.slice(0, best).replace(/[،,]$/, '')), b = clean(text.slice(best).replace(/^[—–-]\s*/, ''));
    return splitLong(a, max).concat(splitLong(b, max));
  }
  function chunk(items, size) {
    var k = Math.ceil(items.length / size), per = Math.ceil(items.length / k), out = [];
    for (var i = 0; i < items.length; i += per) out.push(items.slice(i, i + per));
    return out;
  }
  function charLoad(items) { return items.reduce(function (s, it) { return s + it.text.length; }, 0); }
  /** Splits a list so that no slide has more than `size` items or more characters than `budget`. */
  function paginate(items, size, budget) {
    var pages = chunk(items, size), out = [];
    pages.forEach(function (p) {
      if (p.length >= 2 && charLoad(p) > budget) {
        var half = Math.ceil(p.length / 2); out.push(p.slice(0, half)); out.push(p.slice(half));
      } else out.push(p);
    });
    return out;
  }
  function upFirst(t) { return isRtl(t) || /^\S*@|^(https?:|www\.)/i.test(t) ? t : t.charAt(0).toUpperCase() + t.slice(1); }
  function cardOf(text) {
    var m = text.match(/^(.{2,34}?)\s*[:：]\s+(.{2,})$/) || text.match(/^(.{2,34}?)\s+[—–]\s+(.{2,})$/);
    if (!m) return null;
    return { head: clean(m[1]), body: upFirst(clean(m[2])) };
  }
  var CONT = { ar: ' (تابع)', en: ' (cont.)' };
  // a line that only gives an e-mail, a website or a phone number (optionally after "للتواصل:" / "Contact:")
  var CONTACT_ONLY = /^(?:(?:للتواصل|تواصل معنا|التواصل|البريد|الهاتف|الجوال|contact|email|e-mail|phone|tel|web)\s*[:：]?\s*)?(?:[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?:https?:\/\/)?www\.[\w.-]+|(?:\+966|00966|0)5\d(?:[\s-]?\d){7})\s*$/i;
  var AUTO = {
    ar: { agenda: 'جدول الأعمال', thanks: 'شكراً لكم', points: 'نقاط رئيسية', sectionOf: function (i, n) { return 'القسم ' + i + ' من ' + n; } },
    en: { agenda: 'Agenda', thanks: 'Thank you', points: 'Key points', sectionOf: function (i, n) { return 'Section ' + i + ' of ' + n; } }
  };

  /** Main entry. opts: {type, lang ('auto'|'ar'|'en'), company, date, uiLang}. Returns the deck model with its reading. */
  function build(notes, opts) {
    opts = opts || {};
    var type = TYPES[opts.type] ? opts.type : 'status';
    var text = String(notes || '');
    // the buyer's own file: the sample's notes and company are dropped, so no sample name, cause or request is built into the buyer's deck
    // (a file that is itself the sample project's, edited or not, keeps them: the notes then describe that file, and are checked against it)
    // the sample is known by its hidden mark (on the sample workbook, and in the template's mark sheet), never by a project name: a buyer's project can be called anything
    var mk = DT && Array.isArray(opts.data) ? DT.mark(opts.data) : null;
    var upload = Array.isArray(opts.data) && opts.data.length > 0 && !opts.data.sample && !(mk && mk.sample), sampleCleared = false;
    if (upload && opts.notesSample) { text = ''; sampleCleared = true; }
    if (upload && opts.companySample) { opts = Object.assign({}, opts, { company: '' }); sampleCleared = true; }
    // DASHIO's template carries the deck's message (decision, causes, next steps) in the buyer's own words: it is the notes when the notes box is empty
    var tpl0 = null;
    if (upload && DT && !opts.freeReader && mk && !mk.sample) {
      tpl0 = DT.read(withFixes(opts.data, opts.fixes), { pctAs: opts.pctAs, today: opts.today instanceof Date ? opts.today : new Date() });
      if (tpl0.ok && tpl0.notes && !text.trim()) text = tpl0.notes;
    }
    opts = Object.assign({}, opts, { _tpl: tpl0 });
    // with no notes to go by, the deck takes the page language, so an English reader's own file gives an English deck
    var lang = opts.lang === 'ar' || opts.lang === 'en' ? opts.lang : !/[A-Za-z\u0600-\u06FF]/.test(text) && (opts.uiLang === 'en' || opts.uiLang === 'ur') ? 'en' : detectLang(text);
    // The deck holds one decision: one option of the options sheet, by its row (0 is carrying on as now, an option like any other).
    // The cover, the decision slide's title and cards, the asks on slide 2, the next steps and the last slide are all written from it, so they cannot disagree.
    // It is taken without asking only when it is certain: the file's request names one option for sure and money and time favour that same option, or
    // the file asks for no option and money and time agree. Otherwise (a request in other words, two options named, the request apart from the
    // comparison, or the cheapest and the fastest are different options) the confirm screen shows the request's own words and asks which option the
    // deck asks for (opts.decision); until it is answered the deck asks for no option anywhere and cannot be downloaded.
    var decInfo = null, origText = text;
    if (tpl0 && tpl0.ok && DC) {
      try {
        var c0 = DC.analyse(DC.recognize(tpl0.book)), O0 = c0 && c0.options;
        if (O0 && O0.length >= 2) decInfo = decide(text, O0, opts, lang);
      } catch (e) { decInfo = null; }
      if (decInfo) text = writeRequests(text, decInfo, lang);
    }
    if (decInfo) opts = Object.assign({}, opts, { _dec: decInfo, _origText: origText });
    var A = AUTO[lang], parsed = parse(text);
    if (opts.data === 'sample') opts = Object.assign({}, opts, lang === 'en' ? { data: SAMPLES.status.dataEn, prevData: opts.prevData || SAMPLES.status.prevDataEn } : { data: SAMPLES.status.data, prevData: opts.prevData || SAMPLES.status.prevData }); // the sample workbook in the deck's language, with last month's for the «what changed» slide
    var st = { punct: 0, signs: 0, splitBullets: 0, splitSlides: [], untitled: 0, numbers: 0, kpi: 0, chart: 0, timeline: 0, cards: 0, mixed: 0, rtlParas: 0, ltrParas: 0, emptyInput: !text.trim(), upload: upload, sampleCleared: sampleCleared, sampleLeft: '' };
    if (decInfo) st.decision = decInfo;
    var slides = [];
    function para(s) {
      // returns the text tidied for its direction, and counts what was fixed
      var t = clean(s), rtl = isRtl(t);
      if (rtl) { var f = fixPunct(t); t = f.text; st.punct += f.fixes; var g = guardSigns(t); t = g.text; st.signs += g.fixes; st.rtlParas++; }
      else st.ltrParas++;
      if ((lang === 'ar') !== rtl && /[A-Za-z\u0600-\u06FF]/.test(t)) st.mixed++;
      return bindNums(t);
    }
    var deckTitle = parsed.title ? para(parsed.title) : TYPES[type].fallback[lang];
    var subtitle = parsed.subtitle ? para(parsed.subtitle) : '';
    slides.push({ kind: 'title', title: deckTitle, subtitle: subtitle, company: clean(opts.company || ''), date: monthsTo(clean(DK.latinDigits(String(opts.date || ''))), lang), autoTitle: !parsed.title });

    var sections = [];
    parsed.blocks.forEach(function (b, bi) {
      var n0 = slides.length; addBlock(b, bi);
      var msg = b.message ? para(b.message) : '';
      if (msg && slides.length > n0 && slides[n0].kind !== 'section') { var s0 = slides[n0]; s0.kicker = s0.title; s0.title = msg; s0.message = true; }
      for (var k = n0; k < slides.length; k++) slides[k].block = bi;
    });
    function addBlock(b, bi) {
      var underContact = KEY.contact.test(b.title || '');
      var items = b.items.filter(function (it) { return it.text && (underContact || !CONTACT_ONLY.test(it.text)); });
      var title = b.title ? para(b.title) : '';
      if (b.level === 'section') {
        // a divider with nothing under it before the next heading
        sections.push(title.replace(SECTION_WORD, '').trim() || title);
        slides.push({ kind: 'section', title: title.replace(SECTION_WORD, '').trim() || title, index: sections.length });
        return;
      }
      if (!items.length) {
        if (title) { sections.push(title); slides.push({ kind: 'section', title: title, index: sections.length }); }
        return;
      }
      if (!title) { title = A.points; st.untitled++; }
      var texts = items.map(function (it) { return { text: para(it.text), lvl: it.lvl }; });
      var plain = texts.map(function (it) { return it.text.replace(/\u200E/g, ''); });
      // "a | b | c" lines: next steps with owner and date, or a native table
      var piped = plain.filter(function (p) { return p.indexOf('|') > 0; }).length;
      if (piped >= 2 && piped / plain.length >= 0.6) {
        var rowsP = plain.filter(function (p) { return p.indexOf('|') > 0; }).map(function (p) { return p.split('|').map(function (c) { return para(clean(c)); }); });
        var restP = texts.filter(function (t, i) { return plain[i].indexOf('|') < 0; });
        if (KEY.conclusion.test(title) && rowsP.every(function (r) { return r.length >= 2 && r.length <= 3; })) {
          chunk(rowsP, 6).forEach(function (part, pi) { slides.push({ kind: 'steps', title: title + (pi ? CONT[lang] : ''), items: part.map(function (r) { return { what: upFirst(r[0]), owner: r.length === 3 ? r[1] : '', when: r[r.length - 1] }; }) }); });
        } else {
          var cols = Math.max.apply(null, rowsP.map(function (r) { return r.length; }));
          rowsP = rowsP.map(function (r) { while (r.length < cols) r.push(''); return r.slice(0, 6); });
          chunk(rowsP.slice(1), 8).forEach(function (part, pi) { slides.push({ kind: 'table', title: title + (pi ? CONT[lang] : ''), head: rowsP[0], rows: part }); });
        }
        if (restP.length) pushBullets(title + CONT[lang], restP);
        return;
      }
      var dates = plain.map(dateOf), nDates = dates.filter(Boolean).length;
      var metrics = plain.map(function (p) {
        var m = metricOf(p); if (m) return m;
        var sp = p.match(/^(.+?)\s+[—–]\s+(.{3,})$/);
        if (sp && (m = metricOf(sp[1]))) { m.note = para(sp[2]); return m; }
        return null;
      }), nMet = metrics.filter(Boolean).length;
      plain.forEach(function (p) { st.numbers += numbersIn(p).length; });
      // timeline: most lines start with a date
      if (texts.length >= 3 && nDates / texts.length >= 0.6) {
        var tl = dates.map(function (d, i) { return d ? { when: d.when, what: para(upFirst(d.what)), status: d.status } : null; }).filter(Boolean);
        chunk(tl, LIMITS.timelineMax).forEach(function (part, pi) { slides.push({ kind: 'timeline', title: title + (pi ? CONT[lang] : ''), items: part }); st.timeline++; });
        var restT = texts.filter(function (t, i) { return !dates[i]; });
        if (restT.length) pushBullets(title + CONT[lang], restT);
        return;
      }
      // figures: KPI cards, or a bar chart when there are many comparable ones
      if (nMet >= 2 && nMet / texts.length >= 0.6) {
        var mets = metrics.filter(Boolean);
        var kinds = {}; mets.forEach(function (m) { kinds[m.kind] = 1; });
        var same = Object.keys(kinds).length === 1;
        var asChart = same && mets.every(function (m) { return m.value >= 0; }) && (mets.length >= 5 || (mets.length >= 3 && (KEY.compare.test(title) || mets[0].kind === 'pct' && mets.length >= 4)));
        if (asChart) {
          var units = {}; mets.forEach(function (m) { units[m.unit] = 1; });
          var oneUnit = Object.keys(units).length === 1 ? mets[0].unit : null; // shared unit: shown once under the chart, bars carry the number only
          chunk(mets, LIMITS.chartMax).forEach(function (part, pi) { slides.push({ kind: 'chart', title: title + (pi ? CONT[lang] : ''), unit: mets[0].kind, unitText: oneUnit ? para(oneUnit) : '', items: part.map(function (m) { return { label: para(m.label), value: oneUnit !== null ? m.shown : m.value, display: oneUnit !== null ? m.main : m.display }; }) }); st.chart++; });
        } else {
          chunk(mets, LIMITS.kpiMax).forEach(function (part, pi) { slides.push({ kind: 'kpi', title: title + (pi ? CONT[lang] : ''), items: part.map(function (m) { return { label: para(m.label), main: m.main, unit: m.unit, kind: m.kind, value: m.value, note: m.note || '' }; }) }); st.kpi++; });
        }
        var restM = texts.filter(function (t, i) { return !metrics[i]; });
        var lastS = slides[slides.length - 1];
        if (restM.length === 1 && !restM[0].lvl && restM[0].text.length <= 110 && lastS && lastS.kind === 'kpi' && lastS.items.length <= 5) lastS.callout = restM[0].text;
        else if (restM.length) pushBullets(title + CONT[lang], restM);
        return;
      }
      // cards: 2–4 lines of "heading: explanation"
      var cards = plain.map(cardOf);
      if (texts.length >= 2 && texts.length <= 4 && cards.every(Boolean) && texts.every(function (t) { return t.lvl === 0; })) {
        slides.push({ kind: 'cards', title: title, items: cards.map(function (c) { return { head: para(c.head), body: para(c.body) }; }) }); st.cards++;
        return;
      }
      pushBullets(title, texts);
    }
    function pushBullets(title, texts) {
      var max = lang === 'ar' ? LIMITS.longAr : LIMITS.longEn, out = [];
      texts.forEach(function (it) {
        var parts = splitLong(it.text, max);
        if (parts.length > 1) st.splitBullets += parts.length - 1;
        parts.forEach(function (p, pi) { out.push({ text: pi && !it.lvl ? p.replace(/^و(?=[\u0621-\u064A]{3,})/, '') : p, lvl: pi ? 1 : it.lvl }); });
      });
      var pages = paginate(out, LIMITS.bullets, lang === 'ar' ? LIMITS.budgetAr : LIMITS.budgetEn);
      if (pages.length > 1) st.splitSlides.push(title);
      pages.forEach(function (p, pi) { slides.push({ kind: 'bullets', title: title + (pi ? CONT[lang] : ''), items: p, cont: pi > 0 }); });
    }
    // a "##" heading that went straight into items left no divider; dividers are only kept when there are 2 or more
    var nSec = slides.filter(function (s) { return s.kind === 'section'; }).length;
    if (nSec === 1) slides = slides.filter(function (s) { return s.kind !== 'section'; });
    var secs = slides.filter(function (s) { return s.kind === 'section'; });
    secs.forEach(function (s, i) { s.index = i + 1; s.of = secs.length; s.label = A.sectionOf(i + 1, secs.length); });
    // agenda: section titles, or the content slide titles (without continuations)
    var content = slides.filter(function (s) { return s.kind !== 'title' && s.kind !== 'section' && !/\((تابع|cont\.)\)$/.test(s.title); });
    var agendaItems = secs.length >= 2 ? secs.map(function (s) { return s.title; }) : content.map(function (s) { return s.kicker || s.title; });
    agendaItems = agendaItems.filter(function (t, i, a) { return a.indexOf(t) === i; });
    if (content.length >= 4 && agendaItems.length >= 3) {
      if (agendaItems.length > LIMITS.agendaMax) agendaItems = agendaItems.slice(0, LIMITS.agendaMax);
      slides.splice(1, 0, { kind: 'agenda', title: A.agenda, items: agendaItems });
    }
    // closing slide, with contact details only when the notes typed them
    var contact = [];
    var em = text.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/); if (em) contact.push(em[0]);
    var web = text.match(/\b(?:https?:\/\/)?(?:www\.)[\w-]+(?:\.[\w-]+)+\b/); if (web) contact.push(web[0]);
    var ph = DK.latinDigits(text).match(/(?:\+966|00966|0)5\d(?:[\s-]?\d){7}/); if (ph) contact.push(ph[0]);
    slides.push({ kind: 'closing', title: A.thanks, subtitle: clean(opts.company || '') || deckTitle, contact: contact.join('   ·   ') });
    generated(slides, parsed, lang, para, opts, st, type, text);
    // a deck that asks for a decision ends on it: the ask, the other asks, and the next step with its owner and date, not a bare thank-you
    var decS = slides.find(function (x) { return x.kind === 'decision' && x.asks && x.asks.length; }), clS = slides.find(function (x) { return x.kind === 'closing'; });
    if (decS && clS) {
      var stp = slides.find(function (x) { return x.kind === 'steps' && x.items && x.items.length; }), s0 = stp && stp.items[0];
      clS.kicker = lang === 'ar' ? 'المطلوب منكم اليوم' : 'What we ask of you today';
      clS.title = decS.asks[0]; clS.asks = decS.asks.slice(1, 3);
      // the next step is built from the option asked for alone: a step that names another option (or going on as now, when that is not the ask) is skipped
      var dOpts = decS.options || [], chosenO = !decS.tradeoff && dOpts.length ? dOpts[0] : null, othersO = dOpts.filter(function (o) { return o !== chosenO; });
      var clash = function (t) { return othersO.some(function (o) { return belongsTo(t, o) && !belongsTo(t, chosenO || {}); }); };
      var askFor = function (o) { return lang === 'ar' ? (o.base ? 'الموافقة على ' : 'اعتماد ') + o.name : (o.base ? 'Agree to ' : 'Approve the ') + String(o.name).toLowerCase(); };
      // the steps slide starts with the decision the deck asks for; a step of the file that belongs to another option says so, so the list never reads
      // as going ahead with that option
      if (stp && chosenO) {
        stp.items.forEach(function (it) { if (it.ifOther) return; var o = othersO.filter(function (x) { return belongsTo(it.what, x) && !belongsTo(it.what, chosenO); })[0];
          if (o) { it.what = it.what + (lang === 'ar' ? ' (من خيار آخر غير المطلوب)' : ' (part of another option, not the one asked for)'); it.ifOther = true; } });
        var first = stp.items[0], firstMine = first && !first.ifOther && belongsTo(first.what, chosenO);
        if (!firstMine) { stp.items.unshift({ what: askFor(chosenO), owner: '', when: lang === 'ar' ? 'في هذا الاجتماع' : 'In this meeting', decision: true }); if (stp.items.length > 5) stp.items.length = 5; }
      }
      s0 = stp ? stp.items.filter(function (it) { return it.when && !it.ifOther && !clash(it.what); })[0] : null;
      if (s0) clS.next = lang === 'ar' ? 'الموعد التالي: ' + s0.what + (s0.owner ? ' · ' + s0.owner : '') + ' · ' + s0.when : 'Next: ' + s0.what + (s0.owner ? ' · ' + s0.owner : '') + ' · ' + s0.when;
      else if (chosenO) clS.next = lang === 'ar' ? 'الموعد التالي: ' + askFor(chosenO) + ' · في هذا الاجتماع' : 'Next: ' + askFor(chosenO).charAt(0).toLowerCase() + askFor(chosenO).slice(1) + ' · in this meeting';
    }

    var deck = { lang: lang, dir: lang === 'ar' ? 'rtl' : 'ltr', type: type, title: deckTitle, company: clean(opts.company || ''), slides: slides, stats: st };
    deck.hasConclusion = parsed.blocks.some(function (b) { return TYPES[type].end.test(b.title || ''); });
    deck.missing = TYPES[type].needs.filter(function (nd) {
      return !parsed.blocks.some(function (b) { return nd.re.test(b.title || '') || (nd.id !== 'next' && b.items.some(function (it) { return nd.re.test(it.text); }) && nd.id !== 'risks' && nd.id !== 'contact'); });
    });
    deck.fixes = deck.missing.map(function (nd) { return { id: nd.id, name: nd.name, insert: TEMPLATES[lang][nd.id] || '' }; }).filter(function (f) { return f.insert; });
    deck.reading = read(deck, opts.uiLang || lang, opts.fit);
    return deck;
  }

  /* ---------- generated slides: action titles, plan-vs-actual gap, attached data, pictures ---------- */
  var PLAN_RE = /(مخطط|المخطط|المخططة|المستهدف|مستهدف|planned|plan\b|baseline|target)/i;
  var ACT_RE = /(فعلي|الفعلي|الفعلية|المنجز|المحقق|المحققة|المتحقق|achieved|actual)/i;
  var PROG_RE = /(إنجاز|الإنجاز|progress|complet)/i;
  /** What the gap is about, from the actual figure's label: «المبيعات المحققة» → «المبيعات». Empty for progress. */
  function gapSubject(label) {
    if (PROG_RE.test(label)) return '';
    return clean(String(label).replace(/(?:^|\s)(?:الفعلية|الفعلي|فعلي|المنجزة|المنجز|المحققة|المحقق|المتحققة|المتحقق)(?=\s|$)|\b(?:actual|achieved)\b/gi, ' '));
  }
  var CAUSE_RE = /(تأخر|تأخير|بسبب|نقص|توقف|تعثر|delay|due to|shortage|stoppage|late\b)/i;
  var ACTION_RE = /(خطة تعويض|تعويض|وردية|نعمل|معالجة|تسريع|مورد بديل|اجتماع أسبوعي|التعاقد|recovery|mitigat|accelerat|second shift|working with)/i;
  var RISK_RE = /(المخاطر|مخاطر|المعوقات|معوقات|التحديات|risks?|issues|blockers)/i;
  var MONTHS = { ar: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'], en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] };
  var TIME_RE = /(يناير|فبراير|مارس|أبريل|ابريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر|الأسبوع|الربع|jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|week|q[1-4]|\b20\d\d\b|\d{4}-\d{2})/i;
  var NB = '\u00A0'; // no-break space: keeps «6 نقاط», «بـ 8» and «3.1 مليون ر.س» on one line
  function pts(n, lang) {
    var v = Math.round(Math.abs(n) * 10) / 10;
    if (lang !== 'ar') return v + NB + (v === 1 ? 'point' : 'points');
    if (v % 1) return v + NB + 'نقطة';
    return arN(v, ['نقطة واحدة', 'نقطتين', 'نقاط', 'نقطة']).replace(' ', NB);
  }
  /** The noun alone, for a label under a big figure: 1 نقطة, 2 نقطتان, 3–10 نقاط, 11+ نقطة. */
  function ptsNoun(n, lang) {
    var v = Math.round(Math.abs(n) * 10) / 10;
    if (lang !== 'ar') return v === 1 ? 'point' : 'points';
    return v % 1 || v === 1 || v > 10 ? 'نقطة' : v === 2 ? 'نقطتان' : 'نقاط';
  }
  /** What the actual is compared with, from the plan figure's own label: a target («المستهدف») or a plan («المخطط»).
      A label that says neither follows the subject: a named figure (sales, awards) has a target, progress has a plan. */
  function refOf(label, subj) {
    if (/(مستهدف|هدف|target|goal|budget|موازنة)/i.test(label || '')) return 'target';
    if (/(مخطط|خطة|planned|plan\b|baseline)/i.test(label || '')) return 'plan';
    return subj ? 'target' : 'plan';
  }
  var REF = { target: { ar: 'المستهدف', en: 'target', bar: { ar: 'المستهدف', en: 'Target' } }, plan: { ar: 'المخطط', en: 'plan', bar: { ar: 'المخطط', en: 'Plan' } } };
  function belowRef(ref, behind, lang) { return lang === 'ar' ? (behind ? 'دون ' : 'فوق ') + REF[ref].ar : ref === 'plan' ? (behind ? 'behind plan' : 'ahead of plan') : (behind ? 'below target' : 'above target'); }
  function words(t) { return clean(t).replace(/[^\u0600-\u06FFA-Za-z ]/g, ' ').split(' ').map(function (w) { return w.replace(/^(ال|وال|بال|لل)/, ''); }).filter(function (w) { return w.length >= 4; }); }
  function overlap(a, b) { var B = words(b); return words(a).filter(function (w) { return B.indexOf(w) >= 0; }).length; }
  /** Short cause phrase for a title: the words before a number or "because". */
  function causePhrase(t) {
    var out = [];
    clean(t).split(' ').some(function (w) { if (/\d/.test(w) || /^(بسبب|لأن|due|because|،|,)$/.test(w) || out.length >= 5) return true; out.push(w.replace(/[،,:]$/, '')); return /[،,]$/.test(w); });
    // a phrase cut before a number must not end on a dangling word ("ارتفع إلى", "rose to")
    while (out.length > 1 && /^(إلى|الى|من|في|عن|على|بـ|ب|حتى|بنسبة|بمقدار|to|of|by|at|in|from|on|for|with|rose|fell|ارتفع|انخفض|زاد|نقص|تراجع|بلغ|وصل)$/i.test(out[out.length - 1])) out.pop();
    return out.join(' ');
  }
  /** Causes and actions written in the notes, for explaining a gap. */
  function causesFrom(parsed) {
    var causes = [], actions = [];
    var first = 0; // causes written under a "causes / reasons" heading go before causes found elsewhere
    function addC(t, lead) { if (t && !causes.some(function (c) { return overlap(c, t) >= 2; })) { if (lead) causes.splice(first++, 0, t); else causes.push(t); } }
    function addA(t) { if (t && !actions.some(function (c) { return overlap(c, t) >= 3; })) actions.push(upFirst(t)); }
    parsed.blocks.forEach(function (b) {
      if (KEY.conclusion.test(b.title || '')) return;
      var risk = RISK_RE.test(b.title || ''), whyB = /(أسباب|الأسباب|سبب|causes?|reasons?|why)/i.test(b.title || '');
      b.items.forEach(function (it) {
        var t = clean(it.text); if (metricOf(t) || dateOf(t) || t.indexOf('|') >= 0) return;
        var card = cardOf(t);
        if (risk && card) { if (CAUSE_RE.test(card.head)) { addC(card.head); addA(card.body); } return; }
        var parts = splitLong(t, 90);
        parts.forEach(function (p, i) { var q = clean(p.replace(/^و(?=[\u0621-\u064A]{3,})/, '')); if (i === 0 && (whyB || CAUSE_RE.test(q))) addC(q, whyB); else if (ACTION_RE.test(q)) addA(q); });
      });
    });
    return { causes: causes.slice(0, 3), actions: actions.slice(0, 3) };
  }
  function isNum(v) { return typeof v === 'number' ? isFinite(v) : v !== null && v !== undefined && /\d/.test(String(v)) && !/[A-Za-z\u0621-\u064A]{2,}/.test(String(v).replace(/(مليون|ألف|ر\.س|SAR|%|k|m)/gi, '')); }
  function catText(v, lang) {
    if (typeof v === 'number' && v > 30000 && v < 60000) { var d = new Date(Math.round((v - 25569) * 86400000)); return MONTHS[lang][d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
    return monthsTo(clean(DK.latinDigits(String(v))), lang);
  }
  /** A month written in the other language («ديسمبر 2026» in an English deck, "Dec 2026" in an Arabic one) is given in the deck's language,
      so generated sentences and chart axes do not mix scripts. Only month names are changed; other labels stay as the buyer wrote them. */
  var MON_AR_IDX = { 'يناير': 0, 'فبراير': 1, 'مارس': 2, 'أبريل': 3, 'ابريل': 3, 'إبريل': 3, 'مايو': 4, 'يونيو': 5, 'يوليو': 6, 'أغسطس': 7, 'اغسطس': 7, 'سبتمبر': 8, 'أكتوبر': 9, 'اكتوبر': 9, 'نوفمبر': 10, 'ديسمبر': 11 };
  function monthsTo(s, lang) {
    if (lang === 'en' && /^\s*(?:\d{1,2}\s+)?(يناير|فبراير|مارس|أبريل|ابريل|إبريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر)(?:\s+\d{4})?\s*$/.test(s))
      return s.replace(/يناير|فبراير|مارس|أبريل|ابريل|إبريل|مايو|يونيو|يوليو|أغسطس|اغسطس|سبتمبر|أكتوبر|اكتوبر|نوفمبر|ديسمبر/, function (m) { return MONTHS.en[MON_AR_IDX[m]]; });
    if (lang === 'ar' && new RegExp('^\\s*(?:\\d{1,2}\\s+)?' + EN_MON + '\\.?(?:\\s+\\d{4})?\\s*$', 'i').test(s))
      return s.replace(new RegExp(EN_MON + '\\.?', 'i'), function (m) { return MONTHS.ar[['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(m.slice(0, 3).toLowerCase())]; });
    return s;
  }
  /** One sheet ({name, rows}) → a dataset for a native chart, or null when it has no numbers. */
  function datasetOf(sh, lang) {
    var rows = (sh.rows || []).filter(function (r) { return r && r.some(function (c) { return c !== null && c !== undefined && String(c).trim() !== ''; }); });
    if (rows.length < 3) return null;
    var head = rows[0].map(function (c) { return clean(c === null || c === undefined ? '' : DK.latinDigits(String(c))); });
    var body = rows.slice(1).filter(function (r) { return r[0] !== null && r[0] !== undefined && String(r[0]).trim() !== ''; }).slice(0, 24);
    if (body.length < 2) return null;
    var numCols = [];
    for (var c = 1; c < head.length; c++) if (body.filter(function (r) { return isNum(r[c]); }).length >= body.length * 0.8) numCols.push(c);
    if (!numCols.length) return null;
    var textCols = 0; for (var c2 = 1; c2 < head.length; c2++) if (numCols.indexOf(c2) < 0 && body.filter(function (r) { return r[c2] !== null && r[c2] !== undefined && String(r[c2]).trim() !== ''; }).length >= body.length * 0.5) textCols++;
    if (textCols || /(سجل|جدول|قائمة|log|register|table|list|risk|مخاطر|خطر)/i.test(sh.name || '')) return null;
    // a scale (probability, impact, score, rank) is not an amount to chart: it stays a table
    if (numCols.every(function (c) { return /^(P|I|L|S|#)$|احتمال|أثر|الأثر|probab|impact|likelihood|severity|score|درجة|rating|تقييم|rank|ترتيب/i.test(head[c]); })) return null;
    numCols = numCols.slice(0, 4);
    var pctCol = function (c) { return /%|٪|نسبة|percent|progress/i.test(head[c]) || body.some(function (r) { return /%|٪/.test(String(r[c])); }); };
    var pct = numCols.every(pctCol);
    var unitM = head.slice(1).join(' ').match(/\(([^)]+)\)/), unitText = unitM && !/^%$/.test(unitM[1].trim()) ? clean(unitM[1]) : '';
    var series = numCols.map(function (c) {
      var vals = body.map(function (r) { return isNum(r[c]) ? DK.num(r[c]) : null; });
      return { name: clean(head[c].replace(/\([^)]*\)/g, '').replace(/[%٪]/g, '')) || ('S' + c), values: vals };
    });
    if (pct && series.every(function (s) { return s.values.every(function (v) { return v === null || Math.abs(v) <= 1.0001; }); })) series.forEach(function (s) { s.values = s.values.map(function (v) { return v === null ? null : Math.round(v * 1000) / 10; }); });
    var cats = body.map(function (r) { return catText(r[0], lang); });
    var timeLike = cats.filter(function (t) { return TIME_RE.test(t); }).length >= cats.length * 0.6;
    var rising = series.every(function (s) { var v = s.values.filter(function (x) { return x !== null; }); return v.every(function (x, i) { return !i || x >= v[i - 1]; }); });
    var ds = { name: sheetName(sh, lang === 'ar'), catHead: head[0], cats: cats, series: series, pct: pct, unitText: unitText, type: timeLike && cats.length >= 4 && rising ? 'line' : 'bar', dir: timeLike ? 'col' : 'bar', time: timeLike };
    ds.plan = series.findIndex(function (s) { return PLAN_RE.test(s.name); });
    ds.actual = series.findIndex(function (s) { return ACT_RE.test(s.name); });
    return ds;
  }
  /** A sheet that is a register (text columns) → table rows, or null. */
  function tableOf(sh, lang) {
    var rows = (sh.rows || []).filter(function (r) { return r && r.some(function (c) { return c !== null && c !== undefined && String(c).trim() !== ''; }); });
    if (rows.length < 2) return null;
    var cols = Math.min(6, Math.max.apply(null, rows.map(function (r) { return r.length; })));
    var cell = function (v) { return v === null || v === undefined ? '' : typeof v === 'number' ? (Math.round(v * 100) / 100).toLocaleString('en-US') : clean(DK.latinDigits(String(v))); };
    var DATE_H = /(تاريخ|date|month|الشهر|شهر|period|الفترة|deadline|موعد)/i;
    var headRaw = rows[0].slice(0, cols).map(cell);
    // an Excel date serial is shown as a date when its column or its row is about a date, never as «45,809»
    var asDate = function (v, ci, r) { if (typeof v !== 'number' || v < 30000 || v > 70000 || v % 1) return null; if (!DATE_H.test(headRaw[ci] || '') && !(ci > 0 && DATE_H.test(String(r[0] || '')))) return null; var d = DC ? DC.dateOf(v) : null; return d ? DC.fmtDate(d, lang) : null; };
    var head = headRaw, body = rows.slice(1).map(function (r) { var o = []; for (var i = 0; i < cols; i++) { var dv = asDate(r[i], i, r); o.push(dv !== null ? dv : cell(r[i])); } return o; });
    var numeric = head.map(function (h, i) { return i > 0 && body.every(function (r) { return r[i] === '' || isNum(r[i]); }) && body.some(function (r) { return r[i] !== ''; }); });
    // a total only for amounts: not for a probability or impact scale, a score, a rank or a percentage
    var NOT_SUM = /^(P|I|L|S|#|No\.?|م|prob\.?|imp\.?)$|احتمال|الأثر|أثر|probab|impact|likelihood|severity|score|درجة|rating|تقييم|rank|ترتيب|%|نسبة|percent|weight|وزن/i;
    var sumCol = -1; numeric.forEach(function (ok, i) { if (sumCol < 0 && ok && !NOT_SUM.test(head[i] || '')) sumCol = i; });
    var total = 0;
    if (sumCol > 0) body.forEach(function (r) { total += DK.num(r[sumCol]); });
    var unitM = sumCol > 0 && head[sumCol].match(/\(([^)]+)\)/);
    return { head: head, rows: body, numeric: numeric, total: sumCol > 0 ? total : null, totalUnit: unitM ? clean(unitM[1]) : '', sumCol: sumCol };
  }
  function fmtV(v, ds, lang) {
    var r = Math.abs(v) >= 100 ? Math.round(v) : Math.round(v * 10) / 10;
    var s = r.toLocaleString('en-US'), u = ds.unitText || '';
    if (lang === 'ar' && r % 1 === 0 && Math.abs(r) >= 3 && Math.abs(r) <= 10) u = u.replace(/^مليون/, 'ملايين').replace(/^ألف/, 'آلاف'); // 3–10 take the plural
    return ds.pct ? s + '%' : s + (u ? NB + u.replace(/ /g, NB) : '');
  }
  function diffText(d, ds, lang) { return ds.pct ? pts(d, lang) : fmtV(Math.abs(d), ds, lang); }
  /** Action title, takeaway and the big number for a dataset. */
  function dataStory(ds, lang) {
    var ar = lang === 'ar', S = ds.series, out = { title: '', takeaway: '', big: '', bigLabel: '' };
    if (ds.plan >= 0 && ds.actual >= 0 && ds.plan !== ds.actual) {
      var P = S[ds.plan].values, A = S[ds.actual].values;
      var idx = ds.cats.map(function (c, i) { return i; }).filter(function (i) { return P[i] !== null && A[i] !== null; });
      if (!idx.length) return null;
      if (ds.type === 'line') {
        var L = idx[idx.length - 1], F = idx[0], g = A[L] - P[L], g0 = A[F] - P[F];
        var behind = g < 0, wid = Math.abs(g) > Math.abs(g0) + 0.05;
        var ref = refOf(S[ds.plan].name, ''), refA = REF[ref].ar;
        out.gap = { plan: P[L], actual: A[L], gap: g, cat: ds.cats[L], pct: ds.pct, ref: ref };
        if (Math.abs(g) < 0.5) { out.title = ar ? 'الأداء الفعلي يواكب ' + (ref === 'target' ? 'المستهدف' : 'الخطة') + ' حتى ' + ds.cats[L] : 'Actual is on ' + REF[ref].en + ' through ' + ds.cats[L]; }
        else out.title = ar ? 'الفعلي ' + (behind ? 'أقل من ' : 'أعلى من ') + refA + ' بـ' + NB + diffText(g, ds, lang) + ' في ' + ds.cats[L] + (wid ? '، والفجوة تتسع' : '')
          : 'Actual is ' + diffText(g, ds, lang) + (behind ? ' behind' : ' ahead of') + ' plan in ' + ds.cats[L] + (wid ? ', and the gap is widening' : '');
        out.takeaway = ar ? 'في ' + ds.cats[L] + ': الفعلي ' + fmtV(A[L], ds, lang) + ' مقابل ' + fmtV(P[L], ds, lang) + ' في ' + refA + '، وكانت الفجوة ' + diffText(g0, ds, lang) + ' في ' + ds.cats[F] + '.'
          : 'Actual ' + fmtV(A[L], ds, lang) + ' against ' + fmtV(P[L], ds, lang) + ' planned in ' + ds.cats[L] + '. The gap was ' + diffText(g0, ds, lang) + ' in ' + ds.cats[F] + '.';
        out.big = String(Math.round(Math.abs(g) * 10) / 10); out.bigLabel = (ds.pct ? ptsNoun(g, lang) + ' ' : '') + belowRef(ref, behind, lang);
        if (!ds.pct && ds.unitText) out.bigLabel = ds.unitText + ' ' + out.bigLabel;
      } else {
        var worst = idx.reduce(function (b, i) { return Math.abs(A[i] - P[i]) > Math.abs(A[b] - P[b]) ? i : b; }, idx[0]);
        var dW = A[worst] - P[worst], sumA = 0, sumP = 0; idx.forEach(function (i) { sumA += A[i]; sumP += P[i]; });
        var tot = sumP ? Math.round((sumA - sumP) / sumP * 1000) / 10 : 0;
        var refC = refOf(S[ds.plan].name, ''), refCA = REF[refC].ar, qc = TIME_RE.test(ds.cats[worst]) ? ds.cats[worst] : '«' + ds.cats[worst] + '»';
        out.title = ar ? 'أكبر فرق عن ' + refCA + ' في ' + qc + ': ' + (dW < 0 ? 'أقل' : 'أعلى') + ' بـ' + NB + diffText(dW, ds, lang)
          : 'Largest variance from ' + REF[refC].en + ' is ' + ds.cats[worst] + ': ' + diffText(dW, ds, lang) + (dW < 0 ? ' under' : ' over');
        out.takeaway = ds.pct ? (ar ? 'الفعلي أقل من ' + refCA + ' في ' + arN(idx.filter(function (i) { return A[i] < P[i]; }).length, ['بند واحد', 'بندين', 'بنود', 'بنداً']) + ' من ' + idx.length + '.' : 'Actual is below plan in ' + idx.filter(function (i) { return A[i] < P[i]; }).length + ' of ' + idx.length + ' items.')
          : (ar ? 'الإجمالي الفعلي ' + fmtV(sumA, ds, lang) + ' مقابل ' + fmtV(sumP, ds, lang) + ' في ' + refCA + '، أي ' + (tot < 0 ? 'أقل' : 'أعلى') + ' بنسبة ' + Math.abs(tot) + '%.'
            : 'Total actual ' + fmtV(sumA, ds, lang) + ' against ' + fmtV(sumP, ds, lang) + ' planned (' + Math.abs(tot) + '% ' + (tot < 0 ? 'under' : 'over') + ').');
        out.big = ds.pct ? String(Math.round(Math.abs(dW) * 10) / 10) : Math.abs(tot) + '%';
        out.bigLabel = ds.pct ? (ar ? ptsNoun(dW, lang) + ' في ' + ds.cats[worst] : ptsNoun(dW, lang) + ' in ' + ds.cats[worst]) : (ar ? (tot < 0 ? 'أقل من ' : 'أعلى من ') + refCA + ' إجمالاً' : (tot < 0 ? 'under ' : 'over ') + REF[refC].en + ' in total');
      }
      return out;
    }
    var v = S[0].values, ii = v.map(function (x, i) { return i; }).filter(function (i) { return v[i] !== null; });
    if (ii.length < 2) return null;
    var top = ii.reduce(function (b, i) { return v[i] > v[b] ? i : b; }, ii[0]), low = ii.reduce(function (b, i) { return v[i] < v[b] ? i : b; }, ii[0]);
    if (ds.type === 'line') {
      var f = ii[0], l = ii[ii.length - 1], ch = v[l] - v[f];
      out.title = ar ? (ch >= 0 ? 'ارتفاع ' : 'انخفاض ') + S[0].name + ' من ' + fmtV(v[f], ds, lang) + ' إلى ' + fmtV(v[l], ds, lang) : S[0].name + ' went from ' + fmtV(v[f], ds, lang) + ' to ' + fmtV(v[l], ds, lang);
      out.takeaway = ar ? 'الأعلى ' + fmtV(v[top], ds, lang) + ' في ' + ds.cats[top] + '، والأدنى ' + fmtV(v[low], ds, lang) + ' في ' + ds.cats[low] + '.' : 'Peak ' + fmtV(v[top], ds, lang) + ' in ' + ds.cats[top] + '; low ' + fmtV(v[low], ds, lang) + ' in ' + ds.cats[low] + '.';
    } else {
      out.title = ar ? ds.cats[top] + ' الأعلى (' + fmtV(v[top], ds, lang) + ')، و' + ds.cats[low] + ' الأدنى (' + fmtV(v[low], ds, lang) + ')' : ds.cats[top] + ' leads at ' + fmtV(v[top], ds, lang) + '; ' + ds.cats[low] + ' trails at ' + fmtV(v[low], ds, lang);
      var avg = ii.reduce(function (t, i) { return t + v[i]; }, 0) / ii.length;
      out.takeaway = ar ? ds.cats[top] + ' في المقدمة بـ' + NB + fmtV(v[top], ds, lang) + '، و' + ds.cats[low] + ' في آخر القائمة بـ' + NB + fmtV(v[low], ds, lang) + '، ويبلغ المتوسط ' + fmtV(avg, ds, lang) + '.'
        : 'Highest: ' + ds.cats[top] + ' at ' + fmtV(v[top], ds, lang) + '. Lowest: ' + ds.cats[low] + ' at ' + fmtV(v[low], ds, lang) + '. Average across ' + ii.length + ' items: ' + fmtV(avg, ds, lang) + '.';
    }
    out.big = fmtV(v[top], ds, lang); out.bigLabel = ds.cats[top];
    return out;
  }
  /** A sheet's own name, or a plain label when the file gave none (a CSV is read as "Sheet1"). */
  function sheetName(sh, ar) { var n = clean(sh.name || ''); return !n || /^(sheet|ورقة|ورقة العمل)\s*\d*$/i.test(n) ? (ar ? 'بيانات الملف المرفق' : 'Attached data') : n; }
  function insertAt(slides, i, arr) { Array.prototype.splice.apply(slides, [i, 0].concat(arr)); }
  function generated(slides, parsed, lang, para, opts, st, type, text) {
    var ar = lang === 'ar';
    // 1. action titles for figures and timelines that have no "> message" line
    slides.forEach(function (s) {
      if (s.message || /\((تابع|cont\.)\)$/.test(s.title)) return;
      if (s.kind === 'chart') {
        var ds = { cats: s.items.map(function (i) { return i.label; }), series: [{ name: s.title, values: s.items.map(function (i) { return i.value; }) }], pct: s.unit === 'pct', unitText: s.unitText, type: 'bar', plan: -1, actual: -1 };
        var story = dataStory(ds, lang); if (story) { s.kicker = s.title; s.title = story.title; s.takeaway = story.takeaway; }
      } else if (s.kind === 'timeline') {
        var done = s.items.filter(function (i) { return i.status === 'done' || i.status === 'past'; }).length, nx = s.items.find(function (i) { return i.status !== 'done' && i.status !== 'past'; });
        if (done && nx) { s.kicker = s.title; s.title = ar ? 'اكتملت ' + arN(done, ['مرحلة واحدة', 'مرحلتان', 'مراحل', 'مرحلة']) + ' من ' + s.items.length + '، والتالية: ' + nx.what + ' في ' + nx.when : done + ' of ' + s.items.length + ' milestones done; next is ' + nx.what + ' in ' + nx.when; }
        s.progress = { done: done, total: s.items.length, next: nx || null };
      }
    });
    // 2. attached data → native charts (+ a table for categorical sheets)
    var dataSlides = [], dataGap = null, ctlSlides = [];
    // 2a. a project-control workbook: one model, checked against itself, drives the dashboard, S-curve and risk matrix
    // the buyer's corrections from «what we read from your file» go into a copy of their sheets; their book is not changed
    var book = Array.isArray(opts.data) ? withFixes(opts.data, opts.fixes) : opts.data;
    var own = Array.isArray(opts.data) && opts.data.length > 0 && !opts.data.sample;
    // the buyer's own file: DASHIO's template only, read cell by cell; their corrections are typed into a copy of their cells first, so a correction always wins
    // any other file is not read into the deck: the page offers the template, with the sheets that match it exactly
    var tpl = null;
    // opts.freeReader: the free reader of any file, kept for version two and its tests; the page never sets it
    if (own && DT && !opts.freeReader) {
      var mk0 = DT.mark(book);
      if (mk0 && mk0.sample) own = false;
      if (mk0) {
        tpl = opts._tpl || DT.read(book, { pctAs: opts.pctAs, today: opts.today instanceof Date ? opts.today : new Date() });
        st.template = { ok: tpl.ok, errors: tpl.errors, lang: tpl.lang, unitName: tpl.unitName, figures: tpl.figures, counts: tpl.counts };
        book = tpl.ok ? tpl.book : null;
      } else {
        st.notTemplate = { matches: DT.match(book).map(function (x) { return { key: x.key, lang: x.lang, sheet: x.sheet, n: x.rows.length }; }) };
        book = null;
      }
    }
    var ctlRec = null, ctl = null, ctlSkip = {};
    try { ctlRec = DC && book ? DC.recognize(book, opts.roleFor) : null; ctl = ctlRec ? DC.analyse(ctlRec) : null; }
    catch (e) { ctl = null; ctlRec = null; st.controlError = String(e && e.message || e).slice(0, 120); }
    // the buyer's answer on the basis of the monthly amounts (before or after retention), and the question when it is still open
    if (ctl && DC.applyBasis) { var smpl = !own && opts.data && opts.data.sample && opts.basis === undefined && ctl.cash && ctl.cash.ask && ctl.cash.ask.hintWhy === 'months' && ctl.cash.ask.hint; DC.applyBasis(ctl, smpl ? ctl.cash.ask.hint : opts.basis, smpl ? 'sample' : 'buyer'); // our own sample: we wrote it, so its basis is known and said as the example's
      if (ctl.cash && ctl.cash.ask) st.basisQ = { keys: ctl.cash.ask.keys, ret: ctl.cash.ask.ret, adv: ctl.cash.ask.adv, pre: ctl.cash.ask.pre, hint: ctl.cash.ask.hint, hintWhy: ctl.cash.ask.hintWhy, pct: ctl.cash.ask.pct, answer: ctl.cash.answer || null }; }
    if (!ctl && type === 'status' && book && book.length) st.notControl = true;
    var D = opts._dec || null;
    if (ctl && D && ctl.options && ctl.options.length === D.options.length) {
      // the one decision, by row: every slide that names the option asked for reads it from here
      ctl.decided = true;
      if (D.choice === null) { ctl.decisionPending = true; ctl.choice = null; ctl.bestOption = null; }
      else {
        ctl.choice = ctl.options[D.choice]; ctl.showDecision = D.show; ctl.moneyTime = D.rec === null;
        ctl.favoured = D.money !== null && D.money !== D.choice ? ctl.options[D.money] : null;
        ctl.bestOption = D.show && D.choice !== 0 ? ctl.choice : null;
      }
    }
    // the figures the buyer wrote are checked against the file: the buyer's own notes, never lines this tool wrote
    if (ctl) notesAgainstFile(ctl, opts._origText !== undefined ? opts._origText : text);
    if (ctl && tpl) {
      // a template file goes into the deck only whole: a figure that disagrees with another figure of the file is listed for the buyer, and no data slide is built
      // a figure far out of line (sense) passes once the buyer says it is right; a contradiction between two figures does not
      var acc = opts.accepted || [];
      ctl.checks.forEach(function (c) { if (!c.ok && c.sense && acc.indexOf(c.key) >= 0) { c.ok = true; c.accepted = true; } });
      ctl.ok = ctl.checks.every(function (c) { return c.ok; }); ctl.disputed = {};
      var bad = ctl.checks.filter(function (c) { return !c.ok; });
      if (bad.length) { st.template.ok = false; st.template.errors = st.template.errors.concat(bad.map(function (c) { return { sheet: c.sheet || '', cell: c.cell || '', ar: c.ar, en: c.en, check: true, sense: !!c.sense, key: c.key }; })); ctl = null; ctlRec = null; }
    }
    if (!ctl && tpl) st.notControl = false;
    if (ctl && opts.accepted && opts.accepted.length) {
      // a reading the buyer confirmed (a value in riyals read as millions, 0.7 read as 70%) is no longer in doubt
      ctl.checks.forEach(function (c) { if (!c.ok && c.kind === 'interp' && opts.accepted.indexOf(c.id) >= 0) { c.ok = true; c.accepted = true; } });
      ctl.disputed = {}; ctl.checks.forEach(function (c) { if (!c.ok) (c.keys || []).forEach(function (k) { if (!ctl.disputed[k]) ctl.disputed[k] = c; }); });
      ctl.ok = ctl.checks.every(function (c) { return c.ok; });
    }
    // what the buyer confirms before the deck: the project, the unit, the contract value, progress and handover as read
    if (ctl && tpl && st.template) {
      var I0 = ctl.info || {}, ctr = (st.template.figures || []).find(function (f) { return f.id === 'p.contract'; });
      st.template.confirm = { project: I0.project || '', unit: st.template.unitName || '', contract: ctr ? ctr.value : '', contractCell: ctr ? ctr.sheet + '!' + ctr.cell : '',
        contractM: I0.contract ? (lang === 'ar' ? Math.round(I0.contract * 1e6).toLocaleString('en-US') + ' ريال' + (I0.contract >= 0.001 && DC.scaleAr(I0.contract) !== (ctr && ctr.value) ? ' (' + DC.scaleAr(I0.contract) + ')' : '') : 'SAR ' + Math.round(I0.contract * 1e6).toLocaleString('en-US') + (I0.contract >= 0.001 && DC.scaleEn(I0.contract) !== (ctr && ctr.value) ? ' (' + DC.scaleEn(I0.contract) + ')' : '')) : '',
        actual: ctl.actual, planned: ctl.planned, dataDate: I0.dataDate ? DC.fmtDate(I0.dataDate, lang) : '', handover: ctl.forecastEnd ? DC.fmtDate(ctl.forecastEnd, lang) : '', contractEnd: I0.contractEnd ? DC.fmtDate(I0.contractEnd, lang) : '',
        exampleRows: (opts._tpl && opts._tpl.exampleRows) || [], decision: D && D.ask ? D : null, basis: st.basisQ || null };
    }
    if (ctl) { ctl.unconfirmed = own && !tpl && !opts.confirmed; try { st.readout = DC.readout(ctl, book, lang); } catch (e) { st.readout = null; } st.confirmed = !ctl.unconfirmed; }
    if (ctl) {
      var prev = null, prevBook = opts.prevData;
      // last month's file follows the same rule: our template, read cell by cell, or nothing
      if (tpl && Array.isArray(prevBook) && !prevBook.sample && DT) { var pt = DT.isTemplate(prevBook) ? DT.read(prevBook, { pctAs: opts.pctAs }) : null; prevBook = pt && pt.ok ? pt.book : null; if (!prevBook) st.prevIgnored = true; }
      try { var prevRec = prevBook ? DC.recognize(prevBook) : null; prev = prevRec ? DC.analyse(prevRec) : null; } catch (e) { prev = null; }
      // the earlier file must be an earlier month of the same project: a later date or another project's name is asked about, never compared silently
      if (tpl && prev) {
        var pI = prev.info || {}, cI = ctl.info || {}, nrm = function (x) { return String(x || '').replace(/\s+/g, ' ').trim().toLowerCase(); };
        var pLater = !!(pI.dataDate && cI.dataDate && pI.dataDate >= cI.dataDate), pOther = !!(pI.project && cI.project && nrm(pI.project) !== nrm(cI.project));
        st.prevInfo = { month: pI.dataDate ? DC.fmtDate(pI.dataDate, lang) : '', project: pI.project || '', later: pLater, other: pOther, ignored: false };
        if ((pLater || pOther) && !opts.prevAccepted) { prev = null; st.prevInfo.ignored = true; }
      }
      ctl.attention = tpl && tpl.attention ? tpl.attention : []; // the review points the reader found, with their cells (v2)
      try { ctlSlides = DC.slides(ctl, lang, para, prev); } catch (e) { ctlSlides = []; st.controlError = String(e && e.message || e).slice(0, 120); }
      if (ctl.slideErrors && ctl.slideErrors.length) st.slideErrors = ctl.slideErrors;
      if (tpl && book && book.template && book.template.rowMap) {
        // «where each figure comes from» names the cells of the buyer's own template, rows as they are in their file
        var RM = book.template.rowMap, remap = function (sh, t) { var mp = RM[sh]; return !mp ? t : String(t).replace(/([A-Z]{1,2})(\d+)/g, function (m0, c, n) { n = +n; return c + (mp[n - 1] || n); }); };
        ctlSlides.forEach(function (sl) { if (sl.kind === 'trace') (sl.rows || []).forEach(function (r) { var c = Array.isArray(r) ? r[2] : r.cells; if (c && c.sheet && c.cells) c.cells = remap(c.sheet, c.cells); }); });
      }
      ctlSlides = ctlSlides.concat(nextSteps(ctl, lang, para, text));
      ctlRec.used.forEach(function (n) { ctlSkip[n] = 1; });
      st.control = { checks: ctl.checks, ok: ctl.ok, roles: Object.keys(ctlRec.roles), missing: ctl.missing || [], gap: ctl.gap, actual: ctl.actual, planned: ctl.planned };
      var I = ctl.info, cover = slides[0], late = ctl.delayDays > 0;
      cover.stats = [];
      var dsp = Object.assign({}, ctl.disputed || {}), unsureNote = ar ? 'غير مؤكد: انظر الملحق' : 'Unconfirmed: see the appendix';
      // before the buyer confirms what was read, every cover figure is unconfirmed, and no decision is on the cover while the file has conflicts
      if (ctl.unconfirmed) { ['actual', 'planned', 'forecastEnd', 'options'].forEach(function (k) { dsp[k] = dsp[k] || { unconfirmed: true }; }); unsureNote = ar ? 'لم يُؤكَّد بعد' : 'Not confirmed yet'; }
      if (!ctl.ok || dsp.forecastEnd || dsp.contractEnd) dsp.options = dsp.options || { conflicts: true };
      if (ctl.actual !== undefined) cover.stats.push({ label: ar ? 'الإنجاز الفعلي' : 'Actual progress', value: (Math.round(ctl.actual * 10) / 10) + '%', note: dsp.actual || dsp.planned ? unsureNote : (ar ? 'المخطط ' : 'Planned ') + (Math.round(ctl.planned * 10) / 10) + '%', tone: dsp.actual || dsp.planned ? 'warn' : ctl.gap <= -5 ? 'bad' : ctl.gap < -1 ? 'warn' : 'good' });
      if (ctl.forecastEnd) cover.stats.push({ label: ar ? 'التسليم المتوقع' : 'Forecast handover', value: DC.fmtDate(ctl.forecastEnd, lang, true), note: late ? (ar ? 'متأخر ' + arN(ctl.delayDays, ['يوماً واحداً', 'يومين', 'أيام', 'يوماً']) : ctl.delayDays + ' days late') : (ar ? 'في الموعد' : 'On time'), tone: late ? (ctl.delayDays > 30 ? 'bad' : 'warn') : 'good' });
      if (ctl.forecastEnd && dsp.forecastEnd) { var fs0 = cover.stats[cover.stats.length - 1]; fs0.note = unsureNote; fs0.tone = 'warn'; }
      if (dsp.options) { /* the decision's figures disagree: no decision on the cover */ }
      else if (ctl.decided) { if (ctl.choice && ctl.showDecision) cover.stats.push(coverDecision(ctl, ar, para)); }
      else if (ctl.bestOption && ctl.options && ctl.bestOption !== ctl.options[0]) cover.stats.push({ label: ar ? 'القرار المطلوب' : 'Decision needed', value: para(ctl.bestOption.name), note: ar ? 'يوفر ' + DC.fM(ctl.options[0].total - ctl.bestOption.total) + ' ر.س' : 'Saves SAR ' + DC.fMe(ctl.options[0].total - ctl.bestOption.total), tone: 'good' });
      else { var dS = ctlSlides.find(function (x) { return x.kind === 'decision' && x.tradeoff; }); if (dS) { var o0 = ctl.options[0], oA = ctl.options.find(function (o) { return o !== o0 && o.delay < o0.delay; });
        cover.stats.push({ label: ar ? 'القرار المطلوب' : 'Decision needed', value: para(oA.name), note: ar ? 'أسرع ' + (o0.delay - oA.delay) + ' يوماً بـ' + DC.fM(oA.total - o0.total) + ' أكثر' : (o0.delay - oA.delay) + ' days sooner for SAR ' + DC.fMe(oA.total - o0.total) + ' more', tone: 'warn' }); } }
      if (!cover.subtitle && I.project) cover.subtitle = para(I.project);
      if (I.dataDate) cover.kicker = ar ? 'تقرير الحالة الشهري · حتى ' + DC.fmtDate(I.dataDate, lang) : 'Monthly status report · as of ' + DC.fmtDate(I.dataDate, lang);
      // no picture and no floor count: the cover draws the project's own S-curve, so a deck never opens on an empty page
      if (!(I.floors && I.floorNow) && ctl.curve && ctl.curve.plan && ctl.curve.actual) cover.curve = { plan: ctl.curve.plan.map(function (v) { return v === null || v === undefined ? 0 : v; }), actual: ctl.curve.actual, now: ctl.curve.now,
        label: ar ? 'رسم من ملف المتابعة: المنحنى المخطط والفعلي' + (I.dataDate ? ' حتى ' + DC.fmtDate(I.dataDate, lang) : '') : 'Drawn from the tracking file: planned and actual progress' + (I.dataDate ? ' to ' + DC.fmtDate(I.dataDate, lang) : '') };
      if (I.floors && I.floorNow) cover.tower = { floors: I.floors, now: I.floorNow, label: ar ? 'رسم توضيحي من بيانات المشروع: الهيكل عند الطابق ' + I.floorNow + ' من ' + I.floors : 'Illustration drawn from the project data: structure at floor ' + I.floorNow + ' of ' + I.floors };
    }
    // the template's own sheets (start, checks, mark) and a refused file never become slides of their own
    ((tpl || st.notTemplate) ? [] : (opts.data || [])).forEach(function (sh) {
      if (ctlSkip[sh.name]) return;
      var ds = datasetOf(sh, lang);
      if (!ds) {
        var tb = tableOf(sh, lang); if (!tb) return;
        var nm = sheetName(sh, ar), n = tb.rows.length;
        var tt = tb.total !== null ? (ar ? arN(n, ['بند واحد', 'بندان', 'بنود', 'بنداً']) + ' بإجمالي ' + (Math.round(tb.total * 10) / 10).toLocaleString('en-US') + (tb.totalUnit ? ' ' + tb.totalUnit : '') : n + ' items totalling ' + (Math.round(tb.total * 10) / 10).toLocaleString('en-US') + (tb.totalUnit ? ' ' + tb.totalUnit : '')) : nm;
        if (tb.total !== null && !ar) tt = tt.replace(nm + ': ', '');
        var totalRow = null;
        if (tb.total !== null) { totalRow = tb.head.map(function () { return ''; }); totalRow[0] = ar ? 'الإجمالي' : 'Total'; totalRow[tb.sumCol] = (Math.round(tb.total * 10) / 10).toLocaleString('en-US'); }
        chunk(tb.rows, 7).forEach(function (part, pi, all) { dataSlides.push({ kind: 'table', auto: true, kicker: nm, title: para(tt + (pi ? CONT[lang] : '')), head: tb.head.map(para), rows: part.map(function (r) { return r.map(para); }), numeric: tb.numeric, total: pi === all.length - 1 ? totalRow : null }); });
        st.datasets = (st.datasets || 0) + 1;
        return;
      }
      var story = dataStory(ds, lang) || { title: ds.name, takeaway: '', big: '', bigLabel: '' };
      if (story.gap && !dataGap) dataGap = story.gap;
      dataSlides.push({ kind: 'nchart', auto: true, kicker: ds.name, title: para(story.title), data: ds, takeaway: para(story.takeaway), big: story.big, bigLabel: story.bigLabel });
      st.datasets = (st.datasets || 0) + 1;
    });
    // 3. plan-vs-actual gap: from the KPI cards, else from the data
    var kpiSlide = null, gap = null;
    slides.some(function (s) {
      if (s.kind !== 'kpi') return false;
      var p = s.items.find(function (i) { return i.kind === 'pct' && PLAN_RE.test(i.label); }), a = s.items.find(function (i) { return i.kind === 'pct' && ACT_RE.test(i.label); });
      if (p && !a) { var others = s.items.filter(function (i) { return i.kind === 'pct' && i !== p; }); if (others.length === 1) a = others[0]; }
      if (p && a && p !== a) { kpiSlide = s; gap = { plan: p.value, actual: a.value, gap: a.value - p.value, pct: true, pItem: p, aItem: a }; return true; }
      return false;
    });
    if (!gap && dataGap) gap = dataGap;
    var gapSlides = [];
    if (gap && Math.abs(gap.gap) >= 1) {
      var why = causesFrom(parsed), behind = gap.gap < 0, d = gap.pct ? pts(gap.gap, lang) : String(Math.abs(gap.gap));
      var cause = why.causes.length ? causePhrase(why.causes[0]) : '';
      var subj = gap.aItem ? gapSubject(gap.aItem.label) : '';
      var ref = gap.ref || refOf(gap.pItem ? gap.pItem.label : '', subj), refA = REF[ref].ar, refE = REF[ref].en, bd = 'بـ' + NB + d;
      st.gap = { gap: gap.gap, causes: why.causes.length, actions: why.actions.length };
      if (kpiSlide) {
        if (!kpiSlide.message) { kpiSlide.kicker = kpiSlide.title; kpiSlide.title = para(subj ? (ar ? subj + ' ' + (behind ? 'أقل' : 'أعلى') + ' من ' + refA + ' ' + bd + (behind && cause ? ' بسبب ' + cause : '') : upFirst(subj) + ' came in ' + d + (behind ? ' below ' : ' above ') + refE + (behind && cause ? ', mainly ' + cause.charAt(0).toLowerCase() + cause.slice(1) : ''))
          : (ar ? 'الإنجاز ' + (behind ? 'متأخر ' : 'متقدم ') + d + ' عن ' + (ref === 'target' ? 'المستهدف' : 'الخطة') + (behind && cause ? ' بسبب ' + cause : '') : 'Progress is ' + d + (behind ? ' behind' : ' ahead of') + ' plan' + (behind && cause ? ', mainly ' + cause.charAt(0).toLowerCase() + cause.slice(1) : ''))); }
        if (!gap.aItem.note) gap.aItem.note = d + ' ' + belowRef(ref, behind, lang);
        // the plan card's label often names the reference already («المستهدف», «النسبة المخططة»): then «حتى تاريخه» alone
        if (!gap.pItem.note) gap.pItem.note = ar ? (/(مستهدف|مخطط|خطة)/.test(gap.pItem.label) ? 'حتى تاريخه' : refA + ' حتى تاريخه') : (/(target|plan)/i.test(gap.pItem.label) ? 'To date' : upFirst(refE) + ' to date');
        if (!kpiSlide.callout) kpiSlide.callout = ar ? (behind ? 'الفجوة عن ' + refA + ' ' + d + '، وتشرح الشريحة التالية أسبابها ومعالجتها.' : 'متقدمون على ' + (ref === 'target' ? 'المستهدف' : 'الخطة') + ' ' + bd + '.') : (behind ? 'A gap of ' + d + ' against ' + refE + '; the next slide explains why and what we are doing.' : d + ' ' + belowRef(ref, false, lang) + '.');
      }
      if (behind) gapSlides.push({ kind: 'gap', auto: true, kicker: ar ? 'تفسير الفجوة' : 'Explaining the gap',
        title: para(subj ? (ar ? 'ما أسباب انخفاض ' + subj + ' عن ' + refA + ' ' + bd + '؟' : 'Why did ' + subj + ' come in ' + d + ' below ' + refE + '?') : (ar ? 'لماذا تأخر الإنجاز ' + d + ' عن ' + (ref === 'target' ? 'المستهدف' : 'الخطة') + '؟' : 'Why are we ' + d + ' behind plan?')), plan: gap.plan, actual: gap.actual, gap: gap.gap, pct: gap.pct,
        refLabel: REF[ref].bar[lang], unitLabel: (gap.pct ? ptsNoun(gap.gap, lang) + ' ' : '') + belowRef(ref, true, lang),
        causes: why.causes.map(para), actions: why.actions.map(para),
        empty: ar ? 'لم تذكر الملاحظات سبب الفجوة. أضف سطراً يبدأ بـ«تأخر» أو «بسبب» يشرحه.' : 'The notes give no reason for the gap. Add a line with “delayed” or “due to” that explains it.' });
    }
    // 4. pictures: the first on the cover, then before/after pairs, grids of 3, or one large
    var imgs = (opts.images || []).filter(function (i) { return i && i.id; }).slice(0, 12), photoSlides = [];
    if (imgs.length) {
      slides[0].image = imgs[0].id;
      var role = function (i, re) { return i.role === re || (!i.role && new RegExp(re === 'before' ? '(قبل|before)' : '(بعد|after)', 'i').test((i.caption || '') + ' ' + (i.name || ''))); };
      var bef = imgs.filter(function (i) { return role(i, 'before'); }), aft = imgs.filter(function (i) { return role(i, 'after') && bef.indexOf(i) < 0; }), used = [];
      for (var k = 0; k < Math.min(bef.length, aft.length); k++) {
        used.push(bef[k], aft[k]);
        photoSlides.push({ kind: 'photos', auto: true, layout: 'pair', kicker: ar ? 'قبل وبعد' : 'Before and after', title: para(aft[k].caption || bef[k].caption || (ar ? 'قبل وبعد' : 'Before and after')),
          items: [{ ref: bef[k].id, caption: para(bef[k].caption || ''), tag: ar ? 'قبل' : 'Before' }, { ref: aft[k].id, caption: para(aft[k].caption || ''), tag: ar ? 'بعد' : 'After' }] });
      }
      var rest = imgs.filter(function (i) { return used.indexOf(i) < 0; });
      var defT = type === 'status' ? (ar ? 'صور من الموقع' : 'Site photos') : (ar ? 'صور' : 'Pictures');
      for (var j = 0; j < rest.length;) {
        var take = rest.length - j === 4 ? 2 : Math.min(3, rest.length - j), part = rest.slice(j, j + take); j += take;
        photoSlides.push({ kind: 'photos', auto: true, layout: part.length === 1 ? 'one' : 'grid', kicker: part.length === 1 ? defT : '', title: para(part.length === 1 && part[0].caption ? part[0].caption : defT),
          items: part.map(function (i) { return { ref: i.id, caption: para(i.caption || '') }; }) });
      }
      st.images = imgs.length;
    }
    // placement
    var idxOf = function (fn) { for (var i = 0; i < slides.length; i++) if (fn(slides[i])) return i; return -1; };
    var endIdx = idxOf(function (s) { return s.kind !== 'title' && s.kind !== 'agenda' && (RISK_RE.test(s.kicker || s.title) || KEY.conclusion.test(s.kicker || s.title) || s.kind === 'steps' || s.kind === 'closing'); });
    var kIdx = kpiSlide ? slides.indexOf(kpiSlide) : -1;
    if (gapSlides.length) insertAt(slides, kIdx >= 0 ? kIdx + 1 : endIdx, gapSlides);
    var after = gapSlides.length ? slides.indexOf(gapSlides[0]) + 1 : kIdx >= 0 ? kIdx + 1 : -1;
    endIdx = idxOf(function (s) { return s.kind !== 'title' && s.kind !== 'agenda' && (RISK_RE.test(s.kicker || s.title) || KEY.conclusion.test(s.kicker || s.title) || s.kind === 'steps' || s.kind === 'closing'); });
    if (dataSlides.length) insertAt(slides, after >= 0 ? after : endIdx, dataSlides);
    if (ctlSlides.length) {
      // the notes' «decision» block becomes the asks on the decision slide, which opens the deck
      var dec = ctlSlides.find(function (s) { return s.kind === 'decision'; }), di = idxOf(function (s) { return (s.kind === 'bullets' || s.kind === 'cards') && /(القرار|المطلوب من|decision|ask)/i.test((s.kicker || '') + ' ' + s.title); });
      if (dec && di >= 0) { dec.asks = (slides[di].items || []).map(function (it) { return it.text || (it.head ? it.head + (it.body ? ': ' + it.body : '') : ''); }).filter(Boolean); slides.splice(di, 1); }
      if (dec && opts._dec && opts._dec.choice !== null) {
        var D2 = opts._dec;
        dec.asks = [para(askLine(D2.options[D2.choice], D2.options[0], lang, 'list'))].concat((dec.asks || []).filter(function (a) { return !namesOption(a, D2.options); }));
      }
      var c0 = idxOf(function (s) { return s.kind !== 'title' && s.kind !== 'agenda' && s.kind !== 'section'; });
      if (dec) { ctlSlides.splice(ctlSlides.indexOf(dec), 1); insertAt(slides, 1, [dec]); c0 = 2; }
      insertAt(slides, c0 >= 0 ? c0 : 1, ctlSlides);
      // the notes' causes go with the schedule, their next steps after the risks, the sources last
      var move = function (fn, afterFn) { var i = idxOf(fn); if (i < 0) return; var sl0 = slides.splice(i, 1)[0], j = idxOf(afterFn); insertAt(slides, j >= 0 ? j + 1 : slides.length - 1, [sl0]); };
      move(function (s) { return !s.auto && /(أسباب|سبب|causes|why)/i.test((s.kicker || '') + ' ' + s.title); }, function (s) { return s.kind === 'miles'; });
      // the causes in the notes, tied to the workbook: share of the gap, days on the milestone, the treatment on record
      var cI = idxOf(function (s) { return !s.auto && s.kind === 'bullets' && /(أسباب|سبب|causes|why)/i.test((s.kicker || '') + ' ' + s.title); });
      if (cI >= 0 && ctl.disc && ctl.gap < 0) {
        var stepsS = slides.find(function (s) { return s.kind === 'steps'; }), ex = DC.explain(ctl, slides[cI].items.filter(function (it) { return !it.lvl; }).map(function (it) { return it.text; }), stepsS ? stepsS.items : [], lang);
        if (ex.some(function (e) { return e.disc; })) {
          // the share of the gap the causes touch: each discipline counted once, summed at full precision, rounded once
          var seenD = {}, shareFullSum = ex.reduce(function (a, e) { if (!e.disc || seenD[e.disc]) return a; seenD[e.disc] = 1; return a + (e.shareFull || 0); }, 0), shareSum = Math.round(shareFullSum);
          var shownSum = Object.keys(seenD).reduce(function (a, dn) { var e = ex.find(function (x) { return x.disc === dn; }); return a + (e.share || 0); }, 0), top = ex.slice().sort(function (a, b) { return (b.share || 0) - (a.share || 0); })[0];
          var nC = ex.length;
          slides[cI] = { kind: 'causes', auto: true, rounded: shownSum !== shareSum, kicker: ar ? 'أسباب التأخر · من ملف المتابعة' : 'Causes of the delay · from the tracking file',
            title: para(ar ? (nC === 1 ? 'السبب يمس' : nC === 2 ? 'السببان يمسان' : 'الأسباب ' + ({ 3: 'الثلاثة', 4: 'الأربعة', 5: 'الخمسة', 6: 'الستة', 7: 'السبعة' }[nC] || 'الـ' + nC) + ' تمس') + ' أعمالاً عليها ' + shareSum + '% من الفجوة، أكبرها «' + top.disc + '» ' + top.share + '%'
              : (nC === 1 ? 'The cause touches work' : 'The ' + nC + ' causes touch work') + ' carrying ' + shareSum + '% of the gap; the largest is ' + top.disc + ' at ' + top.share + '%'),
            rows: ex.map(function (e) { return { cause: para(e.cause), disc: para(e.disc), share: e.share, pts: e.pts, mile: para(e.mile), days: e.days, viaEnd: e.viaEnd, action: para(e.action), owner: para(e.owner), step: e.step }; }), gap: ctl.gap };
        }
      }
      move(function (s) { return s.kind === 'steps'; }, function (s) { return s.kind === 'risk'; });
      var tI = idxOf(function (s) { return s.kind === 'trace'; }); if (tI >= 0) { var trS = slides.splice(tI, 1)[0]; insertAt(slides, idxOf(function (s) { return s.kind === 'closing'; }), [trS]); }
      // section breaks are an option: a committee reading an 18-slide status report wants fewer slides, not empty dividers
      if (!opts.sections) for (var si = slides.length - 1; si >= 0; si--) if (slides[si].kind === 'section' && slides[si].auto) slides.splice(si, 1);
      var secs2 = slides.filter(function (s) { return s.kind === 'section'; });
      secs2.forEach(function (s, i) { s.index = i + 1; s.of = secs2.length; s.label = AUTO[lang].sectionOf(i + 1, secs2.length); });
    }
    var tIdx = idxOf(function (s) { return s.kind === 'timeline'; });
    endIdx = idxOf(function (s) { return s.kind !== 'title' && s.kind !== 'agenda' && (RISK_RE.test(s.kicker || s.title) || KEY.conclusion.test(s.kicker || s.title) || s.kind === 'steps' || s.kind === 'closing'); });
    if (photoSlides.length) insertAt(slides, tIdx >= 0 && tIdx < endIdx ? tIdx + 1 : endIdx, photoSlides);
  }

  /* ---------- the DASHIO reading ---------- */
  /** Arabic counted noun: 1 → noun, 2 → dual, 3–10 → n + plural, 11+ → n + singular (accusative). */
  function arN(n, f) { return n === 1 ? f[0] : n === 2 ? f[1] : n <= 10 ? n + ' ' + f[2] : n + ' ' + f[3]; }
  var AR_FORMS = {
    slide: ['شريحة واحدة', 'شريحتين', 'شرائح', 'شريحة'],
    bullets: ['شريحة نصية', 'شريحتان نصيتان', 'شرائح نصية', 'شريحة نصية'],
    cards: ['شريحة بطاقات', 'شريحتا بطاقات', 'شرائح بطاقات', 'شريحة بطاقات'],
    kpi: ['شريحة مؤشرات', 'شريحتا مؤشرات', 'شرائح مؤشرات', 'شريحة مؤشرات'],
    chart: ['رسم بياني', 'رسمان بيانيان', 'رسوم بيانية', 'رسماً بيانياً'],
    timeline: ['جدول زمني', 'جدولان زمنيان', 'جداول زمنية', 'جدولاً زمنياً'],
    section: ['فاصل أقسام', 'فاصلا أقسام', 'فواصل أقسام', 'فاصلاً'],
    agenda: ['جدول أعمال', 'جدولا أعمال', 'جداول أعمال', 'جدول أعمال'],
    figure: ['رقم واحد', 'رقمان', 'أرقام', 'رقماً'],
    value: ['قيمة واحدة', 'قيمتان', 'قيم', 'قيمة'],
    para: ['فقرة واحدة', 'فقرتان', 'فقرات', 'فقرة'],
    mark: ['علامة ترقيم لاتينية واحدة', 'علامتي ترقيم لاتينيتين', 'علامات ترقيم لاتينية', 'علامة ترقيم لاتينية'],
    bullet: ['نقطة طويلة', 'نقطتين طويلتين', 'نقاط طويلة', 'نقطة طويلة'],
    group: ['مجموعة نقاط', 'مجموعتا نقاط', 'مجموعات نقاط', 'مجموعة نقاط']
  };
  var EN_FORMS = { bullets: 'text slide', cards: 'card slide', kpi: 'KPI slide', chart: 'chart', timeline: 'timeline', section: 'section divider', agenda: 'agenda' };
  function enN(n, w) { return n === 1 ? (/^[aeiou]/i.test(w) ? 'an ' : 'a ') + w : n + ' ' + w + 's'; }
  function countKinds(deck) { var c = {}; deck.slides.forEach(function (s) { c[s.kind] = (c[s.kind] || 0) + 1; }); return c; }
  function list(arr, L) { if (arr.length <= 1) return arr.join(''); return arr.slice(0, -1).join(L === 'ar' ? '، ' : ', ') + (L === 'ar' ? ' و' : ' and ') + arr[arr.length - 1]; }
  /** Summary + 3–6 insights about what was built and what to fix in the notes. fit: optional layout report {shrunk:[{n,size}], overflow:[n]}. */
  function read(deck, L, fit) {
    L = L === 'ar' ? 'ar' : 'en'; // an Urdu screen reads in English (the kit's rule: Urdu falls back to English, never to Arabic)
    var st = deck.stats, c = countKinds(deck), n = deck.slides.length, ins = [];
    var tname = TYPES[deck.type].name[L];
    // no notes but a tracking file: the deck is the file's, and the file check still comes first
    var fromFile = st.emptyInput && (st.control || st.notControl);
    if (st.emptyInput && !fromFile) {
      return { summary: L === 'ar' ? 'الصق ملاحظاتك أو اكتب مخطط العرض، وسأرتبه في شرائح فوراً.' : 'Paste your notes or outline and I will arrange them into slides at once.',
        insights: [{ tone: 'info', title: L === 'ar' ? 'ابدأ بعنوان وأقسام' : 'Start with a title and sections', body: L === 'ar' ? 'سطر أول للعنوان، ثم عنوان لكل شريحة ينتهي بنقطتين (:) وتحته نقاط تبدأ بشرطة.' : 'First line is the title, then a heading per slide ending with a colon (:) and dash bullets under it.', action: L === 'ar' ? 'أو حمّل أحد الأمثلة الجاهزة.' : 'Or load one of the samples.' }] };
    }
    var parts = [L === 'ar' ? 'غلاف' : 'a cover'];
    ['agenda', 'section', 'bullets', 'cards', 'kpi', 'chart', 'timeline'].forEach(function (k) { if (c[k]) parts.push(L === 'ar' ? arN(c[k], AR_FORMS[k]) : enN(c[k], EN_FORMS[k])); });
    if (st.control) { var auto = deck.slides.filter(function (x) { return x.auto; }).length; if (auto) parts.push(L === 'ar' ? arN(auto, ['شريحة من ملف المتابعة', 'شريحتين من ملف المتابعة', 'شرائح من ملف المتابعة', 'شريحة من ملف المتابعة']) : auto + ' slides from the tracking file'); }
    parts.push(L === 'ar' ? 'ختام' : 'a closing slide');
    var summary = fromFile ? (L === 'ar' ? 'بنيت ' + arN(n, AR_FORMS.slide) + ' من ملف المتابعة وحده: ' + list(parts, L) + '. اكتب ملاحظاتك لتضيف القرار المطلوب والأسباب بكلماتك.' : 'I built ' + n + ' slides from the tracking file alone: ' + list(parts, L) + '. Add your notes to put the decision and the causes in your own words.')
      : L === 'ar'
      ? 'رتّبت ملاحظاتك في ' + arN(n, AR_FORMS.slide) + ' لـ«' + tname + '»: ' + list(parts, L) + '. الملف نص حقيقي قابل للتعديل في PowerPoint.'
      : 'I arranged your notes into ' + n + ' slides for a ' + tname.toLowerCase() + ': ' + list(parts, L) + '. The file is real, editable text in PowerPoint.';
    // 0. the tracking file checked against itself, before anything else: the one thing a general chat tool does not do unasked
    if (st.control && st.control.checks.length) {
      var bad = st.control.checks.filter(function (k) { return !k.ok; }), nk = st.control.checks.length;
      var gaps = bad.some(function (k) { return k.key === 'empty month' || k.key === 'empty cell' || k.kind; });
      ins.push(bad.length ? { tone: 'bad', w: 11,
        title: L === 'ar' ? 'وجدت ' + arN(bad.length, gaps ? ['خطأً واحداً', 'خطأين', 'أخطاء', 'خطأً'] : ['تعارضاً واحداً', 'تعارضين', 'تعارضات', 'تعارضاً']) + ' في ملف المتابعة قبل صنع العرض' : 'I found ' + (bad.length === 1 ? 'one' : bad.length) + (gaps ? ' problem' : ' contradiction') + (bad.length > 1 ? 's' : '') + ' in the tracking file before building the deck',
        body: bad.slice(0, 4).map(function (k) { return L === 'ar' ? k.ar : k.en; }).join(L === 'ar' ? '؛ ' : '; ') + '.' + (bad.length > 4 ? (L === 'ar' ? ' و' + arN(bad.length - 4, ['ملاحظة أخرى', 'ملاحظتان أخريان', 'ملاحظات أخرى', 'ملاحظة أخرى']) + ' في «ما قرأناه من ملفك».' : ' And ' + (bad.length - 4) + ' more in “What we read from your file”.') : ''),
        action: L === 'ar' ? 'صحّح الخلية في ملفك ثم ارفعه مرة أخرى؛ الملحق في آخر العرض يذكر الورقة والخلايا لكل رقم.' : 'Fix the cell in your file and upload it again; the appendix names the sheet and cells for every figure.' }
        : { tone: 'good', w: 11,
        title: L === 'ar' ? 'فحصت ملف المتابعة: ' + arN(nk, ['فحص واحد نجح', 'فحصان نجحا', 'فحوص نجحت كلها', 'فحصاً نجحت كلها']) : 'I checked the tracking file: all ' + nk + ' consistency checks passed',
        body: (L === 'ar' ? 'منها: ' : 'Including: ') + st.control.checks.slice(0, 3).map(function (k) { return L === 'ar' ? k.ar : k.en; }).join(L === 'ar' ? '؛ ' : '; ') + '.',
        action: L === 'ar' ? 'ملحق «مصدر كل رقم» في آخر العرض يذكر الورقة والخلايا لكل رقم.' : 'The “where each figure comes from” appendix names the sheet and cells for every figure.' });
    }
    if (st.controlError || (st.slideErrors && st.slideErrors.length)) ins.push({ tone: 'bad', w: 11.5,
      title: L === 'ar' ? 'تعذّر بناء جزء من العرض من ملفك' : 'Part of the deck could not be built from your file',
      body: L === 'ar' ? 'بنيت ما يمكن بناؤه بأمان وتركت الباقي، بدل أن أخمّن أرقاماً.' : 'I built what could be built safely and left the rest out rather than guess figures.',
      action: L === 'ar' ? 'راجع «ما قرأناه من ملفك»: يذكر الورقة والخلية لكل ما لم أفهمه.' : 'Open “What we read from your file”: it names the sheet and cell of everything I could not read.' });
    if (st.readout && st.confirmed === false) ins.push({ tone: 'warn', w: 10.98,
      title: L === 'ar' ? 'أكّد ما قرأناه من ملفك قبل العرض' : 'Confirm what we read from your file before presenting',
      body: L === 'ar' ? 'لن يصير أي رقم عنواناً قبل أن تؤكده أو تصححه، فالعناوين الآن تقول إن الأرقام لم تُؤكَّد.' : 'No figure becomes a headline until you confirm or correct it, so the titles now say the figures are not confirmed.',
      action: L === 'ar' ? 'افتح «ما قرأناه من ملفك» وراجع كل رقم ومصدره.' : 'Open “What we read from your file” and check each figure and where it came from.' });
    if (st.sampleCleared) ins.push({ tone: 'info', w: 10.3,
      title: L === 'ar' ? 'حذفت ملاحظات المثال لأنك رفعت ملفك' : 'I dropped the sample notes because you uploaded your own file',
      body: L === 'ar' ? 'العرض الآن من ملفك وحده، بلا اسم أو سبب أو طلب من المثال.' : 'The deck now comes from your file alone, with no name, cause or request from the sample.',
      action: L === 'ar' ? 'اكتب ملاحظاتك: القرار المطلوب، وأسباب التأخر، والخطوات التالية.' : 'Write your notes: the decision you need, the causes of delay and the next steps.' });
    if (st.sampleLeft) ins.push({ tone: 'bad', w: 10.95,
      title: L === 'ar' ? 'ملاحظاتك ما زالت تذكر «' + st.sampleLeft + '» من المثال' : 'Your notes still name “' + st.sampleLeft + '” from the sample',
      body: L === 'ar' ? 'الملف المرفوع ملفك، والملاحظات من مشروع المثال، فسيخلط العرض بينهما.' : 'The uploaded file is yours but the notes are the sample project’s, so the deck would mix the two.',
      action: L === 'ar' ? 'امسح الملاحظات أو اكتب ملاحظات مشروعك.' : 'Clear the notes or write your own project’s.' });
    if (st.notControl) ins.push({ tone: 'info', w: 10.4,
      title: L === 'ar' ? 'الملف المرفوع ليس ملف متابعة مشروع' : 'The file you uploaded is not a project tracking file',
      body: L === 'ar' ? 'لم أجد فيه أوراقاً مثل الأعمال بأوزانها أو منحنى التقدم أو المراحل، فحوّلت أوراقه إلى رسوم بيانية فقط، دون لوحة مؤشرات أو قرار محسوب.' : 'It has no sheets such as disciplines with weights, an S-curve or milestones, so its sheets became charts only, with no dashboard or costed decision.',
      action: L === 'ar' ? 'جرّب «ملف التقدم التجريبي» لترى شكل ملف المتابعة الذي يقرؤه.' : 'Try the sample progress file to see the tracking file it reads.' });
    // notes that talk about a delay while the file shows the project ahead (or the other way round): said, not smoothed over
    if (st.control && st.control.gap !== undefined) {
      var nt = deck.slides.filter(function (x) { return !x.auto; }).map(function (x) { return JSON.stringify(x); }).join(' ');
      if (st.control.gap > 0 && /(تأخر|تأخير|تدارك|\bdelay|\blate\b|recovery)/i.test(nt)) ins.push({ tone: 'bad', w: 10.8,
        title: L === 'ar' ? 'ملاحظاتك تتحدث عن تأخير، والملف يقول إن المشروع متقدم' : 'Your notes talk about a delay, but the file shows the project ahead',
        body: L === 'ar' ? 'الإنجاز في الملف ' + st.control.actual + '% مقابل ' + st.control.planned + '% مخطط. راجع شرائح الملاحظات قبل العرض، فقد تكون من تقرير سابق.' : 'The file has ' + st.control.actual + '% done against ' + st.control.planned + '% planned. Check the slides from your notes before presenting; they may be from an earlier report.',
        action: L === 'ar' ? 'عدّل الملاحظات أو ارفع ملف الشهر الصحيح.' : 'Edit the notes or upload the right month’s file.' });
    }
    if (st.control && st.control.missing.length) {
      var ms = st.control.missing;
      ins.push({ tone: 'warn', w: 10.5, title: L === 'ar' ? 'ينقص ملف المتابعة ' + arN(ms.length, ['شيء واحد', 'شيئان', 'أشياء', 'شيئاً']) : 'The tracking file is missing ' + ms.length + ' thing' + (ms.length > 1 ? 's' : ''),
        body: (L === 'ar' ? 'لم أجد ' : 'I found no ') + ms.map(function (x) { return L === 'ar' ? x.ar : x.en; }).join(L === 'ar' ? '؛ ولا ' : '; nor ') + '.',
        action: L === 'ar' ? 'أضفه إلى الملف وارفعه مرة أخرى، أو اترك العرض كما هو بلا هذه الأجزاء.' : 'Add it to the file and upload again, or keep the deck without these parts.' });
    }
    // 1. conclusion
    if (!deck.hasConclusion) ins.push({ tone: 'bad', w: 9,
      title: L === 'ar' ? 'العرض بلا خلاصة أو خطوات تالية' : 'No conclusion or next steps',
      body: L === 'ar' ? 'آخر شريحة محتوى هي «' + lastContentTitle(deck) + '»، فينتهي العرض دون أن يعرف الحضور المطلوب منهم.' : 'The last content slide is “' + lastContentTitle(deck) + '”, so the audience leaves without knowing what you need from them.',
      action: L === 'ar' ? 'أضف «الخطوات التالية:» وتحتها 2–4 إجراءات بمسؤول وتاريخ.' : 'Add “Next steps:” with 2–4 actions, each with an owner and a date.' });
    // 2. missing parts for this kind of deck
    // parts the tracking file already covers are not missing: progress, schedule, cost and risks come from its sheets
    var cov = st.control ? { progress: /(disc|curve)/, schedule: /miles/, cost: /(evm|cash)/, risks: /risks/ } : {};
    var miss = deck.missing.filter(function (m) { return m.id !== 'next' && !(cov[m.id] && st.control.roles.some(function (r) { return cov[m.id].test(r); })); });
    if (miss.length) ins.push({ tone: 'warn', w: 7,
      title: L === 'ar' ? 'ينقص ' + tname + ': ' + list(miss.map(function (m) { return m.name.ar; }), 'ar') : 'Missing from a ' + tname.toLowerCase() + ': ' + list(miss.map(function (m) { return m.name.en; }), 'en'),
      body: L === 'ar' ? 'هذه الأقسام يتوقعها من يقرأ هذا النوع من العروض، ولم أجد لها عنواناً في ملاحظاتك.' : 'Readers of this kind of deck expect these parts, and I found no heading for them in your notes.',
      action: L === 'ar' ? 'اضغط زر القسم الناقص تحت القراءة ليُضاف قالبه إلى ملاحظاتك.' : 'Press the missing part’s button below the reading to add its outline to your notes.' });
    // 3. text density
    var shr = (fit && fit.shrunk) || [], dens = [];
    if (st.splitSlides.length) dens.push(L === 'ar' ? 'قسمت ' + arN(st.splitSlides.length, ['شريحة مزدحمة', 'شريحتين مزدحمتين', 'شرائح مزدحمة', 'شريحة مزدحمة']) + ' (' + list(st.splitSlides.map(q), L) + ')' : 'split ' + st.splitSlides.length + ' crowded slide(s) in two (' + list(st.splitSlides.map(q), L) + ')');
    if (st.splitBullets) dens.push(L === 'ar' ? 'قسمت ' + arN(st.splitBullets, AR_FORMS.bullet) : 'broke ' + st.splitBullets + ' long bullet(s) in two');
    if (shr.length) dens.push(L === 'ar' ? 'صغّرت الخط في ' + shr.length + ' شريحة (' + shr.map(function (s) { return s.n; }).join('، ') + ') حتى لا يخرج النص' : 'reduced the font on ' + shr.length + ' slide(s) (' + shr.map(function (s) { return s.n; }).join(', ') + ') so the text fits');
    if (dens.length) ins.push({ tone: 'warn', w: 6,
      title: L === 'ar' ? 'نص كثير على بعض الشرائح' : 'Too much text on some slides',
      body: (L === 'ar' ? 'حدّ الشريحة 6 نقاط. ' : 'The limit is 6 bullets a slide. ') + cap(list(dens, L), L) + (L === 'ar' ? '.' : '.'),
      action: L === 'ar' ? 'اختصر كل نقطة إلى سطر واحد (نحو 12 كلمة) وانقل التفاصيل إلى ملاحظات المتحدث.' : 'Cut each bullet to one line (about 12 words) and move detail to speaker notes.' });
    // 4. numbers
    var figs = (c.kpi || 0) + (c.chart || 0);
    if (figs) {
      var kp = deck.slides.filter(function (s) { return s.kind === 'kpi'; }).reduce(function (s, x) { return s + x.items.length; }, 0);
      var ch = deck.slides.filter(function (s) { return s.kind === 'chart'; }).reduce(function (s, x) { return s + x.items.length; }, 0);
      ins.push({ tone: 'good', w: 4,
        title: L === 'ar' ? 'حوّلت أرقامك إلى شرائح مرئية' : 'Your figures became visual slides',
        body: L === 'ar' ? (kp ? arN(kp, AR_FORMS.figure) + ' في بطاقات مؤشرات' : '') + (kp && ch ? '، و' : '') + (ch ? arN(ch, AR_FORMS.value) + ' متقاربة في رسم بياني حقيقي يُعدَّل من «تحرير البيانات» في PowerPoint' : '') + '.'
          : (kp ? kp + ' figures as KPI cards' : '') + (kp && ch ? ' and ' : '') + (ch ? ch + ' comparable values as a real chart you can change with Edit Data in PowerPoint' : '') + '.',
        action: L === 'ar' ? 'اكتب الرقم بصيغة «العنوان: الرقم» ليظهر كمؤشر.' : 'Write a figure as “Label: value” to turn it into a KPI.' });
    } else if (deck.type !== 'briefing' && !st.control) ins.push({ tone: 'warn', w: 5,
      title: L === 'ar' ? 'لا أرقام في الملاحظات' : 'No figures in the notes',
      body: L === 'ar' ? 'العروض المهنية تقنع بالأرقام: نسبة، مبلغ، مدة، عدد.' : 'Business decks persuade with figures: a percentage, an amount, a duration, a count.',
      action: L === 'ar' ? 'أضف 2–4 أسطر مثل «نسبة الإنجاز: 64%» لتظهر شريحة مؤشرات.' : 'Add 2–4 lines like “Progress: 64%” to get a KPI slide.' });
    if (c.timeline) ins.push({ tone: 'good', w: 3,
      title: L === 'ar' ? 'جدول زمني من التواريخ' : 'A timeline from your dates',
      body: L === 'ar' ? 'وجدت أسطراً تبدأ بتاريخ أو أسبوع أو ربع، فرسمتها مراحل على خط زمني' + (lang(deck) === 'ar' ? ' يُقرأ من اليمين.' : '.') : 'Lines that start with a date, week or quarter are drawn as milestones on a timeline.',
      action: L === 'ar' ? 'اكتب «مكتمل» بعد المرحلة المنجزة لتظهر ممتلئة.' : 'Add “done” after a finished milestone to fill its marker.' });
    // 4b. the plan-vs-actual gap, attached data and pictures
    if (st.gap) ins.push({ tone: st.gap.causes ? 'warn' : 'bad', w: st.gap.causes ? 6.5 : 8.5,
      title: L === 'ar' ? 'فجوة ' + pts(st.gap.gap, 'ar') + ' بين المخطط والفعلي' : 'A gap of ' + pts(st.gap.gap, 'en') + ' between plan and actual',
      body: st.gap.causes ? (L === 'ar' ? 'جعلت عنوان شريحة المؤشرات يقول الفجوة وسببها، وأضفت بعدها شريحة تشرح ' + arN(st.gap.causes, ['سبباً واحداً', 'سببين', 'أسباب', 'سبباً']) + ' و' + arN(st.gap.actions, ['معالجة واحدة', 'معالجتين', 'معالجات', 'معالجة']) + ' من ملاحظاتك.' : 'The KPI title now states the gap and its cause, and the next slide explains ' + st.gap.causes + ' cause(s) and ' + st.gap.actions + ' response(s) from your notes.')
        : (L === 'ar' ? 'الأرقام تظهر تأخراً، لكن ملاحظاتك لا تذكر سببه، وسيسأل الحضور عنه أولاً.' : 'The figures show a delay, but your notes give no reason, and the audience will ask first.'),
      action: st.gap.causes ? (L === 'ar' ? 'راجع أن الأسباب والمعالجات هي ما ستقوله فعلاً.' : 'Check that these causes and responses are what you will actually say.') : (L === 'ar' ? 'أضف سطراً يبدأ بـ«تأخر» أو «بسبب» يشرح الفجوة، وسطراً بالمعالجة.' : 'Add a line with “delayed” or “due to” explaining the gap, and one with the response.') });
    if (st.datasets) ins.push({ tone: 'good', w: 4.5,
      title: L === 'ar' ? 'ملف البيانات صار رسوماً وجداول حقيقية' : 'Your data file became real charts and tables',
      body: L === 'ar' ? arN(st.datasets, ['ورقة واحدة', 'ورقتان', 'أوراق', 'ورقة']) + ' من ملفك، لكل منها عنوان يقول الرسالة ومربع خلاصة بالأرقام.' : st.datasets + ' sheet(s) from your file, each with a title that states the message and a takeaway box with the figures.',
      action: L === 'ar' ? 'سمِّ أعمدة المخطط والفعلي «المخطط» و«الفعلي» لتُحسب الفجوة.' : 'Name the columns “Planned” and “Actual” so the gap is worked out.' });
    if (st.images) ins.push({ tone: 'info', w: 2.5,
      title: L === 'ar' ? 'صورك في العرض' : 'Your pictures are in the deck',
      body: L === 'ar' ? 'الأولى على الغلاف، والبقية بعد الجدول الزمني، مقصوصة لتملأ إطارها دون تمطيط.' : 'The first is on the cover and the rest follow the timeline, cropped to fill their frames without stretching.',
      action: L === 'ar' ? 'اكتب لكل صورة تعليقاً يقول ما تثبته، واختر «قبل» و«بعد» لصورتي المقارنة.' : 'Give each picture a caption that says what it proves, and mark a pair as Before and After.' });
    // 5. Arabic quality
    if (deck.lang === 'ar' || st.rtlParas) ins.push({ tone: 'good', w: 2,
      title: L === 'ar' ? 'العربية مضبوطة' : 'Arabic set correctly',
      body: L === 'ar'
        ? arN(st.rtlParas, AR_FORMS.para) + ' من اليمين لليسار بمحاذاة يمين وخط يدعم العربية' + (st.punct ? '، وصححت ' + arN(st.punct, AR_FORMS.mark) + ' (، ؛ ؟)' : '') + (st.signs ? '، وثبّتُّ إشارة السالب أو الموجب قبل ' + arN(st.signs, AR_FORMS.figure) + ' حتى لا تنتقل إلى الجهة الأخرى' : '') + '. الأرقام لاتينية ولا تنعكس.'
        : st.rtlParas + ' paragraphs run right-to-left, right-aligned, in an Arabic-capable font' + (st.punct ? '; ' + st.punct + ' Latin punctuation marks fixed (، ؛ ؟)' : '') + (st.signs ? '; ' + st.signs + ' signed numbers kept in order' : '') + '. Digits stay Latin and are not mirrored.',
      action: st.mixed ? (L === 'ar' ? st.mixed + ' فقرة بلغة مختلفة عن العرض بقي اتجاهها الصحيح؛ راجعها.' : st.mixed + ' paragraph(s) in the other language kept their own direction; check them.') : '' });
    if (st.untitled) ins.push({ tone: 'warn', w: 5,
      title: L === 'ar' ? arN(st.untitled, AR_FORMS.group) + ' بلا عنوان' : st.untitled + ' group(s) of bullets without a heading',
      body: L === 'ar' ? 'سمّيتها «' + AUTO[deck.lang].points + '» مؤقتاً.' : 'I named them “' + AUTO[deck.lang].points + '” for now.',
      action: L === 'ar' ? 'اكتب فوق كل مجموعة عنواناً ينتهي بنقطتين (:).' : 'Write a heading ending with a colon (:) above each group.' });
    if (deck.slides[0].autoTitle) ins.push({ tone: 'info', w: 4,
      title: L === 'ar' ? 'العنوان مقترح' : 'Suggested title',
      body: L === 'ar' ? 'لم أجد عنواناً في أول سطر، فوضعت «' + deck.title + '».' : 'There was no title on the first line, so I used “' + deck.title + '”.',
      action: L === 'ar' ? 'اكتب عنوان العرض في السطر الأول.' : 'Type the deck title on the first line.' });
    var nContent = deck.slides.filter(function (s) { return s.kind !== 'title' && s.kind !== 'closing' && s.kind !== 'agenda' && s.kind !== 'section'; }).length;
    if (n > 22) ins.push({ tone: 'warn', w: 5, title: L === 'ar' ? 'العرض طويل: ' + arN(n, AR_FORMS.slide) : 'A long deck: ' + n + ' slides',
      body: L === 'ar' ? 'العرض المهني المعتاد بين 8 و20 شريحة، وكل شريحة تأخذ نحو دقيقتين.' : 'A typical business deck runs 8–20 slides, about two minutes each.',
      action: L === 'ar' ? 'انقل التفاصيل إلى ملحق أو اختصر الأقسام الأقل أهمية.' : 'Move detail to an appendix or trim the least important sections.' });
    else if (nContent < 3) ins.push({ tone: 'info', w: 3, title: L === 'ar' ? 'العرض قصير' : 'A short deck',
      body: L === 'ar' ? 'فيه ' + arN(nContent, AR_FORMS.slide) + ' محتوى فقط.' : 'It has only ' + nContent + ' content slide(s).',
      action: L === 'ar' ? 'أضف عنواناً جديداً ينتهي بنقطتين (:) وتحته نقاطه لكل فكرة.' : 'Add a heading ending with a colon (:) and its bullets for each idea.' });
    ins.push({ tone: 'good', w: 0.5, title: L === 'ar' ? 'شبكة تصميم واحدة لكل الشرائح' : 'One design grid for every slide',
      body: L === 'ar' ? 'هوامش ومسافات ثابتة، وعنوان أكبر من النص بوضوح، و6 نقاط كحد أقصى. إذا زاد النص صغّرت خطه في حدود مقروءة أو قسمت الشريحة بدل أن يخرج من مكانه.' : 'Fixed margins and spacing, a title clearly larger than the text, and at most 6 bullets. When text runs long I shrink it within readable limits or split the slide instead of letting it spill.',
      action: '' });
    ins.push({ tone: 'info', w: 1, title: L === 'ar' ? 'الهيكل من عناوينك' : 'Structure from your headings',
      body: L === 'ar' ? 'كل سطر ينتهي بنقطتين (:) أو يبدأ بـ ## صار عنوان شريحة، والأسطر تحته نقاطها' + (c.section ? '، و ## فوق ### صار فاصل قسم' : '') + (c.agenda ? '، وجدول الأعمال من العناوين نفسها' : '') + '.'
        : 'Every line ending with a colon (:) or starting with ## became a slide title with the lines under it as bullets' + (c.section ? '; ## above ### became a section divider' : '') + (c.agenda ? '; the agenda lists those headings' : '') + '.',
      action: L === 'ar' ? 'غيّر ترتيب الأقسام في الملاحظات ليتغير ترتيب الشرائح.' : 'Reorder sections in the notes to reorder the slides.' });
    ins.sort(function (a, b) { return b.w - a.w; });
    ins = ins.slice(0, 6).map(function (i) { return { tone: i.tone, title: i.title, body: i.body, action: i.action }; });
    return { summary: summary, insights: ins };
    function q(t) { return L === 'ar' ? '«' + t + '»' : '“' + t + '”'; }
    function cap(s, Lg) { return Lg === 'en' ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
    function lang(d) { return d.lang; }
  }
  function lastContentTitle(deck) {
    for (var i = deck.slides.length - 1; i >= 0; i--) { var s = deck.slides[i]; if (s.kind !== 'closing' && s.kind !== 'title' && s.kind !== 'section') return s.title; }
    return deck.title;
  }

  /* ---------- samples (fictional companies only) ---------- */
  /** The sample workbook with one monthly cost typed 2 m too high: the try-out shows the check catching it. */
  function faultySample(lang) {
    var b = JSON.parse(JSON.stringify(lang === 'en' ? SAMPLES.status.dataEn : SAMPLES.status.data));
    b.forEach(function (sh) { if (/(التدفق النقدي|cash)/i.test(sh.name)) sh.rows[3][3] = Math.round((sh.rows[3][3] + 2) * 10) / 10; });
    return markSample(b);
  }
  /** The buyer's corrections, written into a copy of their sheets: [{sheet, r, c, v}] (row and column from 0, as the sheets hold them). */
  function withFixes(book, fixes) {
    if (!fixes || !fixes.length) return book;
    var copy = book.map(function (sh) { return { name: sh.name, rows: (sh.rows || []).map(function (r) { return (r || []).slice(); }) }; });
    fixes.forEach(function (f) { var sh = copy.find(function (x) { return x.name === f.sheet; }); if (!sh || f.r < 0 || f.c < 0) return; while (sh.rows.length <= f.r) sh.rows.push([]); sh.rows[f.r][f.c] = f.v; });
    if (book.sample) markSample(copy);
    return copy;
  }
  /** A deck from a tracking file ends on what to do: the cells to fix before it is presented, then the decision. Built only when the notes give no next steps. */
  function nextSteps(ctl, lang, para, text) {
    var ar = lang !== 'en';
    if (/(الخطوات التالية|الخطوات القادمة|next steps)/i.test(String(text || ''))) return [];
    var items = [], bad = (ctl.checks || []).filter(function (c) { return !c.ok; });
    bad.filter(function (c) { return c.sheet; }).slice(0, 3).forEach(function (c) {
      items.push({ what: para(ar ? 'تصحيح ' + (c.cell ? 'الخلية ' + c.cell + ' في ' : '') + 'ورقة ' + c.sheet : 'Fix ' + (c.cell ? 'cell ' + c.cell + ' on ' : '') + 'the ' + c.sheet + ' sheet'), owner: '', when: ar ? 'قبل العرض' : 'Before presenting' });
    });
    if (bad.length > 3) items.push({ what: para(ar ? 'مراجعة ' + arN(bad.length - 3, ['ملاحظة أخرى', 'ملاحظتين أخريين', 'ملاحظات أخرى', 'ملاحظة أخرى']) + ' في الملحق' : 'Review ' + (bad.length - 3 === 1 ? 'one more point' : (bad.length - 3) + ' more points') + ' in the appendix'), owner: '', when: ar ? 'قبل العرض' : 'Before presenting' });
    if (ctl.decided && ctl.choice && ctl.showDecision && ctl.ok && !ctl.unconfirmed) items.push({ what: para(ar ? 'البت في ' + ctl.choice.name : 'Decide on the ' + ctl.choice.name.toLowerCase()), owner: '', when: ar ? 'في هذا الاجتماع' : 'In this meeting' });
    else if (ctl.decided && ctl.choice === null) { /* the buyer has not said which option the deck asks for: no step names one */ }
    else if (ctl.bestOption && ctl.options && ctl.bestOption !== ctl.options[0] && ctl.ok && !ctl.unconfirmed) items.push({ what: para(ar ? 'البت في ' + ctl.bestOption.name : 'Decide on the ' + ctl.bestOption.name.toLowerCase()), owner: '', when: ar ? 'في هذا الاجتماع' : 'In this meeting' });
    else if (ctl.options && ctl.options.length >= 2) items.push({ what: para(ar ? 'إعادة حساب الخيارات بعد تصحيح الأرقام، ثم البت' : 'Recost the options once the figures are fixed, then decide'), owner: '', when: ar ? 'بعد التصحيح' : 'Once fixed' });
    if (!items.length) items.push({ what: para(ar ? 'متابعة الأعمال المتأخرة في التقرير القادم' : 'Follow up the late work in the next report'), owner: '', when: ar ? 'التقرير القادم' : 'Next report' });
    return [{ kind: 'steps', auto: true, id: 'steps', title: para(ar ? 'الخطوات التالية' : 'Next steps'), items: items.slice(0, 5) }];
  }
  /** Sample workbooks carry a mark, so a file the buyer uploads is never mistaken for one (and the sample's notes never ride along with it). */
  /** The figures the notes state against the same figures in the file: the cost of each option, the contract value, actual progress.
      A difference is a failed check, so the slide built on that figure says so instead of stating it (control.js m.disputed). */
  // words of a name, for matching a request to an option: Arabic letters folded (أ إ آ → ا, ة → ه, ى → ي), the article and marks dropped
  function nameWords(t) {
    return String(t || '').toLowerCase().replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[^a-z0-9\u0621-\u064A\s]/g, ' ').split(/\s+/).map(function (w) { return w.replace(/^(وال|بال|لل|ال)(?=..)/, '').replace(/^(the|a|an)$/, ''); })
      .filter(function (w) { return w.length > 1 && !/^(of|and|for|with|to|in|on|بتكلفه|تكلفه|تكلفتها)$/.test(w); });
  }
  var ASK_RE = /(اعتماد|نطلب|نوصي|توصي|الموافقة|نرجو|نقترح|البت في|approve|approval|recommend|we ask|request|propose|agree to|decide on)/i;
  // going on as now, in the words people use for it: it is an option like any other
  var BASE_RE = /((الاستمرار|الإبقاء|الابقاء|البقاء|المضي|نكمل|نستمر|نبقى|نكتفي|نلتزم)\s*(في|على|ب)?\s*(الخطة|الخطه|البرنامج|الجدول)\s*(الحالية|الحاليه|القائمة|كما)|(دون|بلا|بدون|عدم)\s*(أي\s*|اي\s*)?(صرف|إنفاق|انفاق|تكلفة|تكلفه|تكاليف|مبالغ)\s*(إضافية|اضافية|إضافي|اضافي|جديدة|زائدة)?|keep(ing)?\s+(to\s+)?the\s+(current\s+|existing\s+)?(plan|programme|program|schedule)|stick(ing)?\s+(to|with)\s+the\s+(current\s+)?plan|(spend|spending)\s+nothing|no\s+(extra|additional|further|new)\s+(cost|spend|spending|money)|without\s+(any\s+)?(extra|additional)\s+(cost|spend|spending)|الاستمرار\s*(كما|دون|بلا|بدون|على)|كما\s*(الآن|هو|هي)|(دون|بلا|بدون)\s*(أي\s*)?(إجراء|اجراء|تدخل)|عدم\s*(اتخاذ|التدخل)|carry(ing)?\s+on|as\s+(it\s+)?(is|now)|no\s+(further\s+)?action|do(ing)?\s+nothing|continu(e|ing)\s+as)/i;
  function stem(w) {
    // a folded word without its common endings (ات يه ين ون ه ا ي / s es ing ed), kept at three letters or more
    var x = w, ends = /[a-z]/.test(w) ? ['ing', 'es', 'ed', 's'] : ['ات', 'يه', 'ين', 'ون', 'ه', 'ا', 'ي'];
    for (var i = 0; i < ends.length; i++) { var e = ends[i]; if (x.length - e.length >= 3 && x.slice(-e.length) === e) { x = x.slice(0, -e.length); break; } }
    return x;
  }
  function stems(t) { return nameWords(t).map(stem); }
  function sameStem(x, s2) {
    if (x === s2) return true;
    if (x.length < 3 || s2.length < 3) return false;
    // one letter in front (و ب ل ف) or a longer form of the same word
    return x.slice(1) === s2 || s2.slice(1) === x || (Math.min(x.length, s2.length) >= 4 && (x.indexOf(s2) === 0 || s2.indexOf(x) === 0));
  }
  // words any option may carry (plan, cost, extra…): they tell options apart only when nothing else does
  var GENERIC = /^(plan|option|cost|extra|additional|budget|approval|خطه|خط|خيار|تكلف|تكلفه|اضاف|اضافي|ميزان|ميزاني|ميزانيه)$/;
  function optScore(ls, o) {
    var all = stems(o.name).filter(function (w, i, a) { return a.indexOf(w) === i; }); if (!all.length) return { d: 0, g: false };
    var dis = all.filter(function (w) { return !GENERIC.test(w); }), has = function (w) { return ls.some(function (x) { return sameStem(x, w); }); };
    var ns = dis.length ? dis : all;
    return { d: ns.filter(has).length / ns.length, g: all.some(function (w) { return GENERIC.test(w) && has(w); }) };
  }
  /** Each line of the notes that asks for one of the options: its option (by row) and whether that is certain. A line with an ask word that shares a
      third of an option's name with it is about the options; it is certain when it holds three quarters of one name and no other option comes near. */
  function scanRequests(text, options) {
    var hits = [], decL = requestLines(text);
    String(text || '').split(/\n/).forEach(function (l, li) {
      // a line asking to go on as now counts with or without an ask word when it stands in the notes' decision block
      if (!ASK_RE.test(l) && !(BASE_RE.test(l) && decL.indexOf(li) >= 0)) return;
      var ls = stems(l), os = options.map(function (o) { return optScore(ls, o); }), sc = os.map(function (x, k) { return Math.max(x.d, k === 0 && BASE_RE.test(l) ? 1 : 0); });
      var order = sc.map(function (v, k) { return [v, k]; }).sort(function (a, b) { return b[0] - a[0] || a[1] - b[1]; }), top = order[0], sec = order[1] || [0, -1];
      if (top[0] < 0.34) {
        // an ask that shares only a word like «plan» with an option («approve the plan»): about the options, and not certain which
        var gk = os.findIndex(function (x) { return x.g; });
        if (gk >= 0) hits.push({ line: li, k: gk, certain: false, text: l.replace(/^\s*(?:#+|>|[-*•]|\d+[.)])\s*/, '').trim() });
        return;
      }
      hits.push({ line: li, k: top[1], certain: top[0] >= 0.75 && sec[0] < 0.5, text: l.replace(/^\s*(?:#+|>|[-*•]|\d+[.)])\s*/, '').split(' | ')[0].trim() });
    });
    var ks = hits.map(function (h) { return h.k; }).filter(function (k, i, a) { return a.indexOf(k) === i; });
    var unsure = hits.some(function (h) { return !h.certain; }) || ks.length > 1;
    return { hits: hits, picked: !unsure && ks.length === 1 ? ks[0] : null, unsure: unsure };
  }
  // a request that points at an option by its number («الخيار الثاني», "option 2"): never placed by itself, always put to the buyer
  var NUMBERED = /((الخيار|البديل|الحل)\s*(رقم\s*)?(الأول|الاول|الثاني|الثالث|الرابع|الخامس|[0-9]+|[أاب]\b))|(\b(option|alternative|scenario)\s*(no\.?\s*)?([0-9]+|one|two|three|four|five|[a-e]\b))|(\b(first|second|third|fourth|last)\s+(option|alternative))/i;
  // the notes' «decision» block: the lines under a heading like «القرار المطلوب» / "Decision needed", up to the next heading
  var DEC_HEAD = /^\s*#{1,6}\s*.*(القرار|المطلوب من|نطلب|decision|ask|request)/i;
  function requestLines(text) {
    var out = [], inBlock = false;
    String(text || '').split(/\n/).forEach(function (l, li) {
      if (/^\s*#{1,6}\s/.test(l)) { inBlock = DEC_HEAD.test(l) && !/^\s*#\s/.test(l); return; }
      if (inBlock && l.trim()) out.push(li);
    });
    return out;
  }
  /** Whether a step belongs to an option: its name (half its distinctive words or more), going on as now in its usual words for the base, or most
   *  of the option's own note («وردية ثانية للواجهات» for the night shift). */
  function belongsTo(t, o) {
    var ls = stems(t), f = String(t || '').toLowerCase();
    if (o.name && f.indexOf(String(o.name).toLowerCase()) >= 0) return true;
    if (optScore(ls, o).d >= 0.5) return true;
    if (o.base && BASE_RE.test(String(t))) return true;
    // each part of the note (split at commas and «and») is a piece of the option; a step that holds most of one piece belongs to it
    return String(o.note || '').split(/[،,;؛]|\s+(?:و|and)\s+|\s+و(?=[\u0621-\u064A])/).some(function (part) {
      var nw = stems(part).filter(function (w, i, a) { return a.indexOf(w) === i && !GENERIC.test(w) && w.length >= 3; });
      var hit = nw.filter(function (w) { return ls.some(function (x) { return sameStem(x, w); }); }).length;
      return nw.length >= 2 && hit >= Math.max(2, Math.ceil(nw.length * 0.6));
    });
  }
  function namesOption(t, options) { return scanRequests('approve ' + t, options).hits.length > 0 || options.some(function (o) { return o.name && String(t).toLowerCase().indexOf(String(o.name).toLowerCase()) >= 0; }); }
  /** The decision: the option the deck asks for, by row, or null with the reason the buyer is asked. */
  function decide(text, O, opts, lang) {
    var money = null, time = null;
    O.forEach(function (o, k) { if (o.total !== null && (money === null || o.total < O[money].total - 1e-9)) money = k; });
    O.forEach(function (o, k) { if (o.delay !== null && (time === null || o.delay < O[time].delay || (o.delay === O[time].delay && o.total !== null && O[time].total !== null && o.total < O[time].total - 1e-9))) time = k; });
    // the cheapest and the fastest the same option: that is the comparison's pick; when they differ the comparison picks none
    var rec = money !== null && time !== null && money !== time ? null : money !== null ? money : time;
    var rq = scanRequests(text, O), choice = null, need = null, auto = null, given = opts.decision;
    // a numbered reference is about an option but never tells which one by itself
    var lines0 = String(text || '').split(/\n/), hitAt = {};
    rq.hits.forEach(function (h) { hitAt[h.line] = h; });
    requestLines(text).concat(lines0.map(function (l, li) { return ASK_RE.test(l) && NUMBERED.test(l) ? li : -1; }).filter(function (li) { return li >= 0; })).forEach(function (li) {
      if (NUMBERED.test(lines0[li])) { if (hitAt[li]) hitAt[li].certain = false; else { var h = { line: li, k: null, certain: false, numbered: true, text: lines0[li].replace(/^\s*(?:#+|>|[-*•]|\d+[.)])\s*/, '').split(' | ')[0].trim() }; rq.hits.push(h); hitAt[li] = h; } rq.unsure = true; rq.picked = null; }
    });
    rq.hits.sort(function (a, b) { return a.line - b.line; });
    // every request sentence of the file, whole: the ones about the options are written again from the pick; the others ("something else")
    // reach a slide only when the buyer ticks «keep this request too» beside it, unticked by default
    var reqs = [], seen = {};
    requestLines(text).concat(rq.hits.map(function (h) { return h.line; })).sort(function (a, b) { return a - b; }).forEach(function (li) {
      if (seen[li]) return; seen[li] = true;
      var t = lines0[li].replace(/^\s*(?:#+|>|[-*•]|\d+[.)])\s*/, '').split(' | ')[0].trim(); if (!t) return;
      reqs.push({ line: li, text: t, about: hitAt[li] ? 'option' : 'other' });
    });
    var keepT = Array.isArray(opts.keep) ? opts.keep.map(String) : [];
    reqs.forEach(function (r) { r.kept = r.about === 'other' && keepT.indexOf(r.text) >= 0; });
    var others = reqs.filter(function (r) { return r.about === 'other'; });
    // the question is put whenever the decision is not certain, or a request in the file is about something else (the buyer keeps or drops it),
    // and stays on the confirm screen once answered so the buyer can change it
    if (rq.unsure) need = 'unsure';
    else if (rq.picked !== null && rec !== null && rq.picked === rec) auto = rec;
    else if (rq.picked !== null) need = rec === null ? 'moneyTime' : 'apart';
    else if (rec !== null) auto = rec;
    else need = 'moneyTime';
    if (typeof given === 'string' && /^\d+$/.test(given)) given = +given;
    if (typeof given === 'number' && given >= 0 && given < O.length && given === Math.floor(given)) choice = given;
    // an older answer from the confirm screen: the file's request or the comparison's pick
    else if (opts.recChoice === 'best' && rec !== null) choice = rec;
    else if (opts.recChoice === 'file' && rq.picked !== null) choice = rq.picked;
    if (choice === null && auto !== null) choice = auto;
    if (auto !== null && choice !== auto) need = 'changed';
    if (!need && others.length) need = 'others';
    var base = O[0];
    return {
      // the option ticked on the confirm screen: the buyer's answer, else what the file's request names, else the comparison's pick when the file asks
      // nothing; a request that is unclear, or one about something else with no option named, ticks nothing
      tick: typeof given === 'number' && choice !== null ? choice : rq.unsure ? null : rq.picked !== null ? rq.picked : others.length || rq.hits.length ? null : auto,
      choice: choice, ask: need, need: choice === null ? need : null, others: others.length, money: money, time: time, rec: rec, request: rq.picked, given: choice !== null && (opts.decision !== undefined && opts.decision !== null || !!opts.recChoice),
      // a deck that goes on as now and asks for nothing shows no decision; once anything asks for it (the file or the buyer), it is the decision
      show: choice !== null && !(choice === 0 && rec === 0 && rq.picked === null && !rq.hits.length && (opts.decision === undefined || opts.decision === null)),
      words: reqs.map(function (r) { return r.text; }),
      requests: reqs.map(function (r) { return { text: r.text, about: r.about, kept: r.kept }; }),
      hits: rq.hits.map(function (h) { return h.line; }),
      drop: others.filter(function (r) { return !r.kept; }).map(function (r) { return r.line; }),
      options: O.map(function (o, k) { return { k: k, name: o.name, cost: o.cost, total: o.total, delay: o.delay, end: o.end ? DC.fmtDate(o.end, lang) : '', save: base.total !== null && o.total !== null ? base.total - o.total : null, money: k === money, time: k === time, base: k === 0 }; })
    };
  }
  // money in millions, written with enough digits: under a million in thousands (150 ألف, never 0.2 مليون)
  function moneyIn(v, lang) { return lang === 'ar' ? DC.fM(v) + ' ر.س' : 'SAR ' + DC.fMe(v); }
  function dayAr(d) { return d === 1 ? 'يوماً واحداً' : d === 2 ? 'يومين' : d <= 10 ? d + ' أيام' : d + ' يوماً'; }
  /** What the deck asks for, written from the option: 'list' for an ask or a step, 'quote' for the message line. */
  function askLine(o, base, lang, form) {
    var ar = lang !== 'en', isBase = o.k === 0 || o === base, dl = base.delay !== null && o.delay !== null && o.delay < base.delay;
    if (isBase && form === 'step') return ar ? 'الموافقة على ' + o.name : 'Agree to ' + String(o.name).toLowerCase();
    if (isBase) return ar ? (form === 'quote' ? 'نطلب الموافقة على ' + o.name + ': دون تكلفة تدارك، ' + (o.delay > 0 ? 'والتأخر المتوقع ' + dayAr(o.delay) : 'والتسليم في الموعد') : 'الموافقة على ' + o.name + ' دون تكلفة تدارك')
      : (form === 'quote' ? 'We ask the committee to agree to ' + String(o.name).toLowerCase() + ': no recovery cost, ' + (o.delay > 0 ? 'with a forecast delay of ' + o.delay + ' days' : 'with handover on time') : 'Agree to ' + String(o.name).toLowerCase() + ' with no recovery cost');
    if (form === 'step') return ar ? 'اعتماد ' + o.name : 'Approve the ' + String(o.name).toLowerCase();
    var cost = moneyIn(o.cost, lang);
    return ar ? (form === 'quote' ? 'نطلب اعتماد ' + o.name + ': تكلفتها ' + cost + (dl ? ' وتقلل التأخر المتوقع من ' + base.delay + ' إلى ' + dayAr(o.delay) : '') : 'اعتماد ' + o.name + ' بتكلفة ' + cost)
      : (form === 'quote' ? 'We ask the committee to approve the ' + String(o.name).toLowerCase() + ': it costs ' + cost + (dl ? ' and cuts the forecast delay from ' + base.delay + ' to ' + o.delay + ' days' : '') : 'Approve the ' + String(o.name).toLowerCase() + ' at ' + cost);
  }
  /** Every line of the notes that asks for an option is written again from the decision; before the buyer has answered, those lines are left out. */
  function writeRequests(text, D, lang) {
    var lines = String(text).split(/\n/), drop = {};
    (D.drop || []).forEach(function (li) { drop[li] = true; });
    D.hits.forEach(function (li) {
      if (D.choice === null) { drop[li] = true; return; }
      var l = lines[li], m = /^(\s*(?:#+|>|[-*•]|\d+[.)])?\s*)/.exec(l), lead = m ? m[1] : '', tail = /\s\|\s/.test(l) ? l.slice(l.indexOf(' | ')) : '';
      lines[li] = lead + askLine(D.options[D.choice], D.options[0], lang, /^\s*>/.test(l) ? 'quote' : tail ? 'step' : 'list') + tail;
    });
    return lines.filter(function (l, i) { return !drop[i]; }).join('\n');
  }
  /** The cover's decision line, from the decision. */
  function coverDecision(ctl, ar, para) {
    var o = ctl.choice, b = ctl.options[0], lab = ar ? 'القرار المطلوب' : 'Decision needed';
    if (o === b) return { label: lab, value: para(o.name), note: ar ? 'دون تكلفة تدارك' : 'No recovery cost', tone: ctl.favoured ? 'warn' : 'good' };
    var save = b.total - o.total, gain = (b.delay || 0) - (o.delay || 0);
    if (save > 1e-9) return { label: lab, value: para(o.name), note: ar ? 'يوفر ' + DC.fM(save) + ' ر.س' : 'Saves SAR ' + DC.fMe(save), tone: ctl.favoured ? 'warn' : 'good' };
    return { label: lab, value: para(o.name), note: gain > 0 ? (ar ? 'أسرع ' + gain + ' يوماً بـ' + DC.fM(-save) + ' أكثر' : gain + ' days sooner for SAR ' + DC.fMe(-save) + ' more') : (ar ? 'يكلف ' + DC.fM(-save) + ' أكثر' : 'Costs SAR ' + DC.fMe(-save) + ' more'), tone: 'warn' };
  }
  function notesAgainstFile(ctl, text) {
    var lines = String(text || '').split(/\n/).map(function (l) { return DK.latinDigits(l); });
    var near = function (re, unit) { for (var i = 0; i < lines.length; i++) if (re.test(lines[i])) { var m = lines[i].match(unit); if (m) return parseFloat(m[1].replace(/,/g, '')); } return null; };
    var add = function (ok, ar, en, keys) { ctl.checks.push({ ok: ok, ar: ar, en: en, key: 'notes', keys: keys }); };
    var esc = function (x) { return x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
    var MIL = /(\d[\d,]*\.?\d*)\s*(?:مليون|ملايين|m\b|million)/i;
    (ctl.options || []).forEach(function (o, k) {
      if (!k || !o.name) return;
      var n = near(new RegExp(esc(o.name), 'i'), MIL);
      if (n !== null && Math.abs(n - o.cost) > Math.max(0.05, 0.05 * Math.max(n, o.cost))) add(false, 'ملاحظاتك تقول إن «' + o.name + '» تكلف ' + n + ' مليون، وورقة الخيارات تقول ' + o.cost, 'Your notes say the ' + o.name.toLowerCase() + ' costs ' + n + ' m; the options sheet says ' + o.cost + ' m', ['options']);
    });
    var I = ctl.info || {};
    if (I.contract) { var c = near(/(قيمة العقد|contract value|contract sum)/i, MIL); if (c !== null && Math.abs(c - I.contract) > Math.max(0.05, 0.01 * I.contract)) add(false, 'ملاحظاتك تقول إن قيمة العقد ' + c + ' مليون، وورقة بيانات المشروع تقول ' + I.contract, 'Your notes give a contract value of ' + c + ' m; the project data sheet says ' + I.contract + ' m', ['contract', 'margin']); }
    if (ctl.actual !== undefined) { var a = near(/(الإنجاز الفعلي|نسبة الإنجاز|actual progress)/i, /(\d+\.?\d*)\s*%/); if (a !== null && Math.abs(a - ctl.actual) > 0.5) add(false, 'ملاحظاتك تقول إن الإنجاز ' + a + '%، والملف يقول ' + ctl.actual + '%', 'Your notes give progress as ' + a + '%; the file says ' + ctl.actual + '%', ['actual', 'gap']); }
    ctl.disputed = {}; ctl.checks.forEach(function (c2) { if (!c2.ok) (c2.keys || []).forEach(function (k2) { if (!ctl.disputed[k2]) ctl.disputed[k2] = c2; }); });
    ctl.ok = ctl.checks.every(function (c2) { return c2.ok; });
  }
  function markSample(book) { if (book && !book.sample) Object.defineProperty(book, 'sample', { value: true, enumerable: false }); return book; }
  // names that belong to the samples alone: never in a deck built from the buyer's own file
  var SAMPLE_NAMES = /(الرواسي|الواحة|أفق للاستشارات|Rawasi|Al-?Waha|Ofoq)/i;
  function sampleNotes(t) { var x = String(t || '').trim(); if (!x) return false; return Object.keys(SAMPLES).some(function (k) { var S = SAMPLES[k]; return [S.notes, S.notesEn].some(function (n) { return n && String(n).trim() === x; }); }); }
  var SAMPLES = {
    status: { company: 'شركة الرواسي للمقاولات', lang: 'ar', notes: [
      '# تقرير حالة مشروع برج الواحة السكني',
      'ديسمبر 2026 — مقدَّم إلى لجنة المشاريع',
      '',
      '## القرار المطلوب من اللجنة',
      '> نطلب اعتماد خطة تدارك التأخير: تكلفتها 2.6 مليون ر.س وتقلل التأخر المتوقع من 61 إلى 19 يوماً',
      '- اعتماد خطة تدارك التأخير بتكلفة 2.6 مليون ر.س',
      '- طلب تمديد 21 يوماً بسبب تأخر عينات الزجاج',
      '- البت في أمر التغيير CO-09 قبل 20 يناير 2027',
      '',
      '## أسباب التأخر',
      '- تأخر اعتماد عينات الزجاج من الاستشاري 10 أسابيع، فتأخرت الواجهات 2.4 شهر',
      '- نقص العمالة الفنية في التشطيبات منذ أغسطس 2026',
      '- تأخر الهيكل 1.3 شهر بسبب نقص حديد التسليح في يونيو 2026',
      '',
      '## الخطوات التالية',
      '- اعتماد خطة تدارك التأخير | لجنة المشاريع | 24 ديسمبر 2026',
      '- بدء الوردية الثانية للواجهات | مدير الإنشاء | 5 يناير 2027',
      '- تقديم طلب التمديد | مدير العقود | 10 يناير 2027',
      '- اعتماد عينات الزجاج | الاستشاري | 15 يناير 2027'
    ].join('\n'),
    // a small fictional progress workbook (also written to samples/ar-status-progress.xlsx); the page can attach it as the sample file
    // the fictional project-control workbook (tests/make-project.js): this month, and last month for the «what changed» slide
    data: [
      {"name":"بيانات المشروع","rows":[["البند","القيمة"],["اسم المشروع","برج الواحة السكني"],["المالك","شركة الواحة للتطوير العقاري"],["الموقع","الرياض، حي الملقا"],["قيمة العقد (مليون ر.س)",214],["ميزانية التكلفة (مليون ر.س)",192.6],["تاريخ البدء","2025-01-01"],["تاريخ التسليم التعاقدي","2027-09-30"],["تاريخ البيانات","2026-11-30"],["غرامة التأخير (ألف ر.س في اليوم)",100],["المصاريف غير المباشرة (مليون ر.س في الشهر)",0.95],["المحتجزات من المستخلصات %",10],["ساعات العمل الآمنة",1640000],["الحوادث المضيعة للوقت",0],["عدد الطوابق",24],["الطابق الحالي للهيكل",22]]},
      {"name":"الأعمال","rows":[["الأعمال","الوزن %","المخطط %","الفعلي %"],["أعمال الموقع والأساسات",12,100,100],["الهيكل الخرساني",30,97.5,93.4],["البناء واللياسة",9,74.1,59.9],["الواجهات والزجاج",13,59.3,37],["الأعمال الكهروميكانيكية",22,66,59.1],["التشطيبات الداخلية",10,31.6,14.2],["المصاعد والأعمال الخارجية",4,0,0]]},
      {"name":"منحنى التقدم","rows":[["الشهر","المخطط التراكمي %","الفعلي التراكمي %","المتوقع دون إجراء %"],["يناير 2025",0.5,0.5,null],["فبراير 2025",1.9,1.8,null],["مارس 2025",3.8,3.7,null],["أبريل 2025",6,5.9,null],["مايو 2025",8.4,8.2,null],["يونيو 2025",10.9,10.6,null],["يوليو 2025",13.1,12.8,null],["أغسطس 2025",14.9,14.5,null],["سبتمبر 2025",16.3,15.8,null],["أكتوبر 2025",18.1,17.3,null],["نوفمبر 2025",20.2,19.3,null],["ديسمبر 2025",22.8,21.6,null],["يناير 2026",25.9,24.3,null],["فبراير 2026",29.3,27.3,null],["مارس 2026",33.1,30.6,null],["أبريل 2026",37.3,34.2,null],["مايو 2026",41.9,38.2,null],["يونيو 2026",46.9,42.4,null],["يوليو 2026",52.1,46.7,null],["أغسطس 2026",57.5,51.2,null],["سبتمبر 2026",63,55.8,null],["أكتوبر 2026",68.3,60.3,null],["نوفمبر 2026",73.3,64.6,64.6],["ديسمبر 2026",78,null,69.7],["يناير 2027",82.4,null,74.5],["فبراير 2027",86.4,null,79],["مارس 2027",90.1,null,83.1],["أبريل 2027",93.3,null,87.1],["مايو 2027",95.9,null,90.7],["يونيو 2027",97.7,null,93.9],["يوليو 2027",99,null,96.4],["أغسطس 2027",99.8,null,98.2],["سبتمبر 2027",100,null,99.2],["أكتوبر 2027",100,null,99.8],["نوفمبر 2027",100,null,100],["ديسمبر 2027",100,null,100]]},
      {"name":"القيمة المكتسبة","rows":[["الشهر","القيمة المخططة PV","القيمة المكتسبة EV","التكلفة الفعلية AC"],["ديسمبر 2025",44,41.6,42.3],["يناير 2026",49.8,46.7,47.6],["فبراير 2026",56.4,52.5,53.6],["مارس 2026",63.7,58.9,60.3],["أبريل 2026",71.9,66,67.8],["مايو 2026",80.7,73.5,75.7],["يونيو 2026",90.3,81.6,84.3],["يوليو 2026",100.4,90,93.2],["أغسطس 2026",110.8,98.7,102.5],["سبتمبر 2026",121.3,107.4,111.9],["أكتوبر 2026",131.5,116.1,121.2],["نوفمبر 2026",141.2,124.4,130.3]]},
      {"name":"التدفق النقدي","rows":[["الشهر","المستخلص المعتمد","المحصّل","التكلفة الفعلية"],["يونيو 2026",8.1,7.1,8.6],["يوليو 2026",8.4,7.5,8.9],["أغسطس 2026",8.7,8.1,9.3],["سبتمبر 2026",8.7,8.4,9.4],["أكتوبر 2026",8.7,8.7,9.3],["نوفمبر 2026",8.3,8.7,9.1]]},
      {"name":"المراحل","rows":[["المرحلة","التاريخ التعاقدي","الفعلي أو المتوقع","الحالة"],["اكتمال الأساسات","2025-08-31","2025-09-10","مكتمل"],["صب سقف الطابق 12","2026-04-30","2026-05-24","مكتمل"],["اكتمال الهيكل الخرساني","2027-01-31","2027-03-12","متأخر"],["إغلاق الواجهات","2027-06-30","2027-09-11","متأخر"],["تشغيل الأنظمة واختبارها","2027-08-31","2027-10-19","متأخر"],["التسليم الابتدائي","2027-09-30","2027-11-30","متأخر"]]},
      {"name":"المخاطر","rows":[["الخطر","الاحتمال (1-5)","الأثر (1-5)","المسؤول","المعالجة"],["تأخر اعتماد عينات الزجاج من الاستشاري",4,5,"مدير المشروع","اجتماع أسبوعي واعتماد العينات قبل 15 يناير"],["نقص العمالة الفنية للتشطيبات",4,4,"مدير الإنشاء","مقاول باطن ثانٍ للتشطيبات من يناير"],["ارتفاع أسعار الكابلات والنحاس",3,4,"مدير المشتريات","تثبيت سعر الكمية المتبقية مع المورد"],["تأخر توريد المصاعد",2,4,"مدير المشتريات","متابعة المصنع وشحن جزئي"],["تقليص ساعات العمل في الصيف",5,2,"مدير الموقع","وردية ليلية من يونيو إلى سبتمبر"],["رفض المالك أمر التغيير CO-09",2,3,"مدير العقود","تقديم بديلين بسعر أقل"]]},
      {"name":"أوامر التغيير","rows":[["رقم الأمر","الوصف","القيمة (ألف ر.س)","الحالة"],["CO-07","إضافة مظلات مواقف السيارات",1450,"معتمد"],["CO-08","تعديل مخارج الطوارئ في الطابق 12",350,"معتمد"],["CO-09","تغيير مواصفات زجاج الواجهة الجنوبية",2100,"قيد المراجعة"],["CO-10","نقل غرفة الكهرباء الرئيسية",780,"قيد المراجعة"]]},
      {"name":"خيارات المعالجة","rows":[["الخيار","التكلفة الإضافية (مليون ر.س)","التسليم المتوقع","الوصف"],["الاستمرار دون إجراء",0,"2027-11-30","الوتيرة الحالية"],["خطة تدارك التأخير",2.6,"2027-10-19","وردية ثانية للواجهات، ومقاول باطن ثانٍ للتشطيبات، وتقديم تركيب المصاعد"]]}
    ],
    prevData: [
      {"name":"بيانات المشروع","rows":[["البند","القيمة"],["اسم المشروع","برج الواحة السكني"],["المالك","شركة الواحة للتطوير العقاري"],["الموقع","الرياض، حي الملقا"],["قيمة العقد (مليون ر.س)",214],["ميزانية التكلفة (مليون ر.س)",192.6],["تاريخ البدء","2025-01-01"],["تاريخ التسليم التعاقدي","2027-09-30"],["تاريخ البيانات","2026-10-31"],["غرامة التأخير (ألف ر.س في اليوم)",100],["المصاريف غير المباشرة (مليون ر.س في الشهر)",0.95],["المحتجزات من المستخلصات %",10],["ساعات العمل الآمنة",1510000],["الحوادث المضيعة للوقت",0],["عدد الطوابق",24],["الطابق الحالي للهيكل",21]]},
      {"name":"الأعمال","rows":[["الأعمال","الوزن %","المخطط %","الفعلي %"],["أعمال الموقع والأساسات",12,100,100],["الهيكل الخرساني",30,94.5,89.5],["البناء واللياسة",9,66.4,52.9],["الواجهات والزجاج",13,50,30.5],["الأعمال الكهروميكانيكية",22,59.7,53.1],["التشطيبات الداخلية",10,23.2,10.2],["المصاعد والأعمال الخارجية",4,0,0]]},
      {"name":"منحنى التقدم","rows":[["الشهر","المخطط التراكمي %","الفعلي التراكمي %","المتوقع دون إجراء %"],["يناير 2025",0.5,0.5,null],["فبراير 2025",1.9,1.8,null],["مارس 2025",3.8,3.7,null],["أبريل 2025",6,5.9,null],["مايو 2025",8.4,8.2,null],["يونيو 2025",10.9,10.6,null],["يوليو 2025",13.1,12.8,null],["أغسطس 2025",14.9,14.5,null],["سبتمبر 2025",16.3,15.8,null],["أكتوبر 2025",18.1,17.3,null],["نوفمبر 2025",20.2,19.3,null],["ديسمبر 2025",22.8,21.6,null],["يناير 2026",25.9,24.3,null],["فبراير 2026",29.3,27.3,null],["مارس 2026",33.1,30.6,null],["أبريل 2026",37.3,34.2,null],["مايو 2026",41.9,38.2,null],["يونيو 2026",46.9,42.4,null],["يوليو 2026",52.1,46.7,null],["أغسطس 2026",57.5,51.2,null],["سبتمبر 2026",63,55.8,null],["أكتوبر 2026",68.3,60.3,60.3],["نوفمبر 2026",73.3,null,65.5],["ديسمبر 2026",78,null,70.6],["يناير 2027",82.4,null,75.3],["فبراير 2027",86.4,null,79.8],["مارس 2027",90.1,null,83.9],["أبريل 2027",93.3,null,87.8],["مايو 2027",95.9,null,91.4],["يونيو 2027",97.7,null,94.4],["يوليو 2027",99,null,96.8],["أغسطس 2027",99.8,null,98.4],["سبتمبر 2027",100,null,99.4],["أكتوبر 2027",100,null,99.9],["نوفمبر 2027",100,null,100],["ديسمبر 2027",100,null,100]]},
      {"name":"القيمة المكتسبة","rows":[["الشهر","القيمة المخططة PV","القيمة المكتسبة EV","التكلفة الفعلية AC"],["ديسمبر 2025",44,41.6,42.3],["يناير 2026",49.8,46.7,47.7],["فبراير 2026",56.4,52.5,53.7],["مارس 2026",63.7,58.9,60.4],["أبريل 2026",71.9,66,67.9],["مايو 2026",80.7,73.5,75.9],["يونيو 2026",90.3,81.6,84.4],["يوليو 2026",100.4,90,93.4],["أغسطس 2026",110.8,98.7,102.7],["سبتمبر 2026",121.3,107.4,112.1],["أكتوبر 2026",131.5,116.1,121.6]]},
      {"name":"التدفق النقدي","rows":[["الشهر","المستخلص المعتمد","المحصّل","التكلفة الفعلية"],["مايو 2026",7.5,6.4,8],["يونيو 2026",8.1,7.1,8.5],["يوليو 2026",8.4,7.5,9],["أغسطس 2026",8.7,8.1,9.3],["سبتمبر 2026",8.7,8.4,9.4],["أكتوبر 2026",8.7,8.7,9.5]]},
      {"name":"المراحل","rows":[["المرحلة","التاريخ التعاقدي","الفعلي أو المتوقع","الحالة"],["اكتمال الأساسات","2025-08-31","2025-09-10","مكتمل"],["صب سقف الطابق 12","2026-04-30","2026-05-24","مكتمل"],["اكتمال الهيكل الخرساني","2027-01-31","2027-03-09","متأخر"],["إغلاق الواجهات","2027-06-30","2027-09-03","متأخر"],["تشغيل الأنظمة واختبارها","2027-08-31","2027-10-15","متأخر"],["التسليم الابتدائي","2027-09-30","2027-11-19","متأخر"]]},
      {"name":"المخاطر","rows":[["الخطر","الاحتمال (1-5)","الأثر (1-5)","المسؤول","المعالجة"],["تأخر اعتماد عينات الزجاج من الاستشاري",4,4,"مدير المشروع","متابعة الاستشاري"],["نقص العمالة الفنية للتشطيبات",3,4,"مدير الإنشاء","طلب عمالة إضافية من المقاول"],["ارتفاع أسعار الكابلات والنحاس",3,4,"مدير المشتريات","تثبيت سعر الكمية المتبقية مع المورد"],["تأخر توريد المصاعد",2,4,"مدير المشتريات","متابعة المصنع وشحن جزئي"],["تقليص ساعات العمل في الصيف",5,2,"مدير الموقع","وردية ليلية من يونيو إلى سبتمبر"]]},
      {"name":"أوامر التغيير","rows":[["رقم الأمر","الوصف","القيمة (ألف ر.س)","الحالة"],["CO-07","إضافة مظلات مواقف السيارات",1450,"معتمد"],["CO-08","تعديل مخارج الطوارئ في الطابق 12",350,"معتمد"],["CO-09","تغيير مواصفات زجاج الواجهة الجنوبية",2100,"قيد المراجعة"]]},
      {"name":"خيارات المعالجة","rows":[["الخيار","التكلفة الإضافية (مليون ر.س)","التسليم المتوقع","الوصف"],["الاستمرار دون إجراء",0,"2027-11-19","الوتيرة الحالية"],["خطة تدارك التأخير",2.6,"2027-10-15","وردية ثانية للواجهات، ومقاول باطن ثانٍ للتشطيبات، وتقديم تركيب المصاعد"]]}
    ],
    // the same fictional workbook in English, used when the sample file is attached to an English deck
    // the same fictional workbook in English, used when the sample file is attached to an English deck
    dataEn: [
      {"name":"Project data","rows":[["Item","Value"],["Project name","Al-Waha Residential Tower"],["Owner","Al-Waha Real Estate Development"],["Location","Riyadh, Al-Malqa"],["Contract value (SAR m)",214],["Cost budget BAC (SAR m)",192.6],["Start date","2025-01-01"],["Contract completion","2027-09-30"],["Data date","2026-11-30"],["Delay penalty (SAR k per day)",100],["Site overheads (SAR m per month)",0.95],["Retention %",10],["Safe man-hours",1640000],["Lost-time injuries",0],["Floors",24],["Current floor",22]]},
      {"name":"Disciplines","rows":[["Disciplines","Weight %","Planned %","Actual %"],["Site works and foundations",12,100,100],["Concrete structure",30,97.5,93.4],["Blockwork and plaster",9,74.1,59.9],["Facade and glazing",13,59.3,37],["MEP works",22,66,59.1],["Interior finishes",10,31.6,14.2],["Lifts and external works",4,0,0]]},
      {"name":"S-curve","rows":[["Month","Planned cumulative %","Actual cumulative %","Forecast, no action %"],["Jan 2025",0.5,0.5,null],["Feb 2025",1.9,1.8,null],["Mar 2025",3.8,3.7,null],["Apr 2025",6,5.9,null],["May 2025",8.4,8.2,null],["Jun 2025",10.9,10.6,null],["Jul 2025",13.1,12.8,null],["Aug 2025",14.9,14.5,null],["Sep 2025",16.3,15.8,null],["Oct 2025",18.1,17.3,null],["Nov 2025",20.2,19.3,null],["Dec 2025",22.8,21.6,null],["Jan 2026",25.9,24.3,null],["Feb 2026",29.3,27.3,null],["Mar 2026",33.1,30.6,null],["Apr 2026",37.3,34.2,null],["May 2026",41.9,38.2,null],["Jun 2026",46.9,42.4,null],["Jul 2026",52.1,46.7,null],["Aug 2026",57.5,51.2,null],["Sep 2026",63,55.8,null],["Oct 2026",68.3,60.3,null],["Nov 2026",73.3,64.6,64.6],["Dec 2026",78,null,69.7],["Jan 2027",82.4,null,74.5],["Feb 2027",86.4,null,79],["Mar 2027",90.1,null,83.1],["Apr 2027",93.3,null,87.1],["May 2027",95.9,null,90.7],["Jun 2027",97.7,null,93.9],["Jul 2027",99,null,96.4],["Aug 2027",99.8,null,98.2],["Sep 2027",100,null,99.2],["Oct 2027",100,null,99.8],["Nov 2027",100,null,100],["Dec 2027",100,null,100]]},
      {"name":"Earned value","rows":[["Month","Planned value PV","Earned value EV","Actual cost AC"],["Dec 2025",44,41.6,42.3],["Jan 2026",49.8,46.7,47.6],["Feb 2026",56.4,52.5,53.6],["Mar 2026",63.7,58.9,60.3],["Apr 2026",71.9,66,67.8],["May 2026",80.7,73.5,75.7],["Jun 2026",90.3,81.6,84.3],["Jul 2026",100.4,90,93.2],["Aug 2026",110.8,98.7,102.5],["Sep 2026",121.3,107.4,111.9],["Oct 2026",131.5,116.1,121.2],["Nov 2026",141.2,124.4,130.3]]},
      {"name":"Cash flow","rows":[["Month","Certified","Received","Actual cost"],["Jun 2026",8.1,7.1,8.6],["Jul 2026",8.4,7.5,8.9],["Aug 2026",8.7,8.1,9.3],["Sep 2026",8.7,8.4,9.4],["Oct 2026",8.7,8.7,9.3],["Nov 2026",8.3,8.7,9.1]]},
      {"name":"Milestones","rows":[["Milestone","Contract date","Actual or forecast","Status"],["Foundations complete","2025-08-31","2025-09-10","Done"],["Floor 12 slab cast","2026-04-30","2026-05-24","Done"],["Concrete structure complete","2027-01-31","2027-03-12","Late"],["Facade closed","2027-06-30","2027-09-11","Late"],["Systems commissioned","2027-08-31","2027-10-19","Late"],["Practical completion","2027-09-30","2027-11-30","Late"]]},
      {"name":"Risks","rows":[["Risk","Probability (1-5)","Impact (1-5)","Owner","Response"],["Consultant slow to approve glazing samples",4,5,"Project manager","Weekly meeting; samples approved by 15 January"],["Shortage of skilled finishing labour",4,4,"Construction manager","Second finishing subcontractor from January"],["Cable and copper prices rising",3,4,"Procurement manager","Fix the price of the remaining quantity with the supplier"],["Late lift delivery",2,4,"Procurement manager","Factory follow-up and part shipment"],["Shorter working hours in summer",5,2,"Site manager","Night shift from June to September"],["Owner rejects change order CO-09",2,3,"Contracts manager","Offer two cheaper alternatives"]]},
      {"name":"Change orders","rows":[["Order no.","Description","Value (SAR k)","Status"],["CO-07","Car park shades added",1450,"Approved"],["CO-08","Emergency exits changed on floor 12",350,"Approved"],["CO-09","South facade glazing specification changed",2100,"Under review"],["CO-10","Main electrical room relocated",780,"Under review"]]},
      {"name":"Recovery options","rows":[["Option","Extra cost (SAR m)","Forecast handover","Description"],["Carry on as now",0,"2027-11-30","Current pace"],["Recovery plan",2.6,"2027-10-19","Second facade shift, a second finishing subcontractor, and lifts installed earlier"]]}
    ],
    prevDataEn: [
      {"name":"Project data","rows":[["Item","Value"],["Project name","Al-Waha Residential Tower"],["Owner","Al-Waha Real Estate Development"],["Location","Riyadh, Al-Malqa"],["Contract value (SAR m)",214],["Cost budget BAC (SAR m)",192.6],["Start date","2025-01-01"],["Contract completion","2027-09-30"],["Data date","2026-10-31"],["Delay penalty (SAR k per day)",100],["Site overheads (SAR m per month)",0.95],["Retention %",10],["Safe man-hours",1510000],["Lost-time injuries",0],["Floors",24],["Current floor",21]]},
      {"name":"Disciplines","rows":[["Disciplines","Weight %","Planned %","Actual %"],["Site works and foundations",12,100,100],["Concrete structure",30,94.5,89.5],["Blockwork and plaster",9,66.4,52.9],["Facade and glazing",13,50,30.5],["MEP works",22,59.7,53.1],["Interior finishes",10,23.2,10.2],["Lifts and external works",4,0,0]]},
      {"name":"S-curve","rows":[["Month","Planned cumulative %","Actual cumulative %","Forecast, no action %"],["Jan 2025",0.5,0.5,null],["Feb 2025",1.9,1.8,null],["Mar 2025",3.8,3.7,null],["Apr 2025",6,5.9,null],["May 2025",8.4,8.2,null],["Jun 2025",10.9,10.6,null],["Jul 2025",13.1,12.8,null],["Aug 2025",14.9,14.5,null],["Sep 2025",16.3,15.8,null],["Oct 2025",18.1,17.3,null],["Nov 2025",20.2,19.3,null],["Dec 2025",22.8,21.6,null],["Jan 2026",25.9,24.3,null],["Feb 2026",29.3,27.3,null],["Mar 2026",33.1,30.6,null],["Apr 2026",37.3,34.2,null],["May 2026",41.9,38.2,null],["Jun 2026",46.9,42.4,null],["Jul 2026",52.1,46.7,null],["Aug 2026",57.5,51.2,null],["Sep 2026",63,55.8,null],["Oct 2026",68.3,60.3,60.3],["Nov 2026",73.3,null,65.5],["Dec 2026",78,null,70.6],["Jan 2027",82.4,null,75.3],["Feb 2027",86.4,null,79.8],["Mar 2027",90.1,null,83.9],["Apr 2027",93.3,null,87.8],["May 2027",95.9,null,91.4],["Jun 2027",97.7,null,94.4],["Jul 2027",99,null,96.8],["Aug 2027",99.8,null,98.4],["Sep 2027",100,null,99.4],["Oct 2027",100,null,99.9],["Nov 2027",100,null,100],["Dec 2027",100,null,100]]},
      {"name":"Earned value","rows":[["Month","Planned value PV","Earned value EV","Actual cost AC"],["Dec 2025",44,41.6,42.3],["Jan 2026",49.8,46.7,47.7],["Feb 2026",56.4,52.5,53.7],["Mar 2026",63.7,58.9,60.4],["Apr 2026",71.9,66,67.9],["May 2026",80.7,73.5,75.9],["Jun 2026",90.3,81.6,84.4],["Jul 2026",100.4,90,93.4],["Aug 2026",110.8,98.7,102.7],["Sep 2026",121.3,107.4,112.1],["Oct 2026",131.5,116.1,121.6]]},
      {"name":"Cash flow","rows":[["Month","Certified","Received","Actual cost"],["May 2026",7.5,6.4,8],["Jun 2026",8.1,7.1,8.5],["Jul 2026",8.4,7.5,9],["Aug 2026",8.7,8.1,9.3],["Sep 2026",8.7,8.4,9.4],["Oct 2026",8.7,8.7,9.5]]},
      {"name":"Milestones","rows":[["Milestone","Contract date","Actual or forecast","Status"],["Foundations complete","2025-08-31","2025-09-10","Done"],["Floor 12 slab cast","2026-04-30","2026-05-24","Done"],["Concrete structure complete","2027-01-31","2027-03-09","Late"],["Facade closed","2027-06-30","2027-09-03","Late"],["Systems commissioned","2027-08-31","2027-10-15","Late"],["Practical completion","2027-09-30","2027-11-19","Late"]]},
      {"name":"Risks","rows":[["Risk","Probability (1-5)","Impact (1-5)","Owner","Response"],["Consultant slow to approve glazing samples",4,4,"Project manager","Follow up with the consultant"],["Shortage of skilled finishing labour",3,4,"Construction manager","Ask the subcontractor for more labour"],["Cable and copper prices rising",3,4,"Procurement manager","Fix the price of the remaining quantity with the supplier"],["Late lift delivery",2,4,"Procurement manager","Factory follow-up and part shipment"],["Shorter working hours in summer",5,2,"Site manager","Night shift from June to September"]]},
      {"name":"Change orders","rows":[["Order no.","Description","Value (SAR k)","Status"],["CO-07","Car park shades added",1450,"Approved"],["CO-08","Emergency exits changed on floor 12",350,"Approved"],["CO-09","South facade glazing specification changed",2100,"Under review"]]},
      {"name":"Recovery options","rows":[["Option","Extra cost (SAR m)","Forecast handover","Description"],["Carry on as now",0,"2027-11-19","Current pace"],["Recovery plan",2.6,"2027-10-15","Second facade shift, a second finishing subcontractor, and lifts installed earlier"]]}
    ],
    notesEn: [
      '# Al-Waha Residential Tower: monthly status report',
      'December 2026 — for the projects committee',
      '',
      '## Decision needed from the committee',
      '> We ask the committee to approve the recovery plan: it costs SAR 2.6 m and cuts the forecast delay from 61 to 19 days',
      '- Approve the recovery plan at SAR 2.6 m',
      '- Request a 21-day extension for the late glazing samples',
      '- Decide on change order CO-09 by 20 January 2027',
      '',
      '## Causes of the delay',
      '- The consultant took 10 weeks to approve the glazing samples, so the facade is 2.4 months late',
      '- Shortage of skilled finishing labour since August 2026',
      '- The structure slipped 1.3 months for lack of rebar in June 2026',
      '',
      '## Next steps',
      '- Approve the recovery plan | Projects committee | 24 Dec 2026',
      '- Start the second facade shift | Construction manager | 5 Jan 2027',
      '- Submit the extension request | Contracts manager | 10 Jan 2027',
      '- Approve the glazing samples | Consultant | 15 Jan 2027'
    ].join('\n') },
    // the notes-only status sample (figures typed in the notes, no data file): kept as the regression fixture for the notes path
    statusLegacy: { company: 'شركة الرواسي للمقاولات', lang: 'ar',
      // the earlier three-sheet sample workbook (progress, spend, change orders): fixture for the generic data-sheet path
      data: [        {"name": "التقدم الشهري", "rows": [["الشهر", "المخطط %", "الفعلي %"], ["يوليو 2026", 46, 45], ["أغسطس 2026", 51, 49], ["سبتمبر 2026", 56, 53], ["أكتوبر 2026", 61, 57], ["نوفمبر 2026", 66, 61], ["ديسمبر 2026", 70, 64]]},
        {"name": "الصرف الشهري", "rows": [["الشهر", "المخطط (مليون ر.س)", "الفعلي (مليون ر.س)"], ["يوليو 2026", 13.5, 13.1], ["أغسطس 2026", 14, 13.4], ["سبتمبر 2026", 14.5, 12.6], ["أكتوبر 2026", 15, 13.2], ["نوفمبر 2026", 15.5, 12.4], ["ديسمبر 2026", 16, 14.3]]},
        {"name": "أوامر التغيير", "rows": [["رقم الأمر", "الوصف", "القيمة (ألف ر.س)", "الحالة"], ["CO-07", "إضافة مظلات مواقف السيارات", 1450, "معتمد"], ["CO-08", "تعديل مخارج الطوارئ في الطابق 12", 320, "معتمد"], ["CO-09", "تغيير مواصفات زجاج الواجهة الجنوبية", 2100, "قيد المراجعة"], ["CO-10", "نقل غرفة الكهرباء الرئيسية", 780, "قيد المراجعة"]]}],
      notes: [
      '# تقرير حالة مشروع برج الواحة',
      'الربع الرابع 2026 — مقدَّم إلى لجنة المشاريع',
      '',
      '## ملخص تنفيذي',
      '> الهيكل يتقدم والسلامة ممتازة، والواجهات هي الخطر الأول على موعد التسليم',
      '- اكتمل الهيكل الخرساني حتى الطابق 18 من أصل 24 طابقاً',
      '- تأخر توريد الواجهات الزجاجية 3 أسابيع بسبب اعتماد العينات, ونعمل مع الاستشاري والمورد على خطة تعويض تشمل وردية ثانية في الموقع وتقديم أعمال التكييف في الطوابق السفلى حتى لا يتأثر موعد التسليم',
      '- لا حوادث مضيعة للوقت منذ بداية الربع',
      '- التدفق النقدي ضمن الحدود المعتمدة',
      '',
      '## مؤشرات الأداء',
      '- نسبة الإنجاز الفعلية: 64%',
      '- نسبة الإنجاز المخططة: 70%',
      '- المصروف حتى تاريخه: 182 مليون ر.س — 41% من قيمة العقد',
      '- ساعات العمل الآمنة: 1.2 مليون ساعة — بلا حوادث مضيعة للوقت',
      '',
      '## الإنجاز حسب الأعمال',
      '- الأعمال الإنشائية: 78%',
      '- الأعمال الكهروميكانيكية: 41%',
      '- الواجهات: 22%',
      '- التشطيبات الداخلية: 15%',
      '- الأعمال الخارجية: 9%',
      '',
      '## المراحل الرئيسية',
      '- مارس 2026: اكتمال الأساسات — مكتمل',
      '- يونيو 2026: صب سقف الطابق 10 — مكتمل',
      '- نوفمبر 2026: صب سقف الطابق 18 — مكتمل',
      '- فبراير 2027: اكتمال الهيكل الخرساني',
      '- مايو 2027: تركيب الواجهات',
      '- سبتمبر 2027: التسليم الابتدائي',
      '',
      '## المخاطر والمعالجات',
      '> ثلاثة مخاطر تهدد الموعد والتكلفة، ولكل منها معالجة جارية',
      '- تأخر اعتماد عينات الواجهات: اجتماع أسبوعي مع الاستشاري ومورد بديل جاهز',
      '- ارتفاع أسعار حديد التسليح: تثبيت سعر الكمية المتبقية مع المورد قبل نهاية الشهر',
      '- نقص العمالة الفنية: التعاقد مع مقاول باطن ثانٍ للتشطيبات',
      '',
      '## الخطوات التالية',
      '> أربعة إجراءات تحمي موعد التسليم في سبتمبر 2027',
      '- اعتماد عينات الواجهات | الاستشاري | 15 يناير 2027',
      '- رفع طلب تمديد للمرحلة الثالثة مع المبررات الفنية | مدير المشروع | 20 يناير 2027',
      '- بدء أعمال التكييف في الطوابق من 1 إلى 6 | مقاول الأعمال الكهروميكانيكية | 5 يناير 2027',
      '- عرض خطة التعويض على المالك | مدير المشروع | الاجتماع القادم'
    ].join('\n') },
    proposal: { company: 'مكتب أفق للاستشارات الهندسية', lang: 'ar', notes: [
      '# عرض خدمات إدارة المشاريع',
      'مقدَّم إلى شركة نماء للتطوير العقاري — مجمع الياسمين السكني',
      '',
      '## فهمنا للمشروع',
      '### التحدي',
      '- 3 مشاريع متزامنة بلا جدول زمني موحّد',
      '- تقارير شهرية يدوية تستغرق 5 أيام من فريق التخطيط',
      '- صعوبة متابعة مطالبات المقاولين وأوامر التغيير',
      '### أهداف العميل',
      '- رؤية موحدة لحالة المشاريع الثلاثة كل أسبوع',
      '- تقليل زمن إعداد التقارير',
      '- ضبط التكاليف ضمن الميزانية المعتمدة',
      '',
      '## الحل المقترح',
      '### نطاق العمل',
      '- جدول زمني رئيسي على Primavera P6 لكل مشروع',
      '- لوحة متابعة أسبوعية في Power BI',
      '- مراجعة المطالبات وأوامر التغيير',
      '- تدريب فريق العميل على الأدوات',
      '### منهجية التنفيذ',
      '- التشخيص: مراجعة الوثائق والعقود خلال أسبوعين',
      '- البناء: إعداد الجداول ولوحات المتابعة',
      '- التشغيل: إدارة دورة التقارير الأسبوعية',
      '- التسليم: نقل المعرفة إلى فريق العميل',
      '### الجدول الزمني',
      '- الأسبوع 1: اجتماع الانطلاق وجمع البيانات',
      '- الأسبوع 3: اعتماد الجداول الرئيسية',
      '- الأسبوع 6: إطلاق لوحة المتابعة',
      '- الأسبوع 12: تسليم التقرير الختامي',
      '',
      '## القيمة والاستثمار',
      '### النتائج المتوقعة',
      '- تقليل زمن إعداد التقارير: 80%',
      '- مدة الإطلاق: 6 أسابيع',
      '- المشاريع المغطاة: 3',
      '### الاستثمار',
      '- أتعاب شهرية قدرها 85 ألف ر.س لمدة 12 شهراً, وتشمل فريقاً من 3 مختصين',
      '- الدفع شهرياً بعد اعتماد تقرير الشهر',
      '- العرض ساري لمدة 30 يوماً من تاريخه',
      '',
      '## لماذا نحن',
      '- خبرة 12 عاماً في المشاريع السكنية والتجارية في المملكة',
      '- أكثر من 40 مشروعاً أُديرت جداولها بنجاح',
      '- فريق حاصل على شهادتي PMP وPMI-SP',
      '',
      '## الخطوات التالية',
      '- اعتماد العرض وتوقيع العقد',
      '- تحديد منسق من طرف العميل',
      '- اجتماع الانطلاق خلال أسبوع من التوقيع',
      '',
      'للتواصل: info@ofoq.example.test'
    ].join('\n') },
    profile: { company: 'Al-Rawasi Contracting Co.', lang: 'en', notes: [
      '# Al-Rawasi Contracting Co.',
      'Company profile 2027',
      '',
      '## About us',
      '- Saudi general contractor founded in 2009 and based in Riyadh',
      '- We build residential towers, schools and light industrial buildings',
      '- First-grade classification for building works',
      '',
      '## Our services',
      '- Design and build: one contract from concept to handover',
      '- General contracting: civil, structural and finishing works',
      '- MEP works: HVAC, plumbing and electrical by our own team',
      '- Fit-out: offices and retail interiors',
      '',
      '## In numbers',
      '- Projects delivered: 120',
      '- Built-up area: 1.8M m²',
      '- Employees: 650',
      '- Safe man-hours: 4.5M hours',
      '',
      '## Revenue by sector (2026)',
      '- Residential: 46%',
      '- Education: 21%',
      '- Commercial: 18%',
      '- Industrial: 15%',
      '',
      '## Our journey',
      '- 2009: Company founded in Riyadh',
      '- 2013: First high-rise residential tower',
      '- 2017: First-grade classification',
      '- 2021: In-house MEP division launched',
      '- 2025: 100th project delivered',
      '',
      '## Selected projects',
      '- Al-Waha Tower, Riyadh: 24-storey residential tower, under construction',
      '- Al-Yasmin Schools: 3 schools for 2,400 students, delivered in 2024',
      '- Sudair Logistics Park: 4 warehouses on 60,000 m², delivered in 2023',
      '',
      '## Contact us',
      '- info@rawasi.example.test',
      '- Riyadh, Saudi Arabia'
    ].join('\n') },
    briefing: { company: 'شركة الرواسي للمقاولات', lang: 'ar', notes: [
      '# إحاطة: نظام طلبات الفحص الجديد',
      'لفرق المواقع — يبدأ التطبيق 1 فبراير 2027',
      '',
      'الأهداف:',
      '- توحيد طريقة رفع طلبات الفحص في جميع المواقع',
      '- تقليل الطلبات المرفوضة بسبب نقص المرفقات',
      '',
      'ما الذي يتغير:',
      '- يُرفع كل طلب فحص من النظام وليس بالبريد',
      '- المرفقات الإلزامية: المخطط المعتمد وصور الموقع وقائمة التحقق',
      '- يرد الاستشاري خلال 24 ساعة من الرفع',
      '',
      'المطلوب منكم:',
      '- تفعيل حساباتكم قبل نهاية يناير',
      '- حضور جلسة التدريب العملي في موقعكم',
      '- رفع أول طلب فحص من النظام في الأسبوع الأول'
    ].join('\n') }
  };

  ['status', 'statusLegacy'].forEach(function (k) { ['data', 'prevData', 'dataEn', 'prevDataEn'].forEach(function (f) { if (SAMPLES[k] && SAMPLES[k][f]) markSample(SAMPLES[k][f]); }); });
  return { faultySample: faultySample, SAMPLE_NAMES: SAMPLE_NAMES, markSample: markSample, build: build, parse: parse, read: read, isRtl: isRtl, detectLang: detectLang, fixPunct: fixPunct, guardSigns: guardSigns,
    numbersIn: numbersIn, metricOf: metricOf, datasetOf: datasetOf, dataStory: dataStory, causesFrom: causesFrom, dateOf: dateOf, splitLong: splitLong, TYPES: TYPES, LIMITS: LIMITS, SAMPLES: SAMPLES, TEMPLATES: TEMPLATES, LRM: LRM };
});
