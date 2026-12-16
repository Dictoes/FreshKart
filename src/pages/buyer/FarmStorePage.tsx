import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { FarmStoreClient } from "@/components/buyer/FarmStoreClient";
import { supabase } from "@/lib/supabase/client";
import type { Farm, ProduceItem } from "@/lib/types";

export function FarmStorePage() {
  const { id } = useParams<{ id: string }>();
  const [farm, setFarm] = useState<Farm | null>(null);
  const [items, setItems] = useState<ProduceItem[]>([]);
  const [loadedId, setLoadedId] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;

    Promise.all([
      supabase
        .from("farms")
        .select("*, hub:collection_hubs(*)")
        .eq("id", id)
        .single(),
      supabase
        .from("produce_items")
        .select("*")
        .eq("farm_id", id)
        .order("category")
        .order("name"),
    ]).then(([farmRes, itemsRes]) => {
      if (!active) return;
      setFarm((farmRes.data as Farm) ?? null);
      setItems((itemsRes.data ?? []) as ProduceItem[]);
      setLoadedId(id);
    });

    return () => {
      active = false;
    };
  }, [id]);

  if (loadedId !== id) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#05A845]" />
        Loading farm storefront...
      </div>
    );
  }

  if (!farm) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3">
        <h1 className="text-lg font-extrabold text-slate-900">Farm not found</h1>
        <Link
          to="/buyer"
          className="inline-block text-xs font-bold text-[#047430] hover:underline"
        >
          Back to Groceries
        </Link>
      </div>
    );
  }

  return <FarmStoreClient key={farm.id} farm={farm} initialItems={items} />;
}
