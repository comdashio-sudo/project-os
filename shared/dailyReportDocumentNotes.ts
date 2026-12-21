// «استيراد التقرير اليومي (Word / PDF)»: the words of the notes block the import writes at the end of the report's summary (server/dailyReportDocumentImport.ts),
// in the importer's language. The block opens with «— title —»; a later import finds it by any of the three titles and replaces it, never the text above it.
export type DocumentLocale = "ar" | "en" | "ur";
const LABELS = {
  ar: { title: "من التقرير اليومي المستورد", reportNo: "رقم التقرير في الملف", area: "المنطقة", weather: "الطقس", temperature: "الحرارة", wind: "الرياح", workingHours: "ساعات العمل", unit: "الوحدة", cumulative: "التراكمي حتى تاريخه", remarks: "ملاحظات", supplier: "المورد", approval: "طلب الاعتماد / الحالة", materials: "المواد المستلمة", hse: "السلامة" },
  en: { title: "From the imported daily report", reportNo: "Report No. in the file", area: "Area", weather: "Weather", temperature: "Temperature", wind: "Wind", workingHours: "Working hours", unit: "Unit", cumulative: "Cumulative to date", remarks: "Remarks", supplier: "Supplier", approval: "Approval request / status", materials: "Materials received", hse: "HSE" },
  ur: { title: "درآمد شدہ روزانہ رپورٹ سے", reportNo: "فائل میں رپورٹ نمبر", area: "علاقہ", weather: "موسم", temperature: "درجۂ حرارت", wind: "ہوا", workingHours: "کام کے گھنٹے", unit: "اکائی", cumulative: "آج تک مجموعی", remarks: "تبصرے", supplier: "سپلائر", approval: "منظوری کی درخواست / حالت", materials: "موصولہ مواد", hse: "حفاظت" },
} as const;
export const documentNoteLabels = (locale: DocumentLocale) => LABELS[locale] ?? LABELS.ar;
export const DOCUMENT_NOTES_TITLES = Object.values(LABELS).map(labels => labels.title);
