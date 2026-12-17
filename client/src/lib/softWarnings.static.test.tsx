import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { wo22Text } from "./wo22Text";

// I3-D (3): the SOFT warnings of the route audit that were real, each held here so it does not come back.
describe("SOFT warnings that were real", () => {
  it("the comparison's Arabic column names are Arabic (they read «Activity (الاستشاري)» and «تاريخ Done»)", () => {
    expect(wo22Text.ar.columns.consultantActivity).not.toMatch(/[A-Za-z]/);
    expect(wo22Text.ar.columns.doneOn).not.toMatch(/[A-Za-z]/);
  });
  it("the team page's «الصلاحيات» button is a 44px touch target on the phone (it was 36px, once per member)", () => {
    const source = readFileSync(new URL("../pages/ProjectTeam.tsx", import.meta.url), "utf8");
    expect(source).toMatch(/className="min-h-\[44px\]" data-open-permissions/);
  });
});
