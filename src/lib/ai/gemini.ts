import type { UnitType } from "@/lib/types";

export interface LiveProduceCandidate {
  id: string;
  farm_id: string;
  farm_name: string;
  name: string;
  category: string;
  unit_type: UnitType;
  weight_kg: number;
  price: number;
  stock_qty: number;
}

export interface RecipeCartDraftItem {
  item_id: string;
  farm_id: string;
  farm_name: string;
  name: string;
  unit_type: UnitType;
  weight_kg: number;
  qty: number;
  price: number;
  reason: string;
}

export interface RecipeToCartResult {
  mode: "gemini" | "fallback";
  summary: string;
  storageTip: string;
  tierRecommendation: string;
  farm_id: string | null;
  farm_name: string | null;
  items: RecipeCartDraftItem[];
  estimatedSubtotal: number;
}

export interface ListingDraftItem {
  name: string;
  category: string;
  unit_type: UnitType;
  weight_kg: number;
  price: number;
  stock_qty: number;
  description: string;
}

export interface ChatToListingResult {
  mode: "gemini" | "fallback";
  summary: string;
  drafts: ListingDraftItem[];
}

const RECIPE_KEYWORDS: Record<string, string[]> = {
  sinigang: ["sinigang", "kangkong", "sitaw", "labanos", "kamatis", "okra", "calamansi", "radish", "tomato"],
  pinakbet: ["kalabasa", "talong", "ampalaya", "sitaw", "okra", "kamatis", "garlic", "onion", "squash"],
  tinola: ["papaya", "malunggay", "ginger", "luya", "onion", "garlic"],
  chopsuey: ["carrots", "pechay", "baguio beans", "beans", "onion", "garlic"],
  salad: ["lettuce", "tomato", "kamatis", "strawberries", "carrots"],
  soup: ["pechay", "carrots", "kalabasa", "malunggay", "kamatis", "ginger", "onion"],
};

const UNIT_WEIGHT_DEFAULT: Record<UnitType, number> = {
  "250g": 0.25,
  "500g": 0.5,
  "1 kg": 1.0,
  piece: 0.75,
  bundle: 0.35,
};

function parseBudgetPhp(prompt: string): number | null {
  const match = prompt.match(/(?:₱|php|p|budget(?:\s+of)?)\s*(\d{2,5})/i);
  if (match) return Number(match[1]);
  const numOnly = prompt.match(/\b(\d{3,4})\b/);
  return numOnly ? Number(numOnly[1]) : null;
}

export function buildFallbackRecipeToCart(
  prompt: string,
  catalog: LiveProduceCandidate[]
): RecipeToCartResult {
  const lower = prompt.toLowerCase();
  const budget = parseBudgetPhp(prompt);

  let targetKeywords: string[] = [];
  for (const [dish, words] of Object.entries(RECIPE_KEYWORDS)) {
    if (lower.includes(dish)) {
      targetKeywords = [...targetKeywords, ...words];
    }
  }
  if (targetKeywords.length === 0) {
    targetKeywords = lower
      .split(/[\s,]+/)
      .filter((w) => w.length >= 3);
  }

  const byFarm = new Map<string, { farmName: string; items: { item: LiveProduceCandidate; score: number }[] }>();
  for (const item of catalog) {
    if (item.stock_qty <= 0) continue;
    const itemText = `${item.name} ${item.category}`.toLowerCase();
    let score = 0;
    for (const kw of targetKeywords) {
      if (itemText.includes(kw)) score += 3;
    }
    if (score === 0 && lower.includes("budget")) score = 1;
    if (score > 0) {
      const group = byFarm.get(item.farm_id) ?? { farmName: item.farm_name, items: [] };
      group.items.push({ item, score });
      byFarm.set(item.farm_id, group);
    }
  }

  if (byFarm.size === 0 && catalog.length > 0) {
    for (const item of catalog.filter((c) => c.stock_qty > 0).slice(0, 4)) {
      const group = byFarm.get(item.farm_id) ?? { farmName: item.farm_name, items: [] };
      group.items.push({ item, score: 1 });
      byFarm.set(item.farm_id, group);
    }
  }

  let bestFarmId: string | null = null;
  let bestFarmName: string | null = null;
  let bestScore = -1;
  let bestCandidates: { item: LiveProduceCandidate; score: number }[] = [];

  for (const [farmId, group] of byFarm.entries()) {
    const totalScore = group.items.reduce((s, x) => s + x.score, 0);
    if (totalScore > bestScore) {
      bestScore = totalScore;
      bestFarmId = farmId;
      bestFarmName = group.farmName;
      bestCandidates = group.items.sort((a, b) => b.score - a.score || a.item.price - b.item.price);
    }
  }

  const picked: RecipeCartDraftItem[] = [];
  let running = 0;
  for (const { item } of bestCandidates) {
    if (picked.length >= 5) break;
    if (budget && running + Number(item.price) > budget && picked.length > 0) {
      continue;
    }
    picked.push({
      item_id: item.id,
      farm_id: item.farm_id,
      farm_name: item.farm_name,
      name: item.name,
      unit_type: item.unit_type,
      weight_kg: Number(item.weight_kg),
      qty: 1,
      price: Number(item.price),
      reason: "Matched live farm harvest stock",
    });
    running += Number(item.price);
  }

  return {
    mode: "fallback",
    summary:
      picked.length > 0
        ? `Built a fresh ${picked.length}-item basket from ${bestFarmName} based on live stock${budget ? ` within your ₱${budget} budget` : ""}.`
        : "No matching in-stock items were found right now.",
    storageTip:
      "Wrap leafy greens (pechay, kangkong, lettuce) in a dry paper towel inside a breathable bag in the crisper drawer; keep tomatoes and squash cool and dry.",
    tierRecommendation:
      "Choose By-Batch Delivery to save ₱25+ on shipping for everyday cooking, or Same-Day Priority if cooking within 2 hours.",
    farm_id: bestFarmId,
    farm_name: bestFarmName,
    items: picked,
    estimatedSubtotal: Math.round(running * 100) / 100,
  };
}

function inferCategory(name: string): string {
  const n = name.toLowerCase();
  if (/pechay|kangkong|lettuce|malunggay|spinach|cabbage/.test(n)) return "Leafy Greens";
  if (/carrot|labanos|radish|potato|kamote/.test(n)) return "Root Crops";
  if (/calamansi|saba|banana|strawberry|strawberries|papaya|mango/.test(n)) return "Fruits";
  if (/luya|ginger|garlic|onion|sibuyas/.test(n)) return "Spices & Aromatics";
  if (/pack|bundle|sinigang/.test(n)) return "Value Bundles";
  return "Vegetables";
}

function normalizeUnit(raw: string | undefined): UnitType {
  const u = (raw || "").toLowerCase();
  if (u.includes("250")) return "250g";
  if (u.includes("500")) return "500g";
  if (u.includes("kg") || u.includes("kilo")) return "1 kg";
  if (u.includes("piece") || u.includes("pc")) return "piece";
  if (u.includes("bundle") || u.includes("tali")) return "bundle";
  return "1 kg";
}

export function buildFallbackChatToListing(note: string): ChatToListingResult {
  const segments = note
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const drafts: ListingDraftItem[] = [];
  for (const seg of segments) {
    const qtyMatch = seg.match(
      /^(\d+)\s*(250g|500g|1\s*kg|kg|kilos?|bundles?|tali|pieces?|pcs?)?\s+(.+?)(?:\s+(?:at|@|for|php|₱)\s*₱?(\d+(?:\.\d{1,2})?))?$/i
    );
    if (qtyMatch) {
      const qty = Math.max(1, Number(qtyMatch[1]));
      const unitType = normalizeUnit(qtyMatch[2]);
      const rawName = qtyMatch[3].replace(/\s+(?:at|@|for|php|₱).*$/i, "").trim();
      const priceMatch = seg.match(/(?:at|@|for|php|₱)\s*₱?(\d+(?:\.\d{1,2})?)/i);
      const price = priceMatch ? Number(priceMatch[1]) : unitType === "bundle" ? 35 : 60;
      const cleanName = rawName
        .split(/\s+/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");

      drafts.push({
        name: cleanName,
        category: inferCategory(cleanName),
        unit_type: unitType,
        weight_kg: UNIT_WEIGHT_DEFAULT[unitType],
        price,
        stock_qty: qty,
        description: `Fresh daily harvest: ${cleanName} (${unitType}).`,
      });
    }
  }

  return {
    mode: "fallback",
    summary:
      drafts.length > 0
        ? `Parsed ${drafts.length} harvest item${drafts.length > 1 ? "s" : ""}. Review prices & units and tap Confirm & Publish.`
        : "Could not parse items. Try format like: '20 kg pechay at 65, 15 bundles kangkong at 30'.",
    drafts,
  };
}
