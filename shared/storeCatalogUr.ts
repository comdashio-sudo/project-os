// The Urdu of the ready solutions' names and lines that shared/storeCatalog.ts builds when it loads (it cannot wait for the dictionary): copied from
// shared/storeMarketingUr.ts, which a test keeps equal (storeUrdu.test.ts), so the store's first script carries these 16 lines and not the whole dictionary.
const CATALOG_UR: Readonly<Record<string, string>> = {
  "Profit Lens — your store's true profit": "Profit Lens — آپ کے اسٹور کا اصل منافع",
  "What you really keep from each order after the platform fee, shipping, ads, returns and VAT, and what lifts your profit most.": "پلیٹ فارم فیس، شپنگ، اشتہارات، واپسیوں اور VAT کے بعد ہر آرڈر سے اصل میں کتنا بچتا ہے، اور منافع سب سے زیادہ کس چیز سے بڑھتا ہے۔",
  "Menu Profit": "مینو منافع",
  "The cost of every dish from its ingredients, its profit in the hall, own delivery and each app, and the price that fixes a loss.": "ہر ڈش کی لاگت اس کے اجزا سے، ہال، اپنی ڈیلیوری اور ہر ایپ پر اس کا منافع، اور نقصان درست کرنے والی قیمت۔",
  "Stock Intelligence — shop stock & profit": "اسٹاک انٹیلیجنس — دکان کا اسٹاک اور منافع",
  "Dead stock and the markdown that clears it, what to reorder this week and how much, and where the shop really earns.": "پڑا ہوا مال اور قیمت میں کتنی کمی اسے نکالے گی، اس ہفتے کیا اور کتنا منگوانا ہے، اور دکان اصل میں کہاں کماتی ہے۔",
  "Instant Dashboard": "فوری ڈیش بورڈ",
  "Drop your sales file as it is: it understands it, builds the figures, charts and forecast, and tells you what drives sales and where they fall.": "اپنی سیلز فائل جیسی ہے ڈالیں: یہ اسے سمجھتا ہے، اعداد، چارٹس اور پیش گوئی بناتا ہے، اور بتاتا ہے کہ فروخت کس سے بڑھ رہی ہے اور کہاں گر رہی ہے۔",
  "Report Factory": "رپورٹ فیکٹری",
  "The same monthly or weekly report from each new file: it asks only what changed, compares with the period before, and what you close never changes.": "ہر نئی فائل سے وہی ماہانہ یا ہفتہ وار رپورٹ: صرف بدلی ہوئی باتیں پوچھتی ہے، پچھلی مدت سے موازنہ کرتی ہے، اور بند کی گئی رپورٹ کبھی نہیں بدلتی۔",
  "Quote Builder": "کوٹیشن بلڈر",
  "Type the items the way you send them on WhatsApp: it adds VAT, writes the amount in words and checks your margin and terms before you send.": "آئٹمز ویسے ہی لکھیں جیسے واٹس ایپ پر بھیجتے ہیں: یہ VAT شامل کرتا ہے، رقم الفاظ میں لکھتا ہے اور بھیجنے سے پہلے آپ کا مارجن اور شرائط جانچتا ہے۔",
  "Smart Compare": "اسمارٹ موازنہ",
  "It matches supplier quote lines however they are written, aligns units and VAT, and tells you where to buy and how much you save.": "یہ سپلائرز کی کوٹیشن کے آئٹمز ملاتا ہے چاہے جیسے بھی لکھے ہوں، اکائیاں اور VAT یکساں کرتا ہے، اور بتاتا ہے کہاں سے خریدیں اور کتنا بچائیں۔",
  "Cashflow Simulator": "کیش فلو سمیولیٹر",
  "Your cash month by month with Ramadan, summer, salaries and VAT, when the shortfall comes and why, and which step protects you most.": "رمضان، گرمیوں، تنخواہوں اور VAT کے ساتھ آپ کی نقدی مہینہ بہ مہینہ، کمی کب اور کیوں آئے گی، اور کون سا قدم آپ کو سب سے زیادہ بچائے گا۔",
};

/** The Urdu for one of these catalogue texts, or the English when none is written here. */
export const urduOf = (english: string) => CATALOG_UR[english] ?? english;
export const CATALOG_URDU = CATALOG_UR;
