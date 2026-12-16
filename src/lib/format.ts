import type { DeliveryStatus, OrderStatus } from "./types";

export function formatPhp(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (Number.isNaN(num)) return "₱0.00";
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatShortTime(time24: string | null | undefined): string {
  if (!time24) return "3:00 PM";
  const [hStr, mStr] = time24.split(":");
  const h = Number(hStr);
  const m = Number(mStr ?? 0);
  if (Number.isNaN(h)) return time24;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${period}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-PH", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Manila",
  }).format(new Date(iso));
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; colorClass: string; description: string }
> = {
  PENDING: {
    label: "Waiting for Farm",
    colorClass: "bg-amber-100 text-amber-800 border-amber-200",
    description: "Farm has received your order and will confirm shortly.",
  },
  PREPARING: {
    label: "Weighing & Packing",
    colorClass: "bg-sky-100 text-sky-800 border-sky-200",
    description: "Farmer is washing, weighing, and packing your harvest.",
  },
  SWAP_REQUESTED: {
    label: "Swap Approval Needed",
    colorClass: "bg-orange-100 text-orange-800 border-orange-200",
    description: "An item ran out—review the farmer's suggested swap or refund.",
  },
  READY: {
    label: "Ready for Pickup",
    colorClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    description: "Packed and waiting for rider dispatch.",
  },
  PICKED_UP: {
    label: "On the Way",
    colorClass: "bg-green-100 text-green-800 border-green-200",
    description: "Rider verified freshness photo and is heading to you.",
  },
  DELIVERED: {
    label: "Delivered",
    colorClass: "bg-emerald-600 text-white border-emerald-700",
    description: "Fresh harvest delivered!",
  },
  CANCELLED: {
    label: "Cancelled",
    colorClass: "bg-rose-100 text-rose-800 border-rose-200",
    description: "Order cancelled and stock restored.",
  },
};

export const DELIVERY_STATUS_META: Record<
  DeliveryStatus,
  { label: string; colorClass: string }
> = {
  OPEN: { label: "Available", colorClass: "bg-amber-100 text-amber-800" },
  ASSIGNED: { label: "Assigned", colorClass: "bg-sky-100 text-sky-800" },
  PICKED_UP: { label: "In Transit", colorClass: "bg-green-100 text-green-800" },
  DELIVERED: { label: "Completed", colorClass: "bg-emerald-600 text-white" },
  CANCELLED: { label: "Cancelled", colorClass: "bg-rose-100 text-rose-800" },
};
