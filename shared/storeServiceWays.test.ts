import { describe, expect, it } from "vitest";
import { AUTO_SERVICE, SERVICE_WAYS, wayTool } from "./storeServiceWays";
import { DASHIO_TOOLS, ownFileOpen } from "./storeCatalog";
import { serviceById } from "./storeServices";

describe("the ways to get a service", () => {
  it("name a real service and a real tool, in its true state", () => {
    expect(serviceById(AUTO_SERVICE)).not.toBeNull();
    for (const [service, way] of Object.entries(SERVICE_WAYS)) {
      expect(serviceById(service), service).not.toBeNull();
      if (!way.tool) { expect(way.auto, service).toBeTruthy(); continue; } // its tool was taken off the store (STORE_REMOVED)
      expect(DASHIO_TOOLS.some(tool => tool.id === way.tool), way.tool).toBe(true);
      expect(wayTool(way.tool).own).toBe(ownFileOpen(way.tool));
    }
  });
  it("write no price and no figure of their own", () => {
    for (const way of Object.values(SERVICE_WAYS)) for (const text of Object.values(way.auto ?? {})) expect(text).not.toMatch(/\d|ريال|SAR|مجان|free/i);
  });
});
