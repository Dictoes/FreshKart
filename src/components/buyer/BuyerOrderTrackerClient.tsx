"use client";

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Star,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import {
  submitOrderDispute,
  submitOrderReview,
  updateOrderStatus,
} from "@/lib/supabase/api";
import { DynamicLiveTrackingMap } from "@/components/maps/DynamicMaps";
import { OrderChat } from "@/components/OrderChat";
import { formatDateTime, formatPhp, ORDER_STATUS_META } from "@/lib/format";
import type { DeliveryRecord, Order, OrderStatus } from "@/lib/types";

const STEPS: OrderStatus[] = [
  "PENDING",
  "PREPARING",
  "READY",
  "PICKED_UP",
  "DELIVERED",
];

export function BuyerOrderTrackerClient({
  initialOrder,
  initialReviewExists,
  currentUserId,
}: {
  initialOrder: Order;
  initialReviewExists: boolean;
  currentUserId: string;
}) {
  const [order, setOrder] = useState<Order>(initialOrder);
  const [reviewSubmitted, setReviewSubmitted] = useState(initialReviewExists);
  const [farmRating, setFarmRating] = useState(5);
  const [riderRating, setRiderRating] = useState(5);
  const [comment, setComment] = useState("");
  const [disputeReason, setDisputeReason] = useState("Damaged Produce");
  const [disputeDesc, setDisputeDesc] = useState("");
  const [disputeMsg, setDisputeMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const delivery: DeliveryRecord | undefined = Array.isArray(order.deliveries)
    ? order.deliveries[0]
    : order.deliveries;

  useEffect(() => {
    const supabase = createClient();

    async function refreshOrder() {
      const { data } = await supabase
        .from("orders")
        .select("*, farms(*, hub:collection_hubs(*)), order_items(*), deliveries(*)")
        .eq("id", initialOrder.id)
        .single();
      if (data) setOrder(data as Order);
    }

    const channel = supabase
      .channel(`buyer-order-${initialOrder.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
          filter: `id=eq.${initialOrder.id}`,
        },
        () => refreshOrder()
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "deliveries",
          filter: `order_id=eq.${initialOrder.id}`,
        },
        () => refreshOrder()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [initialOrder.id]);

  async function handleOrderAction(
    action: "APPROVE_SWAP" | "PARTIAL_REFUND_SWAP" | "CANCEL"
  ) {
    setBusy(true);
    try {
      await updateOrderStatus(order.id, action);
      const supabase = createClient();
      const { data } = await supabase
        .from("orders")
        .select("*, farms(*, hub:collection_hubs(*)), order_items(*), deliveries(*)")
        .eq("id", order.id)
        .single();
      if (data) setOrder(data as Order);
    } catch {
      // Keep UI responsive
    }
    setBusy(false);
  }

  async function submitRating(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await submitOrderReview(order, {
        farmRating,
        riderRating,
        comment,
      });
      setReviewSubmitted(true);
    } catch {
      // Keep UI responsive
    }
    setBusy(false);
  }

  async function submitDispute(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setDisputeMsg(null);
    try {
      await submitOrderDispute({
        orderId: order.id,
        reason: disputeReason,
        description: disputeDesc,
      });
      setDisputeMsg("Freshness claim submitted to Admin & AI Triage.");
      setDisputeDesc("");
    } catch (err) {
      setDisputeMsg(
        err instanceof Error ? err.message : "Unable to submit claim."
      );
    }
    setBusy(false);
  }

  const meta = ORDER_STATUS_META[order.status];
  const stepIndex = STEPS.indexOf(
    order.status === "SWAP_REQUESTED" ? "PREPARING" : order.status
  );

  const originLat = order.farms?.hub?.lat ?? order.farms?.lat ?? 10.2926;
  const originLng = order.farms?.hub?.lng ?? order.farms?.lng ?? 123.8981;

  return (
    <div className="space-y-5">
      <Link
        to="/buyer/orders"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#047430]"
      >
        <ArrowLeft className="w-4 h-4" />
        All Orders
      </Link>

      {/* Status Header */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-extrabold text-slate-900">
                Order {order.order_number}
              </h1>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${meta.colorClass}`}
              >
                {meta.label}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {order.farms?.farm_name} • {meta.description}
            </p>
          </div>
          <div className="text-right">
            <span className="text-lg font-extrabold text-slate-900 block">
              {formatPhp(order.total)}
            </span>
            <span className="text-xs text-slate-500">
              {order.delivery_tier === "SAME_DAY"
                ? "Same-Day Priority"
                : `By-Batch (${order.batch_window || "Scheduled"})`}
            </span>
          </div>
        </div>

        {/* Stepper */}
        {order.status !== "CANCELLED" ? (
          <div className="grid grid-cols-5 gap-2 pt-2">
            {STEPS.map((st, idx) => {
              const done = idx <= stepIndex;
              return (
                <div key={st} className="space-y-1">
                  <div
                    className={`h-2 rounded-full ${
                      done ? "bg-[#05A845]" : "bg-slate-200"
                    }`}
                  />
                  <span
                    className={`block text-[10px] font-bold text-center ${
                      done ? "text-[#047430]" : "text-slate-400"
                    }`}
                  >
                    {st.replace("_", " ")}
                  </span>
                </div>
              );
            })}
          </div>
        ) : null}

        {/* Swap Exception Banner */}
        {order.status === "SWAP_REQUESTED" && order.swap_proposal ? (
          <div className="p-4 rounded-2xl bg-orange-50 border border-orange-200 space-y-3">
            <div className="flex items-center gap-2 text-orange-800 font-bold text-sm">
              <AlertTriangle className="w-4 h-4" />
              Farmer Requested Out-of-Stock Swap
            </div>
            <p className="text-xs text-slate-700">
              <strong>{order.swap_proposal.out_of_stock_item_name}</strong> ran
              out today. Proposed substitute:{" "}
              <strong>
                {order.swap_proposal.proposed_substitute_name || "No substitute"}
              </strong>
              . Note: {order.swap_proposal.note}
            </p>
            <div className="flex flex-wrap gap-2">
              {order.swap_proposal.proposed_substitute_name ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleOrderAction("APPROVE_SWAP")}
                  className="px-4 py-2 rounded-xl bg-[#05A845] text-white text-xs font-bold cursor-pointer"
                >
                  Approve Swap
                </button>
              ) : null}
              <button
                type="button"
                disabled={busy}
                onClick={() => handleOrderAction("PARTIAL_REFUND_SWAP")}
                className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold cursor-pointer"
              >
                Accept Partial Refund (-
                {formatPhp(order.swap_proposal.partial_refund_amount)})
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleOrderAction("CANCEL")}
                className="px-4 py-2 rounded-xl bg-white border border-rose-200 text-rose-700 text-xs font-bold cursor-pointer"
              >
                Cancel Order
              </button>
            </div>
          </div>
        ) : null}

        {order.status === "PENDING" ? (
          <div>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleOrderAction("CANCEL")}
              className="px-3.5 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold hover:bg-rose-50 cursor-pointer"
            >
              Cancel Pending Order
            </button>
          </div>
        ) : null}
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        {/* Live Map & Freshness Photos */}
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-3">
            <h2 className="font-bold text-sm text-slate-900">
              Live Delivery Map
            </h2>
            <DynamicLiveTrackingMap
              origin={{
                lat: originLat,
                lng: originLng,
                label: order.farms?.farm_name || "Farm",
              }}
              stops={[
                {
                  lat: order.delivery_lat,
                  lng: order.delivery_lng,
                  label: order.delivery_address,
                },
              ]}
              rider={
                delivery?.rider_lat && delivery?.rider_lng
                  ? {
                      lat: delivery.rider_lat,
                      lng: delivery.rider_lng,
                      label: "Assigned Rider",
                    }
                  : null
              }
            />
          </div>

          {(delivery?.pickup_photo || delivery?.dropoff_photo) && (
            <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-3">
              <h2 className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-[#05A845]" />
                Freshness Verification Photos
              </h2>
              <div className="grid grid-cols-2 gap-3">
                {delivery.pickup_photo ? (
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-500">
                      Farm Pickup Proof
                    </span>
                    <img
                      src={delivery.pickup_photo}
                      alt="Pickup freshness proof"
                      className="w-full h-32 object-cover rounded-xl border border-slate-200"
                    />
                  </div>
                ) : null}
                {delivery.dropoff_photo ? (
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold text-slate-500">
                      Drop-Off Proof
                    </span>
                    <img
                      src={delivery.dropoff_photo}
                      alt="Dropoff proof"
                      className="w-full h-32 object-cover rounded-xl border border-slate-200"
                    />
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </div>

        {/* Items + Chat + Post-delivery actions */}
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-2">
            <h2 className="font-bold text-sm text-slate-900">
              Packed Produce Items
            </h2>
            <div className="divide-y divide-slate-100 text-xs">
              {(order.order_items ?? []).map((it) => (
                <div key={it.id} className="py-2 flex justify-between">
                  <span>
                    <strong>{it.qty}×</strong> {it.item_name} ({it.unit_type})
                    {it.substitution_note ? (
                      <span className="block text-[11px] text-amber-700">
                        {it.substitution_note}
                      </span>
                    ) : null}
                  </span>
                  <span className="font-bold">
                    {formatPhp(Number(it.unit_price) * it.qty)}
                  </span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-slate-400 pt-1">
              Placed {formatDateTime(order.created_at)} •{" "}
              {order.payment_method} ({order.payment_status})
            </p>
          </div>

          <OrderChat
            orderId={order.id}
            currentUserId={currentUserId}
            currentRole="buyer"
          />

          {order.status === "DELIVERED" ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-4 space-y-4">
              {reviewSubmitted ? (
                <div className="flex items-center gap-2 text-xs font-bold text-[#047430]">
                  <CheckCircle2 className="w-4 h-4" />
                  Thank you for rating the farm &amp; rider!
                </div>
              ) : (
                <form onSubmit={submitRating} className="space-y-3">
                  <h3 className="font-bold text-sm text-slate-900">
                    Rate Your Farm &amp; Rider
                  </h3>
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="block font-semibold mb-1">
                        Farm Freshness
                      </span>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setFarmRating(n)}
                            className="cursor-pointer"
                          >
                            <Star
                              className={`w-5 h-5 ${
                                n <= farmRating
                                  ? "text-amber-500 fill-amber-400"
                                  : "text-slate-300"
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <span className="block font-semibold mb-1">
                        Delivery Rider
                      </span>
                      <div className="flex gap-1">
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setRiderRating(n)}
                            className="cursor-pointer"
                          >
                            <Star
                              className={`w-5 h-5 ${
                                n <= riderRating
                                  ? "text-amber-500 fill-amber-400"
                                  : "text-slate-300"
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Share a quick review..."
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-xl bg-[#05A845] text-white text-xs font-bold cursor-pointer"
                  >
                    Submit Ratings
                  </button>
                </form>
              )}

              <form
                onSubmit={submitDispute}
                className="border-t border-slate-100 pt-3 space-y-2"
              >
                <h3 className="font-bold text-xs text-slate-700">
                  Report Missing or Damaged Produce
                </h3>
                <select
                  value={disputeReason}
                  onChange={(e) => setDisputeReason(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option>Damaged Produce</option>
                  <option>Missing Item</option>
                  <option>Wrong Weight / Unit</option>
                </select>
                <textarea
                  value={disputeDesc}
                  onChange={(e) => setDisputeDesc(e.target.value)}
                  rows={2}
                  placeholder="Describe the issue and affected items..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                {disputeMsg ? (
                  <p className="text-xs font-semibold text-[#047430]">
                    {disputeMsg}
                  </p>
                ) : null}
                <button
                  type="submit"
                  disabled={busy || disputeDesc.trim().length < 10}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 text-xs font-bold hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                >
                  Submit Freshness Claim
                </button>
              </form>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
