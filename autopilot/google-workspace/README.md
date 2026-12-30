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

The header row of every tab is DASHIO navy (#123A63 since 0.6.2; indigo before) with white bold text, in IBM Plex Sans Arabic. Tabs are navy; the «Today» board carries the one accent, the logo's aqua (#2ED3C6); the alerts tab is amber (#F59E0B). `apSetup()` applies this to tabs made by an earlier version too; a run never re-styles.

## Language (0.3.0)

Arabic by default. `apSetLanguage("en")` switches everything a person reads to English: the tab names and headings, statuses, alerts, the reply draft and the message after each step; then run `apSetup` to create the English tabs (tabs that already exist stay as they are). `apSetLanguage("ar")` switches back. A copy can also be built in English: `node build.mjs --lang en`. The in-product preview follows the screen's language.

## «Today» board (0.3.0)

The first tab answers at a glance: files received today, how many were read clean, with errors or warnings, copies of earlier files, reply drafts ready (not sent), all files since the start, and what needs you now. It is rebuilt from the inbox tab after every run, so it is always true.

## No labelling by hand, and filing (0.4.0)

`apSetIntake("site@contractor.com, qs@consultant.com", "daily report, تقرير يومي")` makes Autopilot also take documents, without a label, from those senders or from messages with those words in the subject (attachments only, last 14 days). Each one gets the label once it has been processed, so you can see in Gmail what was taken. `apSetIntake("", "")` turns it off. Every copy is filed under the Autopilot folder by project (from the daily report; «General» otherwise), then type (daily reports, invoices, other files), then month, for example `DASHIO Autopilot / Villa 12 / Daily reports / 2026-12`.

## One engine and the registers (0.5.0)

`apSetEngine("https://<DASHIO address>/api/engine/documents/read", "<DOCUMENT_ENGINE_SECRET>")` connects Autopilot to DASHIO's one document engine (docs/DOCUMENT_ENGINE.md). A Word file the local reader does not know and every PDF go to it; daily reports and invoice sheets keep the local reader (the v1 path). Tax invoices, inspection requests and payment claims fill «سجل الفواتير / Invoice register», «سجل طلبات الفحص / Inspection requests» and «سجل المستخلصات / Payment claims», with the fields to review and the engine's checks as alerts. The register is sent with each file so the engine flags a duplicate number, a gap or a changed contract value. The file is read in memory at DASHIO and not kept; the secret stays in the project's properties, never in the code or the log. If the engine does not answer, the file is still filed and logged with a warning.

**0.6.3, the key the owner can see.** Vercel keeps `DOCUMENT_ENGINE_SECRET` as a sensitive value: nobody can read it back, not the dashboard, not `vercel env pull`, not a workflow. So a key made in Vercel or GitHub cannot reach the Apps Script project. The key now starts on the owner's side: `apMakeEngineKey()` makes a random 64-character key in the script's properties, turns the engine on at `https://dashio.tasleemsa.com/api/engine/documents/read`, and shows the key once in the execution log (never in the sheet, a note or a mail). The owner pastes it into the Vercel variable `DOCUMENT_ENGINE_SECRET` (project dashio, Production) and redeploys. `apCheckEngine()` then sends one synthetic tax invoice and writes one line to the runs tab (`فحص المحرك: OK INV-TEST-0001`, or the error code), never the key. That line is the evidence that the live engine path works from the customer's own account.

**0.6.6.** A «ملخص الشهر» tab, rewritten each run from the registers: per month, the invoices counted, their subtotal, VAT and total, the duplicates left out of those totals, the claims and their «this period» sum, and the register rows that carry an alert. Files that could not be read stay in «التنبيهات». On the frozen set: 8 invoices, 344,000, VAT 45,000, claims 330,000, as in its answer sheet.

**0.6.5.** An exact copy shows in «الوارد» with the kind its first copy was read as. Numbers printed in Arabic-Indic digits are saved in Latin digits, so the sheet's search, filter and sort find them; the number as printed stays in the row's alerts. An invoice the register already holds (same number and seller) keeps its row and its alert, but its amounts move into the alert, so the register's total counts it once. The same invoice twice in one email (a PDF and a Word copy, or a re-saved file) is now flagged as a duplicate: the engine saw only the registers already written, and an email's rows are written together after it. `benchmark-v1.ts` runs the frozen comparison set (18 made-up files over two days) through the whole path against the real engine handler, and writes the registers and alerts for scoring.

**0.6.4.** Until the engine has answered once, the scheduled check runs `apCheckEngine` by itself (at most once an hour, 48 times), so nobody has to. Setup alone never turns the engine on: nothing goes to DASHIO until `apMakeEngineKey` or `apSetEngine` is run. A file already received is no longer filed a second time in Drive (the repeat had landed in the wrong folder); its row links to the first copy. A field the engine asks to review reads in the sheet's own words («الإجمالي (لا يتفق مع الحساب)»), not the engine's codes. `full-path-check.ts` runs 12 made-up documents in Arabic and English (three broken on purpose) through the whole path against the real engine handler (`tools/local-engine.ts` on 127.0.0.1, or production).


## Morning summary and the stopped-check alert (0.6.0)

`apSetup` now also schedules a morning summary every day at 7 (the script's time zone). It is mailed to the account itself only, in the sheet's language, and is not sent on a day with nothing new. It opens with what came in during the last 24 hours and how many files need the person, then lists each of those files with its first alert and its Drive copy, what the registers gained, messages with no attachment, and any scheduled check that stopped. It ends with the next step and the sheet. The mail is also a page in DASHIO's colours: night-navy heading (#0B1A2E) with the turquoise edge, amber for each file to review, red for a stopped check, right to left in Arabic. `apMorning()` sends it now; `apSetMorning(8)` moves it and `apSetMorning("off")` stops it. A scheduled check that stops with an error mails the account once that day (the summary repeats it the next morning). `apStop` removes both triggers.

## Word documents reach the engine, and the live check (0.6.1)

A live check against the real engine found that a Word tax invoice, inspection request or payment claim was read by the local reader as an empty site daily report, so it never reached the engine. Now a Word file counts as a daily report only if the local reader finds at least one of its sections (labour, equipment, work); every other Word file and every PDF goes to the engine. `live-engine-check.ts` runs the built Code.gs against a real engine with four made-up Word files and checks the three registers and the repeated invoice number. `.github/workflows/engine-secret.yml` adds `DOCUMENT_ENGINE_SECRET` to Vercel production (mode `set`: the value is made on the runner and never printed or replaced) and runs that check against production (mode `check`).

## Navy, not indigo (0.6.2)

On 2026-12-22 the owner replaced DASHIO's indigo with navy and turquoise. The sheet's header rows and tabs now use the brand navy #123A63, the mail summary's heading uses night navy #0B1A2E, and the turquoise #2ED3C6, the amber for alerts and the font stay the same. A test checks that no indigo is left in Code.gs. Tabs styled by an earlier version change colour the next time apSetup runs.
