/* Meeting to Action engine: pure, no document. It points at lines by written marks (a promise, a day, a decision word); the person confirms each one, and only
   what is confirmed enters the minutes. m = {day (0 Sunday), lines: [{id, who, ar, en, about?}]}; pick = {line: {kind: 'task' | 'choice' | 'open', who, due}} */
(function (root) {
  'use strict';
  var DAYS = [['الأحد', 'sunday'], ['الاثنين', 'monday'], ['الثلاثاء', 'tuesday'], ['الأربعاء', 'wednesday'], ['الخميس', 'thursday'], ['الجمعة', 'friday'], ['السبت', 'saturday']];
  function dueIn(line, day) { // days from the meeting to the day the line names, or null
    var en = line.en.toLowerCase(); if (/\btomorrow\b/.test(en) || /غداً/.test(line.ar)) return 1; if (/\btoday\b/.test(en) || /اليوم/.test(line.ar)) return 0;
    for (var i = 0; i < 7; i++) if (new RegExp('\\b' + DAYS[i][1] + '\\b').test(en) || line.ar.indexOf(DAYS[i][0]) >= 0) return (i - day + 7) % 7 || 7; return null;
  }
  /** Why a line is worth a look, in marks a person can check: promise, choice, open; '' when it has none. */
  function sign(line) {
    var en = ' ' + line.en.toLowerCase(); if (/\?$/.test(line.en) && /who|when|how much|do we/.test(en)) return 'open'; if (/ (we agreed|we decided|agreed|decision|let us go with)/.test(en)) return 'choice'; if (/ (i will|i’ll|please|can you)/.test(en)) return 'task'; return '';
  }
  function suggest(m) { return m.lines.map(function (l) { var k = sign(l); return k ? { line: l.id, kind: k, who: k === 'task' ? l.to || l.who : null, due: k === 'task' ? dueIn(l, m.day) : null } : null; }).filter(Boolean); }
  /** The minutes from what was confirmed: tasks by date with what each still lacks, choices, and questions left open. */
  function minutes(m, picks) {
    var out = { tasks: [], choices: [], open: [], lack: 0 }; m.lines.forEach(function (l) { var p = picks[l.id]; if (!p) return; if (p.kind === 'task') { var t = { line: l.id, who: p.who || null, due: p.due === undefined ? null : p.due }; t.lack = [].concat(t.who ? [] : ['who'], t.due === null ? ['due'] : []); out.lack += t.lack.length; out.tasks.push(t); } if (p.kind === 'choice') out.choices.push(l.id); if (p.kind === 'open') out.open.push(l.id); });
    out.tasks.sort(function (a, b) { return (a.due === null ? 99 : a.due) - (b.due === null ? 99 : b.due); }); return out;
  }
  function byPerson(min) { var o = {}; min.tasks.forEach(function (t) { var k = t.who || ''; (o[k] = o[k] || []).push(t); }); return o; }
  function sample() {
    var L = function (id, who, ar, en, to) { return { id: id, who: who, ar: ar, en: en, to: to }; };
    return { day: 1, people: ['huda', 'majed', 'salem', 'reem'], lines: [
      L('n1', 'huda', 'شكراً لحضوركم. نبدأ بافتتاح الفرع الثاني.', 'Thank you for coming. We start with opening the second branch.'),
      L('n2', 'majed', 'المقاول أنهى الأرضيات، وبقيت الواجهة.', 'The contractor finished the floors; the front is left.'),
      L('n3', 'majed', 'سأرسل صور الواجهة وتكلفتها يوم الخميس.', 'I will send the photos and cost of the front on Thursday.'),
      L('n4', 'huda', 'اتفقنا أن يكون الافتتاح أول الشهر القادم.', 'We agreed to open at the start of next month.'),
      L('n5', 'salem', 'نحتاج موظفين اثنين على الأقل قبل الافتتاح.', 'We need at least two staff before the opening.'),
      L('n6', 'huda', 'ريم، انشري إعلان التوظيف غداً من فضلك.', 'Reem, please post the job advert tomorrow.', 'reem'),
      L('n7', 'reem', 'هل نعلن بالراتب أم نتركه؟ ومن يقابل المتقدمين؟', 'Do we show the salary or leave it out, and who meets the applicants?'),
      L('n8', 'salem', 'المخزون يكفي أسبوعين فقط إذا فتحنا مبكراً.', 'The stock lasts only two weeks if we open early.'),
      L('n9', 'salem', 'سأجهّز طلبية المورد وأرسلها لهدى للموافقة.', 'I will prepare the supplier order and send it to Huda for approval.'),
      L('n10', 'huda', 'قررنا أن يكون عرض الافتتاح خصماً على المشروبات فقط.', 'We decided the opening offer is a discount on drinks only.'),
      L('n11', 'majed', 'سأحجز فني التكييف يوم الأحد لفحص أخير.', 'I will book the air-conditioning technician on Sunday for a last check.'),
      L('n12', 'huda', 'ممتاز. نلتقي الأسبوع القادم.', 'Excellent. We meet next week.')] };
  }
  var api = { suggest: suggest, sign: sign, dueIn: dueIn, minutes: minutes, byPerson: byPerson, sample: sample };
  root.MeetingEngine = api; if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
