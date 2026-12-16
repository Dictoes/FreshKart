import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  AdminPayoutsClient,
  type RecipientBalance,
} from "@/components/admin/AdminPayoutsClient";
import { supabase } from "@/lib/supabase/client";
import type { Payout } from "@/lib/types";

export function AdminPayoutsPage() {
  const [balances, setBalances] = useState<RecipientBalance[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    Promise.all([
      supabase
        .from("orders")
        .select("subtotal, commission_amt, farms!inner(owner_id)")
        .eq("status", "DELIVERED"),
      supabase
        .from("deliveries")
        .select("rider_id, rider_payout")
        .eq("status", "DELIVERED")
        .not("rider_id", "is", null),
      supabase
        .from("payouts")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("users")
        .select("id, full_name, role")
        .in("role", ["farmer", "rider"]),
    ]).then(([ordersRes, deliveriesRes, payoutsRes, usersRes]) => {
      if (!active) return;

      const payoutList = (payoutsRes.data ?? []) as Payout[];
      const earnedByUser = new Map<string, number>();

      for (const o of ordersRes.data ?? []) {
        const farm = Array.isArray(o.farms) ? o.farms[0] : o.farms;
        if (!farm?.owner_id) continue;
        const net = Math.max(0, Number(o.subtotal) - Number(o.commission_amt));
        earnedByUser.set(
          farm.owner_id,
          (earnedByUser.get(farm.owner_id) ?? 0) + net
        );
      }

      for (const d of deliveriesRes.data ?? []) {
        if (!d.rider_id) continue;
        earnedByUser.set(
          d.rider_id,
          (earnedByUser.get(d.rider_id) ?? 0) + Number(d.rider_payout)
        );
      }

      const paidByUser = new Map<string, number>();
      for (const p of payoutList) {
        if (p.status === "PAID") {
          paidByUser.set(
            p.recipient_id,
            (paidByUser.get(p.recipient_id) ?? 0) + Number(p.amount)
          );
        }
      }

      const nextBalances: RecipientBalance[] = (usersRes.data ?? []).map((u) => {
        const gross = Math.round((earnedByUser.get(u.id) ?? 0) * 100) / 100;
        const paid = Math.round((paidByUser.get(u.id) ?? 0) * 100) / 100;
        return {
          recipientId: u.id,
          name: u.full_name,
          role: u.role as "farmer" | "rider",
          grossEarned: gross,
          alreadyPaid: paid,
          unpaidBalance: Math.max(0, Math.round((gross - paid) * 100) / 100),
        };
      });

      setBalances(nextBalances);
      setPayouts(payoutList);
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
        Loading settlements...
      </div>
    );
  }

  return (
    <AdminPayoutsClient initialBalances={balances} initialPayouts={payouts} />
  );
}
