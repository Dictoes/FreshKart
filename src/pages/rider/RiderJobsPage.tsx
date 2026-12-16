import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { RiderJobsClient, type OpenDeliveryJob } from "@/components/rider/RiderJobsClient";
import { supabase } from "@/lib/supabase/client";

export function RiderJobsPage() {
  const { profile } = useAuth();
  const [jobs, setJobs] = useState<OpenDeliveryJob[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    supabase
      .from("deliveries")
      .select(
        "id, order_id, batch_id, rider_payout, cod_amount, orders!inner(id, order_number, delivery_tier, batch_window, distance_km, delivery_address, delivery_notes, status, farms(farm_name, address, hub:collection_hubs(name)))"
      )
      .eq("status", "OPEN")
      .is("rider_id", null)
      .in("orders.status", ["PENDING", "PREPARING", "READY"])
      .order("created_at", { ascending: true })
      .then(({ data }) => {
        if (!active) return;
        setJobs((data ?? []) as unknown as OpenDeliveryJob[]);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!profile || loading) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#05A845]" />
        Loading open delivery jobs...
      </div>
    );
  }

  return <RiderJobsClient profile={profile} initialJobs={jobs} />;
}
