// Written by scripts/store-scenes/collections.mjs from the Collections Agent's own engine (server/domain/collections.ts) on a made-up sheet: do not edit by hand (collectionsScene.test.ts).
export const COLLECTIONS_SCENE = {
  "company": {
    "ar": "مؤسسة المثال للمقاولات",
    "en": "Example Contracting Est."
  },
  "today": "2026-12-23",
  "sheet": {
    "lines": 10,
    "headerRow": 1,
    "column": {
      "ar": "تاريخ الاستحقاق",
      "en": "Due Date"
    }
  },
  "skipped": [
    {
      "row": 5,
      "reason": "ALREADY_PAID",
      "number": "INV-1003"
    },
    {
      "row": 8,
      "reason": "DUPLICATE",
      "number": "INV-1058"
    },
    {
      "row": 11,
      "reason": "TOTAL_LINE"
    }
  ],
  "rule": {
    "from": {
      "polite": -3,
      "firm": 31,
      "final": 61
    },
    "cadence": {
      "polite": 7,
      "firm": 5,
      "final": 3
    }
  },
  "debtors": [
    {
      "key": "ufuq",
      "name": {
        "ar": "مؤسسة الأفق للمقاولات",
        "en": "Al Ufuq Contracting Est."
      }
    },
    {
      "key": "nukhba",
      "name": {
        "ar": "شركة النخبة للتوريدات",
        "en": "Al Nukhba Supplies Co."
      }
    },
    {
      "key": "riyada",
      "name": {
        "ar": "مكتب الريادة الهندسي",
        "en": "Al Riyada Engineering Office"
      }
    },
    {
      "key": "waha",
      "name": {
        "ar": "مصنع الواحة للألمنيوم",
        "en": "Al Waha Aluminium Factory"
      }
    }
  ],
  "days": [
    {
      "offset": 0,
      "date": "2026-12-23",
      "overdue": 74352.5,
      "notDue": 54165,
      "open": 128517.5,
      "lanes": [
        {
          "key": "ufuq",
          "stage": "firm",
          "overdue": 57160,
          "open": 82000,
          "oldest": 31,
          "next": "2026-12-23",
          "items": [
            {
              "number": "INV-1041",
              "row": 2,
              "balance": 42900,
              "days": 31,
              "bucket": "d31_60"
            },
            {
              "number": "INV-1058",
              "row": 4,
              "balance": 14260,
              "days": 12,
              "bucket": "d1_30"
            },
            {
              "number": "INV-1080",
              "row": 9,
              "balance": 24840,
              "days": -18,
              "bucket": "not_due"
            }
          ]
        },
        {
          "key": "nukhba",
          "stage": "firm",
          "overdue": 10580,
          "open": 19205,
          "oldest": 57,
          "next": "2026-12-27",
          "items": [
            {
              "number": "INV-0987",
              "row": 3,
              "balance": 10580,
              "days": 57,
              "bucket": "d31_60"
            },
            {
              "number": "INV-1083",
              "row": 10,
              "balance": 8625,
              "days": -12,
              "bucket": "not_due"
            }
          ]
        },
        {
          "key": "riyada",
          "stage": "polite",
          "overdue": 6612.5,
          "open": 6612.5,
          "oldest": 3,
          "next": "2026-12-24",
          "items": [
            {
              "number": "INV-1066",
              "row": 6,
              "balance": 6612.5,
              "days": 3,
              "bucket": "d1_30"
            }
          ]
        },
        {
          "key": "waha",
          "stage": null,
          "overdue": 0,
          "open": 20700,
          "oldest": -5,
          "next": null,
          "items": [
            {
              "number": "INV-1072",
              "row": 7,
              "balance": 20700,
              "days": -5,
              "bucket": "not_due"
            }
          ]
        }
      ],
      "remind": [
        "ufuq"
      ],
      "first": {
        "key": "ufuq",
        "stage": "firm",
        "oldest": 31,
        "amount": 82000,
        "last": {
          "date": "2026-12-17",
          "stage": "polite",
          "channel": "whatsapp"
        },
        "source": {
          "row": 2,
          "number": "INV-1041",
          "typed": "22/11/2026",
          "read": "2026-11-22"
        }
      },
      "draft": {
        "ar": "السلام عليكم مؤسسة الأفق للمقاولات،\nلم يصلنا بعد سداد المبالغ التالية رغم تذكيرنا السابق:\n• الفاتورة INV-1041: 42,900.00 ريال، مستحقة منذ 2026-11-22 (31 يوماً)\n• الفاتورة INV-1058: 14,260.00 ريال، مستحقة منذ 2026-12-11 (12 يوماً)\n• الفاتورة INV-1080: 24,840.00 ريال، تستحق في 2027-01-10\nالإجمالي: 82,000.00 ريال\nنرجو السداد أو تحديد موعد مؤكد للسداد قبل 2026-12-28، وإن كان هناك ما يمنع السداد فأخبرونا لنحلّه معاً.\nمع التقدير، مؤسسة المثال للمقاولات",
        "en": "Hello Al Ufuq Contracting Est.,\nWe have not yet received payment for the following, despite our earlier reminder:\n• Invoice INV-1041: 42,900.00 SAR, due 2026-11-22 (31 days ago)\n• Invoice INV-1058: 14,260.00 SAR, due 2026-12-11 (12 days ago)\n• Invoice INV-1080: 24,840.00 SAR, due on 2027-01-10\nTotal: 82,000.00 SAR\nPlease pay or confirm a payment date by 2026-12-28. If something is holding the payment, tell us and we will sort it out together.\nKind regards, Example Contracting Est."
      }
    },
    {
      "offset": 7,
      "date": "2026-12-30",
      "overdue": 95052.5,
      "notDue": 33465,
      "open": 128517.5,
      "lanes": [
        {
          "key": "ufuq",
          "stage": "firm",
          "overdue": 57160,
          "open": 82000,
          "oldest": 38,
          "next": "2026-12-30",
          "items": [
            {
              "number": "INV-1041",
              "row": 2,
              "balance": 42900,
              "days": 38,
              "bucket": "d31_60"
            },
            {
              "number": "INV-1058",
              "row": 4,
              "balance": 14260,
              "days": 19,
              "bucket": "d1_30"
            },
            {
              "number": "INV-1080",
              "row": 9,
              "balance": 24840,
              "days": -11,
              "bucket": "not_due"
            }
          ]
        },
        {
          "key": "nukhba",
          "stage": "final",
          "overdue": 10580,
          "open": 19205,
          "oldest": 64,
          "next": "2026-12-30",
          "items": [
            {
              "number": "INV-0987",
              "row": 3,
              "balance": 10580,
              "days": 64,
              "bucket": "d61_90"
            },
            {
              "number": "INV-1083",
              "row": 10,
              "balance": 8625,
              "days": -5,
              "bucket": "not_due"
            }
          ]
        },
        {
          "key": "riyada",
          "stage": "polite",
          "overdue": 6612.5,
          "open": 6612.5,
          "oldest": 10,
          "next": "2026-12-30",
          "items": [
            {
              "number": "INV-1066",
              "row": 6,
              "balance": 6612.5,
              "days": 10,
              "bucket": "d1_30"
            }
          ]
        },
        {
          "key": "waha",
          "stage": "polite",
          "overdue": 20700,
          "open": 20700,
          "oldest": 2,
          "next": "2026-12-30",
          "items": [
            {
              "number": "INV-1072",
              "row": 7,
              "balance": 20700,
              "days": 2,
              "bucket": "d1_30"
            }
          ]
        }
      ],
      "remind": [
        "ufuq",
        "waha",
        "nukhba",
        "riyada"
      ],
      "first": {
        "key": "ufuq",
        "stage": "firm",
        "oldest": 38,
        "amount": 82000,
        "last": {
          "date": "2026-12-17",
          "stage": "polite",
          "channel": "whatsapp"
        },
        "source": {
          "row": 2,
          "number": "INV-1041",
          "typed": "22/11/2026",
          "read": "2026-11-22"
        }
      },
      "draft": {
        "ar": "السلام عليكم مؤسسة الأفق للمقاولات،\nلم يصلنا بعد سداد المبالغ التالية رغم تذكيرنا السابق:\n• الفاتورة INV-1041: 42,900.00 ريال، مستحقة منذ 2026-11-22 (38 يوماً)\n• الفاتورة INV-1058: 14,260.00 ريال، مستحقة منذ 2026-12-11 (19 يوماً)\n• الفاتورة INV-1080: 24,840.00 ريال، تستحق في 2027-01-10\nالإجمالي: 82,000.00 ريال\nنرجو السداد أو تحديد موعد مؤكد للسداد قبل 2027-01-04، وإن كان هناك ما يمنع السداد فأخبرونا لنحلّه معاً.\nمع التقدير، مؤسسة المثال للمقاولات",
        "en": "Hello Al Ufuq Contracting Est.,\nWe have not yet received payment for the following, despite our earlier reminder:\n• Invoice INV-1041: 42,900.00 SAR, due 2026-11-22 (38 days ago)\n• Invoice INV-1058: 14,260.00 SAR, due 2026-12-11 (19 days ago)\n• Invoice INV-1080: 24,840.00 SAR, due on 2027-01-10\nTotal: 82,000.00 SAR\nPlease pay or confirm a payment date by 2027-01-04. If something is holding the payment, tell us and we will sort it out together.\nKind regards, Example Contracting Est."
      }
    },
    {
      "offset": 14,
      "date": "2027-01-06",
      "overdue": 103677.5,
      "notDue": 24840,
      "open": 128517.5,
      "lanes": [
        {
          "key": "ufuq",
          "stage": "firm",
          "overdue": 57160,
          "open": 82000,
          "oldest": 45,
          "next": "2027-01-06",
          "items": [
            {
              "number": "INV-1041",
              "row": 2,
              "balance": 42900,
              "days": 45,
              "bucket": "d31_60"
            },
            {
              "number": "INV-1058",
              "row": 4,
              "balance": 14260,
              "days": 26,
              "bucket": "d1_30"
            },
            {
              "number": "INV-1080",
              "row": 9,
              "balance": 24840,
              "days": -4,
              "bucket": "not_due"
            }
          ]
        },
        {
          "key": "nukhba",
          "stage": "final",
          "overdue": 19205,
          "open": 19205,
          "oldest": 71,
          "next": "2027-01-06",
          "items": [
            {
              "number": "INV-0987",
              "row": 3,
              "balance": 10580,
              "days": 71,
              "bucket": "d61_90"
            },
            {
              "number": "INV-1083",
              "row": 10,
              "balance": 8625,
              "days": 2,
              "bucket": "d1_30"
            }
          ]
        },
        {
          "key": "riyada",
          "stage": "polite",
          "overdue": 6612.5,
          "open": 6612.5,
          "oldest": 17,
          "next": "2027-01-06",
          "items": [
            {
              "number": "INV-1066",
              "row": 6,
              "balance": 6612.5,
              "days": 17,
              "bucket": "d1_30"
            }
          ]
        },
        {
          "key": "waha",
          "stage": "polite",
          "overdue": 20700,
          "open": 20700,
          "oldest": 9,
          "next": "2027-01-06",
          "items": [
            {
              "number": "INV-1072",
              "row": 7,
              "balance": 20700,
              "days": 9,
              "bucket": "d1_30"
            }
          ]
        }
      ],
      "remind": [
        "ufuq",
        "waha",
        "nukhba",
        "riyada"
      ],
      "first": {
        "key": "ufuq",
        "stage": "firm",
        "oldest": 45,
        "amount": 82000,
        "last": {
          "date": "2026-12-17",
          "stage": "polite",
          "channel": "whatsapp"
        },
        "source": {
          "row": 2,
          "number": "INV-1041",
          "typed": "22/11/2026",
          "read": "2026-11-22"
        }
      },
      "draft": {
        "ar": "السلام عليكم مؤسسة الأفق للمقاولات،\nلم يصلنا بعد سداد المبالغ التالية رغم تذكيرنا السابق:\n• الفاتورة INV-1041: 42,900.00 ريال، مستحقة منذ 2026-11-22 (45 يوماً)\n• الفاتورة INV-1058: 14,260.00 ريال، مستحقة منذ 2026-12-11 (26 يوماً)\n• الفاتورة INV-1080: 24,840.00 ريال، تستحق في 2027-01-10\nالإجمالي: 82,000.00 ريال\nنرجو السداد أو تحديد موعد مؤكد للسداد قبل 2027-01-11، وإن كان هناك ما يمنع السداد فأخبرونا لنحلّه معاً.\nمع التقدير، مؤسسة المثال للمقاولات",
        "en": "Hello Al Ufuq Contracting Est.,\nWe have not yet received payment for the following, despite our earlier reminder:\n• Invoice INV-1041: 42,900.00 SAR, due 2026-11-22 (45 days ago)\n• Invoice INV-1058: 14,260.00 SAR, due 2026-12-11 (26 days ago)\n• Invoice INV-1080: 24,840.00 SAR, due on 2027-01-10\nTotal: 82,000.00 SAR\nPlease pay or confirm a payment date by 2027-01-11. If something is holding the payment, tell us and we will sort it out together.\nKind regards, Example Contracting Est."
      }
    }
  ]
} as const;
