// @vitest-environment jsdom
import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChoosePasswordForm } from "./ChoosePasswordForm";

vi.mock("@/contexts/LanguageContext", () => ({ useLanguage: () => ({ isArabic: false, language: "en", isRtl: false, setLanguage: vi.fn() }) }));

// Q-79: the first sign-in with a temporary password. Synthetic address and passwords.
const assign = vi.fn();
const fetchMock = vi.fn();
beforeEach(() => {
  assign.mockReset(); fetchMock.mockReset();
  Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, assign } });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const fill = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = () => fireEvent.click(screen.getByRole("button", { name: /Save and continue/ }));
const form = () => render(<ChoosePasswordForm email="a@example.test" temporaryPassword="Kf7m-Qx2P-vN8c-Rt4w" next="/projects" language="en" />);

describe("ChoosePasswordForm (Q-79)", () => {
  it("POSITIVE: the new password goes to the server with the temporary one, and the page moves on only after the server says yes", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    form();
    fill(/^New password/, "my own new password"); fill(/^Type it again/, "my own new password"); press();
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/projects"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe("/api/auth/password/change-temporary");
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ email: "a@example.test", password: "Kf7m-Qx2P-vN8c-Rt4w", newPassword: "my own new password" });
  });

  it("NEGATIVE: a short password, two that differ and the temporary one again are each said beside the field, and nothing is sent", async () => {
    form();
    fill(/^New password/, "short"); fill(/^Type it again/, "short"); press();
    expect(await screen.findByText("The password must be at least 8 characters.")).toBeTruthy();
    fill(/^New password/, "my own new password"); fill(/^Type it again/, "another one entirely"); press();
    expect(await screen.findByText("The two passwords are not the same.")).toBeTruthy();
    fill(/^New password/, "Kf7m-Qx2P-vN8c-Rt4w"); fill(/^Type it again/, "Kf7m-Qx2P-vN8c-Rt4w"); press();
    expect(await screen.findByText("Choose a password different from the temporary one.")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(assign).not.toHaveBeenCalled();
  });

  it("NEGATIVE: when the server refuses, the page stays and says so (no sign-in)", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ code: "PROJECT_OS_AUTH_CREDENTIALS_INVALID" }), { status: 401 }));
    form();
    fill(/^New password/, "my own new password"); fill(/^Type it again/, "my own new password"); press();
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(assign).not.toHaveBeenCalled();
  });
});
