// DASHIO Invest, step 5: the feasibility study as a report for a bank or an investor, in Arabic or English. Every figure comes from the shared engines
// (summary model, monthly cash flow, options are not included, sensitivity) on the buyer's own inputs; nothing is typed in by hand. The PDF itself is drawn
// by server/reportExport/investReportPdf.ts. Figures in Latin digits, riyals rounded to the riyal, before zakat and tax.
import { safetyMargins, simulateInvestment, type InvestInput } from "../shared/investFeasibility";
import { buildCashflow, cashflowByYear, dealVerdict, stressedInput, type CashflowOptions } from "../shared/investCashflow";
import { analyse, type Driver } from "../shared/investSensitivity";
import type { InvestReportModel } from "./reportExport/investReportPdf";

export type ReportLanguage = "ar" | "en";

const num = (v: number, digits = 0) => new Intl.NumberFormat("en-US", { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(v);
const signed = (v: number) => (v > 0 ? `+${v}` : String(v));

export function buildInvestReportModel(input: InvestInput, cash: CashflowOptions, language: ReportLanguage, issuedAt: Date): InvestReportModel {
  const t = TEXT[language];
  const sim = simulateInvestment(input), b = sim.base, s = sim.stress;
  const cb = buildCashflow(input, cash), cs = buildCashflow(stressedInput(input), cash);
  const an = analyse(input, cash);
  const room = safetyMargins(b);
  const verdict = dealVerdict({ netProfit: b.netProfit, stressMakesLoss: sim.stressMakesLoss, equityIrrPercent: cb.equityIrrPercent, requiredReturnPercent: cash.discountRatePercent, priceRoom: room.price });
  const sar = (v: number | null) => (v === null ? "—" : `${num(Math.round(v))}`);
  const pct = (v: number | null, digits = 1) => (v === null ? "—" : `${num(v, digits)}%`);
  const month = (v: number | null) => (v === null ? t.never : num(v));
  const date = issuedAt.toISOString().slice(0, 10);
  const lim = an.limits;

  return {
    rtl: language === "ar",
    title: t.title,
    subtitle: t.subtitle(date, num(cash.discountRatePercent, 1).replace(/\.0$/, "")),
    verdict: {
      tone: verdict.verdict,
      headline: t.verdict[verdict.verdict],
      lines: [
        verdict.reasons.length ? verdict.reasons.map(r => t.reasons[r]).join(" ") : t.reasonGo,
        room.price === null || room.price <= 0 ? t.noRoom : t.room(pct(room.price * 100), room.cost === null ? null : pct(room.cost * 100)),
        t.ruleLine,
      ],
    },
    tables: [
      {
        title: t.keyTitle, columns: [t.figure, t.base, t.stress],
        rows: [
          [t.rows.revenue, sar(b.revenue), sar(s.revenue)],
          [t.rows.developmentCost, sar(b.developmentCost), sar(s.developmentCost)],
          [t.rows.operatingProfit, sar(b.operatingProfit), sar(s.operatingProfit)],
          [t.rows.financing, sar(cb.totals.interest + cb.totals.fees), sar(cs.totals.interest + cs.totals.fees)],
          [t.rows.netProfit, sar(cb.totals.netProfit), sar(cs.totals.netProfit)],
          [t.rows.margin, pct((cb.totals.netProfit / b.revenue) * 100), pct((cs.totals.netProfit / s.revenue) * 100)],
          [t.rows.projectIrr, pct(cb.unleveredIrrPercent), pct(cs.unleveredIrrPercent)],
          [t.rows.equityIrr, pct(cb.equityIrrPercent), pct(cs.equityIrrPercent)],
          [t.rows.equityNpv, sar(cb.equityNpv), sar(cs.equityNpv)],
          [t.rows.payback, month(cb.paybackMonth), month(cs.paybackMonth)],
          [t.rows.peakEquity, sar(cb.peakEquity), sar(cs.peakEquity)],
          [t.rows.peakDebt, sar(cb.peakDebt), sar(cs.peakDebt)],
          [t.rows.multiple, cb.equityMultiple === null ? "—" : t.times(num(cb.equityMultiple, 2)), cs.equityMultiple === null ? "—" : t.times(num(cs.equityMultiple, 2))],
          [t.rows.breakEven, sar(b.breakEvenSalePricePerM2), sar(s.breakEvenSalePricePerM2)],
          [t.rows.maxLand(num(input.targetMarginPercent)), sar(b.maxLandPriceForTarget), sar(s.maxLandPriceForTarget)],
        ],
        note: t.keyNote,
      },
      {
        title: t.assumptionsTitle, columns: [t.assumption, t.value], widths: [3, 2],
        rows: [
          // one figure per row: a slash-separated list of numbers reads in opposite orders in Arabic and English
          [t.a.landArea, `${num(input.landArea)} ${t.m2}`],
          [t.a.builtArea, `${num(input.builtArea)} ${t.m2}`],
          [t.a.sellableArea, `${num(input.sellableArea)} ${t.m2}`],
          [t.a.price, `${num(input.salePricePerM2)} ${t.sarm2}`],
          [t.a.cost, `${num(input.constructionCostPerM2)} ${t.sarm2} + ${num(input.softCostPercent, 1)}%`],
          [t.a.land, `${num(input.landPrice)} ${t.sar}`],
          [t.a.period, `${num(input.durationMonths)} ${t.months} (${num(cash.preConstructionMonths)} ${t.before})`],
          [t.a.debt, `${num(input.debtPercent, 1)}%`],
          [t.a.rate, `${num(input.annualRatePercent, 2)}%`],
          [t.a.fee, `${num(input.financingFeePercent, 2)}%`],
          [t.a.offPlan, `${num(cash.offPlanPercent, 1)}% ${t.fromMonth(num(cash.salesStartMonth))}`],
          [t.a.required, `${num(cash.discountRatePercent, 1)}%`],
          [t.a.stress, t.shocks(num(input.stress.priceDropPercent, 1), num(input.stress.costRisePercent, 1), num(input.stress.delayMonths))],
        ],
      },
      {
        title: t.yearsTitle, columns: [t.year, t.costs, t.collections, t.interest, t.equityFlow, t.debtEnd], widths: [1, 2, 2, 2, 2, 2],
        rows: cashflowByYear(cb).map(y => [num(y.year), sar(y.costs), sar(y.collections), sar(y.interest), sar(y.equity), sar(y.debtBalance)]),
        note: t.yearsNote,
      },
      {
        title: t.limitsTitle, columns: [t.driver, t.limit], widths: [3, 2],
        rows: [
          [t.lim.price, lim.priceDropPercent === null ? t.notReached : pct(lim.priceDropPercent)],
          [t.lim.cost, lim.costRisePercent === null ? t.notReached : pct(lim.costRisePercent)],
          [t.lim.delay, lim.delayMonths === null ? t.notReached : `${num(lim.delayMonths)} ${t.months}`],
          [t.lim.rate, lim.rateRisePoints === null ? t.notReached : `${num(lim.rateRisePoints, 1)} ${t.points}`],
        ],
        note: t.limitsNote,
      },
      {
        title: t.tornadoTitle, columns: [t.driver, t.npvLow, t.npvHigh], widths: [3, 2, 2],
        rows: an.tornado.map(r => [t.drivers[r.driver](num(r.step)), sar(r.low.npv), sar(r.high.npv)]),
        note: t.tornadoNote(sar(cb.equityNpv)),
      },
      {
        title: t.gridTitle, columns: [t.gridHead, ...an.grid[0].map(c => `${signed(c.price)}%`)], widths: [2, 1, 1, 1, 1, 1],
        rows: an.grid.map(row => [`${signed(row[0].cost)}%`, ...row.map(c => pct(c.irr, 0))]),
        note: t.gridNote,
      },
    ],
    closing: t.closing,
    footer: t.footer(date),
    pageWord: t.page, ofWord: t.of,
  };
}

const AR = {
  title: "Dashio Invest — دراسة جدوى مشروع تطوير سكني", subtitle: (date: string, r: string) => `أُصدرت ${date} · العائد المطلوب ${r}% · الأرقام بالريال قبل الزكاة والضريبة`,
  verdict: { go: "القراءة المبدئية: قابل للعرض على بنك أو مستثمر", review: "القراءة المبدئية: يحتاج مراجعة قبل العرض", no: "القراءة المبدئية: لا يحقق المطلوب بهذه الأرقام" },
  reasons: { loss: "السيناريو الأساسي يخسر.", belowHurdle: "عائد رأس المال أقل من العائد المطلوب.", stressLoss: "سيناريو الضغط يخسر.", thinPriceRoom: "هامش الأمان على سعر البيع أقل من 10%." },
  reasonGo: "يتجاوز العائد المطلوب، ويربح تحت الضغط، وهامش الأمان على السعر 10% أو أكثر.",
  room: (p: string, c: string | null) => (c ? `يتحمل المشروع انخفاض سعر البيع حتى ${p} أو ارتفاع تكلفة البناء حتى ${c} قبل أن يختفي الربح، كل منهما وحده.` : `يتحمل المشروع انخفاض سعر البيع حتى ${p} قبل أن يختفي الربح.`),
  noRoom: "لا هامش أمان: المشروع عند التعادل أو دونه بسعر البيع الحالي.",
  ruleLine: "القاعدة: «لا» إذا خسر الأساسي أو قلّ عائد رأس المال عن المطلوب؛ «يحتاج مراجعة» إذا خسر الضغط أو قلّ هامش السعر عن 10%؛ وإلا «قابل للعرض». قاعدة ثابتة وليست احتمالاً.",
  keyTitle: "المؤشرات الرئيسية", figure: "البند (ريال)", base: "الأساسي", stress: "الضغط",
  rows: { revenue: "الإيراد", developmentCost: "تكلفة التطوير", operatingProfit: "الربح التشغيلي", financing: "تكلفة التمويل (الفائدة الفعلية والرسوم)", netProfit: "الربح الصافي", margin: "الهامش الصافي من الإيراد", projectIrr: "معدل العائد الداخلي للمشروع قبل التمويل", equityIrr: "معدل العائد الداخلي لرأس المال", equityNpv: "صافي القيمة الحالية لرأس المال", payback: "شهر استرداد رأس المال", peakEquity: "أعلى رأس مال مطلوب", peakDebt: "أعلى رصيد دين", multiple: "مضاعف رأس المال", breakEven: "سعر التعادل (ريال للمتر المربع)", maxLand: (m: string) => `أقصى ثمن للأرض لهامش ${m}%` },
  keyNote: "التمويل والصافي من التدفق النقدي الشهري (الفائدة شهرية تُضاف للرصيد، وكل تحصيل يسدد الدين أولاً). سعر التعادل وأقصى ثمن للأرض من النموذج المختصر بحل مباشر.",
  never: "لا يُسترد", assumptionsTitle: "الافتراضات التي أدخلها العميل", assumption: "الافتراض", value: "القيمة",
  a: { landArea: "مساحة الأرض", builtArea: "مسطح البناء", sellableArea: "المساحة القابلة للبيع", rate: "معدل التمويل السنوي", fee: "رسوم التمويل (من الدين)", price: "سعر البيع", cost: "تكلفة البناء + غير المباشرة", land: "ثمن الأرض", period: "مدة التطوير", debt: "نسبة التمويل البنكي", offPlan: "المبيعات على الخارطة", required: "العائد المطلوب (معدل الخصم)", stress: "صدمات الضغط: السعر · التكلفة · التأخير" },
  times: (v: string) => `${v} مرة`, shocks: (p: string, c: string, d: string) => `السعر ينخفض ${p}% · التكلفة ترتفع ${c}% · تأخير ${d} شهر`,
  m2: "متر مربع", sarm2: "ريال للمتر المربع", sar: "ريال", months: "شهر", before: "منها للتصميم والتراخيص", fromMonth: (m: string) => `من الشهر ${m}`,
  yearsTitle: "التدفق النقدي حسب السنة (الأساسي، ريال)", year: "السنة", costs: "التكاليف", collections: "التحصيل", interest: "الفائدة", equityFlow: "صافي رأس المال", debtEnd: "الدين آخر السنة",
  yearsNote: "السنة 1 = الأشهر 0 إلى 11، والشهر 0 شهر شراء الأرض. صافي رأس المال السالب ما يضعه الملاك، والموجب ما يعود إليهم.",
  limitsTitle: "حدود الأمان: إلى أين يتحمل المشروع قبل أن يصبح صافي القيمة الحالية لرأس المال صفراً", driver: "العامل", limit: "الحد",
  lim: { price: "انخفاض سعر البيع", cost: "ارتفاع تكلفة البناء", delay: "تأخير المشروع", rate: "ارتفاع معدل التمويل" }, notReached: "لا يصل للحد", points: "نقطة",
  limitsNote: "كل حد يحرّك عاملاً واحداً والباقي كما أُدخل.",
  tornadoTitle: "العوامل مرتبة بأثرها على صافي القيمة الحالية لرأس المال (ريال)", npvLow: "عند الانخفاض", npvHigh: "عند الارتفاع",
  // the report font has no «±», so the step is said in words
  drivers: { salePrice: (s: string) => `سعر البيع، ${s}% نزولاً وصعوداً`, constructionCost: (s: string) => `تكلفة البناء، ${s}% نزولاً وصعوداً`, landPrice: (s: string) => `ثمن الأرض، ${s}% نزولاً وصعوداً`, duration: (s: string) => `المدة، ${s} أشهر أقصر وأطول`, rate: (s: string) => `معدل التمويل، ${s} نقطة نزولاً وصعوداً`, offPlan: (s: string) => `البيع على الخارطة، ${s} نقطة نزولاً وصعوداً` } as Record<Driver, (s: string) => string>,
  tornadoNote: (base: string) => `صافي القيمة الحالية الأساسي ${base} ريال.`,
  gridTitle: "معدل العائد لرأس المال: سعر البيع (أعمدة) × تكلفة البناء (صفوف)", gridHead: "التكلفة \\ السعر", gridNote: "عمود 0% وصف 0% مشروعك كما أدخلته.",
  closing: [
    "طريقة الحساب: الإيراد = المساحة القابلة للبيع × سعر البيع؛ تكلفة التطوير = الأرض + البناء + غير المباشرة؛ الأرض في الشهر 0، وغير المباشرة موزعة على المدة، والبناء بعد التصميم والتراخيص على منحنى صرف؛ الدين يموّل نسبته من كل تكلفة وقت صرفها؛ معدل العائد الداخلي هو المعدل السنوي الذي يجعل صافي القيمة الحالية صفراً.",
    "حدود التقرير: السيناريوهات افتراضات العميل وليست توقعاً، ولا تُعرض احتمالات لأنها غير معايَرة. الأرقام قبل الزكاة والضريبة. هذا التقرير أداة تحليل ولا يغني عن قرار البنك أو مراجعة مستشار مستقل.",
  ],
  footer: (date: string) => `Dashio Invest · دراسة جدوى · ${date}`, page: "صفحة", of: "من",
};
const EN: typeof AR = {
  title: "Dashio Invest — residential development feasibility study", subtitle: (date: string, r: string) => `Issued ${date} · required return ${r}% · figures in SAR before zakat and tax`,
  verdict: { go: "First reading: ready to show a bank or investor", review: "First reading: needs a review before showing it", no: "First reading: does not meet the requirement with these figures" },
  reasons: { loss: "The base case loses money.", belowHurdle: "The equity return is below the required return.", stressLoss: "The stress case loses money.", thinPriceRoom: "The room on the sale price is under 10%." },
  reasonGo: "It beats the required return, stays profitable under stress, and has 10% or more room on price.",
  room: (p: string, c: string | null) => (c ? `The project can take a sale price fall of up to ${p} or a construction cost rise of up to ${c} before the profit is gone, each alone.` : `The project can take a sale price fall of up to ${p} before the profit is gone.`),
  noRoom: "No room: the project is at or below break-even at the current sale price.",
  ruleLine: "The rule: No if the base case loses or the equity return is below the requirement; Needs a review if the stress case loses or the room on price is under 10%; otherwise Ready to show. A fixed rule, not a probability.",
  keyTitle: "Key figures", figure: "Figure (SAR)", base: "Base", stress: "Stress",
  rows: { revenue: "Revenue", developmentCost: "Development cost", operatingProfit: "Operating profit", financing: "Financing cost (actual interest and fees)", netProfit: "Net profit", margin: "Net margin on revenue", projectIrr: "Project IRR before financing", equityIrr: "Equity IRR", equityNpv: "Equity NPV", payback: "Equity payback month", peakEquity: "Most equity needed", peakDebt: "Peak debt", multiple: "Equity multiple", breakEven: "Break-even price (SAR per sq m)", maxLand: (m: string) => `Max land price for a ${m}% margin` },
  keyNote: "Financing and net profit come from the monthly cash flow (monthly interest added to the balance; every collection repays debt first). The break-even price and the maximum land price come from the summary model, solved directly.",
  never: "Never", assumptionsTitle: "Assumptions entered by the client", assumption: "Assumption", value: "Value",
  a: { landArea: "Land area", builtArea: "Built-up area", sellableArea: "Sellable area", rate: "Annual financing rate", fee: "Financing fees (of the debt)", price: "Sale price", cost: "Construction cost + soft costs", land: "Land price", period: "Development period", debt: "Bank debt share", offPlan: "Off-plan sales", required: "Required return (discount rate)", stress: "Stress shocks: price · cost · delay" },
  times: (v: string) => `${v}×`, shocks: (p: string, c: string, d: string) => `price −${p}% · cost +${c}% · delay +${d} months`,
  m2: "sq m", sarm2: "SAR per sq m", sar: "SAR", months: "months", before: "of which design and permits", fromMonth: (m: string) => `from month ${m}`,
  yearsTitle: "Cash flow by year (base case, SAR)", year: "Year", costs: "Costs", collections: "Collections", interest: "Interest", equityFlow: "Equity flow", debtEnd: "Debt at year end",
  yearsNote: "Year 1 = months 0 to 11; month 0 is the land purchase. A negative equity flow is what the owners put in, a positive one what comes back to them.",
  limitsTitle: "Safety limits: how far the project can go before the equity NPV is zero", driver: "Driver", limit: "Limit",
  lim: { price: "Sale price fall", cost: "Construction cost rise", delay: "Project delay", rate: "Financing rate rise" }, notReached: "Not reached", points: "points",
  limitsNote: "Each limit moves one driver; everything else stays as entered.",
  tornadoTitle: "Drivers ordered by their effect on equity NPV (SAR)", npvLow: "Moved down", npvHigh: "Moved up",
  drivers: { salePrice: (s: string) => `Sale price, ${s}% down and up`, constructionCost: (s: string) => `Construction cost, ${s}% down and up`, landPrice: (s: string) => `Land price, ${s}% down and up`, duration: (s: string) => `Period, ${s} months shorter and longer`, rate: (s: string) => `Financing rate, ${s} points down and up`, offPlan: (s: string) => `Off-plan sales, ${s} points down and up` },
  tornadoNote: (base: string) => `Base equity NPV ${base} SAR.`,
  gridTitle: "Equity IRR: sale price (columns) × construction cost (rows)", gridHead: "Cost \\ price", gridNote: "Column 0% and row 0% is your project as entered.",
  closing: [
    "Method: revenue = sellable area × sale price; development cost = land + construction + soft costs; land in month 0, soft costs spread over the period, construction after design and permits on a spending curve; debt funds its share of each cost when spent; IRR is the yearly rate at which NPV is zero.",
    "Limits of this report: scenarios are the client's assumptions, not forecasts, and no probability is shown because none is calibrated. Figures are before zakat and tax. This report is an analysis tool and does not replace the bank's decision or a review by an independent adviser.",
  ],
  footer: (date: string) => `Dashio Invest · feasibility study · ${date}`, page: "Page", of: "of",
};
const TEXT: Record<ReportLanguage, typeof AR> = { ar: AR, en: EN };
