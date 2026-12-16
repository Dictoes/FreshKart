import { Navigate, Outlet } from "react-router-dom";
import { Loader2, ShoppingBag } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ROLE_HOME, useAuth } from "@/components/AuthProvider";
import type { UserRole } from "@/lib/types";

export function ProtectedRoute({ allowedRoles }: { allowedRoles: UserRole[] }) {
  const { user, profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F6F8] flex flex-col items-center justify-center gap-3 text-slate-600">
        <span className="w-11 h-11 rounded-xl bg-[#05A845] text-white flex items-center justify-center shadow-sm">
          <ShoppingBag className="w-6 h-6" />
        </span>
        <div className="flex items-center gap-2 text-xs font-bold">
          <Loader2 className="w-4 h-4 animate-spin text-[#05A845]" />
          Loading FreshKart portal...
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(profile.role)) {
    return <Navigate to={ROLE_HOME[profile.role] || "/"} replace />;
  }

  return (
    <AppShell profile={profile}>
      <Outlet />
    </AppShell>
  );
}
