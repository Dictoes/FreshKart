"use client";

import { useState } from "react";
import { CheckCircle2, MapPin, ShieldCheck, XCircle } from "lucide-react";
import { toggleUserVerification } from "@/lib/supabase/api";
import type { CollectionHub, UserProfile } from "@/lib/types";

export function AdminApprovalsClient({
  initialUsers,
  hubs,
}: {
  initialUsers: UserProfile[];
  hubs: CollectionHub[];
}) {
  const [users, setUsers] = useState<UserProfile[]>(initialUsers);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function toggleVerify(user: UserProfile) {
    setBusyId(user.id);
    const next = !user.verified;
    try {
      await toggleUserVerification(user.id, next);
      setUsers((prev) =>
        prev.map((u) => (u.id === user.id ? { ...u, verified: next } : u))
      );
    } catch {
      // Ignore error
    }
    setBusyId(null);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900">
          Farm &amp; Rider Verification Approvals
        </h1>
        <p className="text-xs text-slate-500">
          Verify farmer and rider identities before they publish harvests or claim deliveries.
        </p>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
        <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#05A845]" />
          Farmers &amp; Riders ({users.length})
        </h2>
        <div className="divide-y divide-slate-100">
          {users.map((u) => (
            <div
              key={u.id}
              className="py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-slate-900">
                    {u.full_name}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-bold uppercase text-slate-700">
                    {u.role}
                  </span>
                  {u.verified ? (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#047430]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Verified
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                      <XCircle className="w-3.5 h-3.5" />
                      Pending Review
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  {u.email} {u.phone ? `• ${u.phone}` : ""}
                </p>
              </div>

              <button
                type="button"
                disabled={busyId === u.id}
                onClick={() => toggleVerify(u)}
                className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                  u.verified
                    ? "border border-slate-200 text-slate-600 hover:bg-slate-50"
                    : "bg-[#05A845] text-white hover:bg-[#047430]"
                }`}
              >
                {u.verified ? "Revoke Verification" : "Approve & Verify"}
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3">
        <h2 className="font-bold text-sm text-slate-900 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-sky-600" />
          Active Collection Hubs ({hubs.length})
        </h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {hubs.map((h) => (
            <div
              key={h.id}
              className="rounded-2xl border border-slate-200 p-3.5 text-xs"
            >
              <p className="font-bold text-slate-900">{h.name}</p>
              <p className="text-slate-500 mt-0.5">{h.address}</p>
              <p className="text-[11px] text-slate-400 mt-1">
                {h.lat.toFixed(4)}, {h.lng.toFixed(4)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
