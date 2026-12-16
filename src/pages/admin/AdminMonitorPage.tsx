import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { DynamicAdminOpsMap } from "@/components/maps/DynamicMaps";
import type { OpsMarker } from "@/components/maps/AdminOpsMap";
import { formatDateTime, formatPhp, ORDER_STATUS_META } from "@/lib/format";
import { supabase } from "@/lib/supabase/client";
import type { CollectionHub, Farm, Order, OrderStatus, UserProfile } from "@/lib/types";

export function AdminMonitorPage() {
  const [orderList, setOrderList] = useState<Order[]>([]);
  const [farmList, setFarmList] = useState<Farm[]>([]);
  const [hubList, setHubList] = useState<CollectionHub[]>([]);
  const [userList, setUserList] = useState<UserProfile[]>([]);
  const [disputes, setDisputes] = useState<{ id: string; status: string }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    Promise.all([
      supabase
        .from("orders")
        .select("*, farms(farm_name)")
        .order("created_at", { ascending: false })
        .limit(25),
      supabase.from("farms").select("*"),
      supabase.from("collection_hubs").select("*").eq("active", true),
      supabase.from("users").select("*"),
      supabase.from("disputes").select("id, status"),
    ]).then(([ordersRes, farmsRes, hubsRes, usersRes, disputesRes]) => {
      if (!active) return;
      setOrderList((ordersRes.data ?? []) as Order[]);
      setFarmList((farmsRes.data ?? []) as Farm[]);
      setHubList((hubsRes.data ?? []) as CollectionHub[]);
      setUserList((usersRes.data ?? []) as UserProfile[]);
      setDisputes((disputesRes.data ?? []) as { id: string; status: string }[]);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#05A845]" />
        Loading platform operations monitor...
      </div>
    );
  }

  const openDisputes = disputes.filter((d) =>
    ["OPEN", "AI_TRIAGED"].includes(d.status)
  ).length;

  const activeOrders = orderList.filter(
    (o) => !["DELIVERED", "CANCELLED"].includes(o.status)
  );
  const gmv = orderList
    .filter((o) => o.status !== "CANCELLED")
    .reduce((s, o) => s + Number(o.total), 0);
  const totalCommission = orderList
    .filter((o) => o.status === "DELIVERED")
    .reduce((s, o) => s + Number(o.commission_amt), 0);
  const pendingVerifications = userList.filter(
    (u) => !u.verified && ["farmer", "rider"].includes(u.role)
  ).length;

  const markers: OpsMarker[] = [
    ...farmList.map((f) => ({
      lat: f.lat,
      lng: f.lng,
      title: f.farm_name,
      subtitle: f.is_open ? "Farm Open" : "Farm Closed",
      kind: "farm" as const,
    })),
    ...hubList.map((h) => ({
      lat: h.lat,
      lng: h.lng,
      title: h.name,
      subtitle: "Collection Hub",
      kind: "hub" as const,
    })),
    ...activeOrders.map((o) => ({
      lat: o.delivery_lat,
      lng: o.delivery_lng,
      title: o.order_number,
      subtitle: `${o.delivery_tier} • ${o.status}`,
      kind: "order" as const,
    })),
    ...userList
      .filter((u) => u.role === "rider" && u.is_online && u.address_lat && u.address_lng)
      .map((r) => ({
        lat: r.address_lat!,
        lng: r.address_lng!,
        title: r.full_name,
        subtitle: "Online Rider",
        kind: "rider" as const,
      })),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase text-[#047430]">
            Admin Control Center
          </span>
          <h1 className="text-xl font-extrabold text-slate-900">
            Live Platform Operations Monitor
          </h1>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-bold">
          <Link
            to="/admin/approvals"
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#05A845]"
          >
            Pending Approvals ({pendingVerifications})
          </Link>
          <Link
            to="/admin/disputes"
            className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800"
          >
            Open Disputes ({openDisputes})
          </Link>
          <Link
            to="/admin/payouts"
            className="px-3.5 py-2 rounded-xl bg-[#05A845] text-white"
          >
            Settle Payouts →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Active Orders", value: String(activeOrders.length) },
          { label: "Total Marketplace GMV", value: formatPhp(gmv) },
          { label: "Commission Earned (Delivered)", value: formatPhp(totalCommission), green: true },
          {
            label: "Same-Day / By-Batch Split",
            value: `${orderList.filter((o) => o.delivery_tier === "SAME_DAY").length} / ${
              orderList.filter((o) => o.delivery_tier === "BY_BATCH").length
            }`,
          },
        ].map((k) => (
          <div
            key={k.label}
            className="bg-white rounded-2xl border border-slate-200 p-4"
          >
            <span className="text-[11px] font-bold text-slate-500 block">
              {k.label}
            </span>
            <span
              className={`mt-1 text-xl font-extrabold block ${
                k.green ? "text-[#05A845]" : "text-slate-900"
              }`}
            >
              {k.value}
            </span>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-extrabold text-sm text-slate-900">
            Live Farms, Hubs, Active Orders &amp; Online Riders Map
          </h2>
          <div className="flex gap-3 text-[11px] font-bold">
            <span className="text-[#05A845]">● Farm</span>
            <span className="text-sky-600">● Hub</span>
            <span className="text-slate-900">● Order</span>
            <span className="text-amber-500">● Rider</span>
          </div>
        </div>
        <DynamicAdminOpsMap markers={markers} />
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
        <h2 className="font-extrabold text-base text-slate-900">
          Recent Orders &amp; State Audit Log
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-3">Order</th>
                <th className="py-2 pr-3">Farm</th>
                <th className="py-2 pr-3">Tier</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Total</th>
                <th className="py-2">Placed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orderList.map((o) => {
                const meta = ORDER_STATUS_META[o.status as OrderStatus];
                return (
                  <tr key={o.id}>
                    <td className="py-2.5 pr-3 font-bold text-slate-900">
                      {o.order_number}
                    </td>
                    <td className="py-2.5 pr-3">{o.farms?.farm_name}</td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          o.delivery_tier === "SAME_DAY"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-[#EDFFF4] text-[#047430]"
                        }`}
                      >
                        {o.delivery_tier}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.colorClass}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-bold">
                      {formatPhp(o.total)}
                    </td>
                    <td className="py-2.5 text-slate-500">
                      {formatDateTime(o.created_at)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
