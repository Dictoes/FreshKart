import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { AdminPricingClient } from "@/components/admin/AdminPricingClient";
import { DEFAULT_PRICING } from "@/lib/pricing";
import { supabase } from "@/lib/supabase/client";
import type { PricingConfig, Voucher } from "@/lib/types";

export function AdminPricingPage() {
  const [pricing, setPricing] = useState<PricingConfig>(DEFAULT_PRICING);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      supabase.from("pricing_config").select("*").eq("id", 1).single(),
      supabase.from("vouchers").select("*").order("created_at", { ascending: false }),
    ]).then(([pricingRes, vouchersRes]) => {
      if (!active) return;
      if (pricingRes.data) setPricing(pricingRes.data as PricingConfig);
      setVouchers((vouchersRes.data ?? []) as Voucher[]);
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
        Loading pricing &amp; vouchers...
      </div>
    );
  }

  return (
    <AdminPricingClient initialPricing={pricing} initialVouchers={vouchers} />
  );
}
