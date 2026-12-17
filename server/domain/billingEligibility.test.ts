import { describe, expect, it } from "vitest";
import { eligibilityRows, type EligibilityLine } from "./billingEligibility";

const line = (over: Partial<EligibilityLine>): EligibilityLine => ({ kind: "unit", cell: "u1|a1", confirmationId: "c1", confirmationNumber: "WC-1", status: "approved", historical: false, value: 0, certificateNumber: null, certificateStatus: null, ...over });

describe("eligibilityRows (Q-92)", () => {
  it("remaining = approved − billed; what no certificate holds waits to be billed", () => {
    const [row] = eligibilityRows([
      line({ value: 60, confirmationNumber: "WC-1", certificateNumber: "SC-1", certificateStatus: "approved" }),
      line({ value: 40, confirmationId: "c2", confirmationNumber: "WC-2" }),
    ]);
    expect(row).toMatchObject({ approved: 100, billed: 60, remaining: 40, billedIn: ["SC-1"], awaiting: ["WC-2"], repeat: true, overBilled: false });
  });

  it("a cancelled certificate bills nothing; a draft or sent certificate does (the work is on its way to payment)", () => {
    const rows = eligibilityRows([
      line({ value: 50, certificateNumber: "SC-1", certificateStatus: "cancelled" }),
      line({ cell: "u2|a1", value: 30, certificateNumber: "SC-2", certificateStatus: "draft" }),
    ]);
    expect(rows.find(row => row.cell === "u1|a1")).toMatchObject({ billed: 0, remaining: 50, billedIn: [], awaiting: ["WC-1"], repeat: false });
    expect(rows.find(row => row.cell === "u2|a1")).toMatchObject({ billed: 30, remaining: 0, awaiting: [] });
  });

  it("NEGATIVE: pending, rejected, cancelled and historical lines are never billable; a correction counts with its sign", () => {
    const [row] = eligibilityRows([
      line({ value: 100, certificateNumber: "SC-1", certificateStatus: "paid" }),
      line({ value: -50, confirmationId: "c2", confirmationNumber: "WC-2" }), // an approved correction, not pulled yet
      line({ value: 20, confirmationId: "c3", confirmationNumber: "WC-3", status: "submitted" }),
      line({ value: 30, confirmationId: "c4", confirmationNumber: "WC-4", status: "rejected" }),
      line({ value: 10, confirmationId: "c5", confirmationNumber: "WC-5", status: "cancelled" }),
      line({ value: 40, confirmationId: "c6", confirmationNumber: "WC-6", historical: true }),
    ]);
    expect(row).toMatchObject({ approved: 50, billed: 100, remaining: -50, pending: 20, historical: 40, awaiting: ["WC-2"], repeat: true, overBilled: true });
  });

  it("quantity lines are summed per BOQ item, apart from unit lines on the same id", () => {
    const rows = eligibilityRows([
      line({ kind: "quantity", cell: "b1", value: 12.5, certificateNumber: "SC-1", certificateStatus: "approved" }),
      line({ kind: "quantity", cell: "b1", value: 7.25, confirmationId: "c2", confirmationNumber: "WC-2" }),
      line({ kind: "unit", cell: "b1", value: 10 }),
    ]);
    expect(rows).toHaveLength(2);
    expect(rows.find(row => row.kind === "quantity")).toMatchObject({ approved: 19.75, billed: 12.5, remaining: 7.25 });
  });
});
