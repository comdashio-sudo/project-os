import { useAuth } from "@/_core/hooks/useAuth";
import { DashboardLayoutSkeleton } from "@/components/DashboardLayoutSkeleton";
import { startLogin } from "@/const";
import { Suspense, lazy, useEffect } from "react";

// Q-73 (4): the two-step gate is its own chunk, fetched once a session exists (the sign-in screen never needs it)
const MfaGate = lazy(() => import("@/components/MfaGate").then(m => ({ default: m.MfaGate })));

export default function RequireAuth({ children }: { children: React.ReactNode }) {
  const { loading, user } = useAuth();

  useEffect(() => {
    if (!loading && !user) startLogin();
  }, [loading, user]);

  if (loading || !user) return <DashboardLayoutSkeleton />;
  return <Suspense fallback={<DashboardLayoutSkeleton />}><MfaGate>{children}</MfaGate></Suspense>;
}
