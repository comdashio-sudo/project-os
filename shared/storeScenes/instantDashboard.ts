// Written by scripts/store-scenes/instant-dashboard.mjs from the Instant Dashboard tool's own sample and engine: do not edit by hand (instantDashboardScene.test.ts).
export const INSTANT_DASHBOARD_SCENE = {
  "ar": {
    "place": "مقاهي المثال",
    "title": "تقرير المبيعات التفصيلي — مقاهي المثال",
    "source": "مستخرج من نظام نقاط البيع",
    "head": {
      "date": "التاريخ",
      "branch": "الفرع",
      "product": "المنتج",
      "amount": "الإجمالي"
    },
    "file": {
      "lines": 627,
      "emptyLines": 3,
      "rows": 624,
      "sales": 601,
      "titleRows": 2,
      "repeatedHeaders": 1,
      "totals": 19,
      "excelDates": 289,
      "textDates": 312,
      "indicCells": 407,
      "textAmounts": 191,
      "emptyAmounts": 23
    },
    "sheet": [
      {
        "kind": "title",
        "line": 1,
        "cells": [
          "تقرير المبيعات التفصيلي — مقاهي المثال"
        ]
      },
      {
        "kind": "header",
        "line": 4,
        "cells": [
          "التاريخ",
          "الفرع",
          "المنتج",
          "الإجمالي"
        ]
      },
      {
        "kind": "excelDate",
        "line": 5,
        "cells": [
          "45839",
          "الدمام – الشاطئ",
          "كيكة التمر",
          "1305"
        ],
        "read": "2025-07-01"
      },
      {
        "kind": "textAmount",
        "line": 14,
        "cells": [
          "2025-07-09",
          "جدة – الروضة",
          "سبانش لاتيه",
          "722 ر.س"
        ],
        "read": 722
      },
      {
        "kind": "emptyAmount",
        "line": 17,
        "cells": [
          "45849",
          "الدمام – الشاطئ",
          "سبانش لاتيه",
          ""
        ],
        "qty": 57,
        "price": 19,
        "read": 1083
      },
      {
        "kind": "grandTotal",
        "line": 627,
        "cells": [
          "الإجمالي العام",
          "857280"
        ],
        "read": 857280
      }
    ],
    "total": 857280,
    "orders": 601,
    "range": "يوليو 2025 – ديسمبر 2026",
    "months": [
      {
        "ym": "2025-07",
        "label": "يوليو 25",
        "value": 37234,
        "partial": false
      },
      {
        "ym": "2025-08",
        "label": "أغسطس 25",
        "value": 36759,
        "partial": false
      },
      {
        "ym": "2025-09",
        "label": "سبتمبر 25",
        "value": 64752,
        "partial": false
      },
      {
        "ym": "2025-10",
        "label": "أكتوبر 25",
        "value": 43679,
        "partial": false
      },
      {
        "ym": "2025-11",
        "label": "نوفمبر 25",
        "value": 47519,
        "partial": false
      },
      {
        "ym": "2025-12",
        "label": "ديسمبر 25",
        "value": 49623,
        "partial": false
      },
      {
        "ym": "2026-01",
        "label": "يناير 26",
        "value": 60274,
        "partial": false
      },
      {
        "ym": "2026-02",
        "label": "فبراير 26",
        "value": 42645,
        "partial": false
      },
      {
        "ym": "2026-03",
        "label": "مارس 26",
        "value": 46994,
        "partial": false
      },
      {
        "ym": "2026-04",
        "label": "أبريل 26",
        "value": 53488,
        "partial": false
      },
      {
        "ym": "2026-05",
        "label": "مايو 26",
        "value": 48981,
        "partial": false
      },
      {
        "ym": "2026-06",
        "label": "يونيو 26",
        "value": 46941,
        "partial": false
      },
      {
        "ym": "2026-07",
        "label": "يوليو 26",
        "value": 42838,
        "partial": false
      },
      {
        "ym": "2026-08",
        "label": "أغسطس 26",
        "value": 47596,
        "partial": false
      },
      {
        "ym": "2026-09",
        "label": "سبتمبر 26",
        "value": 56559,
        "partial": false
      },
      {
        "ym": "2026-10",
        "label": "أكتوبر 26",
        "value": 51649,
        "partial": false
      },
      {
        "ym": "2026-11",
        "label": "نوفمبر 26",
        "value": 53039,
        "partial": false
      },
      {
        "ym": "2026-12",
        "label": "ديسمبر 26",
        "value": 26710,
        "partial": true
      }
    ],
    "branch": [
      {
        "key": "الرياض – العليا",
        "value": 337405,
        "share": 39
      },
      {
        "key": "جدة – الروضة",
        "value": 309835,
        "share": 36
      },
      {
        "key": "الدمام – الشاطئ",
        "value": 210040,
        "share": 25
      }
    ],
    "product": [
      {
        "key": "سبانش لاتيه",
        "value": 171190,
        "share": 20
      },
      {
        "key": "لاتيه",
        "value": 125749,
        "share": 15
      },
      {
        "key": "آيس لاتيه",
        "value": 101808,
        "share": 12
      },
      {
        "key": "قهوة سعودية",
        "value": 101052,
        "share": 12
      },
      {
        "key": "V60 مقطّرة",
        "value": 88620,
        "share": 10
      },
      {
        "key": "كولد برو",
        "value": 83480,
        "share": 10
      },
      {
        "key": "كيكة التمر",
        "value": 80745,
        "share": 9
      },
      {
        "key": "موهيتو ليمون",
        "value": 62000,
        "share": 7
      },
      {
        "key": "كرواسون زعتر",
        "value": 42636,
        "share": 5
      }
    ],
    "growth": {
      "pct": 3.4,
      "up": true,
      "months": 3,
      "label": "سبتمبر – نوفمبر 2026 مقابل سبتمبر – نوفمبر 2025",
      "curLabel": "سبتمبر – نوفمبر 2026",
      "prevLabel": "سبتمبر – نوفمبر 2025",
      "cur": 161247,
      "prev": 155950,
      "curMonths": [
        "2026-09",
        "2026-10",
        "2026-11"
      ],
      "prevMonths": [
        "2025-09",
        "2025-10",
        "2025-11"
      ]
    },
    "best": {
      "ym": "2025-09",
      "label": "سبتمبر 2025",
      "value": 64752
    },
    "bigSale": {
      "ym": "2025-09",
      "date": "2025-09-22",
      "customer": "فندق المثال",
      "value": 18360,
      "times": 15
    },
    "partial": {
      "ym": "2026-12",
      "label": "ديسمبر 2026",
      "day": 18
    }
  },
  "en": {
    "place": "Example Cafés",
    "title": "Detailed sales report — Example Cafés",
    "source": "Printed by the POS system",
    "head": {
      "date": "Date",
      "branch": "Branch",
      "product": "Product",
      "amount": "Total"
    },
    "file": {
      "lines": 627,
      "emptyLines": 3,
      "rows": 624,
      "sales": 601,
      "titleRows": 2,
      "repeatedHeaders": 1,
      "totals": 19,
      "excelDates": 289,
      "textDates": 312,
      "indicCells": 407,
      "textAmounts": 191,
      "emptyAmounts": 23
    },
    "sheet": [
      {
        "kind": "title",
        "line": 1,
        "cells": [
          "Detailed sales report — Example Cafés"
        ]
      },
      {
        "kind": "header",
        "line": 4,
        "cells": [
          "Date",
          "Branch",
          "Product",
          "Total"
        ]
      },
      {
        "kind": "excelDate",
        "line": 5,
        "cells": [
          "45839",
          "Dammam – Corniche",
          "Date cake",
          "1305"
        ],
        "read": "2025-07-01"
      },
      {
        "kind": "textAmount",
        "line": 14,
        "cells": [
          "2025-07-09",
          "Jeddah – Al Rawdah",
          "Spanish latte",
          "722 SAR"
        ],
        "read": 722
      },
      {
        "kind": "emptyAmount",
        "line": 17,
        "cells": [
          "45849",
          "Dammam – Corniche",
          "Spanish latte",
          ""
        ],
        "qty": 57,
        "price": 19,
        "read": 1083
      },
      {
        "kind": "grandTotal",
        "line": 627,
        "cells": [
          "GRAND TOTAL",
          "857280"
        ],
        "read": 857280
      }
    ],
    "total": 857280,
    "orders": 601,
    "range": "Jul 2025 – Dec 2026",
    "months": [
      {
        "ym": "2025-07",
        "label": "Jul '25",
        "value": 37234,
        "partial": false
      },
      {
        "ym": "2025-08",
        "label": "Aug '25",
        "value": 36759,
        "partial": false
      },
      {
        "ym": "2025-09",
        "label": "Sep '25",
        "value": 64752,
        "partial": false
      },
      {
        "ym": "2025-10",
        "label": "Oct '25",
        "value": 43679,
        "partial": false
      },
      {
        "ym": "2025-11",
        "label": "Nov '25",
        "value": 47519,
        "partial": false
      },
      {
        "ym": "2025-12",
        "label": "Dec '25",
        "value": 49623,
        "partial": false
      },
      {
        "ym": "2026-01",
        "label": "Jan '26",
        "value": 60274,
        "partial": false
      },
      {
        "ym": "2026-02",
        "label": "Feb '26",
        "value": 42645,
        "partial": false
      },
      {
        "ym": "2026-03",
        "label": "Mar '26",
        "value": 46994,
        "partial": false
      },
      {
        "ym": "2026-04",
        "label": "Apr '26",
        "value": 53488,
        "partial": false
      },
      {
        "ym": "2026-05",
        "label": "May '26",
        "value": 48981,
        "partial": false
      },
      {
        "ym": "2026-06",
        "label": "Jun '26",
        "value": 46941,
        "partial": false
      },
      {
        "ym": "2026-07",
        "label": "Jul '26",
        "value": 42838,
        "partial": false
      },
      {
        "ym": "2026-08",
        "label": "Aug '26",
        "value": 47596,
        "partial": false
      },
      {
        "ym": "2026-09",
        "label": "Sep '26",
        "value": 56559,
        "partial": false
      },
      {
        "ym": "2026-10",
        "label": "Oct '26",
        "value": 51649,
        "partial": false
      },
      {
        "ym": "2026-11",
        "label": "Nov '26",
        "value": 53039,
        "partial": false
      },
      {
        "ym": "2026-12",
        "label": "Dec '26",
        "value": 26710,
        "partial": true
      }
    ],
    "branch": [
      {
        "key": "Riyadh – Al Olaya",
        "value": 337405,
        "share": 39
      },
      {
        "key": "Jeddah – Al Rawdah",
        "value": 309835,
        "share": 36
      },
      {
        "key": "Dammam – Corniche",
        "value": 210040,
        "share": 25
      }
    ],
    "product": [
      {
        "key": "Spanish latte",
        "value": 171190,
        "share": 20
      },
      {
        "key": "Latte",
        "value": 125749,
        "share": 15
      },
      {
        "key": "Iced latte",
        "value": 101808,
        "share": 12
      },
      {
        "key": "Saudi coffee",
        "value": 101052,
        "share": 12
      },
      {
        "key": "V60 pour-over",
        "value": 88620,
        "share": 10
      },
      {
        "key": "Cold brew",
        "value": 83480,
        "share": 10
      },
      {
        "key": "Date cake",
        "value": 80745,
        "share": 9
      },
      {
        "key": "Lemon mojito",
        "value": 62000,
        "share": 7
      },
      {
        "key": "Zaatar croissant",
        "value": 42636,
        "share": 5
      }
    ],
    "growth": {
      "pct": 3.4,
      "up": true,
      "months": 3,
      "label": "Sep – Nov 2026 vs Sep – Nov 2025",
      "curLabel": "Sep – Nov 2026",
      "prevLabel": "Sep – Nov 2025",
      "cur": 161247,
      "prev": 155950,
      "curMonths": [
        "2026-09",
        "2026-10",
        "2026-11"
      ],
      "prevMonths": [
        "2025-09",
        "2025-10",
        "2025-11"
      ]
    },
    "best": {
      "ym": "2025-09",
      "label": "Sep 2025",
      "value": 64752
    },
    "bigSale": {
      "ym": "2025-09",
      "date": "2025-09-22",
      "customer": "Example Hotel",
      "value": 18360,
      "times": 15
    },
    "partial": {
      "ym": "2026-12",
      "label": "Dec 2026",
      "day": 18
    }
  },
  "account": {
    "ar": {
      "messy": "624 صفاً في الملف = 601 محسوبة + 23 متروكة",
      "left": "عناوين وإجماليات",
      "tidy": "602 صفاً في الملف = 601 محسوبة + 1 متروكة"
    },
    "en": {
      "messy": "624 rows in the file = 601 counted + 23 left out",
      "left": "Headings and totals",
      "tidy": "602 rows in the file = 601 counted + 1 left out"
    },
    "ur": {
      "messy": "فائل کی 624 قطاریں = 601 گنی گئیں + 23 چھوڑی گئیں",
      "left": "عنوان اور کل",
      "tidy": "فائل کی 602 قطاریں = 601 گنی گئیں + 1 چھوڑی گئیں"
    }
  }
} as const;
