import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { RiderActiveClient, type ActiveDeliveryItem } from "@/components/rider/RiderActiveClient";
import { supabase } from "@/lib/supabase/client";

export function RiderActivePage() {
  const { user } = useAuth();
  const [deliveries, setDeliveries] = useState<ActiveDeliveryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;

    supabase
      .from("deliveries")
      .select(
        "*, orders!inner(id, order_number, status, delivery_tier, payment_method, delivery_address, delivery_lat, delivery_lng, delivery_notes, farms(farm_name, address, lat, lng, hub:collection_hubs(name, lat, lng)), order_items(id, item_name, qty, unit_type))"
      )
      .eq("rider_id", user.id)
      .in("status", ["ASSIGNED", "PICKED_UP"])
      .order("claimed_at", { ascending: true })
      .then(({ data }) => {
        if (!active) return;
        setDeliveries((data ?? []) as unknown as ActiveDeliveryItem[]);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  if (loading || !user) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#05A845]" />
        Loading active deliveries...
      </div>
    );
  }

  return (
    <RiderActiveClient
      currentUserId={user.id}
      initialDeliveries={deliveries}
    />
  );
}
