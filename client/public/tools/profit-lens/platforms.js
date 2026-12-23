/* Generated from build/platforms.json. Checked 2026-12-23. */
window.DashioPlatforms = {
 "checked": "2026-12-23",
 "note_ar": "النسب قبل الضريبة، وتُضاف عليها ضريبة 15%. الحد الأدنى لعمولة نون وأمازون 1 ر.س للقطعة. راجع عقدك، فالنسب تتغير.",
 "note_en": "Rates are before VAT; 15% VAT is added on top. Noon and Amazon charge at least 1 SAR per item. Check your contract, as rates change.",
 "sources": [
  {
   "name": "Salla help: payment fees (last reviewed 16 Dec 2026)",
   "url": "https://help.salla.sa/topics/x/m8c13e9kufo5aso90kwokgjz/questions"
  },
  {
   "name": "Zid payments page (Growth plan)",
   "url": "https://zid.sa/en/solutions/payments"
  },
  {
   "name": "noon partners: FBP fees in KSA (from 10 Sep 2026)",
   "url": "https://helpcenter.noon.partners/en/category/fulfilled-by-partner-fbp/fulfilled-by-partner-fbp-fees-in-ksa"
  },
  {
   "name": "Amazon.sa seller pricing",
   "url": "https://sell.amazon.sa/pricing"
  }
 ],
 "list": [
  {
   "id": "own",
   "ar": "متجري الخاص (أدخل النسب بنفسي)",
   "en": "My own store (enter rates myself)",
   "comm": 0,
   "pay": 0,
   "payFixed": 0,
   "src": ""
  },
  {
   "id": "salla-mada",
   "ar": "سلة · الدفع بمدى",
   "en": "Salla · mada",
   "comm": 0,
   "pay": 0.01,
   "payFixed": 1,
   "src": "salla"
  },
  {
   "id": "salla-card",
   "ar": "سلة · فيزا وماستركارد",
   "en": "Salla · Visa / Mastercard",
   "comm": 0,
   "pay": 0.022,
   "payFixed": 1,
   "src": "salla"
  },
  {
   "id": "salla-stc",
   "ar": "سلة · STC Pay",
   "en": "Salla · STC Pay",
   "comm": 0,
   "pay": 0.013,
   "payFixed": 1,
   "src": "salla"
  },
  {
   "id": "zid-mada",
   "ar": "زد · الدفع بمدى (باقة النمو)",
   "en": "Zid · mada (Growth plan)",
   "comm": 0,
   "pay": 0.01,
   "payFixed": 1,
   "src": "zid",
   "unsure": true
  },
  {
   "id": "noon-fashion",
   "ar": "نون · ملابس وأحذية",
   "en": "Noon · Apparel and footwear",
   "comm": 0.27,
   "pay": 0,
   "payFixed": 0,
   "src": "noon"
  },
  {
   "id": "noon-frag",
   "ar": "نون · عطور",
   "en": "Noon · Fragrance",
   "comm": 0.15,
   "pay": 0,
   "payFixed": 0,
   "src": "noon"
  },
  {
   "id": "noon-home",
   "ar": "نون · منزل ومطبخ وديكور",
   "en": "Noon · Home, kitchen, decor",
   "comm": 0.14,
   "pay": 0,
   "payFixed": 0,
   "src": "noon"
  },
  {
   "id": "noon-grocery",
   "ar": "نون · بقالة",
   "en": "Noon · Grocery",
   "comm": 0.09,
   "pay": 0,
   "payFixed": 0,
   "src": "noon"
  },
  {
   "id": "noon-toys",
   "ar": "نون · ألعاب",
   "en": "Noon · Toys",
   "comm": 0.14,
   "pay": 0,
   "payFixed": 0,
   "src": "noon"
  },
  {
   "id": "noon-sports",
   "ar": "نون · رياضة",
   "en": "Noon · Sports",
   "comm": 0.14,
   "pay": 0,
   "payFixed": 0,
   "src": "noon"
  },
  {
   "id": "noon-books",
   "ar": "نون · كتب وقرطاسية",
   "en": "Noon · Books and stationery",
   "comm": 0.15,
   "pay": 0,
   "payFixed": 0,
   "src": "noon"
  },
  {
   "id": "noon-other",
   "ar": "نون · فئات أخرى",
   "en": "Noon · Other categories",
   "comm": 0.14,
   "pay": 0,
   "payFixed": 0,
   "src": "noon"
  },
  {
   "id": "amz-fashion",
   "ar": "أمازون · ملابس",
   "en": "Amazon · Apparel",
   "comm": 0.15,
   "pay": 0,
   "payFixed": 0,
   "src": "amazon"
  },
  {
   "id": "amz-beauty",
   "ar": "أمازون · تجميل",
   "en": "Amazon · Beauty",
   "comm": 0.11,
   "pay": 0,
   "payFixed": 0,
   "src": "amazon",
   "tier": {
    "upTo": 50,
    "low": 0.085
   }
  },
  {
   "id": "amz-elec",
   "ar": "أمازون · إلكترونيات",
   "en": "Amazon · Electronics",
   "comm": 0.055,
   "pay": 0,
   "payFixed": 0,
   "src": "amazon"
  },
  {
   "id": "amz-home",
   "ar": "أمازون · منزل",
   "en": "Amazon · Home",
   "comm": 0.14,
   "pay": 0,
   "payFixed": 0,
   "src": "amazon"
  },
  {
   "id": "amz-grocery",
   "ar": "أمازون · بقالة",
   "en": "Amazon · Grocery",
   "comm": 0.09,
   "pay": 0,
   "payFixed": 0,
   "src": "amazon",
   "tier": {
    "upTo": 25,
    "low": 0.03
   }
  },
  {
   "id": "amz-books",
   "ar": "أمازون · كتب",
   "en": "Amazon · Books",
   "comm": 0.15,
   "pay": 0,
   "payFixed": 0,
   "src": "amazon"
  },
  {
   "id": "amz-toys",
   "ar": "أمازون · ألعاب",
   "en": "Amazon · Toys",
   "comm": 0.14,
   "pay": 0,
   "payFixed": 0,
   "src": "amazon"
  },
  {
   "id": "amz-other",
   "ar": "أمازون · فئات أخرى",
   "en": "Amazon · Other categories",
   "comm": 0.1,
   "pay": 0,
   "payFixed": 0,
   "src": "amazon"
  }
 ]
};
