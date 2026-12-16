"use client";

import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bike, Clock, Layers, MapPin, Power, Zap } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { claimDeliveryJobs } from "@/lib/supabase/api";
import { formatPhp } from "@/lib/format";
import type { UserProfile } from "@/lib/types";

export interface OpenDeliveryJob {
  id: string;
  order_id: string;
  batch_id: string | null;
  rider_payout: number;
  cod_amount: number;
  orders: {
    id: string;
    order_number: string;
    status: string;
    delivery_tier: "SAME_DAY" | "BY_BATCH";
    batch_window: string | null;
    distance_km: number;
    delivery_address: string;
    delivery_notes: string | null;
    farms: {
      farm_name: string;
      address: string;
      hub?: { name: string } | null;
    } | null;
  };
}

function getFarmPrepBadge(orderStatus?: string) {
  switch (orderStatus) {
    case "READY":
      return {
        label: "Ready for Pickup",
        cls: "bg-emerald-100 text-emerald-800 border-emerald-200",
      };
    case "PREPARING":
      return {
        label: "Farm Preparing",
        cls: "bg-sky-100 text-sky-800 border-sky-200",
      };
    default:
      return {
        label: "New Order • Awaiting Farm",
        cls: "bg-amber-50 text-amber-800 border-amber-200",
      };
  }
}

export function RiderJobsClient({
  profile,
  initialJobs,
}: {
  profile: UserProfile;
  initialJobs: OpenDeliveryJob[];
}) {
  const navigate = useNavigate();
  const [isOnline, setIsOnline] = useState(profile.is_online);
  const [jobs, setJobs] = useState<OpenDeliveryJob[]>(initialJobs);
  const [claimingKey, setClaimingKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();

    async function reloadJobs() {
      const { data } = await supabase
        .from("deliveries")
        .select(
          "id, order_id, batch_id, rider_payout, cod_amount, orders!inner(id, order_number, delivery_tier, batch_window, distance_km, delivery_address, delivery_notes, status, farms(farm_name, address, hub:collection_hubs(name)))"
        )
        .eq("status", "OPEN")
        .is("rider_id", null)
        .in("orders.status", ["PENDING", "PREPARING", "READY"]);
      if (data) setJobs(data as unknown as OpenDeliveryJob[]);
    }

    const channel = supabase
      .channel("rider-open-jobs")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "deliveries" },
        () => reloadJobs()
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "orders" },
        () => reloadJobs()
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const soloJobs = useMemo(
    () => jobs.filter((j) => j.orders?.delivery_tier === "SAME_DAY"),
    [jobs]
  );

  const batchRoutes = useMemo(() => {
    const map = new Map<string, OpenDeliveryJob[]>();
    for (const j of jobs.filter((x) => x.orders?.delivery_tier === "BY_BATCH")) {
      const key = j.batch_id || j.orders?.batch_window || j.id;
      map.set(key, [...(map.get(key) ?? []), j]);
    }
    return [...map.entries()];
  }, [jobs]);

  async function toggleOnline() {
    const next = !isOnline;
    setIsOnline(next);
    const supabase = createClient();
    await supabase.from("users").update({ is_online: next }).eq("id", profile.id);
  }

  async function claimJobs(deliveryIds: string[], key: string) {
    setError(null);
    setClaimingKey(key);
    try {
      await claimDeliveryJobs(deliveryIds);
      navigate("/rider/active");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to claim job.");
      setClaimingKey(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-3xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[11px] font-bold uppercase text-[#047430]">
            Delivery Rider Dispatch
          </span>
          <h1 className="text-xl font-extrabold text-slate-900">
            Available Jobs Feed
          </h1>
          <p className="text-xs text-slate-500">
            Claim priority solo Same-Day deliveries or grouped multi-drop By-Batch routes.
          </p>
        </div>

        <button
          type="button"
          onClick={toggleOnline}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-extrabold cursor-pointer transition ${
            isOnline
              ? "bg-[#05A845] text-white shadow-sm"
              : "bg-slate-200 text-slate-700"
          }`}
        >
          <Power className="w-4 h-4" />
          {isOnline ? "Online & Receiving Jobs" : "Offline"}
        </button>
      </div>

      {error ? (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
          {error}
        </div>
      ) : null}

      {/* Solo Same-Day Priority Jobs */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Zap className="w-4 h-4 text-amber-500" />
          <h2 className="font-extrabold text-base text-slate-900">
            Solo Same-Day Priority Jobs ({soloJobs.length})
          </h2>
        </div>

        {soloJobs.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 text-xs text-slate-500">
            No open Same-Day priority jobs at the moment.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {soloJobs.map((job) => {
              const prepBadge = getFarmPrepBadge(job.orders.status);
              return (
              <div
                key={job.id}
                className="bg-white rounded-2xl border-2 border-amber-200 p-4 space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                        SAME-DAY PRIORITY SOLO
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${prepBadge.cls}`}
                      >
                        {prepBadge.label}
                      </span>
                    </div>
                    <h3 className="mt-1.5 font-extrabold text-sm text-slate-900">
                      {job.orders.order_number} • {job.orders.farms?.farm_name}
                    </h3>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-extrabold text-[#047430] block">
                      {formatPhp(job.rider_payout)}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Rider Payout
                    </span>
                  </div>
                </div>

                <div className="text-xs text-slate-600 space-y-1">
                  <p>
                    <MapPin className="w-3.5 h-3.5 inline mr-1 text-[#05A845]" />
                    Drop-off: <strong>{job.orders.delivery_address}</strong> (
                    {Number(job.orders.distance_km).toFixed(1)} km)
                  </p>
                  <p>
                    COD to collect:{" "}
                    <strong>{formatPhp(job.cod_amount)}</strong>
                  </p>
                </div>

                <button
                  type="button"
                  disabled={claimingKey === job.id}
                  onClick={() => claimJobs([job.id], job.id)}
                  className="w-full py-2.5 rounded-xl bg-[#05A845] hover:bg-[#047430] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Bike className="w-4 h-4" />
                  {claimingKey === job.id ? "Claiming..." : "Claim Solo Priority Job"}
                </button>
              </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Multi-Drop By-Batch Routes */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-[#05A845]" />
          <h2 className="font-extrabold text-base text-slate-900">
            Multi-Drop By-Batch Routes ({batchRoutes.length})
          </h2>
        </div>

        {batchRoutes.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 text-xs text-slate-500">
            No grouped By-Batch routes ready for pickup yet.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {batchRoutes.map(([batchKey, group]) => {
              const combinedPayout = group.reduce(
                (s, g) => s + Number(g.rider_payout),
                0
              );
              const totalCod = group.reduce(
                (s, g) => s + Number(g.cod_amount),
                0
              );
              const first = group[0];
              return (
                <div
                  key={batchKey}
                  className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EDFFF4] text-[#047430] text-[10px] font-bold">
                        <Clock className="w-3 h-3" />
                        BY-BATCH ({group.length} STOPS)
                      </span>
                      <h3 className="mt-1.5 font-extrabold text-sm text-slate-900">
                        {first.orders.farms?.hub?.name ||
                          first.orders.farms?.farm_name}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Window: {first.orders.batch_window}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-lg font-extrabold text-[#047430] block">
                        {formatPhp(combinedPayout)}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        Combined Payout
                      </span>
                    </div>
                  </div>

                  <div className="bg-slate-50 rounded-xl p-2.5 space-y-1.5 text-xs">
                    {group.map((stop, idx) => {
                      const stopBadge = getFarmPrepBadge(stop.orders.status);
                      return (
                        <div key={stop.id} className="flex items-center justify-between gap-2">
                          <span className="min-w-0 truncate">
                            <strong>Stop {idx + 1}:</strong>{" "}
                            {stop.orders.delivery_address}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span
                              className={`px-1.5 py-0.5 rounded-full border text-[10px] font-bold ${stopBadge.cls}`}
                            >
                              {stopBadge.label}
                            </span>
                            <span className="font-semibold">
                              {stop.orders.order_number}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <p className="text-xs text-slate-600">
                    Total Route COD: <strong>{formatPhp(totalCod)}</strong>
                  </p>

                  <button
                    type="button"
                    disabled={claimingKey === batchKey}
                    onClick={() =>
                      claimJobs(
                        group.map((g) => g.id),
                        batchKey
                      )
                    }
                    className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Layers className="w-4 h-4 text-[#05A845]" />
                    {claimingKey === batchKey
                      ? "Claiming Route..."
                      : `Claim ${group.length}-Stop Batch Route`}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
