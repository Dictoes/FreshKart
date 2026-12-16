"use client";

import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Bike,
  CheckCircle2,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sliders,
  Sprout,
  Store,
  UserCircle,
  Wallet,
} from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { formatPhp } from "@/lib/format";
import type { UserProfile, UserRole } from "@/lib/types";
import { useCart } from "@/components/buyer/CartProvider";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

const ROLE_LABELS: Record<UserRole, string> = {
  buyer: "Buyer",
  farmer: "Farmer",
  rider: "Rider",
  admin: "Admin",
};

export function AppShell({
  profile,
  children,
}: {
  profile: UserProfile;
  children: React.ReactNode;
}) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { signOut } = useAuth();
  const { totalCount, subtotal } = useCart();

  const navByRole: Record<UserRole, NavItem[]> = {
    buyer: [
      { href: "/buyer", label: "Groceries", icon: Store },
      { href: "/buyer/cart", label: "Basket", icon: ShoppingCart, badge: totalCount },
      { href: "/buyer/orders", label: "Orders", icon: ClipboardList },
    ],
    farmer: [
      { href: "/farmer", label: "Queue", icon: ClipboardList },
      { href: "/farmer/inventory", label: "Harvest", icon: Sprout },
      { href: "/farmer/profile", label: "Farm", icon: MapPin },
      { href: "/farmer/wallet", label: "Wallet", icon: Wallet },
    ],
    rider: [
      { href: "/rider", label: "Jobs", icon: Bike },
      { href: "/rider/active", label: "Active", icon: Package },
      { href: "/rider/wallet", label: "Earnings", icon: Wallet },
    ],
    admin: [
      { href: "/admin", label: "Monitor", icon: LayoutDashboard },
      { href: "/admin/approvals", label: "Verify", icon: ShieldCheck },
      { href: "/admin/pricing", label: "Pricing", icon: Sliders },
      { href: "/admin/disputes", label: "Disputes", icon: AlertTriangle },
      { href: "/admin/payouts", label: "Payouts", icon: Wallet },
    ],
  };

  const navItems = navByRole[profile.role] || [];

  async function handleSignOut() {
    await signOut();
    navigate("/login");
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F6F8] text-slate-900">
      {/* Slim Utility Announcement Strip */}
      <div className="bg-[#064E3B] text-white/95 text-[11px] font-medium py-1.5 px-4 text-center">
        <span>
          CIT-U Community &amp; Nearby Cebu Delivery (3 km Zone) | Use code{" "}
          <strong className="text-amber-300 font-bold">FRESH50</strong> for ₱50
          off orders ₱250+ | By-Batch Saver cuts delivery fees
        </span>
      </div>

      {/* Grab × SukiGrocer White Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <Link to={`/${profile.role}`} className="flex items-center gap-2.5 shrink-0">
            <span className="w-9 h-9 rounded-lg bg-[#05A845] text-white flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </span>
            <div className="leading-tight">
              <span className="font-extrabold text-lg tracking-tight text-slate-900 block">
                Fresh<span className="text-[#05A845]">Kart</span>
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
                Farm Market
              </span>
            </div>
          </Link>

          {/* Desktop Underline Navigation */}
          <nav className="hidden md:flex items-center gap-1 h-full">
            {navItems.map((item) => {
              const active =
                item.href === `/${profile.role}`
                  ? pathname === item.href
                  : pathname.startsWith(item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  className={`relative h-full flex items-center gap-2 px-3.5 text-sm font-semibold border-b-2 transition-colors ${
                    active
                      ? "border-[#05A845] text-[#05A845]"
                      : "border-transparent text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                  {item.badge && item.badge > 0 ? (
                    <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-red-600 text-white tabular-nums">
                      {item.badge}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Cluster */}
          <div className="flex items-center gap-2.5">
            {profile.role === "buyer" ? (
              <Link
                to="/buyer/cart"
                className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#05A845] hover:bg-[#047430] text-white text-xs font-bold tabular-nums transition"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>{totalCount}</span>
                {subtotal > 0 ? (
                  <span className="border-l border-white/30 pl-2">
                    {formatPhp(subtotal)}
                  </span>
                ) : null}
              </Link>
            ) : null}

            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200">
              <UserCircle className="w-4 h-4 text-slate-500" />
              <span className="text-xs font-semibold text-slate-800 max-w-[130px] truncate">
                {profile.full_name}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-[#EDFFF4] text-[#047430]">
                {ROLE_LABELS[profile.role]}
              </span>
              {profile.verified ? (
                <span title="Verified account">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#05A845]" />
                </span>
              ) : (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                  Pending
                </span>
              )}
            </div>

            <button
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:text-red-600 hover:bg-red-50 border border-slate-200 transition-colors cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 pb-24 md:pb-12">
        {children}
      </main>

      {/* Clean Forest Footer */}
      <footer className="hidden md:block bg-[#064E3B] text-white mt-auto">
        <div className="max-w-7xl mx-auto px-4 py-8 grid sm:grid-cols-3 gap-6 text-xs">
          <div className="space-y-2">
            <span className="font-extrabold text-sm tracking-tight block">
              FreshKart Philippines
            </span>
            <p className="text-white/75 leading-relaxed">
              Connecting Dalaguete, Busay, and Talisay farmers with CIT-U
              students, campus vendors, alumni, and nearby Cebu City households.
            </p>
          </div>
          <div className="space-y-1.5 text-white/80">
            <p className="font-bold text-amber-300 uppercase tracking-wider text-[10px]">
              Delivery Options
            </p>
            <p>By-Batch Saver: Shared neighborhood drop routes</p>
            <p>Same-Day Express: 1–3 hr dedicated solo rider</p>
            <p>Promo Vouchers: FRESH50, BATCH20, FIRST100</p>
          </div>
          <div className="space-y-1.5 text-white/80">
            <p className="font-bold text-amber-300 uppercase tracking-wider text-[10px]">
              Quality &amp; Payments
            </p>
            <p>Pickup and drop-off photo freshness verification</p>
            <p>Cash on Delivery (COD) and local e-wallet checkout</p>
            <p>Daily harvest caps and real-time order tracking</p>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 flex justify-around py-1.5 px-2">
        {navItems.map((item) => {
          const active =
            item.href === `/${profile.role}`
              ? pathname === item.href
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              to={item.href}
              className={`relative flex flex-col items-center justify-center gap-0.5 py-1 px-3 rounded-lg text-[11px] font-semibold ${
                active ? "text-[#05A845]" : "text-slate-500"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
              {item.badge && item.badge > 0 ? (
                <span className="absolute -top-0.5 right-1 min-w-[18px] h-[18px] px-1 flex items-center justify-center text-[10px] font-bold rounded-full bg-red-600 text-white">
                  {item.badge}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
