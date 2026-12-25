// Written by scripts/store-scenes/quote-builder.mjs from the Quote Builder tool's own sample and engine: do not edit by hand (quoteBuilderScene.test.ts).
export const QUOTE_BUILDER_SCENE = {
  "seller": {
    "ar": "مؤسسة نسيم البرودة للتكييف",
    "en": "Naseem Cooling Est."
  },
  "client": {
    "ar": "مطعم الورد",
    "en": "Al Ward Restaurant"
  },
  "subject": {
    "ar": "توريد وتركيب مكيفات سبليت مع التمديدات وعقد صيانة",
    "en": "Supply and installation of split AC units with piping and a maintenance contract"
  },
  "chat": {
    "ar": [
      "تركيب 3 مكيفات سبليت 2 طن بسعر 2400 للوحدة",
      "تمديد نحاس 15 متر × 45",
      "عدد 3 قواعد تثبيت حديد الواحدة 120",
      "تمديد كهرباء 3 نقاط بسعر 150",
      "عقد صيانة 4 زيارات بـ 350 للزيارة",
      "رافعة لرفع الوحدات الخارجية مقطوعية 900",
      "تمديد نحاس إضافي 5 متر × 85",
      "ثرموستات ذكي 2 حبة ب 180"
    ],
    "en": [
      "Install 3 split AC units 2 ton @ 2400 each",
      "Copper piping 15 m x 45",
      "3 steel mounting brackets at 120 each",
      "Electrical wiring 3 points @ 150",
      "Maintenance contract 4 visits @ 350 per visit",
      "Crane to lift outdoor units lump sum 900",
      "Extra copper piping 5 m x 85",
      "Smart thermostat 2 pcs @ 180"
    ]
  },
  "lines": [
    {
      "desc": {
        "ar": "تركيب مكيفات سبليت 2 طن",
        "en": "Install split AC units 2 ton"
      },
      "unit": {
        "ar": "وحدة",
        "en": "unit"
      },
      "qty": 3,
      "price": 2400,
      "amount": 7200
    },
    {
      "desc": {
        "ar": "تمديد نحاس",
        "en": "Copper piping"
      },
      "unit": {
        "ar": "م.ط",
        "en": "m"
      },
      "qty": 15,
      "price": 45,
      "amount": 675
    },
    {
      "desc": {
        "ar": "قواعد تثبيت حديد",
        "en": "Steel mounting brackets"
      },
      "unit": {
        "ar": "وحدة",
        "en": "unit"
      },
      "qty": 3,
      "price": 120,
      "amount": 360
    },
    {
      "desc": {
        "ar": "تمديد كهرباء",
        "en": "Electrical wiring"
      },
      "unit": {
        "ar": "نقطة",
        "en": "point"
      },
      "qty": 3,
      "price": 150,
      "amount": 450
    },
    {
      "desc": {
        "ar": "عقد صيانة",
        "en": "Maintenance contract"
      },
      "unit": {
        "ar": "زيارة",
        "en": "visit"
      },
      "qty": 4,
      "price": 350,
      "amount": 1400
    },
    {
      "desc": {
        "ar": "رافعة لرفع الوحدات الخارجية",
        "en": "Crane to lift outdoor units"
      },
      "unit": {
        "ar": "مقطوعية",
        "en": "lump sum"
      },
      "qty": 1,
      "price": 900,
      "amount": 900
    },
    {
      "desc": {
        "ar": "تمديد نحاس إضافي",
        "en": "Extra copper piping"
      },
      "unit": {
        "ar": "م.ط",
        "en": "m"
      },
      "qty": 5,
      "price": 85,
      "amount": 425
    },
    {
      "desc": {
        "ar": "ثرموستات ذكي",
        "en": "Smart thermostat"
      },
      "unit": {
        "ar": "حبة",
        "en": "pc"
      },
      "qty": 2,
      "price": 180,
      "amount": 360
    }
  ],
  "sub": 11770,
  "vat": 1765.5,
  "total": 13535.5,
  "words": {
    "ar": "فقط ثلاثة عشر ألفاً وخمسمائة وخمسة وثلاثون ريالاً سعودياً وخمسون هللة لا غير",
    "en": "Thirteen thousand five hundred thirty-five Saudi riyals and fifty halalas only"
  },
  "cost": 8720,
  "terms": [
    {
      "id": "304030",
      "stages": [
        {
          "pct": 30,
          "label": {
            "ar": "مقدماً عند الاعتماد",
            "en": "Advance on approval"
          },
          "amount": 4060.65
        },
        {
          "pct": 40,
          "label": {
            "ar": "عند توريد المواد",
            "en": "On material delivery"
          },
          "amount": 5414.2
        },
        {
          "pct": 30,
          "label": {
            "ar": "عند التسليم النهائي",
            "en": "On final handover"
          },
          "amount": 4060.65
        }
      ],
      "firstPaid": 4060.65,
      "firstNet": 3531,
      "verdict": "funds",
      "fromPocket": 5189
    },
    {
      "id": "5050",
      "stages": [
        {
          "pct": 50,
          "label": {
            "ar": "مقدماً عند الاعتماد",
            "en": "Advance on approval"
          },
          "amount": 6767.75
        },
        {
          "pct": 50,
          "label": {
            "ar": "عند التسليم",
            "en": "On delivery"
          },
          "amount": 6767.75
        }
      ],
      "firstPaid": 6767.75,
      "firstNet": 5885,
      "verdict": "funds",
      "fromPocket": 2835
    },
    {
      "id": "adv100",
      "stages": [
        {
          "pct": 100,
          "label": {
            "ar": "كاملة عند الاعتماد",
            "en": "In full on approval"
          },
          "amount": 13535.5
        }
      ],
      "firstPaid": 13535.5,
      "firstNet": 11770,
      "verdict": "covered",
      "fromPocket": 0
    }
  ]
} as const;
