// Q-56 (7): a tab opened before a new release asks for the page's code file under the OLD release's name, which the new release no longer has
// (every built file carries a hash of its content in its name), and the import fails. Q-56 reloaded the page once at that moment; Q-84 replaced the
// reload with a message the person acts on (below), because the reload threw away what they had typed.

const KEY = "dashio.release-reload";
const WINDOW_MS = 60_000;

/** The browsers' and the bundler's words for "the code file of this page could not be fetched" */
const CHUNK_FAILURE = /Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed|Unable to preload CSS|Loading (?:CSS )?chunk [\w-]+ failed|is not a valid JavaScript MIME type/i;

export function isChunkLoadError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { name, message } = error as { name?: unknown; message?: unknown };
  return name === "ChunkLoadError" || (typeof message === "string" && CHUNK_FAILURE.test(message));
}

/** Q-84 (the owner, 03-12: «an error appears, then goes, and the platform reloads»): the platform never reloads by itself any more. A tab opened before a
 *  new release that asks for a removed code file now says so and waits: the person reloads when they choose («حدّث الآن»), so nothing they typed
 *  is thrown away. This event carries that announcement to the notice (components/ReleaseNotice.tsx). */
export const RELEASE_EVENT = "dashio:new-release";

export function announceNewRelease(target: Pick<Window, "dispatchEvent"> = window) {
  target.dispatchEvent(new Event(RELEASE_EVENT));
}

/** The bundler announces a failed preload before the import fails: tell the person a new release is out. No reload, and the failure itself still
 *  reaches the page's boundary, which shows the same message with its code. */
export function installReleaseNotice(target: Pick<Window, "addEventListener" | "dispatchEvent"> = window) {
  target.addEventListener("vite:preloadError", () => announceNewRelease(target));
}
