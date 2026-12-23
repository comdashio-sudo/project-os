import jsQR from "jsqr";
import { PNG } from "pngjs";
import QRCode from "qrcode";
import { describe, expect, it } from "vitest";
import { readZatcaQr, renderStoreInvoicePdf, storeContact, storeInvoiceSeller, zatcaQr } from "./storeInvoices";

// ZATCA's QR code for a simplified tax invoice (Security Features Implementation Standard §4: TLV, tags 1-5, Base64), the seller read only from settings,
// and the PDF drawn without a database. Synthetic seller values only.
describe("store tax invoice pieces", () => {
  it("encodes the five fields as TLV with one-byte tags and UTF-8 lengths, and reads them back", () => {
    const qr = zatcaQr({ seller: "بائع اختبار", vat: "300000000000003", issuedAt: new Date("2026-12-23T10:15:30.123Z"), totalHalalas: 11385, vatHalalas: 1485 });
    const bytes = Buffer.from(qr, "base64");
    expect(bytes[0]).toBe(1);
    expect(bytes[1]).toBe(Buffer.byteLength("بائع اختبار", "utf8")); // the length counts bytes, not letters
    expect(readZatcaQr(qr)).toEqual(["بائع اختبار", "300000000000003", "2026-12-23T10:15:30Z", "113.85", "14.85"]);
    expect(qr.length).toBeLessThanOrEqual(700);
  });

  it("the QR picture decodes back to the same Base64 text", async () => {
    const qr = zatcaQr({ seller: "Test seller", vat: "300000000000003", issuedAt: new Date("2026-12-23T10:15:30Z"), totalHalalas: 5635, vatHalalas: 735 });
    const png = PNG.sync.read(await QRCode.toBuffer(qr, { errorCorrectionLevel: "M", margin: 1, width: 240 }));
    expect(jsQR(new Uint8ClampedArray(png.data), png.width, png.height)?.data).toBe(qr);
  });

  it("names a seller only when the name, a VAT number of ZATCA's form and an address are all set", () => {
    expect(storeInvoiceSeller({})).toBeNull();
    expect(storeInvoiceSeller({ STORE_SELLER_NAME: "بائع", STORE_SELLER_VAT: "300000000000003" })).toBeNull();
    expect(storeInvoiceSeller({ STORE_SELLER_NAME: "بائع", STORE_SELLER_VAT: "310000000000004", STORE_SELLER_ADDRESS: "الرياض، حي اختبار" })).toBeNull();
    expect(storeInvoiceSeller({ STORE_SELLER_NAME: " بائع ", STORE_SELLER_VAT: "300000000000003", STORE_SELLER_ADDRESS: "الرياض، حي اختبار" })).toEqual({ name: "بائع", vat: "300000000000003", address: "الرياض، حي اختبار" });
  });

  it("prints the store's contact only from the settings, and leaves out a malformed one", () => {
    expect(storeContact({})).toEqual({ phone: null, email: null });
    expect(storeContact({ STORE_CONTACT_PHONE: "+966 50 000 0000", STORE_CONTACT_EMAIL: "help@example.test" })).toEqual({ phone: "+966 50 000 0000", email: "help@example.test" });
    expect(storeContact({ STORE_CONTACT_PHONE: "call me", STORE_CONTACT_EMAIL: "not-an-address" })).toEqual({ phone: null, email: null });
  });

  it("draws the invoice and the credit note as PDFs", async () => {
    const base = { id: "i", number: 7, intent_id: "x", user_id: 1, issued_at: "2026-12-23T10:15:30Z", seller_name: "بائع اختبار", seller_vat: "300000000000003",
      seller_address: "الرياض، عنوان اختبار", item_ar: "موظف المستندات", item_en: "Documents employee", net_halalas: 9900, vat_halalas: 1485, total_halalas: 11385, qr: zatcaQr({ seller: "بائع اختبار", vat: "300000000000003", issuedAt: new Date(), totalHalalas: 11385, vatHalalas: 1485 }) };
    const invoice = await renderStoreInvoicePdf({ ...base, kind: "invoice", original_invoice_id: null });
    const note = await renderStoreInvoicePdf({ ...base, id: "n", number: 8, kind: "credit_note", original_invoice_id: "i", original_number: 7, original_issued_at: "2026-12-23T10:15:30Z" });
    for (const pdf of [invoice, note]) expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
    expect(note.length).toBeGreaterThan(1000);
  });
});
