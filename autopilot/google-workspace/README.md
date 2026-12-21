# DASHIO Autopilot for Google Workspace (v0.2)

الموظف الرقمي داخل حساب Google الخاص بالعميل: كل رسالة تحمل تصنيف **DASHIO Autopilot** في Gmail تُعالَج تلقائياً كل 5 دقائق:

1. **Drive:** نسخة من كل مرفق في مجلد Autopilot (الأصل محفوظ، لا يُعدَّل).
2. **الاستخراج والتحقق:** محرك Zero Data Entry نفسه (`src/engine.js`): تقرير الموقع اليومي (العمالة، المعدات، الإنجاز) وفواتير الموردين، بالعربية والإنجليزية، من Word وExcel وCSV.
3. **Sheets:** ثمانية تبويبات: الوارد (وهو سجل منع التكرار)، التقارير اليومية، العمالة، المعدات، الإنجاز، الفواتير، التنبيهات، التشغيلات (كل دورة عملت أو فشلت، وسطر كل ساعة لدورة خاملة).
4. **المتابعة:** مسودة رد في الرسالة نفسها تشرح الأخطاء والنواقص بالأرقام. **لا تُرسل أبداً تلقائياً.**

منع التكرار: الرسالة نفسها والملف نفسه (SHA-256) لا يُكتبان مرتين؛ والملف نفسه إذا وصل في رسالة أخرى يُسجَّل «مكرر» ولا تُكتب بياناته مرة ثانية.
PDF والصور والصيغ القديمة: تُحفظ في Drive وتُعلَّم للمراجعة، ولا يُخمَّن محتواها (قراءتها في مرحلة لاحقة).

## التثبيت (العميل، 3 دقائق)
1. افتح Google Sheet (أو script.google.com) ← Extensions ← Apps Script.
2. الصق محتوى `dist/Code.gs` كاملاً مكان الملف الفارغ واحفظ.
3. اختر الدالة `apSetup` واضغط Run، ثم وافق على الأذونات (Gmail وDrive وSheets والمشغّلات). تظهر شاشة «Google hasn't verified this app» لأن السكربت خاص بالحساب: Advanced ← Go to.
4. للتجربة: شغّل `apSendSelfTest` (يرسل تقريراً اصطناعياً إلى الحساب نفسه فقط) ثم `apRunNow`.
5. للإيقاف: `apStop`.

**نطاق القراءة:** الكود يقرأ فقط سلاسل الرسائل التي تحمل التصنيف، ويكتب فقط في المجلد والجدول المحددين. شاشة الأذونات من Google أوسع من ذلك لأن خدمة GmailApp لا تُتيح إذناً أضيق.

## المعاينة داخل DASHIO
`src/preview.mjs` يشغّل Code.gs نفسه على ملف واحد في الذاكرة ويعيد ما كان سيُكتب، دون بريد ولا Google ولا تخزين. يستعمله `server/autopilotPreview.ts` (الصفحة `/autopilot/preview`). `dist/code.mjs` يحمل Code.gs نصاً ليدخل حزمة الخادم.

## الحدود المعروفة (v0.2)
- حصص Apps Script: 6 دقائق للتشغيل الواحد، 90 دقيقة يومياً للمشغّلات في حساب Gmail الشخصي (6 ساعات في Workspace)، 20 ملفاً في الدورة الواحدة افتراضياً (`AP_MAX_THREADS`).
- التوزيع لعملاء كثيرين كإضافة واحدة يحتاج تحقق Google (نطاقات Gmail المقيّدة وتقييم CASA). النسخة التي يلصقها العميل في حسابه لا تحتاجه. التفاصيل: `docs/AUTOPILOT_CONNECTORS.md`.
- إذا توقف تشغيل بعد كتابة البيانات وقبل سطر «الوارد»، يُعاد معالجة الملف في الدورة التالية (البيانات أولاً ثم السجل، فلا يضيع ملف).

## للمطوّر
```bash
node autopilot/google-workspace/build.mjs           # يبني dist/Code.gs
node --test autopilot/google-workspace/test/autopilot.test.mjs
```
`test/fake-gas.mjs` بديل في الذاكرة لخدمات Apps Script التي يستعملها الملف (بالأسماء والأشكال نفسها)، ويشغّل `dist/Code.gs` المبني داخل `node:vm` بلا TextDecoder ولا DecompressionStream ولا crypto، كما في Apps Script.
`tools/bridge.mjs` يشغّل Code.gs نفسه على رسالة جلبها موصل (وضع «يشغّله Claude»)، ويطبع الكتابات المطلوبة دون أن يكتب شيئاً.

## Look of the sheet

The header row of every tab is DASHIO indigo (#4338CA) with white bold text, in IBM Plex Sans Arabic. Tabs are indigo; the inbox tab carries the one accent, the logo's aqua (#2ED3C6); the alerts tab is amber (#F59E0B). `apSetup()` applies this to tabs made by an earlier version too; a run never re-styles.
