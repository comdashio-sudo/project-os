/** @vitest-environment jsdom */
// Q-95: paste → draft → review: the screen shows what it understood, opens the progress screen with those values (the save stays there), warns on what
// is ambiguous or unknown, says when the same message is pasted again, and copies a reply to send by hand — it calls no sending API.
import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const context = { projectName: "مشروع تجريبي", villas: [1, 2, 3, 12, 13], activities: [{ code: "A031", name: "لياسة داخلية", nameEn: "Internal plaster" }, { code: "A032", name: "لياسة خارجية", nameEn: "External plaster" }], requests: ["IR-121"] };
vi.mock("@/lib/trpc", () => ({ trpc: { pmc: { siteMessageContext: { useQuery: () => ({ data: context }) } } } }));
vi.mock("wouter", () => ({ Link: ({ href, children, onClick, ...rest }: { href: string; children: React.ReactNode; onClick?: () => void }) => <a href={href} onClick={event => { event.preventDefault(); onClick?.(); }} {...rest}>{children}</a> }));

import { SiteMessageDraftCard } from "./SiteMessageDraftCard";

const paste = (value: string) => fireEvent.change(screen.getByLabelText("نص الرسالة"), { target: { value } });
const q = (selector: string) => document.querySelector(selector);

describe("SiteMessageDraftCard", () => {
  const writeText = vi.fn(async () => undefined);
  beforeEach(() => { writeText.mockClear(); Object.assign(navigator, { clipboard: { writeText } }); });
  afterEach(cleanup);

  it("drafts villas, activity and status, and opens the progress screen with them — nothing is saved here", () => {
    render(<SiteMessageDraftCard tenantId="t" projectId="p" language="ar" />);
    paste("تم الانتهاء من اللياسة الداخلية في الفلل ١٢ و١٣");
    expect(q("[data-draft-villas]")!.textContent).toBe("12، 13");
    expect(q("[data-draft-activity]")!.textContent).toBe("لياسة داخلية (A031)");
    expect(q("[data-draft-status]")!.textContent).toBe("مكتمل");
    expect(q("[data-draft-open]")!.getAttribute("href")).toBe("/m/t/p/progress?villa=12,13&activity=A031&status=COMPLETE");
    expect(q("[data-draft-issues]")).toBeNull();
  });

  it("copies the reply template to send by hand", () => {
    render(<SiteMessageDraftCard tenantId="t" projectId="p" language="ar" />);
    paste("فيلا 2 لياسة خارجية جاهز للاستلام IR-121");
    fireEvent.click(q("[data-draft-copy]")!);
    expect(writeText).toHaveBeenCalledTimes(1);
    expect((writeText.mock.calls[0] as unknown as [string])[0]).toContain("طلب الفحص: IR-121");
    expect(screen.getByText("نُسخ. أرسله بنفسك من واتساب.")).toBeTruthy();
    // ready for inspection goes to QC, not to a progress save
    expect(q("[data-draft-open]")).toBeNull();
    expect(q("[data-draft-qc]")!.getAttribute("href")).toBe("/m/t/p/qc");
  });

  it("NEGATIVE — ambiguous or unknown: no way to open the progress screen, and every reason is listed", () => {
    render(<SiteMessageDraftCard tenantId="t" projectId="p" language="ar" />);
    paste("فيلا 99 لياسة داخلية ولياسة خارجية مكتمل");
    expect(q("[data-draft-open]")).toBeNull();
    expect(q('[data-draft-issue="SEVERAL_ACTIVITIES"]')!.textContent).toContain("A031، A032");
    expect(q('[data-draft-issue="UNKNOWN_VILLA"]')!.textContent).toContain("99");
  });

  it("DUPLICATE: the same message pasted again in the session is flagged", () => {
    render(<SiteMessageDraftCard tenantId="t" projectId="p" language="ar" />);
    paste("فيلا 12 لياسة داخلية مكتمل");
    expect(q("[data-draft-duplicate]")).toBeNull();
    fireEvent.click(q("[data-draft-open]")!);
    paste("");
    paste("فيلا ١٢  لياسة داخلية مكتمل");
    expect(q("[data-draft-duplicate]")!.textContent).toBe("لُصقت هذه الرسالة من قبل في هذه الجلسة.");
  });
});
