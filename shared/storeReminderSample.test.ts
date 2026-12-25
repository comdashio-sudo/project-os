import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allMornings, MORNINGS, REGISTER_ROWS, REMINDER_SAMPLE } from "./storeReminderSample";

// Worked out apart from the script and from the page (truth.py beside the sample's source): day / invoice / step, then day : late invoices : their amount.
const SENT = "11-11/1002/3 11-15/1002/7 11-15/1005/3 11-18/1005/7 11-19/1010/3 11-22/1002/14 11-24/1008/3 11-25/1017/3 11-29/1011/3 11-29/1013/3 11-29/1020/3 12-01/1011/7 12-02/1013/7 12-02/1020/7 12-06/1021/3 12-08/1024/3 12-08/1031/3 12-09/1013/14 12-09/1020/14 12-10/1026/3 12-13/1024/7 12-13/1027/3 12-14/1026/7 12-15/1027/7 12-17/1016/3 12-20/1037/3 12-21/1016/7 12-21/1026/14 12-21/1038/3 12-23/1048/3 12-24/1037/7 12-27/1044/3 12-28/1046/3 12-29/1029/3 12-29/1047/3 12-30/1044/7 12-30/1056/3";
const OPEN = "11-01:0:0 11-02:0:0 11-03:0:0 11-04:0:0 11-05:0:0 11-08:0:0 11-09:1:1960 11-10:1:1960 11-11:2:4490 11-12:2:3270 11-15:2:3270 11-16:3:3780 11-17:3:4760 11-18:3:4760 11-19:3:4760 11-22:3:5370 11-23:3:6120 11-24:2:4160 11-25:3:5780 11-26:5:8285 11-29:3:4125 11-30:4:4705 12-01:3:4125 12-02:3:4125 12-03:3:4125 12-06:6:10035 12-07:5:8585 12-08:6:10635 12-09:5:7955 12-10:5:7955 12-13:5:7955 12-14:4:5405 12-15:5:6775 12-16:5:6775 12-17:5:6775 12-20:6:9405 12-21:8:9995 12-22:7:9675 12-23:7:9675 12-24:6:9330 12-27:8:10440 12-28:9:11540 12-29:8:9620 12-30:10:11000 12-31:12:13495";

describe("the reminders' worked sample", () => {
  const mornings = allMornings();
  it("sends exactly the reminders worked out apart from it, each step once", () => {
    expect(REGISTER_ROWS).toHaveLength(REMINDER_SAMPLE.rows); expect(MORNINGS).toHaveLength(REMINDER_SAMPLE.mornings);
    const sent = mornings.flatMap(item => item.send.map(one => `${item.day.slice(5)}/${one.no.slice(4)}/${one.step}`)).sort();
    expect(sent).toEqual(SENT.split(" ").sort()); expect(sent).toHaveLength(REMINDER_SAMPLE.reminders); expect(new Set(sent.map(one => one.slice(6))).size).toBe(sent.length);
  });
  it("counts what is late on every morning", () => expect(mornings.map(item => `${item.day.slice(5)}:${item.open}:${item.total}`).join(" ")).toBe(OPEN));
  it("sends nothing for the four rows it is not sure of, and says why", () => {
    const last = mornings[mornings.length - 1];
    expect(last.ask).toEqual([{ no: "INV-1018", why: "mail" }, { no: "INV-1032", why: "due" }, { no: "INV-1044", why: "twice" }, { no: "INV-1053", why: "amount" }]);
    for (const { no } of last.ask.filter(item => item.why !== "twice")) expect(SENT).not.toContain(no.slice(4));
  });
  it("the register can be opened", () => expect(existsSync("client/public/store/samples/invoice-register.xlsx")).toBe(true));
});
