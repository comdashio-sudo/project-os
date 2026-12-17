import { describe, expect, it } from "vitest";
import { trpcRateLimitBody } from "./apiRateLimit";

describe("tRPC rate-limit responses", () => {
  it("retains HTTP 429 in the response body when the route cannot be decoded", () => {
    expect(trpcRateLimitBody({ path: "/api/trpc/%", query: {} })).toMatchObject({
      error: { json: { data: { httpStatus: 429 } } },
    });
  });

  it("returns one error per procedure for an encoded batch", () => {
    expect(trpcRateLimitBody({ path: "/api/trpc/project.read%2Cproject.list", query: { batch: "1" } })).toMatchObject([
      { error: { json: { data: { path: "project.read", httpStatus: 429 } } } },
      { error: { json: { data: { path: "project.list", httpStatus: 429 } } } },
    ]);
  });
});
