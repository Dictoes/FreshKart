import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BuyerHomeClient } from "@/components/buyer/BuyerHomeClient";
import { supabase } from "@/lib/supabase/client";
import type { Farm, ProduceItem } from "@/lib/types";

export function BuyerHomePage() {
  const { profile } = useAuth();
  const [farms, setFarms] = useState<(Farm & { produce_items: ProduceItem[] })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    supabase
      .from("farms")
      .select("*, hub:collection_hubs(*), produce_items(*)")
      .eq("is_open", true)
      .order("farm_name")
      .then(({ data }) => {
        if (!active) return;
        setFarms((data ?? []) as (Farm & { produce_items: ProduceItem[] })[]);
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
        Loading fresh Cebu farms...
      </div>
    );
  }

  return <BuyerHomeClient profile={profile} farms={farms} />;
}
