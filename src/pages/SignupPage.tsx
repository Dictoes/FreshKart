import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bike, Loader2, ShoppingBasket, Sprout } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { supabase } from "@/lib/supabase/client";

type SignupRole = "buyer" | "farmer" | "rider";

export function SignupPage() {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [role, setRole] = useState<SignupRole>("buyer");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
            role,
            phone,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (signUpErr) {
        setError(signUpErr.message);
        setLoading(false);
        return;
      }

      if (data.session && data.user) {
        await refreshProfile(data.user.id);
        navigate(`/${role}`, { replace: true });
        return;
      }

      setSuccessMsg(
        "Account created! Check your email to confirm your address before signing in."
      );
      setLoading(false);
    } catch {
      setError("Failed to register account.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8">
        <Link to="/" className="flex items-center gap-2.5 mb-6">
          <span className="w-10 h-10 rounded-xl bg-[#05A845] text-white flex items-center justify-center">
            <ShoppingBasket className="w-5 h-5" />
          </span>
          <div>
            <span className="font-extrabold text-xl text-slate-900 block leading-none">
              Join FreshKart
            </span>
            <span className="text-xs font-semibold text-[#047430]">
              Choose your portal role
            </span>
          </div>
        </Link>

        <div className="grid grid-cols-3 gap-2 mb-5">
          {[
            { id: "buyer" as const, label: "Buyer", icon: ShoppingBasket },
            { id: "farmer" as const, label: "Farmer", icon: Sprout },
            { id: "rider" as const, label: "Rider", icon: Bike },
          ].map((opt) => {
            const Icon = opt.icon;
            const active = role === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRole(opt.id)}
                className={`flex flex-col items-center gap-1 py-3 px-2 rounded-2xl border text-xs font-bold transition cursor-pointer ${
                  active
                    ? "border-[#05A845] bg-[#EDFFF4] text-[#047430]"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Icon className="w-4 h-4" />
                {opt.label}
              </button>
            );
          })}
        </div>

        {error ? (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
            {error}
          </div>
        ) : null}

        {successMsg ? (
          <div className="mb-4 p-3 rounded-xl bg-[#EDFFF4] border border-[#05A845]/30 text-xs font-medium text-[#047430]">
            {successMsg}
          </div>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Juan Dela Cruz"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#05A845]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Mobile Number (PH)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+63 917 000 0000"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#05A845]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="juan@example.ph"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#05A845]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Password (min 6 chars)
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#05A845]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-2xl bg-[#05A845] hover:bg-[#047430] text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
            Create {role.charAt(0).toUpperCase() + role.slice(1)} Account
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-500">
          Already have an account?{" "}
          <Link to="/login" className="font-bold text-[#047430] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
