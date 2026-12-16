"use client";

import { useState } from "react";
import { CheckCircle2, Save } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { DynamicLocationPickerMap } from "@/components/maps/DynamicMaps";
import type { CollectionHub, Farm } from "@/lib/types";

export function FarmerProfileClient({
  userId,
  initialFarm,
  hubs,
}: {
  userId: string;
  initialFarm: Farm | null;
  hubs: CollectionHub[];
}) {
  const [farmId, setFarmId] = useState(initialFarm?.id ?? null);
  const [farmName, setFarmName] = useState(initialFarm?.farm_name ?? "");
  const [description, setDescription] = useState(initialFarm?.description ?? "");
  const [address, setAddress] = useState(initialFarm?.address ?? "");
  const [lat, setLat] = useState(initialFarm?.lat ?? 10.2926);
  const [lng, setLng] = useState(initialFarm?.lng ?? 123.8981);
  const [hubId, setHubId] = useState(initialFarm?.hub_id ?? "");
  const [batchCutoff, setBatchCutoff] = useState(
    (initialFarm?.batch_cutoff ?? "16:00:00").slice(0, 5)
  );
  const [isOpen, setIsOpen] = useState(initialFarm?.is_open ?? true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    const supabase = createClient();

    const payload = {
      owner_id: userId,
      farm_name: farmName.trim(),
      description: description.trim() || null,
      address: address.trim(),
      lat,
      lng,
      hub_id: hubId || null,
      batch_cutoff: batchCutoff,
      is_open: isOpen,
    };

    if (farmId) {
      await supabase.from("farms").update(payload).eq("id", farmId);
    } else {
      const { data } = await supabase
        .from("farms")
        .insert(payload)
        .select("id")
        .single();
      if (data) setFarmId(data.id);
    }

    setSaving(false);
    setSaved(true);
  }

  return (
    <form
      onSubmit={handleSave}
      className="max-w-3xl bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 space-y-5"
    >
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Farm Storefront &amp; Batch Cutoff Settings
          </h1>
          <p className="text-xs text-slate-500">
            Configure your Cebu pickup coordinates, daily By-Batch cutoff time, and Cebu Collection Hub.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
            isOpen
              ? "bg-[#EDFFF4] text-[#047430]"
              : "bg-rose-100 text-rose-700"
          }`}
        >
          {isOpen ? "Storefront Open" : "Storefront Closed"}
        </button>
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Farm Name
          </label>
          <input
            type="text"
            required
            value={farmName}
            onChange={(e) => setFarmName(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Daily By-Batch Cutoff Time
          </label>
          <input
            type="time"
            required
            value={batchCutoff}
            onChange={(e) => setBatchCutoff(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700 mb-1">
          Storefront Description
        </label>
        <textarea
          rows={2}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
        />
      </div>

      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Farm / Trading Post Address
          </label>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">
            Collection Hub (for highland/remote farms)
          </label>
          <select
            value={hubId}
            onChange={(e) => setHubId(e.target.value)}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          >
            <option value="">Direct Farm Gate Pickup</option>
            {hubs.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <span className="block text-xs font-semibold text-slate-700">
          Pin Farm Pickup Coordinates ({lat.toFixed(4)}, {lng.toFixed(4)})
        </span>
        <DynamicLocationPickerMap
          lat={lat}
          lng={lng}
          pinColor="#05A845"
          pinLabel="Farm Hub"
          onChange={(la, ln) => {
            setLat(la);
            setLng(ln);
          }}
        />
      </div>

      <div className="flex items-center justify-between pt-2">
        {saved ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#047430]">
            <CheckCircle2 className="w-4 h-4" />
            Farm profile saved!
          </span>
        ) : (
          <span />
        )}
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-2xl bg-[#05A845] hover:bg-[#047430] text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : "Save Farm Settings"}
        </button>
      </div>
    </form>
  );
}
