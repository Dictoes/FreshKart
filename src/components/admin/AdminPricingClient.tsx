"use client";

import { useState } from "react";
import { CheckCircle2, Plus, Save, Tag } from "lucide-react";
import { formatPhp } from "@/lib/format";
import { calculateDeliveryBreakdown } from "@/lib/pricing";
import {
  createAdminVoucher,
  toggleAdminVoucher,
  updateAdminPricing,
} from "@/lib/supabase/api";
import type { PricingConfig, Voucher } from "@/lib/types";

export function AdminPricingClient({
  initialPricing,
  initialVouchers,
}: {
  initialPricing: PricingConfig;
  initialVouchers: Voucher[];
}) {
  const [cfg, setCfg] = useState<PricingConfig>(initialPricing);
  const [vouchers, setVouchers] = useState<Voucher[]>(initialVouchers);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  // Voucher creation state
  const [code, setCode] = useState("");
  const [desc, setDesc] = useState("");
  const [discountType, setDiscountType] = useState<"flat" | "percent">("flat");
  const [discountValue, setDiscountValue] = useState("50");
  const minOrder = "250";

  const previewSameDay = calculateDeliveryBreakdown({
    subtotal: 300,
    distanceKm: 6,
    totalWeightKg: 3,
    tier: "SAME_DAY",
    pricing: cfg,
  });

  const previewByBatch = calculateDeliveryBreakdown({
    subtotal: 300,
    distanceKm: 6,
    totalWeightKg: 3,
    tier: "BY_BATCH",
    pricing: cfg,
  });

  async function savePricing(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await updateAdminPricing({
        base_fare: Number(cfg.base_fare),
        included_km: Number(cfg.included_km),
        per_km_rate: Number(cfg.per_km_rate),
        heavy_basket_kg: Number(cfg.heavy_basket_kg),
        heavy_basket_surcharge: Number(cfg.heavy_basket_surcharge),
        same_day_priority_surcharge: Number(cfg.same_day_priority_surcharge),
        by_batch_route_discount: Number(cfg.by_batch_route_discount),
        commission_rate_pct: Number(cfg.commission_rate_pct),
        service_fee: Number(cfg.service_fee),
      });
      setSaved(true);
    } catch {
      // Keep UI responsive
    }
    setSaving(false);
  }

  async function createVoucher(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || !desc.trim()) return;
    try {
      const voucher = await createAdminVoucher({
        code: code.trim().toUpperCase(),
        description: desc.trim(),
        discount_type: discountType,
        discount_value: Number(discountValue),
        min_order_amt: Number(minOrder),
      });
      setVouchers((prev) => [voucher, ...prev]);
      setCode("");
      setDesc("");
    } catch {
      // Keep UI responsive
    }
  }

  async function toggleVoucher(v: Voucher) {
    try {
      await toggleAdminVoucher(v.code, !v.active);
      setVouchers((prev) =>
        prev.map((x) => (x.code === v.code ? { ...x, active: !v.active } : x))
      );
    } catch {
      // Keep UI responsive
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={savePricing}
        className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Delivery Pricing &amp; Commission Rules
            </h1>
            <p className="text-xs text-slate-500">
              Configure Same-Day Priority surcharges, By-Batch route discounts, and platform commission.
            </p>
          </div>
          {saved ? (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#047430]">
              <CheckCircle2 className="w-4 h-4" />
              Pricing rules updated
            </span>
          ) : null}
        </div>

        <div className="grid sm:grid-cols-3 gap-4 text-xs">
          {(
            [
              ["base_fare", "Base Fare (₱)"],
              ["included_km", "Included Distance (km)"],
              ["per_km_rate", "Extra Per-km Rate (₱)"],
              ["heavy_basket_kg", "Heavy-Basket Threshold (kg)"],
              ["heavy_basket_surcharge", "Heavy-Basket Surcharge (₱)"],
              ["same_day_priority_surcharge", "Same-Day Priority Surcharge (₱)"],
              ["by_batch_route_discount", "By-Batch Route Discount (₱)"],
              ["commission_rate_pct", "Platform Commission (%)"],
              ["service_fee", "Platform Service Fee (₱)"],
            ] as [keyof PricingConfig, string][]
          ).map(([field, label]) => (
            <div key={field}>
              <label className="block font-semibold text-slate-700 mb-1">
                {label}
              </label>
              <input
                type="number"
                step="0.5"
                value={Number(cfg[field])}
                onChange={(e) =>
                  setCfg((prev) => ({
                    ...prev,
                    [field]: Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
            </div>
          ))}
        </div>

        {/* Live Fee Preview */}
        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 grid sm:grid-cols-2 gap-3 text-xs">
          <div>
            <span className="font-bold text-amber-700 block">
              Sample 6 km / 3 kg — Same-Day Priority Fee
            </span>
            <span className="text-lg font-extrabold text-slate-900">
              {formatPhp(previewSameDay.deliveryFee)}
            </span>
          </div>
          <div>
            <span className="font-bold text-[#047430] block">
              Sample 6 km / 3 kg — By-Batch Saver Fee
            </span>
            <span className="text-lg font-extrabold text-slate-900">
              {formatPhp(previewByBatch.deliveryFee)}
            </span>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-2xl bg-[#05A845] hover:bg-[#047430] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : "Save Pricing Rules"}
        </button>
      </form>

      {/* Promo Code / Voucher Generator */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
          <Tag className="w-4 h-4 text-[#05A845]" />
          Promo Code &amp; Voucher Generator
        </h2>

        <form onSubmit={createVoucher} className="grid sm:grid-cols-6 gap-2.5">
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="CODE (e.g. HARVEST30)"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs uppercase"
          />
          <input
            type="text"
            required
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Description"
            className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <select
            value={discountType}
            onChange={(e) =>
              setDiscountType(e.target.value as "flat" | "percent")
            }
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
          >
            <option value="flat">Flat ₱</option>
            <option value="percent">Percent %</option>
          </select>
          <input
            type="number"
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            placeholder="Value"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center justify-center gap-1 py-2 px-3 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create
          </button>
        </form>

        <div className="divide-y divide-slate-100 text-xs">
          {vouchers.map((v) => (
            <div
              key={v.code}
              className="py-2.5 flex items-center justify-between gap-3"
            >
              <div>
                <span className="font-extrabold text-slate-900">{v.code}</span>
                <span className="ml-2 text-slate-500">{v.description}</span>
              </div>
              <button
                type="button"
                onClick={() => toggleVoucher(v)}
                className={`px-3 py-1 rounded-full font-bold cursor-pointer ${
                  v.active
                    ? "bg-[#EDFFF4] text-[#047430]"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {v.active ? "Active" : "Paused"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
