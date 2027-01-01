// Three made-up people for the instant designed CV (client/public/cv-now), and the walk each takes through the page's own questions. The unit test drives the walk in jsdom
// (shared/cvNow.test.ts); the browser journey drives the same walk on a phone (scripts/e2e-cv-now-journey.mjs). Nobody here is real: names say so, phones and addresses are examples.
export const PEOPLE = [
  { id: "graduate", ui: "ar", prof: "graduate", design: "crown", color: "green",
    who: { name: "ليان سعد النموذجي", role: "خريجة محاسبة", city: "جدة" }, reach: { phone: "0500000001", mail: "layan@example.com" },
    study: { what: "بكالوريوس محاسبة", school: "جامعة المثال", grad: "2026", gpa: "4.6" },
    job: { title: "متدربة محاسبة", at: "شركة المثال للتجارة", "from-m": "2", "from-y": "2026", "to-m": "5", "to-y": "2026" },
    duties: { "dgraduate.data": "", "dgraduate.report": "", "dgraduate.team": "4", "dgraduate.office": "", "dgraduate.hours": "60" }, own: ["إدخال فواتير الموردين في النظام"], picks: ["إدخال فواتير الموردين في النظام"],
    courses: ["دورة Excel"], skills: ["Excel", "Word", "كتابة التقارير", "العمل ضمن فريق", "تنظيم الوقت", "إدخال البيانات"], tongues: [["العربية", 4], ["الإنجليزية", 2]],
    sum: { f: "المحاسبة", s: "تنظيم الوقت", w: "أول وظيفة في شركة" },
    twin: { "ليان سعد النموذجي": "Layan Saad Alnamothaji", "خريجة محاسبة": "Accounting Graduate", "جدة": "Jeddah", "متدربة محاسبة": "Accounting Trainee", "شركة المثال للتجارة": "Example Trading Co.", "بكالوريوس محاسبة": "Bachelor of Accounting", "جامعة المثال": "Example University",
      "إدخال فواتير الموردين في النظام": "entered supplier invoices into the system" } },
  { id: "cashier", ui: "ar", prof: "sales", design: "pillar", color: "navy",
    who: { name: "فهد ناصر التجريبي", role: "كاشير", city: "الرياض" }, reach: { phone: "0500000002", mail: "fahad@example.com" },
    job: { title: "كاشير", at: "أسواق المثال", "from-m": "3", "from-y": "2023", now: true },
    duties: { "dcashier.till": "110", "dcashier.close": "", "dcashier.serve": "120", "dcashier.stock": "300", "dcashier.late": "14" },
    older: { title: "بائع", at: "مكتبة المثال", "from-m": "6", "from-y": "2021", "to-m": "2", "to-y": "2023" }, olderDuties: { "dsales.explain": "", "dsales.display": "" },
    study: { what: "الثانوية العامة", school: "ثانوية المثال", grad: "2021" }, courses: ["دورة خدمة العملاء"], skills: ["خدمة الزبائن", "نقاط البيع (POS)", "الجرد", "معالجة الشكاوى", "عرض المنتجات", "Excel"], tongues: [["العربية", 4], ["الإنجليزية", 1]],
    sum: { f: "خدمة العملاء", s: "العمل تحت الضغط", w: "وظيفة كاشير" },
    twin: { "فهد ناصر التجريبي": "Fahad Nasser Altajribi", "كاشير": "Cashier", "أسواق المثال": "Example Markets", "مكتبة المثال": "Example Bookshop", "الثانوية العامة": "High school certificate", "ثانوية المثال": "Example High School" } },
  { id: "engineer", ui: "en", prof: "engineer", design: "calm", color: "blue",
    who: { name: "Omar Khalid Sample", role: "Site Engineer", city: "Dammam" }, reach: { phone: "+966500000003", mail: "omar.sample@example.com" },
    job: { title: "Site Engineer", at: "Example Contracting Co.", "from-m": "9", "from-y": "2020", now: true },
    duties: { "dengineer.team": "35", "dengineer.drawings": "25", "dengineer.inspect": "12", "dengineer.schedule": "", "dengineer.handover": "" }, own: ["Prepared the handover files for 18 villas."], older: { title: "Junior Civil Engineer", at: "Example Consultants", "from-m": "7", "from-y": "2018", "to-m": "8", "to-y": "2020" }, olderDuties: { "dengineer.quantities": "", "dengineer.reports": "" },
    study: { what: "Bachelor of Civil Engineering", school: "Example University", grad: "2018", gpa: "3.4", of: "4" }, courses: ["Saudi Council of Engineers membership", "OSHA safety course"], skills: ["Reading drawings", "AutoCAD", "Primavera P6", "Quantity take-off", "Quality control", "Site safety", "Report writing"], tongues: [["Arabic", 4], ["English", 3]],
    sum: { f: "project management", s: "reading drawings", w: "a senior site engineer role" },
    twin: { "Omar Khalid Sample": "عمر خالد المثالي", "Site Engineer": "مهندس موقع", "Dammam": "الدمام", "Example Contracting Co.": "شركة المثال للمقاولات", "Junior Civil Engineer": "مهندس مدني مبتدئ", "Example Consultants": "مكتب المثال للاستشارات", "Bachelor of Civil Engineering": "بكالوريوس هندسة مدنية", "Example University": "جامعة المثال",
      "Prepared the handover files for 18 villas.": "إعداد ملفات التسليم لـ18 فيلا.", "a senior site engineer role": "وظيفة مهندس موقع أول" } },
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
    if (id.startsWith("duties:")) {
      const now = id === "duties:0"; for (const [key, figure] of Object.entries((now ? person.duties : person.olderDuties) ?? {})) { await tap(`[data-duty="${key}"]`); if (figure) await fill(`n-${key}`, figure); }
      for (const [n, line] of ((now ? person.own : person.olderOwn) ?? []).entries()) { await tap('[data-add="own"]'); await fill(`own${n}`, line); }
      await tap("#next"); continue;
    }
    if (id === "sum") { const offered = (await d.texts("#main .chips button")).map(x => x.trim()); for (const [field, value] of Object.entries(person.sum)) if (offered.includes(value)) await chip(value); else await fill(`q-${field}`, value); }
    else if (id === "courses" || id === "skills") for (const text of person[id]) await chip(text);
    else if (id === "tongues") for (const [text] of person.tongues) await chip(text), await d.level(text, person.tongues.find(x => x[0] === text)[1]), taps++;
    else if (id === "look") { await tap(`[data-design="${person.design}"]`); await tap(`[data-color="${person.color}"]`); }
    else if (id === "twin") { if (!twin) { await tap("#skip"); continue; } const asked = await d.texts(".pairbox b"); const offers = await d.texts(".ready[data-for]"); for (const [n, text] of asked.entries()) if (text && person.twin[text]) await fill(`twin${n}`, person.twin[text]); else if (person.picks?.includes(text) && offers.length) await tap(`[data-for="twin${n}"]`); }
    else if (id === "job:1") await fillAll(person.older);
    else if (person[id]) await fillAll(person[id]);
    await tap("#next");
  }
  throw new Error("the walk did not end");
}
