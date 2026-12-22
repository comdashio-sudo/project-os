# جرد تراخيص التبعيات (GPT-D92، كُتب 2026-12-15، أُعيد توليده 2026-12-17) — مسودة للمراجعة القانونية

> أداة جرد آلية، وليست رأيًا قانونيًا. لا تغيير على ترخيص المستودع، ولا إنفاق، ولا إرسال خارجي.
> الأعداد مما **تصرّح به** الحزم في حقل `license` (كما يقرؤه pnpm)، لا من قراءة نصوص التراخيص.

## 1. طريقة التوليد (قابلة لإعادة التشغيل)

- **الالتزام:** `main` @ `9fb805d6` (2026-12-17). `pnpm-lock.yaml` لم يتغير منذ `0a503ca8` (الذي بُني عليه الإصدار الأول في 2026-12-15)، والأعداد أدناه مطابقة له.
- **الأوامر:** بعد `pnpm install --frozen-lockfile`:
  - الإنتاج: `pnpm licenses list --prod --json > lic-prod.json`
  - الكل (إنتاج + تطوير): `pnpm licenses list --json > lic-all.json`
  - العد: لكل مفتاح ترخيص، عدد عناصره = عدد **الحزم** (اسم)، ومجموع `versions` = عدد **النسخ** المثبتة.
- **النتيجة:** الإنتاج **594 حزمة** (620 نسخة؛ بعض الحزم مثبتة بنسختين، مثل `pako` و`tslib`). الكل **774 حزمة**، أي 180 حزمة للتطوير فقط.

## 2. تبعيات الإنتاج (ما يُشحن مع الخادم أو الواجهة) — 594 حزمة

| الترخيص المصرَّح | الحزم | النسخ |
|---|---|---|
| MIT | 487 | 510 |
| Apache-2.0 | 45 | 45 |
| ISC | 39 | 40 |
| OFL-1.1 — خمسة خطوط `@fontsource` (`inter`، `ibm-plex-sans-arabic`، `noto-kufi-arabic`، `readex-pro`، `space-grotesk`) | 5 | 5 |
| BSD-3-Clause — `d3-ease`، `duplexer2`، `ieee754`، `qs` | 4 | 4 |
| BSD-2-Clause — `dotenv`، `entities`، `webidl-conversions` | 3 | 3 |
| Unlicense — `big-integer`، `wouter` | 2 | 2 |
| MIT/X11 — `chainsaw`، `traverse` | 2 | 2 |
| (MIT AND Zlib) — `pako` | 1 | 2 |
| 0BSD — `tslib` | 1 | 2 |
| MIT-0 — `nodemailer` | 1 | 1 |
| MIT AND ISC — `victory-vendor` | 1 | 1 |
| (MPL-2.0 OR Apache-2.0) — `dompurify@3.4.17` (عبر `jspdf`) | 1 | 1 |
| (MIT OR GPL-3.0-or-later) — `jszip@3.10.1` (اعتماد مباشر، `package.json:102`) | 1 | 1 |
| **Unknown — `buffers@0.1.1`** (عبر `exceljs` ← `unzipper` ← `binary`) | 1 | 1 |

## 3. تبعيات التطوير فقط (لا تُشحن؛ للبناء والاختبار) — 180 حزمة

MIT 149، ISC 9، Apache-2.0 7، BSD-3-Clause 3، MPL-2.0 3 (`lightningcss` وحزمتا منصته، أداة بناء CSS)، BlueOak-1.0.0 3، MIT-0 2، CC-BY-4.0 1 (`caniuse-lite`، بيانات)، CC0-1.0 1 (`mdn-data`)، **Unknown 2** (`@builder.io/vite-plugin-jsx-loc@0.1.1` و`@builder.io/jsx-loc-internals@0.0.1`؛ إضافة Vite تعمل في خادم التطوير فقط: `vite.config.ts:37` `apply: "serve"`).

## 4. بنود تحتاج نظر المختص

1. **`buffers@0.1.1` (إنتاج):** لا حقل `license` في `package.json` الخاص بها ولا ملف ترخيص داخل الحزمة. الترخيص الفعلي `UNVERIFIED`. المطلوب: تأكيده من مستودعها المصدري، أو قبول المخاطرة، أو استبدال المسار (`exceljs` ← `unzipper` ← `binary` ← `buffers`).
2. **الترخيص المزدوج:** `jszip` (MIT أو GPL-3.0-or-later) و`dompurify` (MPL-2.0 أو Apache-2.0). المفترض اختيار الجانب المتساهل (MIT / Apache-2.0)؛ يؤكده المختص.
3. **خطوط OFL-1.1:** تُحمَّل مع الواجهة (`client/src/design/directions.css:8-12`). شروط OFL (إبقاء الإشعار، عدم بيع الخط منفردًا) تُراجع.
4. **ترخيص المستودع نفسه:** `package.json:5` يصرّح `"license": "MIT"`، ولا يوجد ملف `LICENSE` في الجذر، ولا `"private": true`. هل MIT هو المقصود لمنتج تجاري؟ قرار المالك والمختص (`BLOCKED_BY_OWNER`)؛ لم يُغيَّر شيء. يرتبط بقسم الملكية في `docs/PILOT_DEMO_AND_SECURITY_PACK.md` §4.
5. **تطوير — `@builder.io/vite-plugin-jsx-loc` بلا ترخيص مصرَّح:** لا يُشحن، لكنه يُثبَّت مع المستودع. القرار: تأكيد ترخيصه أو إزالته (لا يُزال في هذا الطلب؛ تغيير كود خارج أمر الوثائق).
6. لا حزمة بترخيص GPL أو AGPL أو LGPL أو SSPL أو BUSL أو CC-BY-NC **أحادي** في الإنتاج ولا في التطوير، حسب الحقل المصرَّح.

## 5. الحدود

لم تُقرأ نصوص التراخيص داخل الحزم (الاعتماد على الحقل المصرَّح فقط)، ولا أصول غير npm (صور، بيانات، ملفات OCR التي ينسخها `vite.config.ts`)، ولا شروط الخدمات المستضافة (Supabase، Vercel). الحزم الاختيارية الخاصة بمنصات غير المثبتة على آلة التوليد (linux-x64) غير معدودة.

## 6. تحديث 2026-12-21 (أمر COO-01-LICENSE، قرار المالك 2026-12-21 23:12)

- **ترخيص المستودع (البند 4):** حُسم: ترخيص خاص «جميع الحقوق محفوظة». أُضيف `LICENSE` (إنجليزي + عربي)، و`package.json`: `"license": "UNLICENSED"` و`"private": true`. `SOURCE_VERIFIED`: `grep -n '"license"\|"private"' package.json`.
- **`buffers@0.1.1` (البند 1):** الحالة `UNVERIFIED`. المفحوص: tarball السجل `npm pack buffers@0.1.1` (النزاهة `sha512-9q/rDEGSb/Qsvv2qvzIzdluL5k7AaJOTrw23z9reQthrbF7is4CtlT0DXyO1oei2DCp4uojjzQ7igaSHp1kAEQ==` مطابقة لـ`pnpm-lock.yaml:2469`)؛ محتواه `index.js` و`package.json` و`README.markdown` وأمثلة واختبار، **بلا ملف ترخيص ولا حقل `license` ولا ذكر ترخيص في README**؛ `npm view` لا يُرجع حقل ترخيص لأي من نسخها الست؛ المستودع المصدري `substack/node-buffers` لم يُقرأ (raw.githubusercontent يرجع 404، وجلب الصفحة رُفض: PROVENANCE_REQUIRED). **لم يُحسم الترخيص من مصدر.** مسار الاعتماد: `exceljs` ← `unzipper` ← `binary` ← `buffers`. الخيارات المفتوحة للمالك/المختص: قبول المخاطرة أو استبدال المسار.
