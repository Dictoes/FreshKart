import type { OrderStatus, UserRole } from "./types";

export type OrderAction =
  | "ACCEPT"
  | "READY"
  | "DECLINE"
  | "REQUEST_SWAP"
  | "APPROVE_SWAP"
  | "PARTIAL_REFUND_SWAP"
  | "CANCEL";

const ALLOWED_TRANSITIONS: Record<
  OrderAction,
  { from: OrderStatus[]; to: OrderStatus; roles: UserRole[] }
> = {
  ACCEPT: {
    from: ["PENDING"],
    to: "PREPARING",
    roles: ["farmer", "admin"],
  },
  READY: {
    from: ["PREPARING"],
    to: "READY",
    roles: ["farmer", "admin"],
  },
  DECLINE: {
    from: ["PENDING", "PREPARING", "SWAP_REQUESTED"],
    to: "CANCELLED",
    roles: ["farmer", "admin"],
  },
  REQUEST_SWAP: {
    from: ["PREPARING"],
    to: "SWAP_REQUESTED",
    roles: ["farmer", "admin"],
  },
  APPROVE_SWAP: {
    from: ["SWAP_REQUESTED"],
    to: "PREPARING",
    roles: ["buyer", "admin"],
  },
  PARTIAL_REFUND_SWAP: {
    from: ["SWAP_REQUESTED"],
    to: "PREPARING",
    roles: ["buyer", "admin"],
  },
  CANCEL: {
    from: ["PENDING", "SWAP_REQUESTED"],
    to: "CANCELLED",
    roles: ["buyer", "admin"],
  },
};

export function validateOrderTransition(
  currentStatus: OrderStatus,
  action: OrderAction,
  actorRole: UserRole
): { ok: true; nextStatus: OrderStatus } | { ok: false; reason: string } {
  const rule = ALLOWED_TRANSITIONS[action];
  if (!rule) {
    return { ok: false, reason: `Unknown action: ${action}` };
  }
  if (!rule.roles.includes(actorRole)) {
    return {
      ok: false,
      reason: `Role '${actorRole}' is not allowed to perform '${action}'.`,
    };
  }
  if (!rule.from.includes(currentStatus)) {
    return {
      ok: false,
      reason: `Cannot perform '${action}' when order is '${currentStatus}'.`,
    };
  }
  return { ok: true, nextStatus: rule.to };
}
