/** @vitest-environment jsdom */
import { describe, expect, it, vi } from "vitest";
import { RELEASE_EVENT, announceNewRelease, installReleaseNotice, isChunkLoadError } from "./chunkReload";

// Q-56 (7): which failures are «the page's code file is gone», and the one-reload-a-minute guard.

describe("isChunkLoadError", () => {
  it("knows the browsers' words for a code file that could not be fetched", () => {
    expect(isChunkLoadError(new TypeError("Failed to fetch dynamically imported module: https://x/assets/A-1.js"))).toBe(true); // Chrome
    expect(isChunkLoadError(new TypeError("error loading dynamically imported module"))).toBe(true); // Firefox
    expect(isChunkLoadError(new TypeError("Importing a module script failed."))).toBe(true); // Safari
    expect(isChunkLoadError(Object.assign(new Error("x"), { name: "ChunkLoadError" }))).toBe(true);
  });
  it("NEGATIVE: an ordinary render error is not one", () => {
    expect(isChunkLoadError(new TypeError("Cannot read properties of undefined (reading 'map')"))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
    expect(isChunkLoadError("Failed to fetch dynamically imported module")).toBe(false);
  });
});

// Q-84 (the owner, 03-12): Q-56's one-reload-a-minute is superseded — the platform never reloads by itself; a failed preload announces the release.
describe("installReleaseNotice (Q-84)", () => {
  it("a failed preload announces the new release and never reloads the page", () => {
    const target = new EventTarget() as unknown as Window;
    const reload = vi.fn();
    Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, reload } });
    let announced = 0; target.addEventListener(RELEASE_EVENT, () => { announced += 1; });
    installReleaseNotice(target);
    const event = new Event("vite:preloadError", { cancelable: true });
    target.dispatchEvent(event);
    expect(announced).toBe(1);
    expect(reload).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false); // the failure still reaches the page's boundary, which shows the same message with its code
  });
  it("announceNewRelease dispatches the event the notice listens to", () => {
    const target = new EventTarget() as unknown as Window; let seen = false;
    target.addEventListener(RELEASE_EVENT, () => { seen = true; });
    announceNewRelease(target);
    expect(seen).toBe(true);
  });
});
