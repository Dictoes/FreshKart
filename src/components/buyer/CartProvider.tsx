import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { CartItem, ProduceItem } from "@/lib/types";

interface CartState {
  farmId: string | null;
  farmName: string | null;
  items: CartItem[];
}

interface CartContextValue {
  farmId: string | null;
  farmName: string | null;
  items: CartItem[];
  totalCount: number;
  subtotal: number;
  totalWeightKg: number;
  addItem: (item: ProduceItem, farmName: string, qty?: number) => void;
  replaceCartWithItems: (farmId: string, farmName: string, nextItems: CartItem[]) => void;
  updateQty: (itemId: string, qty: number) => void;
  removeItem: (itemId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);
const STORAGE_KEY = "freshkart_cart_v1";

function loadInitialCart(): CartState {
  if (typeof window === "undefined") {
    return { farmId: null, farmName: null, items: [] };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CartState;
      if (parsed && Array.isArray(parsed.items)) {
        return parsed;
      }
    }
  } catch {
    // Ignore corrupt localStorage
  }
  return { farmId: null, farmName: null, items: [] };
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartState>(loadInitialCart);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  const addItem = useCallback((item: ProduceItem, farmName: string, qty = 1) => {
    setCart((prev) => {
      if (prev.farmId && prev.farmId !== item.farm_id && prev.items.length > 0) {
        return {
          farmId: item.farm_id,
          farmName,
          items: [{ item, qty: Math.min(qty, item.stock_qty) }],
        };
      }

      const existing = prev.items.find((ci) => ci.item.id === item.id);
      if (existing) {
        const nextQty = Math.min(existing.qty + qty, item.stock_qty);
        return {
          farmId: item.farm_id,
          farmName,
          items: prev.items.map((ci) =>
            ci.item.id === item.id ? { ...ci, item, qty: nextQty } : ci
          ),
        };
      }

      return {
        farmId: item.farm_id,
        farmName,
        items: [...prev.items, { item, qty: Math.min(qty, item.stock_qty) }],
      };
    });
  }, []);

  const replaceCartWithItems = useCallback(
    (farmId: string, farmName: string, nextItems: CartItem[]) => {
      setCart({
        farmId,
        farmName,
        items: nextItems.filter((ci) => ci.qty > 0),
      });
    },
    []
  );

  const updateQty = useCallback((itemId: string, qty: number) => {
    setCart((prev) => {
      if (qty <= 0) {
        const filtered = prev.items.filter((ci) => ci.item.id !== itemId);
        return {
          farmId: filtered.length ? prev.farmId : null,
          farmName: filtered.length ? prev.farmName : null,
          items: filtered,
        };
      }
      return {
        ...prev,
        items: prev.items.map((ci) =>
          ci.item.id === itemId
            ? { ...ci, qty: Math.min(qty, ci.item.stock_qty) }
            : ci
        ),
      };
    });
  }, []);

  const removeItem = useCallback(
    (itemId: string) => {
      updateQty(itemId, 0);
    },
    [updateQty]
  );

  const clearCart = useCallback(() => {
    setCart({ farmId: null, farmName: null, items: [] });
  }, []);

  const value = useMemo<CartContextValue>(() => {
    const totalCount = cart.items.reduce((sum, ci) => sum + ci.qty, 0);
    const subtotal = cart.items.reduce(
      (sum, ci) => sum + Number(ci.item.price) * ci.qty,
      0
    );
    const totalWeightKg = cart.items.reduce(
      (sum, ci) => sum + Number(ci.item.weight_kg) * ci.qty,
      0
    );

    return {
      farmId: cart.farmId,
      farmName: cart.farmName,
      items: cart.items,
      totalCount,
      subtotal: Math.round(subtotal * 100) / 100,
      totalWeightKg: Math.round(totalWeightKg * 1000) / 1000,
      addItem,
      replaceCartWithItems,
      updateQty,
      removeItem,
      clearCart,
    };
  }, [cart, addItem, replaceCartWithItems, updateQty, removeItem, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
