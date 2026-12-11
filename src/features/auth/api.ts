import { apiFetch } from "@/shared/api/client";
import type { SessionUser } from "@/shared/auth/AuthContext";

export interface AuthTokenResponse {
  access_token: string;
  token_type: string;
  session: SessionUser;
}

export interface OnboardingPayload {
  full_name: string;
  phone: string;
  congregation?: string;
  request_admin_access: boolean;
  admin_justification?: string;
}

export function googleLogin(idToken: string) {
  return apiFetch<AuthTokenResponse>("/api/v1/auth/google", {
    method: "POST",
    body: JSON.stringify({ id_token: idToken }),
  });
}

export function devGoogleLogin(payload: { email: string; full_name: string }) {
  return apiFetch<AuthTokenResponse>("/api/v1/auth/dev-google", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function completeOnboarding(payload: OnboardingPayload) {
  return apiFetch<SessionUser>("/api/v1/auth/onboarding", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
