import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { FarmerProfileClient } from "@/components/farmer/FarmerProfileClient";
import { supabase } from "@/lib/supabase/client";
import type { CollectionHub, Farm } from "@/lib/types";

export function FarmerProfilePage() {
  const { user } = useAuth();
  const [farm, setFarm] = useState<Farm | null>(null);
  const [hubs, setHubs] = useState<CollectionHub[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;

    Promise.all([
      supabase
        .from("farms")
        .select("*")
        .eq("owner_id", user.id)
        .limit(1)
        .maybeSingle(),
      supabase.from("collection_hubs").select("*").eq("active", true),
    ]).then(([farmRes, hubsRes]) => {
      if (!active) return;
      setFarm((farmRes.data as Farm) ?? null);
      setHubs((hubsRes.data ?? []) as CollectionHub[]);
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
        Loading farm profile...
      </div>
    );
  }

  return (
    <FarmerProfileClient
      userId={user.id}
      initialFarm={farm}
      hubs={hubs}
    />
  );
}
