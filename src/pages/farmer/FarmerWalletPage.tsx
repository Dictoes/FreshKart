import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { FarmerWalletClient } from "@/components/farmer/FarmerWalletClient";
import { supabase } from "@/lib/supabase/client";
import type { Order, Payout } from "@/lib/types";

export function FarmerWalletPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;

    async function load() {
      const { data: farms } = await supabase
        .from("farms")
        .select("id")
        .eq("owner_id", user!.id);

      const farmIds = (farms ?? []).map((f) => f.id);

      const [ordersRes, payoutsRes] = await Promise.all([
        farmIds.length > 0
          ? supabase
              .from("orders")
              .select("*")
              .in("farm_id", farmIds)
              .eq("status", "DELIVERED")
          : Promise.resolve({ data: [] }),
        supabase
          .from("payouts")
          .select("*")
          .eq("recipient_id", user!.id)
          .order("created_at", { ascending: false }),
      ]);

      if (!active) return;
      setOrders((ordersRes.data ?? []) as Order[]);
      setPayouts((payoutsRes.data ?? []) as Payout[]);
      setLoading(false);
    }

    load();
    return () => {
      active = false;
    };
  }, [user]);

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#05A845]" />
        Loading farmer wallet...
      </div>
    );
  }

  return <FarmerWalletClient deliveredOrders={orders} payouts={payouts} />;
}
