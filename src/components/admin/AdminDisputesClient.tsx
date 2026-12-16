"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Sparkles, XCircle } from "lucide-react";
import { formatDateTime, formatPhp } from "@/lib/format";
import { invokeAiAssistant, resolveAdminDispute } from "@/lib/supabase/api";
import type { Dispute } from "@/lib/types";

export interface DisputeWithContext extends Dispute {
  orders: {
    order_number: string;
    subtotal: number;
    total: number;
    deliveries: {
      pickup_photo: string | null;
      dropoff_photo: string | null;
    } | { pickup_photo: string | null; dropoff_photo: string | null }[];
  };
}

export function AdminDisputesClient({
  initialDisputes,
}: {
  initialDisputes: DisputeWithContext[];
}) {
  const [disputes, setDisputes] = useState<DisputeWithContext[]>(initialDisputes);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function runAiTriage(disputeId: string) {
    setBusyId(disputeId);
    try {
      const json = await invokeAiAssistant<{
        summary: string;
        recommendation: string;
        suggestedRefundAmount: number;
      }>({ action: "dispute-triage", disputeId });
      setDisputes((prev) =>
        prev.map((d) =>
          d.id === disputeId
            ? {
                ...d,
                status: "AI_TRIAGED",
                ai_triage_summary: json.summary,
                ai_recommendation: json.recommendation,
                refund_amount: json.suggestedRefundAmount,
              }
            : d
        )
      );
    } catch {
      // Keep UI responsive
    }
    setBusyId(null);
  }

  async function resolveDispute(
    dispute: DisputeWithContext,
    status: "RESOLVED_REFUND" | "RESOLVED_REJECTED"
  ) {
    setBusyId(dispute.id);
    try {
      await resolveAdminDispute(dispute.id, {
        status,
        refundAmount:
          status === "RESOLVED_REFUND"
            ? Number(dispute.refund_amount) || Math.round(dispute.orders.subtotal * 0.25)
            : 0,
        resolutionNote:
          dispute.ai_triage_summary || "Reviewed alongside freshness photos by Admin.",
      });
      setDisputes((prev) =>
        prev.map((d) =>
          d.id === dispute.id
            ? { ...d, status, resolved_at: new Date().toISOString() }
            : d
        )
      );
    } catch {
      // Keep UI responsive
    }
    setBusyId(null);
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">
          Disputes &amp; AI Freshness Triage
        </h1>
        <p className="text-xs text-slate-500">
          Inspect pickup vs. drop-off freshness photos, run AI triage, and confirm refunds with human-in-the-loop approval.
        </p>
      </div>

      {disputes.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          No buyer disputes filed.
        </div>
      ) : (
        <div className="space-y-4">
          {disputes.map((d) => {
            const delivery = Array.isArray(d.orders?.deliveries)
              ? d.orders.deliveries[0]
              : d.orders?.deliveries;
            const resolved = d.status.startsWith("RESOLVED");
            return (
              <div
                key={d.id}
                className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-500" />
                      <span className="font-extrabold text-sm text-slate-900">
                        {d.orders?.order_number} — {d.reason}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold">
                        {d.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{d.description}</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Submitted {formatDateTime(d.created_at)} • Order Subtotal{" "}
                      {formatPhp(d.orders?.subtotal)}
                    </p>
                  </div>
                </div>

                {(delivery?.pickup_photo || delivery?.dropoff_photo) && (
                  <div className="grid grid-cols-2 sm:max-w-md gap-3">
                    {delivery.pickup_photo ? (
                      <div>
                        <span className="text-[10px] font-bold text-slate-500 block mb-1">
                          Pickup Proof
                        </span>
                        <img
                          src={delivery.pickup_photo}
                          alt="Pickup"
                          className="w-full h-24 object-cover rounded-xl border border-slate-200"
                        />
                      </div>
                    ) : null}
                    {delivery.dropoff_photo ? (
                      <div>
                        <span className="text-[10px] font-bold text-slate-500 block mb-1">
                          Drop-off Proof
                        </span>
                        <img
                          src={delivery.dropoff_photo}
                          alt="Dropoff"
                          className="w-full h-24 object-cover rounded-xl border border-slate-200"
                        />
                      </div>
                    ) : null}
                  </div>
                )}

                {d.ai_triage_summary ? (
                  <div className="rounded-2xl bg-[#EDFFF4]/60 border border-[#05A845]/25 p-3.5 text-xs space-y-1">
                    <p className="font-bold text-[#047430] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      AI Recommendation: {d.ai_recommendation} (Suggested Refund:{" "}
                      {formatPhp(d.refund_amount)})
                    </p>
                    <p className="text-slate-700">{d.ai_triage_summary}</p>
                  </div>
                ) : null}

                {!resolved ? (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={() => runAiTriage(d.id)}
                      className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {busyId === d.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-[#05A845]" />
                      )}
                      Run AI Dispute Triage
                    </button>
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={() => resolveDispute(d, "RESOLVED_REFUND")}
                      className="px-4 py-2 rounded-xl bg-[#05A845] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Confirm Refund ({formatPhp(d.refund_amount || d.orders?.subtotal * 0.25)})
                    </button>
                    <button
                      type="button"
                      disabled={busyId === d.id}
                      onClick={() => resolveDispute(d, "RESOLVED_REJECTED")}
                      className="px-4 py-2 rounded-xl border border-rose-200 text-rose-600 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Reject Claim
                    </button>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
