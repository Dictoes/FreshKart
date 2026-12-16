export type UserRole = "buyer" | "farmer" | "rider" | "admin";

export type DeliveryTier = "SAME_DAY" | "BY_BATCH";

export type OrderStatus =
  | "PENDING"
  | "PREPARING"
  | "SWAP_REQUESTED"
  | "READY"
  | "PICKED_UP"
  | "DELIVERED"
  | "CANCELLED";

export type DeliveryStatus =
  | "OPEN"
  | "ASSIGNED"
  | "PICKED_UP"
  | "DELIVERED"
  | "CANCELLED";

export type PaymentMethod = "COD" | "GCASH" | "MAYA" | "CARD";

export type UnitType = "250g" | "500g" | "1 kg" | "piece" | "bundle";

export interface UserProfile {
  id: string;
  role: UserRole;
  full_name: string;
  phone: string | null;
  email: string;
  address_pin: string | null;
  address_lat: number | null;
  address_lng: number | null;
  verified: boolean;
  is_online: boolean;
  created_at: string;
}

export interface CollectionHub {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  active: boolean;
}

export interface Farm {
  id: string;
  owner_id: string;
  farm_name: string;
  description: string | null;
  address: string;
  lat: number;
  lng: number;
  hub_id: string | null;
  batch_cutoff: string;
  is_open: boolean;
  banner_url: string | null;
  rating_avg: number;
  rating_count: number;
  hub?: CollectionHub | null;
}

export interface ProduceItem {
  id: string;
  farm_id: string;
  name: string;
  category: string;
  unit_type: UnitType;
  weight_kg: number;
  price: number;
  stock_qty: number;
  daily_cap_qty: number | null;
  is_sold_out: boolean;
  image_url: string | null;
  description: string | null;
  updated_at: string;
}

export interface PricingConfig {
  id: number;
  base_fare: number;
  included_km: number;
  per_km_rate: number;
  heavy_basket_kg: number;
  heavy_basket_surcharge: number;
  same_day_priority_surcharge: number;
  by_batch_route_discount: number;
  commission_rate_pct: number;
  service_fee: number;
  updated_at: string;
}

export interface Voucher {
  code: string;
  description: string;
  discount_type: "flat" | "percent";
  discount_value: number;
  min_order_amt: number;
  active: boolean;
  expires_at: string | null;
}

export interface OrderItem {
  id: string;
  order_id: string;
  item_id: string | null;
  item_name: string;
  unit_type: string;
  weight_kg: number;
  qty: number;
  unit_price: number;
  substitution_note: string | null;
  status: "CONFIRMED" | "OUT_OF_STOCK" | "SWAPPED" | "REFUNDED";
}

export interface SwapProposal {
  out_of_stock_item_id: string;
  out_of_stock_item_name: string;
  proposed_substitute_id: string | null;
  proposed_substitute_name: string | null;
  proposed_substitute_price: number | null;
  partial_refund_amount: number;
  note: string;
}

export interface DeliveryRecord {
  id: string;
  order_id: string;
  batch_id: string | null;
  rider_id: string | null;
  status: DeliveryStatus;
  pickup_photo: string | null;
  dropoff_photo: string | null;
  rider_lat: number | null;
  rider_lng: number | null;
  rider_payout: number;
  cod_amount: number;
  cod_collected: boolean;
  claimed_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
}

export interface Order {
  id: string;
  order_number: string;
  buyer_id: string;
  farm_id: string;
  status: OrderStatus;
  delivery_tier: DeliveryTier;
  batch_window: string | null;
  payment_method: PaymentMethod;
  payment_status: "PENDING" | "PAID" | "REFUNDED";
  subtotal: number;
  distance_km: number;
  total_weight_kg: number;
  priority_surcharge: number;
  batch_discount: number;
  heavy_surcharge: number;
  voucher_code: string | null;
  voucher_discount: number;
  delivery_fee: number;
  service_fee: number;
  commission_amt: number;
  total: number;
  delivery_address: string;
  delivery_lat: number;
  delivery_lng: number;
  delivery_notes: string | null;
  swap_proposal: SwapProposal | null;
  created_at: string;
  updated_at: string;
  farms?: Farm;
  order_items?: OrderItem[];
  deliveries?: DeliveryRecord | DeliveryRecord[];
}

export interface OrderMessage {
  id: string;
  order_id: string;
  sender_id: string;
  sender_role: UserRole;
  body: string;
  created_at: string;
}

export interface Dispute {
  id: string;
  order_id: string;
  buyer_id: string;
  reason: string;
  description: string;
  status: "OPEN" | "AI_TRIAGED" | "RESOLVED_REFUND" | "RESOLVED_REJECTED";
  ai_triage_summary: string | null;
  ai_recommendation: string | null;
  refund_amount: number;
  resolution_note: string | null;
  created_at: string;
  resolved_at: string | null;
}

export interface Payout {
  id: string;
  recipient_id: string;
  role: "farmer" | "rider";
  amount: number;
  status: "PENDING" | "PAID";
  reference_no: string;
  notes: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface CartItem {
  item: ProduceItem;
  qty: number;
}
