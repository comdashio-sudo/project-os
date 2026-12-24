import { useEffect, useState } from "react";

/**
 * The current time, updated every `everyMs` while the page is visible. A hidden tab stops the timer (no wake-ups, no battery) and the clock jumps to the real time
 * the moment the tab is shown again. Only for what the page SHOWS: whether a trial is still open is decided by the server, by its own clock, on every request.
 */
export function useNow(everyMs = 1000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    let timer: number | undefined;
    const start = () => { if (timer === undefined) timer = window.setInterval(() => setNow(Date.now()), everyMs); };
    const stop = () => { if (timer !== undefined) { window.clearInterval(timer); timer = undefined; } };
    const onVisibility = () => { if (document.visibilityState === "hidden") stop(); else { setNow(Date.now()); start(); } };
    if (document.visibilityState !== "hidden") start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => { stop(); document.removeEventListener("visibilitychange", onVisibility); };
  }, [everyMs]);
  return now;
}
