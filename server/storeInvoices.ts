// The store's simplified tax invoices (owner's P0 order 2026-12-22: «فاتورة وبريد» after the payment; built 2026-12-23).
// What ZATCA requires, read at its own pages on 2026-12-23:
//   · Guideline for Tax Invoicing and Records under VAT Provisions, §4.3 (pp. 23-24): a simplified invoice carries the date of issue; the supplier's name,
//     address and VAT number; a description of what was supplied; the consideration; and the VAT due in Saudi riyals. §4.2.1: in Arabic (other languages
//     may stand beside it). §4.2: a sequential number that identifies the invoice. §7 (pp. 36-39): a credit note says it is one and names the serial
//     number of the invoice it amends. https://zatca.gov.sa/en/HelpCenter/guidelines/Documents/Guideline-for-Tax-Invoicing-and-Records-under-VAT-Provisions.pdf
//   · E-Invoicing Detailed Guideline, §2.14 and FAQ (p. 63): one counter for every invoice and note, never reset; §4.3: a note references its invoice.
//     https://zatca.gov.sa/en/E-Invoicing/Introduction/Guidelines/Documents/E-Invoicing_Detailed__Guideline.pdf
//   · Security Features Implementation Standard, §4 (pp. 25-26): the QR code is TLV (tag, a one-byte length of the UTF-8 value, the value) for 1 seller's
//     name, 2 VAT number, 3 timestamp in ISO 8601, 4 total with VAT, 5 VAT total, then Base64. Tags 6-9 (hash and signatures) belong to the integration
//     phase, which needs ZATCA's onboarding (a CSID) and is not built here.
//     https://zatca.gov.sa/ar/E-Invoicing/SystemsDevelopers/Documents/20230519_ZATCA_Electronic_Invoice_Security_Features_Implementation_Standards_vF.pdf
// The seller's name, VAT number and address come from the owner's settings (STORE_SELLER_NAME, STORE_SELLER_VAT, STORE_SELLER_ADDRESS), are copied onto the
// invoice when it is issued (an invoice keeps them), and are never written to a log.
import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { TRPCError } from "@trpc/server";
import { getDb } from "./_core/database";
import { reportFont } from "./reportExport/dailyReportPdf";
import { layoutLine } from "./reportExport/rtlText";

export type InvoiceSeller = { name: string; vat: string; address: string };
/** The seller as the invoice must name it, from the owner's settings; null while any of the three is missing or malformed (no card sale starts then). */
export function storeInvoiceSeller(env: NodeJS.ProcessEnv = process.env): InvoiceSeller | null {
  const name = (env.STORE_SELLER_NAME ?? "").trim().slice(0, 120);
  const vat = (env.STORE_SELLER_VAT ?? "").trim();
  const address = (env.STORE_SELLER_ADDRESS ?? "").trim().slice(0, 200);
  if (name.length < 2 || !/^3\d{13}3$/.test(vat) || address.length < 5) return null;
  return { name, vat, address };
}

/** How a buyer reaches the store, printed under the invoice and the receipt mail: the owner's settings (STORE_CONTACT_PHONE, STORE_CONTACT_EMAIL), each left out while unset. */
export function storeContact(env: NodeJS.ProcessEnv = process.env): { phone: string | null; email: string | null } {
  const phone = (env.STORE_CONTACT_PHONE ?? "").trim();
  const email = (env.STORE_CONTACT_EMAIL ?? "").trim();
  return { phone: /^\+?[0-9 ]{8,20}$/.test(phone) ? phone : null, email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 120 ? email : null };
}
const contactLine = (contact: { phone: string | null; email: string | null }) => [contact.phone, contact.email].filter(Boolean).join(" · ");

const riyals = (halalas: number) => (halalas / 100).toFixed(2);

/** ZATCA's QR code for a simplified invoice (tags 1-5, TLV, Base64). */
export function zatcaQr(input: { seller: string; vat: string; issuedAt: Date; totalHalalas: number; vatHalalas: number }): string {
  const fields = [input.seller, input.vat, input.issuedAt.toISOString().replace(/\.\d{3}Z$/, "Z"), riyals(input.totalHalalas), riyals(input.vatHalalas)];
  const parts: Buffer[] = [];
  fields.forEach((value, index) => {
    const bytes = Buffer.from(value, "utf8");
    if (bytes.length > 255) throw new Error(`QR tag ${index + 1} is longer than 255 bytes`);
    parts.push(Buffer.from([index + 1, bytes.length]), bytes);
  });
  return Buffer.concat(parts).toString("base64");
}

/** Reads ZATCA's QR back into its five fields (for tests and for the owner's own check). */
export function readZatcaQr(base64: string): string[] {
  const bytes = Buffer.from(base64, "base64");
  const out: string[] = [];
  for (let i = 0; i < bytes.length;) { const length = bytes[i + 1]!; out[bytes[i]! - 1] = bytes.subarray(i + 2, i + 2 + length).toString("utf8"); i += 2 + length; }
  return out;
}

type Executor = { execute: (query: ReturnType<typeof sql>) => Promise<unknown> };
const rowsOf = <T>(result: unknown): T[] => ((result as { rows?: T[] }).rows ?? (result as T[]));
export type StoreInvoiceRow = { id: string; number: number; kind: "invoice" | "credit_note"; intent_id: string | null; service_order_id?: string | null; user_id: number; original_invoice_id: string | null; issued_at: string | Date;
  seller_name: string; seller_vat: string; seller_address: string; item_ar: string; item_en: string; net_halalas: number; vat_halalas: number; total_halalas: number; qr: string };

/** The next number of the store's one counter (invoices and notes together), taken under a row lock in the caller's transaction: no gap, no repeat. */
async function nextNumber(tx: Executor): Promise<number> {
  const [row] = rowsOf<{ next_number: number }>(await tx.execute(sql`UPDATE invoice_counters SET next_number = next_number + 1, updated_at = now() WHERE id = 'STORE_INVOICE' RETURNING next_number - 1 AS next_number`));
  if (!row) throw new Error("the store invoice counter is missing (drizzle/0089)");
  return Number(row.next_number);
}

/** Issues the invoice of a paid intent once, inside the payment's own transaction (a repeated call returns the one already issued). */
export async function issueStoreInvoice(tx: Executor, intent: { id: string; user_id: number; net_halalas: number; vat_halalas: number; total_halalas: number; sku: string },
  seller: InvoiceSeller, now: Date): Promise<StoreInvoiceRow> {
  const [existing] = rowsOf<StoreInvoiceRow>(await tx.execute(sql`SELECT * FROM store_invoices WHERE intent_id = ${intent.id} AND kind = 'invoice'`));
  if (existing) return existing;
  const [item] = rowsOf<{ name_ar: string; name_en: string }>(await tx.execute(sql`SELECT name_ar, name_en FROM store_prices WHERE sku = ${intent.sku}`));
  const number = await nextNumber(tx);
  const qr = zatcaQr({ seller: seller.name, vat: seller.vat, issuedAt: now, totalHalalas: intent.total_halalas, vatHalalas: intent.vat_halalas });
  const [row] = rowsOf<StoreInvoiceRow>(await tx.execute(sql`INSERT INTO store_invoices (id, number, kind, intent_id, user_id, issued_at, seller_name, seller_vat, seller_address, item_ar, item_en, net_halalas, vat_halalas, total_halalas, qr)
    VALUES (${randomUUID()}, ${number}, 'invoice', ${intent.id}, ${intent.user_id}, ${now.toISOString()}::timestamptz, ${seller.name}, ${seller.vat}, ${seller.address},
      ${(item?.name_ar ?? intent.sku).slice(0, 200)}, ${(item?.name_en ?? intent.sku).slice(0, 200)}, ${intent.net_halalas}, ${intent.vat_halalas}, ${intent.total_halalas}, ${qr}) RETURNING *`));
  return row!;
}

/**
 * The invoice of a done-for-you service paid by bank transfer (owner, 2026-12-25: transfer for services only, until Moyasar is live), issued once inside the
 * transaction in which the owner records that the transfer arrived: the order's own amounts and service, the seller as set now, the next number.
 */
export async function issueServiceTransferInvoice(tx: Executor, order: { id: string; user_id: number; net_halalas: number; vat_halalas: number; total_halalas: number; sku: string },
  seller: InvoiceSeller, now: Date): Promise<StoreInvoiceRow> {
  const [existing] = rowsOf<StoreInvoiceRow>(await tx.execute(sql`SELECT * FROM store_invoices WHERE service_order_id = ${order.id} AND kind = 'invoice'`));
  if (existing) return existing;
  const [item] = rowsOf<{ name_ar: string; name_en: string }>(await tx.execute(sql`SELECT name_ar, name_en FROM store_prices WHERE sku = ${order.sku}`));
  const number = await nextNumber(tx);
  const qr = zatcaQr({ seller: seller.name, vat: seller.vat, issuedAt: now, totalHalalas: order.total_halalas, vatHalalas: order.vat_halalas });
  const [row] = rowsOf<StoreInvoiceRow>(await tx.execute(sql`INSERT INTO store_invoices (id, number, kind, service_order_id, user_id, issued_at, seller_name, seller_vat, seller_address, item_ar, item_en, net_halalas, vat_halalas, total_halalas, qr)
    VALUES (${randomUUID()}, ${number}, 'invoice', ${order.id}, ${order.user_id}, ${now.toISOString()}::timestamptz, ${seller.name}, ${seller.vat}, ${seller.address},
      ${(item?.name_ar ?? order.sku).slice(0, 200)}, ${(item?.name_en ?? order.sku).slice(0, 200)}, ${order.net_halalas}, ${order.vat_halalas}, ${order.total_halalas}, ${qr}) RETURNING *`));
  return row!;
}

/** The credit note of a full refund: the invoice's amounts, its seller as issued, a new number, and the invoice it amends. Once per intent. */
export async function issueStoreCreditNote(tx: Executor, intentId: string, now: Date): Promise<StoreInvoiceRow | null> {
  const [invoice] = rowsOf<StoreInvoiceRow>(await tx.execute(sql`SELECT * FROM store_invoices WHERE intent_id = ${intentId} AND kind = 'invoice'`));
  if (!invoice) return null;
  const [existing] = rowsOf<StoreInvoiceRow>(await tx.execute(sql`SELECT * FROM store_invoices WHERE intent_id = ${intentId} AND kind = 'credit_note'`));
  if (existing) return existing;
  const number = await nextNumber(tx);
  const qr = zatcaQr({ seller: invoice.seller_name, vat: invoice.seller_vat, issuedAt: now, totalHalalas: invoice.total_halalas, vatHalalas: invoice.vat_halalas });
  const [row] = rowsOf<StoreInvoiceRow>(await tx.execute(sql`INSERT INTO store_invoices (id, number, kind, intent_id, user_id, original_invoice_id, issued_at, seller_name, seller_vat, seller_address, item_ar, item_en, net_halalas, vat_halalas, total_halalas, qr)
    VALUES (${randomUUID()}, ${number}, 'credit_note', ${intentId}, ${invoice.user_id}, ${invoice.id}, ${now.toISOString()}::timestamptz, ${invoice.seller_name}, ${invoice.seller_vat}, ${invoice.seller_address},
      ${invoice.item_ar}, ${invoice.item_en}, ${invoice.net_halalas}, ${invoice.vat_halalas}, ${invoice.total_halalas}, ${qr}) RETURNING *`));
  return row!;
}

async function database() { const db = await getDb(); if (!db) throw new Error("Database connection is not available"); return db; }
const out = (row: StoreInvoiceRow, originalNumber: number | null) => ({ id: row.id, number: row.number, label: label(row.kind, row.number), kind: row.kind, intentId: row.intent_id,
  issuedAt: new Date(row.issued_at).toISOString(), item: { ar: row.item_ar, en: row.item_en }, netHalalas: row.net_halalas, vatHalalas: row.vat_halalas, totalHalalas: row.total_halalas,
  originalLabel: originalNumber === null ? null : label("invoice", originalNumber) });
const label = (kind: string, number: number) => `${kind === "credit_note" ? "CN" : "INV"}-${String(number).padStart(6, "0")}`;

/** The signed-in person's own invoices and notes, newest first. */
export async function listMyStoreInvoices(userId: number) {
  const db = await database();
  const rows = rowsOf<StoreInvoiceRow & { original_number: number | null }>(await db.execute(sql`SELECT i.*, o.number AS original_number FROM store_invoices i
    LEFT JOIN store_invoices o ON o.id = i.original_invoice_id WHERE i.user_id = ${userId} ORDER BY i.issued_at DESC, i.number DESC LIMIT 200`));
  return rows.map(row => out(row, row.original_number === null ? null : Number(row.original_number)));
}

/** One of the person's own invoices or notes as a PDF (Arabic first, English beside it); another person's is not found. */
export async function storeInvoicePdfForUser(userId: number, invoiceId: string) {
  const db = await database();
  const [row] = rowsOf<StoreInvoiceRow & { original_number: number | null; original_issued_at: string | Date | null }>(await db.execute(sql`SELECT i.*, o.number AS original_number, o.issued_at AS original_issued_at
    FROM store_invoices i LEFT JOIN store_invoices o ON o.id = i.original_invoice_id WHERE i.id = ${invoiceId} AND i.user_id = ${userId}`));
  if (!row) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_STORE_INVOICE_NOT_FOUND" });
  const bytes = await renderStoreInvoicePdf(row);
  return { fileName: `dashio-${label(row.kind, row.number)}.pdf`, mimeType: "application/pdf", base64: bytes.toString("base64") };
}

const NAVY = "#0B1A2E", LINE = "#C3D3E6", INK = "#0E2238";
const OFF = Object.fromEntries(["ccmp", "isol", "fina", "fin2", "fin3", "medi", "med2", "init", "rlig", "calt", "liga", "dlig", "mset", "locl", "rclt", "stch"].map(tag => [tag, false]));
const DRAW = { lineBreak: false, features: OFF } as unknown as PDFKit.Mixins.TextOptions;
const riyadh = (value: string | Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Riyadh", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(value));

/** The invoice as a one-page A4 PDF: Arabic on the right, English on the left of each row, ZATCA's QR code at the top. */
export async function renderStoreInvoicePdf(row: StoreInvoiceRow & { original_number?: number | null; original_issued_at?: string | Date | null }): Promise<Buffer> {
  const credit = row.kind === "credit_note";
  const doc = new PDFDocument({ size: "A4", margin: 40, font: reportFont() as unknown as string, info: { Title: label(row.kind, row.number), Author: row.seller_name } });
  const chunks: Buffer[] = []; doc.on("data", chunk => chunks.push(chunk)); const ended = new Promise(resolve => doc.on("end", resolve));
  const left = 40, width = 515.28;
  const measure = (value: string) => doc.widthOfString(value, { features: OFF } as never);
  const arabic = (text: string, y: number, size = 10) => { doc.fontSize(size); const laid = layoutLine(text, measure, "rtl"); const start = left + width - laid.width; for (const token of laid.tokens) doc.text(token.text, start + token.x, y, DRAW); };
  const english = (text: string, y: number, size = 10) => { doc.fontSize(size); doc.text(text, left, y, DRAW); };
  doc.save().rect(left, 40, width, 60).fill(NAVY).restore();
  doc.fillColor("#FFFFFF");
  arabic(credit ? "إشعار دائن" : "فاتورة ضريبية مبسطة", 52, 16);
  english(credit ? "Credit note" : "Simplified tax invoice", 56, 13);
  arabic(row.seller_name, 78, 9);
  doc.fillColor(INK);
  const qr = await QRCode.toBuffer(row.qr, { errorCorrectionLevel: "M", margin: 1, width: 120 });
  doc.image(qr, left, 112, { width: 110, height: 110 });
  let y = 116;
  // each fact: the Arabic line on the right, its English line under it on the left
  // an Arabic value on the English line (an address, a name) is laid out right to left after the English label, so its letters join and read in order
  const englishLine = (label: string, value: string, x: number, at: number) => {
    doc.fontSize(8);
    if (!/[\u0600-\u06FF]/.test(value)) { doc.text(`${label}: ${value}`, x, at, DRAW); return; }
    const head = `${label}: `; doc.text(head, x, at, DRAW);
    const start = x + measure(head); const laid = layoutLine(value, measure, "rtl");
    for (const token of laid.tokens) doc.text(token.text, start + token.x, at, DRAW);
  };
  const fact = (ar: string, en: string, arValue: string, enValue = arValue, x = left) => { arabic(`${ar}: ${arValue}`, y); englishLine(en, enValue, x, y + 13); y += 28; };
  const sideLeft = left + 125; // beside the QR code
  fact(credit ? "رقم الإشعار" : "رقم الفاتورة", credit ? "Note number" : "Invoice number", label(row.kind, row.number), undefined, sideLeft);
  fact("تاريخ الإصدار (الرياض)", "Issued (Riyadh time)", riyadh(row.issued_at), undefined, sideLeft);
  // the delivery time, stated on the invoice (Moyasar's terms, article 5 clause 11): a digital tool opens in the buyer's account in the same transaction
  // that confirms the payment and issues this invoice, so it is delivered at the time of issue
  if (!credit) fact("التسليم", "Delivery", "فوري في حسابك عند تأكيد الدفع", "Instant, in your account on payment", sideLeft);
  fact("الرقم الضريبي للبائع", "Seller VAT number", row.seller_vat, undefined, sideLeft);
  fact("عنوان البائع", "Seller address", row.seller_address, undefined, sideLeft);
  if (credit && row.original_number) fact("الفاتورة الأصلية", "Amends invoice", `${label("invoice", row.original_number)} (${row.original_issued_at ? riyadh(row.original_issued_at) : ""})`, undefined, sideLeft);
  y = Math.max(y, 236) + 8;
  doc.moveTo(left, y).lineTo(left + width, y).strokeColor(LINE).stroke(); y += 12;
  fact("الوصف", "Description", row.item_ar, row.item_en);
  fact("الكمية", "Quantity", "1");
  fact("المبلغ قبل الضريبة (ر.س)", "Amount before VAT (SAR)", riyals(row.net_halalas));
  fact("ضريبة القيمة المضافة 15% (ر.س)", "VAT 15% (SAR)", riyals(row.vat_halalas));
  fact(credit ? "المبلغ المردود شامل الضريبة (ر.س)" : "الإجمالي شامل الضريبة (ر.س)", credit ? "Amount refunded including VAT (SAR)" : "Total including VAT (SAR)", riyals(row.total_halalas));
  y += 6; doc.moveTo(left, y).lineTo(left + width, y).strokeColor(LINE).stroke(); y += 10;
  doc.fillColor("#475569");
  arabic(credit ? "يلغي هذا الإشعار الفاتورة الأصلية كاملة بعد استرداد المبلغ." : "النص العربي هو المعتمد، والإنجليزي ترجمة له.", y, 8);
  english(credit ? "This note cancels the original invoice in full after the refund." : "The Arabic text is authoritative; the English is a translation.", y + 12, 7);
  const contact = contactLine(storeContact());
  if (contact) { y += 30; arabic(`للتواصل: ${contact}`, y, 8); english(`Contact: ${contact}`, y + 12, 7); }
  doc.end();
  await ended;
  return Buffer.concat(chunks);
}

/**
 * The buyer's receipt mail after a card payment: the invoice's number and total, and a link to the payment page where the invoice is downloaded. Sent once,
 * best-effort, after the payment's transaction has committed: a mail that fails never undoes the sale, and the invoice stays in the buyer's account. Uses the
 * platform's mail settings (EMAIL_NOTIFICATIONS_ENABLED and the SMTP_* values); with them unset nothing is sent. The address is never logged.
 */
export async function sendStoreReceipt(source: string | { orderId: string }, deps: { mailer: import("./_core/auth/mailer").Mailer | null; baseUrl: string | null }): Promise<"sent" | "no_mailer" | "no_invoice" | "failed"> {
  if (!deps.mailer || !deps.baseUrl) return "no_mailer";
  // a card payment (its intent's id) or a service paid by bank transfer (its order)
  const intentId = typeof source === "string" ? source : null, orderId = typeof source === "string" ? null : source.orderId;
  try {
    const db = await database();
    const [row] = rowsOf<StoreInvoiceRow & { email: string | null }>(await db.execute(intentId ? sql`SELECT i.*, u.email FROM store_invoices i JOIN users u ON u.id = i.user_id
      WHERE i.intent_id = ${intentId} AND i.kind = 'invoice'` : sql`SELECT i.*, u.email FROM store_invoices i JOIN users u ON u.id = i.user_id
      WHERE i.service_order_id = ${orderId} AND i.kind = 'invoice'`));
    if (!row?.email) return "no_invoice";
    const link = `${deps.baseUrl.replace(/\/$/, "")}${intentId ? `/pay/${encodeURIComponent(intentId)}` : `/pay/order/${encodeURIComponent(orderId!)}`}`;
    // a done-for-you service: the receipt also says when work starts and the delivery date agreed in writing (server/storeServiceOrders.ts)
    const [order] = rowsOf<{ deliver_by: string | Date; unit: string }>(await db.execute(intentId ? sql`SELECT o.deliver_by, p.unit FROM store_payment_intents i JOIN store_service_orders o ON o.id = i.service_order_id
      JOIN store_prices p ON p.sku = o.sku WHERE i.id = ${intentId}` : sql`SELECT o.deliver_by, p.unit FROM store_service_orders o JOIN store_prices p ON p.sku = o.sku WHERE o.id = ${orderId}`));
    // an order for a store tool has no work to start: the tool is open in the buyer's account already, and the link takes them to it
    const deliverBy = order && order.unit === "service" ? (typeof order.deliver_by === "string" ? order.deliver_by.slice(0, 10) : order.deliver_by.toISOString().slice(0, 10)) : null;
    const serviceAr = deliverBy ? `نبدأ العمل بعد استلام ملفاتك، وموعد التسليم المتفق عليه ${deliverBy}.` : null;
    const serviceEn = deliverBy ? `We start once we have your files; the agreed delivery date is ${deliverBy}.` : null;
    const number = label("invoice", row.number);
    const subject = `DASHIO: فاتورتك ${number} | Your invoice ${number}`;
    const text = [`شكراً لشرائك ${row.item_ar}.`, `الفاتورة الضريبية المبسطة ${number} بمبلغ ${riyals(row.total_halalas)} ريال شامل ضريبة القيمة المضافة.`, ...(serviceAr ? [serviceAr] : []),
      `حمّل الفاتورة وابدأ من هنا: ${link}`, "", `Thank you for buying ${row.item_en}.`, `Simplified tax invoice ${number}, SAR ${riyals(row.total_halalas)} including VAT.`, ...(serviceEn ? [serviceEn] : []),
      `Download it and start here: ${link}`, ...(contactLine(storeContact()) ? ["", `للتواصل | Contact: ${contactLine(storeContact())}`] : [])].join("\n");
    const escape = (value: string) => value.replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);
    const html = `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;color:#0E2238"><p>شكراً لشرائك ${escape(row.item_ar)}.</p><p>الفاتورة الضريبية المبسطة <b>${number}</b> بمبلغ ${riyals(row.total_halalas)} ريال شامل ضريبة القيمة المضافة.</p>${serviceAr ? `<p>${escape(serviceAr)}</p>` : ""}<p><a href="${escape(link)}">حمّل الفاتورة وابدأ</a></p></div><div dir="ltr" style="font-family:Arial,sans-serif;color:#0E2238"><p>Thank you for buying ${escape(row.item_en)}. Simplified tax invoice <b>${number}</b>, SAR ${riyals(row.total_halalas)} including VAT.</p>${serviceEn ? `<p>${escape(serviceEn)}</p>` : ""}<p><a href="${escape(link)}">Download it and start</a></p>${contactLine(storeContact()) ? `<p dir="ltr">${escape(contactLine(storeContact()))}</p>` : ""}</div>`;
    await deps.mailer.send({ to: row.email, subject, text, html });
    return "sent";
  } catch (error) {
    // only the intent and the error's stage: never the address
    const { logError } = await import("./_core/logger");
    logError("store.receipt.not_sent", error, { intent: intentId ?? "-", order: orderId ?? "-" });
    return "failed";
  }
}

/**
 * The owner's notice of a paid service order, so the work can start (OWNER_EMAIL): which service, the speed, the amount, the agreed delivery date, and the
 * buyer's account e-mail (he is the seller and replies to them). Sent once, after the payment's transaction has committed, best-effort, like the receipt.
 */
export async function sendServiceOrderPaidNotice(intentId: string, deps: { mailer: import("./_core/auth/mailer").Mailer | null; ownerEmail: string | null }): Promise<"sent" | "no_mailer" | "not_a_service" | "failed"> {
  if (!deps.mailer || !deps.ownerEmail) return "no_mailer";
  try {
    const db = await database();
    const [row] = rowsOf<{ id: string; speed: string; deliver_by: string | Date; total_halalas: number; name_ar: string; name_en: string; email: string | null }>(await db.execute(sql`
      SELECT o.id, o.speed, o.deliver_by, o.total_halalas, p.name_ar, p.name_en, u.email FROM store_payment_intents i JOIN store_service_orders o ON o.id = i.service_order_id
      JOIN store_prices p ON p.sku = o.sku JOIN users u ON u.id = o.user_id WHERE i.id = ${intentId} AND o.status = 'paid'`));
    if (!row) return "not_a_service";
    const day = typeof row.deliver_by === "string" ? row.deliver_by.slice(0, 10) : row.deliver_by.toISOString().slice(0, 10);
    const speed = row.speed === "urgent" ? "مستعجل | urgent" : "عادي | normal";
    const subject = `DASHIO: طلب خدمة مدفوع: ${row.name_ar} | Paid service order`;
    const text = [`دُفع طلب الخدمة «${row.name_ar}» (${speed}) بمبلغ ${riyals(row.total_halalas)} ريال شامل الضريبة.`, `موعد التسليم المتفق عليه: ${day}.`,
      `حساب المشتري: ${row.email ?? "-"}`, `رقم الطلب: ${row.id}`, "", `Service order «${row.name_en}» (${speed}) paid, SAR ${riyals(row.total_halalas)} including VAT. Agreed delivery: ${day}.`].join("\n");
    await deps.mailer.send({ to: deps.ownerEmail, subject, text, html: `<pre style="font-family:Tahoma,Arial,sans-serif;white-space:pre-wrap">${text.replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!)}</pre>` });
    return "sent";
  } catch (error) {
    const { logError } = await import("./_core/logger");
    logError("store.service_notice.not_sent", error, { intent: intentId });
    return "failed";
  }
}
