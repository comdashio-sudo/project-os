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
