import { useWorkspaceMember } from "@/hooks/useWorkspaceMember";
import { useEffect } from "react";
import { useLocation } from "wouter";

/** Beside the store at the site's root (owner, 2026-12-27: «لا اريد للي داخل المنصة ان يروا المتجر ابداً»): a member of a company workspace who opens the
 *  root goes to /workspace, replacing the root in the history so «back» does not return to the store. A signed-out visitor, a buyer with an account and no
 *  company, and the platform owner stay on the store. It draws nothing, so the store's first paint is untouched, and waits on no request of its own: the
 *  membership comes from the reads the app already makes once a session is known (hooks/useWorkspaceMember.ts). */
export function MembersToWorkspace() {
  const member = useWorkspaceMember();
  const [, navigate] = useLocation();
  useEffect(() => { if (member) navigate("/workspace", { replace: true }); }, [member, navigate]);
  return null;
}
