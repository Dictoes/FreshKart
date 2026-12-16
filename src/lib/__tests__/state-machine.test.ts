import { describe, expect, it } from "vitest";
import { validateOrderTransition } from "@/lib/state-machine";

describe("FreshKart order state machine", () => {
  it("allows farmer to accept PENDING order and mark READY", () => {
    const accept = validateOrderTransition("PENDING", "ACCEPT", "farmer");
    expect(accept).toEqual({ ok: true, nextStatus: "PREPARING" });

    const ready = validateOrderTransition("PREPARING", "READY", "farmer");
    expect(ready).toEqual({ ok: true, nextStatus: "READY" });
  });

  it("blocks buyer from accepting or readying orders", () => {
    const res = validateOrderTransition("PENDING", "ACCEPT", "buyer");
    expect(res.ok).toBe(false);
  });

  it("supports out-of-stock swap proposal and buyer resolution", () => {
    const reqSwap = validateOrderTransition("PREPARING", "REQUEST_SWAP", "farmer");
    expect(reqSwap).toEqual({ ok: true, nextStatus: "SWAP_REQUESTED" });

    const approve = validateOrderTransition("SWAP_REQUESTED", "APPROVE_SWAP", "buyer");
    expect(approve).toEqual({ ok: true, nextStatus: "PREPARING" });

    const refund = validateOrderTransition(
      "SWAP_REQUESTED",
      "PARTIAL_REFUND_SWAP",
      "buyer"
    );
    expect(refund).toEqual({ ok: true, nextStatus: "PREPARING" });
  });

  it("forbids buyer from cancelling after order is READY or PICKED_UP", () => {
    expect(validateOrderTransition("READY", "CANCEL", "buyer").ok).toBe(false);
    expect(validateOrderTransition("PICKED_UP", "CANCEL", "buyer").ok).toBe(false);
  });
});
