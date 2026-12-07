import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import { INITIAL_PROVIDERS, type ImportRow, type Provider, type ProviderStatus } from "./directory-data";

export interface ProviderInput {
  name: string;
  specialty: string;
  clinic: string;
  phone: string;
  address: string;
  email: string;
  services: string[];
}

interface DirectoryValue {
  providers: Provider[];
  byId: (id: string) => Provider | undefined;
  addProvider: (p: ProviderInput) => Provider;
  updateProvider: (id: string, p: ProviderInput) => void;
  setStatus: (id: string, status: ProviderStatus) => void;
  removeProvider: (id: string) => void;
  importRows: (rows: ImportRow[]) => number;
  reset: () => void;
}

const KEY = "case-watch-directory-demo";
const Ctx = createContext<DirectoryValue | null>(null);

const slug = (s: string) => s.toLowerCase().replace(/^dr\.?\s+/, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const cityOf = (address: string) => {
  const parts = address.split(",").map((x) => x.trim()).filter(Boolean);
  if (parts.length >= 3) return `${parts[parts.length - 2]}, ${parts[parts.length - 1].split(" ")[0]}`;
  return parts.slice(-2).join(", ") || address;
};
const today = () => new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function blank(id: string, p: ProviderInput, status: ProviderStatus): Provider {
  return {
    id, name: p.name, clinic: p.clinic, specialty: p.specialty, phone: p.phone, email: p.email, services: p.services,
    locations: [{ city: cityOf(p.address), address: p.address }], status, since: today(),
    outcomes: { completed: 0, scheduled: 0, noShow: 0, cancelled: 0 }, otherDirRefs: 0, otherDirs: 0, byAttorney: [], treatments: [],
  };
}

export function DirectoryProvider({ children }: { children: React.ReactNode }) {
  const [providers, setProviders] = useState<Provider[]>(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw) as Provider[];
    } catch { /* storage unavailable */ }
    return INITIAL_PROVIDERS;
  });
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(providers)); } catch { /* storage unavailable */ }
  }, [providers]);

  const value = useMemo<DirectoryValue>(() => {
    const uniqueId = (name: string, list: Provider[]) => {
      const base = slug(name) || "provider";
      let id = base, i = 2;
      while (list.some((x) => x.id === id)) id = `${base}-${i++}`;
      return id;
    };
    return {
      providers,
      byId: (id) => providers.find((p) => p.id === id),
      addProvider: (p) => {
        const np = blank(uniqueId(p.name, providers), p, "Invited");
        setProviders((list) => [...list, np]);
        return np;
      },
      updateProvider: (id, p) =>
        setProviders((list) => list.map((x) => {
          if (x.id !== id) return x;
          const first = x.locations[0];
          const locations = first && first.address === p.address ? x.locations : [{ city: cityOf(p.address), address: p.address }, ...x.locations.slice(1)];
          return { ...x, name: p.name, specialty: p.specialty, clinic: p.clinic, phone: p.phone, email: p.email, services: p.services, locations };
        })),
      setStatus: (id, status) => setProviders((list) => list.map((x) => (x.id === id ? { ...x, status } : x))),
      removeProvider: (id) => setProviders((list) => list.filter((x) => x.id !== id)),
      importRows: (rows) => {
        setProviders((list) => {
          const next = [...list];
          for (const r of rows) {
            if (next.some((x) => x.email.toLowerCase() === r.email.toLowerCase())) continue;
            next.push(blank(uniqueId(r.name, next), { name: r.name, specialty: r.specialty, clinic: r.clinic, phone: r.phone, address: r.city, email: r.email, services: r.services }, "Invited"));
          }
          return next;
        });
        return rows.length;
      },
      reset: () => setProviders(INITIAL_PROVIDERS),
    };
  }, [providers]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDirectory() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useDirectory must be used within DirectoryProvider");
  return v;
}
