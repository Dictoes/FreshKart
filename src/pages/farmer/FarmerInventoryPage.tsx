import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { FarmerInventoryClient } from "@/components/farmer/FarmerInventoryClient";
import { supabase } from "@/lib/supabase/client";
import type { Farm, ProduceItem } from "@/lib/types";

export function FarmerInventoryPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedFarmId = searchParams.get("farm");
  const [farms, setFarms] = useState<Farm[]>([]);
  const [items, setItems] = useState<ProduceItem[]>([]);
  const [loading, setLoading] = useState(true);

  const activeFarm =
    farms.find((f) => f.id === requestedFarmId) ?? farms[0] ?? null;

  useEffect(() => {
    if (!user) return;
    let active = true;

    supabase
      .from("farms")
      .select("*")
      .eq("owner_id", user.id)
      .order("farm_name")
      .then(({ data }) => {
        if (!active) return;
        const list = (data ?? []) as Farm[];
        setFarms(list);
        if (list.length === 0) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (!activeFarm) return;
    let active = true;

    supabase
      .from("produce_items")
      .select("*")
      .eq("farm_id", activeFarm.id)
      .order("category")
      .order("name")
      .then(({ data }) => {
        if (!active) return;
        setItems((data ?? []) as ProduceItem[]);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeFarm]);

  if (loading && farms.length === 0) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#05A845]" />
        Loading farm harvest inventory...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {farms.length > 1 ? (
        <div className="flex flex-wrap items-center gap-2 bg-white rounded-2xl border border-slate-200 p-2">
          {farms.map((f) => {
            const selected = f.id === activeFarm?.id;
            return (
              <Link
                key={f.id}
                to={`/farmer/inventory?farm=${f.id}`}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                  selected
                    ? "bg-[#05A845] text-white"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {f.farm_name}
              </Link>
            );
          })}
        </div>
      ) : null}

      <FarmerInventoryClient
        key={activeFarm?.id ?? "none"}
        farm={activeFarm}
        initialItems={items}
      />
    </div>
  );
}
