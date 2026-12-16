"use client";

import { useState } from "react";
import { Loader2, Sparkles, TrendingUp, Wallet } from "lucide-react";
import { formatDateTime, formatPhp } from "@/lib/format";
import { invokeAiAssistant } from "@/lib/supabase/api";
import type { Order, Payout } from "@/lib/types";

export function FarmerWalletClient({
  deliveredOrders,
  payouts,
}: {
  deliveredOrders: Order[];
  payouts: Payout[];
}) {
  const [insights, setInsights] = useState<{
    mode: string;
    summary: string;
    tips: string[];
    topCrops: { name: string; qty: number; revenue: number }[];
  } | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  const grossSales = deliveredOrders.reduce(
    (s, o) => s + Number(o.subtotal),
    0
  );
  const totalCommission = deliveredOrders.reduce(
    (s, o) => s + Number(o.commission_amt),
    0
  );
  const netEarned = Math.max(0, grossSales - totalCommission);
  const paidOut = payouts
    .filter((p) => p.status === "PAID")
    .reduce((s, p) => s + Number(p.amount), 0);
  const pendingBalance = Math.max(0, netEarned - paidOut);

  async function loadDemandInsights() {
    setLoadingAi(true);
    try {
      const json = await invokeAiAssistant<{
        mode: string;
        summary: string;
        tips: string[];
        topCrops: { name: string; qty: number; revenue: number }[];
      }>({ action: "chat-to-listing", mode: "insights" });
      setInsights(json);
    } catch {
      // Keep UI responsive
    }
    setLoadingAi(false);
  }

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-4 gap-4">
        {[
          { label: "Delivered Produce Sales", value: formatPhp(grossSales) },
          { label: "Platform Commission", value: formatPhp(totalCommission) },
          { label: "Net Farm Earnings", value: formatPhp(netEarned) },
          { label: "Unsettled Balance", value: formatPhp(pendingBalance), highlight: true },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-white rounded-2xl border border-slate-200 p-4"
          >
            <span className="text-[11px] font-bold text-slate-500 block">
              {card.label}
            </span>
            <span
              className={`mt-1 text-xl font-extrabold block ${
                card.highlight ? "text-[#05A845]" : "text-slate-900"
              }`}
            >
              {card.value}
            </span>
          </div>
        ))}
      </div>

      {/* AI Harvest Demand Insights */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#05A845]" />
            <div>
              <h2 className="font-extrabold text-base text-slate-900">
                AI Harvest Demand &amp; Price Insights
              </h2>
              <p className="text-xs text-slate-500">
                Analyze top-selling crops across FreshKart orders to reduce unsold spoilage.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={loadingAi}
            onClick={loadDemandInsights}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {loadingAi ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Sparkles className="w-4 h-4 text-[#05A845]" />
            )}
            Generate Demand Insights
          </button>
        </div>

        {insights ? (
          <div className="rounded-2xl bg-[#EDFFF4]/60 border border-[#05A845]/20 p-4 space-y-3 text-xs">
            <p className="font-semibold text-slate-800">{insights.summary}</p>
            <ul className="list-disc pl-5 space-y-1 text-slate-700">
              {insights.tips.map((tip, idx) => (
                <li key={idx}>{tip}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>

      {/* Payout Settlement History */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
        <h2 className="font-extrabold text-base text-slate-900 flex items-center gap-2">
          <Wallet className="w-4 h-4 text-[#05A845]" />
          Settlement &amp; Payout History
        </h2>
        {payouts.length === 0 ? (
          <p className="text-xs text-slate-500 py-3">
            No settled payouts recorded yet. Admin settles balances daily or weekly.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 text-xs">
            {payouts.map((p) => (
              <div key={p.id} className="py-2.5 flex justify-between">
                <div>
                  <p className="font-bold text-slate-900">{p.reference_no}</p>
                  <p className="text-slate-500">{formatDateTime(p.paid_at || p.created_at)}</p>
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
