import type { DeliveryTier, PricingConfig, Voucher } from "./types";

export const CITU_ZONE = {
  name: "CIT-U (Cebu Institute of Technology - University)",
  address: "CIT-U Main Gate, N. Bacalso Ave, Cebu City",
  lat: 10.2945,
  lng: 123.8811,
  radiusKm: 3.0,
} as const;

export const CITU_PRESET_PINS: {
  label: string;
  address: string;
  lat: number;
  lng: number;
}[] = [
  {
    label: "CIT-U Main Gate",
    address: "CIT-U Main Gate, N. Bacalso Ave, Cebu City",
    lat: 10.2945,
    lng: 123.8811,
  },
  {
    label: "CIT-U Back Gate / Tres de Abril",
    address: "CIT-U Back Gate / Tres de Abril Vendors, Cebu City",
    lat: 10.2962,
    lng: 123.8793,
  },
  {
    label: "Labangon Boarding Houses",
    address: "Labangon Boarding Houses, Katipunan St, Cebu City",
    lat: 10.2991,
    lng: 123.8819,
  },
  {
    label: "Punta Princesa Carinderia",
    address: "Punta Princesa Carinderia & Market Area, Cebu City",
    lat: 10.2912,
    lng: 123.8742,
  },
  {
    label: "Sambag 2 / Urgello",
    address: "Sambag 2 / Urgello Student Area, Cebu City",
    lat: 10.3016,
    lng: 123.8902,
  },
];

export const DEFAULT_PRICING: PricingConfig = {
  id: 1,
  base_fare: 45,
  included_km: 3,
  per_km_rate: 10,
  heavy_basket_kg: 5,
  heavy_basket_surcharge: 25,
  same_day_priority_surcharge: 60,
  by_batch_route_discount: 25,
  commission_rate_pct: 10,
  service_fee: 10,
  updated_at: new Date().toISOString(),
};

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const km = R * 2 * Math.asin(Math.sqrt(a));
  return Math.max(0.5, Math.round(km * 100) / 100);
}

export function isWithinCituDeliveryZone(
  lat: number,
  lng: number
): { allowed: boolean; distanceFromCituKm: number; maxRadiusKm: number } {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat - CITU_ZONE.lat);
  const dLng = toRad(lng - CITU_ZONE.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(CITU_ZONE.lat)) *
      Math.cos(toRad(lat)) *
      Math.sin(dLng / 2) ** 2;
  const rawKm = R * 2 * Math.asin(Math.sqrt(a));
  const distanceFromCituKm = Math.round(rawKm * 100) / 100;
  return {
    allowed: distanceFromCituKm <= CITU_ZONE.radiusKm,
    distanceFromCituKm,
    maxRadiusKm: CITU_ZONE.radiusKm,
  };
}

export interface FeeBreakdown {
  distanceKm: number;
  extraKm: number;
  baseFare: number;
  distanceFee: number;
  heavySurcharge: number;
  prioritySurcharge: number;
  batchDiscount: number;
  deliveryFee: number;
  serviceFee: number;
  voucherDiscount: number;
  commissionAmt: number;
  total: number;
}

export function calculateVoucherDiscount(
  subtotal: number,
  voucher: Voucher | null | undefined
): { discount: number; error: string | null } {
  if (!voucher) return { discount: 0, error: null };
  if (!voucher.active) {
    return { discount: 0, error: "This voucher is no longer active." };
  }
  if (voucher.expires_at && new Date(voucher.expires_at).getTime() <= Date.now()) {
    return { discount: 0, error: "This voucher has expired." };
  }
  if (subtotal < Number(voucher.min_order_amt)) {
    return {
      discount: 0,
      error: `Minimum order of ₱${Number(voucher.min_order_amt).toFixed(0)} required for ${voucher.code}.`,
    };
  }
  const raw =
    voucher.discount_type === "flat"
      ? Number(voucher.discount_value)
      : Math.round(subtotal * (Number(voucher.discount_value) / 100) * 100) / 100;
  return { discount: Math.min(subtotal, raw), error: null };
}

export function calculateDeliveryBreakdown(params: {
  subtotal: number;
  distanceKm: number;
  totalWeightKg: number;
  tier: DeliveryTier;
  pricing?: PricingConfig | null;
  voucher?: Voucher | null;
}): FeeBreakdown {
  const cfg = params.pricing ?? DEFAULT_PRICING;
  const distanceKm = Math.max(0.5, Number(params.distanceKm));
  const extraKm = Math.max(0, Math.round((distanceKm - Number(cfg.included_km)) * 100) / 100);
  const baseFare = Number(cfg.base_fare);
  const distanceFee = Math.round(extraKm * Number(cfg.per_km_rate) * 100) / 100;
  const heavySurcharge =
    params.totalWeightKg > Number(cfg.heavy_basket_kg)
      ? Number(cfg.heavy_basket_surcharge)
      : 0;

  const prioritySurcharge =
    params.tier === "SAME_DAY" ? Number(cfg.same_day_priority_surcharge) : 0;
  const batchDiscount =
    params.tier === "BY_BATCH" ? Number(cfg.by_batch_route_discount) : 0;

  const rawDelivery =
    params.tier === "SAME_DAY"
      ? baseFare + distanceFee + heavySurcharge + prioritySurcharge
      : Math.max(20, baseFare + distanceFee + heavySurcharge - batchDiscount);

  const deliveryFee = Math.round(rawDelivery * 100) / 100;
  const serviceFee = Number(cfg.service_fee);
  const { discount: voucherDiscount } = calculateVoucherDiscount(
    params.subtotal,
    params.voucher
  );
  const commissionAmt =
    Math.round(params.subtotal * (Number(cfg.commission_rate_pct) / 100) * 100) / 100;
  const total = Math.max(
    0,
    Math.round((params.subtotal - voucherDiscount + deliveryFee + serviceFee) * 100) / 100
  );

  return {
    distanceKm,
    extraKm,
    baseFare,
    distanceFee,
    heavySurcharge,
    prioritySurcharge,
    batchDiscount,
    deliveryFee,
    serviceFee,
    voucherDiscount,
    commissionAmt,
    total,
  };
}

export function getBatchCountdown(
  cutoffTime: string,
  now: Date = new Date()
): { windowLabel: string; remainingText: string; isToday: boolean } {
  const [hStr, mStr] = (cutoffTime || "15:00").split(":");
  const h = Number(hStr) || 15;
  const m = Number(mStr) || 0;

  // Format in Manila timezone (UTC+8)
  const manilaMs = now.getTime() + 8 * 60 * 60 * 1000;
  const manilaNow = new Date(manilaMs);
  const target = new Date(manilaMs);
  target.setUTCHours(h, m, 0, 0);

  let isToday = true;
  if (target.getTime() <= manilaNow.getTime()) {
    target.setUTCDate(target.getUTCDate() + 1);
    isToday = false;
  }

  const diffSec = Math.max(0, Math.floor((target.getTime() - manilaNow.getTime()) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;

  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const timeLabel = `${h12}:${String(m).padStart(2, "0")} ${period}`;

  return {
    windowLabel: `${isToday ? "Today" : "Tomorrow"} ${timeLabel} Batch`,
    remainingText: `${String(hrs).padStart(2, "0")}h ${String(mins).padStart(2, "0")}m ${String(secs).padStart(2, "0")}s`,
    isToday,
  };
}
