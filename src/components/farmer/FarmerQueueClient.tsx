"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Bell,
  BellOff,
  CheckCircle2,
  Clock,
  Package,
  RefreshCw,
  Volume2,
  Zap,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { updateOrderStatus } from "@/lib/supabase/api";
import { formatDateTime, formatPhp, ORDER_STATUS_META } from "@/lib/format";
import type { Farm, Order, ProduceItem } from "@/lib/types";

function playAlertChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.35);
  } catch {
    // Audio playback blocked before user gesture
  }
}

export function FarmerQueueClient({
  farm,
  farms,
  initialOrders,
  produceItems,
}: {
  farm: Farm | null;
  farms?: Farm[];
  initialOrders: Order[];
  produceItems: ProduceItem[];
}) {
  const farmList = useMemo(
    () => (farms && farms.length > 0 ? farms : farm ? [farm] : []),
    [farm, farms]
  );
  const farmIds = useMemo(() => farmList.map((f) => f.id), [farmList]);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [swapOrder, setSwapOrder] = useState<Order | null>(null);
  const [outItemId, setOutItemId] = useState("");
  const [subItemId, setSubItemId] = useState("");
  const [swapNote, setSwapNote] = useState("Harvest ran low; offering crisp substitute.");

  const reloadOrders = useCallback(async () => {
    if (farmIds.length === 0) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("orders")
      .select("*, farms(farm_name), order_items(*), deliveries(*)")
      .in("farm_id", farmIds)
      .order("created_at", { ascending: false });
    if (data) setOrders(data as Order[]);
  }, [farmIds]);

  useEffect(() => {
    if (farmIds.length === 0) return;
    const supabase = createClient();

    const channel = supabase
      .channel(`farmer-orders-${farmIds[0]}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "orders",
        },
        (payload) => {
          const newFarmId = (payload.new as { farm_id?: string } | null)?.farm_id;
          if (
            payload.eventType === "INSERT" &&
            soundEnabled &&
            newFarmId &&
            farmIds.includes(newFarmId)
          ) {
            playAlertChime();
          }
          reloadOrders();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "deliveries",
        },
        () => {
          reloadOrders();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [farmIds, reloadOrders, soundEnabled]);

  const activeOrders = useMemo(
    () => orders.filter((o) => !["DELIVERED", "CANCELLED"].includes(o.status)),
    [orders]
  );

  const sameDayOrders = useMemo(
    () => activeOrders.filter((o) => o.delivery_tier === "SAME_DAY"),
    [activeOrders]
  );

  const byBatchGroups = useMemo(() => {
    const map = new Map<string, Order[]>();
    for (const o of activeOrders.filter((x) => x.delivery_tier === "BY_BATCH")) {
      const key = o.batch_window || "Next Batch Window";
      map.set(key, [...(map.get(key) ?? []), o]);
    }
    return [...map.entries()];
  }, [activeOrders]);

  async function triggerAction(
    orderId: string,
    action: "ACCEPT" | "READY" | "DECLINE"
  ) {
    setBusyId(orderId);
    try {
      await updateOrderStatus(orderId, action);
      await reloadOrders();
    } catch {
      // Keep UI responsive
    }
    setBusyId(null);
  }

  async function submitSwap(e: React.FormEvent) {
    e.preventDefault();
    if (!swapOrder || !outItemId) return;
    const outItem = swapOrder.order_items?.find((i) => i.id === outItemId);
    if (!outItem) return;
    const subItem = produceItems.find((p) => p.id === subItemId) || null;

    setBusyId(swapOrder.id);
    try {
      await updateOrderStatus(swapOrder.id, "REQUEST_SWAP", {
        out_of_stock_item_id: outItem.id,
        out_of_stock_item_name: outItem.item_name,
        proposed_substitute_id: subItem?.id ?? null,
        proposed_substitute_name: subItem?.name ?? null,
        proposed_substitute_price: subItem ? Number(subItem.price) : null,
        partial_refund_amount: Number(outItem.unit_price) * outItem.qty,
        note: swapNote,
      });
      setSwapOrder(null);
      await reloadOrders();
    } catch {
      // Keep UI responsive
    }
    setBusyId(null);
  }

  if (farmList.length === 0) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3">
        <h1 className="text-xl font-extrabold text-slate-900">
          Set Up Your Farm Profile First
        </h1>
        <p className="text-sm text-slate-500">
          Create your farm storefront, pin your pickup gate, and set your daily
          batch cutoff time to start receiving orders.
        </p>
        <Link
          to="/farmer/profile"
          className="inline-block px-5 py-2.5 rounded-2xl bg-[#05A845] text-white text-sm font-bold"
        >
          Configure Farm Profile →
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase text-[#047430]">
            Live Farm Order Queue
          </span>
          <h1 className="text-xl font-extrabold text-slate-900">
            {farmList.length > 1
              ? `All Cebu Farms (${farmList.length})`
              : farmList[0]?.farm_name}
          </h1>
          <p className="text-xs text-slate-500">
            {farmList.length > 1
              ? `${farmList.map((f) => f.farm_name).join(" • ")} • `
              : ""}
            {activeOrders.length} active orders • {sameDayOrders.length} Priority
            Same-Day
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSoundEnabled((v) => !v);
              if (!soundEnabled) playAlertChime();
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              soundEnabled
                ? "bg-[#EDFFF4] border-[#05A845]/30 text-[#047430]"
                : "bg-slate-100 border-slate-200 text-slate-500"
            }`}
          >
            {soundEnabled ? (
              <Bell className="w-4 h-4" />
            ) : (
              <BellOff className="w-4 h-4" />
            )}
            {soundEnabled ? "Sound Alerts On" : "Muted"}
          </button>
          <button
            type="button"
            onClick={() => playAlertChime()}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            title="Test alert chime"
          >
            <Volume2 className="w-4 h-4" />
            Test Chime
          </button>
        </div>
      </div>

      {/* Priority Same-Day Section */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-500" />
          <h2 className="font-extrabold text-base text-slate-900">
            Priority Same-Day Orders (Pack Immediately)
          </h2>
        </div>

        {sameDayOrders.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 text-xs text-slate-500">
            No pending Same-Day Priority orders right now.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {sameDayOrders.map((order) => (
              <OrderQueueCard
                key={order.id}
                order={order}
                busy={busyId === order.id}
                onAction={triggerAction}
                onOpenSwap={() => {
                  setSwapOrder(order);
                  setOutItemId(order.order_items?.[0]?.id ?? "");
                }}
              />
            ))}
          </div>
        )}
      </section>

      {/* By-Batch Section with Consolidated Packing List */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#05A845]" />
          <h2 className="font-extrabold text-base text-slate-900">
            By-Batch Delivery Windows (Grouped Packing)
          </h2>
        </div>

        {byBatchGroups.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 text-xs text-slate-500">
            No active By-Batch orders right now.
          </div>
        ) : (
          byBatchGroups.map(([windowName, batchOrders]) => {
            const packingTally = new Map<
              string,
              { name: string; unit: string; totalQty: number; totalKg: number }
            >();
            for (const bo of batchOrders) {
              for (const oi of bo.order_items ?? []) {
                const key = `${oi.item_name}:${oi.unit_type}`;
                const curr = packingTally.get(key) ?? {
                  name: oi.item_name,
                  unit: oi.unit_type,
                  totalQty: 0,
                  totalKg: 0,
                };
                curr.totalQty += oi.qty;
                curr.totalKg += Number(oi.weight_kg) * oi.qty;
                packingTally.set(key, curr);
              }
            }

            return (
              <div
                key={windowName}
                className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase text-[#047430]">
                      Scheduled Batch Cutoff
                    </span>
                    <h3 className="font-extrabold text-base text-slate-900">
                      {windowName} ({batchOrders.length} orders)
                    </h3>
                  </div>
                </div>

                {/* Consolidated Batch Packing List */}
                <div className="rounded-2xl bg-[#EDFFF4]/60 border border-[#05A845]/20 p-3.5">
                  <p className="text-xs font-extrabold text-[#047430] mb-2 flex items-center gap-1.5">
                    <Package className="w-4 h-4" />
                    Consolidated Batch Packing List (Weigh &amp; Wash Together)
                  </p>
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {[...packingTally.values()].map((row) => (
                      <div
                        key={`${row.name}-${row.unit}`}
                        className="bg-white rounded-xl px-3 py-2 text-xs flex items-center justify-between border border-slate-100"
                      >
                        <span className="font-semibold text-slate-800">
                          {row.name} ({row.unit})
                        </span>
                        <span className="font-extrabold text-[#047430]">
                          {row.totalQty}× ({row.totalKg.toFixed(2)} kg)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  {batchOrders.map((order) => (
                    <OrderQueueCard
                      key={order.id}
                      order={order}
                      busy={busyId === order.id}
                      onAction={triggerAction}
                      onOpenSwap={() => {
                        setSwapOrder(order);
                        setOutItemId(order.order_items?.[0]?.id ?? "");
                      }}
                    />
                  ))}
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Swap Modal */}
      {swapOrder ? (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={submitSwap}
            className="bg-white rounded-3xl max-w-md w-full p-5 space-y-4 shadow-xl"
          >
            <h3 className="font-extrabold text-base text-slate-900">
              Propose Out-of-Stock Swap ({swapOrder.order_number})
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Item Out of Stock
              </label>
              <select
                value={outItemId}
                onChange={(e) => setOutItemId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                {(swapOrder.order_items ?? []).map((oi) => (
                  <option key={oi.id} value={oi.id}>
                    {oi.item_name} ({oi.qty}× {oi.unit_type})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Suggested In-Stock Substitute (optional)
              </label>
              <select
                value={subItemId}
                onChange={(e) => setSubItemId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                <option value="">No substitute (offer partial refund)</option>
                {produceItems
                  .filter((p) => !p.is_sold_out && p.stock_qty > 0)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.unit_type} — {formatPhp(p.price)})
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Note to Buyer
              </label>
              <input
                type="text"
                value={swapNote}
                onChange={(e) => setSwapNote(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSwapOrder(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold cursor-pointer"
              >
                Send Swap Request
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}

function OrderQueueCard({
  order,
  busy,
  onAction,
  onOpenSwap,
}: {
  order: Order;
  busy: boolean;
  onAction: (id: string, action: "ACCEPT" | "READY" | "DECLINE") => void;
  onOpenSwap: () => void;
}) {
  const meta = ORDER_STATUS_META[order.status];
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-sm text-slate-900">
              {order.order_number}
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.colorClass}`}
            >
              {meta.label}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {order.farms?.farm_name ? `${order.farms.farm_name} • ` : ""}
            {order.delivery_address} • {formatDateTime(order.created_at)}
          </p>
        </div>
        <span className="font-extrabold text-sm text-[#047430]">
          {formatPhp(order.subtotal)}
        </span>
      </div>

      <ul className="space-y-1 text-xs text-slate-700 bg-slate-50 rounded-xl p-2.5">
        {(order.order_items ?? []).map((oi) => (
          <li key={oi.id} className="flex justify-between">
            <span>
              <strong>{oi.qty}×</strong> {oi.item_name} ({oi.unit_type})
            </span>
            <span>{formatPhp(Number(oi.unit_price) * oi.qty)}</span>
          </li>
        ))}
      </ul>

      {order.delivery_notes ? (
        <p className="text-[11px] text-slate-500">
          Note: <em>{order.delivery_notes}</em>
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2 pt-1">
        {order.status === "PENDING" ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction(order.id, "ACCEPT")}
              className="px-3.5 py-2 rounded-xl bg-[#05A845] hover:bg-[#047430] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Accept &amp; Pack
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction(order.id, "DECLINE")}
              className="px-3 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold cursor-pointer"
            >
              Decline
            </button>
          </>
        ) : null}

        {order.status === "PREPARING" ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => onAction(order.id, "READY")}
              className="px-3.5 py-2 rounded-xl bg-[#05A845] hover:bg-[#047430] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Package className="w-3.5 h-3.5" />
              Mark Ready for Pickup
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onOpenSwap}
              className="px-3 py-2 rounded-xl border border-amber-300 text-amber-800 bg-amber-50 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Out-of-Stock Swap
            </button>
          </>
        ) : null}

        {order.status === "SWAP_REQUESTED" ? (
          <span className="inline-flex items-center gap-1 text-xs font-semibold text-orange-700">
            <AlertTriangle className="w-3.5 h-3.5" />
            Waiting for buyer swap approval...
          </span>
        ) : null}

        {order.status === "READY" ? (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#047430]">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Broadcasted to FreshKart Riders
          </span>
        ) : null}
      </div>
    </div>
  );
}
