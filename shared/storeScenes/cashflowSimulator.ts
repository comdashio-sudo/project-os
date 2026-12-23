// Written by scripts/store-scenes/cashflow-simulator.mjs from the Cashflow Simulator tool's own sample and engine: do not edit by hand (cashflowSimulatorScene.test.ts).
export const CASHFLOW_SIMULATOR_SCENE = {
  "company": {
    "ar": "شركة نسق للخدمات الفنية (مثال)",
    "en": "Nasaq Technical Services (sample)"
  },
  "year": 2027,
  "months": [
    {
      "m": 1,
      "ar": "يناير",
      "en": "Jan"
    },
    {
      "m": 2,
      "ar": "فبراير",
      "en": "Feb"
    },
    {
      "m": 3,
      "ar": "مارس",
      "en": "Mar"
    },
    {
      "m": 4,
      "ar": "أبريل",
      "en": "Apr"
    },
    {
      "m": 5,
      "ar": "مايو",
      "en": "May"
    },
    {
      "m": 6,
      "ar": "يونيو",
      "en": "Jun"
    },
    {
      "m": 7,
      "ar": "يوليو",
      "en": "Jul"
    },
    {
      "m": 8,
      "ar": "أغسطس",
      "en": "Aug"
    },
    {
      "m": 9,
      "ar": "سبتمبر",
      "en": "Sep"
    },
    {
      "m": 10,
      "ar": "أكتوبر",
      "en": "Oct"
    },
    {
      "m": 11,
      "ar": "نوفمبر",
      "en": "Nov"
    },
    {
      "m": 12,
      "ar": "ديسمبر",
      "en": "Dec"
    }
  ],
  "openingCash": 140000,
  "minBalance": 60000,
  "van": {
    "label": {
      "ar": "سيارة خدمة جديدة (دفعة أولى)",
      "en": "New service van (down payment)"
    },
    "payment": 97750,
    "vat": 12750,
    "planned": 5,
    "toolPick": 8
  },
  "lever": {
    "ar": "أجّل «سيارة خدمة جديدة (دفعة أولى)» من يونيو إلى سبتمبر",
    "en": "Move \"New service van (down payment)\" from Jun to Sep"
  },
  "options": [
    {
      "month": 5,
      "closes": [
        67160,
        101156,
        98180,
        57050,
        59582,
        -24320,
        -87800,
        -14750,
        96250,
        128410,
        186970,
        228280
      ],
      "lowest": -87800,
      "lowestMonth": 6,
      "below": [
        5,
        6,
        7
      ],
      "gain": 0
    },
    {
      "month": 6,
      "closes": [
        67160,
        101156,
        98180,
        57050,
        59582,
        73430,
        -100550,
        -27500,
        83500,
        128410,
        186970,
        228280
      ],
      "lowest": -100550,
      "lowestMonth": 6,
      "below": [
        6,
        7
      ],
      "gain": -12750
    },
    {
      "month": 7,
      "closes": [
        67160,
        101156,
        98180,
        57050,
        59582,
        73430,
        -2800,
        -27500,
        83500,
        128410,
        186970,
        228280
      ],
      "lowest": -27500,
      "lowestMonth": 7,
      "below": [
        6,
        7
      ],
      "gain": 60300
    },
    {
      "month": 8,
      "closes": [
        67160,
        101156,
        98180,
        57050,
        59582,
        73430,
        -2800,
        70250,
        83500,
        128410,
        186970,
        228280
      ],
      "lowest": -2800,
      "lowestMonth": 6,
      "below": [
        6
      ],
      "gain": 85000
    }
  ],
  "together": {
    "count": 3,
    "lowest": 70265,
    "lowestMonth": 0
  }
} as const;
