"use client";

import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  ChefHat,
  Clock,
  Loader2,
  LocateFixed,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Star,
  Tag,
  Truck,
  X,
  Zap,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { confirmAiSession, invokeAiAssistant } from "@/lib/supabase/api";
import { useCart } from "@/components/buyer/CartProvider";
import { DynamicLocationPickerMap } from "@/components/maps/DynamicMaps";
import { ProduceImage } from "@/components/ProduceImage";
import {
  GrabBatchChecklistIcon,
  GrabCategoryIcon,
  GrabExpressBoxIcon,
  GrabMealPlateIcon,
} from "@/components/GrabIcons";
import { formatPhp } from "@/lib/format";
import {
  CITU_PRESET_PINS,
  CITU_ZONE,
  getBatchCountdown,
  haversineKm,
  isWithinCituDeliveryZone,
} from "@/lib/pricing";
import {
  CATEGORY_TILES,
  getFarmImageUrl,
  getProduceImageUrl,
} from "@/lib/produce-images";
import type { Farm, ProduceItem, UserProfile } from "@/lib/types";
import type { RecipeToCartResult } from "@/lib/ai/gemini";

interface FarmWithPreview extends Farm {
  produce_items: ProduceItem[];
}

export function BuyerHomeClient({
  profile,
  farms,
}: {
  profile: UserProfile;
  farms: FarmWithPreview[];
}) {
  const navigate = useNavigate();
  const {
    items: cartItems,
    addItem,
    updateQty,
    replaceCartWithItems,
    totalCount,
    subtotal,
  } = useCart();

  const [lat, setLat] = useState<number>(profile.address_lat ?? CITU_ZONE.lat);
  const [lng, setLng] = useState<number>(profile.address_lng ?? CITU_ZONE.lng);
  const [addressPin, setAddressPin] = useState<string>(
    profile.address_pin ?? CITU_ZONE.address
  );
  const [showPinModal, setShowPinModal] = useState(false);
  const [savingPin, setSavingPin] = useState(false);

  const zoneStatus = useMemo(() => isWithinCituDeliveryZone(lat, lng), [lat, lng]);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [onlySulit, setOnlySulit] = useState(false);
  const [now, setNow] = useState(() => new Date());

  // Recipe-to-Cart planner state
  const [showAi, setShowAi] = useState(false);
  const [aiPrompt, setAiPrompt] = useState(
    "Vegetables for family Sinigang under ₱300"
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiDraft, setAiDraft] = useState<
    (RecipeToCartResult & { sessionId: string | null }) | null
  >(null);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const enrichedFarms = useMemo(() => {
    return farms
      .map((farm) => {
        const originLat = farm.hub?.lat ?? farm.lat;
        const originLng = farm.hub?.lng ?? farm.lng;
        const distanceKm = haversineKm(originLat, originLng, lat, lng);
        const matchingItems = (farm.produce_items ?? []).filter((item) => {
          const matchesCat = category === "All" || item.category === category;
          const matchesSulit = !onlySulit || Number(item.price) <= 99;
          const matchesSearch =
            !search.trim() ||
            item.name.toLowerCase().includes(search.toLowerCase()) ||
            farm.farm_name.toLowerCase().includes(search.toLowerCase());
          return matchesCat && matchesSulit && matchesSearch;
        });
        const countdown = getBatchCountdown(farm.batch_cutoff, now);
        return { ...farm, distanceKm, matchingItems, countdown };
      })
      .filter((f) => {
        if (!search.trim() && category === "All" && !onlySulit) return true;
        return (
          f.matchingItems.length > 0 ||
          (!onlySulit &&
            f.farm_name.toLowerCase().includes(search.toLowerCase()))
        );
      })
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [farms, lat, lng, search, category, onlySulit, now]);

  const directProducts = useMemo(() => {
    const list: { item: ProduceItem; farmName: string; distanceKm: number }[] =
      [];
    for (const f of enrichedFarms) {
      for (const item of f.matchingItems) {
        if (!item.is_sold_out && item.stock_qty > 0) {
          list.push({ item, farmName: f.farm_name, distanceKm: f.distanceKm });
        }
      }
    }
    return list.slice(0, 12);
  }, [enrichedFarms]);

  function getCartQty(itemId: string): number {
    return cartItems.find((ci) => ci.item.id === itemId)?.qty ?? 0;
  }

  async function savePinnedAddress() {
    if (!zoneStatus.allowed) return;
    setSavingPin(true);
    const supabase = createClient();
    await supabase
      .from("users")
      .update({
        address_pin: addressPin,
        address_lat: lat,
        address_lng: lng,
      })
      .eq("id", profile.id);
    setSavingPin(false);
    setShowPinModal(false);
  }

  function handleUseGps() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setLat(Math.round(pos.coords.latitude * 100000) / 100000);
      setLng(Math.round(pos.coords.longitude * 100000) / 100000);
      setAddressPin("Current GPS Location (Near CIT-U)");
    });
  }

  async function triggerAiWithPrompt(promptText: string) {
    setShowAi(true);
    setAiPrompt(promptText);
    setAiLoading(true);
    setAiError(null);
    try {
      const json = await invokeAiAssistant<RecipeToCartResult & { sessionId: string | null }>({
        action: "recipe-to-cart",
        prompt: promptText,
      });
      setAiDraft(json);
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : "Unable to generate recipe basket."
      );
    } finally {
      setAiLoading(false);
    }
  }

  async function runAiRecipe(e: React.FormEvent) {
    e.preventDefault();
    await triggerAiWithPrompt(aiPrompt);
  }

  async function confirmAiCart() {
    if (!aiDraft || !aiDraft.farm_id || aiDraft.items.length === 0) return;

    const targetFarm = farms.find((f) => f.id === aiDraft.farm_id);
    if (!targetFarm) return;

    const nextCartItems = aiDraft.items
      .map((draftItem) => {
        const realItem = targetFarm.produce_items.find(
          (p) => p.id === draftItem.item_id
        );
        if (!realItem) return null;
        return { item: realItem, qty: draftItem.qty };
      })
      .filter((x): x is { item: ProduceItem; qty: number } => x !== null);

    if (nextCartItems.length === 0) return;

    replaceCartWithItems(targetFarm.id, targetFarm.farm_name, nextCartItems);

    if (aiDraft.sessionId) {
      await confirmAiSession(aiDraft.sessionId);
    }

    setShowAi(false);
    navigate("/buyer/cart");
  }

  return (
    <div className="space-y-6 pb-20">
      {/* Grab-Style Deliver To + Search + Recipe Planner */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 sm:p-3.5 flex flex-col lg:flex-row lg:items-center gap-3">
        <button
          type="button"
          onClick={() => setShowPinModal(true)}
          className="flex items-center gap-2.5 text-left px-3 py-2 rounded-lg bg-[#F2FAF5] border border-[#05A845]/25 hover:border-[#05A845] transition cursor-pointer shrink-0"
        >
          <MapPin className="w-4 h-4 text-[#05A845] shrink-0" />
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wide text-[#047430] block leading-none">
              Deliver To
            </span>
            <span className="text-xs font-bold text-slate-900 block truncate max-w-[210px]">
              {addressPin}
            </span>
          </div>
        </button>

        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search fresh pechay, kamatis, sinigang pack, or farm..."
            className="w-full rounded-lg bg-[#F5F6F8] border border-slate-200 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:bg-white focus:border-[#05A845]"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowAi(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer shrink-0"
        >
          <ChefHat className="w-4 h-4 text-amber-300" />
          Recipe Cart Planner
        </button>
      </div>

      {/* Clean Grab-Style Hairline Service Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#064E3B] text-white">
                <Tag className="w-3 h-3" />
                Code: FRESH50 (₱50 OFF)
              </span>
              <span className="text-slate-500">CIT-U 3 km Delivery Zone</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
              Cebu Farm Harvest for the CIT-U Community
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 max-w-xl">
              Fresh produce for CIT-U students, campus vendors, alumni, and nearby
              households within 3 km of N. Bacalso Ave.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setOnlySulit((v) => !v)}
              className={`px-4 py-2 rounded-lg text-xs font-bold cursor-pointer border transition ${
                onlySulit
                  ? "bg-red-600 border-red-600 text-white"
                  : "bg-white border-slate-200 text-slate-800 hover:border-red-500"
              }`}
            >
              {onlySulit ? "Filtering: Under ₱99" : "99 Pesos Corner"}
            </button>
          </div>
        </div>

        <div className="grid md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          <div className="p-4 flex items-center gap-3.5">
            <GrabBatchChecklistIcon className="w-12 h-12 shrink-0" />
            <div>
              <p className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#00B14F]" />
                By-Batch Saver
              </p>
              <p className="text-[11px] text-slate-500">
                Default lowest fee via grouped CIT-U routes
              </p>
            </div>
          </div>

          <div className="p-4 flex items-center gap-3.5">
            <GrabExpressBoxIcon className="w-12 h-12 shrink-0" />
            <div>
              <p className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-orange-600" />
                Same-Day Express
              </p>
              <p className="text-[11px] text-slate-500">
                1–3 hr dedicated solo rider upgrade at checkout
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              triggerAiWithPrompt("Vegetables for family Sinigang under ₱300")
            }
            className="p-4 flex items-center gap-3.5 text-left hover:bg-slate-50 transition cursor-pointer"
          >
            <GrabMealPlateIcon className="w-12 h-12 shrink-0" />
            <div>
              <p className="text-xs font-extrabold text-[#00B14F]">
                Build Sinigang Basket →
              </p>
              <p className="text-[11px] text-slate-500">
                Auto-pick live Cebu farm items under ₱300
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* Grab-Style Circular Flat Illustration Category Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-extrabold text-slate-900">
            Categories
          </h2>
          {category !== "All" || onlySulit ? (
            <button
              type="button"
              onClick={() => {
                setCategory("All");
                setOnlySulit(false);
              }}
              className="text-xs font-bold text-[#05A845] hover:underline cursor-pointer"
            >
              Reset filters
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {CATEGORY_TILES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`group rounded-2xl border p-3 text-center transition cursor-pointer ${
                  active
                    ? "bg-[#F2FAF5] border-[#00B14F] ring-2 ring-[#00B14F]/20"
                    : "bg-white border-slate-200 hover:border-[#00B14F]"
                }`}
              >
                <div className="flex justify-center mb-1.5 transition-transform duration-200 group-hover:scale-105">
                  <GrabCategoryIcon category={cat.id} className="w-12 h-12" />
                </div>
                <span className="block text-xs font-bold text-slate-900 truncate">
                  {cat.label}
                </span>
                <span className="hidden sm:block text-[10px] text-slate-500 truncate">
                  {cat.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* GrabMart × SukiGrocer Retail Product Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
              {onlySulit
                ? "99 Pesos & Under — Fresh Picks"
                : category === "All"
                ? "Fresh Harvest Today"
                : `${category}`}
            </h2>
            <p className="text-xs text-slate-500">
              Tap + on any item to add straight to your basket
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {directProducts.map(({ item, farmName, distanceKm }) => {
            const qty = getCartQty(item.id);
            const imgUrl = getProduceImageUrl(
              item.name,
              item.category,
              item.image_url
            );
            const isSulit = Number(item.price) <= 99;
            return (
              <div
                key={item.id}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between hover:border-[#05A845] transition"
              >
                <div className="relative h-40 bg-slate-100">
                  <Link to={`/buyer/farms/${item.farm_id}`} className="block w-full h-full">
                    <ProduceImage
                      src={imgUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </Link>
                  {isSulit ? (
                    <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                      Under ₱99
                    </span>
                  ) : null}

                  {/* GrabMart-Style Floating Action Control */}
                  <div className="absolute bottom-2.5 right-2.5">
                    {qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => addItem(item, farmName, 1)}
                        aria-label={`Add ${item.name}`}
                        className="w-9 h-9 rounded-full bg-[#05A845] hover:bg-[#047430] text-white flex items-center justify-center shadow-md hover:shadow-lg cursor-pointer transition-all duration-200 ease-out hover:scale-[1.15] active:scale-95"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    ) : (
                      <div className="flex items-center gap-1 bg-white border border-[#05A845] rounded-full p-0.5 shadow-md">
                        <button
                          type="button"
                          onClick={() => updateQty(item.id, qty - 1)}
                          className="w-7 h-7 rounded-full hover:bg-slate-100 text-[#047430] flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-5 text-center text-xs font-extrabold text-slate-900 tabular-nums">
                          {qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => addItem(item, farmName, 1)}
                          disabled={qty >= item.stock_qty}
                          className="w-7 h-7 rounded-full bg-[#05A845] hover:bg-[#047430] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer transition-all duration-200 ease-out hover:scale-[1.15] active:scale-95 disabled:hover:scale-100"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <Link
                  to={`/buyer/farms/${item.farm_id}`}
                  className="p-3.5 space-y-1 block"
                >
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
                    {farmName} • {distanceKm.toFixed(1)} km • {item.stock_qty} left
                  </p>
                </Link>
              </div>
            );
          })}
        </div>
      </section>

      {/* Verified Partner Farms */}
      <section className="space-y-3">
        <h2 className="text-base sm:text-lg font-extrabold text-slate-900">
          Verified Partner Farms &amp; Hubs ({enrichedFarms.length})
        </h2>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {enrichedFarms.map((farm) => (
            <Link
              key={farm.id}
              to={`/buyer/farms/${farm.id}`}
              className="bg-white rounded-xl border border-slate-200 overflow-hidden hover:border-[#05A845] transition flex flex-col justify-between"
            >
              <div>
                <div className="h-36 bg-slate-100 relative">
                  <ProduceImage
                    src={getFarmImageUrl(farm.farm_name, farm.banner_url)}
                    alt={farm.farm_name}
                    className="w-full h-full object-cover"
                  />
                  <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/95 text-slate-900 text-[11px] font-bold">
                    <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
                    {Number(farm.rating_avg).toFixed(1)} ({farm.rating_count})
                  </span>
                </div>

                <div className="p-4 space-y-2">
                  <h3 className="text-base font-extrabold text-slate-900">
                    {farm.farm_name}
                  </h3>
                  <p className="text-xs text-slate-500 line-clamp-2">
                    {farm.description || farm.address}
                  </p>

                  <div className="flex flex-wrap gap-2 text-[11px] font-semibold pt-1">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 tabular-nums">
                      {farm.distanceKm.toFixed(1)} km away
                    </span>
                    {farm.hub ? (
                      <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-700 inline-flex items-center gap-1">
                        <Truck className="w-3 h-3" />
                        {farm.hub.name}
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="px-4 py-3 border-t border-slate-100 flex items-center justify-between text-xs bg-slate-50/60">
                <div>
                  <span className="block text-[10px] font-semibold uppercase text-slate-500">
                    {farm.countdown.windowLabel}
                  </span>
                  <span className="font-mono font-bold text-[#047430] tabular-nums">
                    Cutoff in {farm.countdown.remainingText}
                  </span>
                </div>
                <span className="font-bold text-[#05A845]">Visit Farm →</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Grab-Style Sticky Checkout Bar */}
      {totalCount > 0 ? (
        <div className="fixed bottom-16 md:bottom-6 inset-x-4 max-w-xl mx-auto z-20">
          <Link
            to="/buyer/cart"
            className="flex items-center justify-between px-5 py-3.5 rounded-xl bg-[#05A845] hover:bg-[#047430] text-white shadow-xl transition"
          >
            <div className="flex items-center gap-2.5">
              <ShoppingCart className="w-5 h-5" />
              <span className="text-sm font-bold">
                {totalCount} item{totalCount > 1 ? "s" : ""} in basket
              </span>
            </div>
            <span className="text-sm font-extrabold tabular-nums">
              Checkout • {formatPhp(subtotal)}
            </span>
          </Link>
        </div>
      ) : null}

      {/* Location Picker Modal */}
      {showPinModal ? (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-5 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-extrabold text-base text-slate-900">
                  Pin Delivery Location (CIT-U 3 km Zone)
                </h3>
                <p className="text-[11px] text-slate-500">
                  Serving CIT-U students, vendors, alumni &amp; nearby Cebu City residents
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPinModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CITU_PRESET_PINS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setLat(preset.lat);
                    setLng(preset.lng);
                    setAddressPin(preset.address);
                  }}
                  className="text-[11px] px-2.5 py-1 rounded-md bg-slate-100 hover:bg-[#F2FAF5] text-slate-800 border border-slate-200 font-medium cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <DynamicLocationPickerMap
              lat={lat}
              lng={lng}
              serviceZone={{
                lat: CITU_ZONE.lat,
                lng: CITU_ZONE.lng,
                radiusKm: CITU_ZONE.radiusKm,
                label: CITU_ZONE.name,
              }}
              onChange={(nextLat, nextLng) => {
                setLat(nextLat);
                setLng(nextLng);
              }}
            />

            {!zoneStatus.allowed ? (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex flex-wrap items-center justify-between gap-2">
                <span>
                  Pin is <strong>{zoneStatus.distanceFromCituKm} km</strong> from CIT-U. Delivery is limited within {zoneStatus.maxRadiusKm} km of CIT-U.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLat(CITU_ZONE.lat);
                    setLng(CITU_ZONE.lng);
                    setAddressPin(CITU_ZONE.address);
                  }}
                  className="font-bold underline cursor-pointer"
                >
                  Reset to CIT-U Main Gate
                </button>
              </div>
            ) : (
              <p className="text-[11px] font-semibold text-[#047430]">
                Inside CIT-U delivery zone ({zoneStatus.distanceFromCituKm} km from campus)
              </p>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Building / Stall / Boarding House / Landmark
              </label>
              <input
                type="text"
                value={addressPin}
                onChange={(e) => setAddressPin(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-2 justify-between">
              <button
                type="button"
                onClick={handleUseGps}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
              >
                <LocateFixed className="w-4 h-4 text-[#05A845]" />
                Use My GPS
              </button>
              <button
                type="button"
                disabled={savingPin || !zoneStatus.allowed}
                onClick={savePinnedAddress}
                className="px-5 py-2 rounded-lg bg-[#05A845] hover:bg-[#047430] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {savingPin ? "Saving..." : "Confirm Pin"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Recipe-to-Cart Modal */}
      {showAi ? (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-5 sm:p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-[#F2FAF5] text-[#05A845] flex items-center justify-center border border-[#05A845]/20">
                  <ChefHat className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="font-extrabold text-base text-slate-900">
                    Recipe Cart Planner
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Matches live farm stock and lets you review before loading your basket.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAi(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                "Vegetables for family Sinigang under ₱300",
                "Pinakbet ingredients from local farm",
                "Fresh salad & berries under ₱350",
              ].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setAiPrompt(preset)}
                  className="text-[11px] px-2.5 py-1 rounded-md bg-slate-100 hover:bg-[#F2FAF5] text-slate-800 border border-slate-200 font-medium cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>

            <form onSubmit={runAiRecipe} className="flex gap-2">
              <input
                type="text"
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Ask for a dish or budget..."
                className="flex-1 rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#05A845]"
              />
              <button
                type="submit"
                disabled={aiLoading}
                className="px-4 py-2.5 rounded-lg bg-[#05A845] hover:bg-[#047430] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {aiLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : null}
                Draft Cart
              </button>
            </form>

            {aiError ? (
              <div className="p-3 rounded-lg bg-red-50 text-red-700 text-xs">
                {aiError}
              </div>
            ) : null}

            {aiDraft ? (
              <div className="rounded-xl border border-[#05A845]/30 bg-[#F2FAF5] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#047430]">
                    {aiDraft.farm_name || "Draft Basket"}
                  </span>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                    {aiDraft.mode === "gemini" ? "Gemini Live" : "Live-DB Assistant"}
                  </span>
                </div>
                <p className="text-xs text-slate-800">{aiDraft.summary}</p>

                <div className="space-y-1.5 bg-white rounded-lg p-3 border border-slate-200">
                  {aiDraft.items.map((it) => (
                    <div
                      key={it.item_id}
                      className="flex items-center justify-between text-xs"
                    >
                      <span>
                        <strong>{it.qty}×</strong> {it.name}{" "}
                        <span className="text-slate-500">({it.unit_type})</span>
                      </span>
                      <span className="font-bold tabular-nums">
                        {formatPhp(it.price * it.qty)}
                      </span>
                    </div>
                  ))}
                  <div className="border-t border-slate-100 pt-2 mt-2 flex justify-between text-xs font-extrabold">
                    <span>Estimated Produce Subtotal</span>
                    <span className="text-[#05A845] tabular-nums">
                      {formatPhp(aiDraft.estimatedSubtotal)}
                    </span>
                  </div>
                </div>

                <div className="text-[11px] text-slate-600 space-y-1">
                  <p>
                    <strong className="text-slate-900">Storage Tip:</strong>{" "}
                    {aiDraft.storageTip}
                  </p>
                  <p>
                    <strong className="text-slate-900">Delivery Tip:</strong>{" "}
                    {aiDraft.tierRecommendation}
                  </p>
                </div>

                {aiDraft.items.length > 0 ? (
                  <button
                    type="button"
                    onClick={confirmAiCart}
                    className="w-full py-2.5 rounded-lg bg-[#05A845] hover:bg-[#047430] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Confirm &amp; Load Basket for Checkout
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
