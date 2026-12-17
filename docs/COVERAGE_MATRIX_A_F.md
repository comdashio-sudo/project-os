# مصفوفة تغطية المتطلبات A–F — الإصدار 2 (كُتب 2026-12-13، روجع على `main` @ `9fb805d6` في 2026-12-17)

**حدود النطاق (قرار المالك، 2026-12-13):** التسليمات والاستلامات الرسمية للاستشاري (الطلب، المراجعات، رد الاستشاري، المرفقات، التوقيعات، PDF الاعتماد) **خارج داشيو**، وأُزيلت من قائمة المشروع (#791). داشيو = التخطيط والتنفيذ والفلل والبلوكات والإنجاز والإنتاجية والتكلفة وBOQ والفوترة والمدفوعات ولوحات الإدارة. **لا يوجد مسار معتمد لربط داشيو بأي منصة أخرى** (`CLAUDE.md`)، فأي بند يحتاج ربطًا يبقى `BLOCKED_BY_OWNER` ولا يُصمَّم له شيء هنا.

**الحالات من القائمة المغلقة فقط** (`docs/STATE.md`): `PROVEN` = دليل آلي أُعيد تشغيله في الصف نفسه على قاعدة الاختبار؛ `SOURCE_VERIFIED` = قُرئ في الكود فقط؛ `UNVERIFIED`؛ `OPEN`؛ `BLOCKED_BY_OWNER`. لا شيء هنا مُتحقَّق على الإنتاج.
**دليل هذا الإصدار:** 2026-12-17، PostgreSQL 16.15 محلي، `project_os_integration_test` وحدها (78 ترحيلة، 215 جدولًا، كلها بـRLS)، `pnpm vitest run --no-file-parallelism <الملف>` بحساب التطبيق المقيَّد. الأعداد بجانب كل ملف.

| المعرّف | المطلب | الدليل / الموضع | الحالة |
|---|---|---|---|
| A | عزل الشركات والمشاريع | `server/rls.isolation.database.test.ts` 16/16، `server/companyScope.database.test.ts` 6/6 | `PROVEN` |
| A | الأدوار والدعوات | `server/domain/roleMatrix.test.ts` 121/121؛ `server/projectPlanningEngineer.database.test.ts` 4/4 | `PROVEN` (جزئي: قالب مهندس التخطيط يفتح المشروع بـ`project.read` في #606، غير مدموج) |
| A | قراءة PMO/التنفيذي لـPMC (`project.pmc.read`) | مقترح في #789، غير مدموج، لم يُفعَّل شيء | `BLOCKED_BY_OWNER` (موافقة المالك على #789) |
| B | حالة نشاط PMC ← بند WBS ← تقدّم ← EV | `server/pmcEvmBridge.ts`؛ `server/pmc.programme.database.test.ts` 6/6 (EV 0←250←500←750، التراجع، التكرار لا يكتب، التدقيق)؛ `server/domain/pmcEvmBridge.test.ts` 5/5 | `PROVEN` |
| B | Q-108 فلاتر متعددة البنود + الصورة المصدَّرة | #788 مدموج؛ `docs/STATE.md` «Q-108» | `PROVEN` (محليًا، كما في STATE) / `UNVERIFIED` (الإنتاج) |
| B | ربط خط أساس P6 بـWBS والوحدات | استيراد XER قائم (`server/p6Import.ts`)؛ لم يُستورد ملف P6 للمشروع المرجعي | `BLOCKED_BY_OWNER` (ملف P6 من المالك) |
| B | مؤشرات PV/EV/AC/SPI/CPI بأساسها | `server/domain/evm.ts`، `server/domain/operationalEvm.ts`؛ CPI/SPI للجميع والمبالغ لمن يرى مال المشروع | `SOURCE_VERIFIED` |
| C | التقرير اليومي ← المراجعة ← الإنتاجية والخريطة واللوحات | `server/siteReports.ts`، `server/activityProductivity.ts`، `server/levelReads.ts` | `SOURCE_VERIFIED` (لا اختبار متسلسل واحد) |
| C | استهلاك المواد مقابل BOQ، الحجز، «لا حصة معتمدة» | وحدات المخازن والمواد | `UNVERIFIED` (لم تُراجع في هذه الجولة) |
| C | Q-107 تقارير المصنع الجاهز | لا فرع ولا كود ولا صف STATE على `origin` (فُحص 2026-12-17)؛ الوصف في وثيقة المشروع خارج المستودع | `OPEN` |
| D | تسليمات الاستشاري داخل داشيو | #791 أزال البند من القائمة (`server/domain/navigation.ts:65-66`)؛ الصفحة والإجراءات والجدول باقية؛ خطة الإيقاف في `docs/PLAN_CONSULTANT_SUBMITTALS_SHUTDOWN.md` (#792) | `BLOCKED_BY_OWNER` (موافقة على الخطة) |
| D | ملخص حالة الاستلام الرسمي داخل داشيو | يحتاج ربطًا بمنصة أخرى، ولا مسار معتمد | `BLOCKED_BY_OWNER` (قرار ربط صريح) |
| D | طلب استلام نشط واحد لكل فيلا × نشاط (داخل داشيو) | #790 مدموج؛ الرفض `PROJECT_OS_PMC_INSPECTION_ACTIVE_DUPLICATE` في `createPmcInspectionRequest`؛ `server/pmc.database.test.ts` 8/8 | `PROVEN` (محليًا 2026-12-17؛ صف STATE لـ#790 كان `WRITTEN` بانتظار `test:db` كاملًا وCI) |
| E | أهلية الفوترة، إثباتات الأعمال، شهادات الباطن، الفاتورة، اعتماد الدفع | `server/domain/billingEligibility.test.ts` 4/4، `server/workConfirmations.database.test.ts` 18/18، `server/subcontractCertificates.database.test.ts` 8/8، `server/domain/paymentApproval.test.ts` 3/3؛ `server/domain/invoiceRenderer.ts` | `PROVEN` لكل حلقة منفردة |
| E | سلسلة كاملة: تقدّم ← فاتورة ← دفع في اختبار واحد | `server/commercial_chain.database.test.ts` 4/4 يغطي BOQ ← عقد باطن ← شهادة ← فاتورة فقط، بلا تحديث تقدّم ولا دفع | `OPEN` |
| E | سحب الاعتماد بعد دخول البند في فاتورة (استثناء للمراجعة وحفظ السجل) | غير موجود | `OPEN` |
| E | أرقام منفصلة: ميزانية / فعلي معتمد / التزامات / مسودات / إيراد / تحصيل | `unifiedFinancialFigures` دالة خاملة في #789، غير مدموجة | `BLOCKED_BY_OWNER` (#789) |
| E | تسوية ملف التكلفة والإيراد مقابل المصدر | `server/costRevenue.ts` (معاينة، حفظ، تراجع، اعتماد بسطر)؛ `server/costRevenue.database.test.ts` 9/9، `server/costRevenueReview.database.test.ts` 4/4 | `PROVEN` (ببيانات اختبار) / `BLOCKED_BY_OWNER` (اعتماد أرقام المشروع المرجعي من مسؤول التكلفة) |
| F | الجداول والتصدير (Excel/PDF/CSV) | متفرق | `UNVERIFIED` |
| F | العربية/RTL، الجوال، Safari، دون اتصال، الكاميرا/QR | Q-99 (2026-12-17) قاس زمن الخريطة على هاتف وفحص زرّي الشريط العلوي؛ Safari وسجلات الإنتاج غير متاحة هنا | `UNVERIFIED` (Safari، دون اتصال، الكاميرا) |
| F | سجل التدقيق | `audit_logs` للإلحاق فقط في القاعدة (`drizzle/baseline-security.sql:55-82`)؛ `server/audit.appendOnly.database.test.ts` 14/14 | `PROVEN` (ليس «غير قابل للعبث»: مالك الجدول يستطيع حذف الـtrigger) |
| F | النسخ الاحتياطي والاستعادة | الـworkflow اليومي جاهز وينقصه سرّ التشفير (`docs/OWNER_ACTIONS.md` §10) | `BLOCKED_BY_OWNER` |
| F | الحمل | لا قياس حمل | `OPEN` |
| F | Q-104 وكيل المنتج | `docs/PRODUCT_AGENT.md`؛ يجيب عن ثلاثة أسئلة فقط؛ أمر العمل التالي في #789 | `OPEN` |

## أول تتبّع عملي — من التحديث الميداني إلى الأرقام (المشروع المرجعي: مشروع فلل، ببيانات اختبار مختلقة)

الطريقة: يُتابَع رقم واحد من خلية (فيلا × نشاط) إلى كل شاشة تقرؤه، وتُسجَّل لكل حلقة ما يثبته الكود أو الاختبار وما ينقصه. لا رقم ولا اسم ولا ملف من المشروع الحقيقي في هذا المستودع.

| الحلقة | ما يثبته الكود/الاختبار | الفجوة |
|---|---|---|
| تحديث حالة خلية (فيلا × نشاط) | `setPmcUnitActivityStatus` (`server/pmcService.ts:103`) + سجل + تدقيق | — |
| ← تقدّم بند WBS وEV | `PROVEN`: `pmc.programme.database.test.ts` 6/6 (25% ثم 50% ثم 75% ← EV 250/500/750، تراجع، لا كتابة عند التكرار) | يعمل فقط للأنشطة المربوطة بـ`wbsItemId` |
| ← الخريطة والتقرير اليومي والإنتاجية | قراءات من خلايا PMC نفسها (`SOURCE_VERIFIED`) | لا اختبار يقارن الرقم نفسه عبر الشاشات الأربع |
| ← PMO والتنفيذي | المتأخر والحرج لكل مشروع (`server/pmoRollups.database.test.ts` 4/4)، وCPI/SPI (`server/domain/evm.ts`) | CPI يحتاج AC، وAC يأتي من التكلفة المعتمدة |
| BOQ ↔ التكلفة والإيراد ببند WBS | `costRevenue` يربط السطر بـWBS (مطابقة/استثناء/اعتماد) | لا حقل `boqItemId` على تعريف نشاط PMC؛ ملفات التكلفة الحقيقية تحتاج اعتماد مسؤول التكلفة |
| P6 | استيراد XER قائم | ملف P6 للمشروع المرجعي من المالك |

**الخلاصة:** الحلقة الأقوى المثبتة اليوم: حالة ميدانية ← تقدّم WBS ← EV. غير المثبت: تطابق الرقم عبر الشاشات الأربع، وAC من تكلفة معتمدة، وربط BOQ بالنشاط. **الخطوة التالية المقترحة (لم تُنفَّذ):** اختبار تكامل واحد على قاعدة الاختبار: أنشطة مربوطة بـWBS وBOQ، سطر تكلفة وإيراد معتمدان، تحديث ميداني، ثم قراءة الرقم من الخريطة والتقرير اليومي والإنتاجية وPMO والتنفيذي بالدور.
