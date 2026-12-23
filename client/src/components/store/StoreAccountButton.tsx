import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ds";
import { signedOut, startLogin } from "@/const";
import { Link } from "wouter";
import React from "react";

// One account button for every store header (the store and each product page), so both read the same. Live check 2026-12-24: the product page painted
// «تسجيل الدخول» and then switched to «مساحة عملي» for a signed-in visitor, because the copy drawn at build time cannot know who is signed in. Until the
// sign-in state has been asked and answered (always so in the drawn copy) the slot shows nothing, and keeps the room of the sign-in button, which is what a
// visitor (nearly every buyer) then sees, so nothing beside it moves. The two labels are not both reserved: «My workspace» is wider, and at 390 px in English
// the two together pushed the header past the screen's edge (CI screenshots, 2026-12-24).
export function StoreAccountButton({ myWorkspace, signIn }: { myWorkspace: string; signIn: string }) {
  const { isAuthenticated, loading, settled } = useAuth();
  const known = settled && !loading;
  const ghost = (label: string, key: string) => <span key={key} className="sl-btn sl-btn-ghost" aria-hidden="true" style={{ gridArea: "1 / 1", visibility: "hidden" }}>{label}</span>;
  const shown = !known
    ? null
    : isAuthenticated
      ? <Link key="workspace" href="/workspace" className="sl-btn sl-btn-ghost" data-cta="my-workspace">{myWorkspace}</Link>
      : <Button key="sign-in" variant="secondary" data-cta="sign-in" {...signedOut()} onClick={() => startLogin()}>{signIn}</Button>;
  if (shown) return shown;
  return <span data-cta="account-loading" style={{ display: "inline-grid" }}>{ghost(signIn, "ghost-sign-in")}</span>;
}
