// What Zero Data Entry does with a buyer's file, in one sentence that every page uses: the try screen (ZeroDataEntryTry), the product page's «what it does
// today» card (ZeroDataEntryScope) and its FAQ (storeMarketing). server/zeroDataEntry.ts reads the upload in memory to build the preview and writes nothing:
// no file, no extracted data, no file name. One sentence in one place, so the page a visitor can read today never promises less, or more, than the code
// (privacy fix, 2026-12-24: the product page still said «يُحذف بعد العرض» while the try screen said what the server does).
export const ZDE_PRIVACY: Readonly<Record<"ar" | "en" | "ur", string>> = {
  ar: "يُرسل ملفك إلى خادم DASHIO فيُقرأ في الذاكرة لعرض النتيجة، ثم يُترك: لا يُحفظ الملف ولا بياناته ولا اسمه.",
  en: "Your file goes to DASHIO's server, is read in memory to show the result, then dropped: the file, its data and its name are not saved.",
  ur: "آپ کی فائل DASHIO کے سرور پر جاتی ہے، نتیجہ دکھانے کے لیے میموری میں پڑھی جاتی ہے اور پھر چھوڑ دی جاتی ہے: فائل، اس کا ڈیٹا اور اس کا نام محفوظ نہیں ہوتے۔",
};
