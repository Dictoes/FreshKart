import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, ShoppingBag, Tag } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { supabase } from "@/lib/supabase/client";
import { FarmerMascot, type FarmerMascotMood } from "@/components/FarmerMascot";
import {
  GrabBatchChecklistIcon,
  GrabFarmStallIcon,
  GrabHarvestBasketIcon,
  GrabRiderVehicleIcon,
} from "@/components/GrabIcons";
import type { UserRole } from "@/lib/types";

const DEMO_ACCOUNTS: {
  role: UserRole;
  label: string;
  email: string;
  sub: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    role: "buyer",
    label: "Buyer",
    email: "buyer@freshkart.ph",
    sub: "CIT-U Student / Vendor",
    Icon: GrabHarvestBasketIcon,
  },
  {
    role: "farmer",
    label: "Farmer",
    email: "farmer@freshkart.ph",
    sub: "Mang Kanor Dalaguete",
    Icon: GrabFarmStallIcon,
  },
  {
    role: "rider",
    label: "Rider",
    email: "rider@freshkart.ph",
    sub: "Carlo Reyes Cebu",
    Icon: GrabRiderVehicleIcon,
  },
  {
    role: "admin",
    label: "Admin",
    email: "admin@freshkart.ph",
    sub: "Ops Admin",
    Icon: GrabBatchChecklistIcon,
  },
];

export function LoginPage() {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [focusField, setFocusField] = useState<"none" | "email" | "password">("none");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mascotMood: FarmerMascotMood = loading
    ? "cheer"
    : focusField === "password"
      ? "password"
      : focusField === "email"
        ? "typing"
        : error
          ? "error"
          : "idle";

  const mascotSpeech =
    mascotMood === "cheer"
      ? "Heading to the farm!"
      : mascotMood === "password"
        ? "Not peeking—your secret is safe!"
        : mascotMood === "typing"
          ? "Ready for fresh Cebu harvest?"
          : mascotMood === "error"
            ? "Oops, check your details!"
            : "Maayong adlaw! Use FRESH50";

  async function signInAndRoute(targetEmail: string, targetPassword: string) {
    setError(null);
    setLoading(true);
    try {
      const { data, error: authErr } = await supabase.auth.signInWithPassword({
        email: targetEmail,
        password: targetPassword,
      });

      if (authErr || !data.user) {
        setError(authErr?.message ?? "Failed to sign in.");
        setLoading(false);
        return;
      }

      const profile = await refreshProfile(data.user.id);
      const role = (profile?.role as UserRole) || "buyer";
      navigate(`/${role}`, { replace: true });
    } catch {
      setError("Network error while signing in.");
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    signInAndRoute(email, password);
  }

  return (
    <div className="min-h-screen bg-[#F5F6F8] flex flex-col">
      <div className="bg-[#064E3B] text-white/95 text-[11px] font-medium py-1.5 px-4 text-center">
        FreshKart CIT-U Cebu | Direct Farm-to-Table Delivery
      </div>

      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-4xl bg-white rounded-2xl border border-slate-200 overflow-hidden grid md:grid-cols-12 shadow-sm">
          <div className="hidden md:flex md:col-span-5 bg-[#064E3B] text-white flex-col justify-between p-7 relative">
            <div className="space-y-3 z-10">
              <Link to="/" className="inline-flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-[#05A845] flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4 text-white" />
                </span>
                <span className="font-extrabold text-lg">FreshKart</span>
              </Link>
              <h1 className="text-2xl font-extrabold leading-tight pt-3">
                Morning harvest, delivered to CIT-U.
              </h1>
              <p className="text-xs text-white/75">
                Direct from Cebu farms. No middlemen.
              </p>
            </div>

            <div className="my-4 flex justify-center z-10">
              <FarmerMascot
                mood={mascotMood}
                size="lg"
                speech={mascotSpeech}
                speechTone="dark"
              />
            </div>

            <div className="rounded-xl bg-white/10 border border-white/15 p-4 space-y-1.5 z-10">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6EE7B7]">
                  <Tag className="w-3.5 h-3.5" />
                  FIRST ORDER
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#05A845] text-[11px] font-extrabold text-white">
                  FRESH50
                </span>
              </div>
              <p className="text-base font-extrabold text-white">
                ₱50 OFF orders ₱250+
              </p>
              <p className="text-[11px] text-white/70">
                3 km CIT-U delivery zone
              </p>
            </div>
          </div>

          <div className="md:col-span-7 p-6 sm:p-8">
            <div className="md:hidden flex items-center justify-between mb-5">
              <Link to="/" className="flex items-center gap-2">
                <span className="w-9 h-9 rounded-lg bg-[#05A845] text-white flex items-center justify-center">
                  <ShoppingBag className="w-5 h-5" />
                </span>
                <span className="font-extrabold text-lg text-slate-900">
                  Fresh<span className="text-[#05A845]">Kart</span>
                </span>
              </Link>
              <FarmerMascot mood={mascotMood} size="sm" className="md:hidden" />
            </div>

            <h2 className="text-xl font-extrabold text-slate-900">
              Sign in to FreshKart
            </h2>
            <p className="text-xs text-slate-500 mt-1 mb-5">
              Choose a quick demo role or sign in with your account credentials.
            </p>

            <div className="mb-6">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Demo Portal Access
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {DEMO_ACCOUNTS.map((acct) => {
                  const { Icon } = acct;
                  return (
                    <button
                      key={acct.role}
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setEmail(acct.email);
                        setPassword("FreshKart2026!");
                        signInAndRoute(acct.email, "FreshKart2026!");
                      }}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200 hover:border-[#05A845] hover:bg-[#F2FAF5] text-left transition cursor-pointer disabled:opacity-50"
                    >
                      <Icon className="w-10 h-10 shrink-0" />
                      <div className="min-w-0">
                        <span className="block text-xs font-bold text-slate-900">
                          {acct.label}
                        </span>
                        <span className="block text-[11px] text-slate-500 truncate">
                          {acct.sub}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-white px-3 text-slate-400 font-medium">
                  or email &amp; password
                </span>
              </div>
            </div>

            {error ? (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {error}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={() => setFocusField("email")}
                  onBlur={() => setFocusField("none")}
                  placeholder="you@freshkart.ph"
                  className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#05A845]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setFocusField("password")}
                  onBlur={() => setFocusField("none")}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#05A845]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 rounded-lg bg-[#05A845] hover:bg-[#047430] text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                Sign In
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-slate-500">
              New to FreshKart?{" "}
              <Link
                to="/signup"
                className="font-bold text-[#05A845] hover:underline"
              >
                Create an account
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
