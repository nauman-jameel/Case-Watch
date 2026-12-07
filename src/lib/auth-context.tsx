import React, { createContext, useContext, useEffect, useMemo, useState } from "react";

export type AccountStatus = "none" | "pending" | "rejected" | "approved";
export type Role = "attorney" | "owner";

/** Where each role lands after signing in. */
export const homeFor = (role: Role) => (role === "owner" ? "/directory/analytics" : "/dashboard");
export const signInFor = (role: Role) => (role === "owner" ? "/directory/sign-in" : "/sign-in");

export interface FirmDetails {
  fullName: string;
  firmName: string;
  phone: string;
  address: string;
}

export interface AuthUser {
  email: string;
  password: string;
  firm?: FirmDetails;
}

interface AuthState {
  user: AuthUser | null;
  accountStatus: AccountStatus;
  isAuthenticated: boolean;
  twoFactorMethod: "email" | "text";
  rejectionReason: string;
  lastLogoutReason: "manual" | "inactivity" | null;
  role: Role;
}

interface AuthContextValue extends AuthState {
  beginSignUp: (email: string, password: string) => void;
  submitFirmDetails: (details: FirmDetails) => void;
  resubmitFirmDetails: (details: FirmDetails) => void;
  simulateApprove: () => void;
  simulateReject: (reason: string) => void;
  signIn: (email: string, password: string, role?: Role) => void;
  completeTwoFactor: () => void;
  setTwoFactorMethod: (method: "email" | "text") => void;
  completeOnboarding: () => void;
  logout: (reason?: "manual" | "inactivity") => void;
  resetPasswordFor: (emailOrPhone: string) => void;
  setNewPassword: (password: string) => void;
  pendingIdentifier: string;
}

const STORAGE_KEY = "case-watch-auth-demo";

const defaultState: AuthState = {
  user: null,
  accountStatus: "none",
  isAuthenticated: false,
  twoFactorMethod: "email",
  rejectionReason:
    "We could not verify your office address. Please add the suite number and ZIP code, then resubmit.",
  lastLogoutReason: null,
  role: "attorney",
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) return { ...defaultState, ...JSON.parse(raw) };
    } catch {
      /* ignore */
    }
    return defaultState;
  });
  const [pendingIdentifier, setPendingIdentifier] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* ignore */
    }
  }, [state]);

  const value = useMemo<AuthContextValue>(
    () => ({
      ...state,
      pendingIdentifier,
      beginSignUp: (email, password) => {
        setState((s) => ({ ...s, user: { email, password } }));
      },
      submitFirmDetails: (details) => {
        setState((s) => ({
          ...s,
          user: s.user ? { ...s.user, firm: details } : { email: "", password: "", firm: details },
          accountStatus: "pending",
        }));
      },
      resubmitFirmDetails: (details) => {
        setState((s) => ({
          ...s,
          user: s.user ? { ...s.user, firm: details } : null,
          accountStatus: "pending",
        }));
      },
      simulateApprove: () => setState((s) => ({ ...s, accountStatus: "approved" })),
      simulateReject: (reason) =>
        setState((s) => ({ ...s, accountStatus: "rejected", rejectionReason: reason })),
      signIn: (email, password, role = "attorney") => {
        setPendingIdentifier(email);
        setState((s) => ({
          ...s,
          role,
          user: { email, password, firm: s.user?.firm },
          accountStatus: s.accountStatus === "none" ? "approved" : s.accountStatus,
        }));
      },
      setTwoFactorMethod: (method) => setState((s) => ({ ...s, twoFactorMethod: method })),
      completeTwoFactor: () => setState((s) => ({ ...s, isAuthenticated: true })),
      completeOnboarding: () => setState((s) => ({ ...s, isAuthenticated: true })),
      logout: (reason: "manual" | "inactivity" = "manual") =>
        setState((s) => ({ ...s, isAuthenticated: false, lastLogoutReason: reason })),
      resetPasswordFor: (emailOrPhone) => setPendingIdentifier(emailOrPhone),
      setNewPassword: (password) =>
        setState((s) => ({
          ...s,
          user: s.user ? { ...s.user, password } : { email: pendingIdentifier, password },
        })),
    }),
    [state, pendingIdentifier],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
