import { describe, expect, it } from "vitest";
import { draftFromSiteMessage, normaliseMessage, replyTemplate } from "./siteMessageDraft";

// Q-95: a pasted site message → a draft tied to the project's villas, activities and requests, with what is ambiguous said; synthetic names only.
const context = {
  villas: [1, 2, 3, 12, 13, 14, 15],
  activities: [
    { code: "A031", name: "لياسة داخلية", nameEn: "Internal plaster" },
    { code: "A032", name: "لياسة خارجية", nameEn: "External plaster" },
    { code: "A040", name: "دهان", nameEn: "Paint" },
    { code: "A041", name: "دهان نهائي", nameEn: "Final paint" },
  ],
  requests: ["IR-120", "IR-121"],
};

describe("Q-95: a site message becomes a draft", () => {
  it("Arabic: villas listed and as a range, Arabic digits, the activity by its name, «تم الانتهاء» = complete", () => {
    const draft = draftFromSiteMessage("تم الانتهاء من اللياسة الداخلية في الفلل ١٢، ١٣ و١٤", context);
    expect(draft).toMatchObject({ villas: [12, 13, 14], unknownVillas: [], activity: { code: "A031" }, status: "COMPLETE", issues: [] });
    expect(draftFromSiteMessage("لياسة داخلية جاري من فيلا 12 الى 15", context)).toMatchObject({ villas: [12, 13, 14, 15], status: "IN_PROGRESS" });
  });

  it("«ready for inspection» with an inspection request: under review, tied to the project's request", () => {
    const draft = draftFromSiteMessage("فيلا 2 دهان نهائي جاهز للاستلام ir 121", context);
    expect(draft).toMatchObject({ villas: [2], activity: { code: "A041" }, status: "UNDER_REVIEW", requestCode: "IR-121", issues: [] });
  });

  it("English, and the activity by its code", () => {
    expect(draftFromSiteMessage("Villas 1-3: A032 done", context)).toMatchObject({ villas: [1, 2, 3], activity: { code: "A032" }, status: "COMPLETE", issues: [] });
  });

  it("the longer activity name wins over a name it contains («دهان نهائي» is not also «دهان»)", () => {
    expect(draftFromSiteMessage("ف 3 دهان نهائي خلصنا", context).activity).toEqual({ code: "A041", name: "دهان نهائي" });
  });

  it("NEGATIVE — ambiguous: two activities, or two statuses, leave the draft without one and say why", () => {
    const two = draftFromSiteMessage("فيلا 1 لياسة داخلية ولياسة خارجية مكتمل", context);
    expect(two.activity).toBeNull();
    expect(two.issues).toContain("SEVERAL_ACTIVITIES");
    expect(two.activityCandidates.map(item => item.code)).toEqual(["A031", "A032"]);
    const statuses = draftFromSiteMessage("فيلا 1 دهان جاري ومكتمل", context);
    expect(statuses.status).toBeNull();
    expect(statuses.issues).toContain("SEVERAL_STATUSES");
  });

  it("NEGATIVE — what the project does not have is named, not guessed: an unknown villa, an unknown request, no villa, no activity, no status", () => {
    const draft = draftFromSiteMessage("فيلا 99 و 2 دهان مكتمل IR-999", context);
    expect(draft).toMatchObject({ villas: [2], unknownVillas: [99], requestCode: null, unknownRequest: "IR-999" });
    expect(draft.issues).toEqual(expect.arrayContaining(["UNKNOWN_VILLA", "UNKNOWN_REQUEST"]));
    expect(draftFromSiteMessage("صباح الخير، العمل مستمر", context).issues).toEqual(["NO_VILLA", "NO_ACTIVITY", "NO_STATUS"]);
  });

  it("DUPLICATES: a villa named twice in one message is counted once (and said); the same message pasted twice has the same fingerprint, a different one does not", () => {
    const draft = draftFromSiteMessage("فيلا 12 و 12 دهان مكتمل", context);
    expect(draft.villas).toEqual([12]);
    expect(draft.issues).toContain("DUPLICATE_VILLA");
    const a = draftFromSiteMessage("فيلا 12   دهان مكتمل", context);
    const b = draftFromSiteMessage("فيلا ١٢ دهان مكتمل", context); // the same words with Arabic digits and other spacing
    const c = draftFromSiteMessage("فيلا 13 دهان مكتمل", context);
    expect(a.fingerprint).toBe(b.fingerprint);
    expect(a.fingerprint).not.toBe(c.fingerprint);
  });

  it("normalises the ways Arabic is typed (أ/إ/آ, ى, ة, tatweel, diacritics, Arabic digits)", () => {
    expect(normaliseMessage("انتـهى  إنجاز الفيلاَ ٣")).toBe("انتهي انجاز الفيلا 3");
  });

  it("the reply template says what was understood, to send by hand — no sending here", () => {
    const draft = draftFromSiteMessage("فيلا 2 دهان نهائي جاهز للاستلام IR-121", context);
    expect(replyTemplate(draft, "ar", "مشروع تجريبي")).toBe(["مشروع تجريبي — نرجو التأكيد قبل التسجيل:", "الفلل: 2", "النشاط: دهان نهائي (A041)", "الحالة: جاهز للاستلام", "طلب الفحص: IR-121", "ردّ بـ«مؤكد» أو أرسل التصحيح."].join("\n"));
  });
});
