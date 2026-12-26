# GPT-D124 — تقرير توافق داشيو مع Netlify Free (قراءة فقط، 2026-12-21)

**النطاق:** جرد مصدري للمستودع @ `5ba0a708` + أرقام منشورة في وثائق Netlify. لم يُفعَّل أي حساب أو خدمة، ولم يُنقل شيء، ولم تُغيَّر إعدادات Vercel أو DNS أو الإنتاج. لم يُشغَّل بناء Netlify محلي (CLI غير مثبّت) ← كل بند «يعمل على Netlify» أدناه `UNVERIFIED` تشغيليًا.
**الحالة العامة:** `SOURCE_VERIFIED` للجرد، `UNVERIFIED` للتوافق الفعلي.

## 1. الجرد (من الكود)
| البند | الوضع الحالي | المصدر |
|---|---|---|
| البناء | `pnpm build:vercel` يولّد Build Output API v3 (`.vercel/output`) | `scripts/build-vercel.mjs` |
| الدالة | Express كاملة كدالة واحدة `api` (Node 22، `maxDuration` 300 ث، منطقة sin1، بث مفعّل) | `server/vercel.ts`, `.vc-config.json` |
| التوجيه | `/api/*` و`/healthz` ← الدالة؛ الباقي ملفات ثابتة + SPA fallback؛ رؤوس الأمان وCache-Control تُحقن في `config.json` | `build-vercel.mjs` |
| المجدولات | 1 يومي (`/api/scheduled/daily`) على Hobby أو 5 على Pro؛ تُستدعى `GET` بـ`Authorization: Bearer $CRON_SECRET` | `build-vercel.mjs`, `server/scheduled*.ts` |
| Auth | Supabase Auth (OTP)، جلسة `jose` في كوكي؛ لا يتعلق بالمضيف إلا عنوان الموقع في روابط الدعوة وقوائم Redirect URLs في Supabase | CLAUDE.md §5 |
| CORS | لا طبقة CORS في الخادم (نفس الأصل)؛ CSP تسمح بـ`https://*.supabase.co` فقط | `server/_core/securityHeaders.ts` |
| التخزين | Supabase Storage عبر S3؛ الرفع المباشر حتى 50 MB من المتصفح إلى Supabase؛ بقية الشاشات سقف 3 MB داخل الطلب (سببه حد Vercel 4.5 MB) | `build-vercel.mjs`, CLAUDE.md §5 |
| قاعدة البيانات | Supabase PostgreSQL عبر `pg` (مباشر/مجمّع)؛ مستقلة عن المضيف | ADR-0002 |

## 2. حدود Netlify Free (من docs.netlify.com، نسخ محفوظة 2026-12-10/21)
- الاعتمادات: «300 credits/month with credit hard limit»، «no recharge option». المعدلات: حوسبة الدوال 10 اعتمادات/GB-ساعة، عرض النطاق 20 اعتمادًا/GB، الطلبات 2 اعتماد/10,000، نشر الإنتاج 15 اعتمادًا. معاينات الفروع غير محتسبة. https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/
- الدوال المجدولة: «available on all pricing plans»، حد تنفيذ 30 ث، لا تستقبل payload ولا HTTP. https://docs.netlify.com/build/functions/scheduled-functions/
- دوال البث: 60 ث و20 MB استجابة. https://docs.netlify.com/build/functions/api/
- **غير مثبت (لم يُقرأ):** مهلة الدالة المتزامنة، حد حجم الطلب/الاستجابة، الذاكرة الافتراضية، ما يحدث عند نفاد الاعتمادات (إيقاف الموقع؟)، سقف عرض النطاق ودقائق البناء، وجواز الاستخدام التجاري على Free. تُحسم من https://www.netlify.com/pricing/ و`/legal/terms-of-use/` و`docs.netlify.com/build/functions/configuration/` قبل أي قرار.

## 3. العوائق المرشحة (تحليل، `UNVERIFIED` حتى تجربة بناء محلية)
1. **مخرجات البناء:** Build Output API v3 خاص بـVercel. يلزم مُكيّف (Netlify Functions أو `serverless-http` حول Express) وملف `netlify.toml` ببدائل `routes` (إعادة كتابة `/api/*`، رؤوس الأمان، قواعد الكاش، SPA fallback).
2. **المجدولات:** مسارات `/api/scheduled/*` HTTP محمية بـ`CRON_SECRET`؛ الدوال المجدولة في Netlify لا تقبل HTTP. يلزم غلاف مجدول يستدعي المعالج مباشرة أو مجدول خارجي (قد يكون خدمة إضافية = خارج «صفر إنفاق»).
3. **المهلة:** المهام الحالية (استيراد، تقارير PDF/Excel) صُمّمت على 300 ث؛ حد Netlify للمجدولة 30 ث وللمتزامنة غير مثبت ← خطر انقطاع مهام الاستيراد وتقارير الأوزان.
4. **المنطقة:** الدالة الآن في sin1 بجوار Supabase؛ منطقة دوال Netlify على Free غير مثبتة ← خطر زمن استجابة.
5. **عنوان الموقع:** روابط الدعوة وRedirect URLs في Supabase وكوكي الجلسة مرتبطة بالنطاق؛ أي نقل يحتاج تحديثًا (خارج هذا الأمر).
6. **الاعتمادات:** سقف صلب 300 اعتماد/شهر؛ حركة الواجهة والصور تستهلك عرض نطاق ← خطر توقف الخدمة عند النفاد (السلوك غير مثبت).
7. **التجاري:** شرط الاستخدام التجاري على Free غير مثبت ← لا يُعتمد قبل قراءته.

## 4. حدود Vercel الحالية (ملاحظة للقرار)
تنبيه تخزين النشر 10GB لم يُفحص هنا (يتطلب قراءة حساب Vercel، خارج نطاق القراءة المحلية)؛ الخيار المصدري المتاح بلا إنفاق: `vercel.json` يعطّل النشر لكل الفروع عدا `main` و`production` (`git.deploymentEnabled`) و`ignoreCommand` يقلّل البناءات. تنظيف عمليات النشر القديمة = حذف ← يحتاج موافقة صريحة، لم يُنفَّذ.

## 5. خطة الرجوع
لا تغيير أُجري، فلا رجوع مطلوب. أي تجربة لاحقة تكون في فرع/موقع Netlify مستقل بلا DNS ولا بيانات عملاء ولا أسرار إنتاج (أسرار اختبار فقط).

## 6. الخطوة التالية المقترحة (لم تُنفَّذ)
(أ) قراءة الصفحات غير المثبتة في §2؛ (ب) مجرّب محلي: `netlify dev` على نسخة مُكيَّفة من `server/vercel.ts` مع قاعدة `project_os_integration_test`؛ (ج) قرار المالك: الاستمرار على Vercel بتقليل النشرات، أو المجانية بقيود المهلة والمجدول.
