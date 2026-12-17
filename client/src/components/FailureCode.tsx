// Q-68: the one way an error screen shows its short code (R-XXXXX, from failureCode in RouteBoundary). The same code is sent to the server
// (reportRenderFailure → diagnostics.renderFailed), so «I saw R-7KQ2M» finds the line in the log. `data-failure-code` is what the route sweep
// in CI (tests/ui/clickSweep.mjs) looks for: any element carrying it on a page is a failure.
import React from "react";

export function FailureCode({ label, code, className = "mt-2 text-xs" }: { label: string; code: string; className?: string }) {
  return <p className={className}>{label} <bdi dir="ltr" data-failure-code="" className="font-mono font-semibold">{code}</bdi></p>;
}
