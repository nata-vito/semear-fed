import { createContext, useContext, useEffect, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/shared/api/client";

export interface TenantTheme {
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  logo_url: string | null;
  favicon_url: string | null;
}

export interface PublicTenantConfig {
  tenant_id: string | null;
  name: string;
  slug: string;
  domain: string;
  is_platform_default: boolean;
  tithe_of_tithes_enabled: boolean;
  tithe_of_tithes_rate: string;
  theme: TenantTheme;
}

const DEFAULT_CONFIG: PublicTenantConfig = {
  tenant_id: null,
  name: "Semear — Gestão de Dízimos e Ofertas",
  slug: "semear",
  domain: typeof window !== "undefined" ? window.location.hostname : "localhost",
  is_platform_default: true,
  tithe_of_tithes_enabled: true,
  tithe_of_tithes_rate: "10.00",
  theme: {
    primary_color: "#1E40AF",
    secondary_color: "#0F172A",
    accent_color: "#10B981",
    logo_url: null,
    favicon_url: null,
  },
};

interface TenantContextValue {
  config: PublicTenantConfig;
  isLoading: boolean;
}

const TenantThemeContext = createContext<TenantContextValue>({
  config: DEFAULT_CONFIG,
  isLoading: false,
});

export function TenantThemeProvider({ children }: { children: ReactNode }) {
  const { data, isLoading } = useQuery({
    queryKey: ["public-tenant-config"],
    queryFn: () => apiFetch<PublicTenantConfig>("/api/v1/tenants/public/config"),
    staleTime: 5 * 60 * 1000,
    retry: 1,
  });

  const config = data ?? DEFAULT_CONFIG;

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--brand-primary", config.theme.primary_color);
    root.style.setProperty("--brand-secondary", config.theme.secondary_color);
    root.style.setProperty("--brand-accent", config.theme.accent_color);
    document.title = config.name;
  }, [config]);

  return (
    <TenantThemeContext.Provider value={{ config, isLoading }}>
      {children}
    </TenantThemeContext.Provider>
  );
}

export function useTenantTheme() {
  return useContext(TenantThemeContext);
}
