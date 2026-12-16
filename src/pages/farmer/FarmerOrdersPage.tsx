import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { FarmerQueueClient } from "@/components/farmer/FarmerQueueClient";
import { supabase } from "@/lib/supabase/client";
import type { Farm, Order, ProduceItem } from "@/lib/types";

export function FarmerOrdersPage() {
  const { user } = useAuth();
  const [farms, setFarms] = useState<Farm[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [produceItems, setProduceItems] = useState<ProduceItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;

    async function load() {
      const { data: farmRows } = await supabase
        .from("farms")
        .select("*")
        .eq("owner_id", user!.id)
        .order("farm_name");

      if (!active) return;
      const farmList = (farmRows ?? []) as Farm[];
      setFarms(farmList);

      if (farmList.length === 0) {
        setOrders([]);
        setProduceItems([]);
        setLoading(false);
        return;
      }

      const farmIds = farmList.map((f) => f.id);
      const [{ data: orderRows }, { data: itemRows }] = await Promise.all([
        supabase
          .from("orders")
          .select("*, farms(farm_name), order_items(*), deliveries(*)")
          .in("farm_id", farmIds)
          .order("created_at", { ascending: false }),
        supabase
          .from("produce_items")
          .select("*")
          .in("farm_id", farmIds)
          .order("name"),
      ]);

      if (!active) return;
      setOrders((orderRows ?? []) as Order[]);
      setProduceItems((itemRows ?? []) as ProduceItem[]);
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
        Loading farmer order queue...
      </div>
    );
  }

  return (
    <FarmerQueueClient
      farm={farms[0] ?? null}
      farms={farms}
      initialOrders={orders}
      produceItems={produceItems}
    />
  );
}
