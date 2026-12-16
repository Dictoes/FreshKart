import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { formatDateTime, formatPhp, ORDER_STATUS_META } from "@/lib/format";
import { supabase } from "@/lib/supabase/client";
import type { Order, OrderStatus } from "@/lib/types";

export function BuyerOrdersPage() {
  const { user } = useAuth();
  const [list, setList] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;
    supabase
      .from("orders")
      .select("*, farms(farm_name), order_items(id)")
      .eq("buyer_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (!active) return;
        setList((data ?? []) as Order[]);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#05A845]" />
        Loading your orders...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-extrabold text-slate-900">Your Orders</h1>
        <Link
          to="/buyer"
          className="text-xs font-bold text-[#047430] hover:underline"
        >
          + Shop Fresh Harvest
        </Link>
      </div>

      {list.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          No orders placed yet.
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((order) => {
            const meta = ORDER_STATUS_META[order.status as OrderStatus];
            return (
              <Link
                key={order.id}
                to={`/buyer/orders/${order.id}`}
                className="block bg-white rounded-2xl border border-slate-200 hover:border-[#05A845] p-4 transition"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-slate-900">
                        {order.order_number}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${meta.colorClass}`}
                      >
                        {meta.label}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          order.delivery_tier === "SAME_DAY"
                            ? "bg-amber-100 text-amber-800"
                            : "bg-[#EDFFF4] text-[#047430]"
                        }`}
                      >
                        {order.delivery_tier === "SAME_DAY"
                          ? "Same-Day Priority"
                          : "By-Batch Saver"}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {order.farms?.farm_name} • {order.order_items?.length ?? 0} item(s) •{" "}
                      {formatDateTime(order.created_at)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="font-extrabold text-base text-slate-900 block">
                      {formatPhp(order.total)}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {order.payment_method}
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
