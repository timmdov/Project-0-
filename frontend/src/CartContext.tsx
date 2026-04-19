import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type CartItem = {
  product_id: string;
  name: string;
  brand: string;
  vendor_id: string;
  vendor_name: string;
  image?: string;
  unit_price: number;
  quantity: number;
};

type CartCtx = {
  items: CartItem[];
  add: (item: Omit<CartItem, "quantity">, qty?: number) => void;
  remove: (product_id: string) => void;
  setQty: (product_id: string, qty: number) => void;
  clear: () => void;
  total: number;
  count: number;
  byVendor: { vendor_id: string; vendor_name: string; items: CartItem[]; subtotal: number }[];
};

const Ctx = createContext<CartCtx | null>(null);
const KEY = "mu_cart";

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    (async () => {
      const raw = await AsyncStorage.getItem(KEY);
      if (raw) {
        try {
          setItems(JSON.parse(raw));
        } catch {}
      }
      setHydrated(true);
    })();
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(KEY, JSON.stringify(items)).catch(() => {});
  }, [items, hydrated]);

  const add: CartCtx["add"] = (item, qty = 1) => {
    setItems((prev) => {
      const ex = prev.find((p) => p.product_id === item.product_id);
      if (ex)
        return prev.map((p) =>
          p.product_id === item.product_id ? { ...p, quantity: p.quantity + qty } : p
        );
      return [...prev, { ...item, quantity: qty }];
    });
  };
  const remove: CartCtx["remove"] = (id) =>
    setItems((prev) => prev.filter((p) => p.product_id !== id));
  const setQty: CartCtx["setQty"] = (id, qty) =>
    setItems((prev) =>
      prev.map((p) => (p.product_id === id ? { ...p, quantity: Math.max(1, qty) } : p))
    );
  const clear = () => setItems([]);

  const total = items.reduce((s, i) => s + i.unit_price * i.quantity, 0);
  const count = items.reduce((s, i) => s + i.quantity, 0);

  const vendorMap = new Map<string, { vendor_id: string; vendor_name: string; items: CartItem[]; subtotal: number }>();
  items.forEach((i) => {
    const v = vendorMap.get(i.vendor_id);
    if (v) {
      v.items.push(i);
      v.subtotal += i.unit_price * i.quantity;
    } else {
      vendorMap.set(i.vendor_id, {
        vendor_id: i.vendor_id,
        vendor_name: i.vendor_name,
        items: [i],
        subtotal: i.unit_price * i.quantity,
      });
    }
  });
  const byVendor = Array.from(vendorMap.values());

  return (
    <Ctx.Provider value={{ items, add, remove, setQty, clear, total, count, byVendor }}>
      {children}
    </Ctx.Provider>
  );
}

export function useCart() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
