import { NOT_ADMIN_ERR_MSG, UNAUTHED_ERR_MSG } from '@shared/const';
import { getProjectError, projectErrorMessages, type ProjectErrorCode } from "@shared/projectErrors";
import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { mfaGateRefusal } from "../mfa";
import { ZodError } from "zod";
import type { TrpcContext } from "./context";
import { isStatementTimeout, runWithDbContext, type DbContext } from "./database";
import { dbContextForUser } from "./requestContext";

// A schema rule whose message is a catalogue code gives that code; any other refused rule gives the generic "check the marked field" message.
export function zodIssueError(message: string): { code: ProjectErrorCode; messages: ReturnType<typeof getProjectError>["messages"] } {
  return Object.hasOwn(projectErrorMessages, message) ? getProjectError(message as ProjectErrorCode) : getProjectError("PROJECT_OS_INPUT_INVALID");
}

const t = initTRPC.context<TrpcContext>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    // A request the input schema refused says what was wrong, not "request failed": the first refused rule names the field, and a rule whose
    // message is a catalogue code says exactly what is wrong with it (for example a short name with a capital letter). Other rules are shown as
    // "check the field that is marked", never as the raw English of the schema.
    const issue = error.cause instanceof ZodError ? error.cause.issues[0] : undefined;
    const known = issue ? zodIssueError(issue.message) : getProjectError(error.message);
    // An unexpected failure inside a procedure says "server error", not "check your data": the person did nothing wrong.
    // Q-73 (7): a statement the database stopped at statement_timeout says so («took too long, try again»), not «server error»
    const projectError = isStatementTimeout(error.cause ?? error) ? getProjectError("PROJECT_OS_REQUEST_TIMEOUT") : error.code === "INTERNAL_SERVER_ERROR" && known.code === "PROJECT_OS_REQUEST_FAILED" ? getProjectError("PROJECT_OS_SERVER_ERROR") : known;
    const { stack: _internalStack, ...safeData } = shape.data;
    return {
      ...shape,
      message: projectError.messages.en,
      data: {
        ...safeData,
        projectError,
        ...(issue ? { field: issue.path.map(String).join(".") } : {}),
        // a refusal that names what was wrong item by item (e.g. which villa, which date) carries the list: codes and the villa or field they concern, never data from another tenant
        ...(Array.isArray((error.cause as { issues?: unknown } | undefined)?.issues) ? { issues: ((error.cause as unknown as { issues: Array<{ code: string; villa?: string; detail?: string }> }).issues).slice(0, 50).map(item => ({ code: String(item.code), ...(item.villa ? { villa: String(item.villa) } : {}), ...(item.detail ? { detail: String(item.detail).slice(0, 120) } : {}) })) } : {}),
      },
    };
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;

// The caller's companies are resolved once per context (a batched HTTP request shares one) and installed for everything the procedure does,
// so the database's row-level security sees them (server/_core/database.ts).
const contexts = new WeakMap<TrpcContext, Promise<DbContext>>();
const dbContextOf = (ctx: TrpcContext, user: NonNullable<TrpcContext["user"]>) => {
  let pending = contexts.get(ctx);
  if (!pending) { pending = dbContextForUser(user); contexts.set(ctx, pending); }
  return pending;
};

const requireUser = t.middleware(async opts => {
  const { ctx, next } = opts;

  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }
  const user = ctx.user;
  // Two-step verification: a platform owner or company administrator whose session has not passed the second step may do nothing but verify (the mfa router).
  const refusal = await mfaGateRefusal(user, ctx.mfaVerified, ctx.mfaDeferralSince ?? null);
  if (refusal) throw refusal;
  const context = await dbContextOf(ctx, user);

  return runWithDbContext(context, () => next({
    ctx: {
      ...ctx,
      user,
    },
  }));
});

export const protectedProcedure = t.procedure.use(requireUser);

/** Signed in, but NOT held back by the second-step gate: the mfa router's own procedures (status, enrol, verify) — they are how a session gets through it. */
export const mfaProcedure = t.procedure.use(t.middleware(async opts => {
  if (!opts.ctx.user) throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  const user = opts.ctx.user;
  return opts.next({ ctx: { ...opts.ctx, user } });
}));

export const adminProcedure = t.procedure.use(
  t.middleware(async opts => {
    const { ctx, next } = opts;

    if (!ctx.user || ctx.user.role !== 'admin') {
      throw new TRPCError({ code: "FORBIDDEN", message: NOT_ADMIN_ERR_MSG });
    }

    const user = ctx.user;
    const refusal = await mfaGateRefusal(user, ctx.mfaVerified, ctx.mfaDeferralSince ?? null);
    if (refusal) throw refusal;
    const context = await dbContextOf(ctx, user);
    return runWithDbContext(context, () => next({
      ctx: {
        ...ctx,
        user,
      },
    }));
  }),
);
