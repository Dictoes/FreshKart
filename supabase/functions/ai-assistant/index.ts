import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type UnitType = "250g" | "500g" | "1 kg" | "piece" | "bundle";

interface LiveProduceCandidate {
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

interface RecipeCartDraftItem {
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

interface RecipeToCartResult {
  mode: "gemini" | "fallback";
  summary: string;
  storageTip: string;
  tierRecommendation: string;
  farm_id: string | null;
  farm_name: string | null;
  items: RecipeCartDraftItem[];
  estimatedSubtotal: number;
}

interface ListingDraftItem {
  name: string;
  category: string;
  unit_type: UnitType;
  weight_kg: number;
  price: number;
  stock_qty: number;
  description: string;
}

interface ChatToListingResult {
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

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "application/json",
    },
  });
}

function getPublishableOrAnonKey(): string {
  const rawPubKeys = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS");
  if (rawPubKeys) {
    try {
      const parsed = JSON.parse(rawPubKeys) as Record<string, string>;
      if (parsed.default) return parsed.default;
    } catch {
      // Fall back to SUPABASE_ANON_KEY
    }
  }
  return Deno.env.get("SUPABASE_ANON_KEY") ?? "";
}

function parseBudgetPhp(prompt: string): number | null {
  const match = prompt.match(/(?:₱|php|p|budget(?:\s+of)?)\s*(\d{2,5})/i);
  if (match) return Number(match[1]);
  const numOnly = prompt.match(/\b(\d{3,4})\b/);
  return numOnly ? Number(numOnly[1]) : null;
}

function buildFallbackRecipeToCart(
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

  const byFarm = new Map<
    string,
    { farmName: string; items: { item: LiveProduceCandidate; score: number }[] }
  >();
  for (const item of catalog) {
    if (item.stock_qty <= 0) continue;
    const itemText = `${item.name} ${item.category}`.toLowerCase();
    let score = 0;
    for (const kw of targetKeywords) {
      if (itemText.includes(kw)) score += 3;
    }
    if (score === 0 && lower.includes("budget")) score = 1;
    if (score > 0) {
      const group = byFarm.get(item.farm_id) ?? {
        farmName: item.farm_name,
        items: [],
      };
      group.items.push({ item, score });
      byFarm.set(item.farm_id, group);
    }
  }

  if (byFarm.size === 0 && catalog.length > 0) {
    for (const item of catalog.filter((c) => c.stock_qty > 0).slice(0, 4)) {
      const group = byFarm.get(item.farm_id) ?? {
        farmName: item.farm_name,
        items: [],
      };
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
      bestCandidates = group.items.sort(
        (a, b) => b.score - a.score || a.item.price - b.item.price
      );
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

function buildFallbackChatToListing(note: string): ChatToListingResult {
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

async function generateGeminiJson<T>(
  systemInstruction: string,
  userPrompt: string
): Promise<T | null> {
  const apiKey = (Deno.env.get("GEMINI_API_KEY") || Deno.env.get("GEMINI_API") || "").trim();
  if (!apiKey) {
    console.error("[ai-assistant] GEMINI_API_KEY secret is not set");
    return null;
  }

  const endpoints = [
    {
      label: "aistudio-3.5-flash-lite",
      url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      generationConfig: {
        responseMimeType: "application/json",
        thinkingConfig: { thinkingLevel: "MINIMAL" },
      },
      retries: 1,
    },
    {
      label: "aistudio-3.5-flash",
      url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent",
      generationConfig: {
        responseMimeType: "application/json",
        thinkingConfig: { thinkingLevel: "MINIMAL" },
      },
      retries: 0,
    },
  ];

  for (const { label, url, generationConfig, retries } of endpoints) {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemInstruction }],
            },
            contents: [
              {
                role: "user",
                parts: [{ text: userPrompt }],
              },
            ],
            generationConfig,
          }),
          signal: AbortSignal.timeout(15000),
        });

        if (!res.ok) {
          const errText = await res.text().catch(() => "");
          console.error(`[ai-assistant] ${label} HTTP ${res.status}: ${errText.slice(0, 300)}`);
          if ((res.status === 503 || res.status === 429) && attempt < retries) {
            await new Promise((r) => setTimeout(r, 600));
            continue;
          }
          break;
        }

        const json = await res.json();
        const parts = json?.candidates?.[0]?.content?.parts;
        const rawText = Array.isArray(parts)
          ? parts
              .filter(
                (p: { thought?: boolean; text?: unknown }) =>
                  !p?.thought && typeof p?.text === "string"
              )
              .map((p: { text: string }) => p.text)
              .join("")
          : "";

        if (!rawText.trim()) {
          console.error(`[ai-assistant] ${label} empty response parts`);
          break;
        }

        const cleaned = rawText
          .trim()
          .replace(/^```(?:json)?\s*/i, "")
          .replace(/\s*```$/i, "")
          .trim();

        return JSON.parse(cleaned) as T;
      } catch (err) {
        console.error(
          `[ai-assistant] ${label} error:`,
          err instanceof Error ? err.message : "unknown"
        );
        break;
      }
    }
  }

  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: CORS_HEADERS });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    getPublishableOrAnonKey(),
    {
      global: {
        headers: {
          Authorization: authHeader,
        },
      },
    }
  );

  const {
    data: { user },
    error: userErr,
  } = await supabase.auth.getUser(token);

  if (userErr || !user) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  const { data: profile } = await supabase
    .from("users")
    .select("id, role, full_name, verified")
    .eq("id", user.id)
    .single();

  if (!profile) {
    return jsonResponse({ error: "User profile not found" }, 403);
  }

  const body = await req.json().catch(() => null);
  const action = body?.action;

  if (action === "recipe-to-cart") {
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    if (prompt.length < 2 || prompt.length > 500) {
      return jsonResponse({ error: "Please enter a recipe or budget request." }, 400);
    }

    const { data: rawItems, error } = await supabase
      .from("produce_items")
      .select("id, farm_id, name, category, unit_type, weight_kg, price, stock_qty, is_sold_out, farms!inner(farm_name, is_open)")
      .eq("is_sold_out", false)
      .gt("stock_qty", 0);

    if (error) {
      return jsonResponse({ error: error.message }, 500);
    }

    const catalog: LiveProduceCandidate[] = (rawItems ?? [])
      .filter((row) => {
        const farm = Array.isArray(row.farms) ? row.farms[0] : row.farms;
        return farm?.is_open !== false;
      })
      .map((row) => {
        const farm = Array.isArray(row.farms) ? row.farms[0] : row.farms;
        return {
          id: row.id,
          farm_id: row.farm_id,
          farm_name: farm?.farm_name ?? "Local Farm",
          name: row.name,
          category: row.category,
          unit_type: row.unit_type as UnitType,
          weight_kg: Number(row.weight_kg),
          price: Number(row.price),
          stock_qty: Number(row.stock_qty),
        };
      });

    let result: RecipeToCartResult | null = null;
    const geminiResp = await generateGeminiJson<{
      summary: string;
      storageTip: string;
      tierRecommendation: string;
      farm_id: string;
      items: { item_id: string; qty: number; reason: string }[];
    }>(
      `You are FreshKart's Philippine farm-to-table AI Assistant. Pick ONLY from the provided live inventory JSON. Never invent IDs, prices, or unavailable produce. All items in a cart MUST belong to ONE farm_id. Return strict JSON with keys: summary, storageTip, tierRecommendation, farm_id, items:[{item_id, qty, reason}].`,
      `Buyer request: "${prompt}"\n\nLive inventory:\n${JSON.stringify(catalog)}`
    );

    if (geminiResp && Array.isArray(geminiResp.items) && geminiResp.items.length > 0) {
      const byId = new Map(catalog.map((c) => [c.id, c]));
      const validatedItems = geminiResp.items
        .map((pick) => {
          const real = byId.get(pick.item_id);
          if (!real) return null;
          const safeQty = Math.max(1, Math.min(Number(pick.qty) || 1, real.stock_qty));
          return {
            item_id: real.id,
            farm_id: real.farm_id,
            farm_name: real.farm_name,
            name: real.name,
            unit_type: real.unit_type,
            weight_kg: real.weight_kg,
            qty: safeQty,
            price: real.price,
            reason: pick.reason || "Recommended for your dish",
          };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);

      if (validatedItems.length > 0) {
        const primaryFarmId = validatedItems[0].farm_id;
        const singleFarmItems = validatedItems.filter((i) => i.farm_id === primaryFarmId);
        const subtotal = singleFarmItems.reduce((s, i) => s + i.price * i.qty, 0);
        result = {
          mode: "gemini",
          summary: geminiResp.summary,
          storageTip: geminiResp.storageTip,
          tierRecommendation: geminiResp.tierRecommendation,
          farm_id: primaryFarmId,
          farm_name: singleFarmItems[0].farm_name,
          items: singleFarmItems,
          estimatedSubtotal: Math.round(subtotal * 100) / 100,
        };
      }
    }

    if (!result) {
      result = buildFallbackRecipeToCart(prompt, catalog);
    }

    const { data: sessionRow } = await supabase
      .from("ai_sessions")
      .insert({
        user_id: profile.id,
        role: profile.role,
        intent_type: "RECIPE_TO_CART",
        prompt,
        draft_payload: result,
      })
      .select("id")
      .single();

    return jsonResponse({
      sessionId: sessionRow?.id ?? null,
      ...result,
    });
  }

  if (action === "chat-to-listing") {
    if (!["farmer", "admin"].includes(profile.role)) {
      return jsonResponse({ error: "Farmer access required" }, 403);
    }

    const mode = body?.mode === "insights" ? "insights" : "listing";

    if (mode === "insights") {
      const { data: orderItems } = await supabase
        .from("order_items")
        .select("item_name, qty, unit_price")
        .limit(100);

      const tally = new Map<string, { qty: number; revenue: number }>();
      for (const row of orderItems ?? []) {
        const curr = tally.get(row.item_name) ?? { qty: 0, revenue: 0 };
        curr.qty += Number(row.qty);
        curr.revenue += Number(row.qty) * Number(row.unit_price);
        tally.set(row.item_name, curr);
      }

      const topCrops = [...tally.entries()]
        .map(([name, stats]) => ({ name, ...stats }))
        .sort((a, b) => b.qty - a.qty)
        .slice(0, 5);

      const geminiInsights = await generateGeminiJson<{ summary: string; tips: string[] }>(
        "You are FreshKart's Harvest Demand Analyst. Summarize top selling Philippine crops concisely using ONLY the provided stats. Return JSON {summary, tips:string[]}.",
        JSON.stringify(topCrops)
      );

      const payload = {
        mode: geminiInsights ? "gemini" : "fallback",
        summary:
          geminiInsights?.summary ??
          (topCrops.length > 0
            ? `Top demand crops across recent orders: ${topCrops.map((c) => `${c.name} (${c.qty} units)`).join(", ")}.`
            : "No recent sales data yet—list staple leafy greens and sinigang bundles first."),
        tips:
          geminiInsights?.tips ?? [
            "Leafy greens (Pechay, Kangkong) convert best under By-Batch morning cutoffs.",
            "Bundle Sinigang packs increase average basket weight and farm revenue per drop.",
            "Set daily kilo caps on fragile berries and tomatoes to minimize unsold spoilage.",
          ],
        topCrops,
      };

      const { data: sessionRow } = await supabase
        .from("ai_sessions")
        .insert({
          user_id: profile.id,
          role: profile.role,
          intent_type: "HARVEST_INSIGHTS",
          prompt: "Generate harvest demand insights",
          draft_payload: payload,
        })
        .select("id")
        .single();

      return jsonResponse({ sessionId: sessionRow?.id ?? null, ...payload });
    }

    const note = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    if (!note) {
      return jsonResponse({ error: "Enter your harvest note first." }, 400);
    }

    let result: ChatToListingResult | null = null;
    const geminiDraft = await generateGeminiJson<{
      summary: string;
      drafts: ListingDraftItem[];
    }>(
      `Parse a Filipino farmer's short harvest note into structured FreshKart produce listings. Allowed unit_type values: "250g", "500g", "1 kg", "piece", "bundle". Return JSON {summary, drafts:[{name, category, unit_type, weight_kg, price, stock_qty, description}]}.`,
      note
    );

    if (geminiDraft && Array.isArray(geminiDraft.drafts) && geminiDraft.drafts.length > 0) {
      result = { mode: "gemini", ...geminiDraft };
    } else {
      result = buildFallbackChatToListing(note);
    }

    const { data: sessionRow } = await supabase
      .from("ai_sessions")
      .insert({
        user_id: profile.id,
        role: profile.role,
        intent_type: "CHAT_TO_LISTING",
        prompt: note,
        draft_payload: result,
      })
      .select("id")
      .single();

    return jsonResponse({ sessionId: sessionRow?.id ?? null, ...result });
  }

  if (action === "dispute-triage") {
    if (profile.role !== "admin") {
      return jsonResponse({ error: "Admin access required" }, 403);
    }

    const disputeId = typeof body?.disputeId === "string" ? body.disputeId.trim() : "";
    if (!disputeId) {
      return jsonResponse({ error: "Invalid dispute ID" }, 400);
    }

    const { data: dispute, error } = await supabase
      .from("disputes")
      .select(
        "*, orders!inner(order_number, subtotal, total, delivery_tier, order_items(item_name, qty, unit_price), deliveries(pickup_photo, dropoff_photo))"
      )
      .eq("id", disputeId)
      .single();

    if (error || !dispute) {
      return jsonResponse({ error: "Dispute not found" }, 404);
    }

    const order = Array.isArray(dispute.orders) ? dispute.orders[0] : dispute.orders;
    const delivery = Array.isArray(order?.deliveries)
      ? order.deliveries[0]
      : order?.deliveries;

    const contextObj = {
      reason: dispute.reason,
      description: dispute.description,
      orderNumber: order?.order_number,
      subtotal: Number(order?.subtotal ?? 0),
      items: order?.order_items ?? [],
      hasPickupPhoto: Boolean(delivery?.pickup_photo),
      hasDropoffPhoto: Boolean(delivery?.dropoff_photo),
    };

    const geminiResult = await generateGeminiJson<{
      summary: string;
      recommendation: "PARTIAL_REFUND" | "FULL_REFUND" | "REJECT";
      suggestedRefundAmount: number;
    }>(
      "You are FreshKart Admin Dispute Triage AI. Review buyer claim, items, and freshness photo presence. Never exceed order subtotal for refund. Return JSON {summary, recommendation, suggestedRefundAmount}.",
      JSON.stringify(contextObj)
    );

    const amountMatch = dispute.description.match(/₱\s*(\d+(?:\.\d{1,2})?)/);
    const claimedAmt = amountMatch
      ? Number(amountMatch[1])
      : Math.round(contextObj.subtotal * 0.25);
    const safeFallbackRefund = Math.min(contextObj.subtotal, Math.max(20, claimedAmt));

    const summary =
      geminiResult?.summary ??
      `Claim (${dispute.reason}) on ${contextObj.orderNumber}. Pickup proof ${
        contextObj.hasPickupPhoto ? "present" : "missing"
      }, drop-off proof ${
        contextObj.hasDropoffPhoto ? "present" : "missing"
      }. Buyer requests compensation for specific produce condition; partial refund of ₱${safeFallbackRefund.toFixed(2)} preserves buyer trust while capping farm loss.`;

    const recommendation = geminiResult?.recommendation ?? "PARTIAL_REFUND";
    const suggestedRefundAmount = Math.min(
      contextObj.subtotal,
      Number(geminiResult?.suggestedRefundAmount ?? safeFallbackRefund)
    );

    await supabase
      .from("disputes")
      .update({
        status: "AI_TRIAGED",
        ai_triage_summary: summary,
        ai_recommendation: recommendation,
        refund_amount: suggestedRefundAmount,
      })
      .eq("id", dispute.id);

    const { data: sessionRow } = await supabase
      .from("ai_sessions")
      .insert({
        user_id: profile.id,
        role: "admin",
        intent_type: "DISPUTE_TRIAGE",
        prompt: `Triage dispute ${dispute.id}`,
        draft_payload: { summary, recommendation, suggestedRefundAmount },
      })
      .select("id")
      .single();

    return jsonResponse({
      mode: geminiResult ? "gemini" : "fallback",
      sessionId: sessionRow?.id ?? null,
      summary,
      recommendation,
      suggestedRefundAmount,
    });
  }

  if (action === "rider-summary") {
    if (!["rider", "admin"].includes(profile.role)) {
      return jsonResponse({ error: "Rider access required" }, 403);
    }

    const { data: deliveries, error } = await supabase
      .from("deliveries")
      .select(
        "id, status, cod_amount, orders!inner(order_number, delivery_address, delivery_notes, delivery_tier, payment_method, order_items(item_name, qty, unit_type))"
      )
      .eq("rider_id", profile.id)
      .in("status", ["ASSIGNED", "PICKED_UP"]);

    if (error) {
      return jsonResponse({ error: error.message }, 500);
    }

    const stops = (deliveries ?? []).map((d) => {
      const order = Array.isArray(d.orders) ? d.orders[0] : d.orders;
      const items = order?.order_items ?? [];
      const fragile = items
        .filter((i: { item_name: string }) =>
          /strawberr|tomato|kamatis|lettuce|eggplant|talong/i.test(i.item_name)
        )
        .map((i: { item_name: string }) => i.item_name);

      return {
        deliveryId: d.id,
        orderNumber: order?.order_number ?? "FK",
        address: order?.delivery_address ?? "Pinned Location",
        gateNote: order?.delivery_notes || "No special gate instructions",
        codAmount: Number(d.cod_amount),
        paymentMethod: order?.payment_method ?? "COD",
        fragileItems: fragile,
        itemCount: items.length,
      };
    });

    const geminiSummary =
      stops.length > 0
        ? await generateGeminiJson<{ headline: string; checklist: string[] }>(
            "Summarize rider multi-drop delivery stops concisely: highlight COD amounts, gate landmarks, and fragile produce. Return JSON {headline, checklist:string[]}.",
            JSON.stringify(stops)
          )
        : null;

    const totalCod = stops.reduce((s, st) => s + st.codAmount, 0);
    const checklist =
      geminiSummary?.checklist ??
      stops.map(
        (s, idx) =>
          `Stop ${idx + 1} (${s.orderNumber}) — ${s.address}. Gate: "${s.gateNote}". ${
            s.codAmount > 0 ? `Collect COD ₱${s.codAmount.toFixed(2)}.` : "Prepaid."
          }${s.fragileItems.length ? ` Handle gently: ${s.fragileItems.join(", ")}.` : ""}`
      );

    const payload = {
      mode: geminiSummary ? "gemini" : "fallback",
      headline:
        geminiSummary?.headline ??
        `${stops.length} active drop${stops.length === 1 ? "" : "s"} • Total COD to collect: ₱${totalCod.toFixed(2)}`,
      checklist,
      stops,
    };

    const { data: sessionRow } = await supabase
      .from("ai_sessions")
      .insert({
        user_id: profile.id,
        role: profile.role,
        intent_type: "RIDER_ROUTE_SUMMARY",
        prompt: `Summarize ${stops.length} active stops`,
        draft_payload: payload,
      })
      .select("id")
      .single();

    return jsonResponse({ sessionId: sessionRow?.id ?? null, ...payload });
  }

  return jsonResponse({ error: "Unknown action" }, 400);
});
