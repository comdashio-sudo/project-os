// The phone screens (/m/…) and the setup wizard (/setup/…) carry :tenantId but are full-screen flows of their own: they are not framed.
// Q-73 (4): kept apart from ProductShell so the router can decide without loading the frame, which is its own chunk.
const UNFRAMED_ROOTS = new Set(["m", "setup"]);
export function isFramedPath(path: string): boolean {
  return !UNFRAMED_ROOTS.has(path.split("?")[0].split("/")[1] ?? "");
}
