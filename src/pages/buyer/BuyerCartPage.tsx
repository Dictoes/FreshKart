import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { CartCheckoutClient } from "@/components/buyer/CartCheckoutClient";
import { DEFAULT_PRICING } from "@/lib/pricing";
import { supabase } from "@/lib/supabase/client";
import type { Farm, PricingConfig, Voucher } from "@/lib/types";

export function BuyerCartPage() {
  const { profile } = useAuth();
  const [farms, setFarms] = useState<Farm[]>([]);
  const [pricing, setPricing] = useState<PricingConfig>(DEFAULT_PRICING);
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      supabase.from("farms").select("*, hub:collection_hubs(*)"),
      supabase.from("pricing_config").select("*").eq("id", 1).single(),
      supabase.from("vouchers").select("*").eq("active", true),
    ]).then(([farmsRes, pricingRes, vouchersRes]) => {
      if (!active) return;
      setFarms((farmsRes.data ?? []) as Farm[]);
      if (pricingRes.data) setPricing(pricingRes.data as PricingConfig);
      setVouchers((vouchersRes.data ?? []) as Voucher[]);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  if (!profile || loading) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
        <Loader2 className="w-4 h-4 animate-spin text-[#05A845]" />
        Loading checkout basket...
      </div>
    );
  }

  return (
    <CartCheckoutClient
      profile={profile}
      farms={farms}
      pricing={pricing}
      vouchers={vouchers}
    />
  );
}
