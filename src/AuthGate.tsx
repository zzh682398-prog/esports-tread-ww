import { createContext, useContext } from "react";
import type { UserAcc } from "./HomeView";

export const GUEST_USER: UserAcc = {
  name: "Guest",
  username: "guest",
  email: "",
  password: "",
};

export function isGuestUser(u?: UserAcc | null): boolean {
  return !u || !String(u.email || "").trim();
}

export type AuthGateValue = {
  isGuest: boolean;
  openAuth: (reason?: string) => void;
  requireAuth: (reason?: string) => boolean;
};

export const AuthGateContext = createContext<AuthGateValue>({
  isGuest: false,
  openAuth: () => {},
  requireAuth: () => true,
});

export function useAuthGate() {
  return useContext(AuthGateContext);
}
