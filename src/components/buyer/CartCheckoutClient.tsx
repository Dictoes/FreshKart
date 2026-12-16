"use client";

import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  MapPin,
  Minus,
  Plus,
  ShoppingBasket,
  Tag,
  Trash2,
  Zap,
} from "lucide-react";
import { useCart } from "@/components/buyer/CartProvider";
import { placeOrder } from "@/lib/supabase/api";
import {
  GrabBatchChecklistIcon,
  GrabExpressBoxIcon,
} from "@/components/GrabIcons";
import { formatPhp } from "@/lib/format";
import {
  CITU_ZONE,
  calculateDeliveryBreakdown,
  calculateVoucherDiscount,
  haversineKm,
  isWithinCituDeliveryZone,
} from "@/lib/pricing";
import type {
  DeliveryTier,
  Farm,
  PaymentMethod,
  PricingConfig,
  UserProfile,
  Voucher,
} from "@/lib/types";

export function CartCheckoutClient({
  profile,
  farms,
  pricing,
  vouchers,
}: {
  profile: UserProfile;
  farms: Farm[];
  pricing: PricingConfig;
  vouchers: Voucher[];
}) {
  const navigate = useNavigate();
  const {
    farmId,
    farmName,
    items,
    subtotal,
    totalWeightKg,
    updateQty,
    removeItem,
    clearCart,
  } = useCart();

  // Default By-Batch Saver per FreshKart operational guide
  const [tier, setTier] = useState<DeliveryTier>("BY_BATCH");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("COD");
  const [address, setAddress] = useState(
    profile.address_pin || CITU_ZONE.address
  );
  const [notes, setNotes] = useState("");
  const [voucherInput, setVoucherInput] = useState("");
  const [appliedVoucher, setAppliedVoucher] = useState<Voucher | null>(null);
  const [voucherMsg, setVoucherMsg] = useState<string | null>(null);

  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const buyerLat = profile.address_lat ?? CITU_ZONE.lat;
  const buyerLng = profile.address_lng ?? CITU_ZONE.lng;
  const zoneStatus = useMemo(
    () => isWithinCituDeliveryZone(buyerLat, buyerLng),
    [buyerLat, buyerLng]
  );

  const farm = useMemo(
    () => farms.find((f) => f.id === farmId) ?? null,
    [farms, farmId]
  );

  const distanceKm = useMemo(() => {
    if (!farm) return 3.0;
    const oLat = farm.hub?.lat ?? farm.lat;
    const oLng = farm.hub?.lng ?? farm.lng;
    return haversineKm(oLat, oLng, buyerLat, buyerLng);
  }, [farm, buyerLat, buyerLng]);

  const byBatchBreakdown = useMemo(
    () =>
      calculateDeliveryBreakdown({
        subtotal,
        distanceKm,
        totalWeightKg,
        tier: "BY_BATCH",
        pricing,
        voucher: appliedVoucher,
      }),
    [subtotal, distanceKm, totalWeightKg, pricing, appliedVoucher]
  );

  const sameDayBreakdown = useMemo(
    () =>
      calculateDeliveryBreakdown({
        subtotal,
        distanceKm,
        totalWeightKg,
        tier: "SAME_DAY",
        pricing,
        voucher: appliedVoucher,
      }),
    [subtotal, distanceKm, totalWeightKg, pricing, appliedVoucher]
  );

  const activeBreakdown =
    tier === "BY_BATCH" ? byBatchBreakdown : sameDayBreakdown;

  function handleApplyVoucher(codeOverride?: string) {
    const code = (codeOverride ?? voucherInput).trim().toUpperCase();
    setVoucherMsg(null);
    if (!code) {
      setAppliedVoucher(null);
      return;
    }
    const found = vouchers.find((v) => v.code.toUpperCase() === code);
    if (!found) {
      setAppliedVoucher(null);
      setVoucherMsg("Voucher code not found or inactive.");
      return;
    }
    const check = calculateVoucherDiscount(subtotal, found);
    if (check.error) {
      setAppliedVoucher(null);
      setVoucherMsg(check.error);
      return;
    }
    setVoucherInput(found.code);
    setAppliedVoucher(found);
    setVoucherMsg(`Applied ${found.code} (-${formatPhp(check.discount)})`);
  }

  async function handlePlaceOrder() {
    if (!farmId || items.length === 0) return;
    setError(null);
    setPlacing(true);

    try {
      const json = await placeOrder({
        farmId,
        deliveryTier: tier,
        paymentMethod,
        deliveryAddress: address,
        deliveryLat: buyerLat,
        deliveryLng: buyerLng,
        deliveryNotes: notes,
        voucherCode: appliedVoucher?.code ?? null,
        items: items.map((ci) => ({
          item_id: ci.item.id,
          qty: ci.qty,
        })),
      });

      clearCart();
      navigate(`/buyer/orders/${json.order_id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to place order."
      );
      setPlacing(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-4">
        <span className="w-14 h-14 mx-auto rounded-2xl bg-[#EDFFF4] text-[#047430] flex items-center justify-center">
          <ShoppingBasket className="w-7 h-7" />
        </span>
        <h1 className="text-xl font-extrabold text-slate-900">
          Your FreshKart basket is empty
        </h1>
        <p className="text-sm text-slate-500">
          Browse verified local farms or ask FreshKart AI to build a produce cart
          from your favorite Filipino dish.
        </p>
        <Link
          to="/buyer"
          className="inline-block px-6 py-3 rounded-2xl bg-[#05A845] hover:bg-[#047430] text-white text-sm font-bold"
        >
          Browse Fresh Farms
        </Link>
      </div>
    );
  }

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2 space-y-5">
        {/* Basket Items */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-bold uppercase text-[#047430]">
                Shopping From
              </span>
              <h1 className="text-lg font-extrabold text-slate-900">
                {farmName}
              </h1>
            </div>
            <span className="px-3 py-1 rounded-full bg-slate-100 text-xs font-bold text-slate-700">
              Total Weight: {totalWeightKg.toFixed(2)} kg
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {items.map(({ item, qty }) => (
              <div
                key={item.id}
                className="py-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-bold text-sm text-slate-900 truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatPhp(item.price)} / {item.unit_type} ({item.weight_kg} kg)
                  </p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="flex items-center gap-1.5 bg-slate-100 rounded-xl p-1">
                    <button
                      type="button"
                      onClick={() => updateQty(item.id, qty - 1)}
                      className="w-7 h-7 rounded-lg bg-white flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center text-xs font-bold">
                      {qty}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateQty(item.id, qty + 1)}
                      className="w-7 h-7 rounded-lg bg-white flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span className="w-20 text-right text-sm font-extrabold text-slate-900">
                    {formatPhp(Number(item.price) * qty)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeItem(item.id)}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Side-by-Side Delivery Tier Comparison */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
          <h2 className="font-extrabold text-base text-slate-900">
            Choose Delivery Tier (Compare Speed vs. Savings)
          </h2>

          <div className="grid sm:grid-cols-2 gap-3">
            {/* By-Batch (Default) */}
            <button
              type="button"
              onClick={() => setTier("BY_BATCH")}
              className={`text-left p-4 rounded-2xl border-2 transition cursor-pointer flex items-start gap-3 ${
                tier === "BY_BATCH"
                  ? "border-[#05A845] bg-[#EDFFF4]/60"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <GrabBatchChecklistIcon className="w-12 h-12 shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#047430]">
                    <Clock className="w-3.5 h-3.5" />
                    By-Batch Delivery
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#05A845] text-white text-[10px] font-bold">
                    LOWEST FEE
                  </span>
                </div>
                <p className="mt-1.5 text-xl font-extrabold text-slate-900 tabular-nums">
                  {formatPhp(byBatchBreakdown.deliveryFee)}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Grouped route • Saves{" "}
                  <strong className="text-[#047430]">
                    {formatPhp(
                      sameDayBreakdown.deliveryFee - byBatchBreakdown.deliveryFee
                    )}
                  </strong>{" "}
                  vs. Same-Day
                </p>
              </div>
            </button>

            {/* Same-Day Priority */}
            <button
              type="button"
              onClick={() => setTier("SAME_DAY")}
              className={`text-left p-4 rounded-2xl border-2 transition cursor-pointer flex items-start gap-3 ${
                tier === "SAME_DAY"
                  ? "border-amber-500 bg-amber-50/70"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <GrabExpressBoxIcon className="w-12 h-12 shrink-0" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold text-amber-700">
                    <Zap className="w-3.5 h-3.5" />
                    Same-Day Priority
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                    1–3 HRS SOLO
                  </span>
                </div>
                <p className="mt-1.5 text-xl font-extrabold text-slate-900 tabular-nums">
                  {formatPhp(sameDayBreakdown.deliveryFee)}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Immediate priority packing + solo rider dispatch
                </p>
              </div>
            </button>
          </div>
        </div>

        {/* Address & Payment */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
          <h2 className="font-extrabold text-base text-slate-900">
            Drop-Off Details &amp; Payment
          </h2>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                <MapPin className="w-3.5 h-3.5 inline mr-1 text-[#05A845]" />
                Pinned Delivery Address ({distanceKm.toFixed(1)} km from farm/hub)
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Gate / Landmark / Fragile Notes (shown to rider)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Blue gate beside bakery, call on arrival"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 mb-2">
              Payment Method
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(
                [
                  { id: "COD", label: "Cash on Delivery", icon: Banknote },
                  { id: "GCASH", label: "GCash", icon: CreditCard },
                  { id: "MAYA", label: "Maya", icon: CreditCard },
                  { id: "CARD", label: "Card", icon: CreditCard },
                ] as const
              ).map((pm) => {
                const Icon = pm.icon;
                const active = paymentMethod === pm.id;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id)}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-bold cursor-pointer ${
                      active
                        ? "border-[#05A845] bg-[#EDFFF4] text-[#047430]"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {pm.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Summary & Vouchers */}
      <div className="space-y-4">
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 sticky top-20">
          <h2 className="font-extrabold text-base text-slate-900">
            Order Summary
          </h2>

          {/* Vouchers */}
          <div className="space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={voucherInput}
                onChange={(e) => setVoucherInput(e.target.value)}
                placeholder="Promo code (e.g. FRESH50)"
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs uppercase"
              />
              <button
                type="button"
                onClick={() => handleApplyVoucher()}
                className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Apply
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {vouchers.slice(0, 3).map((v) => (
                <button
                  key={v.code}
                  type="button"
                  onClick={() => handleApplyVoucher(v.code)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EDFFF4] text-[#047430] text-[10px] font-bold cursor-pointer"
                >
                  <Tag className="w-2.5 h-2.5" />
                  {v.code}
                </button>
              ))}
            </div>
            {voucherMsg ? (
              <p className="text-[11px] font-semibold text-[#047430]">
                {voucherMsg}
              </p>
            ) : null}
          </div>

          <div className="space-y-2 text-xs border-t border-slate-100 pt-3">
            <div className="flex justify-between text-slate-600">
              <span>Produce Subtotal</span>
              <span className="font-semibold text-slate-900">
                {formatPhp(subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>
                Base Fare ({pricing.included_km} km incl.) +{" "}
                {activeBreakdown.extraKm.toFixed(1)} extra km
              </span>
              <span>
                {formatPhp(
                  activeBreakdown.baseFare + activeBreakdown.distanceFee
                )}
              </span>
            </div>
            {activeBreakdown.heavySurcharge > 0 ? (
              <div className="flex justify-between text-slate-600">
                <span>Heavy-Basket (&gt;{pricing.heavy_basket_kg} kg)</span>
                <span>+{formatPhp(activeBreakdown.heavySurcharge)}</span>
              </div>
            ) : null}
            {activeBreakdown.prioritySurcharge > 0 ? (
              <div className="flex justify-between text-amber-700 font-semibold">
                <span>Same-Day Priority Surcharge</span>
                <span>+{formatPhp(activeBreakdown.prioritySurcharge)}</span>
              </div>
            ) : null}
            {activeBreakdown.batchDiscount > 0 ? (
              <div className="flex justify-between text-[#047430] font-semibold">
                <span>By-Batch Route Discount</span>
                <span>-{formatPhp(activeBreakdown.batchDiscount)}</span>
              </div>
            ) : null}
            <div className="flex justify-between text-slate-600">
              <span>Platform Service Fee</span>
              <span>{formatPhp(activeBreakdown.serviceFee)}</span>
            </div>
            {activeBreakdown.voucherDiscount > 0 ? (
              <div className="flex justify-between text-[#047430] font-bold">
                <span>Voucher ({appliedVoucher?.code})</span>
                <span>-{formatPhp(activeBreakdown.voucherDiscount)}</span>
              </div>
            ) : null}
          </div>

          <div className="border-t border-slate-200 pt-3 flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900">Total Payable</span>
            <span className="text-2xl font-extrabold text-[#047430]">
              {formatPhp(activeBreakdown.total)}
            </span>
          </div>

          {!zoneStatus.allowed ? (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              Your pinned address is {zoneStatus.distanceFromCituKm} km from CIT-U. Delivery is restricted to within {zoneStatus.maxRadiusKm} km of CIT-U.{" "}
              <Link to="/buyer" className="underline font-bold">
                Re-pin inside CIT-U zone
              </Link>
            </div>
          ) : null}

          {error ? (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {error}
            </div>
          ) : null}

          <button
            type="button"
            disabled={placing || !zoneStatus.allowed}
            onClick={handlePlaceOrder}
            className="w-full py-3.5 rounded-2xl bg-[#05A845] hover:bg-[#047430] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer disabled:opacity-60"
          >
            {placing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCircle2 className="w-4 h-4" />
            )}
            Place {tier === "SAME_DAY" ? "Same-Day" : "By-Batch"} Order (
            {paymentMethod})
          </button>
        </div>
      </div>
    </div>
  );
}
