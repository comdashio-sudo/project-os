// The Collections Agent scene on its offer page shows the agent's own answer, not a picture (owner 2026-12-23, «اريد ابداع… وليس شيئاً عادياً»).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
// @ts-expect-error a plain .mjs script, no types
import { collectionsScene, OFFSETS, render, TODAY } from "../../scripts/store-scenes/collections.mjs";
import { addDays, bucketOf, parseDate, STAGE_FROM } from "../../server/domain/collections";
import { COLLECTIONS_SCENE as S } from "./collections";

const halalas = (value: number) => Math.round(value * 100);
const lane = (day: (typeof S.days)[number], key: string) => day.lanes.find(one => one.key === key)!;

describe("the Collections Agent scene's figures", () => {
  it("are what the Collections engine gives on the made-up sheet, on each day the buyer can pick", () => {
    expect(readFileSync("shared/storeScenes/collections.ts", "utf8")).toBe(render(collectionsScene()));
    expect(S.days.map(day => day.date)).toEqual(OFFSETS.map((offset: number) => addDays(TODAY, offset)));
  });

  it("add up to the halala: the late money is the lanes' late money, and the not-due money the markers not yet due", () => {
    for (const day of S.days) {
      expect(day.lanes.reduce((sum, one) => sum + halalas(one.overdue), 0), day.date).toBe(halalas(day.overdue));
      const items = day.lanes.flatMap(one => one.items);
      expect(items.filter(item => item.days <= 0).reduce((sum, item) => sum + halalas(item.balance), 0), day.date).toBe(halalas(day.notDue));
      expect(items.filter(item => item.days > 0).reduce((sum, item) => sum + halalas(item.balance), 0), day.date).toBe(halalas(day.overdue));
      expect(halalas(day.overdue) + halalas(day.notDue)).toBe(halalas(day.open));
      for (const one of day.lanes) expect(one.items.reduce((sum, item) => sum + halalas(item.balance), 0), one.key).toBe(halalas(one.open));
      // each marker stands in the bucket its days late give
      for (const item of items) expect(item.bucket, item.number).toBe(bucketOf(item.days));
    }
  });

  it("tell the story the scene shows: start with Al Ufuq at 31 days, and two weeks on, unpaid, more is late and stages climb", () => {
    const [today, week, twoWeeks] = S.days;
    expect(today.first.key).toBe("ufuq");
    expect(today.first.oldest).toBe(31);
    expect(today.first.stage).toBe("firm");
    expect(today.first.oldest).toBeGreaterThanOrEqual(S.rule.from.firm);
    expect(today.first.oldest).toBeLessThan(S.rule.from.final);
    expect(S.rule.from).toEqual(STAGE_FROM);
    // the first to chase owes the most late money
    expect(Math.max(...today.lanes.map(one => one.overdue))).toBe(lane(today, today.first.key).overdue);
    expect(week.overdue).toBeGreaterThan(today.overdue);
    expect(twoWeeks.overdue).toBeGreaterThan(week.overdue);
    expect(lane(today, "nukhba").stage).toBe("firm");
    expect(lane(week, "nukhba").stage).toBe("final");
    expect(lane(today, "waha").stage).toBeNull();
    expect(lane(week, "waha").stage).toBe("polite");
    // the clock moves every invoice by the same seven days
    for (const [a, b] of [[today, week], [week, twoWeeks]] as const) {
      for (const one of a.lanes) one.items.forEach((item, i) => expect(lane(b, one.key).items[i].days, item.number).toBe(item.days + 7));
    }
  });

  it("show the draft the agent wrote, the cell it read and the lines it left out", () => {
    for (const day of S.days) {
      const first = lane(day, day.first.key);
      // the letter asks for what is late and for nothing else; the invoice due in January is not in it (coordinator, 2026-12-25: it asked firmly for 82,000 when 57,160 was late)
      for (const item of first.items) for (const text of [day.draft.ar, day.draft.en]) item.days > 0 ? expect(text, item.number).toContain(item.number) : expect(text, item.number).not.toContain(item.number);
      for (const item of first.items) if (item.days > 0) expect(day.draft.en).toContain(`(${item.days} days ago)`);
      expect(day.first.amount, day.date).toBe(first.overdue); expect(first.items.some(item => item.days <= 0), day.date).toBe(true);
      const late = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2 }).format(first.overdue);
      expect(day.draft.ar).toContain(`الإجمالي: ${late} ريال`); expect(day.draft.en).toContain(`Total: ${late} SAR`);
      expect(day.draft.ar).toContain(S.debtors.find(debtor => debtor.key === day.first.key)!.name.ar);
      expect(day.draft.en).toContain(S.company.en);
      expect(parseDate(day.first.source.typed)).toBe(day.first.source.read);
      expect(day.first.source.read).toBe(addDays(day.date, -day.first.oldest));
    }
    expect(S.skipped.map(skip => skip.reason)).toEqual(["ALREADY_PAID", "DUPLICATE", "TOTAL_LINE"]);
    // made-up people only, and the figures in 0-9 as the screens' rule asks
    expect(JSON.stringify(S)).not.toMatch(/[٠-٩۰-۹]/);
    expect(readFileSync("scripts/store-scenes/collections.mjs", "utf8").match(/"05\d{8}"/g)!.every(phone => /^"050000000\d"$/.test(phone))).toBe(true);
  });
});
