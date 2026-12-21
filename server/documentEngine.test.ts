import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDocumentEngineHandler } from "./documentEngine";
import { buildLabelledDocx, CLAIM_EN, INVOICE_AR } from "./testing/constructionDocumentFixture";
import { captureLogs } from "./_core/logger";

// The Autopilot's call over real HTTP: the secret, the shape it sends, what it gets back, and that nothing of the file reaches the log.
const SECRET = "engine-secret-for-tests-0123456789";
let base = ""; let server: Server; let secret: string | undefined = SECRET;
beforeAll(async () => {
  const app = express(); app.use(express.json({ limit: "50mb" }));
  app.post("/api/engine/documents/read", createDocumentEngineHandler(() => secret));
  server = await new Promise(resolve => { const s = app.listen(0, "127.0.0.1", () => resolve(s)); });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => new Promise(resolve => server.close(() => resolve(undefined))));
const post = (body: unknown, auth = `Bearer ${SECRET}`) => fetch(`${base}/api/engine/documents/read`, { method: "POST", headers: { "content-type": "application/json", authorization: auth }, body: JSON.stringify(body) });
const b64 = async (title: string, rows: Parameters<typeof buildLabelledDocx>[1], rtl = false) => Buffer.from(await buildLabelledDocx(title, rows, { rtl })).toString("base64");

describe("the document engine the Autopilot posts each file to", () => {
  it("refuses without the secret, with a wrong one, and when the deployment has none", async () => {
    const file = { fileName: "a.docx", fileBase64: await b64("Payment Certificate", CLAIM_EN) };
    expect((await post(file, "")).status).toBe(403);
    expect((await post(file, "Bearer wrong-secret-0123456789abcdef")).status).toBe(403);
    secret = undefined; expect((await post(file)).status).toBe(403);
    secret = "short"; expect((await post(file)).status).toBe(403);
    secret = SECRET;
  });

  it("reads an Arabic invoice: kind, fields by key with confidence, checks, and the duplicate in the register; the file never reaches the log", async () => {
    const lines: string[] = []; const restore = captureLogs(line => lines.push(line));
    const fileBase64 = await b64("فاتورة ضريبية", INVOICE_AR, true);
    const first = await (await post({ fileName: "فاتورة-مورد.docx", fileBase64 })).json();
    expect(first.code).toBe("PROJECT_OS_ENGINE_READ");
    expect([first.kind, first.read, first.engine]).toEqual(["invoice", true, "1.0.0"]);
    expect(first.document.fields.map((f: { key: string }) => f.key)).toEqual(["invoiceNo", "date", "seller", "vatNumber", "subtotal", "vat", "total"]);
    expect(first.document.fields.every((f: { confidence: string }) => ["high", "medium", "low"].includes(f.confidence))).toBe(true);
    const again = await (await post({ fileName: "فاتورة-مورد.docx", fileBase64, history: [{ kind: "invoice", ref: "row 12", fields: first.fields }] })).json();
    expect(again.history.map((f: { code: string; earlier: string }) => [f.code, f.earlier])).toEqual([["DUPLICATE_INVOICE", "row 12"]]);
    restore();
    expect(lines.join("\n")).not.toContain("فاتورة-مورد");
  });

  it("answers a bad file, an empty one and a wrong shape with a code, not a crash", async () => {
    const bad = await (await post({ fileName: "x.pdf", fileBase64: Buffer.from("not a document at all").toString("base64") })).json();
    expect([bad.code, bad.read, bad.kind]).toEqual(["PROJECT_OS_ENGINE_READ", false, "unknown"]);
    expect((await post({ fileName: "x.pdf", fileBase64: "" })).status).toBe(400);
    expect((await post({ fileName: "x.pdf", fileBase64: "QQ==", extra: 1 })).status).toBe(400);
    expect((await post({ fileName: "x.pdf", fileBase64: Buffer.alloc(3 * 1024 * 1024 + 1, 1).toString("base64") })).status).toBe(413);
  });
});
