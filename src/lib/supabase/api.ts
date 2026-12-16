import {
  SUPABASE_PUBLISHABLE_KEY,
  SUPABASE_URL,
  supabase,
} from "@/lib/supabase/client";
import { isWithinCituDeliveryZone } from "@/lib/pricing";
import { validateOrderTransition, type OrderAction } from "@/lib/state-machine";
import type {
  DeliveryTier,
  Dispute,
  Order,
  OrderStatus,
  PaymentMethod,
  Payout,
  PricingConfig,
  SwapProposal,
  UserProfile,
  UserRole,
  Voucher,
} from "@/lib/types";

export interface PlaceOrderPayload {
  farmId: string;
  deliveryTier: DeliveryTier;
  paymentMethod: PaymentMethod;
  deliveryAddress: string;
  deliveryLat: number;
  deliveryLng: number;
  deliveryNotes?: string;
  voucherCode?: string | null;
  items: { item_id: string; qty: number; substitution_note?: string }[];
}

export async function placeOrder(payload: PlaceOrderPayload): Promise<{
  order_id: string;
  order_number: string;
  total: number;
  delivery_fee: number;
}> {
  const zoneCheck = isWithinCituDeliveryZone(
    payload.deliveryLat,
    payload.deliveryLng
  );
  if (!zoneCheck.allowed) {
    throw new Error(
      `Delivery is limited to within ${zoneCheck.maxRadiusKm} km of CIT-U (N. Bacalso Ave, Cebu City). Your pin is ${zoneCheck.distanceFromCituKm} km away.`
    );
  }

  const { data, error } = await supabase.rpc("place_freshkart_order", {
    p_farm_id: payload.farmId,
    p_delivery_tier: payload.deliveryTier,
    p_payment_method: payload.paymentMethod,
    p_delivery_address: payload.deliveryAddress,
    p_delivery_lat: payload.deliveryLat,
    p_delivery_lng: payload.deliveryLng,
    p_delivery_notes: payload.deliveryNotes || null,
    p_voucher_code: payload.voucherCode || null,
    p_items: payload.items,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data as {
    order_id: string;
    order_number: string;
    total: number;
    delivery_fee: number;
  };
}

export async function updateOrderStatus(
  orderId: string,
  action: OrderAction,
  swapProposal?: SwapProposal
) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  const [{ data: profile }, { data: order, error: fetchErr }] = await Promise.all([
    supabase.from("users").select("role").eq("id", user.id).single(),
    supabase
      .from("orders")
      .select("*, farms(owner_id), order_items(*)")
      .eq("id", orderId)
      .single(),
  ]);

  if (fetchErr || !order) {
    throw new Error("Order not found");
  }

  const role = (profile?.role as UserRole) || "buyer";
  const check = validateOrderTransition(order.status as OrderStatus, action, role);
  if (!check.ok) {
    throw new Error(check.reason);
  }

  if (action === "DECLINE" || action === "CANCEL") {
    const { data, error } = await supabase.rpc("cancel_order_and_restore_stock", {
      p_order_id: orderId,
    });
    if (error) throw new Error(error.message);
    return data;
  }

  if (action === "REQUEST_SWAP") {
    if (!swapProposal) {
      throw new Error("Swap proposal details are required");
    }

    const { error } = await supabase
      .from("orders")
      .update({
        status: "SWAP_REQUESTED",
        swap_proposal: swapProposal,
      })
      .eq("id", orderId);

    if (error) throw new Error(error.message);

    await supabase
      .from("order_items")
      .update({ status: "OUT_OF_STOCK" })
      .eq("order_id", orderId)
      .eq("id", swapProposal.out_of_stock_item_id);

    return { order_id: orderId, status: "SWAP_REQUESTED" };
  }

  if (action === "APPROVE_SWAP" || action === "PARTIAL_REFUND_SWAP") {
    const proposal = order.swap_proposal as SwapProposal | null;
    let nextSubtotal = Number(order.subtotal);
    let nextTotal = Number(order.total);

    if (action === "PARTIAL_REFUND_SWAP" && proposal) {
      const refund = Math.min(
        nextSubtotal,
        Number(proposal.partial_refund_amount || 0)
      );
      nextSubtotal = Math.max(0, Math.round((nextSubtotal - refund) * 100) / 100);
      nextTotal = Math.max(0, Math.round((nextTotal - refund) * 100) / 100);

      await supabase
        .from("order_items")
        .update({
          status: "REFUNDED",
          substitution_note: "Partial refund approved by buyer",
        })
        .eq("order_id", orderId)
        .eq("id", proposal.out_of_stock_item_id);
    } else if (action === "APPROVE_SWAP" && proposal) {
      await supabase
        .from("order_items")
        .update({
          status: "SWAPPED",
          substitution_note: `Swapped to: ${proposal.proposed_substitute_name || "Farmer substitute"}`,
        })
        .eq("order_id", orderId)
        .eq("id", proposal.out_of_stock_item_id);
    }

    const { error } = await supabase
      .from("orders")
      .update({
        status: "PREPARING",
        subtotal: nextSubtotal,
        total: nextTotal,
        swap_proposal: null,
      })
      .eq("id", orderId);

    if (error) throw new Error(error.message);
    return { order_id: orderId, status: "PREPARING" };
  }

  const { error } = await supabase
    .from("orders")
    .update({ status: check.nextStatus })
    .eq("id", orderId);

  if (error) throw new Error(error.message);
  return { order_id: orderId, status: check.nextStatus };
}

export async function claimDeliveryJobs(deliveryIds: string[]) {
  const { data, error } = await supabase.rpc("claim_delivery_jobs", {
    p_delivery_ids: deliveryIds,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function updateDelivery(
  deliveryId: string,
  payload: {
    action: "UPDATE_GPS" | "PICKUP" | "DELIVER" | "CANCEL_BEFORE_PICKUP";
    riderLat?: number;
    riderLng?: number;
    photoUrl?: string;
    codCollected?: boolean;
  }
) {
  if (payload.action === "UPDATE_GPS") {
    if (payload.riderLat === undefined || payload.riderLng === undefined) {
      throw new Error("Coordinates required");
    }
    const { error } = await supabase
      .from("deliveries")
      .update({ rider_lat: payload.riderLat, rider_lng: payload.riderLng })
      .eq("id", deliveryId);
    if (error) throw new Error(error.message);
    return { ok: true };
  }

  if (payload.action === "CANCEL_BEFORE_PICKUP") {
    const { data, error } = await supabase.rpc("cancel_delivery_before_pickup", {
      p_delivery_id: deliveryId,
    });
    if (error) throw new Error(error.message);
    return data;
  }

  if (payload.action === "PICKUP") {
    if (!payload.photoUrl?.trim()) {
      throw new Error("Freshness pickup photo is required");
    }
    const { data, error } = await supabase.rpc("rider_pickup_delivery", {
      p_delivery_id: deliveryId,
      p_pickup_photo: payload.photoUrl.trim(),
      p_rider_lat: payload.riderLat ?? null,
      p_rider_lng: payload.riderLng ?? null,
    });
    if (error) throw new Error(error.message);
    return data;
  }

  if (!payload.photoUrl?.trim()) {
    throw new Error("Drop-off freshness photo is required");
  }
  const { data, error } = await supabase.rpc("complete_delivery", {
    p_delivery_id: deliveryId,
    p_dropoff_photo: payload.photoUrl.trim(),
    p_cod_collected: payload.codCollected ?? true,
  });
  if (error) throw new Error(error.message);
  return data;
}

export async function submitOrderReview(
  order: Pick<
    Order,
    "id" | "buyer_id" | "farm_id" | "status" | "voucher_code" | "voucher_discount" | "deliveries"
  >,
  input: { farmRating: number; riderRating: number; comment: string }
) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user || order.buyer_id !== user.id || order.status !== "DELIVERED") {
    throw new Error("Only delivered orders can be rated");
  }

  const delivery = Array.isArray(order.deliveries)
    ? order.deliveries[0]
    : order.deliveries;

  const { data, error } = await supabase
    .from("reviews_vouchers")
    .insert({
      order_id: order.id,
      buyer_id: user.id,
      farm_id: order.farm_id,
      rider_id: delivery?.rider_id ?? null,
      farm_rating: input.farmRating,
      rider_rating: input.riderRating,
      comment: input.comment || null,
      voucher_code: order.voucher_code,
      discount_amt: Number(order.voucher_discount || 0),
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data;
}

export async function submitOrderDispute(input: {
  orderId: string;
  reason: string;
  description: string;
}): Promise<Dispute> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Unauthorized");

  if (input.reason.trim().length < 3 || input.description.trim().length < 10) {
    throw new Error("Please provide a reason and description (min 10 chars).");
  }

  const { data, error } = await supabase
    .from("disputes")
    .insert({
      order_id: input.orderId,
      buyer_id: user.id,
      reason: input.reason.trim(),
      description: input.description.trim(),
      status: "OPEN",
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as Dispute;
}

export async function confirmAiSession(sessionId: string) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase
    .from("ai_sessions")
    .update({ confirmed_at: new Date().toISOString() })
    .eq("id", sessionId)
    .eq("user_id", user.id);
}

export async function invokeAiAssistant<T>(
  body: Record<string, unknown>
): Promise<T> {
  const { data, error } = await supabase.functions.invoke("ai-assistant", {
    body,
  });

  if (error) {
    throw new Error(error.message || "FreshKart AI request failed.");
  }

  if (
    data &&
    typeof data === "object" &&
    "error" in data &&
    typeof (data as { error?: unknown }).error === "string"
  ) {
    throw new Error((data as { error: string }).error);
  }

  return data as T;
}

export interface RouteResponse {
  coordinates: [number, number][];
  distanceKm: number | null;
  durationMin: number | null;
  routed: boolean;
}

export async function fetchRoadRoute(
  waypoints: { lat: number; lng: number }[],
  signal?: AbortSignal
): Promise<RouteResponse> {
  const res = await fetch(`${SUPABASE_URL}/functions/v1/route-proxy`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_PUBLISHABLE_KEY,
    },
    body: JSON.stringify({ waypoints }),
    signal,
  });

  if (!res.ok) {
    throw new Error("Failed to load route");
  }

  return (await res.json()) as RouteResponse;
}

export async function toggleUserVerification(
  userId: string,
  verified: boolean
): Promise<UserProfile> {
  const { data, error } = await supabase
    .from("users")
    .update({ verified })
    .eq("id", userId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as UserProfile;
}

export async function resolveAdminDispute(
  disputeId: string,
  payload: {
    status: "RESOLVED_REFUND" | "RESOLVED_REJECTED";
    refundAmount: number;
    resolutionNote?: string;
  }
): Promise<Dispute> {
  const { data, error } = await supabase
    .from("disputes")
    .update({
      status: payload.status,
      refund_amount: payload.status === "RESOLVED_REFUND" ? payload.refundAmount : 0,
      resolution_note: payload.resolutionNote || "Reviewed by FreshKart Admin",
      resolved_at: new Date().toISOString(),
    })
    .eq("id", disputeId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Dispute;
}

export async function createAdminPayout(payload: {
  recipientId: string;
  role: "farmer" | "rider";
  amount: number;
  notes?: string;
}): Promise<Payout> {
  const referenceNo = `PAY-${Date.now().toString(36).toUpperCase()}`;
  const { data, error } = await supabase
    .from("payouts")
    .insert({
      recipient_id: payload.recipientId,
      role: payload.role,
      amount: Math.round(payload.amount * 100) / 100,
      status: "PAID",
      reference_no: referenceNo,
      notes: payload.notes || "Scheduled FreshKart settlement",
      paid_at: new Date().toISOString(),
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Payout;
}

export async function updateAdminPricing(
  payload: Omit<PricingConfig, "id" | "updated_at">
): Promise<PricingConfig> {
  const { data, error } = await supabase
    .from("pricing_config")
    .update(payload)
    .eq("id", 1)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as PricingConfig;
}

export async function createAdminVoucher(payload: {
  code: string;
  description: string;
  discount_type: "flat" | "percent";
  discount_value: number;
  min_order_amt: number;
}): Promise<Voucher> {
  const { data, error } = await supabase
    .from("vouchers")
    .insert({
      ...payload,
      code: payload.code.toUpperCase().trim(),
      active: true,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Voucher;
}

export async function toggleAdminVoucher(
  code: string,
  active: boolean
): Promise<Voucher> {
  const { data, error } = await supabase
    .from("vouchers")
    .update({ active })
    .eq("code", code)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Voucher;
}
