import React, { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { api, getToken, setToken } from "./api";

export type Role =
  | "customer" | "master" | "supplier" | "sex" | "factory"
  | "designer" | "technician" | "admin"
  | "vendor"; // legacy

export type SupplierType = "accessories" | "mdf_laminate" | "wood_timber";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone?: string;
  city?: string;
  vendor_name?: string;
  supplier_type?: SupplierType | null;
  bio?: string;
  specialties?: string[];
  portfolio?: string[];
  rating?: number;
  reviews_count?: number;
  verified?: boolean;
  avatar?: string;
  services?: string[];
  price_cutting_per_m?: number | null;
  price_edge_banding_per_m?: number | null;
  price_drilling_per_hole?: number | null;
  capacity?: string | null;
  certifications?: string[];
  machine_expertise?: string[];
  visit_fee?: number | null;
};

type AuthCtx = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (body: {
    name: string;
    email: string;
    password: string;
    role: Role;
    phone?: string;
    city?: string;
  }) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const t = await getToken();
      if (t) {
        try {
          const me = await api<User>("/auth/me");
          setUser(me);
        } catch {
          await setToken(null);
        }
      }
      setLoading(false);
    })();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await api<{ token: string; user: User }>("/auth/login", {
      method: "POST",
      body: { email, password },
      auth: false,
    });
    await setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const register = async (body: any) => {
    const res = await api<{ token: string; user: User }>("/auth/register", {
      method: "POST",
      body,
      auth: false,
    });
    await setToken(res.token);
    setUser(res.user);
    return res.user;
  };

  const logout = async () => {
    await setToken(null);
    setUser(null);
  };

  const refresh = async () => {
    try {
      const me = await api<User>("/auth/me");
      setUser(me);
    } catch {
      /* ignore */
    }
  };

  return (
    <Ctx.Provider value={{ user, loading, login, register, logout, refresh }}>{children}</Ctx.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
