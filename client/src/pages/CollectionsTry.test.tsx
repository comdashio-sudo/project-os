/** @vitest-environment jsdom */
import { existsSync } from "node:fs";
import React from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { DASHIO_TOOLS } from "@shared/storeCatalog";
import CollectionsTry, { COLLECTIONS_TOOL } from "./CollectionsTry";

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it("hands /collections/try to the browser agent, with no form of its own that could read a sheet", () => {
  const replace = vi.fn(); vi.stubGlobal("location", { ...window.location, replace });
  const { container } = render(<CollectionsTry />);
  expect(replace).toHaveBeenCalledWith(COLLECTIONS_TOOL); expect(container.innerHTML).toBe("");
  expect(existsSync(`client/public${COLLECTIONS_TOOL}`)).toBe(true);
  expect(DASHIO_TOOLS.find(tool => tool.id === "COLLECTIONS")).toMatchObject({ screenPath: "/collections/try", examplePath: COLLECTIONS_TOOL });
});
