// طبقي (TABAQI), the calorie diary for Saudi food (owner, 2027-01-02: «موافق» to selling it at 49 SAR once, no renewal). The app is one page,
// dashio/tabaqi/sell/index.html, kept in server/assets/tabaqi: it has no server, no AI and no account of its own, and the diary stays in the buyer's browser.
// It is never a public file: GET /tabaqi/app hands it only to a signed-in buyer whose purchase the server recorded (server/productTrials.ts), with
// no-store and noindex, and sends anyone else to sign in or to the product page (/tabaqi). The address stays the same for good, because the diary
// lives in the browser under it and on an iPhone the home-screen app keeps its own storage.
import type { Request, Response } from "express";
import { parse as parseCookieHeader } from "cookie";
import { sdk } from "./_core/sdk";
import { deferralSince, MFA_DEFERRAL_COOKIE } from "./_core/mfaDeferral";
import { logError } from "./_core/logger";
import { mfaGateRefusal } from "./mfa";
import { getToolAccess } from "./productTrials";
import { TABAQI_APP_PATH, TABAQI_PAGE_PATH, TABAQI_PERMISSIONS_POLICY, tabaqiPage } from "./tabaqiPage";

type Gate = { signedIn: (req: Request) => Promise<{ id: number } | null>; paid: (userId: number) => Promise<boolean> };
const liveGate: Gate = {
  signedIn: async req => {
    try {
      const { user, mfaVerified } = await sdk.authenticateSession(req);
      if (await mfaGateRefusal(user, mfaVerified, await deferralSince(parseCookieHeader(req.headers.cookie ?? "")[MFA_DEFERRAL_COOKIE], user.id))) return null;
      return user;
    } catch { return null; }
  },
  paid: async userId => (await getToolAccess(userId, "TABAQI")).state === "paid",
};

/** GET /tabaqi/app: the app for its buyer; sign in first otherwise; a signed-in visitor who has not bought it goes to the product page. */
export function tabaqiAppHandler(gate: Gate = liveGate, page: () => { html: string; policy: string } = tabaqiPage) {
  return async (req: Request, res: Response) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
    const user = await gate.signedIn(req);
    if (!user) return res.redirect(303, `/login?next=${encodeURIComponent(TABAQI_APP_PATH)}`);
    let paid = false;
    try { paid = await gate.paid(user.id); } catch (error) { logError("tabaqi.access_read_failed", error, { userId: user.id }); return res.status(503).type("text/plain; charset=utf-8").send("تعذّر التحقق من شرائك الآن. حاول بعد قليل."); }
    if (!paid) return res.redirect(303, `${TABAQI_PAGE_PATH}?not-bought=1#buy`);
    const { html, policy } = page();
    res.setHeader("Content-Security-Policy", policy);
    res.setHeader("Permissions-Policy", TABAQI_PERMISSIONS_POLICY);
    return res.status(200).type("text/html; charset=utf-8").send(html);
  };
}
