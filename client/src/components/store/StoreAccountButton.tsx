import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ds";
import { startLogin } from "@/const";
import { Link } from "wouter";
import React from "react";

// One account button for every store header (the store and each product page), so both read the same. Live check 2026-12-24: the product page painted
// «تسجيل الدخول» while the sign-in state was still loading and then switched to «مساحة عملي», so the same visitor saw two different headers. While it
// loads, the button keeps its place and shows nothing; it then shows the one label that is true.
export function StoreAccountButton({ myWorkspace, signIn }: { myWorkspace: string; signIn: string }) {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <span className="sl-btn sl-btn-ghost" data-cta="account-loading" aria-hidden="true" style={{ visibility: "hidden" }}>{signIn}</span>;
  return isAuthenticated
    ? <Link href="/workspace" className="sl-btn sl-btn-ghost" data-cta="my-workspace">{myWorkspace}</Link>
    : <Button variant="secondary" data-cta="sign-in" onClick={() => startLogin()}>{signIn}</Button>;
}
