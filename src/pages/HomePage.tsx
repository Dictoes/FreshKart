import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowRight,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
  ShoppingBag,
  Star,
  Truck,
  Zap,
} from "lucide-react";
import { ROLE_HOME, useAuth } from "@/components/AuthProvider";
import { supabase } from "@/lib/supabase/client";
import { formatPhp, formatShortTime } from "@/lib/format";
import {
  CATEGORY_TILES,
  getFarmImageUrl,
  getProduceImageUrl,
} from "@/lib/produce-images";
import { ProduceImage } from "@/components/ProduceImage";
import { FarmerMascot } from "@/components/FarmerMascot";
import {
  GrabBatchChecklistIcon,
  GrabCategoryIcon,
  GrabExpressBoxIcon,
  GrabHarvestBasketIcon,
  GrabMealPlateIcon,
  GrabRiderVehicleIcon,
} from "@/components/GrabIcons";
import type { Farm, ProduceItem } from "@/lib/types";

interface PreviewItem extends ProduceItem {
  farms: { farm_name: string } | { farm_name: string }[] | null;
}

export function HomePage() {
  const { profile, loading: authLoading } = useAuth();
  const [items, setItems] = useState<PreviewItem[]>([]);
  const [farmList, setFarmList] = useState<Farm[]>([]);

  useEffect(() => {
    let active = true;
    Promise.all([
      supabase
        .from("produce_items")
        .select("*, farms(farm_name)")
        .eq("is_sold_out", false)
        .gt("stock_qty", 0)
        .order("price", { ascending: true })
        .limit(8),
      supabase
        .from("farms")
        .select("*, hub:collection_hubs(name)")
        .eq("is_open", true)
        .order("farm_name")
        .limit(3),
    ]).then(([itemsRes, farmsRes]) => {
      if (!active) return;
      setItems((itemsRes.data ?? []) as PreviewItem[]);
      setFarmList((farmsRes.data ?? []) as Farm[]);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!authLoading && profile) {
    return <Navigate to={ROLE_HOME[profile.role] || "/buyer"} replace />;
  }

  const grabServices = [
    {
      title: "Fresh Farm Groceries",
      subtitle:
        "Order pechay, kangkong, carrots, and sinigang bundles directly from Cebu partner farms.",
      tag: "Direct Harvest",
      icon: GrabHarvestBasketIcon,
    },
    {
      title: "Recipe Cart Planner",
      subtitle:
        "Pick a dish or budget and build a single-farm produce basket grounded in live stock.",
      tag: "Smart Basket",
      icon: GrabMealPlateIcon,
    },
    {
      title: "Same-Day Priority Express",
      subtitle:
        "Urgent carinderia or kitchen restock? Dedicated solo rider dispatch within 1–3 hours.",
      tag: "1–3 Hours",
      icon: GrabExpressBoxIcon,
    },
    {
      title: "By-Batch Saver Routes",
      subtitle:
        "Grouped CIT-U & Labangon deliveries before cutoff—lowering delivery fees for students and vendors.",
      tag: "Lowest Fee",
      icon: GrabBatchChecklistIcon,
    },
    {
      title: "Live Rider Dispatch & Freshness Proof",
      subtitle:
        "Track Cebu riders on OpenStreetMap with pickup and drop-off verification photos.",
      tag: "Live GPS",
      icon: GrabRiderVehicleIcon,
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] text-slate-900 overflow-x-clip">
      <div className="bg-[#064E3B] text-white/95 text-[11px] font-medium py-1.5 px-4 text-center">
        <span>
          CIT-U &amp; Nearby Cebu Delivery (3 km Radius) | Code{" "}
          <strong className="text-amber-300">FRESH50</strong> for ₱50 OFF |
          By-Batch Saver lowers shipping automatically
        </span>
      </div>

      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-[#00B14F] text-white flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </span>
            <div className="leading-tight">
              <span className="font-extrabold text-lg tracking-tight text-slate-900 block">
                Fresh<span className="text-[#00B14F]">Kart</span>
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 block">
                Cebu Farm Market
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              to="/login"
              className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 border border-slate-200 transition"
            >
              Log in
            </Link>
            <Link
              to="/signup"
              className="px-4 py-2 rounded-lg text-xs sm:text-sm font-bold bg-[#00B14F] hover:bg-[#008F3F] text-white transition"
            >
              Create Account
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 space-y-10">
        <section className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid lg:grid-cols-12 shadow-sm">
          <div className="lg:col-span-7 p-6 sm:p-10 bg-white flex flex-col justify-center space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="px-2.5 py-1 rounded bg-[#064E3B] text-white">
                FRESH50: ₱50 OFF
              </span>
              <span className="text-slate-600">
                Direct from Dalaguete, Busay &amp; Talisay farms
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-slate-900 leading-[1.15]">
              Morning-cut harvest, delivered{" "}
              <span className="text-[#00B14F]">By-Batch</span> or{" "}
              <span className="text-slate-900 underline decoration-amber-400 decoration-4 underline-offset-4">
                Same-Day
              </span>
              .
            </h1>

            <p className="text-sm sm:text-base text-slate-600 max-w-xl leading-relaxed">
              Built for CIT-U students, campus vendors, alumni, and nearby
              households within 3 km of Cebu Institute of Technology -
              University. Direct from Cebu farms with By-Batch Saver or Same-Day
              Priority delivery.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#00B14F] hover:bg-[#008F3F] text-white font-bold text-sm transition"
              >
                Open Demo Portals
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/signup"
                className="px-5 py-3 rounded-xl bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm border border-slate-200 transition"
              >
                Register Account
              </Link>
            </div>

            <div className="pt-3 flex flex-wrap gap-5 text-xs text-slate-600 font-medium border-t border-slate-100">
              <span className="inline-flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-[#00B14F]" />
                By-Batch Saver: ₱25+ lower fee
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Zap className="w-4 h-4 text-orange-600" />
                Same-Day Priority: 1–3 hrs solo rider
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-full bg-slate-100">
            <ProduceImage
              src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=1000&q=80"
              alt="Fresh vegetables and fruits arranged at market"
              className="w-full h-full object-cover"
            />
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold text-slate-900">
              Shop by Category
            </h2>
            <Link
              to="/login"
              className="text-xs font-bold text-[#00B14F] hover:underline"
            >
              View all produce
            </Link>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {CATEGORY_TILES.map((cat) => (
              <Link
                key={cat.id}
                to="/login"
                className="group bg-white rounded-2xl border border-slate-200 hover:border-[#00B14F] p-3.5 text-center transition"
              >
                <div className="flex justify-center mb-2 transition-transform duration-200 group-hover:scale-105">
                  <GrabCategoryIcon category={cat.id} className="w-14 h-14" />
                </div>
                <span className="block text-xs font-bold text-slate-900 truncate">
                  {cat.label}
                </span>
                <span className="block text-[10px] text-slate-500 truncate mt-0.5">
                  {cat.subtitle}
                </span>
              </Link>
            ))}
          </div>
        </section>

        <section className="grid lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-4 flex flex-col justify-between pt-2">
            <div className="space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#00B14F] block">
                How FreshKart Works
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900 leading-snug">
                Everyday groceries, express restocks, and batch savings in one place
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Designed like Grab&apos;s clean everyday service hub—built around
                Cebu partner farms and the CIT-U campus community.
              </p>
            </div>

            <div className="mt-6 lg:mt-8 flex justify-center items-end pb-2">
              <FarmerMascot
                variant="card"
                mood="idle"
                size="xl"
                speech="Maayong adlaw, CIT-U!"
                speechTone="light"
              />
            </div>
          </div>

          <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 divide-y divide-slate-200 overflow-hidden">
            {grabServices.map((svc) => {
              const Icon = svc.icon;
              return (
                <Link
                  key={svc.title}
                  to="/login"
                  className="flex items-center justify-between gap-4 p-4 sm:p-5 hover:bg-slate-50/80 transition group"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <Icon className="w-14 h-14 sm:w-16 sm:h-16 shrink-0" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-sm sm:text-base text-slate-900">
                          {svc.title}
                        </h3>
                        <span className="hidden sm:inline-block px-2 py-0.5 rounded bg-[#D9F2E4] text-[#064E3B] text-[10px] font-bold">
                          {svc.tag}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                        {svc.subtitle}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#00B14F] shrink-0 transition" />
                </Link>
              );
            })}
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-red-600 block">
                Sulit Daily Picks
              </span>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                Fresh Harvest Under ₱99
              </h2>
            </div>
            <Link
              to="/login"
              className="text-xs font-bold text-[#00B14F] hover:underline"
            >
              Sign in to add to basket
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {items.map((item) => {
              const farmObj = Array.isArray(item.farms)
                ? item.farms[0]
                : item.farms;
              const imgUrl = getProduceImageUrl(
                item.name,
                item.category,
                item.image_url
              );
              const isSulit = Number(item.price) <= 99;
              return (
                <div
                  key={item.id}
                  className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between hover:border-[#00B14F] transition"
                >
                  <div className="relative h-40 bg-slate-100">
                    <ProduceImage
                      src={imgUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                    {isSulit ? (
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold tracking-wide">
                        Under ₱99
                      </span>
                    ) : null}
                    <Link
                      to="/login"
                      aria-label={`Add ${item.name}`}
                      className="absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-[#00B14F] hover:bg-[#008F3F] text-white flex items-center justify-center shadow-md hover:shadow-lg transition-all duration-200 ease-out hover:scale-[1.15] active:scale-95"
                    >
                      <Plus className="w-4 h-4" />
                    </Link>
                  </div>

                  <div className="p-3.5 space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-base font-extrabold text-slate-900 tabular-nums">
                        {formatPhp(item.price)}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {item.unit_type}
                      </span>
                    </div>
                    <h3 className="font-bold text-sm text-slate-900 line-clamp-1">
                      {item.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 truncate">
                      {farmObj?.farm_name ?? "Verified Farm"} • {item.stock_qty} left
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-extrabold text-slate-900">
            Verified Partner Farms (Cebu)
          </h2>
          <div className="grid md:grid-cols-3 gap-4">
            {farmList.map((farm) => (
              <Link
                key={farm.id}
                to="/login"
                className="bg-white rounded-xl border border-slate-200 overflow-hidden hover:border-[#00B14F] transition flex flex-col"
              >
                <div className="h-36 bg-slate-100 relative">
                  <ProduceImage
                    src={getFarmImageUrl(farm.farm_name, farm.banner_url)}
                    alt={farm.farm_name}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/95 text-slate-900 text-[11px] font-bold">
                    <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
                    {Number(farm.rating_avg).toFixed(1)}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between gap-2">
                  <div>
                    <h3 className="font-extrabold text-sm text-slate-900">
                      {farm.farm_name}
                    </h3>
                    <p className="text-xs text-slate-500 line-clamp-2 mt-1">
                      {farm.description || farm.address}
                    </p>
                  </div>
                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-600 font-semibold">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#00B14F]" />
                      Cutoff {formatShortTime(farm.batch_cutoff)}
                    </span>
                    {farm.hub ? (
                      <span className="inline-flex items-center gap-1 text-sky-700">
                        <Truck className="w-3.5 h-3.5" />
                        Hub Linked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        Direct Gate
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <footer className="bg-[#064E3B] text-white py-6 px-4 text-xs">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <span className="font-bold">FreshKart Cebu — Direct-from-Farmer Marketplace</span>
          <span className="text-white/75">
            CIT-U 3 km Community Delivery • Cash on Delivery &amp; E-Wallet Ready
          </span>
        </div>
      </footer>
    </div>
  );
}
