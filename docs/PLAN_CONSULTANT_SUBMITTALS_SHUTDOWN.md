# خطة إيقاف تسليمات الاستشاري في داشيو — للعرض والموافقة (لا تعطيل ولا حذف قبل الموافقة)

**الحالة:** `BLOCKED_BY_OWNER` (كل مرحلة تنتظر موافقة مكتوبة). كُتبت 2026-12-13، وروجع الجرد على `main` @ `9fb805d6` في 2026-12-17. **لم يُعطَّل ولم يُحذف شيء.**
**المرجع:** قرار المالك 2026-12-13: تسليمات الاستشاري الرسمية ليست من نطاق داشيو. المنفَّذ حتى الآن إزالة بند «التسليمات» من قائمة المشروع فقط (#791): في `server/domain/navigation.ts` يلي `project-quality` (`:65`) مباشرةً `project-safety` (`:66`).
**لا ربط بمنصة أخرى:** لا يوجد مسار معتمد لربط داشيو بأي منصة (`CLAUDE.md`)، فهذه الخطة لا تصمم نقلًا آليًا ولا روابط إلى منصة أخرى. أي بند من هذا النوع قرار مالك صريح منفصل.

## 1) الجرد (من الكود على `main` @ `9fb805d6`)

| المكوّن | الموضع | ملاحظة |
|---|---|---|
| الجداول | `consultant_submittals` (`drizzle/schema.ts:3199`) و`submittal_reply_codes` (`:3237`) | الجدول نفسه يحمل تقديمات وحدة التصميم أيضًا (دُمج فيه `design_submittals`، `drizzle/schema.ts:3221`) |
| الصفحة | `/projects/:t/:p/submittals` (`client/src/pages/ProjectSubmittals.tsx`) | تعمل بالعنوان المباشر رغم إزالة البند من القائمة |
| الإجراءات | `submittals.list/create/send/reply/close/replyCodes/saveReplyCodes` (`server/routers.ts:827`)، والمنطق في `server/consultantSubmittals.ts` | الرد يحتاج `project.design.approve` **أو** `project.consultant.respond` (`server/consultantSubmittals.ts:20`) |
| واجهة خارجية للتسليمات | `POST /external/submittals` بنطاق `external.write` (`server/integrations/api.ts:65`) | تُنشئ أو تحدّث صفوف `consultant_submittals` بمعرّف النظام الخارجي في `integration_mappings` (`server/integrations/external.ts:66-73`) |
| واجهة خارجية للاستلامات (**ليست تسليمات**) | `POST /external/inspections` (`server/integrations/api.ts:66`) | تكتب `pmc_inspection_requests` لا جدول التسليمات (`server/integrations/external.ts:78-104`). **تصحيح عن النسخة الأولى:** لا تدخل في هذه الخطة إلا بقرار منفصل (§4) |
| خادم يقرأ الجدول | `qualityGate.ts` (اعتماد المواد قبل الصرف، `:122-129`)، `deadlineAlerts.ts` (تأخر الرد، `:7`، `:61`)، `levelReads.ts` و`scopeDashboards.ts` (عدّادات «بانتظار الاستشاري»)، `siteReports.ts`، `cellCard.ts`، `designService.ts`، `domain/roleMatrix.ts` | حذف الجدول يكسرها |
| واجهة تذكر التسليمات | `ProjectSubmittals.tsx`، `ProjectDesign.tsx`، `MyWork.tsx`، `UnitCard.tsx`، `SiteDailyReport.tsx`، `LevelProject.tsx`، `LevelPortfolio.tsx`، `LevelWarehouse.tsx`، `components/FieldShell.tsx`، `components/ProductShell.tsx`، `components/dailyReport/{ReportSections,SectionOnlyReport}.tsx` | تحتاج مراجعة مع المرحلة 6 |
| اختبارات | `integrations.api.database`، `consultantRespond.database`، `deadlineAlerts.database`، `design.coordination.database`، `field.links.database`، `levelReads.database`، `scope.levels.database`، `scopeDashboards.sources`، `dailyReportSections.database`، `role.templates.database`، `demo.company.database`، `wo14.gaps.database`، `trpcCoverage.database`؛ ورحلة `scripts/e2e-demo-journey.mjs` الجزء 2 (`:184` وما بعده) | كل مرحلة تعطيل تعدّلها في الطلب نفسه، ولا ينقص عدد الاختبارات الناجحة إلا بحذف مبرَّر ومكتوب |

## 2) ما لا يُعرف من هنا (قراءة فقط على الإنتاج بإذنك أو بيد DBA مفوَّض)

لا يُشغَّل من هذه الجلسة أي استعلام على الإنتاج (`CLAUDE.md` §4). المطلوب، `SELECT` فقط:
1. عدد صفوف `consultant_submittals` لكل شركة حسب الحالة (draft/sent/replied/closed)، وعدد المرسَل بلا رد.
2. مفاتيح API بنطاق `external.write`، وصفوف `integration_mappings` من نوع `submittal`، وآخر استدعاء لكل مفتاح.
3. تنبيهات `deadlineAlerts` المفتوحة على التسليمات، وروابط محفوظة تشير إلى `/submittals`.
4. الردود المسجّلة من مصدر خارجي.

## 3) خطة الإيقاف المقترحة (كل مرحلة تحتاج موافقتك)

| المرحلة | الفعل | الأثر | التراجع |
|---|---|---|---|
| 0 | استعلامات القراءة في §2 وإرفاق الأعداد هنا | لا أثر | — |
| 1 | الصفحة للقراءة فقط: رفض `create/send/reply/close` بخطأ مترجم صريح («تسليمات الاستشاري خارج نطاق داشيو») | لا تُنشأ تسليمات جديدة؛ السجل يُقرأ | إعادة التفعيل في طلب واحد |
| 2 | `POST /external/submittals` وحده يرد بخطأ صريح (410) برسالة، بعد إخطار أصحاب المفاتيح المرصودين في 0. `/external/inspections` لا يُمسّ (§4) | الأنظمة الخارجية تتوقف عن إرسال التسليمات | إعادة المسار |
| 3 | التسليمات المفتوحة: قائمة بكل `sent` بلا رد لكل شركة؛ لكل واحد تقرر: يُغلق بسبب «خارج نطاق داشيو» أو يبقى للقراءة. لا إغلاق تلقائي بلا قائمتك | — | — |
| 4 | السجل التاريخي يبقى للقراءة (لا حذف)، بصلاحية `project.read`، ويُصدَّر CSV قبل أي أرشفة | التاريخ محفوظ | — |
| 5 | رسالة في الصفحة للمستخدمين أن التسليمات انتقلت خارج داشيو. **لا رابط ولا زر إلى منصة أخرى** إلا بقرار ربط صريح منك | — | — |
| 6 | تنظيف الاعتماديات: إزالة عدّادات «بانتظار الاستشاري» وتنبيهات التأخر من اللوحات، بعد قرار §4 عن وحدة التصميم وبوابة المواد | — | — |
| 7 | أرشفة أو حذف الجدول: لا يُنفَّذ إلا بقرار مكتوب منك بعد 0 و3، وبخطة رجوع مكتوبة (`CLAUDE.md` §4) | غير قابل للتراجع | — |

## 4) تنبيه على التبعيات

1. جدول `consultant_submittals` يخدم أيضًا **وحدة التصميم** (تقديمات المخططات، `designService.ts`) و**بوابة اعتماد المواد قبل الصرف** (`qualityGate.ts:122-129`). إن بقيت الوحدتان في داشيو بقي الجدول وبقيت إجراءاتهما.
2. **طلبات الاستلام** (`pmc_inspection_requests`، ومنها قاعدة «طلب نشط واحد لكل فيلا × نشاط» في #790) ليست في هذا الجدول. هل يشملها قرار 2026-12-13؟ إن شملها فخطة منفصلة؛ وإلا تبقى كما هي ومعها `/external/inspections`.

## 5) قرارات تحتاج موافقتك وحدك (`BLOCKED_BY_OWNER`)

1. الموافقة على البدء بالترتيب 0 ← 1 ← 2.
2. مصير وحدة التصميم وبوابة المواد (§4 بند 1).
3. هل تشمل الحدود طلبات الاستلام و`/external/inspections` (§4 بند 2).
4. سياسة التسليمات المفتوحة: إغلاق بسبب أم إبقاء للقراءة (المرحلة 3).
5. إذن قراءة إنتاجية (`SELECT` فقط) للمرحلة 0، ومن ينفذها.
