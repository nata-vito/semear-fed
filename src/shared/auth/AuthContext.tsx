import { createContext, useContext, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";

export interface PendingTicketSummary {
  ticket_id: string;
  status: "PENDING" | "APPROVED" | "REJECTED" | string;
  requested_role: string;
  justification: string | null;
  review_notes: string | null;
  reviewed_at: string | null;
}

export interface SessionUser {
  user_id: string;
  email: string;
  full_name: string;
  avatar_url: string | null;
  phone: string | null;
  tenant_id: string;
  tenant_name: string;
  role: "CHURCH_ADMIN" | "MEMBER";
  congregation: string | null;
  onboarding_completed: boolean;
  is_first_access: boolean;
  pending_admin_ticket: PendingTicketSummary | null;
  latest_admin_ticket: PendingTicketSummary | null;
}

interface AuthContextValue {
  session: SessionUser | null;
  isLoading: boolean;
  refreshSession: () => Promise<void>;
  setSessionData: (session: SessionUser | null) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  session: null,
  isLoading: false,
  refreshSession: async () => {},
  setSessionData: () => {},
  logout: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["auth-session"],
    queryFn: async () => {
      try {
        return await apiFetch<SessionUser>("/api/v1/auth/me");
      } catch {
        return null;
      }
    },
    staleTime: 60 * 1000,
    retry: false,
  });

  const refreshSession = async () => {
    await queryClient.invalidateQueries({ queryKey: ["auth-session"] });
  };

  const setSessionData = (session: SessionUser | null) => {
    queryClient.setQueryData(["auth-session"], session);
  };

  const logout = async () => {
    await apiFetch("/api/v1/auth/logout", { method: "POST" });
    queryClient.setQueryData(["auth-session"], null);
  };

  return (
    <AuthContext.Provider
      value={{
        session: data ?? null,
        isLoading,
        refreshSession,
        setSessionData,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
