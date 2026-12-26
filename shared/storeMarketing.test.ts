import { describe, expect, it } from "vitest";
import { STORE_ITEMS } from "./storeCatalog";
import { PAYMENT, STORE_NEEDS, STORE_PITCHES, STORE_ROLES, STORE_SECTORS } from "./storeMarketing";

// Owner's P0 (2026-12-22): the store's words stay honest and complete.
describe("the store's commercial words", () => {
  it("every item the store sells has its words: result, problem, solution, outputs and how, in Arabic and English", () => {
    for (const item of STORE_ITEMS) expect(STORE_PITCHES.find(pitch => pitch.id === item.id), item.id).toBeTruthy();
    for (const pitch of STORE_PITCHES) {
      for (const words of [pitch.outcome, pitch.problem, pitch.solution, ...pitch.outputs, ...pitch.how]) { expect(words.ar.trim(), pitch.id).not.toBe(""); expect(words.en.trim(), pitch.id).not.toBe(""); }
      // a product for a person (the individuals' section) has no business role or sector; its page says who it is for (shared/storeTryouts.test.ts)
      // a teacher has none of the store's business roles or trades: the page says who it is for in words
      const forTeachers = ["EXAM_BUILDER", "TEACHER_KIT"];
      expect(pitch.needs.length && (pitch.needs.includes("careers") || forTeachers.includes(pitch.id) || (pitch.roles.length && pitch.sectors.length)), pitch.id).toBeTruthy();
      expect(pitch.outputs.length, pitch.id).toBeGreaterThan(0);
    }
  });

  it("each need, role and sector is used, and each pitch only names known ones", () => {
    const needs = new Set(STORE_NEEDS.map(need => need.id)), roles = new Set(STORE_ROLES.map(role => role.id)), sectors = new Set(STORE_SECTORS.map(sector => sector.id));
    for (const pitch of STORE_PITCHES) { pitch.needs.forEach(id => expect(needs.has(id)).toBe(true)); pitch.roles.forEach(id => expect(roles.has(id)).toBe(true)); pitch.sectors.forEach(id => expect(sectors.has(id)).toBe(true)); }
    // a ready section has products; a section marked soon has none, so no product is made up to fill it
    for (const need of STORE_NEEDS) expect(STORE_PITCHES.some(pitch => pitch.needs.includes(need.id)), need.id).toBe(!need.soon);
    for (const id of roles) expect(STORE_PITCHES.some(pitch => pitch.roles.includes(id)), id).toBe(true);
    for (const id of sectors) expect(STORE_PITCHES.some(pitch => pitch.sectors.includes(id)), id).toBe(true);
  });

  it("what is not live says what is missing, and nothing claims instant online payment while it is off", () => {
    for (const pitch of STORE_PITCHES.filter(pitch => pitch.readiness !== "live")) expect(pitch.limits, pitch.id).toBeTruthy();
    expect(PAYMENT.online).toBe(false);
    for (const pitch of STORE_PITCHES) for (const words of [pitch.outcome, pitch.solution, ...pitch.outputs]) expect(words.ar + words.en).not.toMatch(/دفع فوري|instant payment|تفعيل تلقائي فوري/i);
  });

  it("a badge never says «works today» while the item's own button is a request (GPT-M80: TASLEEM Money)", () => {
    for (const pitch of STORE_PITCHES) {
      const item = STORE_ITEMS.find(entry => entry.id === pitch.id);
      if (item && "status" in item && item.status !== "ready") expect(pitch.readiness, pitch.id).not.toBe("live");
    }
    expect(STORE_PITCHES.find(pitch => pitch.id === "TSL-MONEY")?.readiness).not.toBe("live");
  });

  it("names no amount of money: prices come from the server", () => {
    for (const pitch of STORE_PITCHES) for (const words of [pitch.outcome, pitch.problem, pitch.solution, ...pitch.outputs, ...pitch.how]) expect(words.ar + words.en).not.toMatch(/\d\s*(ر\.?\s?س|SAR|ريال)/);
  });
});
