import { describe, expect, it } from "vitest";
import { extractInvestFields, fold, numbersIn, type ExtractRow } from "./investExtract";

// DASHIO Invest, step 6: reading the figures of a study the buyer already has. Rows stand in for a spreadsheet or a PDF's lines. Synthetic figures only.
const row = (label: string, text: string, source = "A1"): ExtractRow => ({ label, numbers: numbersIn(text, source), source });

describe("reading an existing study (Invest analyst, step 6)", () => {
  it("reads an Arabic study with its own spellings, Arabic-Indic digits and «مليون»", () => {
    const out = extractInvestFields([
      row("مساحة الأرض", "١٠٬٠٠٠ م²", "B2"),
      row("مسطحات البناء", "18,000", "B3"),
      row("المساحة البيعية", "15,300", "B4"),
      row("متوسط سعر البيع للمتر", "5,200 ريال", "B5"),
      row("تكلفة الإنشاء للمتر", "2,100", "B6"),
      row("التكاليف غير المباشرة", "12%", "B7"),
      row("قيمة الأرض", "22 مليون", "B8"),
      row("مدة المشروع (شهر)", "30", "B9"),
      row("نسبة التمويل البنكي", "50%", "B10"),
      row("معدل الفائدة السنوي", "7%", "B11"),
      row("رسوم التمويل", "1%", "B12"),
    ]);
    expect(Object.fromEntries(out.proposals.map(p => [p.field, p.value]))).toEqual({
      landArea: 10_000, builtArea: 18_000, sellableArea: 15_300, salePricePerM2: 5_200, constructionCostPerM2: 2_100, softCostPercent: 12,
      landPrice: 22_000_000, durationMonths: 30, debtPercent: 50, annualRatePercent: 7, financingFeePercent: 1,
    });
    expect(out.proposals.find(p => p.field === "landPrice")!.source).toBe("B8");
    expect(out.missing).toEqual(["targetMarginPercent"]);
  });

  it("reads an English study; a spreadsheet's 0.5 for 50% and a period in years are converted and said so", () => {
    const out = extractInvestFields([
      { label: "Loan to cost", numbers: [{ value: 0.6, percent: false, million: false, ref: "Inputs!C4" }], source: "Inputs!A4" },
      row("Development period (years)", "2.5"),
      row("Land cost", "SAR 18,500,000"),
      row("GFA", "20,000 sqm"),
    ]);
    const by = Object.fromEntries(out.proposals.map(p => [p.field, p]));
    expect(by.debtPercent).toMatchObject({ value: 60, check: "converted", source: "Inputs!C4" });
    expect(by.durationMonths).toMatchObject({ value: 30, check: "converted" });
    expect(by.landPrice.value).toBe(18_500_000);
    expect(by.builtArea.value).toBe(20_000);
  });

  it("does not take a total for a price per square metre, a percentage for an area, or an impossible value", () => {
    const out = extractInvestFields([
      row("Total construction cost", "37,800,000"),
      row("Construction cost per sqm", "2,300"),
      row("Land area", "35%"),
      row("Land area", "9,800"),
      row("Interest rate", "70%"),
    ]);
    const by = Object.fromEntries(out.proposals.map(p => [p.field, p.value]));
    expect(by.constructionCostPerM2).toBe(2_300);
    expect(by.landArea).toBe(9_800);
    expect(by.annualRatePercent).toBeUndefined(); // above the 50% a year any lender charges
  });

  it("two figures side by side stay two, and «m²» is not read as million", () => {
    expect(numbersIn("10,000 18,000", "L1").map(n => n.value)).toEqual([10_000, 18_000]);
    expect(numbersIn("15,300 m²", "L1")).toEqual([{ value: 15_300, percent: false, million: false, ref: "L1" }]);
    expect(numbersIn("SAR 22.5 million", "L1")[0]).toMatchObject({ value: 22.5, million: true });
  });

  it("flags a sellable area larger than the built one instead of choosing, and folds spellings", () => {
    const out = extractInvestFields([row("مسطح البناء", "10,000"), row("المساحة القابلة للبيع", "12,000")]);
    expect(out.proposals.map(p => p.check)).toEqual(["look", "look"]);
    expect(fold("المساحةُ القابلة للبيع")).toBe(fold("المساحه القابله للبيع"));
    expect(fold("إجمالي")).toBe("اجمالي");
  });

  it("skips rows that report a result of the study (a maximum, a break-even, a stress case), so the input row beside them is taken", () => {
    const out = extractInvestFields([row("Max land price for a 15% margin", "21,259,606"), row("Break-even price (SAR per sq m)", "4,473"), row("Land price", "22,000,000 SAR"), row("Sale price", "5,200")]);
    expect(Object.fromEntries(out.proposals.map(p => [p.field, p.value]))).toEqual({ landPrice: 22_000_000, salePricePerM2: 5_200 });
  });

  it("a sentence explaining the method is not a row, even when it names a field and holds a number", () => {
    const method = "طريقة الحساب: تكلفة التطوير = الأرض + البناء + غير المباشرة؛ الأرض في الشهر 0، وغير المباشرة موزعة على المدة، والبناء بعد التصميم والتراخيص على منحنى صرف";
    const out = extractInvestFields([row(method, method), row("التكاليف غير المباشرة", "8%")]);
    expect(out.proposals).toEqual([expect.objectContaining({ field: "softCostPercent", value: 8 })]);
  });

  it("an unrelated sheet proposes nothing", () => {
    const out = extractInvestFields([row("Employee", "12"), row("Total", "500"), row("", "3")]);
    expect(out.proposals).toEqual([]);
    expect(out.missing).toHaveLength(12);
  });
});
