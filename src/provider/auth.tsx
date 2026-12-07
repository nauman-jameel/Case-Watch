/* Provider sign-in state for the demo. Any email and password work, then any 6-digit code.
   Stored in sessionStorage so a reload keeps you signed in. */
import React, { createContext, useContext, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { ME } from "./data";

export interface ProviderProfile { name: string; email: string; phone: string; clinic: string; specialty: string; address: string; npi: string }
interface State {
  signedIn: boolean;
  /** Set after the password step, before the code. */
  pendingEmail: string;
  codeMethod: "email" | "text";
  twoStep: boolean;
  profile: ProviderProfile;
}
interface Ctx extends State {
  startSignIn: (email: string) => void;
  completeSignIn: () => void;
  signOut: () => void;
  setCodeMethod: (m: "email" | "text") => void;
  setTwoStep: (v: boolean) => void;
  saveProfile: (p: Partial<ProviderProfile>) => void;
}

const KEY = "case-watch-provider-auth";
const initial: State = {
  signedIn: false,
  pendingEmail: "",
  codeMethod: "email",
  twoStep: true,
  profile: { name: ME.name, email: ME.email, phone: ME.phone, clinic: ME.clinic, specialty: "Pain management", address: "2450 Fondren Rd, Suite 300, Houston, TX 77063", npi: "1487 652 093" },
};

const C = createContext<Ctx | null>(null);

export function ProviderAuthProvider({ children }: { children: React.ReactNode }) {
  const [s, set] = useState<State>(() => {
    try { const raw = sessionStorage.getItem(KEY); return raw ? { ...initial, ...JSON.parse(raw) } : initial; } catch { return initial; }
  });
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }, [s]);
  const v: Ctx = {
    ...s,
    startSignIn: (email) => set((x) => ({ ...x, pendingEmail: email })),
    completeSignIn: () => set((x) => ({ ...x, signedIn: true })),
    signOut: () => set((x) => ({ ...x, signedIn: false, pendingEmail: "" })),
    setCodeMethod: (codeMethod) => set((x) => ({ ...x, codeMethod })),
    setTwoStep: (twoStep) => set((x) => ({ ...x, twoStep })),
    saveProfile: (p) => set((x) => ({ ...x, profile: { ...x.profile, ...p } })),
  };
  return <C.Provider value={v}>{children}</C.Provider>;
}

export function useProviderAuth() {
  const c = useContext(C);
  if (!c) throw new Error("useProviderAuth must be used inside ProviderAuthProvider");
  return c;
}

export function RequireProvider({ children }: { children: React.ReactElement }) {
  const { signedIn } = useProviderAuth();
  return signedIn ? children : <Navigate to="/provider/sign-in" replace />;
}
