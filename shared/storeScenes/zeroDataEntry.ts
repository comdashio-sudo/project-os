// Written by scripts/store-scenes/zero-data-entry.mjs from Zero Data Entry's own reader and Excel export, run on three made-up invoices: do not edit by hand (zeroDataEntryScene.test.ts).
export const ZERO_DATA_ENTRY_SCENE = {
  "fieldsPerInvoice": 7,
  "invoices": [
    {
      "id": "ok",
      "seller": {
        "ar": "مؤسسة المثال للتوريدات",
        "en": "Example Supplies Est."
      },
      "invoiceNo": "EX-1041",
      "subtotal": 2400,
      "vat": 360,
      "total": 2760,
      "checks": {
        "vat15": {
          "ok": true,
          "expected": 360,
          "stated": 360,
          "gap": 0
        },
        "total": {
          "ok": true,
          "computed": 2760,
          "stated": 2760,
          "gap": 0
        },
        "vatNumber": {
          "ok": true,
          "digits": 15,
          "edges": true
        }
      },
      "review": [],
      "needsReview": 0,
      "ar": {
        "file": "فاتورة-1.docx",
        "title": "فاتورة ضريبية",
        "workbook": "فاتورة-1.xlsx",
        "tabs": [
          "الحقول",
          "الفحوص"
        ],
        "head": {
          "B": "الحقل",
          "C": "القيمة",
          "D": "الرقم",
          "E": "الثقة"
        },
        "lines": [
          {
            "key": "invoiceNo",
            "label": "رقم الفاتورة",
            "value": "EX-1041",
            "number": null,
            "confidence": "عالية",
            "level": "high",
            "r": 2
          },
          {
            "key": "date",
            "label": "تاريخ الفاتورة",
            "value": "14/12/2026",
            "number": null,
            "confidence": "عالية",
            "level": "high",
            "r": 3
          },
          {
            "key": "seller",
            "label": "المورد",
            "value": "مؤسسة المثال للتوريدات",
            "number": null,
            "confidence": "عالية",
            "level": "high",
            "r": 4
          },
          {
            "key": "vatNumber",
            "label": "الرقم الضريبي",
            "value": "300000000000003",
            "number": null,
            "confidence": "عالية",
            "level": "high",
            "r": 5
          },
          {
            "key": "subtotal",
            "label": "المبلغ قبل الضريبة",
            "value": "2,400.00",
            "number": 2400,
            "confidence": "عالية",
            "level": "high",
            "r": 6
          },
          {
            "key": "vat",
            "label": "ضريبة القيمة المضافة",
            "value": "360.00",
            "number": 360,
            "confidence": "عالية",
            "level": "high",
            "r": 7
          },
          {
            "key": "total",
            "label": "الإجمالي شامل الضريبة",
            "value": "2,760.00",
            "number": 2760,
            "confidence": "عالية",
            "level": "high",
            "r": 8
          }
        ]
      },
      "en": {
        "file": "invoice-1.docx",
        "title": "Tax Invoice",
        "workbook": "invoice-1.xlsx",
        "tabs": [
          "Fields",
          "Checks"
        ],
        "head": {
          "B": "field",
          "C": "value",
          "D": "number",
          "E": "confidence"
        },
        "lines": [
          {
            "key": "invoiceNo",
            "label": "Invoice No.",
            "value": "EX-1041",
            "number": null,
            "confidence": "high",
            "level": "high",
            "r": 2
          },
          {
            "key": "date",
            "label": "Invoice Date",
            "value": "14/12/2026",
            "number": null,
            "confidence": "high",
            "level": "high",
            "r": 3
          },
          {
            "key": "seller",
            "label": "Seller",
            "value": "Example Supplies Est.",
            "number": null,
            "confidence": "high",
            "level": "high",
            "r": 4
          },
          {
            "key": "vatNumber",
            "label": "VAT Number",
            "value": "300000000000003",
            "number": null,
            "confidence": "high",
            "level": "high",
            "r": 5
          },
          {
            "key": "subtotal",
            "label": "Amount before VAT",
            "value": "2,400.00",
            "number": 2400,
            "confidence": "high",
            "level": "high",
            "r": 6
          },
          {
            "key": "vat",
            "label": "VAT (15%)",
            "value": "360.00",
            "number": 360,
            "confidence": "high",
            "level": "high",
            "r": 7
          },
          {
            "key": "total",
            "label": "Total",
            "value": "2,760.00",
            "number": 2760,
            "confidence": "high",
            "level": "high",
            "r": 8
          }
        ]
      }
    },
    {
      "id": "total",
      "seller": {
        "ar": "مصنع المثال للبلوك",
        "en": "Example Block Factory"
      },
      "invoiceNo": "EX-2207",
      "subtotal": 1200,
      "vat": 180,
      "total": 1400,
      "checks": {
        "vat15": {
          "ok": true,
          "expected": 180,
          "stated": 180,
          "gap": 0
        },
        "total": {
          "ok": false,
          "computed": 1380,
          "stated": 1400,
          "gap": 20
        },
        "vatNumber": {
          "ok": true,
          "digits": 15,
          "edges": true
        }
      },
      "review": [
        "subtotal",
        "vat",
        "total"
      ],
      "needsReview": 3,
      "ar": {
        "file": "فاتورة-2.docx",
        "title": "فاتورة ضريبية",
        "workbook": "فاتورة-2.xlsx",
        "tabs": [
          "الحقول",
          "الفحوص"
        ],
        "head": {
          "B": "الحقل",
          "C": "القيمة",
          "D": "الرقم",
          "E": "الثقة"
        },
        "lines": [
          {
            "key": "invoiceNo",
            "label": "رقم الفاتورة",
            "value": "EX-2207",
            "number": null,
            "confidence": "عالية",
            "level": "high",
            "r": 2
          },
          {
            "key": "date",
            "label": "تاريخ الفاتورة",
            "value": "16/12/2026",
            "number": null,
            "confidence": "عالية",
            "level": "high",
            "r": 3
          },
          {
            "key": "seller",
            "label": "المورد",
            "value": "مصنع المثال للبلوك",
            "number": null,
            "confidence": "عالية",
            "level": "high",
            "r": 4
          },
          {
            "key": "vatNumber",
            "label": "الرقم الضريبي",
            "value": "311111111111113",
            "number": null,
            "confidence": "عالية",
            "level": "high",
            "r": 5
          },
          {
            "key": "subtotal",
            "label": "المبلغ قبل الضريبة",
            "value": "1,200.00",
            "number": 1200,
            "confidence": "متوسطة",
            "level": "medium",
            "r": 6
          },
          {
            "key": "vat",
            "label": "ضريبة القيمة المضافة",
            "value": "180.00",
            "number": 180,
            "confidence": "متوسطة",
            "level": "medium",
            "r": 7
          },
          {
            "key": "total",
            "label": "الإجمالي شامل الضريبة",
            "value": "1,400.00",
            "number": 1400,
            "confidence": "متوسطة",
            "level": "medium",
            "r": 8
          }
        ]
      },
      "en": {
        "file": "invoice-2.docx",
        "title": "Tax Invoice",
        "workbook": "invoice-2.xlsx",
        "tabs": [
          "Fields",
          "Checks"
        ],
        "head": {
          "B": "field",
          "C": "value",
          "D": "number",
          "E": "confidence"
        },
        "lines": [
          {
            "key": "invoiceNo",
            "label": "Invoice No.",
            "value": "EX-2207",
            "number": null,
            "confidence": "high",
            "level": "high",
            "r": 2
          },
          {
            "key": "date",
            "label": "Invoice Date",
            "value": "16/12/2026",
            "number": null,
            "confidence": "high",
            "level": "high",
            "r": 3
          },
          {
            "key": "seller",
            "label": "Seller",
            "value": "Example Block Factory",
            "number": null,
            "confidence": "high",
            "level": "high",
            "r": 4
          },
          {
            "key": "vatNumber",
            "label": "VAT Number",
            "value": "311111111111113",
            "number": null,
            "confidence": "high",
            "level": "high",
            "r": 5
          },
          {
            "key": "subtotal",
            "label": "Amount before VAT",
            "value": "1,200.00",
            "number": 1200,
            "confidence": "medium",
            "level": "medium",
            "r": 6
          },
          {
            "key": "vat",
            "label": "VAT (15%)",
            "value": "180.00",
            "number": 180,
            "confidence": "medium",
            "level": "medium",
            "r": 7
          },
          {
            "key": "total",
            "label": "Total",
            "value": "1,400.00",
            "number": 1400,
            "confidence": "medium",
            "level": "medium",
            "r": 8
          }
        ]
      }
    },
    {
      "id": "vat",
      "seller": {
        "ar": "ورشة المثال للألمنيوم",
        "en": "Example Aluminium Workshop"
      },
      "invoiceNo": "EX-3315",
      "subtotal": 3000,
      "vat": 300,
      "total": 3300,
      "checks": {
        "vat15": {
          "ok": false,
          "expected": 450,
          "stated": 300,
          "gap": -150
        },
        "total": {
          "ok": true,
          "computed": 3300,
          "stated": 3300,
          "gap": 0
        },
        "vatNumber": {
          "ok": false,
          "digits": 14,
          "edges": true
        }
      },
      "review": [
        "vatNumber",
        "subtotal",
        "vat"
      ],
      "needsReview": 3,
      "ar": {
        "file": "فاتورة-3.docx",
        "title": "فاتورة ضريبية",
        "workbook": "فاتورة-3.xlsx",
        "tabs": [
          "الحقول",
          "الفحوص"
        ],
        "head": {
          "B": "الحقل",
          "C": "القيمة",
          "D": "الرقم",
          "E": "الثقة"
        },
        "lines": [
          {
            "key": "invoiceNo",
            "label": "رقم الفاتورة",
            "value": "EX-3315",
            "number": null,
            "confidence": "عالية",
            "level": "high",
            "r": 2
          },
          {
            "key": "date",
            "label": "تاريخ الفاتورة",
            "value": "18/12/2026",
            "number": null,
            "confidence": "عالية",
            "level": "high",
            "r": 3
          },
          {
            "key": "seller",
            "label": "المورد",
            "value": "ورشة المثال للألمنيوم",
            "number": null,
            "confidence": "عالية",
            "level": "high",
            "r": 4
          },
          {
            "key": "vatNumber",
            "label": "الرقم الضريبي",
            "value": "30000000000003",
            "number": null,
            "confidence": "متوسطة",
            "level": "medium",
            "r": 5
          },
          {
            "key": "subtotal",
            "label": "المبلغ قبل الضريبة",
            "value": "3,000.00",
            "number": 3000,
            "confidence": "متوسطة",
            "level": "medium",
            "r": 6
          },
          {
            "key": "vat",
            "label": "ضريبة القيمة المضافة",
            "value": "300.00",
            "number": 300,
            "confidence": "متوسطة",
            "level": "medium",
            "r": 7
          },
          {
            "key": "total",
            "label": "الإجمالي شامل الضريبة",
            "value": "3,300.00",
            "number": 3300,
            "confidence": "عالية",
            "level": "high",
            "r": 8
          }
        ]
      },
      "en": {
        "file": "invoice-3.docx",
        "title": "Tax Invoice",
        "workbook": "invoice-3.xlsx",
        "tabs": [
          "Fields",
          "Checks"
        ],
        "head": {
          "B": "field",
          "C": "value",
          "D": "number",
          "E": "confidence"
        },
        "lines": [
          {
            "key": "invoiceNo",
            "label": "Invoice No.",
            "value": "EX-3315",
            "number": null,
            "confidence": "high",
            "level": "high",
            "r": 2
          },
          {
            "key": "date",
            "label": "Invoice Date",
            "value": "18/12/2026",
            "number": null,
            "confidence": "high",
            "level": "high",
            "r": 3
          },
          {
            "key": "seller",
            "label": "Seller",
            "value": "Example Aluminium Workshop",
            "number": null,
            "confidence": "high",
            "level": "high",
            "r": 4
          },
          {
            "key": "vatNumber",
            "label": "VAT Number",
            "value": "30000000000003",
            "number": null,
            "confidence": "medium",
            "level": "medium",
            "r": 5
          },
          {
            "key": "subtotal",
            "label": "Amount before VAT",
            "value": "3,000.00",
            "number": 3000,
            "confidence": "medium",
            "level": "medium",
            "r": 6
          },
          {
            "key": "vat",
            "label": "VAT (15%)",
            "value": "300.00",
            "number": 300,
            "confidence": "medium",
            "level": "medium",
            "r": 7
          },
          {
            "key": "total",
            "label": "Total",
            "value": "3,300.00",
            "number": 3300,
            "confidence": "high",
            "level": "high",
            "r": 8
          }
        ]
      }
    }
  ]
} as const;
