import { readFileSync } from "node:fs";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { documentDate, parseDailyReportDocument, quantityOf, sectionOfHeading } from "./dailyReportDocument";
import { temperatureOf, workHoursOf } from "./dailyReportDocumentImport";
import { buildReportDocx, buildReportPdf, FIXTURE_PNG, FIXTURE_PNG_2 } from "./testing/dailyReportDocumentFixture";

// The daily report document reader (owner's order 2026-12-20) on synthetic Word and PDF files written in code: every section, dashes as «nothing», an extra row,
// Arabic headings, a missing section, the file's totals against its rows, and what is not a report at all. Every name and figure is made up.
describe("reading a daily report document", () => {
  it("a Word file: the header, all ten sections, dashes as nothing, the photos with their captions (not the logo), the approval names", async () => {
    const parsed = await parseDailyReportDocument(await buildReportDocx());
    expect(parsed.errors).toEqual([]);
    expect(parsed.warnings).toEqual([]);
    expect(parsed.format).toBe("docx");
    expect(parsed.found).toEqual(["manpower", "equipment", "work", "inspections", "materials", "hse", "constraints", "tomorrow", "photos", "approval"]);
    expect(parsed.header).toMatchObject({ reportNo: "12", date: "2026-12-16", day: "Wednesday", weather: "Foggy", temperature: "12 - 19 °C", wind: "Moderate - 11 km/h", workingHours: "6:30 AM to 4:30 PM" });
    expect(parsed.manpower).toEqual([{ company: "Main Builder (example)", direct: 12, indirect: 5, total: 17 }, { company: "Sub Beta (example)", direct: 6, indirect: 1, total: 7 }]);
    expect(parsed.checks.manpower).toEqual({ computed: { direct: 18, indirect: 6, total: 24 }, stated: { direct: 18, indirect: 6, total: 24 } });
    expect(parsed.equipment).toEqual([{ name: "Mobile crane (example)", capacity: "50 t", quantity: 1 }, { name: "Wheel loader (example)", capacity: null, quantity: 2 }]);
    expect(parsed.checks.equipment).toEqual({ computed: 3, stated: 3 });
    expect(parsed.work[0]).toEqual({ area: "Villa 7", activity: "Blockwork (example)", unit: "m2", planned: 40, actual: 35, variance: -5, cumulative: 300, remarks: "Slow delivery" });
    expect(parsed.work[2]).toMatchObject({ activity: "Soil sampling (example)", unit: null, planned: null, remarks: null }); // «-» and empty are nothing
    expect(parsed.inspections[0]).toMatchObject({ type: "wir", submitted: 2, approved: 1, rejected: null, pending: 1 });
    expect(parsed.inspections[1]).toMatchObject({ type: "rfi", submitted: null });
    expect(parsed.materials[0]).toMatchObject({ material: "Concrete barriers (example)", quantity: 36, unit: "Lm", supplier: "Supplier Delta (example)", approval: "MAR-EX-7 / approved" });
    expect(parsed.materials[2]).toMatchObject({ quantity: null, remarks: "awaiting" });
    // an HSE item with «---» is no event; «No constraints» is no constraint
    expect(parsed.hse.map(row => row.item)).toEqual(["Pre-work safety meetings (topic / attendance)", "Recorded violations"]);
    expect(parsed.constraints).toEqual([{ issue: "Late steel delivery (example)", impact: "Slab works held", responsible: "Procurement", action: "Expedite by 2026-12-20" }]);
    expect(parsed.tomorrow[1]).toMatchObject({ area: "Villa 7", quantity: 40, unit: "m2", resources: null });
    expect(parsed.photos.map(photo => [photo.caption, photo.mime, photo.bytes.equals(FIXTURE_PNG) || photo.bytes.equals(FIXTURE_PNG_2)])).toEqual([["Blockwork at villa 7 (example)", "image/png", true], ["Barriers along the boundary (example)", "image/png", true]]);
    expect(parsed.approval).toEqual([{ role: "Prepared by", name: "Engineer Alpha (example)" }, { role: "Reviewed by", name: "Engineer Beta (example)" }, { role: "Approved by", name: "Engineer Gamma (example)" }]);
  });

  it("an extra row, Arabic headings and a missing section are read by their headings; a wrong total and a wrong weekday are warnings", async () => {
    const parsed = await parseDailyReportDocument(await buildReportDocx({ arabic: true, omit: ["hse", "inspections"], extraRow: true, badTotal: true, date: "16/12/2026" }));
    expect(parsed.errors).toEqual([]);
    expect(parsed.missing).toEqual(["inspections", "hse"]);
    expect(parsed.header).toMatchObject({ date: "2026-12-16", weather: "صافٍ", workingHours: "9" });
    expect(parsed.work).toHaveLength(4);
    expect(parsed.work[3]).toMatchObject({ area: "Design office", remarks: "ongoing" });
    expect(parsed.manpower).toHaveLength(2);
    expect(parsed.warnings).toEqual(expect.arrayContaining([{ code: "TOTAL_MISMATCH", section: "manpower", detail: "total: 24 ≠ 27" }, { code: "TOTAL_MISMATCH", section: "equipment", detail: "3 ≠ 4" }]));
    expect(parsed.warnings.some(item => item.code === "DAY_MISMATCH")).toBe(false); // «الأربعاء» is the 16th's weekday
    const wrongDay = await parseDailyReportDocument(await buildReportDocx({ date: "17/Dec/2026" }));
    expect(wrongDay.warnings).toContainEqual({ code: "DAY_MISMATCH", section: "header", detail: "Wednesday" });
  });

  it("a PDF: the same sections and rows from the text and its positions (wrapped cells put back together); no photos, and it says so", async () => {
    const parsed = await parseDailyReportDocument(await buildReportPdf({ extraRow: true }));
    const word = await parseDailyReportDocument(await buildReportDocx({ extraRow: true }));
    expect(parsed.format).toBe("pdf");
    expect(parsed.errors).toEqual([]);
    expect(parsed.found).toEqual(word.found);
    for (const key of ["header", "manpower", "equipment", "work", "inspections", "materials", "hse", "constraints", "tomorrow", "approval", "checks"] as const) expect(parsed[key]).toEqual(word[key]);
    expect(parsed.photos).toEqual([]);
    expect(parsed.warnings).toEqual([{ code: "PDF_PHOTOS_NOT_READ", section: "photos" }]);
  }, 30_000);

  it("an Arabic PDF (a right-to-left report saved as PDF by LibreOffice): headings, columns and figures in reading order; 12 + 8 = 20 against the file's 22", async () => {
    // order GPT-D113's synthetic report: labour 12 direct + 8 indirect, its total row says 22. In this PDF the text comes left to right («.1 القوى العاملة»,
    // «4-» for −4) and some letter pairs swapped («اإلجمالي», «غري مباشر»); every name and figure is made up
    const parsed = await parseDailyReportDocument(readFileSync(new URL("./testing/fixtures/daily-report-ar-libreoffice.pdf", import.meta.url)), "تقرير.pdf");
    expect(parsed.format).toBe("pdf");
    expect(parsed.errors).toEqual([]);
    expect(parsed.found).toEqual(["manpower", "equipment", "work"]);
    expect(parsed.header).toMatchObject({ reportNo: "045", date: "2026-12-20" });
    expect(parsed.manpower).toEqual([{ company: expect.any(String), direct: 12, indirect: 8, total: 20 }]);
    expect(parsed.checks.manpower).toEqual({ computed: { direct: 12, indirect: 8, total: 20 }, stated: { direct: 12, indirect: 8, total: 22 } });
    expect(parsed.equipment.map(row => row.quantity)).toEqual([2, 1]);
    expect(parsed.checks.equipment).toEqual({ computed: 3, stated: 3 });
    expect(parsed.work.map(row => [row.unit, row.planned, row.actual, row.variance])).toEqual([["م3", 40, 36, -4], ["م2", 120, 125, 5], [expect.any(String), 300, 280, -20]]);
    expect(parsed.warnings).toEqual([{ code: "PDF_ARABIC_TEXT", section: "header" }, { code: "TOTAL_MISMATCH", section: "manpower", detail: "total: 20 ≠ 22" }]);
  });

  it("a scanned PDF (the same synthetic report as a page image, no text): refused as PDF_SCANNED, nothing read", async () => {
    // the Arabic fixture above rendered to a 60 dpi grey image and saved as a one-page image PDF: no text layer, as from a scanner or a phone
    const parsed = await parseDailyReportDocument(readFileSync(new URL("./testing/fixtures/daily-report-scanned.pdf", import.meta.url)), "scan.pdf");
    expect(parsed.format).toBe("pdf");
    expect(parsed.errors).toEqual([{ code: "PDF_SCANNED" }]);
    expect(parsed.found).toEqual([]);
    expect(parsed.manpower).toEqual([]);
  });

  it("refuses what is not a daily report: another file, a corrupt Word file, a Word file without the sections", async () => {
    expect((await parseDailyReportDocument(Buffer.from("just some text"))).errors).toEqual([{ code: "NOT_A_DOCUMENT" }]);
    expect((await parseDailyReportDocument(Buffer.from([0x50, 0x4b, 3, 4, 1, 2, 3]))).errors).toEqual([{ code: "UNREADABLE" }]);
    const zip = new JSZip(); zip.file("word/document.xml", "<w:document><w:body><w:p><w:r><w:t>Meeting minutes (example)</w:t></w:r></w:p></w:body></w:document>");
    const minutes = await parseDailyReportDocument(await zip.generateAsync({ type: "nodebuffer" }));
    expect(minutes.errors.map(item => item.code)).toEqual(["NOT_A_DAILY_REPORT"]);
    expect(minutes.missing).toHaveLength(10);
  });

  it("the small readers: headings, quantities, dates, temperature and working hours", () => {
    expect(sectionOfHeading("2. Equipment Used")).toBe("equipment");
    expect(sectionOfHeading("4. Inspections (Work Inspection Requests / Requests for Information)")).toBe("inspections");
    expect(sectionOfHeading("٨. خطة الغد")).toBe("tomorrow");
    expect(sectionOfHeading("PHOTOS")).toBe("photos");
    expect(sectionOfHeading("Equipment Capacity / Size Quantity")).toBeNull(); // a table's header line is no heading
    expect(quantityOf("36 (Lm)")).toEqual({ value: 36, unit: "Lm" });
    expect(quantityOf("1,250.5 m3")).toEqual({ value: 1250.5, unit: "m3" });
    expect(quantityOf("---")).toBeNull();
    expect(documentDate("13/Dec/2026")).toBe("2026-12-13");
    expect(documentDate("2026-12-13")).toBe("2026-12-13");
    expect(documentDate("31/02/2026")).toBeNull();
    expect(temperatureOf("12 - 19 °C")).toBe(19);
    expect(temperatureOf("22 °C")).toBe(22);
    expect(workHoursOf("6:30 AM to 4:30 PM")).toBe(10);
    expect(workHoursOf("07:00 - 16:30")).toBe(9.5);
    expect(workHoursOf("10 hours")).toBe(10);
    // a heading read from an Arabic PDF: the number's dot first, a ligature's letters swapped
    expect(sectionOfHeading(".1 القوى العاملة")).toBe("manpower");
    expect(sectionOfHeading(".3 اإلنجاز اليومي")).toBe("work");
    expect(sectionOfHeading("اإلنجاز اليومي")).toBe("work");
    expect(sectionOfHeading("المجاز اليومي")).toBeNull();
  });
});
