// @vitest-environment jsdom
import React from "react";
import { Suspense } from "react";
import { act, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SCENE_FILES, hasScene, loadScene, useScene } from "./registry";
import { ALL_SCENES } from "./allScenes";
import { LanguageProvider } from "@/contexts/LanguageContext";

// live 2026-12-25 after #986: every offer page carried all seven working scenes (its code 54 KB instead of 20); now each page loads its own
function Page({ id }: { id: string }) {
  const Scene = useScene(id);
  return <div data-testid="page">{Scene ? <Scene /> : "no scene"}</div>;
}

describe("an offer page loads its own working scene and no other", () => {
  it("knows the same seven scenes the drawing registers, each with its file for the drawn page", () => {
    expect(Object.keys(SCENE_FILES).sort()).toEqual(Object.keys(ALL_SCENES).sort());
    for (const [id, file] of Object.entries(SCENE_FILES)) {
      expect(hasScene(id)).toBe(true);
      expect(file).toMatch(/^src\/components\/store\/scenes\/[A-Za-z]+Scene\.tsx$/);
    }
    expect(hasScene("INVEST")).toBe(false);
    expect(hasScene(undefined)).toBe(false);
  });

  it("waits whole for its scene (the route's skeleton, or the drawing, stays meanwhile) and then shows it", async () => {
    render(<LanguageProvider><Suspense fallback={<p>waiting</p>}><Page id="MENU_PROFIT" /></Suspense></LanguageProvider>);
    expect(screen.getByText("waiting")).toBeTruthy();
    await act(async () => { await loadScene("MENU_PROFIT"); });
    expect(await screen.findByTestId("page")).toBeTruthy();
    expect(screen.queryByText("no scene")).toBeNull();
  });

  it("an offer without a scene does not wait at all", () => {
    render(<Suspense fallback={<p>waiting</p>}><Page id="INVEST" /></Suspense>);
    expect(screen.getByText("no scene")).toBeTruthy();
  });

  it("the same file is asked for once, however many times the page asks", () => {
    expect(loadScene("SHOP_STOCK")).toBe(loadScene("SHOP_STOCK"));
  });
});
