import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ds";
import { startLogin } from "@/const";
import { Link } from "wouter";
import React from "react";

// One account button for every store header (the store and each product page), so both read the same. Live check 2026-12-24: the product page painted
// «تسجيل الدخول» and then switched to «مساحة عملي» for a signed-in visitor, because the copy drawn at build time cannot know who is signed in. Until the
// sign-in state has been asked and answered (always so in the drawn copy) the slot shows nothing. The slot holds both labels in one grid cell, the one
// not shown invisible, so it is as wide as the wider label in every state and nothing beside it moves when the label appears.
export function StoreAccountButton({ myWorkspace, signIn }: { myWorkspace: string; signIn: string }) {
  const { isAuthenticated, loading, settled } = useAuth();
  const known = settled && !loading;
  const ghost = (label: string, key: string) => <span key={key} className="sl-btn sl-btn-ghost" aria-hidden="true" style={{ gridArea: "1 / 1", visibility: "hidden" }}>{label}</span>;
  const shown = !known
    ? null
    : isAuthenticated
      ? <Link key="workspace" href="/workspace" className="sl-btn sl-btn-ghost" data-cta="my-workspace" style={{ gridArea: "1 / 1" }}>{myWorkspace}</Link>
      : <Button key="sign-in" variant="secondary" data-cta="sign-in" style={{ gridArea: "1 / 1" }} onClick={() => startLogin()}>{signIn}</Button>;
  return (
    <span data-cta={known ? undefined : "account-loading"} style={{ display: "inline-grid" }}>
      {known && isAuthenticated ? null : ghost(myWorkspace, "ghost-workspace")}
      {known && !isAuthenticated ? null : ghost(signIn, "ghost-sign-in")}
      {shown}
    </span>
  );
}
