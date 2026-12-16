import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  AdminDisputesClient,
  type DisputeWithContext,
} from "@/components/admin/AdminDisputesClient";
import { supabase } from "@/lib/supabase/client";

export function AdminDisputesPage() {
  const [disputes, setDisputes] = useState<DisputeWithContext[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    supabase
      .from("disputes")
      .select(
        "*, orders!inner(order_number, subtotal, total, deliveries(pickup_photo, dropoff_photo))"
      )
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (!active) return;
        setDisputes((data ?? []) as unknown as DisputeWithContext[]);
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
        Loading disputes...
      </div>
    );
  }

  return <AdminDisputesClient initialDisputes={disputes} />;
}
