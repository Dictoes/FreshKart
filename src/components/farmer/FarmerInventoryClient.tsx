"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Loader2,
  Mic,
  Plus,
  Sparkles,
  Upload,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { confirmAiSession, invokeAiAssistant } from "@/lib/supabase/api";
import { formatPhp } from "@/lib/format";
import type { Farm, ProduceItem, UnitType } from "@/lib/types";
import type { ChatToListingResult } from "@/lib/ai/gemini";

const UNIT_WEIGHTS: Record<UnitType, number> = {
  "250g": 0.25,
  "500g": 0.5,
  "1 kg": 1.0,
  piece: 0.75,
  bundle: 0.35,
};

export function FarmerInventoryClient({
  farm,
  initialItems,
}: {
  farm: Farm | null;
  initialItems: ProduceItem[];
}) {
  const [items, setItems] = useState<ProduceItem[]>(initialItems);
  const [aiNote, setAiNote] = useState(
    "20 kg pechay at 65, 15 bundles kangkong at 30"
  );
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState<
    (ChatToListingResult & { sessionId: string | null }) | null
  >(null);
  const [publishing, setPublishing] = useState(false);

  // Manual add item form
  const [newName, setNewName] = useState("");
  const [newCategory, setNewCategory] = useState("Vegetables");
  const [newUnit, setNewUnit] = useState<UnitType>("500g");
  const [newPrice, setNewPrice] = useState("50");
  const newStock = "25";
  const newCap = "30";

  async function refreshItems() {
    if (!farm) return;
    const supabase = createClient();
    const { data } = await supabase
      .from("produce_items")
      .select("*")
      .eq("farm_id", farm.id)
      .order("category")
      .order("name");
    if (data) setItems(data as ProduceItem[]);
  }

  async function toggleSoldOut(item: ProduceItem) {
    const supabase = createClient();
    const nextSold = !item.is_sold_out;
    await supabase
      .from("produce_items")
      .update({ is_sold_out: nextSold })
      .eq("id", item.id);
    setItems((prev) =>
      prev.map((it) => (it.id === item.id ? { ...it, is_sold_out: nextSold } : it))
    );
  }

  async function updateStock(itemId: string, stockQty: number) {
    const safeQty = Math.max(0, stockQty);
    const supabase = createClient();
    await supabase
      .from("produce_items")
      .update({ stock_qty: safeQty, is_sold_out: safeQty === 0 })
      .eq("id", itemId);
    setItems((prev) =>
      prev.map((it) =>
        it.id === itemId
          ? { ...it, stock_qty: safeQty, is_sold_out: safeQty === 0 }
          : it
      )
    );
  }

  async function handleImageUpload(itemId: string, file: File) {
    const supabase = createClient();
    const ext = file.name.split(".").pop() || "jpg";
    const path = `${farm?.id}/${itemId}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from("produce-images")
      .upload(path, file, { upsert: true });
    if (upErr) return;

    const { data } = supabase.storage.from("produce-images").getPublicUrl(path);
    await supabase
      .from("produce_items")
      .update({ image_url: data.publicUrl })
      .eq("id", itemId);
    refreshItems();
  }

  function startVoiceDictation() {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => { lang: string; onresult: (e: { results: { transcript: string }[][] }) => void; start: () => void } })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => { lang: string; onresult: (e: { results: { transcript: string }[][] }) => void; start: () => void } })
        .webkitSpeechRecognition;

    if (!SpeechRec) return;
    const rec = new SpeechRec();
    rec.lang = "en-PH";
    rec.onresult = (event) => {
      const spoken = event.results?.[0]?.[0]?.transcript;
      if (spoken) setAiNote(spoken);
    };
    rec.start();
  }

  async function runAiListing(e: React.FormEvent) {
    e.preventDefault();
    setAiLoading(true);
    try {
      const json = await invokeAiAssistant<
        ChatToListingResult & { sessionId: string | null }
      >({
        action: "chat-to-listing",
        mode: "listing",
        prompt: aiNote,
      });
      setAiResult(json);
    } catch {
      // Keep UI responsive
    }
    setAiLoading(false);
  }

  async function confirmAiListings() {
    if (!farm || !aiResult?.drafts.length) return;
    setPublishing(true);
    const supabase = createClient();

    for (const draft of aiResult.drafts) {
      const existing = items.find(
        (it) => it.name.toLowerCase() === draft.name.toLowerCase()
      );
      if (existing) {
        await supabase
          .from("produce_items")
          .update({
            price: draft.price,
            stock_qty: draft.stock_qty,
            unit_type: draft.unit_type,
            weight_kg: draft.weight_kg,
            is_sold_out: false,
          })
          .eq("id", existing.id);
      } else {
        await supabase.from("produce_items").insert({
          farm_id: farm.id,
          name: draft.name,
          category: draft.category,
          unit_type: draft.unit_type,
          weight_kg: draft.weight_kg,
          price: draft.price,
          stock_qty: draft.stock_qty,
          daily_cap_qty: draft.stock_qty,
          is_sold_out: false,
          description: draft.description,
        });
      }
    }

    if (aiResult.sessionId) {
      await confirmAiSession(aiResult.sessionId);
    }

    setAiResult(null);
    setPublishing(false);
    refreshItems();
  }

  async function handleManualAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!farm || !newName.trim()) return;
    const supabase = createClient();
    await supabase.from("produce_items").insert({
      farm_id: farm.id,
      name: newName.trim(),
      category: newCategory,
      unit_type: newUnit,
      weight_kg: UNIT_WEIGHTS[newUnit],
      price: Number(newPrice) || 50,
      stock_qty: Number(newStock) || 20,
      daily_cap_qty: Number(newCap) || null,
      is_sold_out: false,
    });
    setNewName("");
    refreshItems();
  }

  if (!farm) {
    return (
      <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center text-sm text-slate-500">
        Please configure your farm profile before adding harvest inventory.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* AI Chat / Voice-to-Listing Helper */}
      <div className="bg-gradient-to-br from-slate-900 to-slate-800 text-white rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#05A845]" />
            <div>
              <h1 className="text-base sm:text-lg font-extrabold">
                AI Chat / Voice-to-Listing Harvest Helper
              </h1>
              <p className="text-xs text-slate-300">
                Type or dictate your morning harvest note—AI drafts structured product cards for 1-tap confirmation.
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={runAiListing} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={aiNote}
            onChange={(e) => setAiNote(e.target.value)}
            placeholder='e.g. "20 kg pechay at 65, 15 bundles kangkong at 30"'
            className="flex-1 rounded-xl bg-white/10 border border-white/20 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#05A845]"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={startVoiceDictation}
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              title="Voice dictation"
            >
              <Mic className="w-4 h-4" />
              Speak
            </button>
            <button
              type="submit"
              disabled={aiLoading}
              className="px-4 py-2.5 rounded-xl bg-[#05A845] hover:bg-[#047430] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Draft Cards
            </button>
          </div>
        </form>

        {aiResult ? (
          <div className="bg-white text-slate-900 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold text-[#047430]">{aiResult.summary}</p>
              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-slate-100">
                {aiResult.mode}
              </span>
            </div>
            {aiResult.drafts.length > 0 ? (
              <>
                <div className="grid sm:grid-cols-2 gap-2">
                  {aiResult.drafts.map((d, idx) => (
                    <div
                      key={`${d.name}-${idx}`}
                      className="rounded-xl border border-slate-200 p-3 text-xs flex justify-between items-center"
                    >
                      <div>
                        <p className="font-bold">{d.name}</p>
                        <p className="text-slate-500">
                          {d.stock_qty} × {d.unit_type} • {d.category}
                        </p>
                      </div>
                      <span className="font-extrabold text-[#047430]">
                        {formatPhp(d.price)}
                      </span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={publishing}
                  onClick={confirmAiListings}
                  className="px-5 py-2.5 rounded-xl bg-[#05A845] hover:bg-[#047430] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {publishing ? "Publishing..." : "Confirm & Publish to Storefront"}
                </button>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Manual Add Produce */}
      <form
        onSubmit={handleManualAdd}
        className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3"
      >
        <h2 className="font-extrabold text-sm text-slate-900">
          Add Harvest Item Manually
        </h2>
        <div className="grid sm:grid-cols-6 gap-2.5">
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Crop name"
            className="sm:col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
          >
            <option>Vegetables</option>
            <option>Leafy Greens</option>
            <option>Root Crops</option>
            <option>Fruits</option>
            <option>Spices &amp; Aromatics</option>
            <option>Value Bundles</option>
          </select>
          <select
            value={newUnit}
            onChange={(e) => setNewUnit(e.target.value as UnitType)}
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
          >
            <option value="250g">250g</option>
            <option value="500g">500g</option>
            <option value="1 kg">1 kg</option>
            <option value="piece">piece</option>
            <option value="bundle">bundle</option>
          </select>
          <input
            type="number"
            min="1"
            step="0.5"
            value={newPrice}
            onChange={(e) => setNewPrice(e.target.value)}
            placeholder="Price ₱"
            className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="rounded-xl bg-[#05A845] hover:bg-[#047430] text-white text-xs font-bold inline-flex items-center justify-center gap-1 py-2 px-3 cursor-pointer transition-all duration-200 ease-out hover:scale-[1.05] active:scale-95"
          >
            <Plus className="w-4 h-4" />
            Add Item
          </button>
        </div>
      </form>

      {/* Inventory Grid with One-Tap Sold Out Today */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((item) => (
          <div
            key={item.id}
            className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="font-extrabold text-sm text-slate-900">
                  {item.name}
                </h3>
                <p className="text-[11px] text-slate-500">
                  {item.category} • {item.unit_type} • {formatPhp(item.price)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => toggleSoldOut(item)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                  item.is_sold_out
                    ? "bg-rose-100 text-rose-700"
                    : "bg-[#EDFFF4] text-[#047430]"
                }`}
              >
                {item.is_sold_out ? "Sold Out Today" : "In Stock"}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 text-xs">
              <label className="text-slate-600 font-semibold">
                Stock Qty:
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateStock(item.id, item.stock_qty - 1)}
                  className="w-7 h-7 rounded-lg border border-slate-200 font-bold cursor-pointer"
                >
                  -
                </button>
                <span className="w-8 text-center font-extrabold">
                  {item.stock_qty}
                </span>
                <button
                  type="button"
                  onClick={() => updateStock(item.id, item.stock_qty + 5)}
                  className="w-7 h-7 rounded-lg border border-slate-200 font-bold cursor-pointer"
                >
                  +5
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
              <span className="text-[11px] text-slate-400">
                Daily Cap: {item.daily_cap_qty ?? "Unlimited"}
              </span>
              <label className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 hover:text-[#047430] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleImageUpload(item.id, f);
                  }}
                />
              </label>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
