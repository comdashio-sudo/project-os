/**
 * A month of Saudi e-invoices at once (coordinator 2026-12-24): each file lands in one of three groups and never moves up one.
 *   exact: the invoice's own XML (a file, or embedded in a PDF/A-3), recomputed (server/zatcaInvoice.ts), then checked across the month: the same
 *          invoice twice, one number with different figures, the buyer's own VAT number different on some, credit notes tied to their invoice, and
 *          gaps in a seller's counter said as a question (a seller invoices others too).
 *   qr:    no XML, but the invoice's QR read from a PNG or from a picture in a PDF: its five fields shown, and the buyer asked to compare its total
 *          with the printed one. No verdict.
 *   none:  nothing structured: each file named with why, and a message the buyer can send the supplier asking for the XML or PDF/A-3.
 * The result's first line is the counts; the workbook has live formulas, the differences first, then the invoices, then what was not checked.
 */
import "./pdfjsNode"; // first: pdf.js needs a DOMMatrix when it loads, and the bundled server has no canvas package to take one from
import ExcelJS from "exceljs";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import { checkZatcaFile, readQr, XML_LIMIT, type UblProblem, type ZatcaCheck, type ZatcaResult } from "./zatcaInvoice";

export const FILE_LIMIT = 15 * 1024 * 1024;
const PIXEL_LIMIT = 25_000_000;
type Exact = Extract<ZatcaResult, { structured: true }>;
export type QrFields = { seller: string; vatNumber: string; time: string; total: string; vat: string };
export type Filed =
  | { name: string; group: "exact"; result: Exact }
  | { name: string; group: "qr"; qr: QrFields; from: "png" | "pdf" | "jpeg" }
  | { name: string; group: "none"; reason: string; missing?: string[]; problems?: UblProblem[]; invoiceId?: string; sellerVat?: string; icv?: number };

/** The QR of a simplified invoice, read from the picture's pixels (jsQR): only a QR whose TLV gives a seller and a total counts. A phone photo is
 *  tried at about 1,600 pixels on its long side first (faster, and jsQR finds a code better there), then as it is. */
function qrFromPixels(rgba: Uint8ClampedArray, width: number, height: number): QrFields | null {
  if (width * height > PIXEL_LIMIT) return null;
  const long = Math.max(width, height);
  if (long > 2000) {
    const f = Math.ceil(long / 1600); const w = Math.floor(width / f), h = Math.floor(height / f); const small = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4; const i = ((y * f) * width + x * f) * 4; small[o] = rgba[i]; small[o + 1] = rgba[i + 1]; small[o + 2] = rgba[i + 2]; small[o + 3] = 255; }
    const hit = decodeQr(small, w, h); if (hit) return hit;
  }
  return decodeQr(rgba, width, height);
}
function decodeQr(rgba: Uint8ClampedArray, width: number, height: number): QrFields | null {
  const code = jsQR(rgba, width, height, { inversionAttempts: "attemptBoth" });
  const tlv = code ? readQr(code.data) : null;
  return tlv ? { seller: tlv[1] ?? "", vatNumber: tlv[2] ?? "", time: tlv[3] ?? "", total: tlv[4] ?? "", vat: tlv[5] ?? "" } : null;
}
async function qrFromPdf(bytes: Buffer): Promise<QrFields | null> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const g = globalThis as unknown as { pdfjsWorker?: unknown };
  // @ts-expect-error -- the worker module ships no type declarations; only its WorkerMessageHandler is read, by pdf.js itself
  if (!g.pdfjsWorker) g.pdfjsWorker = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  // pdf.js decodes a JPEG picture itself, to pixels, when it is not offered a browser's own image decoder
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, disableFontFace: true, verbosity: 0, isOffscreenCanvasSupported: false, isImageDecoderSupported: false } as Parameters<typeof pdfjs.getDocument>[0]).promise;
  try {
    for (let p = 1; p <= Math.min(pdf.numPages, 3); p++) {
      const page = await pdf.getPage(p);
      const ops = await page.getOperatorList();
      for (let i = 0; i < ops.fnArray.length; i++) {
        if (ops.fnArray[i] !== pdfjs.OPS.paintImageXObject) continue;
        const im = await new Promise<{ width: number; height: number; kind: number; data?: Uint8ClampedArray | Uint8Array }>(resolve => page.objs.get(ops.argsArray[i][0], resolve));
        if (!im?.data || im.width * im.height > PIXEL_LIMIT) continue;
        const n = im.width * im.height; const rgba = new Uint8ClampedArray(n * 4);
        if (im.kind === 3) rgba.set(im.data.subarray(0, n * 4));
        else if (im.kind === 1 && im.data.length >= n) for (let k = 0; k < n; k++) { rgba[k * 4] = rgba[k * 4 + 1] = rgba[k * 4 + 2] = im.data[k]; rgba[k * 4 + 3] = 255; }
        else if (im.kind === 2) for (let k = 0; k < n; k++) { rgba[k * 4] = im.data[k * 3]; rgba[k * 4 + 1] = im.data[k * 3 + 1]; rgba[k * 4 + 2] = im.data[k * 3 + 2]; rgba[k * 4 + 3] = 255; }
        else continue;
        const qr = qrFromPixels(rgba, im.width, im.height);
        if (qr) return qr;
      }
    }
    return null;
  } finally { await pdf.destroy(); }
}

/** A JPEG as the one picture of a one-page PDF (its own bytes, DCTDecode), or null when its size can't be read. */
function jpegAsPdf(jpeg: Buffer): Buffer | null {
  let i = 2, w = 0, h = 0, comps = 3;
  while (i + 9 < jpeg.length) {
    if (jpeg[i] !== 0xff) { i++; continue; }
    const m = jpeg[i + 1]; if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
    const len = jpeg.readUInt16BE(i + 2);
    if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) { h = jpeg.readUInt16BE(i + 5); w = jpeg.readUInt16BE(i + 7); comps = jpeg[i + 9]; break; }
    i += 2 + len;
  }
  if (!w || !h || w * h > PIXEL_LIMIT || ![1, 3].includes(comps)) return null;
  const content = Buffer.from(`q ${w} 0 0 ${h} 0 0 cm /Im1 Do Q`);
  const objs = [Buffer.from("<< /Type /Catalog /Pages 2 0 R >>"), Buffer.from("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"), Buffer.from(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im1 5 0 R >> >> /Contents 4 0 R >>`),
    Buffer.concat([Buffer.from(`<< /Length ${content.length} >>\nstream\n`), content, Buffer.from("\nendstream")]),
    Buffer.concat([Buffer.from(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /${comps === 1 ? "DeviceGray" : "DeviceRGB"} /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`), jpeg, Buffer.from("\nendstream")])];
  const parts = [Buffer.from("%PDF-1.7\n")]; const off: number[] = []; let at = parts[0].length;
  objs.forEach((o, k) => { off.push(at); const b = Buffer.concat([Buffer.from(`${k + 1} 0 obj\n`), o, Buffer.from("\nendobj\n")]); parts.push(b); at += b.length; });
  parts.push(Buffer.from(`xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map(o => `${String(o).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${at}\n%%EOF\n`));
  return Buffer.concat(parts);
}

/** One file, into its group. */
export async function fileOf(bytes: Buffer, name: string): Promise<Filed> {
  if (bytes.length > FILE_LIMIT) return { name, group: "none", reason: "TOO_BIG" };
  const head = bytes.subarray(0, 8);
  const isPdf = head.subarray(0, 5).toString("latin1") === "%PDF-";
  const isPng = head.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  if (isPng) {
    try { const img = PNG.sync.read(bytes); const qr = qrFromPixels(new Uint8ClampedArray(img.data), img.width, img.height); return qr ? { name, group: "qr", qr, from: "png" } : { name, group: "none", reason: "NO_DATA" }; }
    catch { return { name, group: "none", reason: "UNREADABLE" }; }
  }
  // a JPEG (a phone photo of a receipt): wrapped as one picture in a PDF so pdf.js decodes it, then its QR read; one it cannot find is said as a
  // picture whose code was not read, never as a file with no data (coordinator 2026-12-24)
  if (head[0] === 0xff && head[1] === 0xd8) {
    const pdf = jpegAsPdf(bytes);
    const qr = pdf ? await qrFromPdf(pdf).catch(() => null) : null;
    return qr ? { name, group: "qr", qr, from: "jpeg" } : { name, group: "none", reason: "PICTURE_NOT_READ" };
  }
  if (!isPdf && bytes.length > XML_LIMIT) return { name, group: "none", reason: "TOO_BIG" };
  const r: ZatcaResult = await checkZatcaFile(bytes, name).catch((): ZatcaResult => ({ structured: false, reason: "UNREADABLE" }));
  if (r.structured) return { name, group: "exact", result: r };
  // a PDF/A-3 whose own XML breaks the standard stays named as such: a file never moves up a group, and never down to its picture
  if (isPdf && r.reason === "NO_EMBEDDED_XML") {
    const qr = await qrFromPdf(bytes).catch(() => null);
    return qr ? { name, group: "qr", qr, from: "pdf" } : { name, group: "none", reason: "NO_DATA" };
  }

  return { name, group: "none", reason: r.reason === "NOT_XML" ? "NOT_SUPPORTED" : r.reason, ...(r.missing ? { missing: r.missing } : {}), ...(r.problems ? { problems: r.problems } : {}), ...(r.invoiceId ? { invoiceId: r.invoiceId } : {}) };
}

/** says: the figure as the invoice states it; should: as the standard's arithmetic gives it (where the finding is about one figure) */
/** `notice`: a question in its own group, about something that may well be right (coordinator 2026-12-25): never a fault, never in the VAT difference */
export type Finding = { level: "fault" | "question"; notice?: true; more?: string[]; code: string; files: string[]; seller?: string; invoice?: string; detail: string; ar: string; says?: string; should?: string };
// what each finding says, in Arabic, with its own figures (computed by us, then as the file states it)
const AR: Record<string, string> = {
  LINE_NET: "الكمية × السعر (± خصم السطر ورسمه) لا تساوي صافي السطر", LINE_VAT: "صافي السطر × نسبته لا يساوي ضريبة السطر", LINE_WITH_VAT: "صافي السطر + ضريبته لا يساوي مبلغه شامل الضريبة",
  LINES_SUM: "مجموع صوافي الأسطر لا يساوي إجمالي البنود", ALLOWANCES_SUM: "مجموع الخصومات لا يساوي إجمالي الخصومات", CHARGES_SUM: "مجموع الرسوم لا يساوي إجمالي الرسوم",
  ALLOWANCE_AMOUNT: "أساس الخصم × نسبته لا يساوي مبلغه", CHARGE_AMOUNT: "أساس الرسم × نسبته لا يساوي مبلغه", BEFORE_VAT: "إجمالي البنود − الخصومات + الرسوم لا يساوي المبلغ قبل الضريبة",
  VAT_TAXABLE: "أسطر الفئة وخصوماتها لا تساوي المبلغ الخاضع لها", VAT_AMOUNT: "المبلغ الخاضع × النسبة لا يساوي ضريبة الفئة", VAT_CATEGORY_MISSING: "أسطر بفئة ونسبة ليس لها سطر في تفصيل الضريبة",
  VAT_TOTAL: "ضرائب الفئات لا تساوي إجمالي الضريبة", TOTAL_WITH_VAT: "المبلغ قبل الضريبة + الضريبة لا يساوي الإجمالي شامل الضريبة", PAYABLE: "الإجمالي − المدفوع مقدماً + التقريب لا يساوي المستحق",
  QR_TOTAL: "الإجمالي في رمز QR يختلف عن إجمالي الملف", QR_VAT: "الضريبة في رمز QR تختلف عن ضريبة الملف", QR_SELLER_VAT: "الرقم الضريبي في رمز QR يختلف عن رقم المورد في الملف", QR_READ: "رمز QR في الملف لا يُقرأ",
  SELLER_VAT_FORM: "الرقم الضريبي للمورد ليس 15 رقماً يبدأ وينتهي بـ3",
  DUPLICATE: "الفاتورة نفسها مكررة", SAME_NUMBER_DIFFERENT: "رقم فاتورة واحد بأرقام مختلفة", SAME_UUID: "معرّف UUID واحد على فواتير مختلفة",
  BUYER_VAT_DIFFERS: "رقمك الضريبي مختلف في هذه الفواتير عن أغلب فواتير الشهر", NOTE_NO_REFERENCE: "إشعار لا يذكر الفاتورة التي يخصها",
  NOTE_ORIGINAL_NOT_HERE: "إشعار على فاتورة ليست ضمن ملفات هذا الشهر", CREDIT_OVER_INVOICE: "إشعار دائن أكبر من فاتورته",
  COUNTER_GAP: "عدّاد فواتير المورد يقفز: طبيعي إن كانت الأرقام الناقصة لعملاء آخرين، وتستحق النظر إن كانت لك",
  // the rules of the standard beyond the arithmetic (server/zatcaRules.ts)
  VAT_TOTALS_AGREE: "إجماليا الضريبة في الملف مختلفان", VAT_TOTAL_TAX_CURRENCY: "إجمالي الضريبة بالريال لا يوافق إجمالي الضريبة × سعر الصرف المذكور في الملف",
  VAT_TOTAL_NO_RATE: "لا يذكر الملف سعر صرف، فلم نتحقق من إجمالي الضريبة بالريال", CATEGORY_RATE: "نسبة الضريبة لا تناسب فئتها (الأساسية 15%، والصفرية والمعفاة وغير الخاضعة 0%)", ZERO_VAT: "ضريبة فئة صفرية أو معفاة أو غير خاضعة ليست صفراً",
  CATEGORY_CODE: "رمز فئة ضريبية غير معروف (المسموح S وZ وE وO)", S_WITH_REASON: "تفصيل بالنسبة الأساسية يحمل سبب إعفاء", EXEMPTION_CODE: "رمز سبب الإعفاء لا يناسب فئته أو ليس في قائمة الهيئة", EXEMPTION_TEXT: "نص سبب الإعفاء لا يوافق نص رمزه في معيار الهيئة: تأكد من المورد",
  O_WITH_OTHER_ALLOWANCE: "فاتورة فيها تفصيل غير خاضع للضريبة وخصم على الفاتورة بفئة أخرى", BUYER_VAT_FORM: "رقمك الضريبي في الفاتورة ليس 15 رقماً يبدأ وينتهي بـ3", EXPORT_BUYER_VAT: "فاتورة تصدير تحمل رقماً ضريبياً للمشتري",
  SELLER_ID: "رقم المورد الآخر (السجل التجاري أو ما يماثله) ناقص أو بصيغة غير مقبولة", BUYER_ID: "رقم المشتري الآخر بصيغة غير مقبولة أو من نوع غير مقبول", PROFILE: "نوع العملية في الملف ليس reporting:1.0",
  UUID_FORM: "معرّف UUID فيه أحرف غير مسموحة", ISSUE_DATE_FUTURE: "تاريخ الإصدار بعد تاريخ اليوم", TIME_FORM: "وقت الإصدار ليس بصيغة ساعة:دقيقة:ثانية", EXPORT_SELF_BILLED: "فاتورة تصدير بفوترة ذاتية",
  SIMPLIFIED_FLAGS: "فاتورة مبسطة بعلامة تصدير أو فوترة ذاتية", TAX_CURRENCY: "عملة الضريبة ليست الريال", CURRENCY_CODE: "رمز عملة ليس من قائمة ISO 4217", CURRENCY_ID: "مبلغ بعملة غير عملة الفاتورة",
  ICV_FORM: "عدّاد الفاتورة فيه غير الأرقام", PIH_FORM: "بصمة الفاتورة السابقة ليست بالصيغة المطلوبة", PIH_LENGTH: "بصمة الفاتورة السابقة ليست بطول بصمة SHA-256 الذي يطلبه المعيار: تأكد من المورد", SIGNATURE_IDS: "معرّفات الختم الرقمي غير ما يحدده المعيار", SIGNATURE_METHOD: "طريقة الختم الرقمي غير ما يحدده المعيار",
  MIME_CODE: "نوع مرفق في الملف ليس من الأنواع التي نعرفها في قائمة الهيئة", ADDRESS_FORM: "رقم المبنى أو الرمز البريدي بغير عدد الأرقام المطلوب", COUNTRY_CODE: "رمز دولة غير معروف", SUPPLY_DATES: "تاريخ نهاية التوريد قبل تاريخ بدايته",
  DATE_FORM: "تاريخ بغير الصيغة YYYY-MM-DD", PAYMENT_MEANS: "رمز وسيلة الدفع ليس من القائمة التي نعرفها", TAX_TOTALS: "أكثر من إجمالي ضريبة واحد من النوع نفسه", DECIMALS: "مبلغ بأكثر من خانتين عشريتين",
  PERCENT_FORM: "نسبة بغير الصيغة المطلوبة (0 إلى 100، بخانتين عشريتين، دون علامة %)", INDICATOR_FORM: "مؤشر الخصم أو الرسم بغير false أو true", BASE_QUANTITY: "كمية الأساس للسعر ليست أكبر من صفر",
  PRICE_ALLOWANCE: "خصم أو رسم على سعر الوحدة نفسه: راجعه مع المورد", NET_PRICE: "السعر الإجمالي − خصم السعر لا يساوي السعر الصافي", CHARGE_CODE: "رمز سبب الرسم ليس من قائمة UNTDID 7161",
  PREPAY_TYPE: "نوع مستند الدفعة المقدمة ليس 386", PREPAY_VAT: "ضريبة الدفعة المقدمة لا تساوي مبلغها الخاضع × نسبتها", PREPAID_SUM: "الدفعات المقدمة (الخاضع + الضريبة) لا تساوي المبلغ المدفوع مقدماً", PREPAY_LINE_NOT_ZERO: "سطر الدفعة المقدمة لا يُظهر أصفاراً",
  MISSING_FIELD: "حقل يطلبه المعيار ناقص", RATE_FIVE: "نسبة 5% كانت النسبة الأساسية قبل 1 يوليو 2020، ولا تصح اليوم إلا لتوريد يعود لما قبل ذلك التاريخ ضمن الأحكام الانتقالية: تأكد من المورد", QR_VAT_TOO_HIGH: "الضريبة في رمز QR أكبر مما تحمله نسبة 15% من إجماليه: اسأل المورد", NEGATIVE: "مبلغ أو كمية بالسالب", FIELD_LENGTH: "حقل أطول أو أقصر مما تسمح به الهيئة", ID_FORM: "رقم تعريف يبدو غير صحيح: راجعه مع المورد",
  ITEM_NAME: "اسم الصنف أرقام فقط، والهيئة تطلب وصفاً واضحاً", SELLER_IS_BUYER: "الرقم الضريبي للمورد هو رقمك نفسه", CONTACT_FORM: "رقم جوال المشتري أو بريده بغير الصيغة المطلوبة", EXCHANGE_RATE: "سعر الصرف في الملف ناقص أو بعملة غير عملتي الفاتورة",
  B2G: "فاتورة لجهة حكومية ينقصها رقم العقد أو الشكل القانوني", VAT_TOTALS_SAME: "فاتورة بعملة أجنبية تذكر إجمالي الضريبة نفسه بالعملتين",
};
/** what a MISSING_FIELD finding lacks, in Arabic, by its rule */
const FIELD_AR: Record<string, string> = {
  "BR-06": "اسم المورد", "BR-08": "عنوان المورد", "BR-09": "رمز دولة المورد", "BR-10": "عنوان المشتري", "BR-21": "رقم السطر", "BR-25": "اسم الصنف", "BR-31": "مبلغ الخصم", "BR-32": "فئة ضريبة الخصم",
  "BR-36": "مبلغ الرسم", "BR-37": "فئة ضريبة الرسم", "BR-41": "مبلغ خصم السطر", "BR-43": "مبلغ رسم السطر", "BR-45": "المبلغ الخاضع في التفصيل الضريبي", "BR-46": "الضريبة في التفصيل الضريبي", "BR-47": "فئة التفصيل الضريبي",
  "BR-48": "نسبة الضريبة", "BR-49": "رمز وسيلة الدفع", "BR-53": "إجمالي الضريبة بالريال", "BR-55": "رقم الفاتورة المشار إليها", "BR-KSA-09": "جزء من عنوان المورد", "BR-KSA-10": "جزء من عنوان المشتري", "BR-KSA-15": "تاريخ التوريد",
  "BR-KSA-17": "سبب إصدار الإشعار", "BR-KSA-19": "رمز سبب الرسم", "BR-KSA-20": "رمز سبب رسم السطر", "BR-KSA-21": "سبب الرسم", "BR-KSA-22": "سبب رسم السطر", "BR-KSA-23": "رمز سبب الإعفاء", "BR-KSA-24": "رمز سبب عدم الخضوع",
  "BR-KSA-25": "اسم المشتري", "BR-KSA-27": "رمز QR", "BR-KSA-33": "عدّاد الفاتورة", "BR-KSA-35": "تاريخ التوريد", "BR-KSA-42": "اسم المشتري", "BR-KSA-52": "ضريبة السطر", "BR-KSA-53": "مبلغ السطر شامل الضريبة",
  "BR-KSA-56": "الفاتورة التي صدر عنها الإشعار", "BR-KSA-60": "الختم الرقمي للفاتورة المبسطة", "BR-KSA-61": "بصمة الفاتورة السابقة", "BR-KSA-63": "جزء من عنوان المشتري السعودي", "BR-KSA-68": "رمز عملة الضريبة",
  "BR-KSA-69": "رمز سبب النسبة الصفرية", "BR-KSA-70": "وقت الإصدار", "BR-KSA-71": "اسم المشتري في الفاتورة المجمّعة", "BR-KSA-72": "تاريخا بداية التوريد ونهايته", "BR-KSA-73": "تفاصيل الدفعة المقدمة", "BR-KSA-75": "تفاصيل الدفعة المقدمة",
  "BR-KSA-81": "رقم المشتري الآخر (لا رقم ضريبي له)", "BR-52": "مرجع مستند مرفق", "BR-54": "اسم خاصية الصنف وقيمتها", "BR-KSA-87": "تفاصيل سعر الصرف", "BR-KSA-93": "رمز سبب النسبة الصفرية للدفعة المقدمة", "BR-KSA-94": "رمز سبب إعفاء الدفعة المقدمة", "BR-KSA-95": "رمز سبب عدم خضوع الدفعة المقدمة", "BR-KSA-96": "نص سبب إعفاء الدفعة المقدمة", "BR-KSA-99": "رقمك الضريبي (الحقل موجود وفارغ)", "BR-KSA-83": "نص سبب الإعفاء", "BR-KSA-EN16931-04": "أساس الخصم أو الرسم", "BR-KSA-EN16931-05": "نسبة الخصم أو الرسم",
};
const ARITHMETIC_CODES = new Set(["LINE_NET", "LINE_VAT", "LINE_WITH_VAT", "LINES_SUM", "ALLOWANCES_SUM", "CHARGES_SUM", "ALLOWANCE_AMOUNT", "CHARGE_AMOUNT", "BEFORE_VAT", "VAT_TAXABLE", "VAT_AMOUNT", "VAT_TOTAL", "VAT_TOTALS_AGREE", "TOTAL_WITH_VAT", "PAYABLE", "VAT_TOTAL_TAX_CURRENCY", "PREPAY_VAT", "PREPAID_SUM", "NET_PRICE", "QR_TOTAL", "QR_VAT"]);
const HALALA_CODES = new Set(["VAT_AMOUNT", "LINE_VAT", "LINE_WITH_VAT", "VAT_TOTAL", "VAT_TOTALS_AGREE", "TOTAL_WITH_VAT", "PAYABLE", "VAT_TOTAL_TAX_CURRENCY", "PREPAY_VAT"]);
export type MonthReport = {
  counts: { exact: number; qr: number; none: number; pictures: number; broken: number };
  countsLine: { ar: string; en: string };
  /** what no file was checked against, named once for the month (coordinator 2026-12-24) */
  notCoveredLine: { ar: string; en: string };
  findings: Finding[]; // across the month, and each file's own failed checks
  files: Filed[];
  buyerVat: string | null;
};

const money = (t: string | null) => (t === null ? null : Number(t)); // for comparing two totals, never for arithmetic
/** The month across its exact files. */
export function monthOf(files: Filed[]): MonthReport {
  const exact = files.filter((f): f is Extract<Filed, { group: "exact" }> => f.group === "exact");
  const findings: Finding[] = [];
  for (const f of exact) for (const c of f.result.checks.filter((x: ZatcaCheck) => !x.ok))
    findings.push({ level: c.level ?? "fault", code: c.code, files: [f.name], seller: f.result.invoice.sellerName ?? undefined, invoice: f.result.invoice.id ?? undefined, ...(c.computed !== undefined && c.stated !== undefined ? { says: c.stated, should: c.computed } : {}), detail: c.computed !== undefined ? `${c.detail}: ${c.computed} / ${c.stated}` : c.detail,
      ar: `${c.line ? `السطر ${c.line}: ` : ""}${c.code === "MISSING_FIELD" && c.rule && FIELD_AR[c.rule] ? `ناقص: ${FIELD_AR[c.rule]}` : AR[c.code] ?? c.code}${c.computed !== undefined && c.stated !== undefined ? `: ${ARITHMETIC_CODES.has(c.code) ? "المحسوب" : "المطلوب"} ${c.computed} والمكتوب ${c.stated}` : c.stated ? `: ${c.stated}` : ""}${c.level === "question" && HALALA_CODES.has(c.code) ? " (فرق هللات قليلة: قد يكون تقريباً على مستوى السطر)" : ""}${c.rule && /^BR-|^VAT-LAW/.test(c.rule) ? ` [${c.rule}]` : ""}` });
  // the same seller and invoice number: the same figures twice is the same invoice twice; other figures under one number is a difference
  const byNumber = new Map<string, typeof exact>();
  for (const f of exact) { const k = `${f.result.invoice.sellerVat}|${f.result.invoice.id}|${f.result.invoice.document}`; byNumber.set(k, [...(byNumber.get(k) ?? []), f]); }
  for (const group of Array.from(byNumber.values())) if (group.length > 1) {
    const inv = group[0].result.invoice;
    const same = group.every(g => g.result.invoice.total === inv.total && g.result.invoice.vat === inv.vat && g.result.invoice.taxExclusive === inv.taxExclusive);
    findings.push(same
      ? { level: "fault", ar: "", code: "DUPLICATE", files: group.map(g => g.name), seller: inv.sellerName ?? undefined, invoice: inv.id ?? undefined, detail: `the same invoice ${group.length} times (total ${inv.total})` }
      : { level: "fault", ar: "", code: "SAME_NUMBER_DIFFERENT", files: group.map(g => g.name), seller: inv.sellerName ?? undefined, invoice: inv.id ?? undefined, detail: `one invoice number with different figures: ${group.map(g => g.result.invoice.total).join(" / ")}` });
  }
  // one UUID on two different invoices
  const byUuid = new Map<string, typeof exact>();
  for (const f of exact) if (f.result.invoice.uuid) byUuid.set(f.result.invoice.uuid, [...(byUuid.get(f.result.invoice.uuid) ?? []), f]);
  for (const group of Array.from(byUuid.values())) if (group.length > 1 && new Set(group.map(g => `${g.result.invoice.sellerVat}|${g.result.invoice.id}`)).size > 1)
    findings.push({ level: "fault", code: "SAME_UUID", ar: "", files: group.map(g => g.name), detail: `one UUID on ${group.length} different invoices` });
  // the buyer's own VAT number: the one most invoices carry is theirs; another on some invoices is asked about
  const buyerCount = new Map<string, number>();
  for (const f of exact) { const v = f.result.invoice.buyerVat; if (v) buyerCount.set(v, (buyerCount.get(v) ?? 0) + 1); }
  const buyerVat = Array.from(buyerCount.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const otherBuyer = exact.filter(f => f.result.invoice.buyerVat && buyerVat && f.result.invoice.buyerVat !== buyerVat);
  if (otherBuyer.length && buyerVat) findings.push({ level: "question", code: "BUYER_VAT_DIFFERS", files: otherBuyer.map(f => f.name), ar: `${AR.BUYER_VAT_DIFFERS}: أغلبها ${buyerVat}، وفي هذه ${Array.from(new Set(otherBuyer.map(f => f.result.invoice.buyerVat))).join("، ")}`, detail: `the buyer's VAT number is ${buyerVat} on most invoices, and other on these: ${Array.from(new Set(otherBuyer.map(f => f.result.invoice.buyerVat))).join(", ")}` });
  // a credit or debit note against its invoice in the month
  for (const f of exact.filter(x => x.result.invoice.document === "credit" || x.result.invoice.document === "debit")) {
    const ref = f.result.invoice.billingRef;
    const original = ref ? exact.find(o => o.result.invoice.document === "invoice" && o.result.invoice.id === ref && o.result.invoice.sellerVat === f.result.invoice.sellerVat) : undefined;
    if (!ref) findings.push({ level: "question", code: "NOTE_NO_REFERENCE", ar: "", files: [f.name], invoice: f.result.invoice.id ?? undefined, detail: "a credit or debit note that names no invoice" });
    else if (!original) findings.push({ level: "question", code: "NOTE_ORIGINAL_NOT_HERE", files: [f.name], invoice: f.result.invoice.id ?? undefined, ar: `${AR.NOTE_ORIGINAL_NOT_HERE}: ${ref}`, detail: `a note against invoice ${ref}, which is not among this month's files` });
    else if (f.result.invoice.document === "credit" && (money(f.result.invoice.total) ?? 0) > (money(original.result.invoice.total) ?? 0))
      findings.push({ level: "fault", code: "CREDIT_OVER_INVOICE", files: [f.name, original.name], invoice: ref, ar: `${AR.CREDIT_OVER_INVOICE}: الإشعار ${f.result.invoice.total} والفاتورة ${original.result.invoice.total}`, detail: `a credit note of ${f.result.invoice.total} against an invoice of ${original.result.invoice.total}` });
  }
  // gaps in a seller's counter (ICV): a question, never a fault, since a seller's counter also counts its invoices to others
  const bySeller = new Map<string, number[]>();
  for (const f of exact) { const icv = Number(f.result.invoice.icv); if (f.result.invoice.sellerVat && Number.isInteger(icv)) bySeller.set(f.result.invoice.sellerVat, [...(bySeller.get(f.result.invoice.sellerVat) ?? []), icv]); }
  for (const [vat, icvs] of Array.from(bySeller.entries())) {
    const sorted = Array.from(new Set(icvs)).sort((a, b) => a - b);
    // numbers whose files are in this folder but weren't checked are not gaps: they are here (quality, 2026-12-25)
    const here = new Set(files.flatMap(f => (f.group === "none" && f.sellerVat === vat && f.icv !== undefined ? [f.icv] : [])));
    const missingNos: number[] = [];
    for (let i = 1; i < sorted.length; i++) for (let n = sorted[i - 1] + 1; n < sorted[i]; n++) if (!here.has(n)) missingNos.push(n);
    const gaps: string[] = [];
    for (let i = 0; i < missingNos.length; ) { let j = i; while (j + 1 < missingNos.length && missingNos[j + 1] === missingNos[j] + 1) j++; gaps.push(i === j ? String(missingNos[i]) : `${missingNos[i]}–${missingNos[j]}`); i = j + 1; }
    if (gaps.length) {
      const name = exact.find(f => f.result.invoice.sellerVat === vat)?.result.invoice.sellerName ?? vat;
      findings.push({ level: "question", code: "COUNTER_GAP", ar: "", files: exact.filter(f => f.result.invoice.sellerVat === vat).map(f => f.name), seller: name, detail: `the seller's counter skips ${gaps.join(", ")}: normal if those went to other customers; worth a look if they were yours` });
    }
  }
  // ── notices: three things an accountant would ask the supplier about, each a question in its own group and never a fault (coordinator, 2026-12-25)
  const sellers = new Map<string, typeof exact>();
  for (const f of exact) if (f.result.invoice.sellerVat) sellers.set(f.result.invoice.sellerVat, [...(sellers.get(f.result.invoice.sellerVat) ?? []), f]);
  // 1. one supplier's batch with another supplier's invoice in it: at least 5 invoices, 80% or more from one seller
  const main = Array.from(sellers.entries()).sort((a, b) => b[1].length - a[1].length)[0];
  if (main && main[1].length >= 5 && main[1].length / exact.length >= 0.8 && main[1].length < exact.length) {
    const mainName = main[1][0].result.invoice.sellerName ?? main[0];
    for (const [vat, group] of Array.from(sellers.entries())) if (vat !== main[0]) for (const f of group)
      findings.push({ level: "question", notice: true, code: "OTHER_SELLER", files: [f.name], seller: f.result.invoice.sellerName ?? vat, invoice: f.result.invoice.id ?? undefined,
        ar: `فاتورة من مورد آخر بين فواتير مورد واحد: ${main[1].length} من ${exact.length} من ${mainName}، وهذه من ${f.result.invoice.sellerName ?? vat}. هل هي من هذا الشهر وتخصّك؟`,
        detail: `${main[1].length} of ${exact.length} invoices are from ${main[0]}; this one is from ${vat}` });
  }
  // 2. a seller's issue dates against its own counter (ICV): a later number with an earlier date and time. One line per seller, with the count and the
  //    first pair; the other pairs under «show all» (coordinator, 2026-12-25: a shuffled batch raised one notice per pair)
  for (const [vat, group] of Array.from(sellers.entries())) {
    const dated = group.filter(f => Number.isInteger(Number(f.result.invoice.icv)) && f.result.invoice.issueDate)
      .map(f => ({ f, icv: Number(f.result.invoice.icv), at: `${f.result.invoice.issueDate}T${f.result.invoice.issueTime ?? "00:00:00"}` })).sort((a, b) => a.icv - b.icv);
    const pairs: Array<[(typeof dated)[number], (typeof dated)[number]]> = [];
    for (let i = 1; i < dated.length; i++) if (dated[i].icv > dated[i - 1].icv && dated[i].at < dated[i - 1].at) pairs.push([dated[i - 1], dated[i]]);
    if (!pairs.length) continue;
    const pairAr = ([a, b]: (typeof pairs)[number]) => `الفاتورة ${a.f.result.invoice.id ?? a.icv} (العدّاد ${a.icv}) بتاريخ \u2066${a.f.result.invoice.issueDate}\u2069، والفاتورة ${b.f.result.invoice.id ?? b.icv} (العدّاد ${b.icv}) بتاريخ \u2066${b.f.result.invoice.issueDate}\u2069`;
    const [a, b] = pairs[0];
    findings.push({ level: "question", notice: true, code: "DATE_AGAINST_COUNTER", files: Array.from(new Set(pairs.flatMap(([x, y]) => [x.f.name, y.f.name]))), seller: b.f.result.invoice.sellerName ?? vat, // one line for the seller: no one invoice in front of it
      ar: `${pairs.length === 1 ? "تاريخ فاتورة يسبق فاتورة قبلها" : `${pairs.length} مرات يسبق فيها تاريخ فاتورة فاتورةً قبلها`} في عدّاد المورد: ${pairAr(pairs[0])}. اسأل المورد أيّ التاريخين صحيح.`,
      ...(pairs.length > 1 ? { more: pairs.slice(1).map(pairAr) } : {}),
      detail: `${pairs.length} time(s) a later counter has an earlier date; first: counter ${b.icv} at ${b.at}, before counter ${a.icv} at ${a.at}` });
  }
  // 3. a simplified invoice over 1,000 riyals before VAT made out to a buyer with a VAT number: ZATCA's guideline on tax invoicing (4.1.1, 4.3.1)
  //    asks for a tax invoice above 1,000 riyals, and allows the simplified one below that or for a natural person not registered for VAT
  for (const f of exact) {
    const inv = f.result.invoice; const net = money(inv.taxExclusive);
    if (inv.type === "simplified" && inv.document === "invoice" && inv.buyerVat && net !== null && net > 1000)
      findings.push({ level: "question", notice: true, code: "SIMPLIFIED_LARGE_TO_COMPANY", files: [f.name], seller: inv.sellerName ?? undefined, invoice: inv.id ?? undefined,
        ar: `فاتورة مبسطة بمبلغ ${net.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ريال قبل الضريبة لمشترٍ له رقم ضريبي (${inv.buyerVat}): إرشادات الهيئة تطلب فاتورة ضريبية لما يزيد عن 1,000 ريال، والمبسطة لما دون ذلك أو لشخص غير مسجل في الضريبة. هل تطلب من المورد فاتورة ضريبية؟`,
        detail: `a simplified invoice of ${inv.taxExclusive} before VAT to buyer ${inv.buyerVat}` });
  }
  for (const f of findings) if (!f.ar) f.ar = `${AR[f.code] ?? f.code}${f.code === "DUPLICATE" ? ` (${f.files.length} مرات)` : f.code === "SAME_NUMBER_DIFFERENT" ? `: ${f.detail.split(": ")[1] ?? ""}` : f.code === "COUNTER_GAP" ? `: ${/skips ([^:]+):/.exec(f.detail)?.[1] ?? ""}` : ""}`;
  // a picture whose code wasn't read is counted on its own: it may well carry a QR, so it is never called a file with no data
  const pictures = files.filter(f => f.group === "none" && f.reason === "PICTURE_NOT_READ").length;
  // an XML file refused before its figures were checked holds data: it is never called a file with no data (quality, 2026-12-25)
  const broken = files.filter(f => f.group === "none" && (XML_BROKEN.has(f.reason) || (f.reason === "TOO_BIG" && /\.xml$/i.test(f.name)))).length;
  const counts = { exact: exact.length, qr: files.filter(f => f.group === "qr").length, none: files.filter(f => f.group === "none").length - pictures - broken, pictures, broken };
  return {
    counts, findings, files, buyerVat,
    notCoveredLine: {
      ar: "لم نتحقق في أي ملف من صحة التوقيع الرقمي وسلسلة البصمات، وتتحقق منها الهيئة عند اعتماد الفاتورة أو الإبلاغ عنها، ولا من إبلاغ الفاتورة المبسطة للهيئة خلال 24 ساعة، إذ لا يظهر ذلك في الملف. وفحصنا بنية UBL 2.1 في حقولها المطلوبة وأنواع قيمها دون ترتيب العناصر، فلا نقول إن الهيئة تقبل الملف.",
      en: "No file was checked for the digital stamp's and hash chain's values, which ZATCA checks when the invoice is cleared or reported, nor for a simplified invoice reported within 24 hours, which the file doesn't show. UBL 2.1 was checked for its required fields and data types, not for the order of elements, so nothing here says ZATCA accepts the file.",
    },
    countsLine: {
      // a file a rule of the standard didn't run on is never called fully checked (coordinator 2026-12-24): while the last pages of the standard are unread, none is
      ar: `${counts.exact} ${exact.some(f => f.result.structured && f.result.notCovered.length) ? "فُحصت بكل قواعد الهيئة عدا صحة التوقيع الرقمي وترتيب العناصر" : "فُحصت بالكامل"}، ${counts.qr} لها رمز فقط، ${counts.none} لا بيانات فيها${counts.broken ? `، ${counts.broken} ${counts.broken === 1 ? "ملف XML لم نفحص أرقامه" : counts.broken === 2 ? "ملفا XML لم نفحص أرقامهما" : counts.broken <= 10 ? "ملفات XML لم نفحص أرقامها" : "ملفاً XML لم نفحص أرقامها"}` : ""}${counts.pictures ? `، ${counts.pictures} ${counts.pictures === 1 ? "صورة" : "صور"} لم نقرأ ${counts.pictures === 1 ? "رمزها" : "رموزها"}` : ""}`,
      en: `${counts.exact} ${exact.some(f => f.result.structured && f.result.notCovered.length) ? "checked against every ZATCA rule but the digital stamp's validity and the order of elements" : "checked in full"}, ${counts.qr} with a QR only, ${counts.none} with no data${counts.broken ? `, ${counts.broken} XML file${counts.broken === 1 ? "" : "s"} whose figures weren't checked` : ""}${counts.pictures ? `, ${counts.pictures} picture${counts.pictures === 1 ? "" : "s"} whose code we didn't read` : ""}`,
    },
  };
}

/** files that are XML and hold data, refused before their figures were checked */
export const XML_BROKEN = new Set(["BREAKS_UBL", "BREAKS_STANDARD", "UNREADABLE", "DTD_REFUSED"]);
export const REASONS: Record<string, string> = {
  NO_DATA: "PDF أو صورة بلا ملف XML مضمّن ولا رمز QR مقروء",
  NO_EMBEDDED_XML: "PDF بلا ملف XML مضمّن",
  PICTURE_NOT_READ: "صورة، لم نقرأ رمزها",
  NOT_SUPPORTED: "نوع ملف لا يحمل بيانات فاتورة منظمة (مثل Word أو Excel)",
  UNREADABLE: "ملف XML غير سليم البنية، فلم أقرأ منه شيئاً",
  DTD_REFUSED: "ملف XML فيه تعريف نوع مستند أو كيانات، وهذا لا يكون في فاتورة، فرفضته دون قراءة",
  TOO_BIG: "الملف أكبر من حجم أي فاتورة، فلم أقرأه",
  BREAKS_STANDARD: "ملف XML لا يطابق معيار الهيئة:", BREAKS_UBL: "ملف XML لا يطابق بنية UBL 2.1 التي يقوم عليها معيار الهيئة، فلم نفحص قواعده:",
  NOT_AN_INVOICE: "ملف XML ليس فاتورة ولا إشعاراً",
};
/** The message a buyer can send a supplier whose file carried no data: asking for the file the rules already have them give. */
const UBL_AR: Record<UblProblem["problem"], string> = { NO_CURRENCY: "بلا رمز عملة (currencyID)", NO_MIME: "بلا نوع الملف المرفق (mimeCode)", NOT_NUMBER: "ليس رقماً", NOT_DATE: "ليس تاريخاً بصيغة YYYY-MM-DD", NOT_TIME: "ليس وقتاً بصيغة hh:mm:ss", NOT_BOOLEAN: "ليس true أو false", REPEATED: "مكرر، والمعيار يسمح به مرة واحدة", MISSING: "غير موجود، وهو مطلوب", NOT_VAT: "ليس VAT كما يحدد معيار الهيئة" };
/** why a file was refused, for an accountant: which invoice, which field, what is wrong with it */
export function refusalAr(f: { reason: string; missing?: string[]; problems?: UblProblem[]; invoiceId?: string }): string {
  const head = `${f.invoiceId ? `الفاتورة ${f.invoiceId}: ` : ""}${REASONS[f.reason] ?? f.reason}`;
  if (f.problems?.length) return `${head} ${f.problems.slice(0, 8).map(p => `${p.line ? `السطر ${p.line}: ` : ""}الحقل ${p.field.split("/").slice(-2).reverse().join(" في ")} ${UBL_AR[p.problem]}${p.got !== undefined && p.problem !== "REPEATED" ? ` («${p.got}»)` : p.problem === "REPEATED" ? ` (${p.got} مرات)` : ""}`).join("؛ ")}${f.problems.length > 8 ? `؛ و${f.problems.length - 8} غيرها` : ""}`;
  if (f.missing?.length) return `${head} ${f.missing.map(m => /^InvoiceTypeCode/.test(m) ? "رمز نوع الفاتورة ليس 388 أو 381 أو 383 أو 386، أو رمزه الفرعي ليس من 7 أو 9 أرقام" : m.startsWith("IssueDate (BT-2) not") ? "تاريخ الإصدار IssueDate ليس بصيغة YYYY-MM-DD" : /^at least one line/.test(m) ? "لا سطر فيه" : `ينقصه ${m}`).join("؛ ")}`;
  return head;
}
/** a QR-only receipt whose VAT is more than 15/115 of its total cannot be right at any rate the law allows today: asked, never passed over */
export function qrVatTooHigh(q: QrFields): boolean {
  const cents = (v: string) => (/^\d+(\.\d{1,2})?$/.test(v.trim()) ? BigInt(Math.round(Number(v) * 100)) : null);
  const t = cents(q.total), v = cents(q.vat);
  return t !== null && v !== null && v * BigInt(115) > t * BigInt(15) + BigInt(115); // a halala of rounding allowed
}
/** for an XML file that is there but can't be checked: a corrected copy, not the same file again */
export const supplierFix = (file: string) => `السلام عليكم، ملف الفاتورة «${file}» بصيغة XML لا يطابق معيار هيئة الزكاة والضريبة والجمارك للفوترة الإلكترونية، فلم نستطع فحصه. نرجو إرسال نسخة مصححة منه. وشكراً لكم.`;
export const supplierAsk = (file: string) => `السلام عليكم، نرجو إرسال الفاتورة الواردة في الملف «${file}» بصيغة XML، أو PDF/A-3 مضمّن فيه ملف XML، كما تطلب هيئة الزكاة والضريبة والجمارك في مرحلة الربط من الفوترة الإلكترونية. وشكراً لكم.`;

const LEVEL = { fault: "فرق", question: "سؤال" } as const;
/** One workbook: the differences first, then every exact invoice with its arithmetic as live formulas, then what was not checked. */
export async function monthBook(report: MonthReport): Promise<Buffer> {
  const book = new ExcelJS.Workbook();
  const rtl = { views: [{ rightToLeft: true, state: "frozen" as const, ySplit: 3 }] };
  const head = (sheet: ExcelJS.Worksheet, title: string, columns: string[]) => {
    sheet.addRow([title]); sheet.addRow([`${report.countsLine.ar}. ${report.notCoveredLine.ar}`]);
    const h = sheet.addRow(columns); h.font = { bold: true };
    sheet.getRow(1).font = { bold: true, size: 14 };
  };
  const diff = book.addWorksheet("الفروق", rtl);
  head(diff, "الفروق والأسئلة", ["النوع", "المورد", "رقم الفاتورة", "ما وجدته", "الملفات"]);
  const rank = (f: Finding) => (f.level === "fault" ? 0 : f.notice ? 2 : 1); // differences, then questions, then the notices in their own group
  const order = [...report.findings].sort((a, b) => rank(a) - rank(b));
  for (const f of order) diff.addRow([f.notice ? "للسؤال" : LEVEL[f.level], f.seller ?? "", f.invoice ?? "", f.more?.length ? `${f.ar}\nوأيضاً: ${f.more.join("؛ ")}` : f.ar, f.files.join("، ")]);
  if (!order.length) diff.addRow(["", "", "", "لا فروق ولا أسئلة في الفواتير المفحوصة بالكامل"]);
  diff.columns.forEach((c, i) => { c.width = [10, 26, 16, 70, 40][i]; });

  const inv = book.addWorksheet("الفواتير", rtl);
  head(inv, "الفواتير المفحوصة بالكامل", ["الملف", "المورد", "الرقم الضريبي للمورد", "رقم الفاتورة", "التاريخ", "النوع", "مجموع البنود", "الخصومات", "الرسوم", "قبل الضريبة", "الضريبة", "الإجمالي شامل الضريبة", "المدفوع مقدماً", "التقريب", "المستحق", "قبل الضريبة محسوباً", "الإجمالي محسوباً", "المستحق محسوباً", "النتيجة"]);
  const exact = report.files.filter((f): f is Extract<Filed, { group: "exact" }> => f.group === "exact");
  const n = (t: string | null) => (t === null ? null : Number(t));
  for (const f of exact) {
    const i = f.result.invoice; const r = inv.rowCount + 1;
    const own = f.result.verdict;
    inv.addRow([f.name, i.sellerName ?? "", i.sellerVat ?? "", i.id ?? "", i.issueDate ?? "", i.document === "credit" ? "إشعار دائن" : i.document === "debit" ? "إشعار مدين" : i.type === "simplified" ? "مبسطة" : "ضريبية",
      n(i.linesTotal), n(i.allowances), n(i.charges), n(i.taxExclusive), n(i.vat), n(i.total), n(i.prepaid), n(i.rounding), n(i.payable),
      // each formula carries its worked value too, so a preview that doesn't calculate still shows the figure (Excel recalculates on opening)
      { formula: `ROUND(G${r}-H${r}+I${r},2)`, result: Number(i.taxExclusive !== null && i.linesTotal !== null ? (Math.round((Number(i.linesTotal) - Number(i.allowances) + Number(i.charges)) * 100) / 100).toFixed(2) : 0) },
      { formula: `ROUND(J${r}+K${r},2)`, result: Math.round((Number(i.taxExclusive ?? 0) + Number(i.vat ?? 0)) * 100) / 100 },
      { formula: `ROUND(L${r}-M${r}+N${r},2)`, result: Math.round((Number(i.total ?? 0) - Number(i.prepaid) + Number(i.rounding)) * 100) / 100 },
      // the totals again as formulas the accountant can follow, with the file's own line and VAT checks
      { result: own === "ok" ? "يطابق" : own === "question" ? "سؤال" : "فرق", formula: `IF(AND(ROUND(P${r}-J${r},2)=0,ROUND(Q${r}-L${r},2)=0,ROUND(R${r}-O${r},2)=0,"${own}"="ok"),"يطابق",IF(AND(ROUND(P${r}-J${r},2)=0,ROUND(Q${r}-L${r},2)=0,ROUND(R${r}-O${r},2)=0,"${own}"="question"),"سؤال","فرق"))` }]);
  }
  // the month's totals of the invoices checked exactly, less their credit notes, as formulas over the rows above: never the whole month, and never
  // said to be ready for a return (coordinator 2026-12-24)
  if (exact.length) {
    const first = 4, last = inv.rowCount;
    const net = (col: string) => ({ formula: `SUMIF(F${first}:F${last},"<>إشعار دائن",${col}${first}:${col}${last})-SUMIF(F${first}:F${last},"إشعار دائن",${col}${first}:${col}${last})`, result: Math.round(exact.reduce((a, f) => a + (f.result.invoice.document === "credit" ? -1 : 1) * Number((col === "J" ? f.result.invoice.taxExclusive : col === "K" ? f.result.invoice.vat : f.result.invoice.total) ?? 0), 0) * 100) / 100 });
    const total = inv.addRow(["مجموع الفواتير المفحوصة بالكامل فقط (ناقص إشعاراتها الدائنة)، لا يشمل ما في ورقة «لم يُفحص»", "", "", "", "", "", null, null, null, net("J"), net("K"), net("L")]);
    total.font = { bold: true };
  }
  for (const col of [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]) inv.getColumn(col).numFmt = "#,##0.00";
  inv.columns.forEach((c, i) => { c.width = i < 2 ? 26 : 15; });

  const left = book.addWorksheet("لم يُفحص", rtl);
  head(left, "ما لم يُفحص بالكامل", ["الملف", "الحالة", "المورد", "الرقم الضريبي", "الوقت", "الإجمالي في الرمز", "الضريبة في الرمز", "ما المطلوب منك", "رسالة للمورد"]);
  for (const f of report.files) {
    if (f.group === "qr") left.addRow([f.name, "رمز QR فقط", f.qr.seller, f.qr.vatNumber, f.qr.time, Number(f.qr.total), Number(f.qr.vat), `${qrVatTooHigh(f.qr) ? `${AR.QR_VAT_TOO_HIGH}. ` : ""}قارن إجمالي الرمز بالإجمالي المطبوع على الفاتورة: لم أفحص البنود ولا الحساب`, supplierAsk(f.name)]);
    if (f.group === "none") left.addRow([f.name, f.reason === "PICTURE_NOT_READ" ? "صورة، لم نقرأ رمزها" : XML_BROKEN.has(f.reason) || (f.reason === "TOO_BIG" && /\.xml$/i.test(f.name)) ? "لم نفحص أرقامه" : "لا بيانات", "", "", "", null, null, refusalAr(f), supplierAsk(f.name)]);
  }
  left.getColumn(6).numFmt = "#,##0.00"; left.getColumn(7).numFmt = "#,##0.00";
  left.columns.forEach((c, i) => { c.width = [30, 14, 24, 18, 22, 16, 16, 60, 90][i]; });
  return Buffer.from(await book.xlsx.writeBuffer());
}

/** The whole month: files in, the report and the workbook out. */
/** True once pdf.js has loaded in this process. When it can't, a PDF or a photo is never called «no XML» or «not read»: the whole month is refused. */
let pdfReady: Promise<boolean> | null = null;
export const pdfReaderLoads = () => (pdfReady ??= import("pdfjs-dist/legacy/build/pdf.mjs").then(() => true, () => { pdfReady = null; return false; }));
export class PdfReaderUnavailable extends Error { constructor() { super("PROJECT_OS_XML_MONTH_PDF_UNAVAILABLE"); } }
const needsPdf = (bytes: Buffer) => bytes.subarray(0, 5).toString("latin1") === "%PDF-" || (bytes[0] === 0xff && bytes[1] === 0xd8);

export async function checkMonth(inputs: Array<{ name: string; bytes: Buffer }>) {
  if (inputs.some(x => needsPdf(x.bytes)) && !(await pdfReaderLoads())) throw new PdfReaderUnavailable();
  const files: Filed[] = [];
  for (const x of inputs) {
    const f = await fileOf(x.bytes, x.name);
    // an XML file that is there but couldn't be checked still carries its seller and counter: the counter question must not call it missing
    if (f.group === "none" && XML_BROKEN.has(f.reason)) {
      const t = x.bytes.toString("utf8"); const icv = /<cbc:ID>\s*ICV\s*<\/cbc:ID>\s*<cbc:UUID>\s*(\d+)\s*</.exec(t)?.[1];
      const vat = /<cac:AccountingSupplierParty>[\s\S]*?<cbc:CompanyID>\s*(\d{15})\s*</.exec(t)?.[1];
      if (icv && vat) Object.assign(f, { icv: Number(icv), sellerVat: vat });
    }
    files.push(f);
  }
  const report = monthOf(files);
  return { report, workbook: await monthBook(report) };
}

/** What the screen shows of a month (serializable): the counts, the differences, the questions, the QR-only files and those with no data, the workbook. */
export type MonthView = {
  countsLine: { ar: string; en: string }; notCoveredLine: { ar: string; en: string }; counts: MonthReport["counts"];
  faults: Finding[]; questions: Finding[]; notices: Finding[];
  qr: Array<{ name: string; ask?: string; message: string } & QrFields>;
  none: Array<{ name: string; reason: string; missing?: string[]; picture: boolean; why: string; message: string }>;
  workbook: { fileName: string; base64: string };
};
export function monthView(report: MonthReport, workbook: Buffer, fileName = "zero-data-entry-month.xlsx"): MonthView {
  return {
    countsLine: report.countsLine, notCoveredLine: report.notCoveredLine, counts: report.counts,
    faults: report.findings.filter(f => f.level === "fault"), questions: report.findings.filter(f => f.level === "question" && !f.notice), notices: report.findings.filter(f => f.notice),
    qr: report.files.flatMap(f => (f.group === "qr" ? [{ name: f.name, ...f.qr, ...(qrVatTooHigh(f.qr) ? { ask: AR.QR_VAT_TOO_HIGH } : {}), message: supplierAsk(f.name) }] : [])),
    none: report.files.flatMap(f => (f.group === "none" ? [{ name: f.name, reason: f.reason, ...(f.missing ? { missing: f.missing } : {}), picture: f.reason === "PICTURE_NOT_READ", why: f.reason === "PICTURE_NOT_READ" ? "لم نقرأ رمز QR في هذه الصورة. صوّر الفاتورة من قريب، أو اطلب ملفها من المورد." : refusalAr(f), message: XML_BROKEN.has(f.reason) ? supplierFix(f.name) : supplierAsk(f.name) }] : [])),
    workbook: { fileName, base64: workbook.toString("base64") },
  };
}
