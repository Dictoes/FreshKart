"use client";

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Camera,
  CheckCircle2,
  Loader2,
  Navigation,
  Sparkles,
  XCircle,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { invokeAiAssistant, updateDelivery } from "@/lib/supabase/api";
import { DynamicLiveTrackingMap } from "@/components/maps/DynamicMaps";
import { OrderChat } from "@/components/OrderChat";
import { DELIVERY_STATUS_META, formatPhp } from "@/lib/format";
import type { DeliveryStatus } from "@/lib/types";

export interface ActiveDeliveryItem {
  id: string;
  order_id: string;
  batch_id: string | null;
  status: DeliveryStatus;
  pickup_photo: string | null;
  dropoff_photo: string | null;
  rider_lat: number | null;
  rider_lng: number | null;
  rider_payout: number;
  cod_amount: number;
  cod_collected: boolean;
  orders: {
    id: string;
    order_number: string;
    status?: string;
    delivery_tier: string;
    payment_method: string;
    delivery_address: string;
    delivery_lat: number;
    delivery_lng: number;
    delivery_notes: string | null;
    farms: {
      farm_name: string;
      address: string;
      lat: number;
      lng: number;
      hub?: { name: string; lat: number; lng: number } | null;
    } | null;
    order_items: { id: string; item_name: string; qty: number; unit_type: string }[];
  };
}

const SAMPLE_PROOF_URL =
  "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80";

async function uploadProofFile(deliveryId: string, kind: "pickup" | "dropoff", file: File) {
  const supabase = createClient();
  const ext = file.name.split(".").pop() || "jpg";
  const path = `${deliveryId}/${kind}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage
    .from("delivery-proofs")
    .upload(path, file, { upsert: true });
  if (error) return SAMPLE_PROOF_URL;
  const { data } = supabase.storage.from("delivery-proofs").getPublicUrl(path);
  return data.publicUrl;
}

export function RiderActiveClient({
  currentUserId,
  initialDeliveries,
}: {
  currentUserId: string;
  initialDeliveries: ActiveDeliveryItem[];
}) {
  const [deliveries, setDeliveries] =
    useState<ActiveDeliveryItem[]>(initialDeliveries);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [aiSummary, setAiSummary] = useState<{
    headline: string;
    checklist: string[];
    mode: string;
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const reload = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("deliveries")
      .select(
        "*, orders!inner(id, order_number, status, delivery_tier, payment_method, delivery_address, delivery_lat, delivery_lng, delivery_notes, farms(farm_name, address, lat, lng, hub:collection_hubs(name, lat, lng)), order_items(id, item_name, qty, unit_type))"
      )
      .eq("rider_id", currentUserId)
      .in("status", ["ASSIGNED", "PICKED_UP"])
      .order("claimed_at", { ascending: true });
    if (data) setDeliveries(data as unknown as ActiveDeliveryItem[]);
  }, [currentUserId]);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`rider-active-${currentUserId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "deliveries" },
        () => reload()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => reload()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId, reload]);

  async function handleAction(
    d: ActiveDeliveryItem,
    action: "PICKUP" | "DELIVER" | "CANCEL_BEFORE_PICKUP" | "UPDATE_GPS",
    file?: File
  ) {
    setActionError(null);
    setBusyId(d.id);
    const originLat = d.orders.farms?.hub?.lat ?? d.orders.farms?.lat ?? 10.2926;
    const originLng = d.orders.farms?.hub?.lng ?? d.orders.farms?.lng ?? 123.8981;

    let photoUrl: string | undefined;
    if (action === "PICKUP" || action === "DELIVER") {
      photoUrl = file
        ? await uploadProofFile(d.id, action === "PICKUP" ? "pickup" : "dropoff", file)
        : SAMPLE_PROOF_URL;
    }

    const nextLat =
      action === "UPDATE_GPS"
        ? ((d.rider_lat ?? originLat) + d.orders.delivery_lat) / 2
        : originLat;
    const nextLng =
      action === "UPDATE_GPS"
        ? ((d.rider_lng ?? originLng) + d.orders.delivery_lng) / 2
        : originLng;

    try {
      await updateDelivery(d.id, {
        action,
        photoUrl,
        riderLat: nextLat,
        riderLng: nextLng,
        codCollected: true,
      });
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Unable to update delivery status."
      );
    }

    await reload();
    setBusyId(null);
  }

  async function generateAiSummary() {
    setAiLoading(true);
    try {
      const json = await invokeAiAssistant<{
        mode: string;
        headline: string;
        checklist: string[];
      }>({ action: "rider-summary" });
      setAiSummary(json);
    } catch {
      // Keep UI responsive
    }
    setAiLoading(false);
  }

  if (deliveries.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3">
        <h1 className="text-xl font-extrabold text-slate-900">
          No Active Deliveries
        </h1>
        <p className="text-sm text-slate-500">
          Claim a solo Same-Day job or a multi-drop By-Batch route from the Jobs Feed.
        </p>
        <Link
          to="/rider"
          className="inline-block px-5 py-2.5 rounded-2xl bg-[#05A845] text-white text-sm font-bold"
        >
          Browse Available Jobs →
        </Link>
      </div>
    );
  }

  const first = deliveries[0];
  const originLat =
    first.orders.farms?.hub?.lat ?? first.orders.farms?.lat ?? 10.2926;
  const originLng =
    first.orders.farms?.hub?.lng ?? first.orders.farms?.lng ?? 123.8981;

  return (
    <div className="space-y-6">
      {actionError ? (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
          {actionError}
        </div>
      ) : null}

      {/* AI Multi-Drop Summary Banner */}
      <div className="bg-slate-900 text-white rounded-3xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase text-[#05A845]">
              Active Route ({deliveries.length} stop{deliveries.length > 1 ? "s" : ""})
            </span>
            <h1 className="text-lg font-extrabold">
              AI Multi-Drop Note &amp; COD Summarizer
            </h1>
          </div>
          <button
            type="button"
            disabled={aiLoading}
            onClick={generateAiSummary}
            className="px-4 py-2 rounded-xl bg-[#05A845] hover:bg-[#047430] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {aiLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            Summarize Stops &amp; COD
          </button>
        </div>

        {aiSummary ? (
          <div className="bg-white/10 rounded-2xl p-3.5 text-xs space-y-2">
            <p className="font-bold text-[#05A845]">{aiSummary.headline}</p>
            <ul className="space-y-1 list-disc pl-4 text-slate-200">
              {aiSummary.checklist.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {/* Live Map */}
      <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-2">
        <h2 className="font-bold text-sm text-slate-900">
          Active Route Map (Farm/Hub → Buyer Drops)
        </h2>
        <DynamicLiveTrackingMap
          origin={{
            lat: originLat,
            lng: originLng,
            label:
              first.orders.farms?.hub?.name ||
              first.orders.farms?.farm_name ||
              "Pickup",
          }}
          stops={deliveries.map((d) => ({
            lat: d.orders.delivery_lat,
            lng: d.orders.delivery_lng,
            label: `${d.orders.order_number}: ${d.orders.delivery_address}`,
          }))}
          rider={
            first.rider_lat && first.rider_lng
              ? {
                  lat: first.rider_lat,
                  lng: first.rider_lng,
                  label: "You (Rider)",
                }
              : null
          }
        />
      </div>

      {/* Stop Cards */}
      <div className="space-y-5">
        {deliveries.map((d, idx) => {
          const meta = DELIVERY_STATUS_META[d.status];
          const busy = busyId === d.id;
          return (
            <div
              key={d.id}
              className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-base text-slate-900">
                      Stop {idx + 1}: {d.orders.order_number}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${meta.colorClass}`}
                    >
                      {meta.label}
                    </span>
                    {d.orders.status ? (
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                        Farm: {d.orders.status}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    Pickup: {d.orders.farms?.hub?.name || d.orders.farms?.farm_name}
                  </p>
                  <p className="text-xs text-slate-600">
                    Drop-off: <strong>{d.orders.delivery_address}</strong>
                  </p>
                  {d.orders.delivery_notes ? (
                    <p className="text-xs text-amber-700 mt-1">
                      Gate Note: {d.orders.delivery_notes}
                    </p>
                  ) : null}
                </div>

                <div className="text-right">
                  <span className="text-base font-extrabold text-[#047430] block">
                    Payout: {formatPhp(d.rider_payout)}
                  </span>
                  <span className="text-xs font-bold text-slate-700">
                    COD: {formatPhp(d.cod_amount)}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {d.status === "ASSIGNED" ? (
                  <>
                    <label className="px-4 py-2.5 rounded-xl bg-[#05A845] hover:bg-[#047430] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                      <Camera className="w-4 h-4" />
                      Upload Pickup Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleAction(d, "PICKUP", f);
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction(d, "PICKUP")}
                      className="px-4 py-2.5 rounded-xl bg-emerald-50 text-[#047430] border border-[#05A845]/30 text-xs font-bold cursor-pointer"
                    >
                      Quick Verify Pickup Proof
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction(d, "CANCEL_BEFORE_PICKUP")}
                      className="px-3.5 py-2.5 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" />
                      Release Job
                    </button>
                  </>
                ) : null}

                {d.status === "PICKED_UP" ? (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction(d, "UPDATE_GPS")}
                      className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-slate-50"
                    >
                      <Navigation className="w-4 h-4 text-amber-500" />
                      Simulate Move Toward Buyer
                    </button>
                    <label className="px-4 py-2.5 rounded-xl bg-[#05A845] hover:bg-[#047430] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer">
                      <Camera className="w-4 h-4" />
                      Upload Drop-Off Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleAction(d, "DELIVER", f);
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAction(d, "DELIVER")}
                      className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 text-[#05A845]" />
                      Complete Drop-Off &amp; Confirm COD
                    </button>
                  </>
                ) : null}
              </div>

              <OrderChat
                orderId={d.order_id}
                currentUserId={currentUserId}
                currentRole="rider"
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
