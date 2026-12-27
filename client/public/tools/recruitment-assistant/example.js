/* Recruitment Assistant, the ready example: a job and seven made-up CVs, read by the very code that reads the visitor's own. Nobody here is real. */
(function (root) {
  'use strict';
  var AR = [
    ['سلمى المثال', 'مشرفة مبيعات', 'الرياض | salma@example.com | 0500000001', 'الخبرة العملية', 'مشرفة مبيعات، شركة المثال للأجهزة\tمارس 2022 - حتى الآن', '• قدت فريق من 5 بائعين ورفعنا مبيعات الفرع 18% خلال سنة', '• أعد تقرير المبيعات الأسبوعي في Excel', 'مندوبة مبيعات، مؤسسة النموذج\tيناير 2019 - فبراير 2022', '• متابعة 60 عميلاً وتحصيل مستحقاتهم', 'المؤهلات', 'بكالوريوس إدارة أعمال، جامعة المثال، 2018', 'اللغات', 'العربية: اللغة الأم، الإنجليزية: جيد جداً', 'رخصة قيادة سارية'],
    ['ماجد العينة', 'جدة | majed@example.com | 0500000002', 'نبذة', 'مدير مبيعات بخبرة طويلة في المواد الغذائية', 'الخبرة', 'مدير مبيعات', 'شركة العينة للأغذية', '2016 - 2021', '• إدارة فريق من 12 مندوباً في ثلاث مدن', '• وضع أهداف المبيعات ومتابعتها يومياً', 'مدير فرع', 'مؤسسة الأفق التجريبية', '2021 - حتى الآن', '• الإشراف على الفرع والمخزون', 'المهارات', 'التفاوض، التخطيط، Excel', 'رخصة قيادة'],
    ['نورة التجربة', 'الرياض | noura@example.com | 0500000003', 'الخبرة العملية', 'منسقة مشتريات، شركة المثال الطبية\tيونيو 2020 - حتى الآن', '• أعمل مع مدير المبيعات على توفر الأصناف', '• متابعة أوامر الشراء في SAP وExcel', 'المؤهلات', 'بكالوريوس محاسبة، كلية العينة، 2020', 'اللغات', 'الإنجليزية: ممتاز', 'رخصة قيادة'],
    ['Omar Sample', 'Riyadh | omar@example.com | 0500000004', 'Work experience', 'Sales Supervisor, Example Electronics\tMay 2023 - present', '• Led a team of 4 and opened 3 new accounts a month', 'Sales Executive, Sample Trading Co\tAugust 2020 - April 2023', '• Built the daily sales sheet in Excel', 'Education', 'Bachelor of Commerce, Example University, 2020', 'Languages', 'Arabic: native, English: fluent'],
    ['خالد المثال', 'الدمام | khaled@example.com | 0500000005', 'الخبرات', 'بائع مبيعات، متجر النموذج\tسبتمبر 2024 - حتى الآن', '• خدمة العملاء واستقبال الطلبات', 'المهارات', 'Excel، العمل ضمن فريق', 'اللغات', 'الإنجليزية: مبتدئ', 'رخصة قيادة سارية'],
    ['ريم النموذج', 'الرياض | reem@example.com | 0500000006', 'نبذة', 'خبرة 7 سنوات في المبيعات وخدمة كبار العملاء', 'المهارات', 'قيادة فريق، Excel، Power BI', 'اللغات', 'الإنجليزية: جيد جداً', 'رخصة قيادة سارية', 'المؤهلات', 'دبلوم تسويق، معهد المثال، 2016']
  ];
  var EN = [
    ['Salma Example', 'Sales Supervisor', 'Riyadh | salma@example.com | 0500000001', 'Work experience', 'Sales Supervisor, Example Appliances\tMarch 2022 - present', '• Led a team of 5 and raised the branch’s sales by 18% in a year', '• Prepare the weekly sales report in Excel', 'Sales Representative, Model Est\tJanuary 2019 - February 2022', '• Looked after 60 customers and collected their payments', 'Education', 'Bachelor of Business Administration, Example University, 2018', 'Languages', 'Arabic: native, English: very good', 'Valid driving licence'],
    ['Majed Sample', 'Jeddah | majed@example.com | 0500000002', 'Profile', 'Sales manager with long experience in food products', 'Experience', 'Sales Manager', 'Sample Foods Company', '2016 - 2021', '• Managed a team of 12 representatives in three cities', '• Set sales targets and followed them daily', 'Branch Manager', 'Trial Horizon Est', '2021 - present', '• In charge of the branch and its stock', 'Skills', 'Negotiation, planning, Excel', 'Driving licence'],
    ['Noura Trial', 'Riyadh | noura@example.com | 0500000003', 'Work experience', 'Purchasing Coordinator, Example Medical\tJune 2020 - present', '• Work with the sales manager on stock availability', '• Follow purchase orders in SAP and Excel', 'Education', 'Bachelor of Accounting, Sample College, 2020', 'Languages', 'English: excellent', 'Driving licence'],
    AR[3],
    ['Khaled Example', 'Dammam | khaled@example.com | 0500000005', 'Experience', 'Sales Assistant, Model Store\tSeptember 2024 - present', '• Served customers and took orders', 'Skills', 'Excel, teamwork', 'Languages', 'English: beginner', 'Valid driving licence'],
    ['Reem Model', 'Riyadh | reem@example.com | 0500000006', 'Profile', '7 years of experience in sales and key customer service', 'Skills', 'Leading a team, Excel, Power BI', 'Languages', 'English: very good', 'Valid driving licence', 'Education', 'Diploma in Marketing, Example Institute, 2016']
  ];
  root.HireExample = {
    now: 2026 * 12 + 11,
    job: function (en) {
      return { title: en ? 'Sales supervisor' : 'مشرف مبيعات', needs: [
        { id: 'n1', kind: 'years', name: en ? 'Sales work' : 'العمل في المبيعات', want: 4, weight: 5, must: false, words: ['مبيعات', 'sales'] },
        { id: 'n2', kind: 'word', name: en ? 'Leading a team' : 'قيادة فريق', want: 1, weight: 4, must: false, words: ['قيادة فريق', 'إدارة فريق', 'قدت فريق', 'team leader', 'leading a team', 'led a team', 'managed a team'] },
        { id: 'n3', kind: 'word', name: 'Excel', want: 1, weight: 3, must: false, words: ['Excel', 'إكسل'] },
        { id: 'n4', kind: 'tongue', name: en ? 'English' : 'الإنجليزية', want: 1, weight: 2, must: false, words: ['الإنجليزية', 'English'] },
        { id: 'n5', kind: 'word', name: en ? 'Driving licence' : 'رخصة قيادة', want: 1, weight: 1, must: true, words: ['رخصة قيادة', 'driving licence', 'driving license'] }] };
    },
    files: function (en) { return (en ? EN : AR).map(function (l) { return { file: '', lines: l.map(function (t) { return { t: t, page: 1 }; }) }; }).concat([{ file: en ? 'cv-scan.pdf' : 'سيرة-مصورة.pdf', why: 'none' }]); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
