import type { Express } from "express";
import { getUserByOpenId, isEligibleToSignIn, markPasswordChosen, passwordChangeRequired, retireTemporaryPassword, upsertUser } from "../../db";
import { adminUserProvider } from "./supabaseAdmin";
import { ENV } from "../env";
import { sdk } from "../sdk";
import { createDbAttemptLimiter } from "./attemptRepository";
import { createEmailCodeService, openIdForEmail } from "./emailCode";
import { sessionStore } from "../sessionStore";
import { googleConfigFromEnvironment, googleKeys, registerAuthRoutes } from "./routes";
import { createSupabaseCodeProvider, supabaseAuthConfigFromEnv } from "./supabaseAuth";
import { logWarn } from "../logger";

export function registerDefaultAuthRoutes(app: Express) {
  const supabase = supabaseAuthConfigFromEnv();
  if (!supabase) logWarn("auth.supabase_not_configured", { note: "SUPABASE_URL or SUPABASE_ANON_KEY is not set: e-mail sign-in codes cannot be sent" });
  const googleConfig = googleConfigFromEnvironment();
  registerAuthRoutes(app, {
    emailCodes: createEmailCodeService({ provider: supabase ? createSupabaseCodeProvider(supabase) : null, attempts: createDbAttemptLimiter(), ttlSeconds: ENV.authCodeTtlSeconds }),
    google: googleConfig ? { config: googleConfig, keys: googleKeys() } : null,
    secret: ENV.cookieSecret,
    isEligible: (email, options) => isEligibleToSignIn(email, options),
    upsertUser: user => upsertUser(user),
    passwordChangeRequired: email => passwordChangeRequired(email),
    markPasswordChosen: email => markPasswordChosen(email),
    endSessions: async email => { const user = await getUserByOpenId(openIdForEmail(email)); if (user) await sessionStore.revokeAllForUser(user.id); },
    retireTemporaryPassword: email => retireTemporaryPassword(email, adminUserProvider()),
    createSessionToken: (openId, options) => sdk.issueSession(openId, { name: options.name, expiresInMs: options.expiresInMs }),
  });
}
