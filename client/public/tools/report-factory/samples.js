/* Synthetic sample tables for Report Factory. Fictional companies only; numbers are made up.
   Deterministic (seeded), so the screenshots, the tests and the demo video always match. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ReportSamples = factory();
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function d(y, m, day) { return y + '-' + String(m).padStart(2, '0') + '-' + String(day).padStart(2, '0'); }
  function round(x, to) { return Math.round(x / to) * to; }

  /* 1. Monthly expenses — «شركة رواق للخدمات التجارية» (fictional), Jan–Dec 2026 */
  function expenses() {
    var r = rng(7), rows = [['التاريخ', 'البند', 'الجهة', 'البيان', 'المبلغ']];
    var power = [1450, 1380, 1520, 1900, 2400, 2950, 3300, 3250, 2700, 2050, 1600, 1500];
    for (var m = 1; m <= 12; m++) {
      rows.push([d(2026, m, 27), 'رواتب', 'مسير الرواتب', 'رواتب الموظفين', 42000]);
      rows.push([d(2026, m, 1), 'إيجار المكتب', 'مالك المبنى', 'إيجار المكتب الشهري', 9500]);
      rows.push([d(2026, m, 5), 'تسويق إلكتروني', 'وكالة سنا للتسويق', 'إعلانات ممولة', round(3200 + r() * 500, 10)]);
      rows.push([d(2026, m, 19), 'تسويق إلكتروني', 'وكالة سنا للتسويق', 'تصميم ومحتوى', round(2400 + r() * 400, 10)]);
      if (m === 8) rows.push([d(2026, 8, 12), 'تسويق إلكتروني', 'وكالة سنا للتسويق', 'حملة العودة للمدارس', 22000]);
      var ship = 1200 + (m - 1) * 290;
      rows.push([d(2026, m, 10), 'شحن وتوصيل', 'مسار للشحن', 'شحنات النصف الأول من الشهر', round(ship + r() * 160, 10)]);
      rows.push([d(2026, m, 24), 'شحن وتوصيل', 'مسار للشحن', 'شحنات النصف الثاني من الشهر', round(ship + r() * 160, 10)]);
      rows.push([d(2026, m, 15), 'كهرباء ومياه', 'فاتورة الخدمات', 'فاتورة الكهرباء والمياه', power[m - 1]]);
      rows.push([d(2026, m, 3), 'اشتراكات تقنية', 'باقات سحابية', 'المحاسبة والبريد والتخزين', m <= 6 ? 1850 : 2450]);
      rows.push([d(2026, m, 21), 'ضيافة ومستلزمات', 'مورد المستلزمات', 'قهوة ومستلزمات مكتبية', m === 9 ? null : round(600 + r() * 500, 10)]);
      if (m === 3) rows.push([d(2026, 3, 9), 'صيانة', 'ورشة الصيانة', 'صيانة التكييف', 1200]);
      if (m === 7) rows.push([d(2026, 7, 14), 'صيانة', 'ورشة الصيانة', 'صيانة التكييف قبل الذروة', 3800]);
      if (m === 10) rows.push([d(2026, 10, 6), 'صيانة', 'ورشة الصيانة', 'إصلاح باب المستودع', 950]);
      if (m === 10) rows.push([d(2026, 10, 28), 'شحن وتوصيل', 'مسار للشحن', 'استرداد رسوم شحنة ملغاة', -650]);
    }
    // a pasted twice by mistake, as happens in real sheets
    var dup = rows.filter(function (x) { return x[0] === d(2026, 5, 10); })[0];
    rows.splice(rows.indexOf(dup) + 1, 0, dup.slice());
    return rows;
  }

  /* 2. Sales — «متجر نخبة للعطور والهدايا» (fictional), Jan–Dec 2026 */
  function sales() {
    var r = rng(11), rows = [['التاريخ', 'الصنف', 'القناة', 'الكمية', 'المبيعات']];
    var cats = [['عطور', 330, 1.0], ['هدايا مغلفة', 210, 1.0], ['بخور وعود', 260, 1.0], ['عناية شخصية', 95, 1.0], ['إكسسوارات', 70, 1.0]];
    var season = [0.95, 1.25, 1.55, 1.05, 0.9, 0.85, 0.66, 0.7, 1.1, 0.95, 1.45, 1.2]; // Ramadan/Eid, summer, National Day, White Friday
    var channels = [['المتجر الإلكتروني', 0.55], ['الفرع', 0.3], ['تطبيقات التوصيل', 0.15]];
    for (var m = 1; m <= 12; m++) cats.forEach(function (c, ci) {
      var trendF = ci === 1 ? 1 + (m - 1) * 0.07 : ci === 2 ? 1 - (m - 1) * 0.045 : 1 + (m - 1) * 0.012;
      channels.forEach(function (ch, k) {
        if (ci >= 3 && k === 2) return;
        var qty = Math.max(3, Math.round(c[1] * season[m - 1] * trendF * ch[1] * (0.9 + r() * 0.2) / 3));
        var price = ci === 0 ? 189 : ci === 1 ? 145 : ci === 2 ? 120 : ci === 3 ? 62 : 48;
        rows.push([d(2026, m, 6 + k * 9), c[0], ch[0], qty, round(qty * price * (0.96 + r() * 0.08), 1)]);
      });
    });
    rows[37][4] = null; // one row without an amount
    return rows;
  }

  /* 3. Project progress — «مشروع افتتاح فرع رواق في جدة» (fictional), status on 22 Dec 2026 */
  function progress() {
    return [
      ['المهمة', 'المرحلة', 'المسؤول', 'الحالة', 'نسبة الإنجاز', 'تاريخ البدء', 'تاريخ الاستحقاق'],
      ['توقيع عقد إيجار الموقع', 'التخطيط', 'فريق المشاريع', 'مكتمل', '100%', '2026-09-01', '2026-09-20'],
      ['اعتماد المخطط الداخلي', 'التخطيط', 'فريق المشاريع', 'مكتمل', '100%', '2026-09-15', '2026-10-10'],
      ['استخراج رخصة البلدية', 'التخطيط', 'الشؤون الحكومية', 'مكتمل', '90%', '2026-09-20', '2026-10-30'],
      ['أعمال الكهرباء والتكييف', 'التجهيز', 'المقاول', 'قيد التنفيذ', '70%', '2026-10-20', '2026-12-10'],
      ['الأرضيات والدهانات', 'التجهيز', 'المقاول', 'قيد التنفيذ', '45%', '2026-11-01', '2026-12-15'],
      ['تركيب الواجهة واللوحة', 'التجهيز', 'المقاول', 'لم يبدأ', '0%', '2026-12-10', '2026-12-28'],
      ['توريد الأثاث والرفوف', 'التجهيز', 'المشتريات', 'قيد التنفيذ', '60%', '2026-11-15', '2027-01-05'],
      ['تمديد الشبكة والكاميرات', 'التقنية', 'فريق التقنية', 'قيد التنفيذ', '35%', '2026-12-01', '2026-12-30'],
      ['تجهيز نقاط البيع', 'التقنية', 'فريق التقنية', 'لم يبدأ', '0%', '2026-12-20', '2027-01-12'],
      ['ربط المخزون بالنظام', 'التقنية', 'فريق التقنية', 'قيد التنفيذ', '20%', '2026-12-05', '2027-01-15'],
      ['إعلان الوظائف', 'التوظيف', 'الموارد البشرية', 'مكتمل', '100%', '2026-10-01', '2026-10-20'],
      ['مقابلات واختيار الفريق', 'التوظيف', 'الموارد البشرية', 'قيد التنفيذ', '80%', '2026-10-21', '2026-12-05'],
      ['تدريب فريق الفرع', 'التوظيف', 'الموارد البشرية', 'لم يبدأ', '0%', '2027-01-04', '2027-01-18'],
      ['خطة حملة الافتتاح', 'الافتتاح', 'التسويق', 'قيد التنفيذ', '50%', '2026-12-01', '2027-01-08'],
      ['طباعة المواد الدعائية', 'الافتتاح', 'التسويق', 'لم يبدأ', '0%', null, null],
      ['حفل الافتتاح', 'الافتتاح', 'فريق المشاريع', 'لم يبدأ', '0%', '2027-01-20', '2027-01-25']
    ];
  }
  // English version of the same fictional tables, for visitors who read the tool in English
  var EN = {
    'التاريخ': 'Date', 'البند': 'Line', 'الجهة': 'Payee', 'البيان': 'Description', 'المبلغ': 'Amount', 'الصنف': 'Category', 'القناة': 'Channel', 'الكمية': 'Qty', 'المبيعات': 'Sales',
    'المهمة': 'Task', 'المرحلة': 'Phase', 'المسؤول': 'Owner', 'الحالة': 'Status', 'نسبة الإنجاز': 'Progress', 'تاريخ البدء': 'Start date', 'تاريخ الاستحقاق': 'Due date',
    'رواتب': 'Salaries', 'إيجار المكتب': 'Office rent', 'تسويق إلكتروني': 'Online marketing', 'شحن وتوصيل': 'Shipping', 'كهرباء ومياه': 'Utilities', 'اشتراكات تقنية': 'Software subscriptions', 'ضيافة ومستلزمات': 'Office supplies', 'صيانة': 'Maintenance',
    'مسير الرواتب': 'Payroll', 'مالك المبنى': 'Landlord', 'وكالة سنا للتسويق': 'Sana Marketing Agency', 'مسار للشحن': 'Masar Shipping', 'فاتورة الخدمات': 'Utility bill', 'باقات سحابية': 'Cloud plans', 'مورد المستلزمات': 'Supplies vendor', 'ورشة الصيانة': 'Maintenance workshop',
    'رواتب الموظفين': 'Staff salaries', 'إيجار المكتب الشهري': 'Monthly office rent', 'إعلانات ممولة': 'Paid ads', 'تصميم ومحتوى': 'Design and content', 'حملة العودة للمدارس': 'Back-to-school campaign', 'شحنات النصف الأول من الشهر': 'Shipments, first half of month', 'شحنات النصف الثاني من الشهر': 'Shipments, second half of month',
    'فاتورة الكهرباء والمياه': 'Power and water bill', 'المحاسبة والبريد والتخزين': 'Accounting, email and storage', 'قهوة ومستلزمات مكتبية': 'Coffee and stationery', 'صيانة التكييف': 'AC maintenance', 'صيانة التكييف قبل الذروة': 'AC service before summer', 'إصلاح باب المستودع': 'Warehouse door repair', 'استرداد رسوم شحنة ملغاة': 'Refund for a cancelled shipment',
    'عطور': 'Perfumes', 'هدايا مغلفة': 'Gift boxes', 'بخور وعود': 'Incense and oud', 'عناية شخصية': 'Personal care', 'إكسسوارات': 'Accessories', 'المتجر الإلكتروني': 'Online store', 'الفرع': 'Branch', 'تطبيقات التوصيل': 'Delivery apps',
    'توقيع عقد إيجار الموقع': 'Sign the site lease', 'اعتماد المخطط الداخلي': 'Approve the interior layout', 'استخراج رخصة البلدية': 'Municipal licence', 'أعمال الكهرباء والتكييف': 'Electrical and AC works', 'الأرضيات والدهانات': 'Flooring and paint', 'تركيب الواجهة واللوحة': 'Shopfront and sign',
    'توريد الأثاث والرفوف': 'Furniture and shelving', 'تمديد الشبكة والكاميرات': 'Network and cameras', 'تجهيز نقاط البيع': 'Point-of-sale setup', 'ربط المخزون بالنظام': 'Link inventory to the system', 'إعلان الوظائف': 'Post the job ads', 'مقابلات واختيار الفريق': 'Interviews and hiring',
    'تدريب فريق الفرع': 'Train the branch team', 'خطة حملة الافتتاح': 'Opening campaign plan', 'طباعة المواد الدعائية': 'Print promotional material', 'حفل الافتتاح': 'Opening event',
    'التخطيط': 'Planning', 'التجهيز': 'Fit-out', 'التقنية': 'Technology', 'التوظيف': 'Hiring', 'الافتتاح': 'Launch', 'فريق المشاريع': 'Projects team', 'الشؤون الحكومية': 'Government relations', 'المقاول': 'Contractor', 'المشتريات': 'Procurement', 'فريق التقنية': 'IT team', 'الموارد البشرية': 'HR', 'التسويق': 'Marketing',
    'مكتمل': 'Done', 'قيد التنفيذ': 'In progress', 'لم يبدأ': 'Not started'
  };
  function localize(build) { return function (lang) { var rows = build(); return lang === 'en' ? rows.map(function (r) { return r.map(function (c) { return typeof c === 'string' && EN[c] ? EN[c] : c; }); }) : rows; }; }
  var LIST = {
    expenses: { company: { ar: 'شركة رواق للخدمات التجارية', en: 'Rawaq Trading Services Co.' }, rows: localize(expenses), asOf: '2026-12-22' },
    sales: { company: { ar: 'متجر نخبة للعطور والهدايا', en: 'Nukhba Perfumes & Gifts' }, rows: localize(sales), asOf: '2026-12-22' },
    progress: { company: { ar: 'شركة رواق للخدمات التجارية', en: 'Rawaq Trading Services Co.' }, rows: localize(progress), asOf: '2026-12-22', project: { ar: 'مشروع افتتاح فرع جدة', en: 'Jeddah branch opening' } }
  };
  LIST.EN = EN;
  return LIST;
});
