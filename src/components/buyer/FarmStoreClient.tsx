"use client";

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Clock,
  Minus,
  Plus,
  ShoppingCart,
  Star,
  Truck,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useCart } from "@/components/buyer/CartProvider";
import { ProduceImage } from "@/components/ProduceImage";
import { formatPhp, formatShortTime } from "@/lib/format";
import { getBatchCountdown } from "@/lib/pricing";
import { getFarmImageUrl, getProduceImageUrl } from "@/lib/produce-images";
import type { Farm, ProduceItem } from "@/lib/types";

export function FarmStoreClient({
  farm,
  initialItems,
}: {
  farm: Farm;
  initialItems: ProduceItem[];
}) {
  const [items, setItems] = useState<ProduceItem[]>(initialItems);
  const [now, setNow] = useState(() => new Date());
  const { items: cartItems, addItem, updateQty, totalCount, subtotal } = useCart();

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`farm-items-${farm.id}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "produce_items",
          filter: `farm_id=eq.${farm.id}`,
        },
        (payload) => {
          if (payload.eventType === "UPDATE") {
            const updated = payload.new as ProduceItem;
            setItems((prev) =>
              prev.map((it) => (it.id === updated.id ? updated : it))
            );
          } else if (payload.eventType === "INSERT") {
            const inserted = payload.new as ProduceItem;
            setItems((prev) => [...prev, inserted]);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [farm.id]);

  const countdown = getBatchCountdown(farm.batch_cutoff, now);

  const grouped = items.reduce<Record<string, ProduceItem[]>>((acc, item) => {
    const key = item.category || "Vegetables";
    acc[key] = acc[key] ? [...acc[key], item] : [item];
    return acc;
  }, {});

  function getCartQty(itemId: string): number {
    return cartItems.find((ci) => ci.item.id === itemId)?.qty ?? 0;
  }

  return (
    <div className="space-y-6 pb-20">
      <Link
        to="/buyer"
        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#05A845]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Groceries &amp; Farms
      </Link>

      {/* Farm Banner & Header */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden grid md:grid-cols-12">
        <div className="md:col-span-4 h-44 md:h-auto bg-slate-100">
          <ProduceImage
            src={getFarmImageUrl(farm.farm_name, farm.banner_url)}
            alt={farm.farm_name}
            className="w-full h-full object-cover"
          />
        </div>
        <div className="md:col-span-8 p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded bg-[#F2FAF5] text-[#047430] text-xs font-bold border border-[#05A845]/20">
                Verified Farm
              </span>
              {farm.hub ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-sky-50 text-sky-700 text-xs font-semibold">
                  <Truck className="w-3.5 h-3.5" />
                  Hub: {farm.hub.name}
                </span>
              ) : null}
            </div>
            <span className="inline-flex items-center gap-1 text-sm font-bold text-slate-900">
              <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
              {Number(farm.rating_avg).toFixed(2)} ({farm.rating_count})
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {farm.farm_name}
          </h1>
          <p className="text-sm text-slate-600">{farm.description}</p>

          <div className="pt-2 flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600 border-t border-slate-100">
            <span className="inline-flex items-center gap-1.5 text-[#047430] tabular-nums">
              <Clock className="w-4 h-4" />
              By-Batch Cutoff: {formatShortTime(farm.batch_cutoff)} ({countdown.remainingText} left)
            </span>
            <span className="text-orange-600">Same-Day Priority: 1–3 hrs</span>
          </div>
        </div>
      </div>

      {/* Grouped Produce Grid */}
      {Object.entries(grouped).map(([categoryName, categoryItems]) => (
        <section key={categoryName} className="space-y-3">
          <h2 className="text-base font-extrabold text-slate-900">
            {categoryName}
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {categoryItems.map((item) => {
              const qty = getCartQty(item.id);
              const soldOut = item.is_sold_out || item.stock_qty <= 0;
              const imgUrl = getProduceImageUrl(
                item.name,
                item.category,
                item.image_url
              );
              const isSulit = Number(item.price) <= 99;
              return (
                <div
                  key={item.id}
                  className={`bg-white rounded-xl border overflow-hidden flex flex-col justify-between transition ${
                    soldOut
                      ? "border-slate-200 opacity-65"
                      : "border-slate-200 hover:border-[#05A845]"
                  }`}
                >
                  <div className="relative h-40 bg-slate-100">
                    <ProduceImage
                      src={imgUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                    {isSulit && !soldOut ? (
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-red-600 text-white text-[10px] font-bold">
                        Under ₱99
                      </span>
                    ) : null}

                    {!soldOut ? (
                      <div className="absolute bottom-2.5 right-2.5">
                        {qty === 0 ? (
                          <button
                            type="button"
                            onClick={() => addItem(item, farm.farm_name, 1)}
                            aria-label={`Add ${item.name}`}
                            className="w-9 h-9 rounded-full bg-[#05A845] hover:bg-[#047430] text-white flex items-center justify-center shadow-md hover:shadow-lg cursor-pointer transition-all duration-200 ease-out hover:scale-[1.15] active:scale-95"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        ) : (
                          <div className="flex items-center gap-1 bg-white border border-[#05A845] rounded-full p-0.5 shadow-md">
                            <button
                              type="button"
                              onClick={() => updateQty(item.id, qty - 1)}
                              className="w-7 h-7 rounded-full hover:bg-slate-100 text-[#047430] flex items-center justify-center cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-5 text-center text-xs font-extrabold text-slate-900 tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => addItem(item, farm.farm_name, 1)}
                              disabled={qty >= item.stock_qty}
                              className="w-7 h-7 rounded-full bg-[#05A845] hover:bg-[#047430] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer transition-all duration-200 ease-out hover:scale-[1.15] active:scale-95 disabled:hover:scale-100"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded bg-slate-900/80 text-white text-[10px] font-bold">
                        Sold Out
                      </span>
                    )}
                  </div>

                  <div className="p-3.5 space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-base font-extrabold text-slate-900 tabular-nums">
                        {formatPhp(item.price)}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {item.unit_type}
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 text-sm line-clamp-1">
                      {item.name}
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {soldOut ? "Sold Out Today" : `${item.stock_qty} available`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ))}

      {/* Sticky Checkout Bar */}
      {totalCount > 0 ? (
        <div className="fixed bottom-16 md:bottom-6 inset-x-4 max-w-xl mx-auto z-20">
          <Link
            to="/buyer/cart"
            className="flex items-center justify-between px-5 py-3.5 rounded-xl bg-[#05A845] hover:bg-[#047430] text-white shadow-xl transition"
          >
            <div className="flex items-center gap-2.5">
              <ShoppingCart className="w-5 h-5" />
              <span className="text-sm font-bold">
                {totalCount} item{totalCount > 1 ? "s" : ""} in basket
              </span>
            </div>
            <span className="text-sm font-extrabold tabular-nums">
              Checkout • {formatPhp(subtotal)}
            </span>
          </Link>
        </div>
      ) : null}
    </div>
  );
}
