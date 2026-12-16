import { describe, expect, it } from "vitest";
import {
  CITU_ZONE,
  calculateDeliveryBreakdown,
  calculateVoucherDiscount,
  DEFAULT_PRICING,
  getBatchCountdown,
  haversineKm,
  isWithinCituDeliveryZone,
} from "@/lib/pricing";

describe("FreshKart pricing & distance logic", () => {
  it("computes realistic Metro Cebu haversine distance", () => {
    // Carbon Market Hub (10.2926, 123.8981) to IT Park Cebu (10.3304, 123.9064)
    const km = haversineKm(10.2926, 123.8981, 10.3304, 123.9064);
    expect(km).toBeGreaterThan(3.5);
    expect(km).toBeLessThan(5.0);
  });

  it("applies Same-Day priority surcharge and By-Batch discount properly", () => {
    const sameDay = calculateDeliveryBreakdown({
      subtotal: 300,
      distanceKm: 6,
      totalWeightKg: 3,
      tier: "SAME_DAY",
      pricing: DEFAULT_PRICING,
    });
    const byBatch = calculateDeliveryBreakdown({
      subtotal: 300,
      distanceKm: 6,
      totalWeightKg: 3,
      tier: "BY_BATCH",
      pricing: DEFAULT_PRICING,
    });

    // Base 45 + (3 extra km * 10 = 30) = 75. Same-Day +60 = 135; By-Batch -25 = 50
    expect(sameDay.deliveryFee).toBe(135);
    expect(byBatch.deliveryFee).toBe(50);
    expect(byBatch.deliveryFee).toBeLessThan(sameDay.deliveryFee);
  });

  it("adds heavy-basket surcharge when weight exceeds threshold", () => {
    const heavy = calculateDeliveryBreakdown({
      subtotal: 500,
      distanceKm: 3,
      totalWeightKg: 6.2,
      tier: "BY_BATCH",
      pricing: DEFAULT_PRICING,
    });
    expect(heavy.heavySurcharge).toBe(25);
    expect(heavy.deliveryFee).toBe(45); // 45 + 25 - 25
  });

  it("validates minimum order and flat/percent vouchers", () => {
    const flatFail = calculateVoucherDiscount(180, {
      code: "FRESH50",
      description: "₱50 off",
      discount_type: "flat",
      discount_value: 50,
      min_order_amt: 250,
      active: true,
      expires_at: null,
    });
    expect(flatFail.discount).toBe(0);
    expect(flatFail.error).toContain("Minimum order");

    const pctOk = calculateVoucherDiscount(400, {
      code: "BATCH20",
      description: "20% off",
      discount_type: "percent",
      discount_value: 20,
      min_order_amt: 200,
      active: true,
      expires_at: null,
    });
    expect(pctOk.discount).toBe(80);
    expect(pctOk.error).toBeNull();
  });

  it("computes batch cutoff window label and countdown", () => {
    const res = getBatchCountdown("16:00", new Date("2026-12-06T06:00:00Z")); // 2:00 PM Manila
    expect(res.isToday).toBe(true);
    expect(res.windowLabel).toContain("Today 4:00 PM");
  });

  it("enforces CIT-U 3.0 km buyer delivery geofence", () => {
    // CIT-U Back Gate / Tres de Abril
    const inside = isWithinCituDeliveryZone(10.2962, 123.8793);
    expect(inside.allowed).toBe(true);
    expect(inside.distanceFromCituKm).toBeLessThanOrEqual(CITU_ZONE.radiusKm);

    // IT Park Cebu (~4.8 km away) and Mactan (~10+ km away) should be outside
    const outsideItPark = isWithinCituDeliveryZone(10.3304, 123.9064);
    expect(outsideItPark.allowed).toBe(false);
    expect(outsideItPark.distanceFromCituKm).toBeGreaterThan(3.0);
  });
});
