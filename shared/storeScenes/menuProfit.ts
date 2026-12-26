// Written by scripts/store-scenes/menu-profit.mjs from the Menu Profit tool's own sample and engine: do not edit by hand (menuProfitScene.test.ts).
export const MENU_PROFIT_SCENE = {
  "month": {
    "periods": [
      {
        "start": "2026-12-01",
        "end": "2026-12-21",
        "days": 21,
        "profit": 15837.62
      },
      {
        "start": "2026-12-22",
        "end": "2026-12-31",
        "days": 10,
        "profit": 7552.83
      }
    ],
    "profit": 23390.45,
    "days": 31,
    "daysInMonth": 31
  },
  "moves": [
    {
      "kind": "appRise",
      "dish": null,
      "channel": {
        "ar": "تطبيق توصيل (أ)",
        "en": "Delivery app (A)"
      },
      "from": null,
      "to": null,
      "pct": 21,
      "gain": 4149.64
    },
    {
      "kind": "promo",
      "dish": null,
      "channel": {
        "ar": "تطبيق توصيل (أ)",
        "en": "Delivery app (A)"
      },
      "from": null,
      "to": null,
      "pct": 10,
      "gain": 3226.16
    },
    {
      "kind": "pack",
      "dish": null,
      "channel": {
        "ar": "تطبيق توصيل (أ)",
        "en": "Delivery app (A)"
      },
      "from": null,
      "to": null,
      "pct": null,
      "gain": 2934.64
    },
    {
      "kind": "hallFc",
      "dish": {
        "ar": "دبل تشيز برجر",
        "en": "Double cheeseburger"
      },
      "channel": null,
      "from": 39,
      "to": 52,
      "pct": null,
      "gain": 2318.86
    },
    {
      "kind": "hallFc",
      "dish": {
        "ar": "برجر دجاج مقرمش",
        "en": "Crispy chicken burger"
      },
      "channel": null,
      "from": 26,
      "to": 35,
      "pct": null,
      "gain": 1883.21
    }
  ],
  "dish": {
    "ar": "برجر الورد الكلاسيكي",
    "en": "Al Ward classic burger"
  },
  "place": {
    "ar": "برجر وكافيه الورد",
    "en": "Al Ward Burger & Café"
  },
  "channel": {
    "ar": "تطبيق توصيل (أ)",
    "en": "Delivery app (A)"
  },
  "dineName": {
    "ar": "الصالة والسفري",
    "en": "Dine-in & takeaway"
  },
  "menuPrice": 29,
  "monthlyOnApp": 306,
  "breakEven": 32.41,
  "dine": {
    "price": 29,
    "profit": 11.87,
    "margin": 40.93,
    "parts": {
      "vat": 3.78,
      "food": 9,
      "packaging": 0,
      "bag": 0,
      "labour": 4,
      "commission": 0,
      "appFee": 0,
      "promo": 0,
      "payment": 0.35,
      "delivery": 0,
      "returns": 0
    },
    "month": 4272.92
  },
  "steps": [
    {
      "price": 29,
      "profit": -1.82,
      "margin": -6.26,
      "parts": {
        "vat": 3.78,
        "food": 9.01,
        "packaging": 2.96,
        "bag": 0,
        "labour": 4,
        "commission": 7.25,
        "appFee": 1.3,
        "promo": 2.52,
        "payment": 0,
        "delivery": 0,
        "returns": 0
      },
      "month": -555.51
    },
    {
      "price": 30,
      "profit": -1.28,
      "margin": -4.28,
      "parts": {
        "vat": 3.91,
        "food": 9,
        "packaging": 2.96,
        "bag": 0,
        "labour": 4,
        "commission": 7.5,
        "appFee": 1.3,
        "promo": 2.61,
        "payment": 0,
        "delivery": 0,
        "returns": 0
      },
      "month": -392.53
    },
    {
      "price": 31,
      "profit": -0.75,
      "margin": -2.42,
      "parts": {
        "vat": 4.04,
        "food": 9,
        "packaging": 2.96,
        "bag": 0,
        "labour": 4,
        "commission": 7.75,
        "appFee": 1.3,
        "promo": 2.7,
        "payment": 0,
        "delivery": 0,
        "returns": 0
      },
      "month": -229.55
    },
    {
      "price": 32,
      "profit": -0.22,
      "margin": -0.68,
      "parts": {
        "vat": 4.17,
        "food": 9.01,
        "packaging": 2.96,
        "bag": 0,
        "labour": 4,
        "commission": 8,
        "appFee": 1.3,
        "promo": 2.78,
        "payment": 0,
        "delivery": 0,
        "returns": 0
      },
      "month": -66.57
    },
    {
      "price": 33,
      "profit": 0.32,
      "margin": 0.95,
      "parts": {
        "vat": 4.3,
        "food": 9,
        "packaging": 2.96,
        "bag": 0,
        "labour": 4,
        "commission": 8.25,
        "appFee": 1.3,
        "promo": 2.87,
        "payment": 0,
        "delivery": 0,
        "returns": 0
      },
      "month": 96.41
    },
    {
      "price": 34,
      "profit": 0.85,
      "margin": 2.49,
      "parts": {
        "vat": 4.43,
        "food": 9,
        "packaging": 2.96,
        "bag": 0,
        "labour": 4,
        "commission": 8.5,
        "appFee": 1.3,
        "promo": 2.96,
        "payment": 0,
        "delivery": 0,
        "returns": 0
      },
      "month": 259.39
    },
    {
      "price": 35,
      "profit": 1.38,
      "margin": 3.94,
      "parts": {
        "vat": 4.57,
        "food": 9,
        "packaging": 2.96,
        "bag": 0,
        "labour": 4,
        "commission": 8.75,
        "appFee": 1.3,
        "promo": 3.04,
        "payment": 0,
        "delivery": 0,
        "returns": 0
      },
      "month": 422.36
    },
    {
      "price": 36,
      "profit": 1.91,
      "margin": 5.31,
      "parts": {
        "vat": 4.7,
        "food": 9,
        "packaging": 2.96,
        "bag": 0,
        "labour": 4,
        "commission": 9,
        "appFee": 1.3,
        "promo": 3.13,
        "payment": 0,
        "delivery": 0,
        "returns": 0
      },
      "month": 585.34
    },
    {
      "price": 37,
      "profit": 2.45,
      "margin": 6.61,
      "parts": {
        "vat": 4.83,
        "food": 9,
        "packaging": 2.96,
        "bag": 0,
        "labour": 4,
        "commission": 9.24,
        "appFee": 1.3,
        "promo": 3.22,
        "payment": 0,
        "delivery": 0,
        "returns": 0
      },
      "month": 748.32
    },
    {
      "price": 38,
      "profit": 2.98,
      "margin": 7.84,
      "parts": {
        "vat": 4.96,
        "food": 9,
        "packaging": 2.96,
        "bag": 0,
        "labour": 4,
        "commission": 9.5,
        "appFee": 1.3,
        "promo": 3.3,
        "payment": 0,
        "delivery": 0,
        "returns": 0
      },
      "month": 911.3
    },
    {
      "price": 39,
      "profit": 3.51,
      "margin": 9,
      "parts": {
        "vat": 5.09,
        "food": 9,
        "packaging": 2.96,
        "bag": 0,
        "labour": 4,
        "commission": 9.75,
        "appFee": 1.3,
        "promo": 3.39,
        "payment": 0,
        "delivery": 0,
        "returns": 0
      },
      "month": 1074.28
    },
    {
      "price": 40,
      "profit": 4.04,
      "margin": 10.11,
      "parts": {
        "vat": 5.22,
        "food": 9,
        "packaging": 2.96,
        "bag": 0,
        "labour": 4,
        "commission": 10,
        "appFee": 1.3,
        "promo": 3.48,
        "payment": 0,
        "delivery": 0,
        "returns": 0
      },
      "month": 1237.25
    },
    {
      "price": 41,
      "profit": 4.58,
      "margin": 11.16,
      "parts": {
        "vat": 5.35,
        "food": 9,
        "packaging": 2.96,
        "bag": 0,
        "labour": 4,
        "commission": 10.24,
        "appFee": 1.3,
        "promo": 3.57,
        "payment": 0,
        "delivery": 0,
        "returns": 0
      },
      "month": 1400.23
    }
  ]
} as const;
