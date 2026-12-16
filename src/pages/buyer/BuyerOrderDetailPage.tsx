import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { BuyerOrderTrackerClient } from "@/components/buyer/BuyerOrderTrackerClient";
import { supabase } from "@/lib/supabase/client";
import type { Order } from "@/lib/types";

export function BuyerOrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [reviewExists, setReviewExists] = useState(false);
  const [loadedId, setLoadedId] = useState<string | null>(null);

  useEffect(() => {
    if (!id || !user) return;
    let active = true;

    Promise.all([
      supabase
        .from("orders")
        .select("*, farms(*, hub:collection_hubs(*)), order_items(*), deliveries(*)")
        .eq("id", id)
        .single(),
      supabase
        .from("reviews_vouchers")
        .select("id")
        .eq("order_id", id)
        .maybeSingle(),
    ]).then(([orderRes, reviewRes]) => {
      if (!active) return;
      setOrder((orderRes.data as Order) ?? null);
      setReviewExists(Boolean(reviewRes.data));
      setLoadedId(id);
    });

    return () => {
      active = false;
    };
  }, [id, user]);

  if (loadedId !== id || !user) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#05A845]" />
        Loading order tracker...
      </div>
    );
  }

  if (!order) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3">
        <h1 className="text-lg font-extrabold text-slate-900">Order not found</h1>
        <Link
          to="/buyer/orders"
          className="inline-block text-xs font-bold text-[#047430] hover:underline"
        >
          Back to Orders
        </Link>
      </div>
    );
  }

  return (
    <BuyerOrderTrackerClient
      key={order.id}
      initialOrder={order}
      initialReviewExists={reviewExists}
      currentUserId={user.id}
    />
  );
}
