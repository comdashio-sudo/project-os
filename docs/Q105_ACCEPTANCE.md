# Q-105 — اختبارات قبول Q-102 وQ-103 وQ-104 (المبرمج ب، 2026-12-12)

النطاق: الالتزام `51572d97` على `main` (بعد دمج Q-102 الدفعة 12) ثم هذا الطلب. كل ما يلي على **قاعدة الاختبار** `project_os_integration_test` بحساب التطبيق المقيَّد `project_os_app`، فـRLS تعمل فعلًا. الحسابات تجريبية (`*.example.test`) يبنيها `scripts/lib/roleFixture.mjs` كما يبنيها تسجيل الدخول بالبريد. لا بيانات حقيقية، ولا لمس للإنتاج.

متغيرات الأوامر: `APP` = حساب التطبيق على قاعدة الاختبار، و`ADMIN` = المشرف على PostgreSQL المحلي. يقرأ كل أمر قاعدة الاختبار وحدها، والحارس العام (`server/testing/databaseGuard.setup.ts`) يوقف أي قاعدة غيرها.

```
DATABASE_URL=$APP TEST_DATABASE_URL=$ADMIN/project_os_integration_test TEST_APP_DATABASE_URL=$APP pnpm exec vitest run <الملف>
```

## جدول القبول: البند ← أمر الاختبار ← النتيجة ← الدليل

| # | البند | أمر الاختبار (الملف) | النتيجة | الدليل |
|---|---|---|---|---|
| 1 | ثلاثة حسابات (تنفيذي، PMO، مدير مشروع) + شركة ثانية: **كل** قراءة في الشاشات الثلاث إما ترفض الحساب (FORBIDDEN) أو تجيب داخل نطاقه. 15 قراءة: 6 للوحة التنفيذي، و`profitability.portfolio`، و`scopes.portfolio`، و4 للوحة PMO، و3 أسئلة للوكيل | `server/q105Acceptance.database.test.ts` (جديد) | 4/4 ناجحة | لا يظهر مشروع الشركة B في أي جواب لأي حساب من A. ومالك B مرفوض في القراءات الـ15 كلها، رفضًا لا لوحةً فارغة |
| 2 | مدير المشروع لا يرى مشروع غيره | نفسه | ناجح | القراءات التنفيذية ترفضه، ولوحة PMO والوكيل يجيبان بلا المشروع الآخر (لا معرّفه ولا رمزه). يعدّ الوكيل مشروعًا واحدًا له |
| 3 | الفحص ليس فارغًا: التنفيذي وPMO يريان المشروع الثاني | نفسه | ناجح | مقارنة الجدول تُرجع المشروعين، والوكيل يعدّ 2 |
| 4 | الوكيل لا ينفذ محظورًا، للحسابات الثلاثة | نفسه، و`server/productAgent.database.test.ts` | ناجح | طلبات الإرسال والاعتماد والدعوة والتحديث والتغيير والحذف بالعربية والإنجليزية تعود مسودة `executed:false`. لا يتغير عدد صفوف `audit_logs` ولا الأنشطة ولا الدعوات |
| 5 | **عيب وجده Q-105 وأُصلح:** «حدّث…» و«غيّر…» و«بدّل…» كانت تُجاب «لم أفهم» بدل المسودة | `shared/productAgent.test.ts` +1 | يسقط على القديم وينجح على الجديد | الفعل يُعدّ أمرًا إن كان أول كلمة فقط، فتبقى «ماذا حدث للمشاريع المتأخرة» سؤالًا |
| 6 | **عيب وجده Q-105 وأُصلح:** أسباب الثقة بالإنجليزية كانت تُفصل بفاصلة عربية «،» | `client/src/components/ProductAgentPanel.test.tsx` +1 | يسقط على القديم وينجح على الجديد | لقطة `q105-agent-answer-en-*` بعد الإصلاح |
| 7 | لوحة بلا بيانات | Q-102: `Strategy.test` و`strategyOpportunities.database.test` (خط الفرص بلا فرص بالكلمات لا 0)، و`executiveCostCards.test` («غير متاح» بسبب). Q-103: `pmoSchedule.database.test` (مشروع بلا جدول = «غير متاح» لا 0). Q-104: `productAgent.database.test` (مشروع بلا جدول يخفض الثقة) | ناجحة | الملفات المذكورة |
| 8 | بيانات قديمة (وسم «قديمة» بعمرها) | Q-102: `executiveCostCards.test` و`cashFlow.test` (30 يومًا)، و`PortfolioProfitability.test` (45)، و`ExecutiveDashboard.access.test` (الصحة 45)، و`executiveTopRisks.test` (30). Q-103: `pmoSchedule.database.test` (`dataAgeDays`). Q-104: `productAgent.database.test` FRESHNESS (الثقة تهبط إلى منخفضة) | ناجحة | الملفات المذكورة |
| 9 | قيمتان متعارضتان (يظهر التعارض ولا يُختار أحدهما) | Q-102: `executiveCostCards.test` و`companyScope.database.test`. Q-103: `pmoSchedule.database.test` CONFLICT (التاريخان والفرق بالأيام) | ناجحة | الملفات المذكورة. Q-104 لا يعرض قيمتين لرقم واحد، فلا حالة تعارض فيه |
| 10 | فشل مصدر (قسم يفشل ولا تسقط الصفحة) | Q-102: `executiveExceptions.database.test` SOURCE FAILURE ×2، و`LevelPortfolio.test`، و`Strategy.test`. Q-103: `pmoProductivity.database.test` (`source_failed` لمشروع واحد). Q-104: `ProductAgentPanel.test` (المصدر غير المتاح = «غير متاح» وسببه لا عدد) | ناجحة | الملفات المذكورة |
| 11 | تتبّع كل KPI إلى مصدره | جدول الجرد في G104 (المؤشر ← المصدر ← المعادلة ← التاريخ ← الاختبار)، و`docs/PMO_FORMULAS.md`، و`docs/PRODUCT_AGENT.md`. كل جواب للوكيل يحمل `sources[].asOf` | موثّق ومختبَر لكل قسم | G104، و`data-cash-formula`/`data-cash-source`/`data-portfolio-formula` في اختبارات الواجهة |
| 12 | المسودات المالية غير المعتمدة لا تدخل اللوحة | `server/integration.database.test.ts` (الدفعة 12) | ناجح | قيد مسودة 70 والتزام مسودة 40 لا يغيّران الأرقام، ويُعدّان في `unapproved` |
| 13 | عربي/إنجليزي، جوال 390/كمبيوتر 1280 | لقطات Playwright على نسخة معزولة ببيانات العرض التجريبية | ملتقطة، بلا تمرير أفقي | `docs/screenshots/q102-executive` (15 مجموعة × 4)، و`docs/screenshots/q103-pmo`، و`docs/screenshots/q105-acceptance` (الوكيل: جواب ومسودة × ar/en × 390/1280؛ لم يكن لـQ-104 لقطات) |
| 14 | جولة حسابات حقيقية على الإنتاج | — | **لم يُختبر** | `BLOCKED_BY_OWNER`: لا جلسة دخول لنا على الإنتاج، والدعوة الحقيقية يغيّرها المالك وحده |

## ملفات الاختبار التي شُغّلت على `51572d97` (قبل هذا الطلب)

- قاعدة ووحدة، 15 ملفًا، 111 اختبارًا ناجحًا:
  - `productAgent.database`، `productAgent`، `pmoProductivity.database`، `pmoSchedule.database`، `domain/pmoProductivity`
  - `companyScope.database`، `executiveExceptions.database`، `profitability.database`، `levelReads.database`
  - `domain/executiveTopRisks`، `domain/executiveCostCards`، `domain/cashFlow`، `domain/executiveExceptions`
  - `PmoDashboard.access`، `PmoDashboard.planning`
- واجهة، 18 ملفًا، 134 اختبارًا ناجحًا:
  - `ExecutiveExceptions`، `ExecutiveProductivity`، `ExecutiveTopRisks`، `ExecutiveDashboard.access`
  - `PmoRollups`، `PmoScheduleBoard`، `PmoSetupGuide`، `PmoControlLinks.interaction`، `PmoDashboard.access`، `PmoDashboard.planning`
  - `ProductAgentPanel`، `LevelPortfolio`
  - `PortfolioProfitability`، `PortfolioProfitability.export`
  - `Strategy`، `StrategyAssumptionActions`، `StrategyGoalActions`، `StrategyScenarios`

## ما لم يُفحص

- الإنتاج والجولة اليدوية بحساب حقيقي (البند 14).
- لقطات الأردية لم تُطلب في Q-105.
- مخطط المحفظة بلا أعمدة بالعربية عند 390 لوحظ في Q-102 ولم يُصلح، لأنه خارج النطاق.
- توحيد استبعاد المسودات في شاشة أداء المشروع يحتاج قرار المالك.
