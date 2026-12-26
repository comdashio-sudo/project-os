// @vitest-environment jsdom
import { render } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { FIRST_PAINT_ID, useDropFirstPaint } from "./firstPaint";

function Page() { useDropFirstPaint(); return <p>live</p>; }

describe("the store page drawn at build time", () => {
  afterEach(() => { document.body.innerHTML = ""; });
  it("is taken away once the live page has drawn itself, and nothing else is touched", () => {
    document.body.innerHTML = `<div id="other">keep</div><div id="${FIRST_PAINT_ID}">drawn</div>`;
    render(<Page />);
    expect(document.getElementById(FIRST_PAINT_ID)).toBeNull();
    expect(document.getElementById("other")?.textContent).toBe("keep");
  });
  it("does nothing on a page that was not drawn (a visit inside the app)", () => {
    expect(() => render(<Page />)).not.toThrow();
  });
});

// Live, 2026-12-26 (strained phone): a name typed in the drawn page's request form at 1.3 s was gone when the live page took over at 3.4 s.
function Form() {
  const [name, setName] = React.useState("");
  const [note, setNote] = React.useState("");
  return <div data-lead-form="ZERO_DATA_ENTRY"><input value={name} onChange={e => setName(e.target.value)} /><input name="website" defaultValue="" /><textarea value={note} onChange={e => setNote(e.target.value)} /><output>{name}|{note}</output></div>;
}
function LivePage() { useDropFirstPaint(); return <Form />; }

describe("what the visitor typed before the live page took over", () => {
  afterEach(() => { document.body.innerHTML = ""; });
  it("is carried into the live form, into the live page's own state, and the focus stays in the field", () => {
    document.body.innerHTML = `<div id="${FIRST_PAINT_ID}"><div data-lead-form="ZERO_DATA_ENTRY"><input value="" /><input name="website" value="" /><textarea></textarea></div></div>`;
    const drawn = document.getElementById(FIRST_PAINT_ID)!;
    const [name] = Array.from(drawn.querySelectorAll("input")) as HTMLInputElement[];
    name.value = "أحمد"; name.focus();
    (drawn.querySelector("textarea") as HTMLTextAreaElement).value = "فواتير ديسمبر";
    const { container } = render(<LivePage />);
    expect(document.getElementById(FIRST_PAINT_ID)).toBeNull();
    expect((container.querySelector("input") as HTMLInputElement).value).toBe("أحمد");
    expect(container.querySelector("output")?.textContent).toBe("أحمد|فواتير ديسمبر");
    expect(document.activeElement).toBe(container.querySelector("input"));
  });
  it("NEGATIVE: never fills the bot field, never another form, never over what the live field already holds", () => {
    document.body.innerHTML = `<div id="${FIRST_PAINT_ID}"><div data-lead-form="ZERO_DATA_ENTRY"><input value="" /><input name="website" value="" /></div><div data-lead-form="OTHER"><input value="" /></div></div>`;
    const drawn = document.getElementById(FIRST_PAINT_ID)!;
    (drawn.querySelector('input[name="website"]') as HTMLInputElement).value = "spam";
    (drawn.querySelector('[data-lead-form="OTHER"] input') as HTMLInputElement).value = "x";
    const { container } = render(<LivePage />);
    expect((container.querySelector('input[name="website"]') as HTMLInputElement).value).toBe("");
    expect((container.querySelector("input") as HTMLInputElement).value).toBe("");
  });
});
