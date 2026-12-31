/* The free CV's professions (owner, 2026-12-27): for each, the headings an employer in that field looks for, their order, and questions about the visitor's own work.
   A question holds blanks only the visitor can fill; its sentence appears after they are filled, and nothing here states a figure, a skill or a duty for anyone.
   Every pair is [Arabic, English]. In a sentence:
     {x}            what they wrote (or chose) in blank x
     {n#thing}      a count with its noun in the right form: «زبون واحد»، «زبونين»، «4 زبائن»، «45 زبوناً»، «100 زبون»
     {n~thing}      the same, with «نحو» / “about” from ten up (people estimate)
     <... {x}>      left out while x is empty
     [Serve|Served] English only: work they still do, or work that ended
   Arabic sentences open with a verbal noun («خدمة»، «إعداد»), so they read the same for a man or a woman, for today or for the past. */
(function (root) {
  'use strict';
  // one, two, 3–10, 11–99, hundreds; English: one, many
  var THING = {
    customer: ['زبون واحد', 'زبونين', 'زبائن', 'زبوناً', 'زبون', 'customer', 'customers'],
    riyal: ['ريال واحد', 'ريالين', 'ريالات', 'ريالاً', 'ريال', 'riyal', 'riyals'],
    worth: ['ريال واحد', 'ريالان', 'ريالات', 'ريالاً', 'ريال', 'riyal', 'riyals'],
    sale: ['عملية بيع واحدة', 'عمليتا بيع', 'عمليات بيع', 'عملية بيع', 'عملية بيع', 'sale', 'sales'],
    item: ['صنف واحد', 'صنفين', 'أصناف', 'صنفاً', 'صنف', 'item', 'items'],
    newStaff: ['موظف جديد', 'موظفين جديدين', 'موظفين جدد', 'موظفاً جديداً', 'موظف جديد', 'new employee', 'new employees'],
    staff: ['موظف واحد', 'موظفين اثنين', 'موظفين', 'موظفاً', 'موظف', 'employee', 'employees'],
    boy: ['طالب واحد', 'طالبين', 'طلاب', 'طالباً', 'طالب', 'student', 'students'],
    girl: ['طالبة واحدة', 'طالبتين', 'طالبات', 'طالبة', 'طالبة', 'student', 'students'],
    lesson: ['حصة واحدة', 'حصتين', 'حصص', 'حصة', 'حصة', 'lesson', 'lessons'],
    patient: ['مريض واحد', 'مريضين', 'مرضى', 'مريضاً', 'مريض', 'patient', 'patients'],
    room: ['سرير واحد', 'سريران', 'أسرّة', 'سريراً', 'سرير', 'bed', 'beds'],
    newNurse: ['زميل جديد', 'زميلين جديدين', 'زملاء جدد', 'زميلاً جديداً', 'زميل جديد', 'new nurse', 'new nurses'],
    invoice: ['فاتورة واحدة', 'فاتورتين', 'فواتير', 'فاتورة', 'فاتورة', 'invoice', 'invoices'],
    account: ['حساب بنكي واحد', 'حسابين بنكيين', 'حسابات بنكية', 'حساباً بنكياً', 'حساب بنكي', 'bank account', 'bank accounts'],
    day: ['يوم واحد', 'يومين', 'أيام', 'يوماً', 'يوم', 'day', 'days'],
    year: ['سنة واحدة', 'سنتين', 'سنوات', 'سنة', 'سنة', 'year', 'years'],
    hour: ['ساعة واحدة', 'ساعتان', 'ساعات', 'ساعة', 'ساعة', 'hour', 'hours'],
    time: ['مرة واحدة', 'مرتين', 'مرات', 'مرة', 'مرة', 'time', 'times'],
    order: ['طلب واحد', 'طلبين', 'طلبات', 'طلباً', 'طلب', 'order', 'orders'],
    visitor: ['زائر واحد', 'زائران', 'زوار', 'زائراً', 'زائر', 'visitor', 'visitors'],
    made: ['طلب واحد', 'طلبان', 'طلبات', 'طلباً', 'طلب', 'order', 'orders'],
    record: ['سجل واحد', 'سجلين', 'سجلات', 'سجلاً', 'سجل', 'record', 'records'],
    call: ['مكالمة واحدة', 'مكالمتين', 'مكالمات', 'مكالمة', 'مكالمة', 'call', 'calls'],
    chat: ['محادثة واحدة', 'محادثتين', 'محادثات', 'محادثة', 'محادثة', 'chat', 'chats'],
    call_out: ['زيارة واحدة', 'زيارتان', 'زيارات', 'زيارة', 'زيارة', 'visit', 'visits'],
    device: ['جهاز واحد', 'جهازين', 'أجهزة', 'جهازاً', 'جهاز', 'unit', 'units'],
    camera: ['كاميرا واحدة', 'كاميرتين', 'كاميرات', 'كاميرا', 'كاميرا', 'camera', 'cameras'],
    round: ['جولة واحدة', 'جولتين', 'جولات', 'جولة', 'جولة', 'round', 'rounds'],
    person: ['شخص واحد', 'شخصين', 'أشخاص', 'شخصاً', 'شخص', 'person', 'people']
  };
  var n = function (ar, en, max) { return { type: 'n', label: [ar, en], max: max || 0 }; }, pct = function (ar, en) { return { type: 'n', label: [ar, en], max: 1000, unit: '%' }; };
  var tx = function (ar, en, eg, egEn) { return { type: 't', label: [ar, en], eg: [eg, egEn] }; };
  var pick = function (ar, en, options) { return { type: 'pick', label: [ar, en], options: options }; };
  var WHO = pick('من تدرّس؟', 'Whom do you teach?', [{ id: 'boy', t: ['طلاب', 'Boys'] }, { id: 'girl', t: ['طالبات', 'Girls'] }]);
  // the summary's blanks are the same for all but the graduate
  var SUM = { b: { y: n('كم سنة خبرتك؟', 'Years of experience', 60), f: tx('في ماذا؟', 'In what?', 'بيع الملابس الرجالية', 'menswear retail'), s: tx('ما أكثر شيء تتقنه؟', 'What do you do best?', 'التعامل مع الزبون المتردد', 'helping undecided customers'), w: tx('ما العمل الذي تبحث عنه؟ (اختياري)', 'What job are you looking for? (optional)', 'وظيفة مشرف معرض', 'a showroom supervisor role') }, need: ['y', 'f'],
    t: ['{role} بخبرة {y#year} في {f}.< أبرز ما أتقنه: {s}.>< أبحث عن {w}.>', '{role} with {y#year} of experience in {f}.< Key strength: {s}.>< Looking for {w}.>'] };
  var sum = function (f, fe, s, se, w, we) { var b = {}; for (var id in SUM.b) b[id] = { type: SUM.b[id].type, label: SUM.b[id].label, max: SUM.b[id].max, eg: SUM.b[id].eg }; b.f.eg = [f, fe]; b.s.eg = [s, se]; b.w.eg = [w, we]; return { b: b, need: SUM.need, t: SUM.t }; };
  var HEAD = { summary: ['نبذة', 'Summary'], work: ['الخبرة العملية', 'Work experience'], study: ['المؤهل العلمي', 'Education'], courses: ['الدورات والشهادات', 'Courses and certificates'], skills: ['المهارات', 'Skills'], tongues: ['اللغات', 'Languages'] };
  var heads = function (more) { var h = {}; for (var id in HEAD) h[id] = more && more[id] || HEAD[id]; return h; };

  var PROFESSIONS = [
    { id: 'sales', name: ['بائع أو مبيعات', 'Sales'], line: ['زبائنك، هدف البيع، الصندوق', 'Your customers, target and till'],
      titles: [['بائع', 'Sales Associate'], ['بائعة', 'Sales Associate'], ['مندوب مبيعات', 'Sales Representative'], ['مندوبة مبيعات', 'Sales Representative'], ['مشرف معرض', 'Showroom Supervisor'], ['مشرفة معرض', 'Showroom Supervisor'], ['كاشير', 'Cashier']],
      heads: heads(), order: ['summary', 'work', 'skills', 'study', 'courses', 'tongues'],
      summary: sum('بيع الملابس الرجالية', 'menswear retail', 'مساعدة الزبون المتردد على الاختيار', 'helping undecided customers choose', 'وظيفة مشرف معرض', 'a showroom supervisor role'),
      ask: [
        { id: 'serve', q: ['كم زبوناً تخدم في اليوم تقريباً؟', 'Roughly how many customers do you serve a day?'], b: { n: n('العدد في اليوم', 'Number a day') }, need: ['n'], t: ['خدمة {n~customer} في اليوم.', '[Serve|Served] {n~customer} a day.'] },
        { id: 'target', q: ['هل كان لك هدف بيع؟ كم حققت منه؟', 'Did you have a sales target? How much of it did you reach?'], b: { p: pct('النسبة المحققة', 'Share reached'), y: tx('متى؟', 'When?', '2025', '2025') }, need: ['p', 'y'], low: ['p', 90], t: ['تحقيق {p}% من هدف البيع في {y}.', 'Reached {p}% of the sales target in {y}.'] },
        { id: 'month', q: ['بكم تبيع في الشهر تقريباً؟', 'Roughly how much do you sell a month?'], b: { n: n('المبلغ بالريال', 'Amount in riyals') }, need: ['n'], t: ['بيع ما قيمته {n~worth} في الشهر.', '[Sell|Sold] {n~sar} worth of goods a month.'] },
        { id: 'help', q: ['ماذا تبيع، وتساعد الزبون على الاختيار منه؟', 'What do you sell and help customers choose?'], b: { x: tx('ما تبيعه', 'What you sell', 'الجوالات وملحقاتها', 'phones and accessories') }, need: ['x'], t: ['بيع {x} ومساعدة الزبون على اختيار ما يناسبه.', '[Sell|Sold] {x} and [help|helped] customers choose what suits them.'] },
        { id: 'till', q: ['هل تعمل على الصندوق وتطابقه آخر الوردية؟ كم عملية في اليوم؟', 'Do you run the till and balance it at close? How many sales a day?'], b: { n: n('عدد العمليات في اليوم', 'Sales a day') }, need: ['n'], t: ['العمل على الصندوق ومطابقته آخر الوردية، {n~sale} في اليوم.', '[Run|Ran] the till and [balance|balanced] it at close, with {n~sale} a day.'] },
        { id: 'stock', q: ['هل تشارك في الجرد؟ كم صنفاً؟', 'Do you take part in stock counts? How many items?'], b: { n: n('عدد الأصناف', 'Number of items') }, need: ['n'], t: ['المشاركة في جرد {n~item}.', '[Take|Took] part in stock counts of {n~item}.'] },
        { id: 'train', q: ['هل درّبت موظفين جدداً؟ كم؟', 'Have you trained new employees? How many?'], b: { n: n('العدد', 'Number') }, need: ['n'], t: ['تدريب {n#newStaff}.', 'Trained {n#newStaff}.'] }],
      skills: [['خدمة الزبائن', 'Customer service'], ['نقاط البيع (POS)', 'POS systems'], ['عرض المنتجات', 'Product display'], ['الجرد', 'Stock counts'], ['البيع بالهاتف', 'Phone sales'], ['البيع عبر واتساب', 'WhatsApp sales'], ['معالجة الشكاوى', 'Handling complaints'], ['التفاوض', 'Negotiation'], ['Excel', 'Excel'], ['رخصة قيادة سارية', 'Valid driving licence']],
      courses: [['دورة مهارات البيع', 'Selling skills course'], ['دورة خدمة العملاء', 'Customer service course']] },

    { id: 'teacher', name: ['معلم أو معلمة', 'Teacher'], line: ['طلابك، نتائجهم، رخصتك', 'Your students, their results, your licence'],
      titles: [['معلم', 'Teacher'], ['معلمة', 'Teacher'], ['معلم لغة إنجليزية', 'English Teacher'], ['معلمة لغة إنجليزية', 'English Teacher'], ['معلم رياضيات', 'Mathematics Teacher'], ['معلمة رياضيات', 'Mathematics Teacher'], ['معلمة رياض أطفال', 'Kindergarten Teacher']],
      heads: heads({ work: ['الخبرة التدريسية', 'Teaching experience'], courses: ['الرخصة والدورات', 'Licence and courses'] }), order: ['summary', 'work', 'study', 'courses', 'skills', 'tongues'],
      summary: sum('تدريس الرياضيات للمرحلة المتوسطة', 'teaching middle school mathematics', 'تبسيط الدرس لمن تأخر عن زملائه', 'simplifying lessons for students who fell behind', 'فرصة تدريس في مدرسة أهلية', 'a post in a private school'),
      ask: [
        { id: 'teach', q: ['ماذا تدرّس، ولمن، ولكم طالب؟', 'What do you teach, to whom, and how many?'], b: { x: tx('المادة', 'Subject', 'الرياضيات', 'mathematics'), g: tx('المرحلة أو الصف', 'Stage or grade', 'المرحلة المتوسطة', 'middle school'), who: WHO, n: n('العدد كله', 'Total number') }, need: ['x', 'g', 'who', 'n'], t: ['تدريس {n~who} مادة {x} في {g}.', '[Teach|Taught] {x} in {g} to {n~who}.'] },
        { id: 'better', q: ['ما الذي تحسّن عند طلابك؟ من كم إلى كم؟', 'What improved among your students? From what to what?'], b: { x: tx('ما الذي تحسّن؟', 'What improved?', 'نسبة النجاح', 'the pass rate'), a: pct('من', 'From'), z: pct('إلى', 'To'), y: tx('خلال', 'Over', 'الفصل الأول من 2025', 'the first term of 2025') }, need: ['x', 'a', 'z', 'y'], up: ['a', 'z'], t: ['رفع {x} من {a}% إلى {z}% خلال {y}.', 'Raised {x} from {a}% to {z}% over {y}.'] },
        { id: 'load', q: ['كم حصة تدرّس في الأسبوع؟', 'How many lessons do you teach a week?'], b: { n: n('عدد الحصص', 'Lessons', 60) }, need: ['n'], t: ['تدريس {n#lesson} في الأسبوع.', '[Teach|Taught] {n#lesson} a week.'] },
        { id: 'club', q: ['هل أشرفت على نشاط أو برنامج؟ كم شارك فيه؟', 'Have you run an activity or programme? How many took part?'], b: { x: tx('اسم النشاط', 'Name of the activity', 'نادي الحساب الذهني', 'the mental maths club'), who: WHO, n: n('عدد المشاركين', 'How many took part') }, need: ['x', 'who', 'n'], t: ['الإشراف على {x} بمشاركة {n~who}.', '[Run|Ran] {x} with {n~who}.'] },
        { id: 'tools', q: ['ما المنصات أو الوسائل التي تدرّس بها؟', 'Which platforms or tools do you teach with?'], b: { x: tx('المنصات أو الوسائل', 'Platforms or tools', 'منصة مدرستي وGeoGebra', 'Madrasati and GeoGebra') }, need: ['x'], t: ['استخدام {x} في التدريس.', '[Use|Used] {x} in teaching.'] },
        { id: 'plan', q: ['ما الذي تعدّه بنفسك للدروس؟', 'What do you prepare for lessons yourself?'], b: { x: tx('ما تعدّه', 'What you prepare', 'أوراق العمل والاختبارات القصيرة', 'worksheets and short quizzes') }, need: ['x'], t: ['إعداد {x}.', '[Prepare|Prepared] {x}.'] }],
      skills: [['إدارة الصف', 'Classroom management'], ['التخطيط للدروس', 'Lesson planning'], ['إعداد الاختبارات', 'Writing tests'], ['التعليم عن بعد', 'Online teaching'], ['منصة مدرستي', 'Madrasati platform'], ['Microsoft Teams', 'Microsoft Teams'], ['تحليل نتائج الطلاب', 'Analysing student results'], ['التواصل مع أولياء الأمور', 'Communicating with parents'], ['PowerPoint', 'PowerPoint']],
      courses: [['الرخصة المهنية للمعلمين', 'Professional teaching licence'], ['دورة استراتيجيات التدريس', 'Teaching strategies course']] },

    { id: 'nurse', name: ['ممرض أو ممرضة', 'Nurse'], line: ['القسم، المرضى، التصنيف المهني', 'Your ward, patients, registration'],
      titles: [['ممرض', 'Nurse'], ['ممرضة', 'Nurse'], ['أخصائي تمريض', 'Nursing Specialist'], ['أخصائية تمريض', 'Nursing Specialist'], ['فني تمريض', 'Nursing Technician'], ['فنية تمريض', 'Nursing Technician']],
      heads: heads({ work: ['الخبرة التمريضية', 'Clinical experience'], courses: ['التصنيف المهني والشهادات', 'Registration and certificates'] }), order: ['summary', 'courses', 'work', 'study', 'skills', 'tongues'],
      summary: sum('تمريض أقسام الباطنة', 'medical ward nursing', 'سحب الدم وتركيب الكانيولا', 'blood draws and cannulation', 'وظيفة في قسم الطوارئ', 'a post in an emergency department'),
      ask: [
        { id: 'care', q: ['في أي قسم تعمل، وكم مريضاً ترعى في الوردية؟', 'Which department, and how many patients do you care for per shift?'], b: { x: tx('القسم', 'Department', 'الباطنة', 'medical'), n: n('المرضى في الوردية', 'Patients per shift') }, need: ['x', 'n'], t: ['رعاية {n~patient} في الوردية بقسم {x}.', '[Care|Cared] for {n~patient} per shift in the {x} department.'] },
        { id: 'does', q: ['ما الإجراءات التي تنفذها بنفسك؟', 'Which procedures do you carry out yourself?'], b: { x: tx('الإجراءات', 'Procedures', 'سحب الدم وتركيب الكانيولا وتغيير الضمادات', 'blood draws, cannulation and wound dressing') }, need: ['x'], t: ['تنفيذ إجراءات {x}.', '[Carry|Carried] out {x}.'] },
        { id: 'beds', q: ['كم سريراً في القسم؟', 'How many beds are in the department?'], b: { n: n('عدد الأسرّة', 'Number of beds') }, need: ['n'], t: ['العمل في قسم سعته {n#room}.', '[Work|Worked] in a department of {n#room}.'] },
        { id: 'chart', q: ['أي نظام تسجّل فيه ملاحظات المريض وعلاماته الحيوية؟', 'Which system do you record notes and vital signs in?'], b: { x: tx('اسم النظام', 'Name of the system', 'اكتب اسم النظام في منشأتك', 'the system at your facility') }, need: ['x'], t: ['تسجيل الملاحظات والعلامات الحيوية على نظام {x}.', '[Record|Recorded] notes and vital signs in {x}.'] },
        { id: 'better', q: ['هل شاركت في تحسين شيء في القسم؟ ما النتيجة؟', 'Did you help improve something on the ward? What was the result?'], b: { x: tx('ما الذي شاركت فيه؟', 'What did you take part in?', 'برنامج تقليل سقوط المرضى', 'a programme to reduce patient falls'), r: tx('النتيجة كما قيست', 'The result, as measured', 'انخفاض الحالات من 6 إلى 2 في 2025', 'falls went from 6 to 2 in 2025') }, need: ['x', 'r'], t: ['المشاركة في {x}، والنتيجة: {r}.', 'Took part in {x}; result: {r}.'] },
        { id: 'train', q: ['هل دربت زملاء جدداً في القسم؟ كم؟', 'Have you trained new colleagues on the ward? How many?'], b: { n: n('العدد', 'Number') }, need: ['n'], t: ['تدريب {n#newNurse} في القسم.', 'Trained {n#newNurse} on the ward.'] }],
      skills: [['قياس العلامات الحيوية', 'Vital signs'], ['سحب الدم', 'Blood draws'], ['تركيب الكانيولا', 'Cannulation'], ['إعطاء الأدوية', 'Giving medication'], ['العناية بالجروح', 'Wound care'], ['مكافحة العدوى', 'Infection control'], ['تخطيط القلب', 'ECG'], ['تثقيف المرضى', 'Patient education'], ['التسجيل الإلكتروني للمرضى', 'Electronic patient records']],
      courses: [['تصنيف الهيئة السعودية للتخصصات الصحية', 'Saudi Commission for Health Specialties registration'], ['دعم الحياة الأساسي (BLS)', 'Basic Life Support (BLS)'], ['دعم الحياة المتقدم (ACLS)', 'Advanced Cardiac Life Support (ACLS)']] },

    { id: 'accountant', name: ['محاسب أو محاسبة', 'Accountant'], line: ['الإقفال، الضريبة، النظام', 'Month end, VAT, your system'],
      titles: [['محاسب', 'Accountant'], ['محاسبة', 'Accountant'], ['محاسب عام', 'General Accountant'], ['محاسبة عامة', 'General Accountant'], ['محاسب أول', 'Senior Accountant'], ['محاسبة أولى', 'Senior Accountant'], ['مدخل بيانات مالية', 'Accounts Clerk']],
      heads: heads(), order: ['summary', 'work', 'study', 'courses', 'skills', 'tongues'],
      summary: sum('حسابات شركات المقاولات', 'contracting company accounts', 'التسويات البنكية', 'bank reconciliations', 'وظيفة محاسب أول', 'a senior accountant role'),
      ask: [
        { id: 'inv', q: ['كم فاتورة تراجع وتسجّل في الشهر؟', 'How many invoices do you check and post a month?'], b: { n: n('العدد في الشهر', 'Number a month') }, need: ['n'], t: ['مراجعة وتسجيل {n~invoice} في الشهر.', '[Check|Checked] and [post|posted] {n~invoice} a month.'] },
        { id: 'close', q: ['خلال كم يوم تنهي الإقفال الشهري؟', 'In how many days do you finish the month-end close?'], b: { n: n('عدد الأيام', 'Days', 60) }, need: ['n'], t: ['إنهاء الإقفال الشهري خلال {n#day}.', '[Finish|Finished] the month-end close within {n#day}.'] },
        { id: 'bank', q: ['كم حساباً بنكياً تسوّي كل شهر؟', 'How many bank accounts do you reconcile each month?'], b: { n: n('عدد الحسابات', 'Accounts') }, need: ['n'], t: ['تسوية {n#account} كل شهر.', '[Reconcile|Reconciled] {n#account} every month.'] },
        { id: 'vat', q: ['هل تعدّ إقرار ضريبة القيمة المضافة؟ كل متى؟', 'Do you prepare the VAT return? How often?'], b: { x: pick('كل متى؟', 'How often?', [{ id: 'm', t: ['شهري', 'Monthly'], w: ['الشهري', 'monthly'] }, { id: 'q', t: ['ربع سنوي', 'Quarterly'], w: ['ربع السنوي', 'quarterly'] }]) }, need: ['x'], t: ['إعداد إقرار ضريبة القيمة المضافة {x}.', '[Prepare|Prepared] the {x} VAT return.'] },
        { id: 'system', q: ['أي نظام محاسبي تسجّل فيه القيود وتستخرج منه التقارير؟', 'Which accounting system do you post entries in and take reports from?'], b: { x: tx('اسم النظام', 'Name of the system', 'Odoo', 'Odoo') }, need: ['x'], t: ['تسجيل القيود واستخراج التقارير على نظام {x}.', '[Post|Posted] entries and [take|took] reports in {x}.'] },
        { id: 'found', q: ['هل اكتشفت خطأ أو استرجعت مبلغاً؟ كم؟', 'Did you find an error or recover money? How much?'], b: { x: tx('ما الذي اكتشفته؟', 'What did you find?', 'فواتير مورد مدفوعة مرتين', 'supplier invoices paid twice'), n: n('المبلغ بالريال', 'Amount in riyals') }, need: ['x', 'n'], t: ['اكتشاف {x} واسترجاع {n#riyal}.', 'Found {x} and recovered {n#sar}.'] },
        { id: 'pay', q: ['رواتب كم موظف تعدّ كل شهر؟', 'For how many employees do you prepare payroll each month?'], b: { n: n('عدد الموظفين', 'Employees') }, need: ['n'], t: ['إعداد رواتب {n#staff} كل شهر.', '[Prepare|Prepared] monthly payroll for {n#staff}.'] }],
      skills: [['Excel', 'Excel'], ['القيود اليومية', 'Journal entries'], ['التسويات البنكية', 'Bank reconciliations'], ['ضريبة القيمة المضافة', 'VAT'], ['الفوترة الإلكترونية', 'E-invoicing'], ['القوائم المالية', 'Financial statements'], ['حسابات الموردين', 'Accounts payable'], ['حسابات العملاء', 'Accounts receivable'], ['الرواتب', 'Payroll'], ['Odoo', 'Odoo'], ['SAP', 'SAP'], ['قيود', 'Qoyod']],
      courses: [['عضوية الهيئة السعودية للمراجعين والمحاسبين (SOCPA)', 'Saudi Organization for Chartered and Professional Accountants (SOCPA) membership'], ['دورة ضريبة القيمة المضافة', 'VAT course'], ['دورة Excel للمحاسبين', 'Excel for accountants course']] },

    { id: 'driver', name: ['سائق أو مندوب توصيل', 'Driver'], line: ['طلباتك، مركبتك، سجلك', 'Your orders, vehicle and record'],
      titles: [['سائق', 'Driver'], ['مندوب توصيل', 'Delivery Driver'], ['سائق شاحنة', 'Truck Driver'], ['سائق خاص', 'Private Driver'], ['سائق حافلة', 'Bus Driver']],
      heads: heads({ courses: ['الرخص والدورات', 'Licences and courses'] }), order: ['summary', 'work', 'courses', 'skills', 'study', 'tongues'],
      summary: sum('توصيل طلبات المتاجر', 'delivering shop orders', 'الوصول في الموعد', 'arriving on time', 'وظيفة سائق في شركة توزيع', 'a driving job with a distribution company'),
      ask: [
        { id: 'deliver', q: ['كم طلباً توصّل في اليوم تقريباً؟', 'Roughly how many orders do you deliver a day?'], b: { n: n('العدد في اليوم', 'Number a day') }, need: ['n'], t: ['توصيل {n~order} في اليوم.', '[Deliver|Delivered] {n~order} a day.'] },
        { id: 'drive', q: ['ماذا تقود، وأين؟', 'What do you drive, and where?'], b: { x: tx('المركبة', 'Vehicle', 'شاحنة خفيفة', 'a light truck'), y: tx('المدن أو المناطق', 'Cities or areas', 'الرياض والخرج', 'Riyadh and Al-Kharj') }, need: ['x', 'y'], t: ['قيادة {x} في {y}.', '[Drive|Drove] {x} in {y}.'] },
        { id: 'safe', q: ['كم سنة قدت بلا حوادث؟', 'How many years have you driven without an accident?'], b: { n: n('عدد السنوات', 'Years', 60) }, need: ['n'], t: ['قيادة بلا حوادث لمدة {n#year}.', 'Drove for {n#year} without an accident.'] },
        { id: 'cash', q: ['هل تحصّل المبالغ من العملاء؟ كم في اليوم تقريباً؟', 'Do you collect payments? Roughly how much a day?'], b: { n: n('المبلغ بالريال', 'Amount in riyals') }, need: ['n'], t: ['تحصيل {n~riyal} من العملاء في اليوم وتسليم المبلغ آخر الوردية.', '[Collect|Collected] {n~sar} a day from customers and [hand|handed] it in at the end of the shift.'] },
        { id: 'care', q: ['ما الذي تفحصه في مركبتك بنفسك؟', 'What do you check on your vehicle yourself?'], b: { x: tx('ما تفحصه', 'What you check', 'الزيت والإطارات والمكابح', 'oil, tyres and brakes') }, need: ['x'], t: ['فحص {x} في المركبة بانتظام.', '[Check|Checked] the vehicle’s {x} regularly.'] },
        { id: 'apps', q: ['ما التطبيقات التي تعمل بها؟', 'Which apps do you work with?'], b: { x: tx('التطبيقات', 'Apps', 'خرائط Google وتطبيق الشركة', 'Google Maps and the company app') }, need: ['x'], t: ['استخدام {x} في تنظيم الطلبات والطرق.', '[Use|Used] {x} to plan orders and routes.'] }],
      skills: [['رخصة قيادة سارية', 'Valid driving licence'], ['معرفة الطرق', 'Route knowledge'], ['خرائط Google', 'Google Maps'], ['التعامل مع العملاء', 'Dealing with customers'], ['التحميل والتنزيل', 'Loading and unloading'], ['الالتزام بالمواعيد', 'Punctuality'], ['الصيانة البسيطة', 'Basic vehicle maintenance']],
      courses: [['رخصة قيادة خصوصي', 'Private driving licence'], ['رخصة نقل ثقيل', 'Heavy vehicle licence'], ['دورة القيادة الوقائية', 'Defensive driving course'], ['دورة الإسعافات الأولية', 'First aid course']] },

    { id: 'admin', name: ['إداري أو استقبال', 'Office and reception'], line: ['المواعيد، الملفات، الزوار', 'Appointments, files and visitors'],
      titles: [['مساعد إداري', 'Administrative Assistant'], ['مساعدة إدارية', 'Administrative Assistant'], ['موظف استقبال', 'Receptionist'], ['موظفة استقبال', 'Receptionist'], ['سكرتير', 'Secretary'], ['سكرتيرة', 'Secretary'], ['مدخل بيانات', 'Data Entry Clerk'], ['مدخلة بيانات', 'Data Entry Clerk']],
      heads: heads(), order: ['summary', 'work', 'skills', 'study', 'courses', 'tongues'],
      summary: sum('الأعمال المكتبية والاستقبال', 'office work and reception', 'ترتيب المواعيد والملفات', 'keeping appointments and files in order', 'وظيفة مساعد إداري', 'an administrative assistant role'),
      ask: [
        { id: 'visitors', q: ['كم زائراً أو مراجعاً تستقبل في اليوم تقريباً؟', 'Roughly how many visitors do you receive a day?'], b: { n: n('العدد في اليوم', 'Number a day') }, need: ['n'], t: ['استقبال الزوار وتوجيههم، {n~visitor} في اليوم.', '[Receive|Received] and [direct|directed] {n~visitor} a day.'] },
        { id: 'calls', q: ['كم مكالمة ترد عليها في اليوم تقريباً؟', 'Roughly how many calls do you answer a day?'], b: { n: n('العدد في اليوم', 'Number a day') }, need: ['n'], t: ['الرد على {n~call} في اليوم.', '[Answer|Answered] {n~call} a day.'] },
        { id: 'data', q: ['هل تدخل بيانات؟ أين، وكم سجلاً في اليوم؟', 'Do you enter data? Where, and how many records a day?'], b: { x: tx('البرنامج', 'Program', 'Excel', 'Excel'), n: n('السجلات في اليوم', 'Records a day') }, need: ['x', 'n'], t: ['إدخال {n~record} في اليوم في {x}.', '[Enter|Entered] {n~record} a day in {x}.'] },
        { id: 'write', q: ['ما الذي تكتبه أو تعدّه؟', 'What do you write or prepare?'], b: { x: tx('ما تعدّه', 'What you prepare', 'الخطابات ومحاضر الاجتماعات', 'letters and meeting minutes') }, need: ['x'], t: ['إعداد {x}.', '[Prepare|Prepared] {x}.'] },
        { id: 'diary', q: ['مواعيد من تنظّم؟', 'Whose appointments do you arrange?'], b: { x: tx('الشخص أو القسم', 'Person or department', 'المدير العام', 'the general manager') }, need: ['x'], t: ['تنظيم مواعيد {x}.', '[Arrange|Arranged] appointments for {x}.'] },
        { id: 'files', q: ['ما الذي تحفظه في الأرشيف؟', 'What do you keep on file?'], b: { x: tx('الملفات', 'Files', 'عقود الموظفين وفواتير الموردين', 'staff contracts and supplier invoices') }, need: ['x'], t: ['أرشفة {x}.', '[File|Filed] {x}.'] }],
      skills: [['Word', 'Word'], ['Excel', 'Excel'], ['Outlook', 'Outlook'], ['إدخال البيانات', 'Data entry'], ['الأرشفة', 'Filing'], ['تنظيم المواعيد', 'Scheduling'], ['كتابة الخطابات', 'Business letters'], ['استقبال الزوار', 'Receiving visitors'], ['سرعة الكتابة', 'Fast typing']],
      courses: [['دورة السكرتارية وإدارة المكاتب', 'Secretarial and office management course'], ['دورة Excel', 'Excel course'], ['دورة إدخال البيانات', 'Data entry course']] },

    { id: 'support', name: ['خدمة عملاء', 'Customer service'], line: ['المكالمات، الشكاوى، الرضا', 'Calls, complaints and satisfaction'],
      titles: [['موظف خدمة عملاء', 'Customer Service Representative'], ['موظفة خدمة عملاء', 'Customer Service Representative'], ['موظف مركز اتصال', 'Call Centre Agent'], ['موظفة مركز اتصال', 'Call Centre Agent'], ['مشرف خدمة عملاء', 'Customer Service Supervisor'], ['مشرفة خدمة عملاء', 'Customer Service Supervisor']],
      heads: heads(), order: ['summary', 'work', 'skills', 'study', 'courses', 'tongues'],
      summary: sum('خدمة عملاء المتاجر الإلكترونية', 'customer service for online shops', 'تهدئة العميل وحل مشكلته', 'calming a customer and solving the problem', 'وظيفة مشرف خدمة عملاء', 'a customer service supervisor role'),
      ask: [
        { id: 'calls', q: ['كم مكالمة ترد عليها في اليوم تقريباً؟', 'Roughly how many calls do you answer a day?'], b: { n: n('العدد في اليوم', 'Number a day') }, need: ['n'], t: ['الرد على {n~call} في اليوم.', '[Answer|Answered] {n~call} a day.'] },
        { id: 'chats', q: ['هل ترد كتابةً؟ أين، وكم محادثة في اليوم؟', 'Do you answer in writing? Where, and how many chats a day?'], b: { x: tx('القناة', 'Channel', 'واتساب', 'WhatsApp'), n: n('المحادثات في اليوم', 'Chats a day') }, need: ['x', 'n'], t: ['الرد على {n~chat} في اليوم عبر {x}.', '[Answer|Answered] {n~chat} a day on {x}.'] },
        { id: 'rate', q: ['هل ارتفع رضا العملاء معك؟ من كم إلى كم؟', 'Did customer satisfaction rise with you? From what to what?'], b: { a: pct('من', 'From'), z: pct('إلى', 'To'), y: tx('خلال', 'Over', 'الربع الثاني من 2026', 'the second quarter of 2026') }, need: ['a', 'z', 'y'], up: ['a', 'z'], t: ['رفع رضا العملاء من {a}% إلى {z}% خلال {y}.', 'Raised customer satisfaction from {a}% to {z}% over {y}.'] },
        { id: 'first', q: ['كم من الطلبات تحلّها من أول تواصل؟', 'How many requests do you solve at first contact?'], b: { p: pct('النسبة', 'Share'), y: tx('متى؟', 'When?', '2026', '2026') }, need: ['p', 'y'], t: ['حل {p}% من الطلبات من أول تواصل في {y}.', 'Solved {p}% of requests at first contact in {y}.'] },
        { id: 'complaints', q: ['ما الشكاوى التي تعالجها؟', 'What complaints do you handle?'], b: { x: tx('موضوعها', 'What they are about', 'التوصيل والاسترجاع', 'delivery and returns') }, need: ['x'], t: ['معالجة شكاوى {x} ومتابعتها حتى الحل.', '[Handle|Handled] complaints about {x} and [follow|followed] them through to a solution.'] },
        { id: 'log', q: ['أين تسجّل طلبات العملاء؟', 'Where do you log customer requests?'], b: { x: tx('النظام', 'System', 'نظام الشركة', 'the company system') }, need: ['x'], t: ['تسجيل طلبات العملاء في {x}.', '[Log|Logged] customer requests in {x}.'] },
        { id: 'train', q: ['هل درّبت موظفين جدداً؟ كم؟', 'Have you trained new employees? How many?'], b: { n: n('العدد', 'Number') }, need: ['n'], t: ['تدريب {n#newStaff}.', 'Trained {n#newStaff}.'] }],
      skills: [['الاستماع للعميل', 'Active listening'], ['معالجة الشكاوى', 'Handling complaints'], ['الرد الكتابي', 'Written replies'], ['أنظمة إدارة العملاء (CRM)', 'CRM systems'], ['واتساب للأعمال', 'WhatsApp Business'], ['العمل بنظام الورديات', 'Shift work'], ['Excel', 'Excel']],
      courses: [['دورة خدمة العملاء', 'Customer service course'], ['دورة التعامل مع العميل الغاضب', 'Handling difficult customers course']] },

    { id: 'food', name: ['مطاعم ومقاهٍ', 'Restaurants and cafes'], line: ['أصنافك، طلباتك، النظافة', 'Your dishes, orders and hygiene'],
      titles: [['باريستا', 'Barista'], ['طباخ', 'Cook'], ['طباخة', 'Cook'], ['نادل', 'Waiter'], ['نادلة', 'Waitress'], ['مشرف مطعم', 'Restaurant Supervisor'], ['مشرفة مطعم', 'Restaurant Supervisor']],
      heads: heads(), order: ['summary', 'work', 'skills', 'courses', 'study', 'tongues'],
      summary: sum('تحضير القهوة المختصة', 'speciality coffee', 'السرعة وقت الزحام', 'staying quick at busy hours', 'وظيفة مشرف فرع', 'a branch supervisor role'),
      ask: [
        { id: 'make', q: ['ماذا تحضّر، وكم طلباً في اليوم تقريباً؟', 'What do you prepare, and roughly how many orders a day?'], b: { x: tx('ما تحضّره', 'What you prepare', 'القهوة المختصة', 'speciality coffee'), n: n('الطلبات في اليوم', 'Orders a day') }, need: ['x', 'n'], t: ['تحضير {x}، {n~made} في اليوم.', '[Prepare|Prepared] {x}, {n~made} a day.'] },
        { id: 'serve', q: ['كم زبوناً تخدم في اليوم تقريباً؟', 'Roughly how many customers do you serve a day?'], b: { n: n('العدد في اليوم', 'Number a day') }, need: ['n'], t: ['خدمة {n~customer} في اليوم.', '[Serve|Served] {n~customer} a day.'] },
        { id: 'best', q: ['ما الأصناف التي تتقنها؟', 'Which dishes or drinks are you best at?'], b: { x: tx('الأصناف', 'Dishes or drinks', 'الكبسة والمندي', 'kabsa and mandi') }, need: ['x'], t: ['إعداد {x} من البداية إلى التقديم.', '[Make|Made] {x} from start to serving.'] },
        { id: 'clean', q: ['أين تطبّق اشتراطات سلامة الغذاء في عملك؟', 'Where do you apply food safety rules in your work?'], b: { x: tx('أين؟', 'Where?', 'التخزين والتحضير', 'storage and preparation') }, need: ['x'], t: ['تطبيق اشتراطات سلامة الغذاء في {x}.', '[Apply|Applied] food safety rules in {x}.'] },
        { id: 'till', q: ['هل تعمل على الصندوق وتطابقه آخر الوردية؟ كم عملية في اليوم؟', 'Do you run the till and balance it at close? How many sales a day?'], b: { n: n('عدد العمليات في اليوم', 'Sales a day') }, need: ['n'], t: ['العمل على الصندوق ومطابقته آخر الوردية، {n~sale} في اليوم.', '[Run|Ran] the till and [balance|balanced] it at close, with {n~sale} a day.'] },
        { id: 'open', q: ['هل تفتح الفرع أو تغلقه؟ كم مرة في الأسبوع؟', 'Do you open or close the branch? How many times a week?'], b: { n: n('مرات في الأسبوع', 'Times a week', 60) }, need: ['n'], t: ['مسؤولية فتح الفرع أو إغلاقه {n#time} في الأسبوع.', 'In charge of opening or closing the branch {n#time} a week.'] },
        { id: 'team', q: ['هل تشرف على فريق؟ كم شخصاً؟', 'Do you lead a team? How many people?'], b: { n: n('العدد', 'Number') }, need: ['n'], t: ['الإشراف على {n#staff}.', '[Supervise|Supervised] {n#staff}.'] }],
      skills: [['سلامة الغذاء', 'Food safety'], ['خدمة الزبائن', 'Customer service'], ['العمل وقت الزحام', 'Working at busy hours'], ['نقاط البيع (POS)', 'POS systems'], ['رسم اللاتيه', 'Latte art'], ['الجرد وطلب المواد', 'Stock and ordering'], ['العمل بنظام الورديات', 'Shift work']],
      courses: [['شهادة صحية', 'Health certificate'], ['دورة سلامة الغذاء', 'Food safety course'], ['دورة باريستا', 'Barista course']] },

    { id: 'tech', name: ['فني صيانة', 'Technician'], line: ['الأجهزة، الأعطال، السلامة', 'Equipment, faults and safety'],
      titles: [['فني تكييف', 'Air Conditioning Technician'], ['فني كهرباء', 'Electrician'], ['فني سباكة', 'Plumber'], ['فني صيانة عامة', 'Maintenance Technician'], ['فني جوالات', 'Phone Repair Technician'], ['ميكانيكي سيارات', 'Car Mechanic']],
      heads: heads({ courses: ['الشهادات والدورات', 'Certificates and courses'] }), order: ['summary', 'work', 'skills', 'courses', 'study', 'tongues'],
      summary: sum('صيانة المكيفات', 'air conditioning maintenance', 'معرفة سبب العطل بسرعة', 'finding the cause of a fault quickly', 'وظيفة في شركة صيانة', 'a job with a maintenance company'),
      ask: [
        { id: 'fix', q: ['ماذا تصلح، وكم زيارة في الأسبوع تقريباً؟', 'What do you repair, and roughly how many visits a week?'], b: { x: tx('ما تصلحه', 'What you repair', 'المكيفات المنزلية', 'home air conditioners'), n: n('الزيارات في الأسبوع', 'Visits a week') }, need: ['x', 'n'], t: ['إصلاح {x}، {n~call_out} في الأسبوع.', '[Repair|Repaired] {x}, with {n~call_out} a week.'] },
        { id: 'install', q: ['ماذا تركّب؟', 'What do you install?'], b: { x: tx('ما تركّبه', 'What you install', 'وحدات التكييف المنفصلة', 'split air conditioning units') }, need: ['x'], t: ['تركيب {x} وتشغيلها.', '[Install|Installed] and [start|started] up {x}.'] },
        { id: 'care', q: ['كم جهازاً تصونه صيانة دورية؟', 'How many units do you maintain on a schedule?'], b: { n: n('عدد الأجهزة', 'Number of units') }, need: ['n'], t: ['تنفيذ الصيانة الدورية على {n~device}.', '[Carry|Carried] out planned maintenance on {n~device}.'] },
        { id: 'first', q: ['كم من الأعطال تصلحه من أول زيارة؟', 'How many faults do you fix on the first visit?'], b: { p: pct('النسبة', 'Share'), y: tx('متى؟', 'When?', '2026', '2026') }, need: ['p', 'y'], t: ['إصلاح {p}% من الأعطال من أول زيارة في {y}.', 'Fixed {p}% of faults on the first visit in {y}.'] },
        { id: 'tools', q: ['ما أدوات الفحص التي تعمل بها؟', 'Which testing tools do you work with?'], b: { x: tx('الأدوات', 'Tools', 'مقياس الضغط وجهاز القياس الكهربائي', 'pressure gauges and a multimeter') }, need: ['x'], t: ['استخدام {x} في كشف الأعطال.', '[Use|Used] {x} to find faults.'] },
        { id: 'safety', q: ['في أي عمل تتبع إجراءات السلامة؟', 'For what work do you follow safety rules?'], b: { x: tx('العمل', 'The work', 'العمل على المرتفعات', 'work at height') }, need: ['x'], t: ['اتباع إجراءات السلامة في {x}.', '[Follow|Followed] safety rules for {x}.'] }],
      skills: [['كشف الأعطال', 'Fault finding'], ['قراءة المخططات', 'Reading drawings'], ['الصيانة الوقائية', 'Preventive maintenance'], ['التمديدات الكهربائية', 'Electrical wiring'], ['اللحام', 'Welding'], ['التعامل مع العميل', 'Dealing with customers'], ['رخصة قيادة سارية', 'Valid driving licence']],
      courses: [['شهادة مهنية في التخصص', 'Trade certificate'], ['دورة السلامة المهنية', 'Occupational safety course'], ['دبلوم تبريد وتكييف', 'Refrigeration and air conditioning diploma']] },

    { id: 'guard', name: ['حارس أمن', 'Security guard'], line: ['الموقع، البوابة، البلاغات', 'Site, gate and reports'],
      titles: [['حارس أمن', 'Security Guard'], ['حارسة أمن', 'Security Guard'], ['مشرف أمن', 'Security Supervisor'], ['مشرفة أمن', 'Security Supervisor'], ['موظف مراقبة كاميرات', 'CCTV Operator']],
      heads: heads({ courses: ['التراخيص والدورات', 'Permits and courses'] }), order: ['summary', 'work', 'courses', 'skills', 'study', 'tongues'],
      summary: sum('حراسة المجمعات السكنية', 'guarding residential compounds', 'الهدوء وقت الطوارئ', 'staying calm in an emergency', 'وظيفة مشرف أمن', 'a security supervisor role'),
      ask: [
        { id: 'site', q: ['ماذا تحرس؟', 'What do you guard?'], b: { x: tx('الموقع', 'The site', 'مجمع سكني فيه 200 وحدة', 'a residential compound of 200 units') }, need: ['x'], t: ['حراسة {x}.', '[Guard|Guarded] {x}.'] },
        { id: 'gate', q: ['كم زائراً تسجّل دخوله في اليوم تقريباً؟', 'Roughly how many visitors do you sign in a day?'], b: { n: n('العدد في اليوم', 'Number a day') }, need: ['n'], t: ['التحقق من هويات الزوار وتسجيل دخولهم، {n~visitor} في اليوم.', '[Check|Checked] the identity of {n~visitor} a day and [sign|signed] them in.'] },
        { id: 'cams', q: ['كم كاميرا تراقب؟', 'How many cameras do you monitor?'], b: { n: n('عدد الكاميرات', 'Number of cameras') }, need: ['n'], t: ['مراقبة {n~camera}.', '[Monitor|Monitored] {n~camera}.'] },
        { id: 'round', q: ['كم جولة تفقدية تنفّذ في الوردية؟', 'How many rounds do you make in a shift?'], b: { n: n('عدد الجولات', 'Number of rounds', 60) }, need: ['n'], t: ['تنفيذ {n#round} لتفقد الموقع في كل وردية.', '[Make|Made] {n#round} of the site every shift.'] },
        { id: 'event', q: ['هل تعاملت مع حادثة أو طارئ؟ ماذا كان؟', 'Have you dealt with an incident or emergency? What was it?'], b: { x: tx('ما حدث', 'What happened', 'حريق صغير في المواقف', 'a small fire in the car park') }, need: ['x'], t: ['التعامل مع {x} وإبلاغ الجهات المختصة.', 'Dealt with {x} and alerted the authorities.'] },
        { id: 'report', q: ['أين تكتب تقرير الوردية؟', 'Where do you write the shift report?'], b: { x: tx('أين؟', 'Where?', 'نظام الشركة', 'the company system') }, need: ['x'], t: ['كتابة تقرير الوردية في {x}.', '[Write|Wrote] the shift report in {x}.'] }],
      skills: [['مراقبة الكاميرات', 'CCTV monitoring'], ['ضبط الدخول والخروج', 'Access control'], ['كتابة التقارير', 'Report writing'], ['الإسعافات الأولية', 'First aid'], ['إطفاء الحرائق', 'Fire fighting'], ['التعامل مع الزوار', 'Dealing with visitors'], ['العمل بنظام الورديات', 'Shift work']],
      courses: [['دورة الحراسات الأمنية', 'Security guarding course'], ['دورة الإسعافات الأولية', 'First aid course'], ['دورة مكافحة الحريق', 'Fire fighting course']] },

    { id: 'graduate', name: ['حديث التخرج', 'New graduate'], line: ['دراستك أولاً، ثم التدريب والمشاريع', 'Study first, then training and projects'],
      titles: [['حديث تخرج', 'Recent Graduate'], ['حديثة تخرج', 'Recent Graduate'], ['خريج محاسبة', 'Accounting Graduate'], ['خريجة محاسبة', 'Accounting Graduate'], ['خريج إدارة أعمال', 'Business Administration Graduate'], ['خريجة إدارة أعمال', 'Business Administration Graduate'], ['خريج علوم حاسب', 'Computer Science Graduate'], ['خريجة علوم حاسب', 'Computer Science Graduate']],
      jobTitles: [['متدرب تعاوني', 'Co-op Trainee'], ['متدربة تعاونية', 'Co-op Trainee'], ['مشروع التخرج', 'Graduation project'], ['متطوع', 'Volunteer'], ['متطوعة', 'Volunteer'], ['عمل جزئي', 'Part-time work']],
      heads: heads({ work: ['التدريب والمشاريع والتطوع', 'Training, projects and volunteer experience'] }), order: ['summary', 'study', 'work', 'courses', 'skills', 'tongues'],
      jobName: ['تدريب أو مشروع أو تطوع', 'Training, project or volunteering'], place: ['الجهة أو الجامعة', 'Organisation or university'],
      summary: { b: { f: tx('على ماذا تدربت أو اشتغلت أثناء الدراسة؟', 'What did you train or work on while studying?', 'إعداد التقارير المالية في التدريب التعاوني', 'preparing financial reports during co-op training'), s: tx('ما أكثر شيء تتقنه؟', 'What do you do best?', 'تنظيم البيانات في Excel', 'organising data in Excel'), w: tx('ما العمل الذي تبحث عنه؟', 'What job are you looking for?', 'أول وظيفة في قسم المالية', 'a first role in a finance team') }, need: ['f', 'w'], t: ['{role}. تدربت على {f}.< أبرز ما أتقنه: {s}.> أبحث عن {w}.', '{role} with training in {f}.< Key strength: {s}.> Looking for {w}.'] },
      ask: [
        { id: 'task', q: ['ما المهمة التي تكررت عليك؟ كم مرة في الأسبوع؟', 'Which task did you do most often? How many times a week?'], b: { x: tx('المهمة', 'The task', 'إدخال فواتير الموردين في النظام', 'entered supplier invoices into the system'), n: n('كم مرة في الأسبوع؟', 'Times a week') }, need: ['x', 'n'], t: ['{x}، {n~time} في الأسبوع.', '{x}, {n~time} a week.'] },
        { id: 'built', q: ['ماذا بنيت أو درست في المشروع؟ وما نتيجته؟', 'What did the project build or study? What was the result?'], b: { x: tx('ماذا بنيت أو درست؟', 'What was it?', 'بناء تطبيق لحجز مواعيد المكتبة', 'built an app for booking library slots'), r: tx('النتيجة', 'The result', 'جرّبه 40 طالباً لمدة شهر', '40 students tried it for a month') }, need: ['x', 'r'], t: ['{x}، والنتيجة: {r}.', '{x}; result: {r}.'] },
        { id: 'team', q: ['كم شخصاً كان الفريق؟ وما كان دورك؟', 'How many were in the team? What was your part?'], b: { x: tx('دورك', 'Your part', 'كتابة التقرير وعرضه', 'wrote and presented the report'), n: n('عدد الفريق', 'Team size') }, need: ['x', 'n'], t: ['{x} ضمن فريق من {n#person}.', '{x} in a team of {n#person}.'] },
        { id: 'hours', q: ['كم ساعة تطوعت؟ وفي ماذا؟', 'How many hours did you volunteer? Doing what?'], b: { n: n('عدد الساعات', 'Hours'), x: tx('في ماذا؟', 'Doing what?', 'تنظيم حملة التبرع بالدم', 'organising a blood donation drive') }, need: ['n', 'x'], t: ['{n#hour} من التطوع في {x}.', 'Volunteered {n#hour} {x}.'] },
        { id: 'tools', q: ['ما الأدوات أو البرامج التي استخدمتها؟', 'Which tools or software did you use?'], b: { x: tx('الأدوات', 'Tools', 'Excel وPower BI', 'Excel and Power BI') }, need: ['x'], t: ['استخدام {x}.', 'Used {x}.'] }],
      skills: [['Excel', 'Excel'], ['Word', 'Word'], ['PowerPoint', 'PowerPoint'], ['كتابة التقارير', 'Report writing'], ['العرض والإلقاء', 'Presenting'], ['البحث وجمع المعلومات', 'Research'], ['العمل ضمن فريق', 'Teamwork'], ['تنظيم الوقت', 'Time management'], ['إدخال البيانات', 'Data entry']],
      courses: [['دورة Excel', 'Excel course'], ['اختبار STEP', 'STEP English test'], ['اختبار IELTS', 'IELTS']] },

    { id: 'other', name: ['مهنة أخرى', 'Another job'], line: ['أسئلة تصلح لأي عمل', 'Questions that fit any job'],
      titles: [], heads: heads(), order: ['summary', 'work', 'skills', 'study', 'courses', 'tongues'],
      summary: sum('مجال عملك', 'your field', 'أكثر ما يُطلب منك', 'what people ask you for most', 'المسمى الذي تريده', 'the title you want'),
      ask: [
        { id: 'main', q: ['ما أكثر شيء تفعله؟ كم مرة في اليوم؟', 'What do you do most? How many times a day?'], b: { x: tx('العمل', 'The work', 'استقبال المراجعين وتوجيههم', 'greeted visitors and directed them'), n: n('كم مرة في اليوم؟', 'Times a day') }, need: ['x', 'n'], t: ['{x}، {n~time} في اليوم.', '{x}, {n~time} a day.'] },
        { id: 'better', q: ['ما الذي تحسّن بسببك؟ من كم إلى كم؟', 'What got better because of you? From what to what?'], b: { x: tx('ما الذي تحسّن؟', 'What got better?', 'وقت الرد على الطلبات', 'the time to answer requests'), a: tx('كان', 'It was', 'يومين', 'two days'), z: tx('صار', 'It became', '4 ساعات', '4 hours') }, need: ['x', 'a', 'z'], t: ['تحسين {x} من {a} إلى {z}.', 'Improved {x} from {a} to {z}.'] },
        { id: 'charge', q: ['ما الذي كنت مسؤولاً عنه؟', 'What were you responsible for?'], b: { x: tx('ما كان في عهدتك', 'What was in your charge', 'مخزن قطع الغيار', 'the spare parts store') }, need: ['x'], t: ['المسؤولية عن {x}.', 'Responsible for {x}.'] },
        { id: 'team', q: ['كم شخصاً كنت تقود؟', 'How many people did you lead?'], b: { n: n('عدد الفريق', 'Team size') }, need: ['n'], t: ['قيادة فريق من {n#person}.', '[Lead|Led] a team of {n#person}.'] },
        { id: 'tools', q: ['ما الأدوات أو البرامج أو المعدات التي تعمل بها؟', 'Which tools, software or equipment do you work with?'], b: { x: tx('الأدوات', 'Tools', 'الرافعة الشوكية', 'a forklift') }, need: ['x'], t: ['العمل على {x}.', '[Work|Worked] with {x}.'] }],
      skills: [['خدمة العملاء', 'Customer service'], ['العمل ضمن فريق', 'Teamwork'], ['تنظيم الوقت', 'Time management'], ['Excel', 'Excel'], ['Word', 'Word'], ['كتابة التقارير', 'Report writing'], ['رخصة قيادة سارية', 'Valid driving licence']],
      courses: [] }
  ];

  var TONGUES = [['العربية', 'Arabic'], ['الإنجليزية', 'English'], ['الأردية', 'Urdu'], ['الهندية', 'Hindi'], ['البنغالية', 'Bengali'], ['الفلبينية', 'Filipino']];
  var CITIES = [['الرياض', 'Riyadh'], ['جدة', 'Jeddah'], ['مكة المكرمة', 'Makkah'], ['المدينة المنورة', 'Madinah'], ['الدمام', 'Dammam'], ['الخبر', 'Khobar'], ['الطائف', 'Taif'], ['أبها', 'Abha'], ['تبوك', 'Tabuk'], ['بريدة', 'Buraydah'], ['حائل', 'Hail'], ['جازان', 'Jazan'], ['نجران', 'Najran'], ['الأحساء', 'Al-Ahsa'], ['الجبيل', 'Jubail'], ['ينبع', 'Yanbu']];

  /* ---------- a sentence from its blanks ---------- */
  var group = function (v) { return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  /** A whole number out of what was typed, Arabic digits and separators too; null when it is not one. */
  function number(s) { var t = String(s === undefined || s === null ? '' : s).replace(/[٠-٩]/g, function (d) { return d.charCodeAt(0) - 0x660; }).replace(/[۰-۹]/g, function (d) { return d.charCodeAt(0) - 0x6F0; }).replace(/[\s,٬٫،%]/g, ''); return /^\d{1,12}$/.test(t) ? Number(t) : null; }
  function count(v, thing, k, about) {
    if (k === 1 && thing === 'sar') return (about && v >= 10 ? 'about ' : '') + 'SAR ' + group(v);
    var f = THING[thing], near = about && v >= 10 ? (k ? 'about ' : 'نحو ') : ''; if (!f) return near + group(v);
    if (k && thing === 'time' && v < 3) return v === 1 ? 'once' : 'twice';
    if (k) return near + group(v) + ' ' + (v === 1 ? f[5] : f[6]);
    var r = v % 100; return v === 1 ? f[0] : v === 2 ? f[1] : near + group(v) + ' ' + (r >= 3 && r <= 10 ? f[2] : r >= 11 ? f[3] : f[4]);
  }
  /** What blank `id` holds for language k: the words, a number, or null while it is empty or not a number. v = {blank: value}; a text blank holds [ar, en]. */
  function held(b, v, k) { if (!b) return null; if (b.type === 'n') { var x = number(v); return x === null || b.max && x > b.max || x === 0 && b.unit !== '%' ? null : x; } if (b.type === 'pick') return b.options.filter(function (o) { return o.id === v; })[0] || null; var t = String(v && v[k] || '').replace(/\s+/g, ' ').trim().replace(/[.،,؛;]+$/, ''); return t || null; }
  /** The sentence of a question (or the summary) in language k (0 Arabic, 1 English), '' while a needed blank is empty. past: the job has ended. */
  function sentence(ask, v, k, past, more) {
    v = v || {}; if (ask.need.some(function (id) { return held(ask.b[id], v[id], k) === null; })) return '';
    var fill = function (s) { return s.replace(/\{(\w+)(?:([#~])(\w+))?\}/g, function (_, id, how, thing) {
      if (more && more[id] !== undefined) return more[id]; var b = ask.b[id], x = held(b, v[id], k); if (x === null) return '\u0000';
      if (how) { if (thing === 'who') thing = v.who; return count(x, thing, k, how === '~'); } return b.type === 'n' ? group(x) : b.type === 'pick' ? (x.w || x.t)[k] : x; }); };
    var s = ask.t[k].replace(/<([^>]*)>/g, function (_, part) { var p = fill(part); return p.indexOf('\u0000') < 0 ? p : ''; }); s = fill(s);
    if (s.indexOf('\u0000') >= 0) return '';
    if (k) { s = s.replace(/\[([^|\]]*)\|([^\]]*)\]/g, function (_, now, then) { return past ? then : now; }); s = s.charAt(0).toUpperCase() + s.slice(1); }
    return s;
  }
  root.FreeCvWords = { PROFESSIONS: PROFESSIONS, TONGUES: TONGUES, CITIES: CITIES, THING: THING, number: number, count: count, held: held, sentence: sentence };
})(typeof window !== 'undefined' ? window : globalThis);
