"use client";

import { useState } from "react";
import { CheckCircle2, Wallet } from "lucide-react";
import { formatDateTime, formatPhp } from "@/lib/format";
import { createAdminPayout } from "@/lib/supabase/api";
import type { Payout } from "@/lib/types";

export interface RecipientBalance {
  recipientId: string;
  name: string;
  role: "farmer" | "rider";
  grossEarned: number;
  alreadyPaid: number;
  unpaidBalance: number;
}

export function AdminPayoutsClient({
  initialBalances,
  initialPayouts,
}: {
  initialBalances: RecipientBalance[];
  initialPayouts: Payout[];
}) {
  const [balances, setBalances] = useState<RecipientBalance[]>(initialBalances);
  const [payouts, setPayouts] = useState<Payout[]>(initialPayouts);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function settleBalance(b: RecipientBalance) {
    if (b.unpaidBalance <= 0) return;
    setBusyId(b.recipientId);
    try {
      const payout = await createAdminPayout({
        recipientId: b.recipientId,
        role: b.role,
        amount: b.unpaidBalance,
        notes: `FreshKart settlement for ${b.name}`,
      });
      setPayouts((prev) => [payout, ...prev]);
      setBalances((prev) =>
        prev.map((x) =>
          x.recipientId === b.recipientId
            ? {
                ...x,
                alreadyPaid: x.alreadyPaid + b.unpaidBalance,
                unpaidBalance: 0,
              }
            : x
        )
      );
    } catch {
      // Keep UI responsive
    }
    setBusyId(null);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">
          Farmer &amp; Rider Settlements
        </h1>
        <p className="text-xs text-slate-500">
          Reconcile DELIVERED orders, COD remittances, and issue bank / e-wallet payouts.
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
        <h2 className="font-bold text-sm text-slate-900">
          Payable Balances ({balances.length})
        </h2>
        <div className="divide-y divide-slate-100">
          {balances.map((b) => (
            <div
              key={`${b.role}-${b.recipientId}`}
              className="py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-slate-900">
                    {b.name}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold uppercase">
                    {b.role}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Net Earned: {formatPhp(b.grossEarned)} • Paid:{" "}
                  {formatPhp(b.alreadyPaid)}
                </p>
              </div>

              <div className="flex items-center gap-3">
                <span className="font-extrabold text-base text-[#047430]">
                  {formatPhp(b.unpaidBalance)}
                </span>
                <button
                  type="button"
                  disabled={b.unpaidBalance <= 0 || busyId === b.recipientId}
                  onClick={() => settleBalance(b)}
                  className="px-4 py-2 rounded-xl bg-[#05A845] hover:bg-[#047430] disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {b.unpaidBalance <= 0 ? "Settled" : "Settle Payout"}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
        <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
          <Wallet className="w-4 h-4 text-[#05A845]" />
          Settlement Ledger
        </h2>
        {payouts.length === 0 ? (
          <p className="text-xs text-slate-500">No payouts issued yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {payouts.map((p) => (
              <div key={p.id} className="py-2.5 flex justify-between">
                <div>
                  <span className="font-bold text-slate-900">
                    {p.reference_no}
                  </span>{" "}
                  <span className="uppercase text-[10px] px-1.5 py-0.5 rounded bg-slate-100 ml-1">
                    {p.role}
                  </span>
                  <p className="text-slate-500">
                    {p.notes} • {formatDateTime(p.paid_at || p.created_at)}
                  </p>
                </div>
                <span className="font-extrabold text-[#047430]">
                  {formatPhp(p.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
