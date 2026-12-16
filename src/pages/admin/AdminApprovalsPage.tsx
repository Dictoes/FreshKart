import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { AdminApprovalsClient } from "@/components/admin/AdminApprovalsClient";
import { supabase } from "@/lib/supabase/client";
import type { CollectionHub, UserProfile } from "@/lib/types";

export function AdminApprovalsPage() {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [hubs, setHubs] = useState<CollectionHub[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      supabase
        .from("users")
        .select("*")
        .in("role", ["farmer", "rider"])
        .order("verified", { ascending: true })
        .order("full_name"),
      supabase.from("collection_hubs").select("*").order("name"),
    ]).then(([usersRes, hubsRes]) => {
      if (!active) return;
      setUsers((usersRes.data ?? []) as UserProfile[]);
      setHubs((hubsRes.data ?? []) as CollectionHub[]);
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
        Loading approvals...
      </div>
    );
  }

  return <AdminApprovalsClient initialUsers={users} hubs={hubs} />;
}
