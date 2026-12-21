import { describe, expect, it } from "vitest";
import { itemOptions, sectionOptions } from "./pmcItemOptions";
import { activityItemLabel, isGeneratedActivityCode, visibleActivityCode } from "@shared/activityCodes";
import { nameInLanguage, splitMixedName } from "@shared/bilingualName";

// Owner's note 2026-12-20 (the «القسم» filter and the «ACT-…» item codes of «تحديث الإنجاز»). Synthetic names and codes only.
const catalog = [
  { code: "ACT-001C19D0", name: "تنفيذ أعمال المعجون للجدران", nameEn: null, sectionCode: "أعمال التشطيبات Finishes", section: "أعمال التشطيبات", sectionEn: "Finishes", models: ["A"] },
  { code: "ACT-00AB12CD", name: "تنفيذ أعمال المعجون للجدران", nameEn: null, sectionCode: "أعمال الأبواب و النوافذ Doors and Windows", section: "أعمال الأبواب و النوافذ Doors and Windows", sectionEn: null, models: ["B"] },
  { code: "W-07", wirCode: null, name: "تركيب الأبواب", nameEn: "Door fixing", sectionCode: "أعمال الأبواب و النوافذ Doors and Windows", section: "أعمال الأبواب و النوافذ Doors and Windows", sectionEn: null, models: ["A", "B"] },
  { code: "ACT-0F0F0F0F", wirCode: "WIR-031", name: "دهان", nameEn: "Paint", sectionCode: "أعمال التشطيبات Finishes", section: "أعمال التشطيبات", sectionEn: "Finishes", models: ["A"] },
];

describe("section filter labels", () => {
  it("POSITIVE: each section once, by its name in the language (Arabic for ar and ur, English for en), split from a bilingual stored name; no code", () => {
    expect(sectionOptions(catalog, "ar").map(option => [option.label, option.code ?? null])).toEqual([["أعمال التشطيبات", null], ["أعمال الأبواب و النوافذ", null]]);
    expect(sectionOptions(catalog, "en").map(option => option.label)).toEqual(["Finishes", "Doors and Windows"]);
    expect(sectionOptions(catalog, "ur").map(option => option.label)).toEqual(["أعمال التشطيبات", "أعمال الأبواب و النوافذ"]);
  });
  it("NEGATIVE: a name in one language only is given as it is, whatever the language", () => {
    expect(nameInLanguage("خرسانة", null, "en")).toBe("خرسانة");
    expect(nameInLanguage("Concrete", null, "ar")).toBe("Concrete");
    expect(nameInLanguage("03 30 00 خرسانة", null, "en")).toBe("03 30 00 خرسانة");
    expect(splitMixedName("Doors and Windows أعمال الأبواب و النوافذ")).toEqual({ ar: "أعمال الأبواب و النوافذ", en: "Doors and Windows" });
  });
});

describe("item labels never show the generated ACT- key", () => {
  it("POSITIVE: the weights-table name; the item's own code (WIR reference or file code) in the code slot; the generated key nowhere", () => {
    const options = itemOptions(catalog, item => item.name, "ar");
    expect(options.map(option => option.value)).toEqual(catalog.map(item => item.code));
    expect(options.map(option => option.code ?? null)).toEqual([null, null, "W-07", "WIR-031"]);
    for (const option of options) expect(`${option.label} ${option.code ?? ""}`).not.toMatch(/\bACT-[0-9A-F]{8}\b/);
  });
  it("POSITIVE: two items with the same name are told apart by their section, not by the key", () => {
    const options = itemOptions(catalog, item => item.name, "ar");
    expect(options[0].label).toBe("تنفيذ أعمال المعجون للجدران · أعمال التشطيبات");
    expect(options[1].label).toBe("تنفيذ أعمال المعجون للجدران · أعمال الأبواب و النوافذ");
    expect(options[2].label).toBe("تركيب الأبواب");
  });
  it("POSITIVE: same name and same section → the models", () => {
    const twins = [{ ...catalog[0], code: "ACT-11111111", models: ["A"] }, { ...catalog[0], code: "ACT-22222222", models: ["C", "D"] }];
    expect(itemOptions(twins, item => item.name, "ar").map(option => option.label)).toEqual(["تنفيذ أعمال المعجون للجدران · أعمال التشطيبات · A", "تنفيذ أعمال المعجون للجدران · أعمال التشطيبات · C, D"]);
  });
  it("NEGATIVE: only the exact generated shape is hidden — a real code that starts with ACT- is the owner's and is shown", () => {
    expect(isGeneratedActivityCode("ACT-001C19D0")).toBe(true);
    expect(isGeneratedActivityCode(" ACT-001C19D0 ")).toBe(true);
    expect(isGeneratedActivityCode("ACT-1")).toBe(false);
    expect(isGeneratedActivityCode("ACT-SYN-A")).toBe(false);
    expect(isGeneratedActivityCode("act-001c19d0")).toBe(false);
    expect(visibleActivityCode("ACT-001C19D0")).toBeNull();
    expect(visibleActivityCode("ACT-001C19D0", "WIR-7")).toBe("WIR-7");
    expect(activityItemLabel("ACT-001C19D0", "تنفيذ أعمال المعجون")).toBe("تنفيذ أعمال المعجون");
    expect(activityItemLabel("A-01", "صب القواعد")).toBe("A-01 — صب القواعد");
    expect(activityItemLabel("ACT-001C19D0", "")).toBe("—");
  });
});
