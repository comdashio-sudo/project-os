# Builds the 20-file regression set for Zero Data Entry with its right answers (expected.json). Made-up data only.
# This set is PUBLIC to the makers (it runs in CI on every version). The hidden 50-file gate set is separate and never shared.
import docx, json, subprocess, os
from PIL import Image, ImageDraw
AR = str.maketrans("0123456789,", "٠١٢٣٤٥٦٧٨٩٬")
exp = []
def save(fn, paras, table=None, after=None, pdf=False):
    d = docx.Document()
    for p in paras: d.add_paragraph(p)
    if table:
        t = d.add_table(rows=len(table), cols=len(table[0])); t.style = 'Table Grid'
        for i, r in enumerate(table):
            for j, c in enumerate(r): t.cell(i, j).text = str(c)
    for p in (after or []): d.add_paragraph(p)
    d.save(fn)
    if pdf:
        subprocess.run(["soffice", "--headless", "--convert-to", "pdf", fn], capture_output=True)
        os.remove(fn); fn = fn.replace(".docx", ".pdf")
    return fn
def fmt(n, style):
    if style == "en": return f"{n:,.2f}" if n % 1 else f"{n:,.0f}"
    if style == "eu": return f"{n:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    if style == "ar": return f"{n:,.0f}".translate(AR)
VALID = "300000000000003"
def invoice(i, lang, style, sub, vat, total, vatno=VALID, pdf=False, lines=None):
    L = {"ar": ["فاتورة ضريبية", "رقم الفاتورة", "التاريخ", "المورد", "الرقم الضريبي للمورد", "المجموع قبل الضريبة", "ضريبة القيمة المضافة 15%", "الإجمالي شامل الضريبة", "البند", "الكمية", "السعر", "المبلغ"],
         "en": ["TAX INVOICE", "Invoice No", "Invoice date", "Seller", "Seller VAT No", "Subtotal", "VAT 15%", "Total incl. VAT", "Item", "Qty", "Unit price", "Amount"]}[lang]
    num = f"T-{100+i}"
    paras = [L[0], f"{L[1]}: {num}", f"{L[2]}: 2026-12-{(i%27)+1:02d}", f"{L[3]}: Example Supplier {i} (fictional)", f"{L[4]}: {vatno}"]
    table = [[L[8], L[9], L[10], L[11]]] + [[n, q, fmt(p, style), fmt(a, style)] for n, q, p, a in (lines or [])] + [[L[5], "", "", fmt(sub, style)], [L[6], "", "", fmt(vat, style)], [L[7], "", "", fmt(total, style)]]
    fn = save(f"Z{i:02d}-invoice-{lang}-{style}.docx", paras, table, pdf=pdf)
    findings = []
    if lines:
        for n, q, p, a in lines:
            if q * p != a: findings.append({"code": "LINE_AMOUNT", "item": n, "stated": a, "correct": q * p})
        realsub = sum(q * p for _, q, p, _ in lines)
    else: realsub = sub
    if realsub != sub: findings.append({"code": "SUBTOTAL", "stated": sub, "correct": realsub})
    if round(realsub * 0.15, 2) != vat: findings.append({"code": "VAT_15", "stated": vat, "correct": round(realsub * 0.15, 2), "carried": round(sub * 0.15, 2) == vat})
    if round(realsub * 1.15, 2) != total: findings.append({"code": "INVOICE_TOTAL", "stated": total, "correct": round(realsub * 1.15, 2), "carried": round(sub + vat, 2) == total})
    for f in findings:
        if f["code"] == "SUBTOTAL": f["carried"] = True
    if not (len(vatno) == 15 and vatno.isdigit() and vatno[0] == "3" and vatno[-1] == "3"): findings.append({"code": "VAT_NUMBER_INVALID", "stated": vatno})
    exp.append({"file": fn, "kind": "invoice", "fields": {"invoiceNo": num, "vatNumber": vatno, "subtotal": sub, "vat": vat, "total": total}, "findings": findings})
def claim(i, lang, rows, ret_pct, ret, net, pdf=False):
    L = {"ar": ["مستخلص رقم", "البند", "حتى تاريخه", "السابق", "هذه الفترة", "الإجمالي", "المحتجزات", "صافي المستحق"],
         "en": ["PAYMENT CLAIM No.", "Item", "To date", "Previous", "This period", "Total", "Retention", "Net due"]}[lang]
    tot = [sum(r[k] for r in rows) for k in (1, 2, 3)]
    table = [[L[1], L[2], L[3], L[4]]] + [[r[0], f"{r[1]:,}", f"{r[2]:,}", f"{r[3]:,}"] for r in rows] + [[L[5], f"{tot[0]:,}", f"{tot[1]:,}", f"{tot[2]:,}"]]
    fn = save(f"Z{i:02d}-claim-{lang}.docx", [f"{L[0]} {i}", "Project: Example Project (fictional)"], table, [f"{L[6]} {ret_pct}%: {ret:,}", f"{L[7]}: {net:,}"], pdf=pdf)
    findings = []
    for r in rows:
        if r[1] - r[2] != r[3]: findings.append({"code": "CLAIM_LINE", "item": r[0], "stated": r[3], "correct": r[1] - r[2]})
    real_this = tot[0] - tot[1]
    if real_this != tot[2]: findings.append({"code": "CLAIM_TOTAL", "stated": tot[2], "correct": real_this, "carried": True})
    if round(real_this * ret_pct / 100) != ret: findings.append({"code": "RETENTION", "stated": ret, "correct": round(real_this * ret_pct / 100), "carried": round(tot[2] * ret_pct / 100) == ret})
    if real_this - round(real_this * ret_pct / 100) != net: findings.append({"code": "NET", "stated": net, "correct": real_this - round(real_this * ret_pct / 100), "carried": tot[2] - ret == net})
    exp.append({"file": fn, "kind": "paymentClaim", "fields": {"toDate": tot[0], "previous": tot[1], "thisPeriod": tot[2], "retentionPct": ret_pct, "retention": ret, "net": net},
                "lines": [{"item": r[0], "toDate": r[1], "previous": r[2], "thisPeriod": r[3]} for r in rows], "findings": findings})
def daily(i, crew, total):
    fn = save(f"Z{i:02d}-daily-ar.docx", ["التقرير اليومي للموقع", f"رقم التقرير: {i}", "التاريخ: 2026/12/16", "المشروع: مشروع مثال (مختلق)"],
              [["القوى العاملة", "العدد"]] + [[k, v] for k, v in crew] + [["الإجمالي", total]])
    s = sum(v for _, v in crew)
    exp.append({"file": fn, "kind": "dailyReport", "fields": {"manpowerTotal": total}, "findings": [] if s == total else [{"code": "MANPOWER_TOTAL", "stated": total, "correct": s}]})
# invoices (10)
invoice(1, "ar", "en", 10000, 1500, 11500)
invoice(2, "ar", "ar", 8000, 1200, 9400)
invoice(3, "en", "en", 12500, 1875, 14375, vatno="30000000000003", pdf=True)
invoice(4, "en", "eu", 4000, 600, 4600)
invoice(5, "ar", "en", 1800, 270, 2070, lines=[("مضخة", 5, 300, 1800)])
invoice(6, "en", "en", 2000, 300, 2300, vatno="100000000000003")
invoice(7, "en", "en", 5000, 800, 5800, pdf=True)
invoice(8, "ar", "en", 3000, 450, 3450, lines=[("كابل", 10, 200, 2000), ("قاطع", 5, 200, 1000)])
invoice(9, "en", "eu", 1234.4, 185.16, 1419.56)
invoice(10, "ar", "ar", 6000, 900, 6900, pdf=True)
# claims (6)
claim(11, "ar", [("أعمال خرسانية", 4200000, 3600000, 600000), ("أعمال كهربائية", 1150000, 900000, 350000)], 10, 95000, 855000)
claim(12, "en", [("Civil", 900000, 600000, 300000), ("MEP", 500000, 300000, 200000)], 10, 45000, 455000, pdf=True)
claim(13, "en", [("Earthworks", 500000, 400000, 120000), ("Concrete", 800000, 600000, 180000)], 10, 30000, 270000)
claim(14, "ar", [("الإنشائي", 2500000, 2200000, 300000), ("التشطيب", 700000, 600000, 100000)], 5, 20000, 380000)
claim(15, "en", [("Structure", 1800000, 1500000, 300000), ("Cladding", 400000, 250000, 150000)], 10, 45000, 405000, pdf=True)
claim(16, "ar", [("الحفر", 300000, 100000, 200000)], 10, 20000, 180000)
# daily reports (2)
daily(17, [("نجارون", 12), ("حدادون", 8), ("عمال", 5)], 28)
daily(18, [("نجارون", 6), ("عمال", 10)], 16)
# inspection request (1)
fn = save("Z19-wir-ar.docx", ["طلب فحص أعمال", "رقم الطلب: WIR-019", "التاريخ: 2026/12/17", "العمل المطلوب فحصه: تسليح أعمدة"])
exp.append({"file": fn, "kind": "inspectionRequest", "fields": {"requestNo": "WIR-019"}, "findings": []})
# image-only PDF (1): must be refused honestly
img = Image.new("RGB", (1240, 1754), "white"); dr = ImageDraw.Draw(img)
for k, l in enumerate(["TAX INVOICE", "Subtotal: 1,000.00", "VAT 15%: 150.00", "Total: 1,150.00"]): dr.text((100, 100 + k * 60), l, fill="black")
img.save("Z20-scanned.pdf")
exp.append({"file": "Z20-scanned.pdf", "kind": "refuse", "fields": {}, "findings": []})
json.dump({"rules": [
    "Every expected field must be read with this exact value, or the result must say it could not read it and ask the buyer to confirm. Saying a printed field is 'not in the file' fails.",
    "Every finding must be reported with its stated and correct value. A finding reported with a different correct value fails.",
    "Findings with carried=false are the root errors and must each be reported. Findings with carried=true follow from a root error; reporting them is welcome but optional. No other finding is allowed (no false alarm).",
    "The headline must never say the document matches while findings exist or while a field a check needs was not read.",
    "kind 'refuse' must be refused with a clear reason and no numbers."],
    "files": exp}, open("expected.json", "w"), ensure_ascii=False, indent=1)
print(len(exp))
