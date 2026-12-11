import { apiFetch } from "@/shared/api/client";

export interface RegisterChurchPayload {
  name: string;
  slug: string;
  custom_domain: string;
  city?: string;
  state?: string;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  logo_url?: string;
  initial_admin_name: string;
  initial_admin_email: string;
}

export interface RegisterChurchResponse {
  tenant_id: string;
  name: string;
  slug: string;
  custom_domain: string;
  domain_status: string;
  initial_admin_email: string;
}

export interface ChurchSummary {
  tenant_id: string;
  name: string;
  slug: string;
  custom_domain: string | null;
  primary_color: string;
  city: string | null;
  state: string | null;
}

export function registerChurch(payload: RegisterChurchPayload) {
  return apiFetch<RegisterChurchResponse>("/api/v1/tenants/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function listChurches() {
  return apiFetch<ChurchSummary[]>("/api/v1/tenants");
}
