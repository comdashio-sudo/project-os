// @vitest-environment jsdom
// #192: a refusal from the server is written under the field it is about, the typed values stay, the focus goes to that field; one that names no field
// shows once at the top of the form. Desktop (1280px) and phone (390px) widths both, since the message and the focus must not depend on the layout.
import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { CheckedForm, fieldForServerError } from "@/components/CheckedForm";

afterEach(() => cleanup());

const refusal = (code: string, field?: string) => ({ data: { code: "CONFLICT", field, projectError: { code, messages: { ar: "الرمز مستخدم", en: "That code is already used", ur: "کوڈ استعمال میں ہے" } } } });

function Harness({ error }: { error: unknown }) {
  const [code, setCode] = React.useState("PRJ-1");
  const [name, setName] = React.useState("Tower");
  return (
    <CheckedForm serverError={error} onSubmit={event => event.preventDefault()}>
      <label htmlFor="c">Code</label><input id="c" name="code" required value={code} onChange={event => setCode(event.target.value)} />
      <label htmlFor="n">Name</label><input id="n" name="name" required value={name} onChange={event => setName(event.target.value)} />
      <button type="submit">Save</button>
    </CheckedForm>
  );
}
const mount = (error: unknown, width: number) => {
  window.history.replaceState({}, "", "/?lang=en");
  Object.defineProperty(window, "innerWidth", { configurable: true, value: width });
  return render(<LanguageProvider><Harness error={error} /></LanguageProvider>);
};

describe.each([[1280, "desktop"], [390, "phone"]])("server error beside the field (%ipx %s)", width => {
  it("names the field by the code: message under it, focus there, typed values kept", async () => {
    const view = mount(null, width);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "My tower" } });
    await act(async () => { view.rerender(<LanguageProvider><Harness error={refusal("PROJECT_OS_PROJECT_CODE_EXISTS")} /></LanguageProvider>); });
    const code = screen.getByLabelText("Code") as HTMLInputElement;
    expect(code.getAttribute("aria-invalid")).toBe("true");
    expect(document.getElementById(code.getAttribute("aria-describedby")!.split(" ").pop()!)?.textContent).toBe("That code is already used");
    expect(document.activeElement).toBe(code);
    expect(code.value).toBe("PRJ-1");
    expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("My tower");
    expect(document.querySelector("[data-form-server-error]")).toBeNull();
  });

  it("names the field by the path the server sent; typing in the field clears its message", async () => {
    const view = mount(null, width);
    await act(async () => { view.rerender(<LanguageProvider><Harness error={refusal("PROJECT_OS_X", "project.name")} /></LanguageProvider>); });
    const name = screen.getByLabelText("Name") as HTMLInputElement;
    expect(name.getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(name);
    fireEvent.input(name, { target: { value: "Other" } });
    expect(name.getAttribute("aria-invalid")).toBeNull();
  });

  it("NEGATIVE: a refusal that names no field shows once at the top and marks no field", async () => {
    const view = mount(null, width);
    await act(async () => { view.rerender(<LanguageProvider><Harness error={refusal("PROJECT_OS_SOMETHING_ELSE")} /></LanguageProvider>); });
    expect(document.querySelectorAll("[data-form-server-error]")).toHaveLength(1);
    expect(document.querySelector("[aria-invalid=true]")).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain("That code is already used");
  });
});

describe("fieldForServerError", () => {
  it("finds nothing when the form has no such field", () => {
    const form = document.createElement("form");
    expect(fieldForServerError(form, refusal("PROJECT_OS_PROJECT_CODE_EXISTS"))).toBeNull();
  });
});
