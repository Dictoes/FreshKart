import { useEffect } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { supabase } from "@/lib/supabase/client";
import type { UserRole } from "@/lib/types";

export function AuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();

  useEffect(() => {
    let active = true;

    async function completeAuth() {
      const code = searchParams.get("code");
      let userId: string | null = null;

      if (code) {
        const { data, error } = await supabase.auth.exchangeCodeForSession(code);
        if (!error && data.user) {
          userId = data.user.id;
        }
      } else {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        userId = session?.user?.id ?? null;
      }

      if (!active) return;

      if (userId) {
        const profile = await refreshProfile(userId);
        const role = (profile?.role as UserRole) || "buyer";
        navigate(`/${role}`, { replace: true });
        return;
      }

      navigate("/login", { replace: true });
    }

    completeAuth();

    return () => {
      active = false;
    };
  }, [navigate, refreshProfile, searchParams]);

  return (
    <div className="min-h-screen bg-[#F5F6F8] flex items-center justify-center">
      <div className="flex items-center gap-2 text-sm font-semibold text-slate-600">
        <Loader2 className="w-4 h-4 animate-spin text-[#05A845]" />
        Completing FreshKart sign in...
      </div>
    </div>
  );
}
