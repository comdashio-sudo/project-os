/** @vitest-environment jsdom */
import { existsSync } from "node:fs";
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { LANGUAGE_STORAGE_KEY } from "@/lib/language";
import { DASHIO_TOOLS } from "@shared/storeCatalog";
import CollectionsTry, { COLLECTIONS_TOOL } from "./CollectionsTry";

afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); });
it("hands /collections/try to the browser agent, with no form of its own that could read a sheet", () => {
  const replace = vi.fn(); vi.stubGlobal("location", { ...window.location, replace });
  const { container } = render(<LanguageProvider><CollectionsTry /></LanguageProvider>);
  expect(replace).toHaveBeenCalledWith(COLLECTIONS_TOOL); expect(container.innerHTML).toBe("");
  expect(existsSync(`client/public${COLLECTIONS_TOOL}`)).toBe(true);
  expect(DASHIO_TOOLS.find(tool => tool.id === "COLLECTIONS")).toMatchObject({ screenPath: "/collections/try", examplePath: COLLECTIONS_TOOL });
});
it("keeps the reader's language: the tool speaks Arabic and English, and an Urdu reader gets its English", () => {
  for (const language of ["en", "ur"]) {
    const replace = vi.fn(); vi.stubGlobal("location", { ...window.location, replace }); localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    render(<LanguageProvider><CollectionsTry /></LanguageProvider>);
    expect(replace).toHaveBeenLastCalledWith(`${COLLECTIONS_TOOL}?lang=en`); cleanup(); vi.unstubAllGlobals();
  }
});
