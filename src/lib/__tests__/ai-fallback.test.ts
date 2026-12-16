import { describe, expect, it } from "vitest";
import {
  buildFallbackChatToListing,
  buildFallbackRecipeToCart,
  type LiveProduceCandidate,
} from "@/lib/ai/gemini";

const MOCK_CATALOG: LiveProduceCandidate[] = [
  {
    id: "item-1",
    farm_id: "farm-1",
    farm_name: "Busay Co-op",
    name: "Sinigang Veggie Pack",
    category: "Value Bundles",
    unit_type: "bundle",
    weight_kg: 1.1,
    price: 125,
    stock_qty: 10,
  },
  {
    id: "item-2",
    farm_id: "farm-1",
    farm_name: "Busay Co-op",
    name: "Native Tomatoes (Kamatis)",
    category: "Vegetables",
    unit_type: "500g",
    weight_kg: 0.5,
    price: 54,
    stock_qty: 12,
  },
  {
    id: "item-3",
    farm_id: "farm-2",
    farm_name: "Dalaguete Greens",
    name: "Dalaguete Pechay",
    category: "Leafy Greens",
    unit_type: "500g",
    weight_kg: 0.5,
    price: 48,
    stock_qty: 0, // out of stock
  },
];

describe("FreshKart AI grounded fallback helpers", () => {
  it("builds single-farm Recipe-to-Cart basket within budget from live stock only", () => {
    const draft = buildFallbackRecipeToCart(
      "Vegetables for Sinigang under ₱200",
      MOCK_CATALOG
    );
    expect(draft.farm_id).toBe("farm-1");
    expect(draft.items.length).toBeGreaterThan(0);
    expect(draft.estimatedSubtotal).toBeLessThanOrEqual(200);
    expect(draft.items.every((i) => i.farm_id === "farm-1")).toBe(true);
  });

  it("parses farmer Chat-to-Listing notes into structured produce cards", () => {
    const parsed = buildFallbackChatToListing(
      "20 kg pechay at 65, 15 bundles kangkong at 30"
    );
    expect(parsed.drafts).toHaveLength(2);
    expect(parsed.drafts[0]).toMatchObject({
      name: "Pechay",
      unit_type: "1 kg",
      price: 65,
      stock_qty: 20,
      category: "Leafy Greens",
    });
    expect(parsed.drafts[1]).toMatchObject({
      name: "Kangkong",
      unit_type: "bundle",
      price: 30,
      stock_qty: 15,
      category: "Leafy Greens",
    });
  });
});
