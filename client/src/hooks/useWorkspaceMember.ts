import { useAuth } from "@/_core/hooks/useAuth";
import { projectErrorCode } from "@/lib/errorCode";
import { isWorkspaceMember } from "@/lib/platformHome";
import { trpc } from "@/lib/trpc";

const MFA_REQUIRED = "PROJECT_OS_MFA_REQUIRED";
const quiet = { retry: false, refetchOnWindowFocus: false, staleTime: 30_000 } as const;

/** Whether the person is a member of a company workspace (lib/platformHome.ts): true, false, or null while it is not known yet.
 *  It reads nothing new: who-am-I, the person's companies and the two-step status are the reads lib/startupReads.ts already asks as soon as a session is
 *  known, so here they come from the cache (or the request in flight). A signed-out visitor asks nothing beyond who-am-I; the platform owner keeps the store.
 *  A company administrator whose session has not passed the second step is refused the company list; the two-step status then says whether an active
 *  membership requires it (companyRequired), which is the membership itself. Any other failure reads as «not a member», so a buyer keeps the store. */
export function useWorkspaceMember(): boolean | null {
  const { user, loading, settled } = useAuth();
  const candidate = Boolean(user) && user?.role !== "admin";
  const tenants = trpc.tenant.mine.useQuery(undefined, { ...quiet, enabled: candidate });
  const error = tenants.error as unknown as { message?: string } | null;
  const gated = Boolean(error) && (projectErrorCode(error) === MFA_REQUIRED || error?.message === MFA_REQUIRED);
  const mfa = trpc.mfa.status.useQuery(undefined, { ...quiet, enabled: candidate && gated });
  if (!settled || loading) return null;
  if (!candidate) return false;
  if (tenants.data) return isWorkspaceMember(user, tenants.data);
  if (gated) return mfa.data ? Boolean(mfa.data.companyRequired) : mfa.isError ? false : null;
  return tenants.isError ? false : null;
}
