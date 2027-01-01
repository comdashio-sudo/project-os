// Three made-up people for the instant designed CV (client/public/cv-now), and the walk each takes through the page's own questions. The unit test drives the walk in jsdom
// (shared/cvNow.test.ts); the browser journey drives the same walk on a phone (scripts/e2e-cv-now-journey.mjs). Nobody here is real: names say so, phones and addresses are examples.
export const PEOPLE = [
  { id: "graduate", ui: "ar", prof: "graduate", design: "crown", color: "green",
    who: { name: "ليان سعد النموذجي", role: "خريجة محاسبة", city: "جدة" }, reach: { phone: "0500000001", mail: "layan@example.com" },
    study: { what: "بكالوريوس محاسبة", school: "جامعة المثال", grad: "2026", gpa: "4.6" },
    job: { title: "متدربة محاسبة", at: "شركة المثال للتجارة", "from-m": "2", "from-y": "2026", "to-m": "5", "to-y": "2026" },
    asks: { "graduate.task": { x: "إدخال فواتير الموردين في النظام", n: "٥" }, "graduate.team": { x: "كتابة تقرير التدريب وعرضه", n: "4" }, "graduate.hours": { n: "60", x: "تنظيم معرض الكلية" }, "graduate.tools": { x: "Excel وWord" }, "claim.learn": { x: "نظام المحاسبة في الشركة", y: "أسبوع واحد" } },
    claims: ["أتعلم بسرعة"], courses: ["دورة Excel"], skills: ["Excel", "Word", "كتابة التقارير", "العمل ضمن فريق", "تنظيم الوقت", "إدخال البيانات"], tongues: [["العربية", 4], ["الإنجليزية", 2]],
    sum: { f: "العمل المحاسبي في شركة تجارية", s: "تنظيم البيانات في Excel", w: "أول وظيفة في قسم المالية" },
    twin: { "ليان سعد النموذجي": "Layan Saad Alnamothaji", "خريجة محاسبة": "Accounting Graduate", "جدة": "Jeddah", "متدربة محاسبة": "Accounting Trainee", "شركة المثال للتجارة": "Example Trading Co.", "بكالوريوس محاسبة": "Bachelor of Accounting", "جامعة المثال": "Example University",
      "إدخال فواتير الموردين في النظام": "entered supplier invoices into the system", "كتابة تقرير التدريب وعرضه": "wrote and presented the training report", "تنظيم معرض الكلية": "organising the college fair", "Excel وWord": "Excel and Word", "نظام المحاسبة في الشركة": "the company's accounting system", "أسبوع واحد": "one week",
      "العمل المحاسبي في شركة تجارية": "accounting work at a trading company", "تنظيم البيانات في Excel": "organising data in Excel", "أول وظيفة في قسم المالية": "a first role in a finance team" } },
  { id: "cashier", ui: "ar", prof: "sales", design: "pillar", color: "navy",
    who: { name: "فهد ناصر التجريبي", role: "كاشير", city: "الرياض" }, reach: { phone: "0500000002", mail: "fahad@example.com" },
    job: { title: "كاشير", at: "أسواق المثال", "from-m": "3", "from-y": "2023", now: true },
    asks: { "sales.serve": { n: "120" }, "sales.till": { n: "110" }, "sales.stock": { n: "300" }, "claim.pressure": { x: "40 عملية في ساعة", w: "مساء الخميس" }, "claim.time": { n: "14" } },
    claims: ["أعمل تحت الضغط", "ملتزم بالمواعيد"], older: { title: "بائع", at: "مكتبة المثال", "from-m": "6", "from-y": "2021", "to-m": "2", "to-y": "2023", did: "ترتيب الرفوف وخدمة الزبائن على الصندوق" },
    study: { what: "الثانوية العامة", school: "ثانوية المثال", grad: "2021" }, courses: ["دورة خدمة العملاء"], skills: ["خدمة الزبائن", "نقاط البيع (POS)", "الجرد", "معالجة الشكاوى", "عرض المنتجات", "Excel"], tongues: [["العربية", 4], ["الإنجليزية", 1]],
    sum: { y: "5", f: "خدمة الزبائن والعمل على الصندوق", s: "مطابقة الصندوق آخر الوردية", w: "وظيفة مشرف كاشير" },
    twin: { "فهد ناصر التجريبي": "Fahad Nasser Altajribi", "كاشير": "Cashier", "أسواق المثال": "Example Markets", "مكتبة المثال": "Example Bookshop", "40 عملية في ساعة": "40 sales in an hour", "مساء الخميس": "Thursday evenings", "الثانوية العامة": "High school certificate", "ثانوية المثال": "Example High School",
      "ترتيب الرفوف وخدمة الزبائن على الصندوق": "Kept the shelves in order and served customers at the till", "خدمة الزبائن والعمل على الصندوق": "customer service and till work", "مطابقة الصندوق آخر الوردية": "balancing the till at the end of the shift", "وظيفة مشرف كاشير": "a head cashier role" } },
  { id: "engineer", ui: "en", prof: "engineer", design: "calm", color: "blue",
    who: { name: "Omar Khalid Sample", role: "Site Engineer", city: "Dammam" }, reach: { phone: "+966500000003", mail: "omar.sample@example.com" },
    job: { title: "Site Engineer", at: "Example Contracting Co.", "from-m": "9", "from-y": "2020", now: true },
    asks: { "engineer.project": { x: "a residential compound of 40 villas", y: "Dammam" }, "engineer.team": { n: "35" }, "engineer.inspect": { n: "12" }, "engineer.draw": { n: "25" }, "engineer.better": { x: "progress of structural works", a: "42", z: "78", y: "four months" }, "engineer.soft": { x: "AutoCAD and Primavera P6" }, "claim.solve": { x: "late concrete deliveries", r: "waiting time fell from 3 hours to 1" } },
    claims: ["I solve problems"], own: "Prepared the handover files for 18 villas.", older: { title: "Junior Civil Engineer", at: "Example Consultants", "from-m": "7", "from-y": "2018", "to-m": "8", "to-y": "2020", did: "Checked reinforcement on site and wrote daily reports" },
    study: { what: "Bachelor of Civil Engineering", school: "Example University", grad: "2018", gpa: "3.4", of: "4" }, courses: ["Saudi Council of Engineers membership", "OSHA safety course"], skills: ["Reading drawings", "AutoCAD", "Primavera P6", "Quantity take-off", "Quality control", "Site safety", "Report writing"], tongues: [["Arabic", 4], ["English", 3]],
    sum: { y: "8", f: "residential building works", s: "overseeing daily site work", w: "a senior site engineer role" },
    twin: { "Omar Khalid Sample": "عمر خالد المثالي", "Site Engineer": "مهندس موقع", "Dammam": "الدمام", "Example Contracting Co.": "شركة المثال للمقاولات", "Junior Civil Engineer": "مهندس مدني مبتدئ", "Example Consultants": "مكتب المثال للاستشارات", "Bachelor of Civil Engineering": "بكالوريوس هندسة مدنية", "Example University": "جامعة المثال",
      "a residential compound of 40 villas": "مجمع سكني من 40 فيلا", "progress of structural works": "نسبة إنجاز الأعمال الإنشائية", "four months": "أربعة أشهر", "AutoCAD and Primavera P6": "AutoCAD وPrimavera P6", "late concrete deliveries": "تأخر توريد الخرسانة", "waiting time fell from 3 hours to 1": "انخفض الانتظار من 3 ساعات إلى ساعة",
      "Prepared the handover files for 18 villas.": "إعداد ملفات التسليم لـ18 فيلا.", "Checked reinforcement on site and wrote daily reports": "فحص حديد التسليح في الموقع وكتابة التقارير اليومية", "residential building works": "تنفيذ المباني السكنية", "overseeing daily site work": "متابعة الأعمال اليومية في الموقع", "a senior site engineer role": "وظيفة مهندس موقع أول" } },
];

/** Walks one person from the first screen to the price. d = { screen(), id(), fill(field, value), press(css), chip(text), text(css), texts(css), shot?(name) }: every act is one a thumb does.
 *  Returns what it met: the screens in order, how many taps and fields, and any screen it could not leave. */
export async function walk(d, person, { twin = true, onScreen } = {}) {
  const met = []; let taps = 0, fields = 0, typed = 0, english = 0;
  const tap = async css => { taps++; await d.press(css); }, chip = async text => { taps++; await d.chip(text); };
  const fill = async (field, value) => { fields++; typed += String(value).length; if (field.startsWith("twin")) english++; await d.fill(field, value); };
  const fillAll = async values => { for (const [field, value] of Object.entries(values)) if (field === "now") await tap("input[type=checkbox]"); else await fill(field, value); };
  await tap(`[data-prof="${person.prof}"]`);
  for (let i = 0; i < 60; i++) {
    const id = await d.id(); if (met.at(-1) === id && id !== "twin") throw new Error(`stuck on ${id}`); met.push(id);
    if (onScreen) await onScreen(id);
    if (id === "pay") return { met, taps, fields, typed, twinFields: english };
    if (id === "older") { taps++; if (person.older) await d.press("#main .big:first-child"); else await d.press("#main .big:last-child"); continue; }
    if (id.startsWith("q:")) { const values = person.asks[id.slice(2)]; if (!values) { await tap("#skip"); continue; } for (const [field, value] of Object.entries(values)) await fill(`q-${field}`, value); await tap("#next"); continue; }
    if (id === "claims") for (const text of person.claims) await chip(text);
    else if (id === "own") { if (!person.own) { await tap("#skip"); continue; } await fill("own0", person.own); }
    else if (id === "courses" || id === "skills") for (const text of person[id]) await chip(text);
    else if (id === "tongues") for (const [text] of person.tongues) await chip(text), await d.level(text, person.tongues.find(x => x[0] === text)[1]), taps++;
    else if (id === "sum") for (const [field, value] of Object.entries(person.sum)) await fill(`q-${field}`, value);
    else if (id === "look") { await tap(`[data-design="${person.design}"]`); await tap(`[data-color="${person.color}"]`); }
    else if (id === "twin") { if (!twin) { await tap("#skip"); continue; } const asked = await d.texts(".pairbox b"); const offers = await d.texts(".ready[data-for]"); for (const [n, text] of asked.entries()) if (text && person.twin[text]) await fill(`twin${n}`, person.twin[text]); else if (person.picks?.includes(text) && offers.length) await tap(`[data-for="twin${n}"]`); }
    else if (id === "job:1") await fillAll(person.older);
    else if (person[id]) await fillAll(person[id]);
    await tap("#next");
  }
  throw new Error("the walk did not end");
}
