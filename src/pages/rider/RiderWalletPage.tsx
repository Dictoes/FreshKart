import { useEffect, useState } from "react";
import { Loader2, Star, Wallet } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { formatDateTime, formatPhp } from "@/lib/format";
import { supabase } from "@/lib/supabase/client";
import type { DeliveryRecord, Payout } from "@/lib/types";

export function RiderWalletPage() {
  const { user } = useAuth();
  const [completed, setCompleted] = useState<DeliveryRecord[]>([]);
  const [payoutList, setPayoutList] = useState<Payout[]>([]);
  const [ratingList, setRatingList] = useState<{ rider_rating: number | null }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    let active = true;

    Promise.all([
      supabase
        .from("deliveries")
        .select("*")
        .eq("rider_id", user.id)
        .eq("status", "DELIVERED")
        .order("delivered_at", { ascending: false }),
      supabase
        .from("payouts")
        .select("*")
        .eq("recipient_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("reviews_vouchers")
        .select("rider_rating")
        .eq("rider_id", user.id),
    ]).then(([delRes, payRes, revRes]) => {
      if (!active) return;
      setCompleted((delRes.data ?? []) as DeliveryRecord[]);
      setPayoutList((payRes.data ?? []) as Payout[]);
      setRatingList((revRes.data ?? []) as { rider_rating: number | null }[]);
      setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [user]);

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#05A845]" />
        Loading rider earnings...
      </div>
    );
  }

  const totalEarned = completed.reduce(
    (s, d) => s + Number(d.rider_payout),
    0
  );
  const codCollected = completed
    .filter((d) => d.cod_collected)
    .reduce((s, d) => s + Number(d.cod_amount), 0);
  const settledPayouts = payoutList
    .filter((p) => p.status === "PAID")
    .reduce((s, p) => s + Number(p.amount), 0);
  const netBalance = Math.max(0, totalEarned - settledPayouts);
  const avgRating =
    ratingList.length > 0
      ? ratingList.reduce((s, r) => s + Number(r.rider_rating ?? 5), 0) /
        ratingList.length
      : 5.0;

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-[11px] font-bold text-slate-500 block">
            Completed Earnings
          </span>
          <span className="mt-1 text-xl font-extrabold text-slate-900 block">
            {formatPhp(totalEarned)}
          </span>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-[11px] font-bold text-slate-500 block">
            COD Cash Collected
          </span>
          <span className="mt-1 text-xl font-extrabold text-amber-600 block">
            {formatPhp(codCollected)}
          </span>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-[11px] font-bold text-slate-500 block">
            Unsettled Rider Wallet
          </span>
          <span className="mt-1 text-xl font-extrabold text-[#05A845] block">
            {formatPhp(netBalance)}
          </span>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <span className="text-[11px] font-bold text-slate-500 block">
            Rider Rating
          </span>
          <span className="mt-1 text-xl font-extrabold text-slate-900 inline-flex items-center gap-1">
            <Star className="w-5 h-5 text-amber-500 fill-amber-400" />
            {avgRating.toFixed(2)} ({ratingList.length})
          </span>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
        <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
          <Wallet className="w-4 h-4 text-[#05A845]" />
          Completed Deliveries &amp; COD Remittance
        </h2>
        {completed.length === 0 ? (
          <p className="text-xs text-slate-500">No completed deliveries yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {completed.map((d) => (
              <div key={d.id} className="py-2.5 flex justify-between">
                <div>
                  <p className="font-bold text-slate-900">
                    {d.batch_id ? "By-Batch Stop" : "Same-Day Priority"}
                  </p>
                  <p className="text-slate-500">
                    {formatDateTime(d.delivered_at)} • COD:{" "}
                    {formatPhp(d.cod_amount)}
                  </p>
                </div>
                <span className="font-extrabold text-[#047430]">
                  +{formatPhp(d.rider_payout)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
